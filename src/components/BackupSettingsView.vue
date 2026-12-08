<script setup>
import { ref } from 'vue'
import {
  Cloud,
  CloudUpload,
  CloudDownload,
  Download,
  Upload,
  FileSpreadsheet,
  LogOut
} from '@lucide/vue'
import { formatTanggalSingkat } from '../utils/format.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'

const props = defineProps({
  drive: { type: Object, required: true }
})

const emit = defineEmits(['export-json', 'import-json', 'export-csv', 'toast'])

const fileInputRef = ref(null)
const confirmRestoreDrive = ref(false)
const pendingJsonSnapshot = ref(null)

useModalBehavior(
  () => Boolean(confirmRestoreDrive.value || pendingJsonSnapshot.value),
  () => {
    confirmRestoreDrive.value = false
    pendingJsonSnapshot.value = null
  }
)

const handleConnect = async () => {
  try {
    await props.drive.connect()
    emit('toast', 'Berhasil terhubung ke Google Drive.')
  } catch (err) {
    emit('toast', err?.message || 'Gagal menghubungkan Google Drive.')
  }
}

const handleBackupNow = async () => {
  try {
    const ok = await props.drive.backupNow({ interactive: true })
    if (ok) emit('toast', 'Cadangan Google Drive berhasil.')
  } catch (err) {
    emit('toast', err?.message || 'Gagal mencadangkan ke Google Drive.')
  }
}

const handleRestoreDrive = async () => {
  confirmRestoreDrive.value = false
  try {
    await props.drive.restoreFromDrive(props.drive.onRestoredCallback)
    emit('toast', 'Data berhasil dipulihkan dari Google Drive.')
  } catch (err) {
    emit('toast', err?.message || 'Gagal memulihkan dari Google Drive.')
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
    }
  })
}
</script>

<template>
  <div class="space-y-4">
    <div>
      <h2 class="text-base font-bold text-slate-900">Pencadangan &amp; Ekspor Data</h2>
      <p class="text-xs text-slate-600">
        Data tersimpan lokal di perangkat dan dicadangkan otomatis ke Google Drive pribadimu
      </p>
    </div>

    <!-- Google Drive Section -->
    <section class="bg-white border border-sky-100 rounded-2xl p-4 space-y-4">
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-center gap-3">
          <div
            class="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0"
          >
            <Cloud class="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 class="text-sm font-bold text-slate-900">Google Drive Backup</h3>
            <p v-if="drive.isConnected.value" class="text-xs text-slate-600">
              {{ drive.userProfile.value?.email }}
            </p>
            <p v-else class="text-xs text-slate-500">Belum terhubung</p>
          </div>
        </div>

        <button
          v-if="drive.isConnected.value"
          type="button"
          class="min-h-10 px-3 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1"
          @click="drive.disconnect()"
        >
          <LogOut class="w-3.5 h-3.5" aria-hidden="true" />
          <span>Putus</span>
        </button>
      </div>

      <div
        v-if="!drive.isConfigured.value"
        class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900"
      >
        <code>VITE_GOOGLE_CLIENT_ID</code> belum diatur pada environment. Kamu tetap dapat menggunakan
        ekspor/impor file JSON &amp; CSV lokal di bawah ini.
      </div>

      <template v-else>
        <button
          v-if="!drive.isConnected.value"
          type="button"
          :disabled="drive.isConnecting.value"
          class="w-full min-h-11 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 disabled:opacity-60"
          @click="handleConnect"
        >
          {{ drive.isConnecting.value ? 'Menghubungkan...' : 'Hubungkan Akun Google' }}
        </button>

        <template v-else>
          <label class="flex items-center justify-between gap-3 p-3 rounded-xl bg-sky-50/70 cursor-pointer">
            <div>
              <p class="text-xs font-semibold text-slate-900">Auto-Backup Cerdas</p>
              <p class="text-[11px] text-slate-600">
                Cadangkan otomatis 20 detik setelah perubahan saat online
              </p>
            </div>
            <input
              type="checkbox"
              :checked="drive.autoBackupEnabled.value"
              class="w-4 h-4 accent-sky-700"
              @change="drive.setAutoBackupEnabled($event.target.checked)"
            />
          </label>

          <div class="text-xs text-slate-600 space-y-0.5">
            <p>
              Status:
              <strong :class="drive.hasPendingBackup.value ? 'text-amber-700' : 'text-emerald-700'">
                {{ drive.hasPendingBackup.value ? 'Menunggu sinkronisasi' : 'Tersinkron' }}
              </strong>
            </p>
            <p v-if="drive.lastBackupTime.value">
              Backup terakhir: {{ formatTanggalSingkat(drive.lastBackupTime.value) }}
            </p>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              :disabled="drive.isBackingUp.value"
              class="min-h-11 px-3 rounded-xl bg-sky-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-60"
              @click="handleBackupNow"
            >
              <CloudUpload class="w-4 h-4" aria-hidden="true" />
              <span>{{ drive.isBackingUp.value ? 'Mengunggah...' : 'Backup Sekarang' }}</span>
            </button>
            <button
              type="button"
              :disabled="drive.isRestoring.value"
              class="min-h-11 px-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-60"
              @click="confirmRestoreDrive = true"
            >
              <CloudDownload class="w-4 h-4" aria-hidden="true" />
              <span>{{ drive.isRestoring.value ? 'Memulihkan...' : 'Pulihkan Drive' }}</span>
            </button>
          </div>
        </template>
      </template>
    </section>

    <!-- Local JSON & CSV Section -->
    <section class="bg-white border border-sky-100 rounded-2xl p-4 space-y-3">
      <h3 class="text-sm font-bold text-slate-900">Cadangan File Lokal</h3>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          class="min-h-11 px-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-sky-100"
          @click="emit('export-json')"
        >
          <Download class="w-4 h-4" aria-hidden="true" />
          <span>Ekspor JSON</span>
        </button>

        <button
          type="button"
          class="min-h-11 px-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-sky-100"
          @click="fileInputRef?.click()"
        >
          <Upload class="w-4 h-4" aria-hidden="true" />
          <span>Impor JSON</span>
        </button>

        <button
          type="button"
          class="min-h-11 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-emerald-100"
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

    <!-- Confirm Restore Drive -->
    <div
      v-if="confirmRestoreDrive"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Konfirmasi pulihkan data Google Drive"
      @click.self="confirmRestoreDrive = false"
    >
      <div class="w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-xl">
        <h3 class="text-base font-bold text-slate-900">Pulihkan dari Google Drive?</h3>
        <p class="text-xs text-slate-600 leading-relaxed">
          Seluruh data lokal saat ini akan diganti dengan data dari file
          <code>cataty-backup.json</code> di Google Drive.
        </p>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="min-h-11 px-4 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700"
            @click="confirmRestoreDrive = false"
          >
            Batal
          </button>
          <button
            type="button"
            class="min-h-11 px-4 rounded-xl bg-sky-700 text-white text-xs font-semibold"
            @click="handleRestoreDrive"
          >
            Ya, Pulihkan
          </button>
        </div>
      </div>
    </div>

    <!-- Confirm Import JSON -->
    <div
      v-if="pendingJsonSnapshot"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Konfirmasi impor file JSON"
      @click.self="pendingJsonSnapshot = null"
    >
      <div class="w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-xl">
        <h3 class="text-base font-bold text-slate-900">Impor Cadangan JSON?</h3>
        <p class="text-xs text-slate-600 leading-relaxed">
          Data lokal saat ini akan diganti dengan isi file cadangan yang dipilih.
        </p>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="min-h-11 px-4 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700"
            @click="pendingJsonSnapshot = null"
          >
            Batal
          </button>
          <button
            type="button"
            class="min-h-11 px-4 rounded-xl bg-sky-700 text-white text-xs font-semibold"
            @click="confirmImportJson"
          >
            Ya, Impor
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
