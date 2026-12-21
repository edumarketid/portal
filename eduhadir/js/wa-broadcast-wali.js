const WA_WALI_SENT_STORE_KEY = "WA_WALI_BROADCAST_SENT_V1";

function getWaWaliSentStore() {
  try {
    return JSON.parse(localStorage.getItem(WA_WALI_SENT_STORE_KEY) || "{}");
  } catch (e) {
    return {};
  }
}

function markWaWaliSent(tanggal, sesi, idSiswa) {
  const store = getWaWaliSentStore();
  const key = `${tanggal}__${sesi}`;
  if (!Array.isArray(store[key])) store[key] = [];
  const cleanId = String(idSiswa || "").trim().toUpperCase();
  if (cleanId && !store[key].includes(cleanId)) {
    store[key].push(cleanId);
  }
  localStorage.setItem(WA_WALI_SENT_STORE_KEY, JSON.stringify(store));
}

function isWaWaliSent(tanggal, sesi, idSiswa) {
  const store = getWaWaliSentStore();
  const key = `${tanggal}__${sesi}`;
  const list = Array.isArray(store[key]) ? store[key] : [];
  return list.includes(String(idSiswa || "").trim().toUpperCase());
}

function formatDateLocalSafe(rawDate) {
  if (!rawDate) return "";
  if (typeof formatCleanDateLocal === "function") {
    try {
      const res = formatCleanDateLocal(rawDate);
      if (res) return String(res);
    } catch (e) {}
  }
  const str = String(rawDate).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : str;
}

function normalizeWaPhoneNumber(rawPhone) {
  if (!rawPhone) return "";
  let digits = String(rawPhone).replace(/[^0-9]/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) {
    digits = "62" + digits.slice(1);
  } else if (digits.startsWith("8")) {
    digits = "62" + digits;
  }
  return digits.length >= 9 ? digits : "";
}

function extractStudentWaliPhone(std = {}, rec = {}) {
  const raw =
    std.no_hp_wali ||
    std.wali_hp ||
    std.hp_ortu ||
    std.no_hp_ortu ||
    std.no_hp ||
    std.hp ||
    std.telepon ||
    rec.no_hp ||
    rec.hp ||
    "";
  return normalizeWaPhoneNumber(raw);
}

function buildWaliNotificationMessage(std, tanggal, sesi, statusLabel, jamLabel) {
  const schoolName = (
    localStorage.getItem("SCHOOL_NAME") ||
    document.getElementById("app-header-school-name")?.innerText ||
    "Sekolah"
  ).trim();

  const namaSiswa = std.nama || "-";
  const kelasSiswa = std.kelas || "-";
  const sesiText = sesi === "SIANG" ? "Sesi Siang" : "Sesi Pagi";

  if (sesi === "SIANG") {
    return (
      `Yth. Bapak/Ibu Orang Tua/Wali dari *${namaSiswa}* (Kelas *${kelasSiswa}*),\n\n` +
      `Informasi presensi *${sesiText}* tanggal *${tanggal}* di *${schoolName}*:\n` +
      `Status siswa saat ini tercatat: *${statusLabel}*${jamLabel && jamLabel !== "-" ? ` (Jam: ${jamLabel})` : ""}.\n\n` +
      `Mohon konfirmasinya apabila ananda berpamitan ke sekolah, karena belum tercatat hadir/terpantau pada rekap sesi siang.\n\n` +
      `_Petugas Piket ${schoolName}_`
    );
  }

  return (
    `Yth. Bapak/Ibu Orang Tua/Wali dari *${namaSiswa}* (Kelas *${kelasSiswa}*),\n\n` +
    `Informasi presensi *${sesiText}* tanggal *${tanggal}* di *${schoolName}*:\n` +
    `Hingga batas toleransi kehadiran pagi, *${namaSiswa}* tercatat *${statusLabel}* (belum ada di sekolah).\n\n` +
    `Mohon informasinya apabila ananda sedang sakit, izin, atau ada kendala perjalanan.\n\n` +
    `_Petugas Piket ${schoolName}_`
  );
}

function buildWaUrlForWali(phone, message) {
  if (typeof buildWaDeepLinkUrl === "function") {
    try {
      const built = buildWaDeepLinkUrl(phone, message);
      if (built) return built;
    } catch (e) {}
  }
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

async function getWaBroadcastCandidates(tanggal, sesi, kelasFilter = "ALL", onlyUnsent = false) {
  let queueRecords = [];
  let localHist = [];

  if (typeof getAllQueueFromDB === "function") {
    try { queueRecords = (await getAllQueueFromDB()) || []; } catch (e) {}
  }
  if (typeof getAllLocalHistoryFromDB === "function") {
    try { localHist = (await getAllLocalHistoryFromDB()) || []; } catch (e) {}
  }

  const todayList = typeof fetchedTodayAttendance !== "undefined" && Array.isArray(fetchedTodayAttendance) ? fetchedTodayAttendance : [];
  const histList = typeof fetchedAttendanceHistory !== "undefined" && Array.isArray(fetchedAttendanceHistory) ? fetchedAttendanceHistory : [];
  const studentsList = typeof cachedStudents !== "undefined" && Array.isArray(cachedStudents) ? cachedStudents : [];

  const dayRecords = [...todayList, ...histList, ...localHist, ...queueRecords].filter(
    (r) => formatDateLocalSafe(r && r.tanggal) === tanggal
  );

  const activeStudents = studentsList.filter(
    (s) => (s.active === undefined || s.active === true) && (kelasFilter === "ALL" || s.kelas === kelasFilter)
  );

  const candidates = [];

  activeStudents.forEach((std) => {
    const rec = dayRecords.find(
      (r) => String(r.id_siswa || "").trim().toUpperCase() === String(std.id_siswa || "").trim().toUpperCase()
    ) || {};

    let rawStatus = "";
    let jamVal = "-";

    if (sesi === "SIANG") {
      rawStatus = String(rec.status_siang || rec.status_akhir || rec.status_presensi || "").trim().toUpperCase();
      jamVal = rec.jam_siang || rec.jam || "-";
    } else {
      rawStatus = String(rec.status_pagi || rec.status_presensi || rec.status_akhir || "").trim().toUpperCase();
      jamVal = rec.jam_pagi || rec.jam || "-";
    }

    const effectiveStatus = rawStatus || (sesi === "SIANG" ? "BELUM TERCATAT SIANG" : "BELUM HADIR");
    const needsAlert = ["BELUM HADIR", "BELUM TERCATAT SIANG", "BELUM", "ALPA", "BOLOS"].includes(effectiveStatus);
    if (!needsAlert) return;

    const alreadySent = isWaWaliSent(tanggal, sesi, std.id_siswa);
    if (onlyUnsent && alreadySent) return;

    const phone = extractStudentWaliPhone(std, rec);
    const message = buildWaliNotificationMessage(std, tanggal, sesi, effectiveStatus, jamVal);
    const waUrl = phone ? buildWaUrlForWali(phone, message) : "";

    candidates.push({
      id_siswa: std.id_siswa,
      nama: std.nama,
      kelas: std.kelas,
      status: effectiveStatus,
      jam: jamVal,
      phone: phone,
      sent: alreadySent,
      waUrl: waUrl
    });
  });

  return candidates;
}

function ensureWaBroadcastModalExists() {
  if (document.getElementById("wa-wali-broadcast-modal")) return;

  const viewport = document.getElementById("app-viewport-container") || document.body;
  const modalHtml = `
    <div id="wa-wali-broadcast-modal" class="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex flex-col justify-end hidden">
      <div class="bg-white rounded-t-3xl p-4 space-y-3 shadow-2xl max-h-[88%] flex flex-col">
        <div class="flex items-center justify-between border-b border-gray-100 pb-2">
          <div>
            <h3 class="font-bold text-gray-900 text-sm"><i class="fa-brands fa-whatsapp text-emerald-600 mr-1"></i> Kirim Presensi Ke Wali</h3>
            <p class="text-[10px] text-gray-500">Notifikasi Tahap 1 (Pagi) & Tahap 2 (Siang)</p>
          </div>
          <button type="button" onclick="closeWaWaliBroadcastModal()" class="w-7 h-7 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center">
            <i class="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        <div class="grid grid-cols-3 gap-2">
          <div>
            <label class="block text-[9px] font-bold text-gray-600 mb-1">Tanggal</label>
            <input type="date" id="wa-broadcast-date" onchange="refreshWaWaliBroadcastList()" class="w-full px-2 py-1.5 bg-slate-50 border border-gray-200 rounded-xl text-[10px] font-bold text-blue-900">
          </div>
          <div>
            <label class="block text-[9px] font-bold text-gray-600 mb-1">Tahap Kirim</label>
            <select id="wa-broadcast-sesi" onchange="refreshWaWaliBroadcastList()" class="w-full px-2 py-1.5 bg-slate-50 border border-gray-200 rounded-xl text-[10px] font-bold text-blue-900">
              <option value="PAGI">1. Pagi (Toleransi)</option>
              <option value="SIANG">2. Siang (Selesai)</option>
            </select>
          </div>
          <div>
            <label class="block text-[9px] font-bold text-gray-600 mb-1">Kelas</label>
            <select id="wa-broadcast-class" onchange="refreshWaWaliBroadcastList()" class="w-full px-2 py-1.5 bg-slate-50 border border-gray-200 rounded-xl text-[10px] font-bold text-blue-900">
              <option value="ALL">Semua</option>
            </select>
          </div>
        </div>

        <div class="flex items-center justify-between bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
          <span id="wa-broadcast-summary" class="text-[11px] font-bold text-emerald-900">0 Target Terdeteksi</span>
          <button type="button" onclick="sendNextUnsentWaWali()" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold rounded-lg shadow-sm flex items-center gap-1">
            <i class="fa-solid fa-paper-plane"></i> Kirim Berikutnya
          </button>
        </div>

        <div id="wa-broadcast-list" class="space-y-2 overflow-y-auto no-scrollbar flex-1 pr-0.5"></div>
      </div>
    </div>
  `;

  viewport.insertAdjacentHTML("beforeend", modalHtml);
}

function openWaWaliBroadcastModal(defaultSesi = "PAGI") {
  ensureWaBroadcastModalExists();

  const d = new Date();
  const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const monDate = document.getElementById("monitoring-date-filter")?.value;

  const dateEl = document.getElementById("wa-broadcast-date");
  const sesiEl = document.getElementById("wa-broadcast-sesi");
  const clsEl = document.getElementById("wa-broadcast-class");

  if (dateEl) dateEl.value = monDate || todayStr;
  if (sesiEl) sesiEl.value = defaultSesi;

  if (clsEl && typeof cachedStudents !== "undefined" && Array.isArray(cachedStudents)) {
    const classes = [...new Set(cachedStudents.map((s) => s.kelas).filter(Boolean))].sort();
    clsEl.innerHTML = `<option value="ALL">Semua</option>` + classes.map((c) => `<option value="${c}">${c}</option>`).join("");
  }

  const modal = document.getElementById("wa-wali-broadcast-modal");
  if (modal) {
    modal.classList.remove("hidden");
    refreshWaWaliBroadcastList();
  }
}

function closeWaWaliBroadcastModal() {
  const modal = document.getElementById("wa-wali-broadcast-modal");
  if (modal) modal.classList.add("hidden");
}

async function refreshWaWaliBroadcastList() {
  const tanggal = document.getElementById("wa-broadcast-date")?.value;
  const sesi = document.getElementById("wa-broadcast-sesi")?.value || "PAGI";
  const kelas = document.getElementById("wa-broadcast-class")?.value || "ALL";
  const listEl = document.getElementById("wa-broadcast-list");
  const sumEl = document.getElementById("wa-broadcast-summary");

  if (!tanggal || !listEl) return;

  const items = await getWaBroadcastCandidates(tanggal, sesi, kelas, false);
  const unsentCount = items.filter((i) => i.phone && !i.sent).length;

  if (sumEl) {
    sumEl.innerText = `${items.length} Siswa (${unsentCount} Belum Dikirim)`;
  }

  if (items.length === 0) {
    listEl.innerHTML = `<div class="text-center py-6 text-xs text-gray-500 bg-slate-50 rounded-xl border border-gray-200">Tidak ada siswa yang belum hadir/tercatat pada sesi ini.</div>`;
    return;
  }

  listEl.innerHTML = items.map((item) => {
    const statusBadge = item.sent
      ? `<span class="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">Terkirim</span>`
      : `<span class="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">${item.status}</span>`;

    const actionBtn = !item.phone
      ? `<span class="text-[10px] font-bold text-gray-400 bg-gray-100 px-2.5 py-1 rounded-lg">No. Kosong</span>`
      : `<button type="button" onclick="launchSingleWaWali('${tanggal}', '${sesi}', '${item.id_siswa}', '${encodeURIComponent(item.waUrl)}')" class="px-2.5 py-1 ${item.sent ? "bg-slate-600" : "bg-emerald-600"} text-white text-[10px] font-bold rounded-lg shadow-sm flex items-center gap-1">
           <i class="fa-brands fa-whatsapp"></i> ${item.sent ? "Kirim Ulang" : "Kirim WA"}
         </button>`;

    return `
      <div class="p-2.5 bg-slate-50 border border-gray-200 rounded-xl flex items-center justify-between gap-2">
        <div class="min-w-0 flex-1">
          <p class="text-xs font-bold text-gray-900 truncate">${item.nama}</p>
          <p class="text-[10px] text-gray-500">${item.kelas} • ${item.phone || "Tanpa No. HP"}</p>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${statusBadge}
          ${actionBtn}
        </div>
      </div>
    `;
  }).join("");
}

function launchSingleWaWali(tanggal, sesi, idSiswa, encodedUrl) {
  const url = decodeURIComponent(encodedUrl);
  markWaWaliSent(tanggal, sesi, idSiswa);
  window.open(url, "_blank");
  setTimeout(() => refreshWaWaliBroadcastList(), 250);
}

async function sendNextUnsentWaWali() {
  const tanggal = document.getElementById("wa-broadcast-date")?.value;
  const sesi = document.getElementById("wa-broadcast-sesi")?.value || "PAGI";
  const kelas = document.getElementById("wa-broadcast-class")?.value || "ALL";

  if (!tanggal) return;

  const unsentItems = await getWaBroadcastCandidates(tanggal, sesi, kelas, true);
  const nextTarget = unsentItems.find((i) => !!i.phone && !!i.waUrl);

  if (!nextTarget) {
    return alert("Semua target dengan nomor HP aktif pada sesi & filter ini sudah dikirim!");
  }

  markWaWaliSent(tanggal, sesi, nextTarget.id_siswa);
  window.open(nextTarget.waUrl, "_blank");
  setTimeout(() => refreshWaWaliBroadcastList(), 250);
}
