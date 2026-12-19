// app.js - Logika Utama PWA EduAset (Dashboard + CRUD Tambah/Edit/Hapus Inventaris)
(function () {
  const DB = window.EduAsetDB;
  const cfg = window.EDUASET_CONFIG;

  const state = {
    activeView: 'dashboard',
    activeInvTab: 'barang', // 'barang' | 'ruangan' | 'gedung'
    gedung: [],
    ruangan: [],
    barang: [],
    searchQuery: '',
    filterRuanganId: ''
  };

  function formatRupiah(num) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(Number(num) || 0);
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Navigasi antar halaman utama
  function switchView(target) {
    if (target !== 'scan') {
      window.EduAsetScanner?.stop();
    }

    state.activeView = target;
    document.querySelectorAll('main > section').forEach(sec => sec.classList.add('hidden'));
    const activeSec = document.getElementById('view-' + target);
    if (activeSec) activeSec.classList.remove('hidden');

    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.nav === target);
    });

    if (target === 'dashboard') {
      loadDashboard();
    } else if (target === 'inventaris') {
      loadInventaris();
    } else if (target === 'peminjaman') {
      window.EduAsetPeminjaman?.load();
    } else if (target === 'scan') {
      window.EduAsetScanner?.open();
    } else if (target === 'cetak') {
      window.EduAsetCetak?.open();
    }
  }

  function showToast(msg, type = 'success') {
    let toast = document.getElementById('eduaset-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'eduaset-toast';
      document.body.appendChild(toast);
    }
    toast.className = `fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg max-w-[90vw] text-center ${
      type === 'error' ? 'bg-rose-600 text-white' : 'bg-teal-800 text-white'
    }`;
    toast.textContent = msg;
    toast.style.display = 'block';
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { toast.style.display = 'none'; }, 3000);
  }

// Helper upload foto barang ke Supabase Storage bucket aset-media
  async function uploadFotoBarang(file, kodeBarang) {
    if (!file || file.size === 0) return null;
    const sb = DB.client;
    const npsn = DB.npsn;
    const ext = file.name.split('.').pop().toLowerCase() || 'jpg';
    const cleanKode = String(kodeBarang || 'aset').replace(/[^a-zA-Z0-9_-]/g, '');
    const filePath = `${npsn}/barang/${cleanKode}_${Date.now()}.${ext}`;

    const { error: uploadErr } = await sb.storage
      .from(cfg.STORAGE_BUCKET)
      .upload(filePath, file, { upsert: true });

    if (uploadErr) throw uploadErr;

    const { data } = sb.storage
      .from(cfg.STORAGE_BUCKET)
      .getPublicUrl(filePath);

    return data.publicUrl;
  }
  
  // 1. LOAD DASHBOARD
  async function loadDashboard() {
    try {
      const stats = await DB.getDashboardStats();
      document.getElementById('stat-total-unit').textContent = stats.totalUnit.toLocaleString('id-ID');
      document.getElementById('stat-total-ruangan').textContent = stats.totalRuangan.toLocaleString('id-ID');
      document.getElementById('stat-dipinjam').textContent = stats.sedangDipinjam.toLocaleString('id-ID');
      document.getElementById('stat-rusak').textContent = stats.totalRusak.toLocaleString('id-ID');
      document.getElementById('stat-nilai').textContent = formatRupiah(stats.totalNilai);
    } catch (err) {
      console.error('Gagal memuat dashboard:', err);
      showToast('Gagal memuat ringkasan data dari Supabase.', 'error');
    }
  }

  // 2. LOAD & RENDER INVENTARIS
  async function loadInventaris() {
    const container = document.getElementById('view-inventaris');
    if (!container) return;

    try {
      const [gedung, ruangan, barang] = await Promise.all([
        DB.getGedung(),
        DB.getRuangan(),
        DB.getBarang({
          ruanganId: state.filterRuanganId || null,
          search: state.searchQuery
        })
      ]);
      state.gedung = gedung;
      state.ruangan = ruangan;
      state.barang = barang;
      renderInventarisUI();
    } catch (err) {
      console.error('Gagal memuat inventaris:', err);
      showToast('Gagal mengambil data inventaris: ' + err.message, 'error');
    }
  }

  function renderInventarisUI() {
    const container = document.getElementById('view-inventaris');
    const tab = state.activeInvTab;

    container.innerHTML = `
      <div class="bg-white rounded-2xl p-3 shadow-sm border border-slate-100 space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-base font-bold text-slate-800">Inventaris & Ruangan</h2>
          <button id="btn-inv-add" class="bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-1.5">
            <i data-lucide="plus" class="w-4 h-4"></i>
            Tambah ${tab === 'barang' ? 'Barang' : tab === 'ruangan' ? 'Ruangan' : 'Gedung'}
          </button>
        </div>

        <div class="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
          <button data-inv-tab="barang" class="py-2 rounded-lg transition ${tab === 'barang' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}">
            Barang (${state.barang.length})
          </button>
          <button data-inv-tab="ruangan" class="py-2 rounded-lg transition ${tab === 'ruangan' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}">
            Ruangan (${state.ruangan.length})
          </button>
          <button data-inv-tab="gedung" class="py-2 rounded-lg transition ${tab === 'gedung' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}">
            Gedung (${state.gedung.length})
          </button>
        </div>

        ${tab === 'barang' ? `
          <div class="flex gap-2">
            <input id="inv-search" type="text" value="${esc(state.searchQuery)}" placeholder="Cari nama / kode barang..."
              class="flex-1 text-xs px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-600" />
            <select id="inv-filter-ruang" class="text-xs px-2.5 py-2 rounded-xl border border-slate-200 bg-white max-w-[135px]">
              <option value="">Semua Ruang</option>
              ${state.ruangan.map(r => `<option value="${r.id}" ${state.filterRuanganId === r.id ? 'selected' : ''}>${esc(r.nama_ruang)}</option>`).join('')}
            </select>
          </div>
        ` : ''}
      </div>

      <div id="inv-list" class="space-y-2.5 pb-4">
        ${tab === 'barang' ? renderBarangList() : tab === 'ruangan' ? renderRuanganList() : renderGedungList()}
      </div>
    `;

    lucide.createIcons();

    // Event tab switcher
    container.querySelectorAll('[data-inv-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeInvTab = btn.dataset.invTab;
        renderInventarisUI();
      });
    });

    // Event tombol tambah baru
    document.getElementById('btn-inv-add')?.addEventListener('click', () => {
      if (tab === 'barang') openModalBarang(null);
      else if (tab === 'ruangan') openModalRuangan(null);
      else openModalGedung(null);
    });

    // Event Edit & Hapus
    container.querySelectorAll('[data-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.type;
        const id = btn.dataset.edit;
        if (type === 'barang') openModalBarang(state.barang.find(x => x.id === id));
        else if (type === 'ruangan') openModalRuangan(state.ruangan.find(x => x.id === id));
        else if (type === 'gedung') openModalGedung(state.gedung.find(x => x.id === id));
      });
    });

    container.querySelectorAll('[data-delete]').forEach(btn => {
      btn.addEventListener('click', () => handleDelete(btn.dataset.type, btn.dataset.delete, btn.dataset.label));
    });
container.querySelectorAll('[data-mutasi]').forEach(btn => {
  btn.addEventListener('click', () => {
    const brg = state.barang.find(x => x.id === btn.dataset.mutasi);
    window.EduAsetRiwayat?.openMutasi(brg);
  });
});

container.querySelectorAll('[data-servis]').forEach(btn => {
  btn.addEventListener('click', () => {
    const brg = state.barang.find(x => x.id === btn.dataset.servis);
    window.EduAsetRiwayat?.openServis(brg);
  });
});
    // Event filter & cari barang
    const searchEl = document.getElementById('inv-search');
    if (searchEl) {
      let debounce;
      searchEl.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        clearTimeout(debounce);
        debounce = setTimeout(() => loadInventaris(), 350);
      });
    }
    const filterRuangEl = document.getElementById('inv-filter-ruang');
    if (filterRuangEl) {
      filterRuangEl.addEventListener('change', (e) => {
        state.filterRuanganId = e.target.value;
        loadInventaris();
      });
    }
  }

  function renderBarangList() {
    if (!state.barang.length) {
      return `<div class="bg-white rounded-2xl p-6 text-center text-xs text-slate-400 border border-slate-100">Belum ada data barang. Klik tombol <b>+ Tambah Barang</b> untuk mulai mencatat.</div>`;
    }
    return state.barang.map(b => {
      const badgeKondisi =
        b.kondisi === 'Baik' ? 'bg-emerald-50 text-emerald-700' :
        b.kondisi === 'Rusak Ringan' ? 'bg-amber-50 text-amber-700' :
        'bg-rose-50 text-rose-700';

      const thumbHtml = b.foto_url
        ? `<img src="${esc(b.foto_url)}" alt="${esc(b.nama_barang)}" class="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0" />`
        : `<div class="w-14 h-14 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center shrink-0"><i data-lucide="image" class="w-5 h-5"></i></div>`;

      return `
        <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-100 space-y-2">
          <div class="flex items-start gap-3">
            ${thumbHtml}
            <div class="flex-1 min-w-0">
              <div class="flex items-start justify-between gap-2">
                <div class="space-y-1 min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">${esc(b.kode_barang)}</span>
                    <span class="text-[10px] font-semibold px-2 py-0.5 rounded-md ${badgeKondisi}">${esc(b.kondisi)}</span>
                  </div>
                  <h3 class="text-sm font-bold text-slate-800 truncate">${esc(b.nama_barang)}</h3>
                  <p class="text-[11px] text-slate-500">
                    ${esc(b.ruangan?.nama_ruang || 'Belum ditempatkan')} • ${esc(b.sumber_dana || '-')} ${b.tahun_pengadaan ? '(' + b.tahun_pengadaan + ')' : ''}
                  </p>
                </div>
                <div class="text-right shrink-0">
                  <p class="text-sm font-bold text-teal-800">${b.jumlah} <span class="text-[11px] font-normal text-slate-500">${esc(b.satuan || 'Unit')}</span></p>
                  <p class="text-[10px] text-slate-400 mt-0.5">${formatRupiah(b.harga_perolehan)}</p>
                </div>
              </div>
            </div>
          </div>
          <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button data-edit="${b.id}" data-type="barang" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold flex items-center gap-1">
              <i data-lucide="pencil" class="w-3 h-3"></i> Edit
            </button>
            <button data-delete="${b.id}" data-type="barang" data-label="${esc(b.nama_barang)}" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold flex items-center gap-1">
              <i data-lucide="trash-2" class="w-3 h-3"></i> Hapus
            </button>
            <button data-mutasi="${b.id}" class="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-[11px] font-semibold flex items-center gap-1">
  <i data-lucide="arrow-right-left" class="w-3 h-3"></i> Pindah
</button>
<button data-servis="${b.id}" class="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-semibold flex items-center gap-1">
  <i data-lucide="wrench" class="w-3 h-3"></i> Servis
</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderRuanganList() {
    if (!state.ruangan.length) {
      return `<div class="bg-white rounded-2xl p-6 text-center text-xs text-slate-400 border border-slate-100">Belum ada data ruangan. Tambahkan gedung terlebih dahulu (opsional), lalu tambah ruangan.</div>`;
    }
    return state.ruangan.map(r => `
      <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-100 space-y-2">
        <div class="flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div class="flex items-center gap-2">
              <span class="text-[10px] font-bold bg-sky-50 text-sky-700 px-2 py-0.5 rounded-md">${esc(r.kode_ruang)}</span>
              <span class="text-[10px] text-slate-400">Lantai ${r.lantai || 1}</span>
            </div>
            <h3 class="text-sm font-bold text-slate-800 truncate">${esc(r.nama_ruang)}</h3>
            <p class="text-[11px] text-slate-500">${esc(r.gedung?.nama_gedung || 'Tanpa Gedung')} • PJ: ${esc(r.pj_ruangan_nama || '-')}</p>
          </div>
        </div>
        <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button data-edit="${r.id}" data-type="ruangan" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold flex items-center gap-1">
            <i data-lucide="pencil" class="w-3 h-3"></i> Edit
          </button>
          <button data-delete="${r.id}" data-type="ruangan" data-label="${esc(r.nama_ruang)}" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold flex items-center gap-1">
            <i data-lucide="trash-2" class="w-3 h-3"></i> Hapus
          </button>
        </div>
      </div>
    `).join('');
  }

  function renderGedungList() {
    if (!state.gedung.length) {
      return `<div class="bg-white rounded-2xl p-6 text-center text-xs text-slate-400 border border-slate-100">Belum ada data gedung. Klik tombol <b>+ Tambah Gedung</b>.</div>`;
    }
    return state.gedung.map(g => `
      <div class="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-100 space-y-2">
        <div>
          <span class="text-[10px] font-bold bg-teal-50 text-teal-700 px-2 py-0.5 rounded-md">${esc(g.kode_gedung)}</span>
          <h3 class="text-sm font-bold text-slate-800 mt-1">${esc(g.nama_gedung)}</h3>
          <p class="text-[11px] text-slate-500">${g.jumlah_lantai || 1} Lantai ${g.keterangan ? '• ' + esc(g.keterangan) : ''}</p>
        </div>
        <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button data-edit="${g.id}" data-type="gedung" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold flex items-center gap-1">
            <i data-lucide="pencil" class="w-3 h-3"></i> Edit
          </button>
          <button data-delete="${g.id}" data-type="gedung" data-label="${esc(g.nama_gedung)}" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold flex items-center gap-1">
            <i data-lucide="trash-2" class="w-3 h-3"></i> Hapus
          </button>
        </div>
      </div>
    `).join('');
  }

  // 3. FUNGSI HAPUS DATA
  async function handleDelete(type, id, label) {
    const namaTipe = type === 'barang' ? 'barang' : type === 'ruangan' ? 'ruangan' : 'gedung';
    if (!confirm(`Yakin ingin menghapus ${namaTipe} "${label}"? Data yang dihapus tidak dapat dikembalikan.`)) return;

    const tableMap = {
      barang: cfg.TABLES.BARANG,
      ruangan: cfg.TABLES.RUANGAN,
      gedung: cfg.TABLES.GEDUNG
    };

    try {
      const { error } = await DB.client
        .from(tableMap[type])
        .delete()
        .eq('id', id)
        .eq('npsn', DB.npsn);

      if (error) throw error;
      showToast(`Data ${namaTipe} berhasil dihapus`);
      loadInventaris();
      loadDashboard();
    } catch (err) {
      console.error('Gagal menghapus:', err);
      showToast(
        type === 'barang'
          ? 'Gagal menghapus barang (pastikan tidak sedang tercatat di riwayat peminjaman).'
          : 'Gagal menghapus: ' + err.message,
        'error'
      );
    }
  }

  // 4. MODAL HELPER
  function showModal(title, bodyHtml, onSubmit) {
    closeModal();
    const overlay = document.createElement('div');
    overlay.id = 'eduaset-modal';
    overlay.className = 'fixed inset-0 bg-slate-900/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4';
    overlay.innerHTML = `
      <div class="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[90vh] flex flex-col">
        <div class="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 class="text-sm font-bold text-slate-800">${esc(title)}</h3>
          <button id="modal-close-btn" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>
        <form id="modal-form" class="p-5 space-y-3 overflow-y-auto text-xs">
          ${bodyHtml}
          <div class="pt-2 flex gap-2">
            <button type="button" id="modal-cancel-btn" class="flex-1 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-600">Batal</button>
            <button type="submit" id="modal-save-btn" class="flex-1 py-2.5 rounded-xl bg-teal-700 text-white font-semibold hover:bg-teal-800">Simpan</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(overlay);
    lucide.createIcons();

    document.getElementById('modal-close-btn').onclick = closeModal;
    document.getElementById('modal-cancel-btn').onclick = closeModal;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });

    document.getElementById('modal-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('modal-save-btn');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';
      try {
        await onSubmit(new FormData(e.target));
        closeModal();
      } catch (err) {
        console.error(err);
        showToast('Gagal menyimpan: ' + err.message, 'error');
        btn.disabled = false;
        btn.textContent = 'Simpan';
      }
    });
  }

  function closeModal() {
    document.getElementById('eduaset-modal')?.remove();
  }

  // Modal Tambah / Edit Gedung
  function openModalGedung(existing = null) {
    const isEdit = Boolean(existing);
    const html = `
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Kode Gedung *</label>
        <input name="kode_gedung" required value="${esc(existing?.kode_gedung || '')}" placeholder="Contoh: GD-A" class="w-full px-3 py-2 rounded-xl border border-slate-200 uppercase" />
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Nama Gedung *</label>
        <input name="nama_gedung" required value="${esc(existing?.nama_gedung || '')}" placeholder="Contoh: Gedung Lab Multimedia" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Jumlah Lantai</label>
        <input name="jumlah_lantai" type="number" min="1" value="${existing?.jumlah_lantai || 1}" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Keterangan</label>
        <textarea name="keterangan" rows="2" class="w-full px-3 py-2 rounded-xl border border-slate-200" placeholder="Opsional">${esc(existing?.keterangan || '')}</textarea>
      </div>
    `;
    showModal(isEdit ? 'Edit Gedung' : 'Tambah Gedung Baru', html, async (fd) => {
      const payload = {
        kode_gedung: fd.get('kode_gedung').trim().toUpperCase(),
        nama_gedung: fd.get('nama_gedung').trim(),
        jumlah_lantai: Number(fd.get('jumlah_lantai')) || 1,
        keterangan: fd.get('keterangan')?.trim() || null
      };

      const { error } = isEdit
        ? await DB.client.from(cfg.TABLES.GEDUNG).update(payload).eq('id', existing.id).eq('npsn', DB.npsn)
        : await DB.client.from(cfg.TABLES.GEDUNG).insert([{ ...payload, npsn: DB.npsn }]);

      if (error) throw error;
      showToast(isEdit ? 'Gedung berhasil diperbarui' : 'Gedung berhasil ditambahkan');
      loadInventaris();
    });
  }

  // Modal Tambah / Edit Ruangan
  function openModalRuangan(existing = null) {
    const isEdit = Boolean(existing);
    const html = `
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Gedung</label>
        <select name="gedung_id" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
          <option value="">-- Tanpa Gedung --</option>
          ${state.gedung.map(g => `<option value="${g.id}" ${existing?.gedung_id === g.id ? 'selected' : ''}>${esc(g.nama_gedung)}</option>`).join('')}
        </select>
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Kode Ruang *</label>
          <input name="kode_ruang" required value="${esc(existing?.kode_ruang || '')}" placeholder="R-LAB1" class="w-full px-3 py-2 rounded-xl border border-slate-200 uppercase" />
        </div>
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Lantai</label>
          <input name="lantai" type="number" min="1" value="${existing?.lantai || 1}" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
        </div>
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Nama Ruangan *</label>
        <input name="nama_ruang" required value="${esc(existing?.nama_ruang || '')}" placeholder="Contoh: Lab TKJ 1" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Penanggung Jawab (PJ) Ruangan</label>
        <input name="pj_ruangan_nama" value="${esc(existing?.pj_ruangan_nama || '')}" placeholder="Nama guru / kepala lab" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">NIP PJ Ruangan</label>
        <input name="pj_ruangan_nip" value="${esc(existing?.pj_ruangan_nip || '')}" placeholder="Opsional" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
      </div>
    `;
    showModal(isEdit ? 'Edit Ruangan' : 'Tambah Ruangan Baru', html, async (fd) => {
      const payload = {
        gedung_id: fd.get('gedung_id') || null,
        kode_ruang: fd.get('kode_ruang').trim().toUpperCase(),
        nama_ruang: fd.get('nama_ruang').trim(),
        lantai: Number(fd.get('lantai')) || 1,
        pj_ruangan_nama: fd.get('pj_ruangan_nama')?.trim() || null,
        pj_ruangan_nip: fd.get('pj_ruangan_nip')?.trim() || null
      };

      const { error } = isEdit
        ? await DB.client.from(cfg.TABLES.RUANGAN).update(payload).eq('id', existing.id).eq('npsn', DB.npsn)
        : await DB.client.from(cfg.TABLES.RUANGAN).insert([{ ...payload, npsn: DB.npsn }]);

      if (error) throw error;
      showToast(isEdit ? 'Ruangan berhasil diperbarui' : 'Ruangan berhasil ditambahkan');
      loadInventaris();
      loadDashboard();
    });
  }

  // Modal Tambah / Edit Barang
  // Modal Tambah / Edit Barang (lengkap dengan Upload Foto)
  function openModalBarang(existing = null) {
    const isEdit = Boolean(existing);
    const kategoriOpts = ['Elektronik', 'Mebel', 'Alat Praktik', 'Kendaraan', 'Lainnya'];
    const sumberOpts = ['BOSP Reguler', 'BOSP Kinerja', 'BOSDA', 'Komite', 'Hibah'];
    const kondisiOpts = ['Baik', 'Rusak Ringan', 'Rusak Berat'];

    const html = `
      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Kode Barang *</label>
          <input name="kode_barang" required value="${esc(existing?.kode_barang || '')}" placeholder="ELK-2026-001" class="w-full px-3 py-2 rounded-xl border border-slate-200 uppercase" />
        </div>
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Kategori *</label>
          <select name="kategori" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
            ${kategoriOpts.map(k => `<option ${existing?.kategori === k ? 'selected' : ''}>${k}</option>`).join('')}
          </select>
        </div>
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Nama Barang *</label>
        <input name="nama_barang" required value="${esc(existing?.nama_barang || '')}" placeholder="Contoh: Proyektor Epson EB-E500" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Merk / Tipe</label>
          <input name="merk_tipe" value="${esc(existing?.merk_tipe || '')}" placeholder="Epson" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
        </div>
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Ruangan</label>
          <select name="ruangan_id" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
            <option value="">-- Pilih Ruang --</option>
            ${state.ruangan.map(r => `<option value="${r.id}" ${existing?.ruangan_id === r.id ? 'selected' : ''}>${esc(r.nama_ruang)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="grid grid-cols-3 gap-2">
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Jumlah *</label>
          <input name="jumlah" type="number" min="1" value="${existing?.jumlah || 1}" required class="w-full px-3 py-2 rounded-xl border border-slate-200" />
        </div>
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Satuan</label>
          <input name="satuan" value="${esc(existing?.satuan || 'Unit')}" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
        </div>
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Tahun</label>
          <input name="tahun_pengadaan" type="number" value="${existing?.tahun_pengadaan || 2026}" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Sumber Dana</label>
          <select name="sumber_dana" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
            ${sumberOpts.map(s => `<option ${existing?.sumber_dana === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Harga Satuan (Rp)</label>
          <input name="harga_perolehan" type="number" min="0" value="${existing?.harga_perolehan || 0}" class="w-full px-3 py-2 rounded-xl border border-slate-200" />
        </div>
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Kondisi</label>
        <select name="kondisi" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
          ${kondisiOpts.map(k => `<option ${existing?.kondisi === k ? 'selected' : ''}>${k}</option>`).join('')}
        </select>
      </div>
      <div class="bg-slate-50 p-3 rounded-xl space-y-2 border border-slate-200/70">
        <label class="block font-semibold text-slate-700">Foto Barang (Opsional)</label>
        <div class="flex items-center gap-3">
          <img id="preview-foto-barang"
            src="${esc(existing?.foto_url || '')}"
            class="w-16 h-16 rounded-xl object-cover border border-slate-200 bg-white ${existing?.foto_url ? '' : 'hidden'}"
            alt="Preview Foto" />
          <input id="input-foto-barang" type="file" name="file_foto_barang" accept="image/*" capture="environment"
            class="flex-1 text-[10px] file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-teal-700 file:text-white file:font-semibold" />
        </div>
      </div>
    `;

    showModal(isEdit ? 'Edit Barang Inventaris' : 'Tambah Barang Inventaris', html, async (fd) => {
      const kodeBarang = fd.get('kode_barang').trim().toUpperCase();
      let fotoUrl = existing?.foto_url || null;

      const fileFoto = fd.get('file_foto_barang');
      if (fileFoto && fileFoto.size > 0) {
        fotoUrl = await uploadFotoBarang(fileFoto, kodeBarang);
      }

      const payload = {
        kode_barang: kodeBarang,
        kategori: fd.get('kategori'),
        nama_barang: fd.get('nama_barang').trim(),
        merk_tipe: fd.get('merk_tipe')?.trim() || null,
        ruangan_id: fd.get('ruangan_id') || null,
        jumlah: Number(fd.get('jumlah')) || 1,
        satuan: fd.get('satuan')?.trim() || 'Unit',
        tahun_pengadaan: Number(fd.get('tahun_pengadaan')) || 2026,
        sumber_dana: fd.get('sumber_dana'),
        harga_perolehan: Number(fd.get('harga_perolehan')) || 0,
        kondisi: fd.get('kondisi'),
        foto_url: fotoUrl,
        updated_at: new Date().toISOString()
      };

      if (isEdit) {
        const { error } = await DB.client.from(cfg.TABLES.BARANG).update(payload).eq('id', existing.id).eq('npsn', DB.npsn);
        if (error) throw error;
        showToast('Barang berhasil diperbarui');
      } else {
        await DB.saveBarang(payload);
        showToast('Barang berhasil disimpan');
      }

      loadInventaris();
      loadDashboard();
    });

    // Live preview saat user memilih/memotret foto
    const inputFoto = document.getElementById('input-foto-barang');
    const previewImg = document.getElementById('preview-foto-barang');
    if (inputFoto && previewImg) {
      inputFoto.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (file) {
          previewImg.src = URL.createObjectURL(file);
          previewImg.classList.remove('hidden');
        }
      });
    }
  }

  // INISIALISASI
  document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();
    const badgeNpsn = document.getElementById('badge-npsn');
    if (badgeNpsn) badgeNpsn.textContent = 'NPSN: ' + DB.npsn;

    document.querySelectorAll('[data-nav]').forEach(el => {
      el.addEventListener('click', () => switchView(el.dataset.nav));
    });

    loadDashboard();
  });
})();
