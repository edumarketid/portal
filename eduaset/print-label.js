// print-label.js - Cetak Stiker Label Barang QR Code (BOSP)
window.EduAsetPrintLabel = {
  /**
   * Cetak array barang ke area #print-area
   * @param {Array} barangList - Daftar barang dari EduAsetDB.getBarang()
   * @param {string} namaSekolah - Contoh: "SMKN 1 WAKATOBI"
   */
  cetak(barangList, namaSekolah = 'SMKN 1 WAKATOBI') {
    const printArea = document.getElementById('print-area');
    if (!printArea) return;

    if (!barangList || !barangList.length) {
      alert('Tidak ada data barang untuk dicetak.');
      return;
    }

    // Jika 1 baris barang punya jumlah > 1 (misal 5 unit kursi),
    // cetak 1 label per baris kode (atau ubah loop jika ingin 1 label per unit).
    printArea.innerHTML = `
      <div class="label-grid">
        ${barangList.map((b, idx) => {
          const sumber = (b.sumber_dana || 'BOSP').toUpperCase();
          const tahun = b.tahun_pengadaan || new Date().getFullYear();
          const ruang = b.ruangan?.nama_ruang || 'Umum';
          const merk = b.merk_tipe ? ` • ${b.merk_tipe}` : '';

          return `
            <div class="label-card">
              <div class="label-header">
                <div class="label-school">${namaSekolah}</div>
                <div class="label-sumber">${sumber} ${tahun}</div>
              </div>

              <div class="label-body">
                <div class="label-qr" id="qr-label-${idx}"></div>
                <div class="label-info">
                  <div class="label-code">${b.kode_barang}</div>
                  <div class="label-name">${b.nama_barang}</div>
                  <div class="label-meta">Ruang: ${ruang}${merk}</div>
                </div>
              </div>

              <div class="label-footer">
                <span>Milik Negara / Sekolah</span>
                <span>EduAset</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    // Generate QR Code untuk setiap stiker
    barangList.forEach((b, idx) => {
      const qrBox = document.getElementById(`qr-label-${idx}`);
      if (qrBox && window.QRCode) {
        new QRCode(qrBox, {
          text: b.kode_barang,
          width: 120,
          height: 120,
          colorDark: '#000000',
          colorLight: '#ffffff',
          correctLevel: QRCode.CorrectLevel.M
        });
      }
    });

    // Tunggu sejenak agar canvas QR Code selesai dirender, lalu buka dialog print
    setTimeout(() => {
      window.print();
    }, 350);
  }
};
