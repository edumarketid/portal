(function (global) {
  "use strict";

  function normalizeHeaderText(val) {
    return String(val || "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .replace(/[^a-z0-9\s]/g, "")
      .trim();
  }

  function cleanCellString(val) {
    if (val === null || val === undefined) return "";
    return String(val).replace(/\s+/g, " ").trim();
  }

  function cleanDigits(val) {
    const s = cleanCellString(val);
    return s.replace(/\D/g, "");
  }

  function normalizePhoneNumber(val) {
    let digits = cleanCellString(val).replace(/\.0$/, "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.startsWith("0")) {
      digits = "62" + digits.slice(1);
    } else if (digits.startsWith("8")) {
      digits = "62" + digits;
    }
    return digits.length >= 10 ? digits : "";
  }

  function isBinaryExcelFile(fileName) {
    const lower = String(fileName || "").toLowerCase();
    return lower.endsWith(".xlsx") || lower.endsWith(".xls") || lower.endsWith(".ods");
  }

  function mapRowsToStudents(rows, options) {
    const opts = options || {};
    const npsn = cleanCellString(opts.npsn || "");
    const students = [];

    if (!Array.isArray(rows) || rows.length === 0) {
      return { students, npsn };
    }

    let headerRowIndex = -1;
    let colMap = {
      nama: -1,
      nipd: -1,
      nisn: -1,
      jk: -1,
      kelas: -1,
      hp: -1,
      waOrtu: -1,
      tempatLahir: -1,
      tanggalLahir: -1
    };

    const scanLimit = Math.min(rows.length, 40);
    for (let r = 0; r < scanLimit; r++) {
      const row = Array.isArray(rows[r]) ? rows[r] : [];
      const normRow = row.map(normalizeHeaderText);

      const namaIdx = normRow.findIndex(
        (h) => h === "nama" || h.includes("nama peserta didik") || h.includes("nama lengkap") || h === "nama siswa"
      );
      const nisnIdx = normRow.findIndex((h) => h === "nisn" || h.includes("nisn"));
      const nipdIdx = normRow.findIndex((h) => h === "nipd" || h.includes("nipd") || h === "nis");
      const jkIdx = normRow.findIndex((h) => h === "jk" || h.includes("jenis kelamin") || h === "lp");
      const kelasIdx = normRow.findIndex(
        (h) =>
          h.includes("rombel saat ini") ||
          h.includes("rombel") ||
          h === "kelas" ||
          h.includes("tingkat")
      );
      const waOrtuIdx = normRow.findIndex(
        (h) =>
          h.includes("no wa ortu") ||
          h.includes("wa ortu") ||
          h.includes("no wa wali") ||
          h.includes("wa wali") ||
          h.includes("hp ortu") ||
          h.includes("hp wali")
      );
      const hpIdx = normRow.findIndex(
        (h) =>
          h === "hp" ||
          h.includes("no hp") ||
          h.includes("nomor hp") ||
          h.includes("telepon") ||
          h.includes("telp") ||
          h.includes("handphone")
      );
      const tmptIdx = normRow.findIndex((h) => h.includes("tempat lahir"));
      const tglIdx = normRow.findIndex((h) => h.includes("tanggal lahir"));

      if (namaIdx !== -1 && (nisnIdx !== -1 || nipdIdx !== -1 || kelasIdx !== -1)) {
        headerRowIndex = r;
        colMap = {
          nama: namaIdx,
          nipd: nipdIdx,
          nisn: nisnIdx,
          jk: jkIdx,
          kelas: kelasIdx,
          hp: hpIdx,
          waOrtu: waOrtuIdx,
          tempatLahir: tmptIdx,
          tanggalLahir: tglIdx
        };
        break;
      }
    }

    if (headerRowIndex === -1) {
      return { students, npsn };
    }

    for (let r = headerRowIndex + 1; r < rows.length; r++) {
      const row = Array.isArray(rows[r]) ? rows[r] : [];
      const nama = cleanCellString(colMap.nama >= 0 ? row[colMap.nama] : "");
      if (!nama) continue;

      const lowerNama = nama.toLowerCase();
      if (
        lowerNama === "nama" ||
        lowerNama.startsWith("jumlah") ||
        lowerNama.startsWith("total") ||
        lowerNama.startsWith("rekap") ||
        lowerNama.startsWith("keterangan") ||
        lowerNama.startsWith("catatan")
      ) {
        continue;
      }

      const nipd = cleanCellString(colMap.nipd >= 0 ? row[colMap.nipd] : "");
      const nisnRaw = cleanCellString(colMap.nisn >= 0 ? row[colMap.nisn] : "");
      const nisn = cleanDigits(nisnRaw) || nisnRaw || "-";
      const jkRaw = cleanCellString(colMap.jk >= 0 ? row[colMap.jk] : "").toUpperCase();
      const jk =
        jkRaw === "L" || jkRaw === "LAKI-LAKI"
          ? "L"
          : jkRaw === "P" || jkRaw === "PEREMPUAN"
          ? "P"
          : jkRaw;
      const kelas = cleanCellString(colMap.kelas >= 0 ? row[colMap.kelas] : "") || "Umum";
      const rawHp = cleanCellString(colMap.hp >= 0 ? row[colMap.hp] : "");
      const rawWaOrtu = cleanCellString(colMap.waOrtu >= 0 ? row[colMap.waOrtu] : "");
      const cleanHp = normalizePhoneNumber(rawHp) || rawHp;
      const cleanWaOrtu = normalizePhoneNumber(rawWaOrtu || rawHp) || rawWaOrtu || cleanHp;
      const tmpt = cleanCellString(colMap.tempatLahir >= 0 ? row[colMap.tempatLahir] : "");
      const tgl = cleanCellString(colMap.tanggalLahir >= 0 ? row[colMap.tanggalLahir] : "");

      let ttl = "-";
      if (tmpt && tgl) ttl = `${tmpt}, ${tgl}`;
      else if (tmpt || tgl) ttl = tmpt || tgl;

      const idSiswa = nipd || nisn || `DPD-${r}`;

      students.push({
        npsn,
        id_siswa: idSiswa,
        nipd,
        nisn,
        nama,
        nama_lengkap: nama,
        nama_siswa: nama,
        jk,
        kelas,
        rombel: kelas,
        no_hp: cleanHp,
        no_wa_ortu: cleanWaOrtu,
        ttl,
        status: "Aktif",
        status_aktif: true,
        active: true
      });
    }

    return { students, npsn };
  }

  async function parseDapodikFile(file, options) {
    if (!file) throw new Error("File belum dipilih.");
    const fileName = String(file.name || "").toLowerCase();

    if (fileName.endsWith(".csv") || fileName.endsWith(".txt")) {
      const text = await file.text();
      if (global.XLSX && typeof global.XLSX.read === "function") {
        const wb = global.XLSX.read(text, { type: "string" });
        const firstSheet = wb.SheetNames[0];
        const rows = global.XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { header: 1, defval: "" });
        return mapRowsToStudents(rows, options);
      }
      const lines = text.split(/\r\n|\n/).map((line) => line.split(/[;,]/));
      return mapRowsToStudents(lines, options);
    }

    if (!global.XLSX || typeof global.XLSX.read !== "function") {
      throw new Error("Library XLSX (SheetJS) belum termuat. Periksa koneksi atau tag <script> XLSX di index.html.");
    }

    const buffer = await file.arrayBuffer();
    const wb = global.XLSX.read(buffer, { type: "array" });

    for (let i = 0; i < wb.SheetNames.length; i++) {
      const sheetName = wb.SheetNames[i];
      const ws = wb.Sheets[sheetName];
      const rows = global.XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
      const parsed = mapRowsToStudents(rows, options);
      if (parsed.students.length > 0) {
        return { ...parsed, sheetName };
      }
    }

    return { students: [], npsn: (options && options.npsn) || "" };
  }

  global.DapodikImporter = {
    parseDapodikFile: parseDapodikFile,
    mapRowsToStudents: mapRowsToStudents,
    isBinaryExcelFile: isBinaryExcelFile
  };
})(window);
