<script setup>
import { ref } from 'vue'
import {
  Compass,
  Smartphone,
  Wallet,
  ArrowLeftRight,
  PieChart,
  Cloud,
  ChevronDown,
  ChevronUp,
  RotateCcw
} from '@lucide/vue'

const emit = defineEmits(['navigate', 'replay-onboarding'])

const openTopicId = ref('start')

const toggleTopic = (id) => {
  openTopicId.value = openTopicId.value === id ? '' : id
}

const topics = [
  {
    id: 'start',
    icon: Compass,
    title: 'Mulai Pertama Kali (3 Langkah)',
    summary: 'Atur saldo awal, catat transaksi, lalu amankan cadangan'
  },
  {
    id: 'install',
    icon: Smartphone,
    title: 'Pasang di Layar HP (Android & iPhone)',
    summary: 'Buka layar penuh seperti aplikasi dan tetap jalan offline'
  },
  {
    id: 'balances',
    icon: Wallet,
    title: 'Beda Saldo Tersedia, Total Aset & Net Worth',
    summary: 'Pisahkan uang siap pakai harian dari tabungan & utang'
  },
  {
    id: 'transactions',
    icon: ArrowLeftRight,
    title: 'Transaksi, Transfer & Sesuaikan Saldo',
    summary: 'Pakai chip cepat, keypad 000, kalkulator, dan cocokan saldo'
  },
  {
    id: 'features',
    icon: PieChart,
    title: 'Utang, Anggaran, Jadwal Berulang & Laporan',
    summary: 'Pantau cicilan, batas belanja, tagihan rutin, dan grafik'
  },
  {
    id: 'backup',
    icon: Cloud,
    title: 'Cadangan Google Drive & Pindah HP Baru',
    summary: 'Auto-backup pribadi, pulihkan data, dan ekspor JSON/CSV'
  }
]
</script>

<template>
  <div class="space-y-4">
    <!-- Header Info Murni -->
    <div>
      <h2 class="text-base font-bold text-ink">Panduan Penggunaan</h2>
      <p class="text-xs text-muted">Langkah praktis memakai Cataty sehari-hari</p>
    </div>

    <!-- Akordeon 6 Topik Panduan -->
    <div class="card-elevated rounded-2xl divide-y divide-soft overflow-hidden">
      <div v-for="topic in topics" :key="topic.id">
        <button
          type="button"
          class="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-canvas transition-colors focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]"
          :aria-expanded="openTopicId === topic.id"
          @click="toggleTopic(topic.id)"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 rounded-xl bg-info-soft text-link flex items-center justify-center shrink-0">
              <component :is="topic.icon" class="w-4 h-4" aria-hidden="true" />
            </div>
            <div class="min-w-0">
              <p class="text-sm font-semibold text-ink leading-snug">{{ topic.title }}</p>
              <p class="text-[11px] text-muted mt-0.5 leading-snug">{{ topic.summary }}</p>
            </div>
          </div>
          <ChevronUp
            v-if="openTopicId === topic.id"
            class="w-4 h-4 text-subtle shrink-0"
            aria-hidden="true"
          />
          <ChevronDown
            v-else
            class="w-4 h-4 text-subtle shrink-0"
            aria-hidden="true"
          />
        </button>

        <Transition name="collapse-fade">
          <div v-if="openTopicId === topic.id" class="px-4 pb-4 pt-1">
            <div class="p-3.5 rounded-xl bg-canvas border border-soft text-xs text-muted leading-relaxed space-y-2.5">
              <!-- 1. Mulai Pertama Kali -->
              <template v-if="topic.id === 'start'">
                <ol class="list-decimal pl-4 space-y-1.5">
                  <li>
                    <strong class="text-ink">Atur akun &amp; saldo awal:</strong> buka tab
                    <strong class="text-ink">Akun</strong>, tambah atau ketuk akunmu, lalu pilih
                    <strong class="text-ink">Sesuaikan</strong> agar saldo cocok dengan rekening/dompet sekarang.
                  </li>
                  <li>
                    <strong class="text-ink">Catat transaksi harian:</strong> ketuk tombol
                    <strong class="text-ink">+</strong> di kanan bawah → pilih akun → ketik nominal pakai
                    keypad <strong class="text-ink">000</strong> &amp; kalkulator → simpan.
                  </li>
                  <li>
                    <strong class="text-ink">Aktifkan cadangan Google Drive:</strong> buka
                    <strong class="text-ink">Lainnya → Pencadangan &amp; Ekspor Data</strong> supaya data tetap aman saat ganti HP.
                  </li>
                </ol>
                <div class="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    class="min-h-9 px-3 rounded-xl bg-surface border border-line text-[11px] font-semibold text-link hover:bg-info-soft"
                    @click="emit('navigate', { tab: 'akun' })"
                  >
                    Buka Akun
                  </button>
                  <button
                    type="button"
                    class="min-h-9 px-3 rounded-xl bg-surface border border-line text-[11px] font-semibold text-link hover:bg-info-soft"
                    @click="emit('navigate', { tab: 'lainnya', subView: 'backup' })"
                  >
                    Buka Pencadangan
                  </button>
                </div>
              </template>

              <!-- 2. Pasang di Layar HP -->
              <template v-else-if="topic.id === 'install'">
                <ul class="space-y-2">
                  <li>
                    <strong class="text-ink">iPhone (Safari):</strong> ketuk tombol
                    <strong class="text-ink">Bagikan</strong> (ikon kotak panah ke atas di bawah layar) → pilih
                    <strong class="text-ink">Tambah ke Layar Utama</strong> → ketuk <strong class="text-ink">Tambah</strong>.
                  </li>
                  <li>
                    <strong class="text-ink">Android (Chrome):</strong> ketuk menu titik tiga
                    <strong class="text-ink">⋮</strong> di kanan atas → pilih
                    <strong class="text-ink">Tambahkan ke layar utama</strong> atau <strong class="text-ink">Instal aplikasi</strong>.
                  </li>
                </ul>
                <p class="text-[11px] text-subtle">
                  Setelah terpasang, Cataty tampil layar penuh seperti aplikasi biasa dan tetap bisa dipakai tanpa koneksi internet.
                </p>
              </template>

              <!-- 3. Beda Saldo Tersedia, Total Aset & Net Worth -->
              <template v-else-if="topic.id === 'balances'">
                <ul class="space-y-1.5">
                  <li>
                    <strong class="text-ink">Saldo Tersedia:</strong> uang siap pakai harian (rekening utama, dompet tunai, e-wallet).
                  </li>
                  <li>
                    <strong class="text-ink">Total Aset:</strong> gabungan semua akun termasuk tabungan, dana darurat, dan investasi (<em>Non-Tersedia</em>).
                  </li>
                  <li>
                    <strong class="text-ink">Net Worth:</strong> Total Aset ditambah uang yang orang lain berutang ke kamu, dikurangi total utangmu.
                  </li>
                </ul>
                <p class="text-[11px] text-subtle">
                  Tips privasi: ketuk ikon <strong class="text-ink">mata</strong> di kartu saldo Transaksi untuk menyembunyikan atau menampilkan Total Aset &amp; Net Worth.
                </p>
              </template>

              <!-- 4. Transaksi, Transfer & Sesuaikan Saldo -->
              <template v-else-if="topic.id === 'transactions'">
                <ul class="space-y-1.5">
                  <li>
                    <strong class="text-ink">Pengeluaran &amp; Pemasukan:</strong> gunakan
                    <strong class="text-ink">chip cepat</strong> di bawah kolom judul untuk isi nama &amp; kategori instan, serta tombol
                    <strong class="text-ink">000</strong> dan kalkulator (<strong class="text-ink">+ − × ÷</strong>) di keypad.
                  </li>
                  <li>
                    <strong class="text-ink">Transfer:</strong> memindahkan uang antar akun milikmu sendiri (mis. tarik tunai atau top up e-wallet); tidak dihitung sebagai pengeluaran.
                  </li>
                  <li>
                    <strong class="text-ink">Sesuaikan Saldo:</strong> jika saldo di HP selisih dengan rekening asli, buka
                    <strong class="text-ink">Akun</strong> → ketuk akun → <strong class="text-ink">Sesuaikan</strong> lalu masukkan saldo aslinya.
                  </li>
                </ul>
              </template>

              <!-- 5. Utang, Anggaran, Jadwal Berulang & Laporan -->
              <template v-else-if="topic.id === 'features'">
                <ul class="space-y-1.5">
                  <li>
                    <strong class="text-ink">Utang &amp; Piutang:</strong> pisahkan catatan
                    <strong class="text-ink">Utang Saya</strong> dan <strong class="text-ink">Orang Berutang</strong> lengkap dengan riwayat cicilannya.
                  </li>
                  <li>
                    <strong class="text-ink">Anggaran:</strong> pasang batas pengeluaran bulanan per kategori di
                    <strong class="text-ink">Lainnya → Anggaran</strong>.
                  </li>
                  <li>
                    <strong class="text-ink">Transaksi Berulang:</strong> buat pengingat tagihan atau gaji rutin di
                    <strong class="text-ink">Lainnya → Transaksi Berulang</strong>.
                  </li>
                  <li>
                    <strong class="text-ink">Laporan:</strong> ketuk area grafik donat untuk berganti
                    <strong class="text-ink">Pengeluaran ↔ Pemasukan</strong>, dan ketuk baris kategori untuk melihat daftar transaksinya.
                  </li>
                </ul>
              </template>

              <!-- 6. Cadangan Google Drive & Pindah HP Baru -->
              <template v-else-if="topic.id === 'backup'">
                <ul class="space-y-1.5">
                  <li>
                    <strong class="text-ink">Auto-Backup:</strong> hubungkan Google Drive di
                    <strong class="text-ink">Lainnya → Pencadangan &amp; Ekspor Data</strong>; perubahan otomatis dicadangkan saat online.
                  </li>
                  <li>
                    <strong class="text-ink">Sinkron 1-Tap:</strong> ketuk pill
                    <strong class="text-ink">Perlu Sinkron</strong> di kanan atas kapan saja untuk langsung mencadangkan.
                  </li>
                  <li>
                    <strong class="text-ink">Pindah HP Baru:</strong> buka Cataty di HP baru → masuk dengan akun Google yang sama di
                    <strong class="text-ink">Pencadangan</strong> → pilih <strong class="text-ink">Pulihkan</strong>. Cadangan file
                    <strong class="text-ink">JSON</strong> dan ekspor <strong class="text-ink">CSV</strong> juga tersedia.
                  </li>
                </ul>
              </template>
            </div>
          </div>
        </Transition>
      </div>
    </div>

    <button
      type="button"
      class="w-full min-h-11 px-4 rounded-2xl bg-surface border border-line text-xs font-semibold text-link hover:bg-info-soft flex items-center justify-center gap-2 transition-colors"
      @click="emit('replay-onboarding')"
    >
      <RotateCcw class="w-3.5 h-3.5" aria-hidden="true" />
      <span>Lihat Pengenalan Awal Lagi</span>
    </button>

    <p class="text-[11px] text-subtle px-1 leading-relaxed">
      Semua catatan tersimpan lokal di perangkatmu dan hanya dicadangkan ke Google Drive milikmu sendiri.
    </p>
  </div>
</template>
