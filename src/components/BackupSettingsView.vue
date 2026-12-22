<script setup>
import { ref } from 'vue'
import {
  Cloud,
  RefreshCw,
  CloudDownload,
  Download,
  Upload,
  FileSpreadsheet,
  LogOut,
  AlertTriangle,
  History,
  ChevronDown
} from '@lucide/vue'
import { useModalBehavior } from '../composables/useModalBehavior.js'

const props = defineProps({
  drive: { type: Object, required: true }
})

const emit = defineEmits(['export-json', 'import-json', 'export-csv', 'toast'])

const fileInputRef = ref(null)
const showAdvanced = ref(false)
const showSyncChoiceModal = ref(false)
const confirmRestoreDrive = ref(false)
const confirmForceOverwrite = ref(false)
const pendingRevisionRestore = ref(null)
const pendingJsonSnapshot = ref(null)

useModalBehavior(
  () =>
    Boolean(
      showSyncChoiceModal.value ||
        confirmRestoreDrive.value ||
        confirmForceOverwrite.value ||
        pendingRevisionRestore.value ||
        pendingJsonSnapshot.value
    ),
  () => {
    showSyncChoiceModal.value = false
    confirmRestoreDrive.value = false
    confirmForceOverwrite.value = false
    pendingRevisionRestore.value = null
    pendingJsonSnapshot.value = null
  }
)

const formatDateTimeJakarta = (isoStr) => {
  if (!isoStr) return '-'
  const date = new Date(isoStr)
  if (Number.isNaN(date.getTime())) return String(isoStr)
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

const formatSizeKb = (bytes) => {
  const num = Number(bytes)
  if (!Number.isFinite(num) || num <= 0) return '-'
  return `${Math.max(1, Math.round(num / 1024))} KB`
}

const handleConnect = async () => {
  try {
    const res = await props.drive.connect()
    if (res?.status === 'redirecting') {
      emit('toast', 'Mengalihkan ke halaman login Google...')
      return
    }
    if (res?.status === 'busy') return
    emit(
      'toast',
      props.drive.remoteConflictFile?.value
        ? 'Terhubung — ditemukan cadangan di Google Drive, silakan pilih Pulihkan atau Timpa.'
        : 'Berhasil terhubung ke Google Drive.'
    )
  } catch (err) {
    emit('toast', err?.message || 'Gagal menghubungkan Google Drive.')
  }
}

const handleSyncNow = async () => {
  try {
    const res = await props.drive.syncNow()
    if (res?.status === 'redirecting') {
      emit('toast', 'Mengalihkan ke halaman login Google...')
    } else if (res?.status === 'conflict') {
      showSyncChoiceModal.value = true
    } else if (res?.status === 'backed_up') {
      emit('toast', 'Sinkronisasi ke Google Drive berhasil.')
    } else if (res?.status === 'offline') {
      emit('toast', 'Sedang offline — cadangan menunggu koneksi.')
    }
  } catch (err) {
    emit('toast', err?.message || 'Gagal menyinkronkan ke Google Drive.')
  }
}

const handleRestoreDrive = async () => {
  showSyncChoiceModal.value = false
  confirmRestoreDrive.value = false
  try {
    const ok = await props.drive.restoreFromDrive(props.drive.onRestoredCallback)
    if (ok) {
      emit('toast', 'Data berhasil dipulihkan dari Google Drive.')
    }
  } catch (err) {
    emit('toast', err?.message || 'Gagal memulihkan dari Google Drive.')
  }
}

const openForceOverwriteFromChoice = () => {
  showSyncChoiceModal.value = false
  confirmForceOverwrite.value = true
}

const handleForceOverwrite = async () => {
  confirmForceOverwrite.value = false
  try {
    const ok = await props.drive.backupNow({ interactive: true, force: true })
    if (ok) emit('toast', 'Cadangan Google Drive berhasil diperbarui.')
  } catch (err) {
    emit('toast', err?.message || 'Gagal mencadangkan ke Google Drive.')
  }
}

const handleLoadRevisions = async () => {
  try {
    const list = await props.drive.listBackupRevisions()
    if (list.length === 0) {
      emit('toast', 'Belum ada riwayat versi cadangan di Google Drive.')
    }
  } catch (err) {
    emit('toast', err?.message || 'Gagal memuat riwayat versi.')
  }
}

const handleRestoreRevision = async () => {
  const rev = pendingRevisionRestore.value
  if (!rev) return
  pendingRevisionRestore.value = null
  try {
    const ok = await props.drive.restoreFromRevision(rev.fileId, rev.id, props.drive.onRestoredCallback)
    if (ok) {
      emit(
        'toast',
        'Versi lama dipulihkan di perangkat ini. Drive belum diubah — tekan Sinkronkan Sekarang jika ingin menimpa.'
      )
    }
  } catch (err) {
    emit('toast', err?.message || 'Gagal memulihkan versi cadangan.', { tone: 'error' })
  }
}

const handleFileSelected = async (event) => {
  const file = event.target.files?.[0]
  if (!file) return
  try {
    const text = await file.text()
    pendingJsonSnapshot.value = JSON.parse(text)
  } catch {
    emit('toast', 'File JSON tidak dapat dibaca.')
  } finally {
    event.target.value = ''
  }
}

const confirmImportJson = () => {
  if (!pendingJsonSnapshot.value) return
  emit('import-json', {
    snapshot: pendingJsonSnapshot.value,
    onDone: () => {
      pendingJsonSnapshot.value = null
    },
    onError: () => {
      pendingJsonSnapshot.value = null
    }
  })
}
</script>

<template>
  <div class="space-y-4">
    <div>
      <h2 class="text-base font-bold text-[#0B2545]">Pencadangan &amp; Ekspor Data</h2>
      <p class="text-xs text-[#4B647D]">
        Data tersimpan lokal di perangkat dan dicadangkan otomatis ke Google Drive pribadimu
      </p>
    </div>

    <!-- Google Drive Section -->
    <section class="card-elevated rounded-2xl p-4 space-y-4">
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-center gap-3">
          <div
            class="w-10 h-10 rounded-xl bg-[#E8F3FC] text-[#0A4D7A] flex items-center justify-center shrink-0"
          >
            <Cloud class="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 class="text-sm font-bold text-[#0B2545]">Google Drive Backup</h3>
            <p v-if="drive.isConnected.value" class="text-xs text-[#4B647D]">
              {{ drive.userProfile.value?.email }}
            </p>
            <p v-else class="text-xs text-[#56708A]">Belum terhubung</p>
          </div>
        </div>

        <button
          v-if="drive.isConnected.value"
          type="button"
          class="min-h-10 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-xs font-semibold text-[#4B647D] hover:bg-[#E6F0F8] flex items-center gap-1"
          @click="drive.disconnect()"
        >
          <LogOut class="w-3.5 h-3.5" aria-hidden="true" />
          <span>Putus</span>
        </button>
      </div>

      <div
        v-if="!drive.isConfigured.value"
        class="p-3 rounded-xl bg-[#FEF6E4] border border-[#F5B82E] text-xs text-[#945D00]"
      >
        <code>VITE_GOOGLE_CLIENT_ID</code> belum diatur pada environment. Kamu tetap dapat menggunakan
        ekspor/impor file JSON &amp; CSV lokal di bawah ini.
      </div>

      <template v-else>
        <button
          v-if="!drive.isConnected.value"
          type="button"
          :disabled="drive.isConnecting.value"
          class="w-full min-h-11 rounded-full bg-[#0A4D7A] text-white text-xs font-bold hover:bg-[#083D61] disabled:opacity-60"
          @click="handleConnect"
        >
          {{ drive.isConnecting.value ? 'Menghubungkan...' : 'Hubungkan Akun Google' }}
        </button>

        <template v-else>
          <!-- Banner Konflik / Cadangan Ditemukan di Drive -->
          <div
            v-if="drive.remoteConflictFile.value"
            role="alert"
            class="p-3.5 rounded-xl bg-[#FEF6E4] border border-[#F5B82E] space-y-2.5"
          >
            <div class="flex items-start gap-2.5">
              <AlertTriangle class="w-4 h-4 text-[#945D00] shrink-0 mt-0.5" aria-hidden="true" />
              <div class="space-y-1 text-xs text-[#0B2545]">
                <p class="font-bold">
                  {{
                    drive.remoteConflictFile.value.remoteDeleted
                      ? 'File Cadangan Google Drive Tidak Ditemukan'
                      : 'Cadangan Google Drive Berbeda / Lebih Baru'
                  }}
                </p>
                <p v-if="drive.remoteConflictFile.value.remoteDeleted" class="text-[11px] leading-relaxed text-[#4B647D]">
                  File <code>cataty-backup.json</code> yang sebelumnya disinkronkan sudah tidak ada
                  di Google Drive. Auto-backup dijeda agar file baru tidak dibuat tanpa konfirmasi.
                </p>
                <p v-else class="text-[11px] leading-relaxed text-[#4B647D]">
                  File <code>cataty-backup.json</code> ({{ formatSizeKb(drive.remoteConflictFile.value.size) }})
                  terakhir diubah {{ formatDateTimeJakarta(drive.remoteConflictFile.value.modifiedTime) }}.
                  Auto-backup dijeda agar data tidak tertimpa otomatis.
                </p>
                <p v-if="drive.duplicateFileCount?.value > 0" class="text-[11px] font-semibold text-[#C41E3A]">
                  Peringatan: terdeteksi {{ drive.duplicateFileCount.value + 1 }} file
                  <code>cataty-backup.json</code> di Google Drive. Sebaiknya hapus duplikat di Drive.
                </p>
              </div>
            </div>
            <div
              class="grid gap-2"
              :class="drive.remoteConflictFile.value.remoteDeleted ? 'grid-cols-1' : 'grid-cols-2'"
            >
              <button
                v-if="!drive.remoteConflictFile.value.remoteDeleted"
                type="button"
                class="min-h-10 px-3 rounded-xl bg-[#0A4D7A] hover:bg-[#083D61] text-white text-xs font-semibold"
                @click="confirmRestoreDrive = true"
              >
                Pulihkan dari Drive
              </button>
              <button
                type="button"
                class="min-h-10 px-3 rounded-xl bg-white border border-[#F5B82E] text-[#C41E3A] text-xs font-semibold"
                @click="confirmForceOverwrite = true"
              >
                {{
                  drive.remoteConflictFile.value.remoteDeleted
                    ? 'Buat Ulang Cadangan Drive'
                    : 'Tetap Timpa Drive'
                }}
              </button>
            </div>
          </div>

          <label class="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F2F7FB] border border-[#E6F0F8] cursor-pointer">
            <div>
              <p class="text-xs font-semibold text-[#0B2545]">Auto-Backup Cerdas</p>
              <p class="text-[11px] text-[#4B647D]">
                Cadangkan otomatis 20 detik setelah perubahan saat online
              </p>
            </div>
            <input
              type="checkbox"
              :checked="drive.autoBackupEnabled.value"
              class="w-4 h-4 accent-[#0A4D7A]"
              @change="drive.setAutoBackupEnabled($event.target.checked)"
            />
          </label>

          <div class="text-xs text-[#4B647D] space-y-0.5">
            <p>
              Status:
              <strong
                :class="
                  drive.remoteConflictFile.value || drive.hasPendingBackup.value
                    ? 'text-[#945D00]'
                    : 'text-[#0B7A4B]'
                "
              >
                {{
                  drive.remoteConflictFile.value
                    ? 'Perlu konfirmasi (ada cadangan di Drive)'
                    : drive.needsReauth?.value && drive.hasPendingBackup.value
                      ? 'Sesi Google berakhir — tekan Sinkronkan Sekarang'
                      : drive.hasPendingBackup.value
                        ? 'Menunggu sinkronisasi'
                        : 'Tersinkron'
                }}
              </strong>
            </p>
            <p v-if="drive.lastBackupTime.value">
              Backup terakhir: {{ formatDateTimeJakarta(drive.lastBackupTime.value) }}
            </p>
            <p v-if="drive.statusMessage?.value" class="text-[11px] text-[#56708A] pt-0.5">
              {{ drive.statusMessage.value }}
            </p>
          </div>

          <div class="space-y-1.5">
            <button
              type="button"
              :disabled="
                drive.isSyncing?.value || drive.isBackingUp.value || drive.isRestoring.value
              "
              class="w-full min-h-11 px-4 rounded-full bg-[#0A4D7A] text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#083D61] disabled:opacity-60 shadow-md shadow-[#0A4D7A]/20"
              @click="handleSyncNow"
            >
              <RefreshCw
                class="w-4 h-4"
                :class="{
                  'animate-spin':
                    drive.isSyncing?.value || drive.isBackingUp.value || drive.isRestoring.value
                }"
                aria-hidden="true"
              />
              <span>
                {{
                  drive.isRestoring.value
                    ? 'Memulihkan...'
                    : drive.isSyncing?.value || drive.isBackingUp.value
                      ? 'Menyinkronkan...'
                      : 'Sinkronkan Sekarang'
                }}
              </span>
            </button>
            <p class="text-[11px] text-[#56708A] text-center">
              Otomatis mencadangkan jika aman, atau menawarkan pemulihan jika ada data lebih baru di
              Drive.
            </p>
          </div>

          <!-- Opsi Lanjutan (Tertutup secara default) -->
          <div class="pt-3 border-t border-[#E6F0F8]">
            <button
              type="button"
              :aria-expanded="showAdvanced"
              class="w-full min-h-10 px-2 rounded-xl flex items-center justify-between text-xs font-semibold text-[#4B647D] hover:text-[#0A4D7A] hover:bg-[#F2F7FB] transition-colors"
              @click="showAdvanced = !showAdvanced"
            >
              <span>Opsi Lanjutan (Pulihkan &amp; Riwayat Versi)</span>
              <ChevronDown
                class="w-4 h-4 transition-transform"
                :class="{ 'rotate-180': showAdvanced }"
                aria-hidden="true"
              />
            </button>

            <Transition name="collapse-fade">
              <div
                v-if="showAdvanced"
                class="mt-2.5 p-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] space-y-3"
              >
              <div class="space-y-1.5">
                <button
                  type="button"
                  :disabled="drive.isRestoring.value"
                  class="w-full min-h-11 px-3 rounded-xl bg-white border border-[#D5E2EE] text-[#0A4D7A] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#E8F3FC] disabled:opacity-60"
                  @click="confirmRestoreDrive = true"
                >
                  <CloudDownload class="w-4 h-4" aria-hidden="true" />
                  <span>
                    {{ drive.isRestoring.value ? 'Memulihkan...' : 'Pulihkan Data Terbaru dari Drive' }}
                  </span>
                </button>
                <p class="text-[11px] text-[#56708A]">
                  Ganti data lokal di perangkat ini dengan file cadangan terbaru di Google Drive.
                </p>
              </div>

              <!-- Riwayat Versi Google Drive (Pemulihan Darurat) -->
              <div class="pt-3 border-t border-[#D5E2EE] space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5">
                    <History class="w-4 h-4 text-[#0A4D7A]" aria-hidden="true" />
                    <p class="text-xs font-bold text-[#0B2545]">Riwayat Versi Google Drive</p>
                  </div>
                  <button
                    type="button"
                    :disabled="drive.isLoadingRevisions.value"
                    class="min-h-9 px-3 rounded-lg bg-white border border-[#D5E2EE] text-[#0A4D7A] text-[11px] font-semibold hover:bg-[#E8F3FC] disabled:opacity-60"
                    @click="handleLoadRevisions"
                  >
                    {{ drive.isLoadingRevisions.value ? 'Memuat...' : 'Muat Riwayat Versi' }}
                  </button>
                </div>
                <p class="text-[11px] text-[#56708A]">
                  Jika data sempat tertimpa, kamu dapat memulihkan versi cadangan sebelumnya dari sini.
                </p>

                <div
                  v-if="drive.revisions.value.length > 0"
                  class="rounded-xl border border-[#D5E2EE] divide-y divide-[#E6F0F8] bg-white overflow-hidden"
                >
                  <div
                    v-for="rev in drive.revisions.value"
                    :key="rev.id"
                    class="px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div class="min-w-0">
                      <p class="text-xs font-semibold text-[#0B2545] truncate">
                        {{ formatDateTimeJakarta(rev.modifiedTime) }}
                      </p>
                      <p class="text-[10px] text-[#56708A]">
                        Versi #{{ rev.id }} • {{ formatSizeKb(rev.size) }}
                      </p>
                    </div>
                    <button
                      type="button"
                      :disabled="drive.isRestoring.value"
                      class="min-h-9 px-3 rounded-lg bg-[#E8F3FC] border border-[#D5E2EE] text-[11px] font-semibold text-[#0A4D7A] shrink-0 hover:bg-[#D5E2EE]"
                      @click="pendingRevisionRestore = rev"
                    >
                      Pulihkan Versi Ini
                    </button>
                  </div>
                </div>
              </div>
            </div>
            </Transition>
          </div>
        </template>
      </template>
    </section>

    <!-- Local JSON & CSV Section -->
    <section class="card-elevated rounded-2xl p-4 space-y-3">
      <h3 class="text-sm font-bold text-[#0B2545]">Cadangan File Lokal</h3>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          class="min-h-11 px-3 rounded-xl bg-[#E8F3FC] border border-[#D5E2EE] text-[#0A4D7A] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#D5E2EE]"
          @click="emit('export-json')"
        >
          <Download class="w-4 h-4" aria-hidden="true" />
          <span>Ekspor JSON</span>
        </button>

        <button
          type="button"
          class="min-h-11 px-3 rounded-xl bg-[#E8F3FC] border border-[#D5E2EE] text-[#0A4D7A] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#D5E2EE]"
          @click="fileInputRef?.click()"
        >
          <Upload class="w-4 h-4" aria-hidden="true" />
          <span>Impor JSON</span>
        </button>

        <button
          type="button"
          class="min-h-11 px-3 rounded-xl bg-[#E6F6EE] border border-[#BFE6D2] text-[#0B7A4B] text-xs font-semibold flex items-center justify-center gap-1.5 hover:brightness-95"
          @click="emit('export-csv')"
        >
          <FileSpreadsheet class="w-4 h-4" aria-hidden="true" />
          <span>Ekspor CSV</span>
        </button>
      </div>

      <input
        ref="fileInputRef"
        type="file"
        accept=".json,application/json"
        class="hidden"
        @change="handleFileSelected"
      />
    </section>

    <!-- Sync Conflict Choice Modal -->
    <Transition name="sheet-modal">
      <div
        v-if="showSyncChoiceModal"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Pilihan sinkronisasi Google Drive"
        @click.self="showSyncChoiceModal = false"
      >
        <div class="modal-panel w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-xl">
        <div class="flex items-start gap-2.5">
          <AlertTriangle class="w-5 h-5 text-[#945D00] shrink-0 mt-0.5" aria-hidden="true" />
          <div class="space-y-1">
            <h3 class="text-base font-bold text-[#0B2545]">Data Google Drive Berbeda</h3>
            <p class="text-xs text-[#4B647D] leading-relaxed">
              Ditemukan file <code>cataty-backup.json</code> ({{
                formatSizeKb(drive.remoteConflictFile.value?.size)
              }}) yang terakhir diubah
              {{ formatDateTimeJakarta(drive.remoteConflictFile.value?.modifiedTime) }}. Pilih
              apakah ingin mengambil data dari Drive ke perangkat ini atau menimpa Drive dengan data
              di perangkat ini.
            </p>
          </div>
        </div>
        <div class="flex flex-col gap-2">
          <button
            type="button"
            class="w-full min-h-11 px-4 rounded-full bg-[#0A4D7A] text-white text-xs font-bold hover:bg-[#083D61]"
            @click="handleRestoreDrive"
          >
            Pulihkan dari Drive
          </button>
          <button
            type="button"
            class="w-full min-h-11 px-4 rounded-full bg-white border border-[#F5B82E] text-[#C41E3A] text-xs font-semibold hover:bg-[#FCEBEF]"
            @click="openForceOverwriteFromChoice"
          >
            Timpa Drive dengan Data Perangkat Ini
          </button>
          <button
            type="button"
            class="w-full min-h-10 px-4 rounded-full bg-[#E6F0F8] text-[#4B647D] text-xs font-semibold"
            @click="showSyncChoiceModal = false"
          >
            Batal
          </button>
        </div>
      </div>
      </div>
    </Transition>

    <!-- Confirm Restore Drive -->
    <Transition name="sheet-modal">
      <div
        v-if="confirmRestoreDrive"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Konfirmasi pulihkan data Google Drive"
        @click.self="confirmRestoreDrive = false"
      >
        <div class="modal-panel w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-xl">
        <h3 class="text-base font-bold text-[#0B2545]">Pulihkan dari Google Drive?</h3>
        <p class="text-xs text-[#4B647D] leading-relaxed">
          Seluruh data lokal saat ini akan diganti dengan data dari file
          <code>cataty-backup.json</code> di Google Drive.
        </p>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="min-h-11 px-4 rounded-full bg-[#E6F0F8] text-xs font-semibold text-[#4B647D]"
            @click="confirmRestoreDrive = false"
          >
            Batal
          </button>
          <button
            type="button"
            class="min-h-11 px-4 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white text-xs font-bold"
            @click="handleRestoreDrive"
          >
            Ya, Pulihkan
          </button>
        </div>
      </div>
      </div>
    </Transition>

    <!-- Confirm Force Overwrite Drive -->
    <Transition name="sheet-modal">
      <div
        v-if="confirmForceOverwrite"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Konfirmasi timpa cadangan Google Drive"
        @click.self="confirmForceOverwrite = false"
      >
        <div class="modal-panel w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-xl">
        <h3 class="text-base font-bold text-[#C41E3A]">Timpa Cadangan di Google Drive?</h3>
        <p class="text-xs text-[#4B647D] leading-relaxed">
          Data yang ada di Google Drive saat ini akan ditimpa dengan data lokal di perangkat ini.
          Pastikan kamu memang ingin memakai data lokal saat ini.
        </p>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="min-h-11 px-4 rounded-full bg-[#E6F0F8] text-xs font-semibold text-[#4B647D]"
            @click="confirmForceOverwrite = false"
          >
            Batal
          </button>
          <button
            type="button"
            class="min-h-11 px-4 rounded-full bg-[#C41E3A] hover:bg-[#A61730] text-white text-xs font-bold"
            @click="handleForceOverwrite"
          >
            Ya, Timpa Drive
          </button>
        </div>
      </div>
      </div>
    </Transition>

    <!-- Confirm Restore Specific Revision -->
    <Transition name="sheet-modal">
      <div
        v-if="pendingRevisionRestore"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Konfirmasi pulihkan versi Google Drive"
        @click.self="pendingRevisionRestore = null"
      >
        <div class="modal-panel w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-xl">
        <h3 class="text-base font-bold text-[#0B2545]">Pulihkan Versi Ini?</h3>
        <p class="text-xs text-[#4B647D] leading-relaxed">
          Data lokal akan diganti dengan cadangan dari
          <strong class="text-[#0B2545]">{{ formatDateTimeJakarta(pendingRevisionRestore.modifiedTime) }}</strong>
          ({{ formatSizeKb(pendingRevisionRestore.size) }}).
        </p>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="min-h-11 px-4 rounded-full bg-[#E6F0F8] text-xs font-semibold text-[#4B647D]"
            @click="pendingRevisionRestore = null"
          >
            Batal
          </button>
          <button
            type="button"
            class="min-h-11 px-4 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white text-xs font-bold"
            @click="handleRestoreRevision"
          >
            Ya, Pulihkan
          </button>
        </div>
      </div>
      </div>
    </Transition>

    <!-- Confirm Import JSON -->
    <Transition name="sheet-modal">
      <div
        v-if="pendingJsonSnapshot"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Konfirmasi impor file JSON"
        @click.self="pendingJsonSnapshot = null"
      >
        <div class="modal-panel w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-xl">
        <h3 class="text-base font-bold text-[#0B2545]">Impor Cadangan JSON?</h3>
        <p class="text-xs text-[#4B647D] leading-relaxed">
          Data lokal saat ini akan diganti dengan isi file cadangan yang dipilih.
        </p>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="min-h-11 px-4 rounded-full bg-[#E6F0F8] text-xs font-semibold text-[#4B647D]"
            @click="pendingJsonSnapshot = null"
          >
            Batal
          </button>
          <button
            type="button"
            class="min-h-11 px-4 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white text-xs font-bold"
            @click="confirmImportJson"
          >
            Ya, Impor
          </button>
        </div>
      </div>
      </div>
    </Transition>
  </div>
</template>
