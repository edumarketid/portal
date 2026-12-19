// peminjaman.js - CRUD Sirkulasi Peminjaman & Pengembalian EduAset
(function () {
  const DB = window.EduAsetDB;
  const cfg = window.EDUASET_CONFIG;

  const state = {
    list: [],
    barangOptions: [],
    filterStatus: 'Semua' // 'Semua' | 'Dipinjam' | 'Selesai'
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTgl(dateStr) {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  // Generate nomor Berita Acara otomatis sederhana
  function generateNomorBA(count) {
    const now = new Date();
    const urut = String(count + 1).padStart(3, '0');
    const bulanRomawi = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'][now.getMonth()];
    return `${urut}/BA-SARPRAS/SMKN1/${bulanRomawi}/${now.getFullYear()}`;
  }

  // Ambil data peminjaman + detail barang
  async function loadPeminjaman() {
    const sb = DB.client;
    const npsn = DB.npsn;

    try {
      const [pinjamRes, barangRes] = await Promise.all([
        sb.from(cfg.TABLES.PEMINJAMAN)
          .select(`*, detail:${cfg.TABLES.PEMINJAMAN_DETAIL}(*, barang:${cfg.TABLES.BARANG}(id, kode_barang, nama_barang, merk_tipe, satuan))`)
          .eq('npsn', npsn)
          .order('created_at', { ascending: false }),
        DB.getBarang()
      ]);

      if (pinjamRes.error) throw pinjamRes.error;
      state.list = pinjamRes.data || [];
      state.barangOptions = barangRes || [];
      renderUI();
    } catch (err) {
      console.error('Gagal memuat peminjaman:', err);
      alert('Gagal memuat data peminjaman: ' + err.message);
    }
  }

  function renderUI() {
    const container = document.getElementById('view-peminjaman');
    if (!container) return;

    const filtered = state.list.filter(item => {
      if (state.filterStatus === 'Semua') return true;
      if (state.filterStatus === 'Dipinjam') return item.status !== 'Selesai';
      return item.status === 'Selesai';
    });

    container.innerHTML = `
      <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-100 space-y-3">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-base font-bold text-slate-800">Sirkulasi & Peminjaman</h2>
            <p class="text-[11px] text-slate-500">Total tercatat: ${state.list.length} Berita Acara</p>
          </div>
          <button id="btn-add-pinjam" class="bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-1.5">
            <i data-lucide="plus" class="w-4 h-4"></i> Catat Pinjam
          </button>
        </div>

        <div class="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
          ${['Semua', 'Dipinjam', 'Selesai'].map(st => `
            <button data-p-filter="${st}" class="py-1.5 rounded-lg transition ${state.filterStatus === st ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}">
              ${st}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="space-y-2.5 pb-4">
        ${filtered.length ? filtered.map(renderCard).join('') : `
          <div class="bg-white rounded-2xl p-6 text-center text-xs text-slate-400 border border-slate-100">
            Belum ada data peminjaman pada kategori ini.
          </div>
        `}
      </div>
    `;

    lucide.createIcons();

    // Event Filter
    container.querySelectorAll('[data-p-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.filterStatus = btn.dataset.pFilter;
        renderUI();
      });
    });

    // Event Tambah Peminjaman
    document.getElementById('btn-add-pinjam')?.addEventListener('click', openModalPinjam);

    // Event Tombol Aksi per Kartu
    container.querySelectorAll('[data-action="kembali"]').forEach(btn => {
      btn.addEventListener('click', () => handlePengembalian(btn.dataset.id));
    });
    container.querySelectorAll('[data-action="cetak-ba"]').forEach(btn => {
      btn.addEventListener('click', () => handleCetakBA(btn.dataset.id));
    });
  }

  function renderCard(p) {
    const isSelesai = p.status === 'Selesai';
    const badgeClass = isSelesai ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700';
    const itemsText = (p.detail || []).map(d => `${d.barang?.nama_barang || 'Barang'} (${d.jumlah})`).join(', ');

    // Format nomor WA ke 62...
    let waLink = '';
    if (p.peminjam_wa) {
      let hp = p.peminjam_wa.replace(/[^0-9]/g, '');
      if (hp.startsWith('0')) hp = '62' + hp.slice(1);
      const pesan = encodeURIComponent(
        `Assalamu'alaikum Bapak/Ibu ${p.peminjam_nama}, mengingatkan peminjaman barang inventaris (${itemsText}) dengan No. BA ${p.nomor_ba}. Terima kasih.`
      );
      waLink = `https://wa.me/${hp}?text=${pesan}`;
    }

    return `
      <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-100 space-y-2.5">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">${esc(p.nomor_ba)}</span>
            <h3 class="text-sm font-bold text-slate-800 mt-1">${esc(p.peminjam_nama)}</h3>
            <p class="text-[11px] text-slate-500">${esc(p.peminjam_tipe)} ${p.peminjam_nip_nis ? '• ' + esc(p.peminjam_nip_nis) : ''}</p>
          </div>
          <span class="text-[10px] font-bold px-2.5 py-1 rounded-full ${badgeClass}">${esc(p.status)}</span>
        </div>

        <div class="text-[11px] bg-slate-50 rounded-xl p-2.5 text-slate-700 space-y-1">
          <p><strong>Barang:</strong> ${esc(itemsText || '-')}</p>
          <p><strong>Pinjam:</strong> ${formatTgl(p.tanggal_pinjam)} • <strong>Est. Kembali:</strong> ${formatTgl(p.estimasi_kembali)}</p>
          ${p.keperluan ? `<p><strong>Keperluan:</strong> ${esc(p.keperluan)}</p>` : ''}
        </div>

        <div class="flex items-center gap-2 pt-1">
          <button data-action="cetak-ba" data-id="${p.id}" class="flex-1 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1">
            <i data-lucide="printer" class="w-3.5 h-3.5"></i> Cetak BA
          </button>
          ${!isSelesai ? `
            <button data-action="kembali" data-id="${p.id}" class="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1">
              <i data-lucide="check-circle" class="w-3.5 h-3.5"></i> Kembali
            </button>
          ` : ''}
          ${waLink && !isSelesai ? `
            <a href="${waLink}" target="_blank" class="px-3 py-2 rounded-xl bg-green-50 text-green-700 border border-green-200 text-xs font-semibold" title="Ingatkan via WA">
              <i data-lucide="message-circle" class="w-4 h-4"></i>
            </a>
          ` : ''}
        </div>
      </div>
    `;
  }

  // Modal Tambah Peminjaman Baru
  function openModalPinjam() {
    document.getElementById('modal-pinjam')?.remove();

    const barangSelectOpts = state.barangOptions
      .map(b => `<option value="${b.id}">${esc(b.kode_barang)} - ${esc(b.nama_barang)} (Stok: ${b.jumlah})</option>`)
      .join('');

    const overlay = document.createElement('div');
    overlay.id = 'modal-pinjam';
    overlay.className = 'fixed inset-0 bg-slate-900/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4';
    overlay.innerHTML = `
      <div class="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[92vh] flex flex-col">
        <div class="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 class="text-sm font-bold text-slate-800">Catat Peminjaman Barang</h3>
          <button id="mp-close" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><i data-lucide="x" class="w-4 h-4"></i></button>
        </div>
        <form id="mp-form" class="p-5 space-y-3 overflow-y-auto text-xs">
          <div>
            <label class="block font-semibold text-slate-700 mb-1">Nomor Berita Acara *</label>
            <input name="nomor_ba" required value="${generateNomorBA(state.list.length)}" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono text-[11px]" />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Kategori Peminjam</label>
              <select name="peminjam_tipe" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option>Guru/Pegawai</option>
                <option>Siswa</option>
                <option>Umum</option>
              </select>
            </div>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">NIP / NISN</label>
              <input name="peminjam_nip_nis" placeholder="Penting utk cek bebas aset" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
            </div>
          </div>
          <div>
            <label class="block font-semibold text-slate-700 mb-1">Nama Peminjam *</label>
            <input name="peminjam_nama" required placeholder="Nama lengkap peminjam" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Jabatan / Kelas</label>
              <input name="peminjam_jabatan_kelas" placeholder="Guru / XII TKJ" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
            </div>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">No. WhatsApp</label>
              <input name="peminjam_wa" placeholder="08xxxxxxxxxx" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Tgl Pinjam *</label>
              <input name="tanggal_pinjam" type="date" required value="${new Date().toISOString().split('T')[0]}" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
            </div>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Est. Kembali</label>
              <input name="estimasi_kembali" type="date" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
            </div>
          </div>
          <div>
            <label class="block font-semibold text-slate-700 mb-1">Pilih Barang *</label>
            <select name="barang_id" required class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
              <option value="">-- Pilih Barang --</option>
              ${barangSelectOpts}
            </select>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Jumlah Pinjam *</label>
              <input name="jumlah" type="number" min="1" value="1" required class="w-full px-3 py-2 rounded-xl border border-slate-200" />
            </div>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Kondisi Saat Pinjam</label>
              <select name="kondisi_pinjam" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option>Baik</option>
                <option>Rusak Ringan</option>
              </select>
            </div>
          </div>
          <div>
            <label class="block font-semibold text-slate-700 mb-1">Keperluan</label>
            <input name="keperluan" placeholder="Contoh: Rapat / Kegiatan UKK / Praktik" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
          </div>
          <div class="pt-2 flex gap-2">
            <button type="button" id="mp-cancel" class="flex-1 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-600">Batal</button>
            <button type="submit" id="mp-save" class="flex-1 py-2.5 rounded-xl bg-teal-700 text-white font-semibold hover:bg-teal-800">Simpan Peminjaman</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(overlay);
    lucide.createIcons();

    const close = () => overlay.remove();
    document.getElementById('mp-close').onclick = close;
    document.getElementById('mp-cancel').onclick = close;

    document.getElementById('mp-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const btn = document.getElementById('mp-save');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      try {
        const sb = DB.client;
        const npsn = DB.npsn;

        // 1. Insert Header Peminjaman
        const { data: header, error: errH } = await sb.from(cfg.TABLES.PEMINJAMAN).insert([{
          npsn,
          nomor_ba: fd.get('nomor_ba').trim(),
          peminjam_tipe: fd.get('peminjam_tipe'),
          peminjam_nama: fd.get('peminjam_nama').trim(),
          peminjam_nip_nis: fd.get('peminjam_nip_nis')?.trim() || null,
          peminjam_jabatan_kelas: fd.get('peminjam_jabatan_kelas')?.trim() || null,
          peminjam_wa: fd.get('peminjam_wa')?.trim() || null,
          tanggal_pinjam: fd.get('tanggal_pinjam'),
          estimasi_kembali: fd.get('estimasi_kembali') || null,
          keperluan: fd.get('keperluan')?.trim() || null,
          status: 'Dipinjam'
        }]).select().single();

        if (errH) throw errH;

        // 2. Insert Detail Barang
        const { error: errD } = await sb.from(cfg.TABLES.PEMINJAMAN_DETAIL).insert([{
          npsn,
          peminjaman_id: header.id,
          barang_id: fd.get('barang_id'),
          jumlah: Number(fd.get('jumlah')) || 1,
          kondisi_pinjam: fd.get('kondisi_pinjam'),
          status_item: 'Dipinjam'
        }]);

        if (errD) throw errD;

        close();
        loadPeminjaman();
      } catch (err) {
        alert('Gagal menyimpan peminjaman: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Simpan Peminjaman';
      }
    });
  }

  // Proses Pengembalian Barang
  async function handlePengembalian(peminjamanId) {
    if (!confirm('Konfirmasi bahwa seluruh barang pada peminjaman ini sudah dikembalikan dengan baik?')) return;

    try {
      const sb = DB.client;
      const tglKembali = new Date().toISOString().split('T')[0];

      await sb.from(cfg.TABLES.PEMINJAMAN)
        .update({ status: 'Selesai', tanggal_kembali: tglKembali })
        .eq('id', peminjamanId);

      await sb.from(cfg.TABLES.PEMINJAMAN_DETAIL)
        .update({ status_item: 'Kembali', kondisi_kembali: 'Baik' })
        .eq('peminjaman_id', peminjamanId);

      loadPeminjaman();
    } catch (err) {
      alert('Gagal memproses pengembalian: ' + err.message);
    }
  }

  // Cetak Berita Acara Peminjaman (F4)
  async function handleCetakBA(peminjamanId) {
    const data = state.list.find(x => x.id === peminjamanId);
    if (!data) return;
    const pengaturan = await DB.getPengaturan();
    if (window.EduAsetPrintDokumen?.cetakBeritaAcara) {
      window.EduAsetPrintDokumen.cetakBeritaAcara(data, pengaturan || {});
    } else {
      alert('Fungsi cetakBeritaAcara belum ditambahkan ke print-dokumen.js');
    }
  }

  window.EduAsetPeminjaman = { load: loadPeminjaman };
})();
