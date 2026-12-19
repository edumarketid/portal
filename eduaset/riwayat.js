// riwayat.js - Modul Riwayat Servis/Perbaikan & Mutasi Pindah Ruangan EduAset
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

  function formatRupiah(num) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(Number(num) || 0);
  }

  function formatTgl(dateStr) {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  function closeModal() {
    document.getElementById('modal-riwayat')?.remove();
  }

  // =========================================================================
  // 1. MODAL CATAT & LIHAT MUTASI PINDAH RUANGAN (aset_mutasi)
  // =========================================================================
  async function openMutasi(barang) {
    if (!barang) return;
    closeModal();

    const sb = DB.client;
    const npsn = DB.npsn;

    const [ruangRes, riwayatRes] = await Promise.all([
      DB.getRuangan(),
      sb.from(cfg.TABLES.MUTASI)
        .select(`*, asal:${cfg.TABLES.RUANGAN}!ruangan_asal_id(nama_ruang), tujuan:${cfg.TABLES.RUANGAN}!ruangan_tujuan_id(nama_ruang)`)
        .eq('npsn', npsn)
        .eq('barang_id', barang.id)
        .order('tanggal_mutasi', { ascending: false })
    ]);

    const ruanganList = ruangRes || [];
    const riwayatList = riwayatRes.data || [];

    const overlay = document.createElement('div');
    overlay.id = 'modal-riwayat';
    overlay.className = 'fixed inset-0 bg-slate-900/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4';
    overlay.innerHTML = `
      <div class="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[92vh] flex flex-col">
        <div class="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 class="text-sm font-bold text-slate-800">Mutasi / Pindah Ruangan</h3>
            <p class="text-[11px] text-slate-500">${esc(barang.kode_barang)} — ${esc(barang.nama_barang)}</p>
          </div>
          <button id="mr-close" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>

        <div class="p-5 space-y-4 overflow-y-auto text-xs">
          <!-- Form Mutasi Baru -->
          <form id="form-mutasi" class="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
            <p class="font-bold text-teal-800 text-[11px] uppercase">Catat Pemindahan Baru</p>
            <p class="text-[11px] text-slate-600">
              Lokasi saat ini: <strong>${esc(barang.ruangan?.nama_ruang || 'Belum ditempatkan')}</strong>
            </p>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Ruangan Tujuan *</label>
              <select name="ruangan_tujuan_id" required class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">-- Pilih Ruangan Tujuan --</option>
                ${ruanganList
                  .filter(r => r.id !== barang.ruangan_id)
                  .map(r => `<option value="${r.id}">${esc(r.kode_ruang)} - ${esc(r.nama_ruang)}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block font-semibold text-slate-700 mb-1">Tanggal Mutasi *</label>
                <input name="tanggal_mutasi" type="date" required value="${new Date().toISOString().split('T')[0]}"
                  class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
              </div>
              <div>
                <label class="block font-semibold text-slate-700 mb-1">Dicatat Oleh</label>
                <input name="dicatat_oleh" placeholder="Nama petugas" value="${esc(window.EduAsetAuth?.getSession()?.nama_user || '')}"
                  class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
              </div>
            </div>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Alasan Pemindahan</label>
              <input name="alasan" placeholder="Contoh: Kebutuhan praktik lab / penataan ulang"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
            </div>
            <button type="submit" id="btn-save-mutasi" class="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold">
              Simpan & Pindahkan Barang
            </button>
          </form>

          <!-- Daftar Riwayat Mutasi -->
          <div class="space-y-2">
            <p class="font-bold text-slate-700 text-[11px] uppercase">Riwayat Pemindahan (${riwayatList.length})</p>
            ${riwayatList.length ? riwayatList.map(m => `
              <div class="p-3 rounded-xl border border-slate-100 bg-white shadow-sm space-y-1">
                <div class="flex items-center justify-between text-[11px]">
                  <span class="font-bold text-slate-800">${esc(m.asal?.nama_ruang || 'Awal')} → ${esc(m.tujuan?.nama_ruang || '-')}</span>
                  <span class="text-slate-400">${formatTgl(m.tanggal_mutasi)}</span>
                </div>
                ${m.alasan ? `<p class="text-[11px] text-slate-600">${esc(m.alasan)}</p>` : ''}
                ${m.dicatat_oleh ? `<p class="text-[10px] text-slate-400">Petugas: ${esc(m.dicatat_oleh)}</p>` : ''}
              </div>
            `).join('') : `<p class="text-center text-slate-400 py-3">Belum ada riwayat mutasi untuk barang ini.</p>`}
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    lucide.createIcons();

    document.getElementById('mr-close').onclick = closeModal;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });

    document.getElementById('form-mutasi').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const btn = document.getElementById('btn-save-mutasi');
      btn.disabled = true;
      btn.textContent = 'Memproses...';

      const tujuanId = fd.get('ruangan_tujuan_id');

      try {
        // 1. Catat ke tabel aset_mutasi
        const { error: errM } = await sb.from(cfg.TABLES.MUTASI).insert([{
          npsn,
          barang_id: barang.id,
          ruangan_asal_id: barang.ruangan_id || null,
          ruangan_tujuan_id: tujuanId,
          tanggal_mutasi: fd.get('tanggal_mutasi'),
          alasan: fd.get('alasan')?.trim() || null,
          dicatat_oleh: fd.get('dicatat_oleh')?.trim() || null
        }]);
        if (errM) throw errM;

        // 2. Update lokasi terbaru di tabel aset_barang
        const { error: errB } = await sb.from(cfg.TABLES.BARANG)
          .update({ ruangan_id: tujuanId, updated_at: new Date().toISOString() })
          .eq('id', barang.id)
          .eq('npsn', npsn);
        if (errB) throw errB;

        alert('Mutasi berhasil dicatat dan lokasi barang telah diperbarui.');
        closeModal();
        // Refresh tampilan inventaris jika sedang terbuka
        document.querySelector('[data-nav="inventaris"]')?.click();
      } catch (err) {
        alert('Gagal mencatat mutasi: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Simpan & Pindahkan Barang';
      }
    });
  }

  // =========================================================================
  // 2. MODAL CATAT & LIHAT RIWAYAT SERVIS / PERBAIKAN (aset_servis)
  // =========================================================================
  async function openServis(barang) {
    if (!barang) return;
    closeModal();

    const sb = DB.client;
    const npsn = DB.npsn;

    const { data: riwayatRes } = await sb.from(cfg.TABLES.SERVIS)
      .select('*')
      .eq('npsn', npsn)
      .eq('barang_id', barang.id)
      .order('tanggal_servis', { ascending: false });

    const riwayatList = riwayatRes || [];
    const totalBiaya = riwayatList.reduce((acc, s) => acc + (Number(s.biaya) || 0), 0);

    const overlay = document.createElement('div');
    overlay.id = 'modal-riwayat';
    overlay.className = 'fixed inset-0 bg-slate-900/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4';
    overlay.innerHTML = `
      <div class="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[92vh] flex flex-col">
        <div class="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 class="text-sm font-bold text-slate-800">Riwayat Servis & Pemeliharaan</h3>
            <p class="text-[11px] text-slate-500">${esc(barang.kode_barang)} — ${esc(barang.nama_barang)}</p>
          </div>
          <button id="mr-close" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>

        <div class="p-5 space-y-4 overflow-y-auto text-xs">
          <!-- Form Servis Baru -->
          <form id="form-servis" class="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
            <p class="font-bold text-teal-800 text-[11px] uppercase">Catat Perbaikan Baru</p>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Jenis Perbaikan / Servis *</label>
              <input name="jenis_perbaikan" required placeholder="Contoh: Ganti lampu proyektor / instal ulang"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block font-semibold text-slate-700 mb-1">Tanggal Servis *</label>
                <input name="tanggal_servis" type="date" required value="${new Date().toISOString().split('T')[0]}"
                  class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
              </div>
              <div>
                <label class="block font-semibold text-slate-700 mb-1">Biaya (Rp)</label>
                <input name="biaya" type="number" min="0" value="0"
                  class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
              </div>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block font-semibold text-slate-700 mb-1">Sumber Dana</label>
                <select name="sumber_dana" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  <option>BOSP Reguler</option>
                  <option>BOSP Kinerja</option>
                  <option>BOSDA</option>
                  <option>Komite</option>
                </select>
              </div>
              <div>
                <label class="block font-semibold text-slate-700 mb-1">Kondisi Akhir</label>
                <select name="status_akhir" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  <option value="Baik">Baik</option>
                  <option value="Rusak Ringan">Rusak Ringan</option>
                  <option value="Rusak Berat">Rusak Berat</option>
                </select>
              </div>
            </div>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Teknisi / Vendor</label>
              <input name="teknisi_vendor" placeholder="Contoh: Toko / Bengkel / Teknisi Sekolah"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
            </div>
            <button type="submit" id="btn-save-servis" class="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold">
              Simpan Riwayat Servis
            </button>
          </form>

          <!-- Daftar Riwayat Servis -->
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <p class="font-bold text-slate-700 text-[11px] uppercase">Riwayat (${riwayatList.length})</p>
              <span class="text-[11px] font-bold text-teal-800">Total: ${formatRupiah(totalBiaya)}</span>
            </div>
            ${riwayatList.length ? riwayatList.map(s => `
              <div class="p-3 rounded-xl border border-slate-100 bg-white shadow-sm space-y-1">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-slate-800">${esc(s.jenis_perbaikan)}</span>
                  <span class="text-slate-400 text-[10px]">${formatTgl(s.tanggal_servis)}</span>
                </div>
                <p class="text-[11px] text-slate-600">
                  Biaya: <strong>${formatRupiah(s.biaya)}</strong> (${esc(s.sumber_dana || '-')}) • Akhir: <strong>${esc(s.status_akhir)}</strong>
                </p>
                ${s.teknisi_vendor ? `<p class="text-[10px] text-slate-400">Teknisi: ${esc(s.teknisi_vendor)}</p>` : ''}
              </div>
            `).join('') : `<p class="text-center text-slate-400 py-3">Belum ada riwayat servis untuk barang ini.</p>`}
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    lucide.createIcons();

    document.getElementById('mr-close').onclick = closeModal;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });

    document.getElementById('form-servis').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const btn = document.getElementById('btn-save-servis');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      const statusAkhir = fd.get('status_akhir');

      try {
        // 1. Insert ke aset_servis
        const { error: errS } = await sb.from(cfg.TABLES.SERVIS).insert([{
          npsn,
          barang_id: barang.id,
          tanggal_servis: fd.get('tanggal_servis'),
          jenis_perbaikan: fd.get('jenis_perbaikan').trim(),
          biaya: Number(fd.get('biaya')) || 0,
          sumber_dana: fd.get('sumber_dana'),
          teknisi_vendor: fd.get('teknisi_vendor')?.trim() || null,
          status_akhir: statusAkhir
        }]);
        if (errS) throw errS;

        // 2. Update kondisi terbaru pada aset_barang
        const { error: errB } = await sb.from(cfg.TABLES.BARANG)
          .update({ kondisi: statusAkhir, updated_at: new Date().toISOString() })
          .eq('id', barang.id)
          .eq('npsn', npsn);
        if (errB) throw errB;

        alert('Riwayat servis berhasil disimpan dan kondisi barang diperbarui.');
        closeModal();
        document.querySelector('[data-nav="inventaris"]')?.click();
      } catch (err) {
        alert('Gagal menyimpan servis: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Simpan Riwayat Servis';
      }
    });
  }

  window.EduAsetRiwayat = {
    openMutasi,
    openServis
  };
})();
