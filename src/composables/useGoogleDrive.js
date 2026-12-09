import { ref, computed } from 'vue'
import defaultDb from '../db/index.js'
import { exportDatabaseSnapshot, restoreDatabaseSnapshot } from '../utils/exportHelper.js'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

// Non-sensitive scope: hanya mengakses file yang dibuat oleh Cataty
const SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email'
].join(' ')

const BACKUP_FILENAME = 'cataty-backup.json'
const AUTO_BACKUP_DEBOUNCE_MS = 20000
const TOKEN_EXPIRY_BUFFER_MS = 60000
const FETCH_TIMEOUT_MS = 20000
const TOKEN_TIMEOUT_MS = 60000

const loadJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

const getInitialExpiresAt = () =>
  parseInt(localStorage.getItem('cataty_gdrive_token_expires') || '0', 10) || 0

const getInitialToken = () => {
  const token = localStorage.getItem('cataty_gdrive_token')
  const expiresAt = getInitialExpiresAt()
  return token && expiresAt > Date.now() + TOKEN_EXPIRY_BUFFER_MS ? token : null
}

const accessToken = ref(getInitialToken())
const tokenExpiresAt = ref(accessToken.value ? getInitialExpiresAt() : 0)
const userProfile = ref(loadJson('cataty_gdrive_user', null))
const lastBackupTime = ref(localStorage.getItem('cataty_gdrive_last_backup') || null)
const lastKnownRemoteMtime = ref(localStorage.getItem('cataty_gdrive_remote_mtime') || '')
const remoteConflictFile = ref(null)
const revisions = ref([])
const isLoadingRevisions = ref(false)
const autoBackupEnabled = ref(localStorage.getItem('cataty_auto_backup') !== 'false')
const hasPendingBackup = ref(localStorage.getItem('cataty_pending_backup') === 'true')
const isConnecting = ref(false)
const isCheckingSync = ref(false)
const isBackingUp = ref(false)
const isRestoring = ref(false)
const statusMessage = ref('')
const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true)

let autoBackupTimer = null
let listenersAttached = false

const createAuthExpiredError = () => {
  const err = new Error(
    'Sesi Google Drive berakhir. Tekan Sinkronkan Sekarang untuk memperbarui sesi.'
  )
  err.isAuthExpired = true
  return err
}

const fetchWithTimeout = async (url, options = {}, timeoutMs = FETCH_TIMEOUT_MS) => {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  let timer = null
  if (controller) {
    timer = setTimeout(() => controller.abort(), timeoutMs)
  }

  try {
    return await fetch(url, {
      ...options,
      ...(controller ? { signal: controller.signal } : {})
    })
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(
        'Koneksi ke Google Drive melebihi batas waktu. Periksa jaringan lalu coba lagi.'
      )
    }
    throw err
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export function useGoogleDrive(database = defaultDb) {
  const isConnected = computed(() => Boolean(userProfile.value))
  const isConfigured = computed(() => Boolean(CLIENT_ID))
  const isSyncing = computed(() => isCheckingSync.value || isBackingUp.value || isRestoring.value)

  const hasValidToken = () =>
    Boolean(accessToken.value && tokenExpiresAt.value > Date.now() + TOKEN_EXPIRY_BUFFER_MS)

  const needsReauth = computed(() => isConnected.value && !hasValidToken())

  const clearTokenOnly = () => {
    accessToken.value = null
    tokenExpiresAt.value = 0
    localStorage.removeItem('cataty_gdrive_token')
    localStorage.removeItem('cataty_gdrive_token_expires')
  }

  const setRemoteMtime = (mtime) => {
    const val = mtime || ''
    lastKnownRemoteMtime.value = val
    if (val) {
      localStorage.setItem('cataty_gdrive_remote_mtime', val)
    } else {
      localStorage.removeItem('cataty_gdrive_remote_mtime')
    }
  }

  const markPending = (flag) => {
    hasPendingBackup.value = flag
    if (flag) {
      localStorage.setItem('cataty_pending_backup', 'true')
    } else {
      localStorage.removeItem('cataty_pending_backup')
    }
  }

  const setAutoBackupEnabled = (val) => {
    autoBackupEnabled.value = Boolean(val)
    localStorage.setItem('cataty_auto_backup', String(autoBackupEnabled.value))
  }

  const requestToken = (promptType = '') => {
    return new Promise((resolve, reject) => {
      if (!CLIENT_ID) {
        reject(new Error('VITE_GOOGLE_CLIENT_ID belum dikonfigurasi pada environment.'))
        return
      }
      if (!window.google?.accounts?.oauth2) {
        reject(new Error('Google Identity Services belum siap. Periksa koneksi internet Anda.'))
        return
      }

      let settled = false
      const timer = setTimeout(() => {
        if (settled) return
        settled = true
        reject(new Error('Autentikasi Google melewati batas waktu. Silakan coba lagi.'))
      }, TOKEN_TIMEOUT_MS)

      const finishResolve = (val) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(val)
      }

      const finishReject = (err) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        reject(err)
      }

      try {
        const tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPES,
          hint: userProfile.value?.email || undefined,
          callback: async (resp) => {
            if (!resp || resp.error) {
              finishReject(
                new Error(
                  resp?.error === 'access_denied'
                    ? 'Izin Google ditolak.'
                    : resp?.error || 'Gagal memperoleh izin akses Google.'
                )
              )
              return
            }

            accessToken.value = resp.access_token
            const expiresAt = Date.now() + (resp.expires_in || 3500) * 1000
            tokenExpiresAt.value = expiresAt
            localStorage.setItem('cataty_gdrive_token', resp.access_token)
            localStorage.setItem('cataty_gdrive_token_expires', String(expiresAt))

            try {
              const infoRes = await fetchWithTimeout(
                'https://www.googleapis.com/oauth2/v3/userinfo',
                { headers: { Authorization: `Bearer ${resp.access_token}` } },
                10000
              )
              if (infoRes.ok) {
                const profile = await infoRes.json()
                userProfile.value = {
                  name: profile.name,
                  email: profile.email,
                  picture: profile.picture
                }
                localStorage.setItem('cataty_gdrive_user', JSON.stringify(userProfile.value))
              }
            } catch {
              // Abaikan error profil opsional
            }

            finishResolve(resp.access_token)
          },
          error_callback: (err) => {
            if (err?.type === 'popup_closed') {
              const cancelErr = new Error('Login Google dibatalkan (jendela ditutup).')
              cancelErr.isUserCancelled = true
              finishReject(cancelErr)
              return
            }
            if (err?.type === 'popup_failed_to_open') {
              const blockedErr = new Error(
                'Pop-up login Google diblokir browser. Izinkan pop-up lalu coba lagi.'
              )
              blockedErr.isPopupBlocked = true
              finishReject(blockedErr)
              return
            }
            finishReject(new Error(err?.message || 'Gagal autentikasi Google.'))
          }
        })

        tokenClient.requestAccessToken({ prompt: promptType })
      } catch (err) {
        finishReject(err)
      }
    })
  }

  const ensureToken = async (interactive = false) => {
    if (hasValidToken()) {
      return accessToken.value
    }

    clearTokenOnly()
    if (!interactive) {
      throw createAuthExpiredError()
    }

    try {
      return await requestToken('')
    } catch (err) {
      if (err?.isUserCancelled || err?.isPopupBlocked) {
        throw err
      }
      return await requestToken('select_account')
    }
  }

  const runWithTokenRetry = async (interactive, fn) => {
    let token = await ensureToken(interactive)
    try {
      return await fn(token)
    } catch (err) {
      if (err?.isAuthExpired && interactive) {
        clearTokenOnly()
        token = await ensureToken(true)
        return await fn(token)
      }
      throw err
    }
  }

  const findBackupFileId = async (token) => {
    const q = encodeURIComponent(`name='${BACKUP_FILENAME}' and trashed=false`)
    const res = await fetchWithTimeout(
      `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime,size)&orderBy=modifiedTime%20desc&pageSize=1&spaces=drive`,
      { headers: { Authorization: `Bearer ${token}` } }
    )
    if (res.status === 401) {
      clearTokenOnly()
      throw createAuthExpiredError()
    }
    if (!res.ok) throw new Error('Gagal mencari file cadangan di Google Drive.')
    const json = await res.json()
    return json.files?.[0] || null
  }

  const performUpload = async (token, existingFile) => {
    const snapshot = await exportDatabaseSnapshot(database)
    const metadata = {
      name: BACKUP_FILENAME,
      mimeType: 'application/json'
    }
    const boundary = 'cataty_multipart_boundary'
    const body =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\nContent-Type: application/json\r\n\r\n` +
      `${JSON.stringify(snapshot)}\r\n` +
      `--${boundary}--`

    const url = existingFile
      ? `https://www.googleapis.com/upload/drive/v3/files/${existingFile.id}?uploadType=multipart&fields=id,modifiedTime,size`
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime,size'

    const uploadRes = await fetchWithTimeout(url, {
      method: existingFile ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body
    })

    if (uploadRes.status === 401) {
      clearTokenOnly()
      throw createAuthExpiredError()
    }
    if (!uploadRes.ok) {
      throw new Error('Gagal mengunggah cadangan ke Google Drive.')
    }

    const uploaded = await uploadRes.json().catch(() => ({}))
    if (uploaded?.modifiedTime) {
      setRemoteMtime(uploaded.modifiedTime)
    }
    remoteConflictFile.value = null

    const nowIso = new Date().toISOString()
    lastBackupTime.value = nowIso
    localStorage.setItem('cataty_gdrive_last_backup', nowIso)
    markPending(false)
    statusMessage.value = 'Cadangan Google Drive berhasil.'
    return true
  }

  const connect = async () => {
    if (isConnecting.value) return
    isConnecting.value = true
    statusMessage.value = ''
    try {
      const token = await ensureToken(true)
      statusMessage.value = 'Terhubung ke Google Drive.'
      try {
        const existingFile = await findBackupFileId(token)
        if (existingFile && existingFile.modifiedTime !== lastKnownRemoteMtime.value) {
          remoteConflictFile.value = existingFile
          statusMessage.value =
            'Cadangan ditemukan di Google Drive! Pulihkan data terlebih dahulu sebelum backup.'
        } else {
          remoteConflictFile.value = null
        }
      } catch {
        // Jangan gagalkan proses connect bila pengecekan metadata sementara gagal
      }
    } finally {
      isConnecting.value = false
    }
  }

  const disconnect = () => {
    if (autoBackupTimer) clearTimeout(autoBackupTimer)
    const tokenToRevoke = accessToken.value
    try {
      if (tokenToRevoke && window.google?.accounts?.oauth2?.revoke) {
        window.google.accounts.oauth2.revoke(tokenToRevoke, () => {})
      }
    } catch {
      // Abaikan kegagalan revoke saat offline
    }
    clearTokenOnly()
    setRemoteMtime('')
    remoteConflictFile.value = null
    revisions.value = []
    userProfile.value = null
    localStorage.removeItem('cataty_gdrive_user')
    statusMessage.value = 'Koneksi Google Drive diputus.'
  }

  const backupNow = async ({ interactive = true, force = false } = {}) => {
    if (isSyncing.value) return false
    if (!isOnline.value) {
      markPending(true)
      statusMessage.value = 'Sedang offline — cadangan menunggu koneksi.'
      return false
    }

    isBackingUp.value = true
    try {
      return await runWithTokenRetry(interactive, async (token) => {
        const existingFile = await findBackupFileId(token)

        if (
          existingFile &&
          !force &&
          (!lastKnownRemoteMtime.value || existingFile.modifiedTime !== lastKnownRemoteMtime.value)
        ) {
          remoteConflictFile.value = existingFile
          statusMessage.value =
            'Backup dibatalkan demi keamanan: Google Drive memiliki cadangan yang belum disinkronkan di perangkat ini.'
          if (interactive) {
            throw new Error(
              'Google Drive sudah memiliki cadangan yang lebih baru atau belum dipulihkan di perangkat ini. Pilih "Pulihkan Drive" terlebih dahulu agar data lama tidak tertimpa.'
            )
          }
          return false
        }

        return await performUpload(token, existingFile)
      })
    } catch (err) {
      markPending(true)
      statusMessage.value = err?.message || 'Backup tertunda.'
      if (interactive) throw err
      return false
    } finally {
      isBackingUp.value = false
    }
  }

  const restoreFromDrive = async (onRestored) => {
    if (isSyncing.value) return false
    isRestoring.value = true
    try {
      return await runWithTokenRetry(true, async (token) => {
        const existingFile = await findBackupFileId(token)
        if (!existingFile) {
          throw new Error('File cadangan cataty-backup.json tidak ditemukan di Google Drive.')
        }

        const dlRes = await fetchWithTimeout(
          `https://www.googleapis.com/drive/v3/files/${existingFile.id}?alt=media`,
          { headers: { Authorization: `Bearer ${token}` } }
        )
        if (dlRes.status === 401) {
          clearTokenOnly()
          throw createAuthExpiredError()
        }
        if (!dlRes.ok) throw new Error('Gagal mengunduh file cadangan dari Google Drive.')

        const snapshot = await dlRes.json()
        await restoreDatabaseSnapshot(database, snapshot)
        setRemoteMtime(existingFile.modifiedTime || '')
        remoteConflictFile.value = null
        markPending(false)
        if (typeof onRestored === 'function') {
          await onRestored()
        }
        statusMessage.value = 'Data berhasil dipulihkan dari Google Drive.'
        return true
      })
    } finally {
      isRestoring.value = false
    }
  }

  const listBackupRevisions = async () => {
    isLoadingRevisions.value = true
    try {
      return await runWithTokenRetry(true, async (token) => {
        const existingFile = await findBackupFileId(token)
        if (!existingFile) {
          revisions.value = []
          return []
        }

        const res = await fetchWithTimeout(
          `https://www.googleapis.com/drive/v3/files/${existingFile.id}/revisions?fields=revisions(id,modifiedTime,size)`,
          { headers: { Authorization: `Bearer ${token}` } }
        )
        if (res.status === 401) {
          clearTokenOnly()
          throw createAuthExpiredError()
        }
        if (!res.ok) throw new Error('Gagal memuat riwayat versi Google Drive.')

        const json = await res.json()
        const list = (json.revisions || [])
          .map((r) => ({ ...r, fileId: existingFile.id }))
          .sort((a, b) => String(b.modifiedTime).localeCompare(String(a.modifiedTime)))
        revisions.value = list
        return list
      })
    } finally {
      isLoadingRevisions.value = false
    }
  }

  const restoreFromRevision = async (fileId, revisionId, onRestored) => {
    if (isSyncing.value) return false
    isRestoring.value = true
    try {
      return await runWithTokenRetry(true, async (token) => {
        const dlRes = await fetchWithTimeout(
          `https://www.googleapis.com/drive/v3/files/${fileId}/revisions/${revisionId}?alt=media`,
          { headers: { Authorization: `Bearer ${token}` } }
        )
        if (dlRes.status === 401) {
          clearTokenOnly()
          throw createAuthExpiredError()
        }
        if (!dlRes.ok) throw new Error('Gagal mengunduh versi cadangan dari Google Drive.')

        const snapshot = await dlRes.json()
        await restoreDatabaseSnapshot(database, snapshot)

        const latestMeta = await findBackupFileId(token)
        setRemoteMtime(latestMeta?.modifiedTime || '')
        remoteConflictFile.value = null
        markPending(true)

        if (typeof onRestored === 'function') {
          await onRestored()
        }
        statusMessage.value =
          'Versi cadangan berhasil dipulihkan! Tekan Sinkronkan Sekarang untuk menyinkronkannya.'
        return true
      })
    } finally {
      isRestoring.value = false
    }
  }

  const syncNow = async () => {
    if (isSyncing.value) return { status: 'busy' }
    if (!isOnline.value) {
      markPending(true)
      statusMessage.value = 'Sedang offline — cadangan menunggu koneksi.'
      return { status: 'offline' }
    }

    isCheckingSync.value = true
    try {
      return await runWithTokenRetry(true, async (token) => {
        const existingFile = await findBackupFileId(token)
        if (
          existingFile &&
          (!lastKnownRemoteMtime.value || existingFile.modifiedTime !== lastKnownRemoteMtime.value)
        ) {
          remoteConflictFile.value = existingFile
          statusMessage.value =
            'Cadangan di Google Drive lebih baru atau belum disinkronkan di perangkat ini.'
          return { status: 'conflict', remoteFile: existingFile }
        }

        isBackingUp.value = true
        isCheckingSync.value = false
        await performUpload(token, existingFile)
        return { status: 'backed_up' }
      })
    } catch (err) {
      markPending(true)
      statusMessage.value = err?.message || 'Gagal menyinkronkan ke Google Drive.'
      throw err
    } finally {
      isCheckingSync.value = false
      isBackingUp.value = false
    }
  }

  const scheduleAutoBackup = () => {
    markPending(true)
    if (!autoBackupEnabled.value || !isConnected.value || remoteConflictFile.value) return
    if (autoBackupTimer) clearTimeout(autoBackupTimer)

    autoBackupTimer = setTimeout(() => {
      if (
        isOnline.value &&
        isConnected.value &&
        hasPendingBackup.value &&
        !remoteConflictFile.value &&
        hasValidToken() &&
        !isSyncing.value
      ) {
        backupNow({ interactive: false })
      } else if (isConnected.value && hasPendingBackup.value && !hasValidToken()) {
        statusMessage.value =
          'Sesi Google berakhir — tekan Sinkronkan Sekarang untuk memperbarui sesi.'
      }
    }, AUTO_BACKUP_DEBOUNCE_MS)
  }

  const initNetworkWatchers = () => {
    if (listenersAttached || typeof window === 'undefined') return
    listenersAttached = true

    window.addEventListener('online', () => {
      isOnline.value = true
      if (
        autoBackupEnabled.value &&
        isConnected.value &&
        hasPendingBackup.value &&
        !remoteConflictFile.value &&
        hasValidToken() &&
        !isSyncing.value
      ) {
        backupNow({ interactive: false })
      }
    })

    window.addEventListener('offline', () => {
      isOnline.value = false
    })

    document.addEventListener('visibilitychange', () => {
      if (
        (document.visibilityState === 'hidden' || document.visibilityState === 'visible') &&
        autoBackupEnabled.value &&
        isConnected.value &&
        hasPendingBackup.value &&
        !remoteConflictFile.value &&
        isOnline.value &&
        hasValidToken() &&
        !isSyncing.value
      ) {
        backupNow({ interactive: false })
      }
    })
  }

  return {
    isOnline,
    isConfigured,
    isConnected,
    needsReauth,
    userProfile,
    lastBackupTime,
    lastKnownRemoteMtime,
    remoteConflictFile,
    revisions,
    isLoadingRevisions,
    autoBackupEnabled,
    hasPendingBackup,
    isConnecting,
    isSyncing,
    isBackingUp,
    isRestoring,
    statusMessage,
    setAutoBackupEnabled,
    connect,
    disconnect,
    syncNow,
    backupNow,
    restoreFromDrive,
    listBackupRevisions,
    restoreFromRevision,
    scheduleAutoBackup,
    initNetworkWatchers
  }
}
