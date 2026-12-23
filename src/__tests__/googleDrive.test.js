import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import Dexie from 'dexie'
import { createCatatyStore } from '../composables/useCatatyDB.js'
import { exportDatabaseSnapshot } from '../utils/exportHelper.js'

function createTestDb(name) {
  const testDb = new Dexie(name)
  testDb.version(1).stores({
    accounts:
      'id, name, type, include_in_available_balance, show_balance_on_dashboard, is_active, created_at',
    categories: 'id, name, type, parent_id, is_system, is_active',
    merchants: 'id, name, is_active',
    transactions:
      'id, type, title, transaction_date, account_id, from_account_id, to_account_id, merchant_id, source_type, source_id, deleted_at, created_at',
    transaction_items: 'id, transaction_id, category_id',
    reconciliations: 'id, account_id, transaction_id, reconciled_at',
    receivables: 'id, person_name, account_id, status, due_date, created_at',
    receivable_payments: 'id, receivable_id, account_id, transaction_id, paid_at',
    debts: 'id, lender_name, account_id, status, due_date, created_at',
    debt_payments: 'id, debt_id, account_id, transaction_id, paid_at',
    budgets: 'id, category_id, month_key, &[category_id+month_key]',
    recurring_transactions: 'id, type, next_due_date, is_active'
  })
  return testDb
}

describe('useGoogleDrive Conflict Guard & Revisions Recovery', () => {
  let db
  let store
  let remoteDb
  let remoteStore
  let useGoogleDrive

  beforeEach(async () => {
    vi.resetModules()
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'test-client-id')
    localStorage.clear()

    window.google = {
      accounts: {
        oauth2: {
          initTokenClient: ({ callback }) => ({
            requestAccessToken: () =>
              callback({ access_token: 'mock-access-token', expires_in: 3600 })
          }),
          revoke: vi.fn((_t, cb) => cb?.())
        }
      }
    }

    const suffix = `${Date.now()}-${Math.random()}`
    db = createTestDb(`cataty-gd-local-${suffix}`)
    store = createCatatyStore(db)
    await store.init()

    remoteDb = createTestDb(`cataty-gd-remote-${suffix}`)
    remoteStore = createCatatyStore(remoteDb)
    await remoteStore.init()

    const mod = await import('../composables/useGoogleDrive.js')
    useGoogleDrive = mod.useGoogleDrive
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('mencegah penimpaan cadangan Drive pada PWA baru dan memunculkan konflik saat connect', async () => {
    const remoteFile = {
      id: 'file-123',
      name: 'cataty-backup.json',
      modifiedTime: '2026-12-08T18:00:00.000Z',
      size: '4096'
    }

    const fetchMock = vi.fn(async (url, opts) => {
      if (url.includes('/oauth2/v3/userinfo')) {
        return new Response(JSON.stringify({ name: 'Yodi', email: 'yodi@example.com' }), {
          status: 200
        })
      }
      if (url.includes('/drive/v3/files?q=')) {
        return new Response(JSON.stringify({ files: [remoteFile] }), { status: 200 })
      }
      if (url.includes('/upload/drive/v3/files')) {
        throw new Error(`Upload should NOT be called on conflict (${opts?.method})`)
      }
      return new Response('{}', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const drive = useGoogleDrive(db)
    await drive.connect()

    expect(drive.isConnected.value).toBe(true)
    expect(drive.remoteConflictFile.value).toMatchObject({ id: 'file-123' })

    // Auto-backup non-interactive harus dibatalkan (return false) tanpa mengunggah
    const silentRes = await drive.backupNow({ interactive: false })
    expect(silentRes).toBe(false)

    // Backup interaktif tanpa force harus melempar error agar tidak menimpa
    await expect(drive.backupNow({ interactive: true })).rejects.toThrow('Pulihkan Drive')

    const uploadCalls = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('/upload/drive/v3/files')
    )
    expect(uploadCalls).toHaveLength(0)
  })

  it('mengizinkan backup setelah restoreFromDrive menyinkronkan modifiedTime atau saat force: true', async () => {
    const mainAcc = remoteStore.accounts.value.find((a) => a.name === 'Rekening Utama')
    const foodCat = remoteStore.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )
    await remoteStore.createTransaction({
      type: 'expense',
      title: 'Soto Ayam',
      transaction_date: '2026-12-08T12:00',
      account_id: mainAcc.id,
      items: [{ description: 'Soto', category_id: foodCat.id, amount: 18000 }]
    })
    const remoteSnapshot = await exportDatabaseSnapshot(remoteDb)

    let currentMtime = '2026-12-08T18:00:00.000Z'
    const fetchMock = vi.fn(async (url, opts) => {
      if (url.includes('/oauth2/v3/userinfo')) {
        return new Response(JSON.stringify({ name: 'Yodi', email: 'yodi@example.com' }), {
          status: 200
        })
      }
      if (url.includes('/drive/v3/files?q=')) {
        return new Response(
          JSON.stringify({
            files: [{ id: 'file-123', name: 'cataty-backup.json', modifiedTime: currentMtime, size: '2048' }]
          }),
          { status: 200 }
        )
      }
      if (url.includes('/drive/v3/files/file-123?alt=media')) {
        return new Response(JSON.stringify(remoteSnapshot), { status: 200 })
      }
      if (url.includes('/upload/drive/v3/files/file-123') && opts?.method === 'PATCH') {
        currentMtime = '2026-12-08T18:10:00.000Z'
        return new Response(
          JSON.stringify({ id: 'file-123', modifiedTime: currentMtime, size: '2100' }),
          { status: 200 }
        )
      }
      return new Response('{}', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const drive = useGoogleDrive(db)
    await drive.connect()
    expect(drive.remoteConflictFile.value).not.toBeNull()

    await drive.restoreFromDrive(() => store.reloadAll())
    expect(drive.remoteConflictFile.value).toBeNull()
    expect(drive.lastKnownRemoteMtime.value).toBe('2026-12-08T18:00:00.000Z')
    expect(store.transactions.value.some((t) => t.title === 'Soto Ayam')).toBe(true)

    // Sekarang backup harus berhasil PATCH karena mtime sudah cocok
    const ok = await drive.backupNow({ interactive: true })
    expect(ok).toBe(true)
    expect(drive.lastKnownRemoteMtime.value).toBe('2026-12-08T18:10:00.000Z')
  })

  it('listBackupRevisions dan restoreFromRevision dapat memulihkan versi cadangan lama', async () => {
    const mainAcc = remoteStore.accounts.value.find((a) => a.name === 'Rekening Utama')
    const foodCat = remoteStore.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )
    await remoteStore.createTransaction({
      type: 'expense',
      title: 'Data Lama Sebelum Ketimpa',
      transaction_date: '2026-12-08T09:00',
      account_id: mainAcc.id,
      items: [{ description: 'Item Lama', category_id: foodCat.id, amount: 45000 }]
    })
    const oldSnapshot = await exportDatabaseSnapshot(remoteDb)

    const fetchMock = vi.fn(async (url) => {
      if (url.includes('/oauth2/v3/userinfo')) {
        return new Response(JSON.stringify({ name: 'Yodi', email: 'yodi@example.com' }), {
          status: 200
        })
      }
      if (url.includes('/drive/v3/files?q=')) {
        return new Response(
          JSON.stringify({
            files: [
              {
                id: 'file-123',
                name: 'cataty-backup.json',
                modifiedTime: '2026-12-08T18:25:00.000Z',
                size: '500'
              }
            ]
          }),
          { status: 200 }
        )
      }
      if (url.includes('/drive/v3/files/file-123/revisions?fields=')) {
        return new Response(
          JSON.stringify({
            revisions: [
              { id: 'rev-1', modifiedTime: '2026-12-08T17:00:00.000Z', size: '4096' },
              { id: 'rev-2', modifiedTime: '2026-12-08T18:25:00.000Z', size: '500' }
            ]
          }),
          { status: 200 }
        )
      }
      if (url.includes('/drive/v3/files/file-123/revisions/rev-1?alt=media')) {
        return new Response(JSON.stringify(oldSnapshot), { status: 200 })
      }
      return new Response('{}', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const drive = useGoogleDrive(db)
    await drive.connect()

    const revs = await drive.listBackupRevisions()
    expect(revs).toHaveLength(2)
    expect(revs[0].id).toBe('rev-2')
    expect(revs[1].id).toBe('rev-1')

    await drive.restoreFromRevision('file-123', 'rev-1', () => store.reloadAll())
    expect(store.transactions.value.some((t) => t.title === 'Data Lama Sebelum Ketimpa')).toBe(
      true
    )
    // P1: restoreFromRevision tidak boleh diam-diam memicu auto-overwrite cadangan terbaru di Drive
    expect(drive.hasPendingBackup.value).toBe(false)
    expect(drive.lastKnownRemoteMtime.value).toBe('')
    expect(drive.remoteConflictFile.value).toMatchObject({
      id: 'file-123',
      modifiedTime: '2026-12-08T18:25:00.000Z'
    })

    const uploadCalls = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes('/upload/drive/v3/files')
    )
    expect(uploadCalls).toHaveLength(0)
  })

  it('syncNow mendeteksi konflik sebelum backup dan mengunggah jika Drive sudah sinkron', async () => {
    const mainAcc = remoteStore.accounts.value.find((a) => a.name === 'Rekening Utama')
    const foodCat = remoteStore.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )
    await remoteStore.createTransaction({
      type: 'expense',
      title: 'Kopi Susu',
      transaction_date: '2026-12-08T14:00',
      account_id: mainAcc.id,
      items: [{ description: 'Kopi', category_id: foodCat.id, amount: 22000 }]
    })
    const remoteSnapshot = await exportDatabaseSnapshot(remoteDb)

    let currentMtime = '2026-12-08T19:00:00.000Z'
    const fetchMock = vi.fn(async (url, opts) => {
      if (url.includes('/oauth2/v3/userinfo')) {
        return new Response(JSON.stringify({ name: 'Yodi', email: 'yodi@example.com' }), {
          status: 200
        })
      }
      if (url.includes('/drive/v3/files?q=')) {
        return new Response(
          JSON.stringify({
            files: [
              { id: 'file-123', name: 'cataty-backup.json', modifiedTime: currentMtime, size: '2048' }
            ]
          }),
          { status: 200 }
        )
      }
      if (url.includes('/drive/v3/files/file-123?alt=media')) {
        return new Response(JSON.stringify(remoteSnapshot), { status: 200 })
      }
      if (url.includes('/upload/drive/v3/files/file-123') && opts?.method === 'PATCH') {
        currentMtime = '2026-12-08T19:05:00.000Z'
        return new Response(
          JSON.stringify({ id: 'file-123', modifiedTime: currentMtime, size: '2200' }),
          { status: 200 }
        )
      }
      return new Response('{}', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const drive = useGoogleDrive(db)
    await drive.connect()

    const conflictRes = await drive.syncNow()
    expect(conflictRes.status).toBe('conflict')
    expect(conflictRes.remoteFile).toMatchObject({ id: 'file-123' })
    expect(drive.remoteConflictFile.value).toMatchObject({ id: 'file-123' })
    expect(
      fetchMock.mock.calls.filter(([u]) => String(u).includes('/upload/drive/v3/files'))
    ).toHaveLength(0)

    await drive.restoreFromDrive(() => store.reloadAll())
    const syncRes = await drive.syncNow()
    expect(syncRes.status).toBe('backed_up')
    expect(drive.lastKnownRemoteMtime.value).toBe('2026-12-08T19:05:00.000Z')
  })

  it('tidak nge-stuck saat pop-up login ditutup atau diblokir browser (error_callback)', async () => {
    window.google.accounts.oauth2.initTokenClient = ({ error_callback }) => ({
      requestAccessToken: () => error_callback({ type: 'popup_closed' })
    })

    const drive = useGoogleDrive(db)
    await expect(drive.connect()).rejects.toThrow(/dibatalkan/i)
    expect(drive.isConnecting.value).toBe(false)
    expect(drive.isSyncing.value).toBe(false)

    window.google.accounts.oauth2.initTokenClient = ({ error_callback }) => ({
      requestAccessToken: () => error_callback({ type: 'popup_failed_to_open' })
    })

    await expect(drive.syncNow()).rejects.toThrow(/diblokir/i)
    expect(drive.isSyncing.value).toBe(false)
    expect(drive.isBackingUp.value).toBe(false)
  })

  it('auto-backup non-interaktif saat token expired tidak memanggil pop-up dan tidak nge-stuck', async () => {
    const reqSpy = vi.fn()
    window.google.accounts.oauth2.initTokenClient = ({ callback }) => ({
      requestAccessToken: () => {
        reqSpy()
        callback({ access_token: 'mock-access-token', expires_in: 3600 })
      }
    })

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.includes('/oauth2/v3/userinfo')) {
          return new Response(JSON.stringify({ name: 'Yodi', email: 'yodi@example.com' }), {
            status: 200
          })
        }
        if (url.includes('/drive/v3/files?q=')) {
          return new Response(JSON.stringify({ files: [] }), { status: 200 })
        }
        return new Response('{}', { status: 404 })
      })
    )

    const drive = useGoogleDrive(db)
    await drive.connect()
    expect(reqSpy).toHaveBeenCalledTimes(1)

    // Token kini hanya di memori (bukan localStorage), jadi reload modul -> needsReauth = true
    expect(localStorage.getItem('cataty_gdrive_token')).toBeNull()
    expect(localStorage.getItem('cataty_gdrive_token_expires')).toBeNull()
    vi.resetModules()
    const freshMod = await import('../composables/useGoogleDrive.js')
    const freshDrive = freshMod.useGoogleDrive(db)

    expect(freshDrive.isConnected.value).toBe(true)
    expect(freshDrive.needsReauth.value).toBe(true)

    const ok = await freshDrive.backupNow({ interactive: false })
    expect(ok).toBe(false)
    expect(reqSpy).toHaveBeenCalledTimes(1) // Tidak boleh memicu requestAccessToken lagi di background
    expect(freshDrive.isBackingUp.value).toBe(false)
    expect(freshDrive.isSyncing.value).toBe(false)
    expect(freshDrive.hasPendingBackup.value).toBe(true)
  })

  it('syncNow hanya mencari file 1x saat aman dan otomatis refresh token jika kena 401', async () => {
    let tokenCounter = 0
    window.google.accounts.oauth2.initTokenClient = ({ callback }) => ({
      requestAccessToken: () => {
        tokenCounter += 1
        callback({ access_token: `token-${tokenCounter}`, expires_in: 3600 })
      }
    })

    let listCalls = 0
    let uploadCalls = 0
    let uploadedFile = null
    const fetchMock = vi.fn(async (url, opts) => {
      if (url.includes('/oauth2/v3/userinfo')) {
        return new Response(JSON.stringify({ name: 'Yodi', email: 'yodi@example.com' }), {
          status: 200
        })
      }
      if (url.includes('/drive/v3/files?q=')) {
        listCalls += 1
        // Pada sync pertama setelah connect, pancing 401 untuk menguji auto-retry interaktif
        if (listCalls === 2) {
          return new Response('{}', { status: 401 })
        }
        return new Response(JSON.stringify({ files: uploadedFile ? [uploadedFile] : [] }), {
          status: 200
        })
      }
      if (url.includes('/upload/drive/v3/files') && (opts?.method === 'POST' || opts?.method === 'PATCH')) {
        uploadCalls += 1
        const nextMtime =
          opts.method === 'POST' ? '2026-12-09T12:00:00.000Z' : '2026-12-09T12:05:00.000Z'
        uploadedFile = {
          id: 'file-new',
          name: 'cataty-backup.json',
          modifiedTime: nextMtime,
          size: '1024'
        }
        return new Response(JSON.stringify(uploadedFile), { status: 200 })
      }
      return new Response('{}', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const drive = useGoogleDrive(db)
    await drive.connect() // listCalls -> 1
    expect(listCalls).toBe(1)

    const res = await drive.syncNow() // listCalls -> 2 (401) -> refresh token -> listCalls -> 3 -> upload
    expect(res.status).toBe('backed_up')
    expect(tokenCounter).toBe(2)
    expect(uploadCalls).toBe(1)
    expect(drive.hasPendingBackup.value).toBe(false)

    // Sync kedua tanpa 401 hanya boleh memanggil files?q= 1 kali (bukan 2x)
    listCalls = 0
    const res2 = await drive.syncNow()
    expect(res2.status).toBe('backed_up')
    expect(listCalls).toBe(1)
  })

  it('menangani timeout jaringan (AbortError) dengan bersih tanpa mengunci status sync', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.includes('/oauth2/v3/userinfo')) {
          return new Response(JSON.stringify({ name: 'Yodi', email: 'yodi@example.com' }), {
            status: 200
          })
        }
        const abortErr = new Error('The operation was aborted')
        abortErr.name = 'AbortError'
        throw abortErr
      })
    )

    const drive = useGoogleDrive(db)
    await drive.connect()

    await expect(drive.backupNow({ interactive: true })).rejects.toThrow(/batas waktu/i)
    expect(drive.isBackingUp.value).toBe(false)
    expect(drive.isSyncing.value).toBe(false)
    expect(drive.hasPendingBackup.value).toBe(true)
    expect(drive.statusMessage.value).toMatch(/batas waktu/i)
  })

  it('P1: mutasi lokal saat upload sedang berlangsung tidak ter-reset menjadi Tersinkron', async () => {
    let resolveUpload
    const uploadStarted = new Promise((resolve) => {
      resolveUpload = resolve
    })
    let finishUpload

    const fetchMock = vi.fn(async (url, opts) => {
      if (url.includes('/oauth2/v3/userinfo')) {
        return new Response(JSON.stringify({ name: 'Yodi', email: 'yodi@example.com' }), {
          status: 200
        })
      }
      if (url.includes('/drive/v3/files?q=')) {
        return new Response(JSON.stringify({ files: [] }), { status: 200 })
      }
      if (url.includes('/upload/drive/v3/files') && opts?.method === 'POST') {
        resolveUpload()
        return await new Promise((resolve) => {
          finishUpload = () =>
            resolve(
              new Response(
                JSON.stringify({ id: 'file-new', modifiedTime: '2026-12-21T16:00:00.000Z', size: '512' }),
                { status: 200 }
              )
            )
        })
      }
      return new Response('{}', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const drive = useGoogleDrive(db)
    await drive.connect()

    const uploadPromise = drive.backupNow({ interactive: true })
    await uploadStarted

    // Pengguna melakukan mutasi lokal ketika upload lama masih berjalan
    drive.scheduleAutoBackup()
    expect(drive.hasPendingBackup.value).toBe(true)

    finishUpload()
    await uploadPromise

    // Upload lama selesai, tapi perubahan baru wajib tetap pending!
    expect(drive.hasPendingBackup.value).toBe(true)
    expect(drive.statusMessage.value).toMatch(/perubahan baru/i)
  })

  it('P1: mendeteksi duplikat file Drive dan file remote yang dihapus agar tidak diam-diam POST ulang', async () => {
    let remoteFiles = [
      { id: 'file-1', name: 'cataty-backup.json', modifiedTime: '2026-12-21T10:00:00.000Z', size: '100' },
      { id: 'file-2', name: 'cataty-backup.json', modifiedTime: '2026-12-21T09:00:00.000Z', size: '90' }
    ]

    const fetchMock = vi.fn(async (url, opts) => {
      if (url.includes('/oauth2/v3/userinfo')) {
        return new Response(JSON.stringify({ name: 'Yodi', email: 'yodi@example.com' }), {
          status: 200
        })
      }
      if (url.includes('/drive/v3/files?q=')) {
        return new Response(JSON.stringify({ files: remoteFiles }), { status: 200 })
      }
      if (url.includes('/upload/drive/v3/files') && opts?.method === 'POST') {
        return new Response(
          JSON.stringify({ id: 'file-new', modifiedTime: '2026-12-21T11:00:00.000Z', size: '120' }),
          { status: 200 }
        )
      }
      return new Response('{}', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const drive = useGoogleDrive(db)
    await drive.connect()
    expect(drive.duplicateFileCount.value).toBe(1)
    expect(drive.statusMessage.value).toMatch(/2 file/i)

    // Simulasikan sudah pernah sinkron lalu file dihapus di Drive
    remoteFiles = []
    localStorage.setItem('cataty_gdrive_remote_mtime', '2026-12-21T10:00:00.000Z')
    vi.resetModules()
    const freshMod = await import('../composables/useGoogleDrive.js')
    const freshDrive = freshMod.useGoogleDrive(db)
    freshDrive.notifyLocalImport()
    expect(freshDrive.hasPendingBackup.value).toBe(true)

    const res = await freshDrive.syncNow()
    expect(res.status).toBe('conflict')
    expect(res.remoteFile.remoteDeleted).toBe(true)
    expect(
      fetchMock.mock.calls.filter(([u]) => String(u).includes('/upload/drive/v3/files'))
    ).toHaveLength(0)
  })

  it('P1: aman jika localStorage melempar SecurityError saat init dan runtime', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })

    vi.resetModules()
    const safeMod = await import('../composables/useGoogleDrive.js')
    const safeDrive = safeMod.useGoogleDrive(db)
    expect(safeDrive.isConnected.value).toBe(false)
    expect(() => safeDrive.scheduleAutoBackup()).not.toThrow()
    expect(() => safeDrive.disconnect()).not.toThrow()
  })

  it('P2: access_denied tidak membuka popup kedua dan ganti akun mereset metadata remote', async () => {
    const reqCalls = []
    window.google.accounts.oauth2.initTokenClient = ({ callback }) => ({
      requestAccessToken: (opts) => {
        reqCalls.push(opts?.prompt)
        callback({ error: 'access_denied' })
      }
    })

    const drive = useGoogleDrive(db)
    await expect(drive.connect()).rejects.toThrow(/ditolak/i)
    expect(reqCalls).toHaveLength(1)

    // Ganti email akun -> metadata remote & lastBackupTime harus direset
    localStorage.setItem('cataty_gdrive_user', JSON.stringify({ email: 'lama@example.com' }))
    localStorage.setItem('cataty_gdrive_remote_mtime', '2026-12-01T00:00:00.000Z')
    localStorage.setItem('cataty_gdrive_last_backup', '2026-12-01T00:00:00.000Z')
    vi.resetModules()
    window.google.accounts.oauth2.initTokenClient = ({ callback }) => ({
      requestAccessToken: () =>
        callback({ access_token: 'new-acct-token', expires_in: 3600 })
    })
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.includes('/oauth2/v3/userinfo')) {
          return new Response(JSON.stringify({ email: 'baru@example.com' }), { status: 200 })
        }
        if (url.includes('/drive/v3/files?q=')) {
          return new Response(JSON.stringify({ files: [] }), { status: 200 })
        }
        return new Response('{}', { status: 404 })
      })
    )
    const freshMod = await import('../composables/useGoogleDrive.js')
    const freshDrive = freshMod.useGoogleDrive(db)
    await freshDrive.connect()
    expect(freshDrive.userProfile.value.email).toBe('baru@example.com')
    expect(freshDrive.lastKnownRemoteMtime.value).toBe('')
    expect(freshDrive.lastBackupTime.value).toBeNull()
  })

  it('OAuth redirect: memvalidasi state CSRF, membersihkan URL hash, menyimpan token di memori, dan mengambil profil', async () => {
    const state = 'csrf-state-ok'
    sessionStorage.setItem(
      'cataty_gdrive_oauth_state',
      JSON.stringify({ state, createdAt: Date.now() })
    )
    window.history.replaceState(
      null,
      '',
      `/#access_token=redir-token-123&expires_in=3600&state=${state}`
    )

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        if (url.includes('/oauth2/v3/userinfo')) {
          return new Response(JSON.stringify({ email: 'pwa@example.com' }), { status: 200 })
        }
        if (url.includes('/drive/v3/files?q=')) {
          return new Response(JSON.stringify({ files: [] }), { status: 200 })
        }
        return new Response('{}', { status: 404 })
      })
    )

    const drive = useGoogleDrive(db)
    const res = await drive.handleOAuthRedirectCallback()
    expect(res).toEqual({ handled: true, status: 'connected', openBackupTab: true })
    expect(window.location.hash).toBe('')
    expect(sessionStorage.getItem('cataty_gdrive_oauth_state')).toBeNull()
    expect(localStorage.getItem('cataty_gdrive_token')).toBeNull()
    expect(drive.userProfile.value?.email).toBe('pwa@example.com')
  })

  it('OAuth redirect: menolak state CSRF yang tidak cocok dan tetap menghapus hash URL', async () => {
    sessionStorage.setItem(
      'cataty_gdrive_oauth_state',
      JSON.stringify({ state: 'expected-state', createdAt: Date.now() })
    )
    window.history.replaceState(
      null,
      '',
      '/#access_token=evil-token&expires_in=3600&state=wrong-state'
    )

    const drive = useGoogleDrive(db)
    const res = await drive.handleOAuthRedirectCallback()
    expect(res).toEqual({ handled: true, status: 'error', openBackupTab: true })
    expect(window.location.hash).toBe('')
    expect(sessionStorage.getItem('cataty_gdrive_oauth_state')).toBeNull()
    expect(drive.statusMessage.value).toContain('tidak valid')
  })

  it('OAuth redirect dengan postAuthAction sync langsung mengunggah saat aman dan menahan saat konflik', async () => {
    const stateOk = 'csrf-sync-ok'
    localStorage.setItem('cataty_pending_backup', 'true')
    sessionStorage.setItem(
      'cataty_gdrive_oauth_state',
      JSON.stringify({ state: stateOk, createdAt: Date.now(), postAuthAction: 'sync' })
    )
    window.history.replaceState(
      null,
      '',
      `/#access_token=redir-sync-token&expires_in=3600&state=${stateOk}`
    )

    const fetchOk = vi.fn(async (url) => {
      if (url.includes('/oauth2/v3/userinfo')) {
        return new Response(JSON.stringify({ email: 'pwa@example.com' }), { status: 200 })
      }
      if (url.includes('/drive/v3/files?q=')) {
        return new Response(JSON.stringify({ files: [] }), { status: 200 })
      }
      if (url.includes('/upload/drive/v3/files')) {
        return new Response(
          JSON.stringify({ id: 'f-sync-1', modifiedTime: '2026-12-23T10:00:00.000Z', size: '512' }),
          { status: 200 }
        )
      }
      return new Response('{}', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchOk)

    const drive = useGoogleDrive(db)
    const resOk = await drive.handleOAuthRedirectCallback()
    expect(resOk).toEqual({ handled: true, status: 'backed_up', openBackupTab: true })
    expect(drive.hasPendingBackup.value).toBe(false)
    expect(
      fetchOk.mock.calls.filter(([u]) => String(u).includes('/upload/drive/v3/files'))
    ).toHaveLength(1)

    // Kasus konflik: remote lebih baru -> tidak boleh auto-upload!
    const stateConflict = 'csrf-sync-conflict'
    sessionStorage.setItem(
      'cataty_gdrive_oauth_state',
      JSON.stringify({ state: stateConflict, createdAt: Date.now(), postAuthAction: 'sync' })
    )
    window.history.replaceState(
      null,
      '',
      `/#access_token=redir-sync-token-2&expires_in=3600&state=${stateConflict}`
    )
    const fetchConflict = vi.fn(async (url) => {
      if (url.includes('/oauth2/v3/userinfo')) {
        return new Response(JSON.stringify({ email: 'pwa@example.com' }), { status: 200 })
      }
      if (url.includes('/drive/v3/files?q=')) {
        return new Response(
          JSON.stringify({
            files: [{ id: 'f-remote', name: 'cataty-backup.json', modifiedTime: '2026-12-23T12:00:00.000Z', size: '900' }]
          }),
          { status: 200 }
        )
      }
      return new Response('{}', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchConflict)

    const resConflict = await drive.handleOAuthRedirectCallback()
    expect(resConflict).toEqual({ handled: true, status: 'conflict', openBackupTab: true })
    expect(drive.remoteConflictFile.value?.id).toBe('f-remote')
    expect(
      fetchConflict.mock.calls.filter(([u]) => String(u).includes('/upload/drive/v3/files'))
    ).toHaveLength(0)
  })
})
