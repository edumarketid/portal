function normalizeWaPhoneNumber(rawPhone) {
  let digits = String(rawPhone ?? "").replace(/\.0$/, "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) {
    digits = "62" + digits.slice(1);
  } else if (digits.startsWith("8")) {
    digits = "62" + digits;
  }
  return digits.length >= 10 ? digits : "";
}

function findStudentForWaDeepLink(record = {}) {
  const rec = record || {};
  const idSiswa = String(rec.id_siswa || "").trim().toLowerCase();
  const nisn = String(rec.nisn || "").trim().toLowerCase();
  const nipd = String(rec.nipd || rec.nis || "").trim().toLowerCase();
  const kodeQr = String(rec.kode_qr || rec.qr_code_key || "").trim().toLowerCase();
  const nama = String(rec.nama || rec.nama_siswa || rec.nama_lengkap || "").trim().toLowerCase();
  const npsn = String(
    rec.npsn ||
    (typeof getCurrentNpsn === "function" ? getCurrentNpsn() : "") ||
    localStorage.getItem("SCHOOL_NPSN") ||
    ""
  ).trim();

  if (typeof cachedStudents !== "undefined" && Array.isArray(cachedStudents)) {
    const matched = cachedStudents.find((s) => {
      if (!s) return false;
      const sameNpsn = !npsn || !s.npsn || String(s.npsn).trim() === npsn;
      if (!sameNpsn) return false;

      const sId = String(s.id_siswa || "").trim().toLowerCase();
      const sNisn = String(s.nisn || "").trim().toLowerCase();
      const sNipd = String(s.nipd || s.nis || "").trim().toLowerCase();
      const sQr = String(s.kode_qr || s.qr_code_key || "").trim().toLowerCase();
      const sNama = String(s.nama || s.nama_lengkap || "").trim().toLowerCase();

      if (idSiswa && sId && sId === idSiswa) return true;
      if (kodeQr && sQr && sQr === kodeQr) return true;
      if (nisn && nisn !== "-" && sNisn && sNisn === nisn) return true;
      if (nipd && nipd !== "-" && sNipd && sNipd === nipd) return true;
      if (nama && sNama && sNama === nama) return true;
      return false;
    });
    if (matched) return matched;
  }

  return rec;
}

function extractParentWaPhone(studentObj = {}) {
  const s = studentObj || {};
  const rawDapodik = s.dapodik_data && typeof s.dapodik_data === "object" ? s.dapodik_data : {};

  const candidates = [
    s.no_wa_ortu,
    s.no_wa_wali,
    s.wa_ortu,
    s.wa_wali,
    s.no_hp_ortu,
    s.no_hp_wali,
    s.hp_ortu,
    s.no_hp,
    s.hp,
    s.telepon_ortu,
    s.telepon,
    rawDapodik["HP"],
    rawDapodik["hp"],
    rawDapodik["No HP"],
    rawDapodik["No. HP"],
    rawDapodik["Telepon"],
    rawDapodik["telepon"]
  ];

  for (let i = 0; i < candidates.length; i++) {
    const normalized = normalizeWaPhoneNumber(candidates[i]);
    if (normalized) return normalized;
  }
  return "";
}

function formatWaDateReadable(rawDate) {
  const clean = String(rawDate || "").trim();
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return clean || "-";
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function buildWaAttendanceMessage(record = {}, studentObj = {}) {
  const rec = record || {};
  const std = studentObj || {};
  const npsn = String(
    rec.npsn ||
    std.npsn ||
    (typeof getCurrentNpsn === "function" ? getCurrentNpsn() : "") ||
    localStorage.getItem("SCHOOL_NPSN") ||
    ""
  ).trim();

  const schoolName = String(
    localStorage.getItem("SCHOOL_NAME") ||
    localStorage.getItem("EDUMARKET_SCHOOL_NAME") ||
    (npsn ? `NPSN ${npsn}` : "Sekolah")
  ).trim();

  const nama = String(rec.nama || rec.nama_siswa || std.nama || std.nama_lengkap || "-").trim();
  const kelas = String(rec.kelas || std.kelas || "-").trim();
  const tanggal = formatWaDateReadable(rec.tanggal);
  const sesi = String(rec.sesi || "").trim();
  const jam = String(rec.jam || rec.jam_pagi || rec.jam_siang || "").trim();
  const status = String(rec.status_presensi || rec.status_akhir || rec.status_kehadiran || "Hadir").trim();
  const catatan = String(rec.catatan || rec.tindak_lanjut || "").trim();

  const lines = [
    `*INFORMASI KEHADIRAN SISWA*`,
    `*${schoolName}*`,
    ``,
    `Nama : *${nama}*`,
    `Kelas : ${kelas}`,
    `Tanggal : ${tanggal}`,
    ...(sesi ? [`Sesi : ${sesi}`] : []),
    ...(jam ? [`Jam : ${jam}`] : []),
    `Status : *${status}*`,
    ...(catatan ? [`Keterangan : ${catatan}`] : []),
    ``,
    `_Pesan dari petugas piket / sistem absensi sekolah._`
  ];

  return lines.join("\n");
}

function getWaSentStorageKey(record = {}, studentObj = {}) {
  const rec = record || {};
  const std = studentObj || {};
  const npsn = String(
    rec.npsn ||
    std.npsn ||
    (typeof getCurrentNpsn === "function" ? getCurrentNpsn() : "") ||
    localStorage.getItem("SCHOOL_NPSN") ||
    "DEF"
  ).trim();
  const tanggal = String(rec.tanggal || "").trim();
  const idSiswa = String(rec.id_siswa || std.id_siswa || rec.nisn || rec.nama || "UNKNOWN").trim();
  const sesi = String(rec.sesi || "ALL").trim();
  return `WA_SENT_${npsn}_${tanggal}_${idSiswa}_${sesi}`;
}

function isWaSentForRecord(record = {}, studentObj = {}) {
  return Boolean(localStorage.getItem(getWaSentStorageKey(record, studentObj)));
}

function markWaSentForRecord(record = {}, studentObj = {}) {
  localStorage.setItem(getWaSentStorageKey(record, studentObj), new Date().toISOString());
}

function buildWaDeepLinkUrl(record = {}, customStudentObj = null) {
  const std = customStudentObj || findStudentForWaDeepLink(record);
  const phone = extractParentWaPhone(std) || extractParentWaPhone(record);
  if (!phone) return "";
  const message = buildWaAttendanceMessage(record, std);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

function kirimWaWaliDeepLink(recordOrIndex, sourceList = null, buttonEl = null) {
  let record = recordOrIndex;
  if (typeof recordOrIndex === "number" && Array.isArray(sourceList)) {
    record = sourceList[recordOrIndex];
  }
  if (!record) return false;

  const std = findStudentForWaDeepLink(record);
  const phone = extractParentWaPhone(std) || extractParentWaPhone(record);
  if (!phone) {
    alert("Nomor WA orang tua/wali belum terisi pada data siswa ini.");
    return false;
  }

  const url = buildWaDeepLinkUrl(record, std);
  markWaSentForRecord(record, std);

  if (buttonEl && buttonEl.classList) {
    buttonEl.className = "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 transition cursor-pointer";
    buttonEl.innerHTML = `<i class="fa-brands fa-whatsapp"></i> WA Terkirim`;
  }

  window.open(url, "_blank", "noopener,noreferrer");
  return true;
}

function renderWaDeepLinkButtonHtml(record = {}, labelText = "WA Wali") {
  const std = findStudentForWaDeepLink(record);
  const phone = extractParentWaPhone(std) || extractParentWaPhone(record);
  const alreadySent = isWaSentForRecord(record, std);

  if (!phone) {
    return `<span class="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-gray-100 text-gray-400 cursor-not-allowed" title="Nomor WA wali belum ada"><i class="fa-brands fa-whatsapp"></i> No. Kosong</span>`;
  }

  const payloadObj = {
    npsn: record.npsn || std.npsn || "",
    id_siswa: record.id_siswa || std.id_siswa || "",
    nisn: record.nisn || std.nisn || "",
    nama: record.nama || record.nama_siswa || std.nama || std.nama_lengkap || "",
    kelas: record.kelas || std.kelas || "",
    tanggal: record.tanggal || "",
    sesi: record.sesi || "",
    jam: record.jam || record.jam_pagi || record.jam_siang || "",
    status_presensi: record.status_presensi || record.status_akhir || record.status_kehadiran || "",
    catatan: record.catatan || record.tindak_lanjut || "",
    no_wa_ortu: phone
  };

  const safeAttr = encodeURIComponent(JSON.stringify(payloadObj))
    .replace(/'/g, "%27");

  const badgeStyle = alreadySent
    ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
    : "bg-emerald-600 text-white hover:bg-emerald-700";

  return `<button type="button" data-wa-payload="${safeAttr}" onclick="triggerWaDeepLinkFromElement(this)" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold ${badgeStyle} transition cursor-pointer"><i class="fa-brands fa-whatsapp"></i> ${alreadySent ? "WA Terkirim" : labelText}</button>`;
}

function triggerWaDeepLinkFromElement(btnEl) {
  try {
    const encoded = btnEl ? btnEl.getAttribute("data-wa-payload") : "";
    if (!encoded) return;
    const parsed = JSON.parse(decodeURIComponent(encoded));
    kirimWaWaliDeepLink(parsed, null, btnEl);
  } catch (e) {
    alert("Gagal menyiapkan tautan WhatsApp.");
  }
}

function triggerWaDeepLinkFromEncoded(encodedJson) {
  try {
    const parsed = JSON.parse(decodeURIComponent(encodedJson));
    kirimWaWaliDeepLink(parsed);
  } catch (e) {
    alert("Gagal menyiapkan tautan WhatsApp.");
  }
}
