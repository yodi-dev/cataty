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

const loadJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

const getInitialToken = () => {
  const token = localStorage.getItem('cataty_gdrive_token')
  const expiresAt = parseInt(localStorage.getItem('cataty_gdrive_token_expires') || '0', 10)
  return token && expiresAt > Date.now() ? token : null
}

const accessToken = ref(getInitialToken())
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

export function useGoogleDrive(database = defaultDb) {
  const isConnected = computed(() => Boolean(userProfile.value))
  const isConfigured = computed(() => Boolean(CLIENT_ID))
  const isSyncing = computed(() => isCheckingSync.value || isBackingUp.value || isRestoring.value)

  const clearTokenOnly = () => {
    accessToken.value = null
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

      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPES,
        callback: async (resp) => {
          if (resp.error) {
            reject(new Error(resp.error === 'access_denied' ? 'Izin Google ditolak.' : resp.error))
            return
          }

          accessToken.value = resp.access_token
          const expiresAt = Date.now() + (resp.expires_in || 3500) * 1000
          localStorage.setItem('cataty_gdrive_token', resp.access_token)
          localStorage.setItem('cataty_gdrive_token_expires', String(expiresAt))

          try {
            const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { Authorization: `Bearer ${resp.access_token}` }
            })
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

          resolve(resp.access_token)
        }
      })

      tokenClient.requestAccessToken({ prompt: promptType })
    })
  }

  const ensureToken = async (interactive = false) => {
    const expiresAt = parseInt(localStorage.getItem('cataty_gdrive_token_expires') || '0', 10)
    if (accessToken.value && expiresAt > Date.now()) {
      return accessToken.value
    }
    try {
      return await requestToken('')
    } catch (err) {
      if (interactive) {
        return await requestToken('select_account')
      }
      throw err
    }
  }

  const connect = async () => {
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

  const findBackupFileId = async (token) => {
    const q = encodeURIComponent(`name='${BACKUP_FILENAME}' and trashed=false`)
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime,size)&spaces=drive`,
      { headers: { Authorization: `Bearer ${token}` } }
    )
    if (res.status === 401) {
      clearTokenOnly()
      throw new Error('Sesi Google Drive berakhir. Silakan hubungkan ulang.')
    }
    if (!res.ok) throw new Error('Gagal mencari file cadangan di Google Drive.')
    const json = await res.json()
    return json.files?.[0] || null
  }

  const backupNow = async ({ interactive = true, force = false } = {}) => {
    if (isBackingUp.value) return false
    if (!isOnline.value) {
      markPending(true)
      statusMessage.value = 'Sedang offline — cadangan menunggu koneksi.'
      return false
    }

    isBackingUp.value = true
    try {
      const token = await ensureToken(interactive)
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

      const uploadRes = await fetch(url, {
        method: existingFile ? 'PATCH' : 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`
        },
        body
      })

      if (uploadRes.status === 401) {
        clearTokenOnly()
        throw new Error('Sesi Google Drive berakhir. Silakan hubungkan ulang.')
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
    isRestoring.value = true
    try {
      const token = await ensureToken(true)
      const existingFile = await findBackupFileId(token)
      if (!existingFile) {
        throw new Error('File cadangan cataty-backup.json tidak ditemukan di Google Drive.')
      }

      const dlRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${existingFile.id}?alt=media`,
        { headers: { Authorization: `Bearer ${token}` } }
      )
      if (dlRes.status === 401) {
        clearTokenOnly()
        throw new Error('Sesi Google Drive berakhir. Silakan hubungkan ulang.')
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
    } finally {
      isRestoring.value = false
    }
  }

  const listBackupRevisions = async () => {
    isLoadingRevisions.value = true
    try {
      const token = await ensureToken(true)
      const existingFile = await findBackupFileId(token)
      if (!existingFile) {
        revisions.value = []
        return []
      }

      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${existingFile.id}/revisions?fields=revisions(id,modifiedTime,size)`,
        { headers: { Authorization: `Bearer ${token}` } }
      )
      if (res.status === 401) {
        clearTokenOnly()
        throw new Error('Sesi Google Drive berakhir. Silakan hubungkan ulang.')
      }
      if (!res.ok) throw new Error('Gagal memuat riwayat versi Google Drive.')

      const json = await res.json()
      const list = (json.revisions || [])
        .map((r) => ({ ...r, fileId: existingFile.id }))
        .sort((a, b) => String(b.modifiedTime).localeCompare(String(a.modifiedTime)))
      revisions.value = list
      return list
    } finally {
      isLoadingRevisions.value = false
    }
  }

  const restoreFromRevision = async (fileId, revisionId, onRestored) => {
    isRestoring.value = true
    try {
      const token = await ensureToken(true)
      const dlRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${fileId}/revisions/${revisionId}?alt=media`,
        { headers: { Authorization: `Bearer ${token}` } }
      )
      if (dlRes.status === 401) {
        clearTokenOnly()
        throw new Error('Sesi Google Drive berakhir. Silakan hubungkan ulang.')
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
    let conflictFile = null
    try {
      const token = await ensureToken(true)
      const existingFile = await findBackupFileId(token)
      if (
        existingFile &&
        (!lastKnownRemoteMtime.value || existingFile.modifiedTime !== lastKnownRemoteMtime.value)
      ) {
        remoteConflictFile.value = existingFile
        statusMessage.value =
          'Cadangan di Google Drive lebih baru atau belum disinkronkan di perangkat ini.'
        conflictFile = existingFile
      }
    } finally {
      isCheckingSync.value = false
    }

    if (conflictFile) {
      return { status: 'conflict', remoteFile: conflictFile }
    }

    const ok = await backupNow({ interactive: true })
    return { status: ok ? 'backed_up' : 'skipped' }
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
        !remoteConflictFile.value
      ) {
        backupNow({ interactive: false })
      }
    }, AUTO_BACKUP_DEBOUNCE_MS)
  }

  const initNetworkWatchers = () => {
    if (listenersAttached || typeof window === 'undefined') return
    listenersAttached = true

    window.addEventListener('online', () => {
      isOnline.value = true
      if (autoBackupEnabled.value && isConnected.value && hasPendingBackup.value) {
        backupNow({ interactive: false })
      }
    })

    window.addEventListener('offline', () => {
      isOnline.value = false
    })

    document.addEventListener('visibilitychange', () => {
      if (
        document.visibilityState === 'hidden' &&
        autoBackupEnabled.value &&
        isConnected.value &&
        hasPendingBackup.value &&
        isOnline.value
      ) {
        backupNow({ interactive: false })
      }
    })
  }

  return {
    isOnline,
    isConfigured,
    isConnected,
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
