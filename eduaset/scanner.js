// scanner.js - Kamera Scanner QR Label Barang EduAset
(function () {
  const DB = window.EduAsetDB;
  const cfg = window.EDUASET_CONFIG;

  let html5QrCode = null;
  let isScanning = false;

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

  // Render antarmuka tab Scan QR
  function renderScannerUI() {
    const container = document.getElementById('view-scan');
    if (!container) return;

    container.innerHTML = `
      <div class="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-base font-bold text-slate-800">Scan QR Label Barang</h2>
            <p class="text-[11px] text-slate-500">Arahkan kamera ke stiker QR pada barang</p>
          </div>
          <button id="btn-toggle-cam" class="px-3 py-1.5 rounded-xl text-xs font-semibold bg-teal-700 text-white">
            Mulai Kamera
          </button>
        </div>

        <!-- Area Video Kamera -->
        <div class="relative w-full rounded-2xl overflow-hidden bg-slate-900 min-h-[260px] flex items-center justify-center">
          <div id="qr-reader" class="w-full"></div>
          <div id="qr-placeholder" class="text-center text-slate-400 p-6 space-y-2">
            <i data-lucide="camera" class="w-10 h-10 mx-auto opacity-60"></i>
            <p class="text-xs">Kamera belum aktif. Klik <b>Mulai Kamera</b> atau tekan tombol Scan.</p>
          </div>
        </div>

        <!-- Input Manual Cadangan (jika stiker rusak/buram) -->
        <form id="form-manual-qr" class="flex gap-2 pt-1">
          <input id="input-manual-kode" type="text" placeholder="Atau ketik kode barang (mis: ELK-2026-001)"
            class="flex-1 text-xs px-3 py-2 rounded-xl border border-slate-200 uppercase focus:outline-none focus:border-teal-600" />
          <button type="submit" class="px-3.5 py-2 rounded-xl bg-slate-800 text-white text-xs font-semibold">
            Cari
          </button>
        </form>
      </div>

      <!-- Hasil Detail Barang Muncul di Sini -->
      <div id="scan-result"></div>
    `;

    lucide.createIcons();

    document.getElementById('btn-toggle-cam').addEventListener('click', () => {
      if (isScanning) stopCamera();
      else startCamera();
    });

    document.getElementById('form-manual-qr').addEventListener('submit', (e) => {
      e.preventDefault();
      const kode = document.getElementById('input-manual-kode').value.trim().toUpperCase();
      if (kode) lookupBarang(kode);
    });
  }

  // Nyalakan kamera belakang HP
  async function startCamera() {
    if (!window.Html5Qrcode) {
      alert('Library scanner QR belum termuat. Pastikan terhubung ke internet saat pertama kali membuka aplikasi.');
      return;
    }

    const placeholder = document.getElementById('qr-placeholder');
    const btnToggle = document.getElementById('btn-toggle-cam');
    if (placeholder) placeholder.style.display = 'none';

    try {
      if (!html5QrCode) {
        html5QrCode = new Html5Qrcode('qr-reader');
      }

      await html5QrCode.start(
        { facingMode: 'environment' }, // Kamera belakang HP
        {
          fps: 10,
          qrbox: { width: 220, height: 220 }
        },
        (decodedText) => {
          // Saat QR berhasil dibaca
          const kode = decodedText.trim().toUpperCase();
          stopCamera();
          lookupBarang(kode);
        },
        () => {
          // Abaikan frame yang belum mendeteksi QR
        }
      );

      isScanning = true;
      if (btnToggle) {
        btnToggle.textContent = 'Matikan Kamera';
        btnToggle.className = 'px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-600 text-white';
      }
    } catch (err) {
      console.error('Gagal membuka kamera:', err);
      if (placeholder) placeholder.style.display = 'block';
      alert('Tidak dapat mengakses kamera HP. Pastikan izin kamera diizinkan dan dibuka lewat HTTPS.');
    }
  }

  // Matikan kamera (dipanggil saat selesai scan atau pindah tab)
  async function stopCamera() {
    const btnToggle = document.getElementById('btn-toggle-cam');
    const placeholder = document.getElementById('qr-placeholder');

    if (html5QrCode && isScanning) {
      try {
        await html5QrCode.stop();
        html5QrCode.clear();
      } catch (err) {
        console.warn('Error saat stop kamera:', err);
      }
    }
    isScanning = false;

    if (btnToggle) {
      btnToggle.textContent = 'Mulai Kamera';
      btnToggle.className = 'px-3 py-1.5 rounded-xl text-xs font-semibold bg-teal-700 text-white';
    }
    if (placeholder) placeholder.style.display = 'block';
  }

  // Cari barang di Supabase berdasarkan kode_barang & npsn aktif
  async function lookupBarang(kodeBarang) {
    const resultBox = document.getElementById('scan-result');
    if (!resultBox) return;

    resultBox.innerHTML = `
      <div class="bg-white rounded-2xl p-4 text-center text-xs text-slate-500 border border-slate-100">
        Mencari barang dengan kode <b>${esc(kodeBarang)}</b>...
      </div>
    `;

    try {
      const { data, error } = await DB.client
        .from(cfg.TABLES.BARANG)
        .select(`*, ruangan:${cfg.TABLES.RUANGAN}(id, kode_ruang, nama_ruang, pj_ruangan_nama)`)
        .eq('npsn', DB.npsn)
        .eq('kode_barang', kodeBarang)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        resultBox.innerHTML = `
          <div class="bg-rose-50 rounded-2xl p-4 text-center border border-rose-200 space-y-2">
            <p class="text-xs font-bold text-rose-700">Barang Tidak Ditemukan</p>
            <p class="text-[11px] text-rose-600">Kode <b>${esc(kodeBarang)}</b> tidak terdaftar pada NPSN ${esc(DB.npsn)}.</p>
            <button id="btn-rescan" class="mt-1 px-4 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold">
              Scan Ulang
            </button>
          </div>
        `;
        document.getElementById('btn-rescan')?.addEventListener('click', () => {
          resultBox.innerHTML = '';
          startCamera();
        });
        return;
      }

      const badgeKondisi =
        data.kondisi === 'Baik' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
        data.kondisi === 'Rusak Ringan' ? 'bg-amber-50 text-amber-700 border-amber-200' :
        'bg-rose-50 text-rose-700 border-rose-200';

      resultBox.innerHTML = `
        <div class="bg-white rounded-2xl p-4 shadow-sm border border-teal-200 space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="text-[10px] font-bold font-mono bg-slate-100 text-slate-800 px-2 py-0.5 rounded-md">${esc(data.kode_barang)}</span>
              <h3 class="text-base font-bold text-slate-900 mt-1">${esc(data.nama_barang)}</h3>
              <p class="text-xs text-slate-500">${esc(data.kategori)} ${data.merk_tipe ? '• ' + esc(data.merk_tipe) : ''}</p>
            </div>
            <span class="text-[10px] font-bold px-2.5 py-1 rounded-full border ${badgeKondisi}">
              ${esc(data.kondisi)}
            </span>
          </div>

          <div class="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-3">
            <div>
              <span class="text-[10px] text-slate-400 block">Lokasi Ruangan</span>
              <strong>${esc(data.ruangan?.nama_ruang || 'Belum ditempatkan')}</strong>
            </div>
            <div>
              <span class="text-[10px] text-slate-400 block">Sumber Dana</span>
              <strong>${esc(data.sumber_dana || '-')} (${data.tahun_pengadaan || '-'})</strong>
            </div>
            <div>
              <span class="text-[10px] text-slate-400 block">Jumlah</span>
              <strong>${data.jumlah} ${esc(data.satuan || 'Unit')}</strong>
            </div>
            <div>
              <span class="text-[10px] text-slate-400 block">Nilai Perolehan</span>
              <strong>${formatRupiah(data.harga_perolehan)}</strong>
            </div>
          </div>

          <div class="flex gap-2">
            <button id="btn-lapor-rusak" class="flex-1 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 text-xs font-semibold">
              Ubah Kondisi
            </button>
            <button id="btn-rescan" class="flex-1 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold">
              Scan Lagi
            </button>
          </div>
        </div>
      `;

      // Aksi Ubah Kondisi Cepat (Baik / Rusak Ringan / Rusak Berat)
      document.getElementById('btn-lapor-rusak')?.addEventListener('click', async () => {
        const pilihan = prompt(
          `Ubah kondisi untuk ${data.nama_barang}\nKetik salah satu: Baik / Rusak Ringan / Rusak Berat`,
          data.kondisi
        );
        if (!pilihan) return;
        const val = pilihan.trim();
        if (!['Baik', 'Rusak Ringan', 'Rusak Berat'].includes(val)) {
          alert('Pilihan harus tepat: Baik, Rusak Ringan, atau Rusak Berat.');
          return;
        }
        const { error: errUpd } = await DB.client
          .from(cfg.TABLES.BARANG)
          .update({ kondisi: val, updated_at: new Date().toISOString() })
          .eq('id', data.id);

        if (errUpd) alert('Gagal update kondisi: ' + errUpd.message);
        else lookupBarang(data.kode_barang);
      });

      document.getElementById('btn-rescan')?.addEventListener('click', () => {
        resultBox.innerHTML = '';
        startCamera();
      });
    } catch (err) {
      resultBox.innerHTML = `
        <div class="bg-rose-50 rounded-2xl p-4 text-xs text-rose-700 border border-rose-200">
          Gagal membaca data barang: ${esc(err.message)}
        </div>
      `;
    }
  }

  window.EduAsetScanner = {
    open() {
      renderScannerUI();
      startCamera();
    },
    stop: stopCamera
  };
})();
