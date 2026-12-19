// pengaturan.js - Modal Pengaturan Sekolah, Pejabat & Logo (aset_pengaturan)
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

  // Helper upload file logo ke Supabase Storage (bucket: aset-media)
  async function uploadLogo(file, prefix) {
    if (!file) return null;
    const sb = DB.client;
    const npsn = DB.npsn;
    const ext = file.name.split('.').pop().toLowerCase() || 'png';
    const filePath = `${npsn}/logo_${prefix}_${Date.now()}.${ext}`;

    const { error: uploadErr } = await sb.storage
      .from(cfg.STORAGE_BUCKET)
      .upload(filePath, file, { upsert: true });

    if (uploadErr) throw uploadErr;

    const { data } = sb.storage
      .from(cfg.STORAGE_BUCKET)
      .getPublicUrl(filePath);

    return data.publicUrl;
  }

  // Buka Modal Pengaturan
  async function openModal() {
    document.getElementById('modal-pengaturan')?.remove();

    let data = {};
    try {
      data = (await DB.getPengaturan()) || {};
    } catch (err) {
      console.error('Gagal mengambil pengaturan:', err);
    }

    const overlay = document.createElement('div');
    overlay.id = 'modal-pengaturan';
    overlay.className = 'fixed inset-0 bg-slate-900/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4';
    overlay.innerHTML = `
      <div class="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[92vh] flex flex-col">
        <div class="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 class="text-sm font-bold text-slate-800">Pengaturan Sekolah & Kop</h3>
            <p class="text-[10px] text-slate-500">NPSN Aktif: ${esc(DB.npsn)}</p>
          </div>
          <button id="set-close" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>

        <form id="set-form" class="p-5 space-y-3 overflow-y-auto text-xs">
          <!-- Identitas Sekolah -->
          <div class="bg-slate-50 p-3 rounded-xl space-y-2.5">
            <p class="font-bold text-teal-800 text-[11px] uppercase tracking-wide">Identitas Sekolah</p>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Nama Sekolah *</label>
              <input name="nama_sekolah" required value="${esc(data.nama_sekolah || '')}" placeholder="SMK NEGERI 1 WAKATOBI"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white uppercase" />
            </div>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Alamat Sekolah (untuk Kop)</label>
              <textarea name="alamat_sekolah" rows="2" placeholder="Jl. ... Kec. Wangi-Wangi Selatan, Kab. Wakatobi"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">${esc(data.alamat_sekolah || '')}</textarea>
            </div>
            <div>
              <label class="block font-semibold text-slate-700 mb-1">Kode Surat Otomatis</label>
              <input name="kode_surat" value="${esc(data.kode_surat || 'SMKN1')}" placeholder="SMKN1"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white uppercase" />
            </div>
          </div>

          <!-- Pejabat Penandatangan -->
          <div class="bg-slate-50 p-3 rounded-xl space-y-2.5">
            <p class="font-bold text-teal-800 text-[11px] uppercase tracking-wide">Pejabat Penandatangan</p>
            <div class="grid grid-cols-1 gap-2">
              <input name="kepala_sekolah_nama" value="${esc(data.kepala_sekolah_nama || '')}" placeholder="Nama Kepala Sekolah"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
              <input name="kepala_sekolah_nip" value="${esc(data.kepala_sekolah_nip || '')}" placeholder="NIP Kepala Sekolah"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
            </div>
            <hr class="border-slate-200" />
            <div class="grid grid-cols-1 gap-2">
              <input name="wakasek_sarpras_nama" value="${esc(data.wakasek_sarpras_nama || '')}" placeholder="Nama Wakasek Sarpras"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
              <input name="wakasek_sarpras_nip" value="${esc(data.wakasek_sarpras_nip || '')}" placeholder="NIP Wakasek Sarpras"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
            </div>
            <hr class="border-slate-200" />
            <div class="grid grid-cols-1 gap-2">
              <input name="pengurus_barang_nama" value="${esc(data.pengurus_barang_nama || '')}" placeholder="Nama Pengurus Barang"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
              <input name="pengurus_barang_nip" value="${esc(data.pengurus_barang_nip || '')}" placeholder="NIP Pengurus Barang"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
            </div>
          </div>

          <!-- Upload Logo Kop Surat -->
          <div class="bg-slate-50 p-3 rounded-xl space-y-2.5">
            <p class="font-bold text-teal-800 text-[11px] uppercase tracking-wide">Logo Kop Surat (PNG/JPG)</p>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block font-semibold text-slate-700 mb-1">Logo Daerah (Kiri)</label>
                ${data.logo_daerah_url ? `<img src="${esc(data.logo_daerah_url)}" class="h-12 w-12 object-contain mb-1.5 bg-white p-1 rounded-lg border" />` : ''}
                <input type="file" name="file_logo_daerah" accept="image/*" class="w-full text-[10px]" />
              </div>
              <div>
                <label class="block font-semibold text-slate-700 mb-1">Logo Sekolah (Kanan)</label>
                ${data.logo_sekolah_url ? `<img src="${esc(data.logo_sekolah_url)}" class="h-12 w-12 object-contain mb-1.5 bg-white p-1 rounded-lg border" />` : ''}
                <input type="file" name="file_logo_sekolah" accept="image/*" class="w-full text-[10px]" />
              </div>
            </div>
          </div>

          <div class="pt-2 flex gap-2">
            <button type="button" id="set-cancel" class="flex-1 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-600">Batal</button>
            <button type="submit" id="set-save" class="flex-1 py-2.5 rounded-xl bg-teal-700 text-white font-semibold hover:bg-teal-800">Simpan Pengaturan</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(overlay);
    lucide.createIcons();

    const close = () => overlay.remove();
    document.getElementById('set-close').onclick = close;
    document.getElementById('set-cancel').onclick = close;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

    document.getElementById('set-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const btn = document.getElementById('set-save');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';

      try {
        let logoDaerahUrl = data.logo_daerah_url || null;
        let logoSekolahUrl = data.logo_sekolah_url || null;

        const fileDaerah = fd.get('file_logo_daerah');
        const fileSekolah = fd.get('file_logo_sekolah');

        if (fileDaerah && fileDaerah.size > 0) {
          logoDaerahUrl = await uploadLogo(fileDaerah, 'daerah');
        }
        if (fileSekolah && fileSekolah.size > 0) {
          logoSekolahUrl = await uploadLogo(fileSekolah, 'sekolah');
        }

        const payload = {
          npsn: DB.npsn,
          nama_sekolah: fd.get('nama_sekolah').trim().toUpperCase(),
          alamat_sekolah: fd.get('alamat_sekolah')?.trim() || null,
          kode_surat: fd.get('kode_surat')?.trim().toUpperCase() || 'SMKN1',
          kepala_sekolah_nama: fd.get('kepala_sekolah_nama')?.trim() || null,
          kepala_sekolah_nip: fd.get('kepala_sekolah_nip')?.trim() || null,
          wakasek_sarpras_nama: fd.get('wakasek_sarpras_nama')?.trim() || null,
          wakasek_sarpras_nip: fd.get('wakasek_sarpras_nip')?.trim() || null,
          pengurus_barang_nama: fd.get('pengurus_barang_nama')?.trim() || null,
          pengurus_barang_nip: fd.get('pengurus_barang_nip')?.trim() || null,
          logo_daerah_url: logoDaerahUrl,
          logo_sekolah_url: logoSekolahUrl,
          updated_at: new Date().toISOString()
        };

        const { error } = await DB.client
          .from(cfg.TABLES.PENGATURAN)
          .upsert(payload, { onConflict: 'npsn' });

        if (error) throw error;

        alert('Pengaturan sekolah dan logo berhasil disimpan.');
        close();
      } catch (err) {
        console.error(err);
        alert('Gagal menyimpan pengaturan: ' + err.message);
        btn.disabled = false;
        btn.textContent = 'Simpan Pengaturan';
      }
    });
  }

  // Sambungkan otomatis ke tombol roda gigi di header (#btn-settings)
  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btn-settings')?.addEventListener('click', openModal);
  });

  window.EduAsetPengaturan = { open: openModal };
})();
