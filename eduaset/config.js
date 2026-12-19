// config.js - Konfigurasi Pusat EduAset
window.EDUASET_CONFIG = {
  APP_NAME: 'EduAset',
  APP_VERSION: '1.0.0',

  // Kredensial Supabase (Sementara: Proyek Supabase khusus EduAset)
  // Nanti saat digabung ke edumarket.id, cukup ganti 2 baris ini:
  SUPABASE_URL: 'https://xwmjeqlsssnepyzjgmvp.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh3bWplcWxzc3NuZXB5empnbXZwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2NTc1NzEsImV4cCI6MjExMzIzMzU3MX0.BluM5KjKT5vFp75hg96LgTUC0XVvDd2L2RU8qIHpfZk',

  // Bucket Storage untuk foto barang, serah terima, dan logo
  STORAGE_BUCKET: 'aset-media',

  // Mode Integrasi Multi-Sekolah (NPSN)
  // Saat pengembangan awal di Supabase terpisah, isi NPSN default sekolah Bapak.
  // Saat sudah gabung ke edumarket.id, NPSN akan diambil otomatis dari sesi login sekolah_akun.
  DEFAULT_NPSN: '40404230', // Contoh NPSN (sesuaikan dengan sekolah uji coba)
  USE_EDUMARKET_TABLES: false, // Ubah ke true saat sudah digabung ke edumarket.id

  // Daftar nama tabel (prefix aset_ agar aman saat digabung)
  TABLES: {
    PENGATURAN: 'aset_pengaturan',
    GEDUNG: 'aset_gedung',
    RUANGAN: 'aset_ruangan',
    BARANG: 'aset_barang',
    PEMINJAMAN: 'aset_peminjaman',
    PEMINJAMAN_DETAIL: 'aset_peminjaman_detail',
    MUTASI: 'aset_mutasi',
    SERVIS: 'aset_servis',
    // Tabel inti edumarket.id (dibaca saat USE_EDUMARKET_TABLES = true)
    SEKOLAH: 'sekolah',
    SEKOLAH_PORTAL: 'sekolah_portal',
    SEKOLAH_MODUL: 'sekolah_modul',
    SEKOLAH_AKUN: 'sekolah_akun'
  }
};
