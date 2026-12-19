// print-dokumen.js - Cetak KIR & Surat Keterangan Bebas Aset (F4)
window.EduAsetPrintDokumen = {
  // Helper tanggal Indonesia
  tglIndo(dateStr) {
    const d = dateStr ? new Date(dateStr) : new Date();
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  },

  // Helper Kop Surat Resmi
  renderKop(pengaturan = {}) {
    const namaSekolah = pengaturan.nama_sekolah || 'SMK NEGERI 1 WAKATOBI';
    const alamat = pengaturan.alamat_sekolah || 'Kabupaten Wakatobi, Provinsi Sulawesi Tenggara';
    const logoDaerah = pengaturan.logo_daerah_url
      ? `<img src="${pengaturan.logo_daerah_url}" class="doc-kop-logo" alt="Logo Daerah" />`
      : `<div class="doc-kop-logo"></div>`;
    const logoSekolah = pengaturan.logo_sekolah_url
      ? `<img src="${pengaturan.logo_sekolah_url}" class="doc-kop-logo" alt="Logo Sekolah" />`
      : `<div class="doc-kop-logo"></div>`;

    return `
      <div class="doc-kop">
        ${logoDaerah}
        <div class="doc-kop-text">
          <div class="instansi">Pemerintah Provinsi Sulawesi Tenggara</div>
          <div class="instansi">Dinas Pendidikan dan Kebudayaan</div>
          <div class="sekolah">${namaSekolah}</div>
          <div class="alamat">${alamat}</div>
        </div>
        ${logoSekolah}
      </div>
    `;
  },

  /**
   * 1. CETAK KARTU INVENTARIS RUANGAN (KIR) - F4
   * @param {Object} ruangan - Data 1 ruangan dari EduAsetDB.getRuangan()
   * @param {Array} barangList - Daftar barang di ruangan tersebut
   * @param {Object} pengaturan - Data dari EduAsetDB.getPengaturan()
   */
  cetakKIR(ruangan, barangList = [], pengaturan = {}) {
    const printArea = document.getElementById('print-area');
    if (!printArea || !ruangan) return;

    const totalUnit = barangList.reduce((acc, b) => acc + (Number(b.jumlah) || 0), 0);
    const totalBaik = barangList
      .filter(b => b.kondisi === 'Baik')
      .reduce((acc, b) => acc + (Number(b.jumlah) || 0), 0);
    const totalRR = barangList
      .filter(b => b.kondisi === 'Rusak Ringan')
      .reduce((acc, b) => acc + (Number(b.jumlah) || 0), 0);
    const totalRB = barangList
      .filter(b => b.kondisi === 'Rusak Berat')
      .reduce((acc, b) => acc + (Number(b.jumlah) || 0), 0);

    const rows = barangList.length
      ? barangList.map((b, i) => `
          <tr>
            <td style="text-align:center;">${i + 1}</td>
            <td>${b.kode_barang}</td>
            <td>${b.nama_barang}</td>
            <td>${b.merk_tipe || '-'}</td>
            <td style="text-align:center;">${b.tahun_pengadaan || '-'}</td>
            <td style="text-align:center;">${b.sumber_dana || '-'}</td>
            <td style="text-align:center;">${b.jumlah} ${b.satuan || 'Unit'}</td>
            <td style="text-align:center;">${b.kondisi === 'Baik' ? '✓' : ''}</td>
            <td style="text-align:center;">${b.kondisi === 'Rusak Ringan' ? '✓' : ''}</td>
            <td style="text-align:center;">${b.kondisi === 'Rusak Berat' ? '✓' : ''}</td>
          </tr>
        `).join('')
      : `<tr><td colspan="10" style="text-align:center; padding:16px;">Belum ada barang inventaris tercatat di ruangan ini.</td></tr>`;

    printArea.innerHTML = `
      <div class="doc-f4">
        ${this.renderKop(pengaturan)}

        <div class="doc-title">
          <h2>Kartu Inventaris Ruangan (KIR)</h2>
        </div>

        <table class="doc-meta-table">
          <tr>
            <td style="width:140px;">Nama Gedung</td>
            <td style="width:10px;">:</td>
            <td>${ruangan.gedung?.nama_gedung || '-'}</td>
            <td style="width:140px;">Kode Ruangan</td>
            <td style="width:10px;">:</td>
            <td><strong>${ruangan.kode_ruang}</strong></td>
          </tr>
          <tr>
            <td>Nama Ruangan</td>
            <td>:</td>
            <td><strong>${ruangan.nama_ruang}</strong></td>
            <td>Lantai</td>
            <td>:</td>
            <td>${ruangan.lantai || 1}</td>
          </tr>
          <tr>
            <td>PJ Ruangan</td>
            <td>:</td>
            <td>${ruangan.pj_ruangan_nama || '-'}</td>
            <td>Tanggal Cetak</td>
            <td>:</td>
            <td>${this.tglIndo()}</td>
          </tr>
        </table>

        <table class="doc-table">
          <thead>
            <tr>
              <th rowspan="2" style="width:28px;">No</th>
              <th rowspan="2" style="width:95px;">Kode Barang</th>
              <th rowspan="2">Nama Barang / Aset</th>
              <th rowspan="2" style="width:95px;">Merk / Tipe</th>
              <th rowspan="2" style="width:45px;">Tahun</th>
              <th rowspan="2" style="width:85px;">Sumber Dana</th>
              <th rowspan="2" style="width:65px;">Jumlah</th>
              <th colspan="3">Kondisi</th>
            </tr>
            <tr>
              <th style="width:30px;">B</th>
              <th style="width:30px;">RR</th>
              <th style="width:30px;">RB</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
            <tr style="font-weight:bold; background:#f8fafc;">
              <td colspan="6" style="text-align:right;">TOTAL KESELURUHAN</td>
              <td style="text-align:center;">${totalUnit} Unit</td>
              <td style="text-align:center;">${totalBaik}</td>
              <td style="text-align:center;">${totalRR}</td>
              <td style="text-align:center;">${totalRB}</td>
            </tr>
          </tbody>
        </table>

        <p style="font-size:8.5pt; margin-top:6px;">
          <em>Keterangan: <strong>B</strong> = Baik, <strong>RR</strong> = Rusak Ringan, <strong>RB</strong> = Rusak Berat.</em>
        </p>

        <div class="doc-ttd-grid">
          <div class="doc-ttd-box">
            Mengetahui,<br/>
            Kepala Sekolah
            <div class="doc-ttd-space"></div>
            <div class="doc-ttd-nama">${pengaturan.kepala_sekolah_nama || '........................................'}</div>
            <div>NIP. ${pengaturan.kepala_sekolah_nip || '............................'}</div>
          </div>
          <div class="doc-ttd-box">
            Wakatobi, ${this.tglIndo()}<br/>
            Penanggung Jawab Ruangan
            <div class="doc-ttd-space"></div>
            <div class="doc-ttd-nama">${ruangan.pj_ruangan_nama || '........................................'}</div>
            <div>NIP. ${ruangan.pj_ruangan_nip || '............................'}</div>
          </div>
        </div>
      </div>
    `;

    setTimeout(() => window.print(), 250);
  },

  /**
   * 2. CETAK SURAT KETERANGAN BEBAS ASET (PENSIUN / MUTASI) - F4
   * @param {Object} pegawai - { nama, nip, jabatan, keperluan, nomorSurat }
   * @param {Array} tanggunganList - Hasil dari EduAsetDB.checkBebasAset(nip)
   * @param {Object} pengaturan - Data dari EduAsetDB.getPengaturan()
   */
  cetakBebasAset(pegawai, tanggunganList = [], pengaturan = {}) {
    const printArea = document.getElementById('print-area');
    if (!printArea || !pegawai) return;

    const bebasTanggungan = tanggunganList.length === 0;

    if (!bebasTanggungan) {
      const daftar = tanggunganList.map(t => `- BA: ${t.nomor_ba} (${t.status})`).join('\n');
      alert(
        `TIDAK DAPAT MENCETAK!\n\nPegawai atas nama ${pegawai.nama} masih memiliki ${tanggunganList.length} tanggungan peminjaman barang yang belum dikembalikan:\n${daftar}`
      );
      return;
    }

    const nomor = pegawai.nomorSurat || `001/SK-BEBAS-ASET/${pengaturan.kode_surat || 'SMKN1'}/${new Date().getFullYear()}`;

    printArea.innerHTML = `
      <div class="doc-f4">
        ${this.renderKop(pengaturan)}

        <div class="doc-title">
          <h2>Surat Keterangan Bebas Aset / Inventaris Sekolah</h2>
          <div class="nomor">Nomor: ${nomor}</div>
        </div>

        <p style="text-align:justify;">
          Yang bertanda tangan di bawah ini, Wakil Kepala Sekolah Bidang Sarana dan Prasarana ${pengaturan.nama_sekolah || 'SMK Negeri 1 Wakatobi'}, menerangkan dengan sebenarnya bahwa:
        </p>

        <table class="doc-meta-table" style="margin: 14px 0 14px 20px;">
          <tr>
            <td style="width:170px;">Nama Lengkap</td>
            <td style="width:12px;">:</td>
            <td><strong>${pegawai.nama}</strong></td>
          </tr>
          <tr>
            <td>NIP / ID Pegawai</td>
            <td>:</td>
            <td>${pegawai.nip || '-'}</td>
          </tr>
          <tr>
            <td>Jabatan / Unit Kerja</td>
            <td>:</td>
            <td>${pegawai.jabatan || 'Guru / Tenaga Kependidikan'}</td>
          </tr>
          <tr>
            <td>Keperluan</td>
            <td>:</td>
            <td>${pegawai.keperluan || 'Persyaratan Pensiun / Pindah Tugas (Mutasi)'}</td>
          </tr>
        </table>

        <p style="text-align:justify;">
          Berdasarkan hasil pemeriksaan data inventaris dan catatan peminjaman sarana prasarana pada aplikasi <strong>EduAset</strong> per tanggal <strong>${this.tglIndo()}</strong>, yang bersangkutan dinyatakan:
        </p>

        <div style="text-align:center; margin:16px 0;">
          <div class="doc-status-badge">TIDAK MEMILIKI TANGGUNGAN ASET / BEBAS PINJAMAN BARANG</div>
        </div>

        <p style="text-align:justify;">
          Seluruh barang inventaris sekolah yang pernah dipinjam atau menjadi tanggung jawab yang bersangkutan telah dikembalikan dalam keadaan lengkap dan baik.
        </p>

        <p style="text-align:justify;">
          Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.
        </p>

        <div class="doc-ttd-grid" style="margin-top:40px;">
          <div class="doc-ttd-box">
            Mengetahui,<br/>
            Kepala Sekolah
            <div class="doc-ttd-space"></div>
            <div class="doc-ttd-nama">${pengaturan.kepala_sekolah_nama || '........................................'}</div>
            <div>NIP. ${pengaturan.kepala_sekolah_nip || '............................'}</div>
          </div>
          <div class="doc-ttd-box">
            Wakatobi, ${this.tglIndo()}<br/>
            Wakasek Sarpras / Pengurus Barang
            <div class="doc-ttd-space"></div>
            <div class="doc-ttd-nama">${pengaturan.wakasek_sarpras_nama || pengaturan.pengurus_barang_nama || '........................................'}</div>
            <div>NIP. ${pengaturan.wakasek_sarpras_nip || pengaturan.pengurus_barang_nip || '............................'}</div>
          </div>
        </div>
      </div>
    `;

    setTimeout(() => window.print(), 250);
  }
};
/**
   * 3. CETAK BERITA ACARA PEMINJAMAN BARANG INVENTARIS (F4)
   * @param {Object} pinjam - Data header + detail barang
   * @param {Object} pengaturan - Data dari EduAsetDB.getPengaturan()
   */
  cetakBeritaAcara(pinjam, pengaturan = {}) {
    const printArea = document.getElementById('print-area');
    if (!printArea || !pinjam) return;

    const details = pinjam.detail || [];
    const rows = details.length
      ? details.map((d, i) => `
          <tr>
            <td style="text-align:center;">${i + 1}</td>
            <td>${d.barang?.kode_barang || '-'}</td>
            <td>${d.barang?.nama_barang || '-'}</td>
            <td>${d.barang?.merk_tipe || '-'}</td>
            <td style="text-align:center;">${d.jumlah} ${d.barang?.satuan || 'Unit'}</td>
            <td style="text-align:center;">${d.kondisi_pinjam || 'Baik'}</td>
          </tr>
        `).join('')
      : `<tr><td colspan="6" style="text-align:center;">-</td></tr>`;

    printArea.innerHTML = `
      <div class="doc-f4">
        ${this.renderKop(pengaturan)}

        <div class="doc-title">
          <h2>Berita Acara Peminjaman Barang / Inventaris Sekolah</h2>
          <div class="nomor">Nomor: ${pinjam.nomor_ba}</div>
        </div>

        <p style="text-align:justify;">
          Pada hari ini, tanggal <strong>${this.tglIndo(pinjam.tanggal_pinjam)}</strong>, telah dilakukan serah terima peminjaman barang inventaris milik <strong>${pengaturan.nama_sekolah || 'SMK Negeri 1 Wakatobi'}</strong> antara:
        </p>

        <table class="doc-meta-table" style="margin: 10px 0 10px 16px;">
          <tr>
            <td style="width:160px;"><strong>PIHAK PERTAMA</strong></td>
            <td style="width:10px;">:</td>
            <td><strong>${pengaturan.wakasek_sarpras_nama || pengaturan.pengurus_barang_nama || 'Wakasek Sarpras / Pengurus Barang'}</strong></td>
          </tr>
          <tr>
            <td>NIP / Jabatan</td>
            <td>:</td>
            <td>${pengaturan.wakasek_sarpras_nip || '-'} / Wakasek Sarpras</td>
          </tr>
          <tr>
            <td style="padding-top:8px;"><strong>PIHAK KEDUA</strong></td>
            <td style="padding-top:8px;">:</td>
            <td style="padding-top:8px;"><strong>${pinjam.peminjam_nama}</strong> (${pinjam.peminjam_tipe})</td>
          </tr>
          <tr>
            <td>NIP / NISN / Jabatan</td>
            <td>:</td>
            <td>${pinjam.peminjam_nip_nis || '-'} / ${pinjam.peminjam_jabatan_kelas || '-'}</td>
          </tr>
          <tr>
            <td>Keperluan</td>
            <td>:</td>
            <td>${pinjam.keperluan || '-'}</td>
          </tr>
          <tr>
            <td>Estimasi Pengembalian</td>
            <td>:</td>
            <td>${pinjam.estimasi_kembali ? this.tglIndo(pinjam.estimasi_kembali) : 'Sesuai kebutuhan'}</td>
          </tr>
        </table>

        <p style="text-align:justify;">Dengan daftar barang yang dipinjam sebagai berikut:</p>

        <table class="doc-table">
          <thead>
            <tr>
              <th style="width:30px;">No</th>
              <th style="width:105px;">Kode Barang</th>
              <th>Nama Barang</th>
              <th style="width:100px;">Merk / Tipe</th>
              <th style="width:70px;">Jumlah</th>
              <th style="width:85px;">Kondisi</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>

        <p style="text-align:justify; margin-top:12px;">
          Pihak Kedua bertanggung jawab penuh menjaga keutuhan dan kondisi barang selama masa peminjaman, serta wajib mengembalikan barang sesuai kondisi semula apabila masa peminjaman telah selesai.
        </p>

        <div class="doc-ttd-grid" style="margin-top:34px;">
          <div class="doc-ttd-box">
            PIHAK KEDUA<br/>
            Yang Meminjam / Menerima
            <div class="doc-ttd-space"></div>
            <div class="doc-ttd-nama">${pinjam.peminjam_nama}</div>
            <div>${pinjam.peminjam_nip_nis ? 'NIP/NISN. ' + pinjam.peminjam_nip_nis : ''}</div>
          </div>
          <div class="doc-ttd-box">
            PIHAK PERTAMA<br/>
            Yang Menyerahkan
            <div class="doc-ttd-space"></div>
            <div class="doc-ttd-nama">${pengaturan.wakasek_sarpras_nama || '........................................'}</div>
            <div>NIP. ${pengaturan.wakasek_sarpras_nip || '............................'}</div>
          </div>
        </div>
      </div>
    `;

    setTimeout(() => window.print(), 250);
  }
