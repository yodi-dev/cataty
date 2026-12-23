import { ref, computed } from 'vue'
import defaultDb from '../db/index.js'
import {
  exportDatabaseSnapshot,
  restoreDatabaseSnapshot,
  validateBackupSnapshot
} from '../utils/exportHelper.js'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

// Non-sensitive scope minimal: hanya file buatan Cataty + email akun yang ditampilkan
const SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/userinfo.email'
].join(' ')

const BACKUP_FILENAME = 'cataty-backup.json'
const OAUTH_STATE_KEY = 'cataty_gdrive_oauth_state'
const OAUTH_STATE_MAX_AGE_MS = 10 * 60 * 1000
const AUTO_BACKUP_DEBOUNCE_MS = 20000
const TOKEN_EXPIRY_BUFFER_MS = 60000
const FETCH_TIMEOUT_MS = 20000
const TOKEN_TIMEOUT_MS = 60000

const safeGetItem = (key) => {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

const safeSetItem = (key, value) => {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(key, value)
  } catch {
    // Abaikan jika penyimpanan diblokir/penuh (SecurityError / QuotaExceededError)
  }
}

const safeRemoveItem = (key) => {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.removeItem(key)
  } catch {
    // Abaikan jika penyimpanan diblokir
  }
}

const safeSessionGet = (key) => {
  try {
    if (typeof sessionStorage === 'undefined') return null
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}

const safeSessionSet = (key, value) => {
  try {
    if (typeof sessionStorage === 'undefined') return
    sessionStorage.setItem(key, value)
  } catch {
    // Abaikan jika penyimpanan sesi diblokir
  }
}

const safeSessionRemove = (key) => {
  try {
    if (typeof sessionStorage === 'undefined') return
    sessionStorage.removeItem(key)
  } catch {
    // Abaikan jika penyimpanan sesi diblokir
  }
}

const createOAuthState = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

const isStandalonePwa = () => {
  if (typeof window === 'undefined') return false
  try {
    if (window.matchMedia?.('(display-mode: standalone)').matches) return true
  } catch {
    // Abaikan browser tanpa matchMedia
  }
  return window.navigator?.standalone === true
}

const loadJson = (key, fallback) => {
  try {
    const raw = safeGetItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

// Bersihkan sisa token lama di localStorage (token OAuth kini hanya disimpan di memori)
safeRemoveItem('cataty_gdrive_token')
safeRemoveItem('cataty_gdrive_token_expires')

const accessToken = ref(null)
const tokenExpiresAt = ref(0)
const userProfile = ref(loadJson('cataty_gdrive_user', null))
const lastBackupTime = ref(safeGetItem('cataty_gdrive_last_backup') || null)
const lastKnownRemoteMtime = ref(safeGetItem('cataty_gdrive_remote_mtime') || '')
const remoteConflictFile = ref(null)
const duplicateFileCount = ref(0)
const revisions = ref([])
const isLoadingRevisions = ref(false)
const autoBackupEnabled = ref(safeGetItem('cataty_auto_backup') !== 'false')
const hasPendingBackup = ref(safeGetItem('cataty_pending_backup') === 'true')
const isConnecting = ref(false)
const isCheckingSync = ref(false)
const isBackingUp = ref(false)
const isRestoring = ref(false)
const statusMessage = ref('')
const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true)

let autoBackupTimer = null
let listenersAttached = false
let mutationEpoch = 0
let authEpoch = 0

const clearAutoBackupTimer = () => {
  if (autoBackupTimer) {
    clearTimeout(autoBackupTimer)
    autoBackupTimer = null
  }
}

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
    safeRemoveItem('cataty_gdrive_token')
    safeRemoveItem('cataty_gdrive_token_expires')
  }

  const setRemoteMtime = (mtime) => {
    const val = mtime || ''
    lastKnownRemoteMtime.value = val
    if (val) {
      safeSetItem('cataty_gdrive_remote_mtime', val)
    } else {
      safeRemoveItem('cataty_gdrive_remote_mtime')
    }
  }

  const markPending = (flag) => {
    hasPendingBackup.value = flag
    if (flag) {
      safeSetItem('cataty_pending_backup', 'true')
    } else {
      safeRemoveItem('cataty_pending_backup')
    }
  }

  const setAutoBackupEnabled = (val) => {
    autoBackupEnabled.value = Boolean(val)
    safeSetItem('cataty_auto_backup', String(autoBackupEnabled.value))
  }

  const fetchAndStoreUserProfile = async (token, reqAuthEpoch) => {
    try {
      const infoRes = await fetchWithTimeout(
        'https://www.googleapis.com/oauth2/v3/userinfo',
        { headers: { Authorization: `Bearer ${token}` } },
        10000
      )
      if (reqAuthEpoch !== authEpoch) {
        const staleErr = new Error('Koneksi Google Drive telah diputus.')
        staleErr.isUserCancelled = true
        throw staleErr
      }
      if (infoRes.ok) {
        const profile = await infoRes.json()
        const prevEmail = userProfile.value?.email || ''
        const nextEmail = profile.email || ''
        if (prevEmail && nextEmail && prevEmail !== nextEmail) {
          setRemoteMtime('')
          remoteConflictFile.value = null
          duplicateFileCount.value = 0
          revisions.value = []
          lastBackupTime.value = null
          safeRemoveItem('cataty_gdrive_last_backup')
        }
        userProfile.value = { email: nextEmail }
        safeSetItem('cataty_gdrive_user', JSON.stringify(userProfile.value))
      }
    } catch (err) {
      if (err?.isUserCancelled) throw err
      // Abaikan error profil opsional
    }
  }

  const startRedirectAuth = (promptType = '', postAuthAction = null) => {
    if (!CLIENT_ID) {
      throw new Error('VITE_GOOGLE_CLIENT_ID belum dikonfigurasi pada environment.')
    }
    if (typeof window === 'undefined') {
      throw new Error('Lingkungan browser tidak tersedia untuk autentikasi Google.')
    }

    const state = createOAuthState()
    safeSessionSet(
      OAUTH_STATE_KEY,
      JSON.stringify({
        state,
        createdAt: Date.now(),
        ...(postAuthAction ? { postAuthAction } : {})
      })
    )

    const redirectUri = window.location.origin
    const params = new URLSearchParams({
      client_id: CLIENT_ID,
      redirect_uri: redirectUri,
      response_type: 'token',
      scope: SCOPES,
      state,
      include_granted_scopes: 'true'
    })
    if (promptType) {
      params.set('prompt', promptType)
    }
    if (promptType !== 'select_account' && userProfile.value?.email) {
      params.set('login_hint', userProfile.value.email)
    }

    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
    window.location.assign(authUrl)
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

      const reqAuthEpoch = authEpoch
      try {
        const tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPES,
          hint: promptType === 'select_account' ? undefined : userProfile.value?.email || undefined,
          callback: async (resp) => {
            if (reqAuthEpoch !== authEpoch) {
              const staleErr = new Error('Koneksi Google Drive telah diputus.')
              staleErr.isUserCancelled = true
              finishReject(staleErr)
              return
            }
            if (!resp || resp.error) {
              const errObj = new Error(
                resp?.error === 'access_denied'
                  ? 'Izin Google ditolak.'
                  : resp?.error || 'Gagal memperoleh izin akses Google.'
              )
              if (resp?.error === 'access_denied') {
                errObj.isUserCancelled = true
              }
              finishReject(errObj)
              return
            }

            // Token hanya disimpan di memori (bukan localStorage)
            accessToken.value = resp.access_token
            tokenExpiresAt.value = Date.now() + (resp.expires_in || 3500) * 1000

            try {
              await fetchAndStoreUserProfile(resp.access_token, reqAuthEpoch)
            } catch (err) {
              if (err?.isUserCancelled) {
                finishReject(err)
                return
              }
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

  const ensureToken = async (interactive = false, { postAuthAction = null } = {}) => {
    if (hasValidToken()) {
      return accessToken.value
    }

    clearTokenOnly()
    if (!interactive) {
      throw createAuthExpiredError()
    }

    // Pada mode PWA standalone (terutama iOS/WebKit), gunakan OAuth redirect
    // di tab utama agar keyboard selalu muncul dan tidak terblokir popup overlay.
    if (isStandalonePwa()) {
      const promptType = userProfile.value?.email ? '' : 'select_account'
      startRedirectAuth(promptType, postAuthAction)
      const redirectErr = new Error('Mengalihkan ke halaman login Google...')
      redirectErr.isRedirecting = true
      throw redirectErr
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

  const runWithTokenRetry = async (interactive, fn, options = {}) => {
    let token = await ensureToken(interactive, options)
    try {
      return await fn(token)
    } catch (err) {
      if (err?.isAuthExpired && interactive) {
        clearTokenOnly()
        token = await ensureToken(true, options)
        return await fn(token)
      }
      throw err
    }
  }

  const findBackupFiles = async (token) => {
    const q = encodeURIComponent(`name='${BACKUP_FILENAME}' and trashed=false`)
    const res = await fetchWithTimeout(
      `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime,size)&orderBy=modifiedTime%20desc&pageSize=10&spaces=drive`,
      { headers: { Authorization: `Bearer ${token}` } }
    )
    if (res.status === 401) {
      clearTokenOnly()
      throw createAuthExpiredError()
    }
    if (!res.ok) throw new Error('Gagal mencari file cadangan di Google Drive.')
    const json = await res.json()
    const files = Array.isArray(json.files) ? json.files : []
    duplicateFileCount.value = Math.max(0, files.length - 1)
    return {
      file: files[0] || null,
      duplicateCount: Math.max(0, files.length - 1),
      files
    }
  }

  const findBackupFileId = async (token) => {
    const { file } = await findBackupFiles(token)
    return file
  }

  const startAutoBackupTimer = () => {
    clearAutoBackupTimer()
    if (!autoBackupEnabled.value || !isConnected.value || remoteConflictFile.value) return

    autoBackupTimer = setTimeout(() => {
      autoBackupTimer = null
      if (isSyncing.value) {
        startAutoBackupTimer()
        return
      }
      if (
        isOnline.value &&
        isConnected.value &&
        hasPendingBackup.value &&
        !remoteConflictFile.value &&
        hasValidToken()
      ) {
        backupNow({ interactive: false })
      } else if (isConnected.value && hasPendingBackup.value && !hasValidToken()) {
        statusMessage.value =
          'Sesi Google berakhir — tekan Sinkronkan Sekarang untuk memperbarui sesi.'
      }
    }, AUTO_BACKUP_DEBOUNCE_MS)
  }

  const performUpload = async (token, existingFile, preExportedSnapshot = null, snapshotEpoch = null) => {
    clearAutoBackupTimer()
    const reqAuthEpoch = authEpoch
    const uploadEpoch = snapshotEpoch ?? mutationEpoch
    const snapshot = preExportedSnapshot || (await exportDatabaseSnapshot(database))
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
    if (uploadRes.status === 404 && existingFile) {
      remoteConflictFile.value = {
        id: null,
        name: BACKUP_FILENAME,
        modifiedTime: lastKnownRemoteMtime.value || '',
        remoteDeleted: true
      }
      throw new Error(
        'File cadangan di Google Drive tidak ditemukan lagi (mungkin dihapus). Tekan Sinkronkan Sekarang lalu pilih timpa untuk membuat ulang.'
      )
    }
    if (!uploadRes.ok) {
      throw new Error('Gagal mengunggah cadangan ke Google Drive.')
    }

    const uploaded = await uploadRes.json().catch(() => ({}))
    if (reqAuthEpoch !== authEpoch) {
      return false
    }
    if (uploaded?.modifiedTime) {
      setRemoteMtime(uploaded.modifiedTime)
    }
    remoteConflictFile.value = null

    const nowIso = new Date().toISOString()
    lastBackupTime.value = nowIso
    safeSetItem('cataty_gdrive_last_backup', nowIso)

    if (mutationEpoch === uploadEpoch) {
      markPending(false)
      statusMessage.value =
        duplicateFileCount.value > 0
          ? `Cadangan Google Drive berhasil (peringatan: terdeteksi ${duplicateFileCount.value + 1} file ${BACKUP_FILENAME} di Drive).`
          : 'Cadangan Google Drive berhasil.'
    } else {
      markPending(true)
      statusMessage.value =
        'Ada perubahan baru saat upload berlangsung — menunggu sinkronisasi berikutnya.'
      startAutoBackupTimer()
    }
    return true
  }

  const checkRemoteAfterConnect = async (token) => {
    try {
      const { file: existingFile, duplicateCount } = await findBackupFiles(token)
      if (existingFile && existingFile.modifiedTime !== lastKnownRemoteMtime.value) {
        remoteConflictFile.value = existingFile
        statusMessage.value =
          duplicateCount > 0
            ? `Terdeteksi ${duplicateCount + 1} file cadangan di Google Drive! Pulihkan atau rapikan duplikat sebelum backup.`
            : 'Cadangan ditemukan di Google Drive! Pulihkan data terlebih dahulu sebelum backup.'
      } else if (!existingFile && lastKnownRemoteMtime.value) {
        remoteConflictFile.value = {
          id: null,
          name: BACKUP_FILENAME,
          modifiedTime: lastKnownRemoteMtime.value,
          remoteDeleted: true
        }
        statusMessage.value =
          'File cadangan sebelumnya tidak ditemukan di Google Drive. Konfirmasi sebelum membuat cadangan baru.'
      } else {
        remoteConflictFile.value = null
        if (duplicateCount > 0) {
          statusMessage.value = `Terhubung. Peringatan: ada ${duplicateCount + 1} file ${BACKUP_FILENAME} di Google Drive.`
        }
      }
    } catch {
      // Jangan gagalkan proses connect bila pengecekan metadata sementara gagal
    }
  }

  const connect = async () => {
    if (isConnecting.value || isSyncing.value) return { status: 'busy' }
    isConnecting.value = true
    statusMessage.value = ''
    try {
      const token = await ensureToken(true)
      statusMessage.value = 'Terhubung ke Google Drive.'
      await checkRemoteAfterConnect(token)
      return { status: 'connected' }
    } catch (err) {
      if (err?.isRedirecting) {
        statusMessage.value = 'Mengalihkan ke halaman login Google...'
        return { status: 'redirecting' }
      }
      throw err
    } finally {
      isConnecting.value = false
    }
  }

  const handleOAuthRedirectCallback = async () => {
    if (typeof window === 'undefined') return { handled: false }
    const rawHash = window.location.hash || ''
    if (!rawHash || (!rawHash.includes('access_token=') && !rawHash.includes('error='))) {
      return { handled: false }
    }

    const params = new URLSearchParams(rawHash.startsWith('#') ? rawHash.slice(1) : rawHash)

    // Hapus token/error dari URL hash secepat mungkin agar tidak tersisa di riwayat browser
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    } catch {
      // Abaikan jika replaceState diblokir
    }

    const returnedState = params.get('state') || ''
    let savedState = null
    try {
      const rawSaved = safeSessionGet(OAUTH_STATE_KEY)
      savedState = rawSaved ? JSON.parse(rawSaved) : null
    } catch {
      savedState = null
    }
    safeSessionRemove(OAUTH_STATE_KEY)

    const stateAgeMs = savedState?.createdAt ? Date.now() - savedState.createdAt : Infinity
    if (!savedState?.state || returnedState !== savedState.state || stateAgeMs > OAUTH_STATE_MAX_AGE_MS) {
      statusMessage.value = 'Sesi login Google tidak valid atau sudah kedaluwarsa. Silakan coba lagi.'
      return { handled: true, status: 'error', openBackupTab: true }
    }

    const oauthError = params.get('error')
    if (oauthError) {
      statusMessage.value =
        oauthError === 'access_denied'
          ? 'Izin Google ditolak.'
          : 'Login Google gagal. Silakan coba lagi.'
      return { handled: true, status: 'error', openBackupTab: true }
    }

    const token = params.get('access_token')
    if (!token) {
      return { handled: false }
    }

    const postAuthAction = savedState?.postAuthAction || null
    const expiresInSec = Number(params.get('expires_in')) || 3500
    const reqAuthEpoch = authEpoch
    accessToken.value = token
    tokenExpiresAt.value = Date.now() + expiresInSec * 1000
    isConnecting.value = true
    statusMessage.value = 'Terhubung ke Google Drive.'

    try {
      await fetchAndStoreUserProfile(token, reqAuthEpoch)

      if (postAuthAction === 'sync') {
        if (!isOnline.value) {
          markPending(true)
          statusMessage.value = 'Sedang offline — cadangan menunggu koneksi.'
          return { handled: true, status: 'connected', openBackupTab: true }
        }
        const snapshotEpoch = mutationEpoch
        const snapshot = await exportDatabaseSnapshot(database)
        const existingFile = await findBackupFileId(token)
        const conflict = evaluateRemoteConflict(existingFile, false)
        if (conflict) {
          remoteConflictFile.value = conflict
          statusMessage.value = conflict.remoteDeleted
            ? 'File cadangan sebelumnya tidak ditemukan di Google Drive. Konfirmasi sebelum membuat cadangan baru.'
            : 'Cadangan di Google Drive lebih baru atau belum disinkronkan di perangkat ini.'
          return { handled: true, status: 'conflict', openBackupTab: true }
        }

        isConnecting.value = false
        isBackingUp.value = true
        try {
          await performUpload(token, existingFile, snapshot, snapshotEpoch)
        } finally {
          isBackingUp.value = false
        }
        return { handled: true, status: 'backed_up', openBackupTab: true }
      }

      await checkRemoteAfterConnect(token)
      return { handled: true, status: 'connected', openBackupTab: true }
    } catch (err) {
      statusMessage.value = err?.message || 'Gagal menyelesaikan koneksi Google Drive.'
      return { handled: true, status: 'error', openBackupTab: true }
    } finally {
      isConnecting.value = false
      isBackingUp.value = false
    }
  }

  const disconnect = () => {
    authEpoch += 1
    clearAutoBackupTimer()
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
    duplicateFileCount.value = 0
    revisions.value = []
    userProfile.value = null
    lastBackupTime.value = null
    safeRemoveItem('cataty_gdrive_user')
    safeRemoveItem('cataty_gdrive_last_backup')
    statusMessage.value = 'Koneksi Google Drive diputus.'
  }

  const evaluateRemoteConflict = (existingFile, force) => {
    if (force) return null
    if (
      existingFile &&
      (!lastKnownRemoteMtime.value || existingFile.modifiedTime !== lastKnownRemoteMtime.value)
    ) {
      return existingFile
    }
    if (!existingFile && lastKnownRemoteMtime.value) {
      return {
        id: null,
        name: BACKUP_FILENAME,
        modifiedTime: lastKnownRemoteMtime.value,
        remoteDeleted: true
      }
    }
    return null
  }

  const backupNow = async ({ interactive = true, force = false } = {}) => {
    if (isSyncing.value || isConnecting.value) return false
    clearAutoBackupTimer()
    if (!isOnline.value) {
      markPending(true)
      statusMessage.value = 'Sedang offline — cadangan menunggu koneksi.'
      return false
    }

    isBackingUp.value = true
    try {
      return await runWithTokenRetry(interactive, async (token) => {
        const snapshotEpoch = mutationEpoch
        const snapshot = await exportDatabaseSnapshot(database)
        const existingFile = await findBackupFileId(token)

        const conflict = evaluateRemoteConflict(existingFile, force)
        if (conflict) {
          remoteConflictFile.value = conflict
          statusMessage.value = conflict.remoteDeleted
            ? 'Backup dijeda: file cadangan sebelumnya hilang dari Google Drive. Konfirmasi untuk membuat ulang.'
            : 'Backup dibatalkan demi keamanan: Google Drive memiliki cadangan yang belum disinkronkan di perangkat ini.'
          if (interactive) {
            throw new Error(
              conflict.remoteDeleted
                ? 'File cadangan sebelumnya tidak ditemukan di Google Drive. Pilih "Tetap Timpa Drive" untuk membuat cadangan baru.'
                : 'Google Drive sudah memiliki cadangan yang lebih baru atau belum dipulihkan di perangkat ini. Pilih "Pulihkan Drive" terlebih dahulu agar data lama tidak tertimpa.'
            )
          }
          return false
        }

        return await performUpload(token, existingFile, snapshot, snapshotEpoch)
      })
    } catch (err) {
      if (err?.isRedirecting) return false
      if (!remoteConflictFile.value) {
        markPending(true)
      }
      statusMessage.value = err?.message || 'Backup tertunda.'
      if (interactive) throw err
      return false
    } finally {
      isBackingUp.value = false
    }
  }

  const restoreFromDrive = async (onRestored) => {
    if (isSyncing.value || isConnecting.value) return false
    clearAutoBackupTimer()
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
        mutationEpoch += 1
        setRemoteMtime(existingFile.modifiedTime || '')
        remoteConflictFile.value = null
        revisions.value = []
        markPending(false)
        if (typeof onRestored === 'function') {
          await onRestored()
        }
        statusMessage.value = 'Data berhasil dipulihkan dari Google Drive.'
        return true
      })
    } catch (err) {
      if (err?.isRedirecting) {
        statusMessage.value = 'Mengalihkan ke halaman login Google...'
        return false
      }
      throw err
    } finally {
      isRestoring.value = false
    }
  }

  const listBackupRevisions = async () => {
    if (isSyncing.value || isConnecting.value) return revisions.value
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
    } catch (err) {
      if (err?.isRedirecting) {
        statusMessage.value = 'Mengalihkan ke halaman login Google...'
        return revisions.value
      }
      throw err
    } finally {
      isLoadingRevisions.value = false
    }
  }

  const restoreFromRevision = async (fileId, revisionId, onRestored) => {
    if (isSyncing.value) return false
    clearAutoBackupTimer()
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
        validateBackupSnapshot(snapshot)

        let latestMeta = null
        try {
          latestMeta = await findBackupFileId(token)
        } catch (metaErr) {
          if (metaErr?.isAuthExpired) throw metaErr
        }

        await restoreDatabaseSnapshot(database, snapshot)
        mutationEpoch += 1
        setRemoteMtime('')
        remoteConflictFile.value = latestMeta || {
          id: fileId,
          name: BACKUP_FILENAME,
          modifiedTime: ''
        }
        markPending(false)

        if (typeof onRestored === 'function') {
          await onRestored()
        }
        statusMessage.value =
          'Versi cadangan lama dipulihkan di perangkat ini. Google Drive belum diubah — tekan Sinkronkan Sekarang lalu pilih Timpa jika ingin mengganti cadangan Drive.'
        return true
      })
    } catch (err) {
      if (err?.isRedirecting) {
        statusMessage.value = 'Mengalihkan ke halaman login Google...'
        return false
      }
      throw err
    } finally {
      isRestoring.value = false
    }
  }

  const syncNow = async () => {
    if (isSyncing.value || isConnecting.value) return { status: 'busy' }
    clearAutoBackupTimer()
    if (!isOnline.value) {
      markPending(true)
      statusMessage.value = 'Sedang offline — cadangan menunggu koneksi.'
      return { status: 'offline' }
    }

    isCheckingSync.value = true
    try {
      return await runWithTokenRetry(
        true,
        async (token) => {
          const snapshotEpoch = mutationEpoch
          const snapshot = await exportDatabaseSnapshot(database)
          const existingFile = await findBackupFileId(token)
          const conflict = evaluateRemoteConflict(existingFile, false)
          if (conflict) {
            remoteConflictFile.value = conflict
            statusMessage.value = conflict.remoteDeleted
              ? 'File cadangan sebelumnya tidak ditemukan di Google Drive. Konfirmasi sebelum membuat cadangan baru.'
              : 'Cadangan di Google Drive lebih baru atau belum disinkronkan di perangkat ini.'
            return { status: 'conflict', remoteFile: conflict }
          }

          isBackingUp.value = true
          isCheckingSync.value = false
          await performUpload(token, existingFile, snapshot, snapshotEpoch)
          return { status: 'backed_up' }
        },
        { postAuthAction: 'sync' }
      )
    } catch (err) {
      if (err?.isRedirecting) return { status: 'redirecting' }
      if (!remoteConflictFile.value) {
        markPending(true)
      }
      statusMessage.value = err?.message || 'Gagal menyinkronkan ke Google Drive.'
      throw err
    } finally {
      isCheckingSync.value = false
      isBackingUp.value = false
    }
  }

  const scheduleAutoBackup = () => {
    mutationEpoch += 1
    markPending(true)
    startAutoBackupTimer()
  }

  const notifyLocalImport = () => {
    clearAutoBackupTimer()
    mutationEpoch += 1
    markPending(true)
    if (remoteConflictFile.value) {
      statusMessage.value =
        'Data lokal diganti dari file JSON. Ada konflik Drive — tekan Sinkronkan Sekarang untuk memilih.'
      return
    }
    if (isConnected.value) {
      statusMessage.value =
        'Data lokal diganti dari file JSON — menunggu sinkronisasi ke Google Drive.'
      startAutoBackupTimer()
    }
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
    duplicateFileCount,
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
    handleOAuthRedirectCallback,
    disconnect,
    syncNow,
    backupNow,
    restoreFromDrive,
    listBackupRevisions,
    restoreFromRevision,
    scheduleAutoBackup,
    notifyLocalImport,
    initNetworkWatchers
  }
}
