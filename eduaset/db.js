// db.js - Modul Database Supabase (Multi-Sekolah berbasis NPSN)
(function () {
  const cfg = window.EDUASET_CONFIG;
  let supabaseClient = null;

  function initClient() {
    if (!supabaseClient && window.supabase) {
      supabaseClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    }
    return supabaseClient;
  }

  // Ambil NPSN aktif dari localStorage (saat login) atau fallback ke DEFAULT_NPSN
  function getActiveNpsn() {
    return localStorage.getItem('eduaset_active_npsn') || cfg.DEFAULT_NPSN;
  }

  function setActiveNpsn(npsn) {
    localStorage.setItem('eduaset_active_npsn', npsn);
  }

  const DB = {
    get client() {
      return initClient();
    },
    get npsn() {
      return getActiveNpsn();
    },
    setNpsn: setActiveNpsn,

    // Ringkasan Dashboard
    async getDashboardStats() {
      const sb = initClient();
      const npsn = getActiveNpsn();

      const [ruangRes, barangRes, pinjamRes] = await Promise.all([
        sb.from(cfg.TABLES.RUANGAN).select('id', { count: 'exact', head: true }).eq('npsn', npsn),
        sb.from(cfg.TABLES.BARANG).select('id, jumlah, kondisi, harga_perolehan').eq('npsn', npsn),
        sb.from(cfg.TABLES.PEMINJAMAN).select('id', { count: 'exact', head: true }).eq('npsn', npsn).neq('status', 'Selesai')
      ]);

      const barangList = barangRes.data || [];
      let totalUnit = 0;
      let totalRusak = 0;
      let totalNilai = 0;

      barangList.forEach(item => {
        const jml = Number(item.jumlah) || 0;
        totalUnit += jml;
        if (item.kondisi === 'Rusak Ringan' || item.kondisi === 'Rusak Berat') {
          totalRusak += jml;
        }
        totalNilai += (Number(item.harga_perolehan) || 0) * jml;
      });

      return {
        totalRuangan: ruangRes.count || 0,
        totalUnit,
        totalRusak,
        totalNilai,
        sedangDipinjam: pinjamRes.count || 0
      };
    },

    // Ambil semua gedung
    async getGedung() {
      const sb = initClient();
      const { data, error } = await sb
        .from(cfg.TABLES.GEDUNG)
        .select('*')
        .eq('npsn', getActiveNpsn())
        .order('nama_gedung', { ascending: true });
      if (error) throw error;
      return data || [];
    },

    // Ambil semua ruangan (beserta nama gedung)
    async getRuangan() {
      const sb = initClient();
      const { data, error } = await sb
        .from(cfg.TABLES.RUANGAN)
        .select(`*, gedung:${cfg.TABLES.GEDUNG}(id, nama_gedung)`)
        .eq('npsn', getActiveNpsn())
        .order('kode_ruang', { ascending: true });
      if (error) throw error;
      return data || [];
    },

    // Ambil semua barang inventaris
    async getBarang({ ruanganId = null, search = '' } = {}) {
      const sb = initClient();
      let query = sb
        .from(cfg.TABLES.BARANG)
        .select(`*, ruangan:${cfg.TABLES.RUANGAN}(id, kode_ruang, nama_ruang)`)
        .eq('npsn', getActiveNpsn())
        .order('created_at', { ascending: false });

      if (ruanganId) query = query.eq('ruangan_id', ruanganId);
      if (search.trim()) {
        query = query.or(`nama_barang.ilike.%${search}%,kode_barang.ilike.%${search}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },

    // Tambah barang baru
    async saveBarang(payload) {
      const sb = initClient();
      const record = { ...payload, npsn: getActiveNpsn() };
      const { data, error } = await sb
        .from(cfg.TABLES.BARANG)
        .insert([record])
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    // Cek tanggungan peminjaman aktif (untuk validasi Surat Bebas Aset)
    async checkBebasAset(nipAtauNis) {
      const sb = initClient();
      const { data, error } = await sb
        .from(cfg.TABLES.PEMINJAMAN)
        .select(`id, nomor_ba, tanggal_pinjam, status, detail:${cfg.TABLES.PEMINJAMAN_DETAIL}(jumlah, barang:${cfg.TABLES.BARANG}(kode_barang, nama_barang))`)
        .eq('npsn', getActiveNpsn())
        .eq('peminjam_nip_nis', nipAtauNis)
        .neq('status', 'Selesai');
      if (error) throw error;
      return data || [];
    },

    // Ambil pengaturan spesifik sarpras
    async getPengaturan() {
      const sb = initClient();
      const { data, error } = await sb
        .from(cfg.TABLES.PENGATURAN)
        .select('*')
        .eq('npsn', getActiveNpsn())
        .maybeSingle();
      if (error) throw error;
      return data;
    }
  };

  window.EduAsetDB = DB;
})();
