// cetak.js - Penghubung Semua Tombol di Menu Cetak EduAset
(function () {
  const DB = window.EduAsetDB;
  const cfg = window.EDUASET_CONFIG;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Modal helper khusus menu Cetak
  function showCetakModal(title, bodyHtml, onSubmit) {
    document.getElementById('modal-cetak')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'modal-cetak';
    overlay.className = 'fixed inset-0 bg-slate-900/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4';
    overlay.innerHTML = `
      <div class="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[90vh] flex flex-col">
        <div class="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 class="text-sm font-bold text-slate-800">${esc(title)}</h3>
          <button id="mc-close" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>
        <form id="mc-form" class="p-5 space-y-3 overflow-y-auto text-xs">
          ${bodyHtml}
          <div class="pt-2 flex gap-2">
            <button type="button" id="mc-cancel" class="flex-1 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-600">Batal</button>
            <button type="submit" id="mc-submit" class="flex-1 py-2.5 rounded-xl bg-teal-700 text-white font-semibold hover:bg-teal-800 flex items-center justify-center gap-1.5">
              <i data-lucide="printer" class="w-4 h-4"></i> Proses Cetak
            </button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(overlay);
    lucide.createIcons();

    const close = () => overlay.remove();
    document.getElementById('mc-close').onclick = close;
    document.getElementById('mc-cancel').onclick = close;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

    document.getElementById('mc-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('mc-submit');
      btn.disabled = true;
      btn.textContent = 'Menyiapkan...';
      try {
        await onSubmit(new FormData(e.target));
        close();
      } catch (err) {
        alert('Gagal menyiapkan cetakan: ' + err.message);
        btn.disabled = false;
        btn.innerHTML = '<i data-lucide="printer" class="w-4 h-4"></i> Proses Cetak';
        lucide.createIcons();
      }
    });
  }

  // Render antarmuka tab Cetak (#view-cetak)
  function renderMenuCetak() {
    const container = document.getElementById('view-cetak');
    if (!container) return;

    container.innerHTML = `
      <div class="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
        <div>
          <h2 class="text-base font-bold text-slate-800">Pusat Cetak Dokumen</h2>
          <p class="text-xs text-slate-500 mt-0.5">Pilih jenis dokumen yang ingin dicetak (format F4 / stiker label):</p>
        </div>

        <div class="grid grid-cols-1 gap-2.5 pt-1">
          <button id="btn-cetak-kir" class="w-full text-left p-3.5 rounded-xl border border-slate-200 hover:bg-teal-50/50 hover:border-teal-200 transition flex items-center justify-between">
            <div class="flex items-center gap-3">
              <span class="p-2 rounded-xl bg-sky-50 text-sky-700"><i data-lucide="clipboard-list" class="w-5 h-5"></i></span>
              <div>
                <p class="text-sm font-bold text-slate-800">Kartu Inventaris Ruangan (KIR)</p>
                <p class="text-[11px] text-slate-500">Daftar seluruh aset per ruangan format F4</p>
              </div>
            </div>
            <i data-lucide="chevron-right" class="w-4 h-4 text-slate-400"></i>
          </button>

          <button id="btn-cetak-label" class="w-full text-left p-3.5 rounded-xl border border-slate-200 hover:bg-teal-50/50 hover:border-teal-200 transition flex items-center justify-between">
            <div class="flex items-center gap-3">
              <span class="p-2 rounded-xl bg-teal-50 text-teal-700"><i data-lucide="qr-code" class="w-5 h-5"></i></span>
              <div>
                <p class="text-sm font-bold text-slate-800">Stiker Label Barang QR Code</p>
                <p class="text-[11px] text-slate-500">Filter sumber dana BOSP, tahun, atau ruangan</p>
              </div>
            </div>
            <i data-lucide="chevron-right" class="w-4 h-4 text-slate-400"></i>
          </button>

          <button id="btn-cetak-ba" class="w-full text-left p-3.5 rounded-xl border border-slate-200 hover:bg-teal-50/50 hover:border-teal-200 transition flex items-center justify-between">
            <div class="flex items-center gap-3">
              <span class="p-2 rounded-xl bg-amber-50 text-amber-700"><i data-lucide="file-signature" class="w-5 h-5"></i></span>
              <div>
                <p class="text-sm font-bold text-slate-800">Berita Acara Peminjaman Barang</p>
                <p class="text-[11px] text-slate-500">Pilih dari riwayat peminjaman aktif/selesai</p>
              </div>
            </div>
            <i data-lucide="chevron-right" class="w-4 h-4 text-slate-400"></i>
          </button>

          <button id="btn-cetak-bebas" class="w-full text-left p-3.5 rounded-xl border border-slate-200 hover:bg-teal-50/50 hover:border-teal-200 transition flex items-center justify-between">
            <div class="flex items-center gap-3">
              <span class="p-2 rounded-xl bg-emerald-50 text-emerald-700"><i data-lucide="file-check-2" class="w-5 h-5"></i></span>
              <div>
                <p class="text-sm font-bold text-slate-800">Surat Keterangan Bebas Aset</p>
                <p class="text-[11px] text-slate-500">Validasi otomatis tanggungan pensiun/mutasi</p>
              </div>
            </div>
            <i data-lucide="chevron-right" class="w-4 h-4 text-slate-400"></i>
          </button>
        </div>
      </div>
    `;

    lucide.createIcons();

    document.getElementById('btn-cetak-kir')?.addEventListener('click', openModalKIR);
    document.getElementById('btn-cetak-label')?.addEventListener('click', openModalLabel);
    document.getElementById('btn-cetak-ba')?.addEventListener('click', openModalBA);
    document.getElementById('btn-cetak-bebas')?.addEventListener('click', openModalBebasAset);
  }

  // 1. Modal Cetak KIR
  async function openModalKIR() {
    const ruangan = await DB.getRuangan();
    if (!ruangan.length) {
      alert('Belum ada data ruangan. Tambahkan ruangan terlebih dahulu di menu Aset.');
      return;
    }

    const html = `
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Pilih Ruangan *</label>
        <select name="ruangan_id" required class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white">
          ${ruangan.map(r => `<option value="${r.id}">${esc(r.kode_ruang)} - ${esc(r.nama_ruang)}</option>`).join('')}
        </select>
      </div>
    `;

    showCetakModal('Cetak Kartu Inventaris Ruangan (KIR)', html, async (fd) => {
      const ruangObj = ruangan.find(r => r.id === fd.get('ruangan_id'));
      const [barang, pengaturan] = await Promise.all([
        DB.getBarang({ ruanganId: ruangObj.id }),
        DB.getPengaturan()
      ]);
      window.EduAsetPrintDokumen.cetakKIR(ruangObj, barang, pengaturan || {});
    });
  }

  // 2. Modal Cetak Stiker Label QR Code (BOSP / Semua)
  async function openModalLabel() {
    const ruangan = await DB.getRuangan();
    const html = `
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Filter Sumber Dana</label>
        <select name="sumber_dana" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
          <option value="BOSP">Hanya Dana BOSP (Reguler & Kinerja)</option>
          <option value="ALL">Semua Sumber Dana</option>
          <option value="BOSDA">Hanya BOSDA</option>
          <option value="Komite">Hanya Komite</option>
          <option value="Hibah">Hanya Hibah</option>
        </select>
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Filter Ruangan (Opsional)</label>
        <select name="ruangan_id" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
          <option value="">-- Semua Ruangan --</option>
          ${ruangan.map(r => `<option value="${r.id}">${esc(r.nama_ruang)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Filter Tahun Pengadaan (Opsional)</label>
        <input name="tahun" type="number" placeholder="Contoh: 2026 (kosongkan untuk semua tahun)" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
      </div>
    `;

    showCetakModal('Cetak Stiker Label QR Code', html, async (fd) => {
      const sumber = fd.get('sumber_dana');
      const ruangId = fd.get('ruangan_id') || null;
      const tahun = fd.get('tahun')?.trim();

      const [barang, pengaturan] = await Promise.all([
        DB.getBarang({ ruanganId: ruangId }),
        DB.getPengaturan()
      ]);

      const filtered = barang.filter(b => {
        if (sumber === 'BOSP' && !(b.sumber_dana || '').toUpperCase().includes('BOSP')) return false;
        if (sumber !== 'ALL' && sumber !== 'BOSP' && b.sumber_dana !== sumber) return false;
        if (tahun && String(b.tahun_pengadaan) !== tahun) return false;
        return true;
      });

      const namaSekolah = pengaturan?.nama_sekolah || 'SMK NEGERI 1 WAKATOBI';
      window.EduAsetPrintLabel.cetak(filtered, namaSekolah);
    });
  }

  // 3. Modal Cetak Berita Acara Peminjaman
  async function openModalBA() {
    const { data: list, error } = await DB.client
      .from(cfg.TABLES.PEMINJAMAN)
      .select(`*, detail:${cfg.TABLES.PEMINJAMAN_DETAIL}(*, barang:${cfg.TABLES.BARANG}(id, kode_barang, nama_barang, merk_tipe, satuan))`)
      .eq('npsn', DB.npsn)
      .order('created_at', { ascending: false });

    if (error) {
      alert('Gagal mengambil riwayat peminjaman: ' + error.message);
      return;
    }
    if (!list || !list.length) {
      alert('Belum ada data peminjaman yang tercatat.');
      return;
    }

    const html = `
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Pilih Berita Acara Peminjaman *</label>
        <select name="peminjaman_id" required class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white">
          ${list.map(p => `<option value="${p.id}">${esc(p.nomor_ba)} — ${esc(p.peminjam_nama)} (${esc(p.status)})</option>`).join('')}
        </select>
      </div>
    `;

    showCetakModal('Cetak Berita Acara Peminjaman', html, async (fd) => {
      const selected = list.find(x => x.id === fd.get('peminjaman_id'));
      const pengaturan = await DB.getPengaturan();
      window.EduAsetPrintDokumen.cetakBeritaAcara(selected, pengaturan || {});
    });
  }

  // 4. Modal Cetak Surat Keterangan Bebas Aset
  function openModalBebasAset() {
    const html = `
      <div class="bg-sky-50 text-sky-800 p-2.5 rounded-xl text-[11px]">
        Sistem akan otomatis memeriksa apakah NIP ini masih memiliki tanggungan peminjaman barang yang belum dikembalikan.
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Nama Lengkap Pegawai / Guru *</label>
        <input name="nama" required placeholder="Contoh: Drs. Ahmad" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">NIP / ID Pegawai *</label>
        <input name="nip" required placeholder="Masukkan NIP sesuai catatan peminjaman" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Jabatan / Unit Kerja</label>
        <input name="jabatan" value="Guru" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Keperluan</label>
        <input name="keperluan" value="Persyaratan Pensiun / Pindah Tugas (Mutasi)" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Nomor Surat (Opsional)</label>
        <input name="nomor_surat" placeholder="Kosongkan untuk nomor otomatis" class="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono text-[11px]" />
      </div>
    `;

    showCetakModal('Cetak Surat Keterangan Bebas Aset', html, async (fd) => {
      const nip = fd.get('nip').trim();
      const [tanggungan, pengaturan] = await Promise.all([
        DB.checkBebasAset(nip),
        DB.getPengaturan()
      ]);

      window.EduAsetPrintDokumen.cetakBebasAset(
        {
          nama: fd.get('nama').trim(),
          nip,
          jabatan: fd.get('jabatan')?.trim() || 'Guru / Tenaga Kependidikan',
          keperluan: fd.get('keperluan')?.trim() || 'Persyaratan Pensiun / Mutasi',
          nomorSurat: fd.get('nomor_surat')?.trim() || undefined
        },
        tanggungan,
        pengaturan || {}
      );
    });
  }

  window.EduAsetCetak = { open: renderMenuCetak };
})();
