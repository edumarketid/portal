const EDUHADIR_NOTIFY_URL =
  "https://dxajtfkjewarkcohnizt.supabase.co/functions/v1/send-fcm-notify";
const NOTIFY_COOLDOWN_MS = 15000;
const recentParentNotifyMap = new Map();

function buildNotifyCopy({ namaSiswa, kelas, statusKehadiran, tanggalWita, waktuWita }) {
  const status = String(statusKehadiran || "HADIR").toUpperCase();
  const labelSiswa = namaSiswa || "Ananda";
  const labelKelas = kelas ? ` (${kelas})` : "";

  if (status === "TERLAMBAT") {
    return {
      title: "EduHadir • Terlambat",
      body: `${labelSiswa}${labelKelas} tercatat TERLAMBAT pada ${tanggalWita} pukul ${waktuWita} WITA.`
    };
  }
  if (status === "IZIN" || status === "SAKIT" || status === "ALPA") {
    return {
      title: `EduHadir • ${status}`,
      body: `${labelSiswa}${labelKelas} tercatat ${status} pada tanggal ${tanggalWita} (WITA).`
    };
  }
  return {
    title: "EduHadir • Hadir",
    body: `${labelSiswa}${labelKelas} tercatat HADIR pada ${tanggalWita} pukul ${waktuWita} WITA.`
  };
}

function triggerParentNotify(payload = {}) {
  try {
    const kodeAktivasi = String(payload.kode_aktivasi || payload.kodeAktivasi || "").trim().toUpperCase();
    const siswaId = String(payload.siswa_id || payload.siswaId || "").trim();
    if (!kodeAktivasi && !siswaId) return;

    const nowWita = new Date();
    const tanggalWita =
      normalizeScannerDateStr(payload.tanggal) ||
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Makassar",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(nowWita);

    const waktuWita =
      String(payload.waktu || "").trim() ||
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Makassar",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }).format(nowWita);

    const namaSiswa = String(payload.nama_siswa || payload.namaSiswa || "").trim();
    const kelas = String(payload.kelas || "").trim();
    const statusKehadiran = String(payload.status_kehadiran || payload.statusKehadiran || "HADIR").toUpperCase();
    const sesiLabel = String(payload.sesi || (typeof currentScanSession !== "undefined" ? currentScanSession : "") || "").toUpperCase();

    const dedupeKey = `${tanggalWita}_${sesiLabel}_${siswaId || kodeAktivasi}_${statusKehadiran}`;
    const lastSentAt = recentParentNotifyMap.get(dedupeKey) || 0;
    if (Date.now() - lastSentAt < NOTIFY_COOLDOWN_MS) {
      return;
    }
    recentParentNotifyMap.set(dedupeKey, Date.now());

    const copy = buildNotifyCopy({ namaSiswa, kelas, statusKehadiran, tanggalWita, waktuWita });
    const body = {
      npsn: String(payload.npsn || getScannerNpsnSafe() || "").trim(),
      sekolah_id: payload.sekolah_id || getScannerSchoolIdSafe() || null,
      siswa_id: siswaId || null,
      kode_aktivasi: kodeAktivasi || null,
      nama_siswa: namaSiswa,
      kelas,
      status_kehadiran: statusKehadiran,
      tanggal: tanggalWita,
      waktu: waktuWita,
      title: payload.title || copy.title,
      body: payload.body || copy.body
    };

    const headers = { "Content-Type": "application/json" };
    if (typeof SUPABASE_ANON_KEY === "string" && SUPABASE_ANON_KEY.trim()) {
      const cleanKey = SUPABASE_ANON_KEY.trim();
      headers.apikey = cleanKey;
      headers.Authorization = `Bearer ${cleanKey}`;
    }

    queueMicrotask(() => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);

      fetch(EDUHADIR_NOTIFY_URL, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
        keepalive: true
      })
        .then((res) => {
          if (!res.ok) {
            console.warn("[EduHadir Notify] HTTP status:", res.status);
          }
        })
        .catch((err) => {
          if (err && err.name !== "AbortError") {
            console.warn("[EduHadir Notify] Gagal kirim (non-blocking):", err.message || err);
          }
        })
        .finally(() => {
          clearTimeout(timer);
        });
    });
  } catch (_) {}
}

function getScannerNpsnSafe() {
  if (typeof getTLNpsnSafe === "function") {
    const val = String(getTLNpsnSafe() || "").trim();
    if (val) return val;
  }
  if (typeof ACTIVE_NPSN === "string" && ACTIVE_NPSN.trim()) {
    return ACTIVE_NPSN.trim();
  }
  return String(
    localStorage.getItem("SCHOOL_NPSN") ||
    localStorage.getItem("EDUMARKET_NPSN") ||
    ""
  ).trim();
}

function getScannerSchoolIdSafe() {
  if (typeof getTLSchoolIdSafe === "function") {
    const val = getTLSchoolIdSafe();
    if (val) return val;
  }
  if (typeof ACTIVE_SCHOOL_ID === "string" && ACTIVE_SCHOOL_ID.trim()) {
    return ACTIVE_SCHOOL_ID.trim();
  }
  const fromStorage = String(
    localStorage.getItem("SCHOOL_ID") ||
    localStorage.getItem("EDUMARKET_SCHOOL_ID") ||
    ""
  ).trim();
  return fromStorage || null;
}

function normalizeScannerDateStr(val) {
  if (!val) return "";
  if (typeof formatCleanDateLocal === "function") {
    const cleaned = formatCleanDateLocal(val);
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(cleaned || ""))) return String(cleaned);
  }
  const raw = String(val).trim();
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : raw;
}

function getScannerTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function triggerFinalizationBackupSafe() {
  try {
    if (typeof window.checkAndFinalizeAttendanceAfterCutoff === "function") {
      await window.checkAndFinalizeAttendanceAfterCutoff();
    }
  } catch (_) {}
}

async function syncQueueAndFinalizeSafe() {
  if (typeof syncQueueToGAS === "function") {
    try {
      await Promise.resolve(syncQueueToGAS());
    } catch (_) {}
  }
  await triggerFinalizationBackupSafe();
}

async function syncServerHolidayDatesSafe(options = {}) {
  const forceRefresh = Boolean(options && options.force);
  const npsn = getScannerNpsnSafe();
  const schoolId = getScannerSchoolIdSafe();
  const cacheKey = `SERVER_HOLIDAYS_${npsn || "default"}`;
  const schoolCacheKey = `SCHOOL_HOLIDAYS_${npsn || "default"}`;

  const normalizeRows = (rows) => {
    if (!Array.isArray(rows)) return [];
    const map = new Map();

    rows.forEach((row) => {
      if (!row || typeof row !== "object") return;
      const rowNpsn = String(row.npsn || "").replace(/\s+/g, "").trim();
      const activeNpsn = String(npsn || "").replace(/\s+/g, "").trim();
      if (activeNpsn && rowNpsn && rowNpsn !== activeNpsn) return;

      const tanggal = normalizeScannerDateStr(row.tanggal || row.TANGGAL || "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return;

      const keterangan = String(
        row.keterangan_libur || row.KETERANGAN_LIBUR || row.keterangan || "Hari Libur Sekolah"
      ).trim();

      map.set(tanggal, {
        npsn: rowNpsn || npsn || "",
        sekolah_id: row.sekolah_id || schoolId,
        tanggal,
        keterangan_libur: keterangan || "Hari Libur Sekolah"
      });
    });

    return Array.from(map.values()).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  };

  let result = [];

  if (navigator.onLine && npsn && typeof supabaseClient !== "undefined" && supabaseClient) {
    try {
      const { data, error } = await supabaseClient
        .from("hari_libur")
        .select("npsn, sekolah_id, tanggal, keterangan_libur")
        .eq("npsn", npsn)
        .order("tanggal", { ascending: true });

      if (!error && Array.isArray(data)) {
        const filteredBySchool = schoolId
          ? data.filter((r) => !r.sekolah_id || String(r.sekolah_id) === String(schoolId))
          : data;

        result = normalizeRows(filteredBySchool);
        window.serverHolidays = result;
        window.holidayDates = result;

        try {
          localStorage.setItem(cacheKey, JSON.stringify(result));
          localStorage.setItem(schoolCacheKey, JSON.stringify(result));
        } catch (_) {}

        syncHolidaySessionBannerSafe();
        return result;
      }

      if (error) {
        console.warn("Gagal sinkronisasi hari_libur dari server:", error.message);
      }
    } catch (err) {
      console.warn("Error jaringan saat sinkronisasi hari_libur:", err);
    }
  }

  if (!forceRefresh) {
    for (const key of [cacheKey, schoolCacheKey]) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        result = normalizeRows(JSON.parse(raw));
        if (result.length > 0 || key === cacheKey) {
          window.serverHolidays = result;
          window.holidayDates = result;
          syncHolidaySessionBannerSafe();
          return result;
        }
      } catch (_) {}
    }
  }

  window.serverHolidays = [];
  window.holidayDates = [];
  syncHolidaySessionBannerSafe();
  return [];
}

function getScannerHolidayInfo(dateStr) {
  const cleanDate = normalizeScannerDateStr(dateStr);
  if (!cleanDate) return { isHoliday: false, label: "", isSunday: false };

  const dt = new Date(`${cleanDate}T12:00:00`);
  const isSunday = !Number.isNaN(dt.getTime()) && dt.getDay() === 0;
  const npsn = String(getScannerNpsnSafe() || "").replace(/\s+/g, "").trim();

  const globalLists = [
    typeof serverHolidays !== "undefined" ? serverHolidays : null,
    typeof holidayDates !== "undefined" ? holidayDates : null,
    typeof HOLIDAY_DATES !== "undefined" ? HOLIDAY_DATES : null,
    typeof cachedHolidays !== "undefined" ? cachedHolidays : null
  ].filter(Array.isArray);

  const storageKeys = [
    npsn ? `SERVER_HOLIDAYS_${npsn}` : "",
    npsn ? `SCHOOL_HOLIDAYS_${npsn}` : "",
    npsn ? `HOLIDAY_DATES_${npsn}` : ""
  ].filter(Boolean);

  const sources = [...globalLists];
  storageKeys.forEach((key) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) sources.push(parsed);
    } catch (_) {}
  });

  for (const list of sources) {
    for (const item of list) {
      if (!item) continue;

      if (typeof item === "string") {
        if (normalizeScannerDateStr(item) === cleanDate) {
          return { isHoliday: true, label: "Hari Libur Sekolah", isSunday };
        }
        continue;
      }

      if (typeof item === "object") {
        const itemNpsn = String(item.npsn || "").replace(/\s+/g, "").trim();
        if (npsn && itemNpsn && itemNpsn !== npsn) continue;

        const start = normalizeScannerDateStr(
          item.tanggal || item.TANGGAL || item.tanggal_mulai || item.tgl_mulai || item.start_date || ""
        );
        const end = normalizeScannerDateStr(
          item.tanggal_selesai || item.tgl_selesai || item.end_date || start
        );

        if (start && cleanDate >= start && cleanDate <= (end || start)) {
          const label = String(
            item.keterangan_libur || item.KETERANGAN_LIBUR || item.keterangan || item.nama || "Hari Libur Sekolah"
          ).trim();
          return { isHoliday: true, label: label || "Hari Libur Sekolah", isSunday };
        }
      }
    }
  }

  if (typeof isHolidayDate === "function") {
    try {
      if (isHolidayDate(cleanDate)) {
        return { isHoliday: true, label: "Hari Libur Sekolah", isSunday };
      }
    } catch (_) {}
  }

  if (isSunday) {
    return { isHoliday: true, label: "Hari Minggu (Libur)", isSunday: true };
  }

  return { isHoliday: false, label: "", isSunday: false };
}

function renderScannerHolidayBanner(dateStr, holidayInfo) {
  const placeholder = document.getElementById("camera-off-placeholder");
  const frameBox = document.getElementById("scan-frame-box");
  if (frameBox) frameBox.classList.add("hidden");
  if (!placeholder) return;

  placeholder.classList.remove("hidden");
  const safeDate = normalizeScannerDateStr(dateStr) || getScannerTodayStr();
  const safeLabel = String((holidayInfo && holidayInfo.label) || "Hari Libur Sekolah");

  placeholder.innerHTML = `
    <div class="w-full h-full flex flex-col items-center justify-center px-4 py-6 text-center bg-amber-950/90 text-amber-100 rounded-2xl border border-amber-500/40 space-y-2">
      <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500 text-slate-950 font-black text-xs tracking-wide shadow">
        <i class="fa-solid fa-calendar-xmark"></i> LIBUR
      </div>
      <p class="font-extrabold text-sm text-white">${safeLabel}</p>
      <p class="text-[11px] text-amber-200/90">Tanggal: <b>${safeDate}</b></p>
      <p class="text-[10px] text-amber-200/75 max-w-xs">Kamera presensi dinonaktifkan otomatis selama hari libur aktif.</p>
    </div>
  `;
}

function restoreScannerDefaultPlaceholder() {
  const placeholder = document.getElementById("camera-off-placeholder");
  if (!placeholder) return;
  placeholder.innerHTML = `
    <div class="text-center space-y-2 text-gray-400">
      <i class="fa-solid fa-camera-slash text-3xl"></i>
      <p class="text-xs font-bold">Kamera belum aktif</p>
      <p class="text-[10px]">Tekan tombol Nyalakan Kamera untuk memindai QR siswa.</p>
    </div>
  `;
}

function toggleScanSessionMode() {
  currentScanSession = currentScanSession === "PAGI" ? "SIANG" : "PAGI";
  refreshRealtimeSessionUI();
}

function changeCameraFacing(facingMode) {
  activeCameraFacingMode = facingMode;
  const btnBack = document.getElementById("cam-facing-back");
  const btnFront = document.getElementById("cam-facing-front");

  if (facingMode === "environment") {
    if (btnBack) btnBack.className = "px-2 py-0.5 text-[9px] font-extrabold rounded-full bg-blue-500 text-white shadow transition";
    if (btnFront) btnFront.className = "px-2 py-0.5 text-[9px] font-extrabold rounded-full text-gray-300 hover:text-white transition";
  } else {
    if (btnFront) btnFront.className = "px-2 py-0.5 text-[9px] font-extrabold rounded-full bg-blue-500 text-white shadow transition";
    if (btnBack) btnBack.className = "px-2 py-0.5 text-[9px] font-extrabold rounded-full text-gray-300 hover:text-white transition";
  }

  if (isCameraActive) {
    stopCamera().then(() => {
      initScanner();
    });
  }
}

async function initScanner() {
  await syncServerHolidayDatesSafe();

  const activeDateStr = (typeof isManualTimeMode !== "undefined" && isManualTimeMode && customScanDateOverride)
    ? normalizeScannerDateStr(customScanDateOverride)
    : getScannerTodayStr();

  const holidayInfo = getScannerHolidayInfo(activeDateStr);
  if (holidayInfo.isHoliday) {
    await stopCamera();
    renderScannerHolidayBanner(activeDateStr, holidayInfo);
    syncHolidaySessionBannerSafe();
    return;
  }

  restoreScannerDefaultPlaceholder();

  if (!html5QrCode) html5QrCode = new Html5Qrcode("reader");
  const placeholder = document.getElementById("camera-off-placeholder");
  const frameBox = document.getElementById("scan-frame-box");
  if (placeholder) placeholder.classList.add("hidden");
  if (frameBox) frameBox.classList.remove("hidden");
  isProcessingScan = false;

  if (!isCameraActive) {
    try {
      await html5QrCode.start({ facingMode: activeCameraFacingMode }, { fps: 15, qrbox: 250 }, onScanSuccess);
      isCameraActive = true;
      const btnText = document.getElementById("btn-camera-text");
      if (btnText) btnText.innerText = "Matikan Kamera";
    } catch (err) {
      console.error("Gagal memulai kamera:", err);
    }
  }
}

async function stopCamera() {
  if (html5QrCode && isCameraActive) {
    try {
      await html5QrCode.stop();
    } catch (e) {}
  }
  isCameraActive = false;
  const btnText = document.getElementById("btn-camera-text");
  if (btnText) btnText.innerText = "Nyalakan Kamera";
  restoreScannerDefaultPlaceholder();
  const placeholder = document.getElementById("camera-off-placeholder");
  const frameBox = document.getElementById("scan-frame-box");
  if (placeholder) placeholder.classList.remove("hidden");
  if (frameBox) frameBox.classList.add("hidden");
}

function toggleCameraState() {
  isCameraActive ? stopCamera() : initScanner();
}

async function nextScanAndAutoStartCamera() {
  isProcessingScan = false;
  toggleView("scanner");
  if (!isCameraActive) {
    await initScanner();
  }
}

function findMatchedStudentFromScan(rawText, npsn, allLocalStudents = []) {
  const cleanText = String(rawText || "").trim();
  if (!cleanText) return null;

  let extracted = cleanText;
  if (cleanText.startsWith("{") && cleanText.endsWith("}")) {
    try {
      const obj = JSON.parse(cleanText);
      extracted = String(
        obj.kode_qr ||
        obj.qr_code_key ||
        obj.kode_aktivasi ||
        obj.id_siswa ||
        obj.siswa_id ||
        obj.id ||
        obj.nisn ||
        obj.nipd ||
        obj.nis ||
        cleanText
      ).trim();
    } catch (_) {}
  } else if (/^https?:\/\//i.test(cleanText)) {
    const segs = cleanText.split(/[/?#=&]/).filter(Boolean);
    if (segs.length) extracted = segs[segs.length - 1];
  }

  const upperText = extracted.toUpperCase();
  const pool = [];
  if (Array.isArray(allLocalStudents) && allLocalStudents.length > 0) {
    pool.push(...allLocalStudents);
  }
  if (typeof cachedStudents !== "undefined" && Array.isArray(cachedStudents)) {
    pool.push(...cachedStudents);
  }
  if (!pool.length) return null;

  const addVariants = (set, val) => {
    const v = String(val || "").trim().toUpperCase();
    if (!v) return;
    set.add(v);
    const noLeadingZero = v.replace(/^0+/, "");
    if (noLeadingZero) set.add(noLeadingZero);
  };

  const candidateCodes = new Set();
  addVariants(candidateCodes, upperText);
  addVariants(candidateCodes, cleanText.toUpperCase());

  const cleanNpsn = String(npsn || "").trim().toUpperCase();
  if (cleanNpsn) {
    [cleanNpsn + "-", cleanNpsn + "_"].forEach((prefix) => {
      if (upperText.startsWith(prefix)) {
        addVariants(candidateCodes, upperText.slice(prefix.length));
      }
    });
  }
  extracted
    .toUpperCase()
    .split(/[-_:|/]/)
    .map((p) => p.trim())
    .filter(Boolean)
    .forEach((p) => addVariants(candidateCodes, p));

  const matchWithNpsn = (strictNpsn) =>
    pool.find((st) => {
      if (!st) return false;
      if (strictNpsn && cleanNpsn && st.npsn && String(st.npsn).trim().toUpperCase() !== cleanNpsn) {
        return false;
      }
      const keys = new Set();
      [
        st.kode_qr,
        st.qr_code_key,
        st.kode_aktivasi,
        st.id_siswa,
        st.db_id,
        st.siswa_id,
        st.id,
        st.nisn,
        st.nipd,
        st.nis
      ].forEach((v) => addVariants(keys, v));

      for (const k of keys) {
        if (candidateCodes.has(k)) return true;
      }
      return false;
    });

  return matchWithNpsn(true) || matchWithNpsn(false) || null;
}

function computeScannerStatusAkhir(statusPagi, statusSiang, jamSiang = "", fallback = "ALPA") {
  const p = String(statusPagi || "").trim().toUpperCase();
  const s = String(statusSiang || "").trim().toUpperCase();
  const hasJamSiang = Boolean(String(jamSiang || "").trim());

  if (s === "HADIR") return "HADIR";

  if ((p === "HADIR" || p === "TERLAMBAT") && (s === "ALPA" || (s === "BOLOS" && !hasJamSiang))) {
    return "BOLOS";
  }

  if (p === "TERLAMBAT" && (!s || s === "BELUM")) return "TERLAMBAT";
  if (p === "IZIN" || s === "IZIN") return "IZIN";
  if (p === "SAKIT" || s === "SAKIT") return "SAKIT";
  if (p === "KEGIATAN" || p === "KEG" || s === "KEGIATAN" || s === "KEG") {
    return "KEGIATAN";
  }

  if (s === "ALPA" && (!p || p === "ALPA" || p === "BELUM")) return "ALPA";

  return s || p || fallback;
}

async function readScannerStudentsSafe() {
  const mem = typeof cachedStudents !== "undefined" && Array.isArray(cachedStudents) ? cachedStudents : [];
  if (typeof getAllStudentsFromDB === "function" && typeof db !== "undefined" && db) {
    try {
      const rows = await getAllStudentsFromDB();
      if (Array.isArray(rows) && rows.length > 0) return rows;
    } catch (_) {}
  }
  if (typeof db !== "undefined" && db) {
    try {
      const rows = await new Promise((resolve) => {
        const tx = db.transaction("students", "readonly");
        const req = tx.objectStore("students").getAll();
        req.onsuccess = (e) => resolve(e.target.result || []);
        req.onerror = () => resolve([]);
      });
      if (rows.length > 0) return rows;
    } catch (_) {}
  }
  return mem;
}

async function onScanSuccess(text) {
  if (isProcessingScan) return;
  isProcessingScan = true;

  playBeepSound();

  let nowDateObj = new Date();
  const year = nowDateObj.getFullYear();
  const month = String(nowDateObj.getMonth() + 1).padStart(2, "0");
  const day = String(nowDateObj.getDate()).padStart(2, "0");
  let dateStr = `${year}-${month}-${day}`;
  let timeStr = padZeroTime(nowDateObj.toTimeString().split(" ")[0].substring(0, 5));

  if (isManualTimeMode && customScanDateOverride && customScanTimeOverride) {
    dateStr = normalizeScannerDateStr(customScanDateOverride);
    timeStr = customScanTimeOverride;
    nowDateObj = new Date(`${dateStr}T12:00:00`);
  }

  const holidayInfo = getScannerHolidayInfo(dateStr);
  if (holidayInfo.isHoliday) {
    alert(`Presensi Ditolak! Tanggal ${dateStr} adalah LIBUR (${holidayInfo.label}).`);
    await stopCamera();
    renderScannerHolidayBanner(dateStr, holidayInfo);
    syncHolidaySessionBannerSafe();
    setTimeout(() => { isProcessingScan = false; }, 1500);
    return;
  }

  const timeConfig = getTodayTimeConfig(nowDateObj);

  if (!timeConfig.active) {
    alert(`Presensi Ditolak! Hari ${timeConfig.dayKey.toUpperCase()} diatur sebagai Hari Libur / Non-Aktif.`);
    setTimeout(() => { isProcessingScan = false; }, 1500);
    return;
  }

  autoDetectOrSyncSessionMode(timeStr, nowDateObj);

  let computedStatus = "HADIR";

  if (currentScanSession === "PAGI") {
    if (timeStr < timeConfig.pStart) {
      alert(`Presensi Pagi Ditolak! Belum memasuki jam mulai pagi (${timeConfig.pStart}).`);
      setTimeout(() => { isProcessingScan = false; }, 1500);
      return;
    } else if (timeStr > timeConfig.pLimit) {
      computedStatus = "TERLAMBAT";
    }
  } else if (currentScanSession === "SIANG") {
    if (timeStr < timeConfig.sStart) {
      alert(`Presensi Siang Ditolak! Belum memasuki jam mulai siang (${timeConfig.sStart}).`);
      setTimeout(() => { isProcessingScan = false; }, 1500);
      return;
    } else if (timeStr > timeConfig.sLimit) {
      alert(`Presensi Siang Ditolak! Jam scan (${timeStr}) telah melewati batas waktu siang (${timeConfig.sLimit}).`);
      setTimeout(() => { isProcessingScan = false; }, 1500);
      return;
    }
  }

  const npsn = getScannerNpsnSafe();
  const schoolId = getScannerSchoolIdSafe();
  const allStudents = await readScannerStudentsSafe();
  const student = findMatchedStudentFromScan(text, npsn, allStudents);

  if (student) {
    if (student.active !== undefined && student.active === false) {
      alert(`Presensi Gagal! Siswa (${student.nama}) berstatus NON-AKTIF.`);
      setTimeout(() => { isProcessingScan = false; }, 1500);
      return;
    }

    const studentNpsn = String(student.npsn || npsn || "").replace(/\s+/g, "").trim();
    const queueId = studentNpsn ? `${studentNpsn}_${dateStr}_${student.id_siswa}` : `${dateStr}_${student.id_siswa}`;

    const sameStudentDateScope = (r) => {
      if (!r) return false;
      const sameId =
        String(r.id_siswa || "").trim().toUpperCase() ===
        String(student.id_siswa || "").trim().toUpperCase();
      const sameDate = formatCleanDateLocal(r.tanggal) === dateStr;
      const rNpsn = String(r.npsn || "").replace(/\s+/g, "").trim();
      const sameNpsn = !studentNpsn || !rNpsn || rNpsn === studentNpsn;
      return sameId && sameDate && sameNpsn;
    };

    const existing = fetchedTodayAttendance.find(sameStudentDateScope);
    const isDuplicateSessionScan = Boolean(
      existing &&
      ((currentScanSession === "PAGI" && String(existing.jam_pagi || "").trim()) ||
        (currentScanSession === "SIANG" && String(existing.jam_siang || "").trim()))
    );

    let jamPagi = existing ? (existing.jam_pagi || "") : "";
    let statusPagi = existing ? (existing.status_pagi || "") : "";
    let jamSiang = existing ? (existing.jam_siang || "") : "";
    let statusSiang = existing ? (existing.status_siang || "") : "";

    if (currentScanSession === "PAGI") {
      jamPagi = timeStr;
      statusPagi = computedStatus;
    } else if (currentScanSession === "SIANG") {
      jamSiang = timeStr;
      statusSiang = computedStatus;
    }

    const statusAkhir = computeScannerStatusAkhir(statusPagi, statusSiang, jamSiang, computedStatus);

    const record = {
      queue_id: queueId,
      npsn: studentNpsn,
      sekolah_id: student.sekolah_id || schoolId,
      tanggal: dateStr,
      jam: timeStr,
      id_siswa: student.id_siswa,
      nama: student.nama,
      kelas: student.kelas,
      sesi: currentScanSession,
      status_presensi: statusAkhir,
      status_pagi: statusPagi,
      jam_pagi: jamPagi,
      status_siang: statusSiang,
      jam_siang: jamSiang,
      status_akhir: statusAkhir,
      timestamp: Date.now()
    };

    await saveToAttendanceQueue(record);
    await saveToLocalHistoryDB(record);

    fetchedTodayAttendance = fetchedTodayAttendance.filter((r) => !sameStudentDateScope(r));
    fetchedTodayAttendance.push(record);

    let syncedOnline = false;
    if (navigator.onLine) {
      try {
        await syncQueueAndFinalizeSafe();
        syncedOnline = true;
      } catch (err) {
        console.warn("Sinkronisasi antrean tertunda:", err);
      }
    }

    if (syncedOnline && !isDuplicateSessionScan) {
      triggerParentNotify({
        npsn: studentNpsn,
        sekolah_id: student.sekolah_id || schoolId || null,
        siswa_id: student.db_id || student.siswa_id || student.id || null,
        kode_aktivasi: student.kode_aktivasi || "",
        nama_siswa: student.nama_lengkap || student.nama,
        kelas: student.nama_kelas || student.kelas,
        sesi: currentScanSession,
        status_kehadiran: computedStatus,
        tanggal: dateStr,
        waktu: timeStr
      });
    }

    document.getElementById("res-nama").innerText = student.nama;
    document.getElementById("res-nisn").innerText = student.nisn || "-";
    document.getElementById("res-kelas").innerText = student.kelas;
    document.getElementById("res-jam-scan").innerText = timeStr;

    const statusCardBox = document.getElementById("status-card-box");
    const badgeBox = document.getElementById("res-badge-box");
    const statusText = document.getElementById("res-presensi-status");
    statusText.innerText = computedStatus;

    if (computedStatus === "TERLAMBAT") {
      statusCardBox.className = "bg-amber-50 border border-amber-200 rounded-2xl p-4 text-center shadow-sm space-y-2";
      badgeBox.className = "text-amber-600 font-extrabold text-xl";
    } else {
      statusCardBox.className = "bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center shadow-sm space-y-2";
      badgeBox.className = "text-emerald-600 font-extrabold text-xl";
    }

    toggleView("success");

    setTimeout(async () => {
      const successView = document.getElementById("view-success");
      if (successView && !successView.classList.contains("hidden")) {
        await nextScanAndAutoStartCamera();
      } else {
        isProcessingScan = false;
      }
    }, 1800);
  } else {
    alert("Siswa tidak ditemukan!");
    setTimeout(() => { isProcessingScan = false; }, 1500);
  }
}

function getHolidayBannerDateSafe() {
  if (typeof isManualTimeMode !== "undefined" && isManualTimeMode && customScanDateOverride) {
    const match = String(customScanDateOverride).trim().match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  return getScannerTodayStr();
}

function getHolidayBannerInfoSafe(dateStr) {
  const cleanDate = normalizeScannerDateStr(dateStr);
  if (!cleanDate) return { isHoliday: false, label: "", isSunday: false };

  const info = getScannerHolidayInfo(cleanDate);
  if (info && info.isHoliday) {
    return {
      isHoliday: true,
      label: String(info.label || "Hari Libur Sekolah").trim(),
      isSunday: Boolean(info.isSunday)
    };
  }
  return { isHoliday: false, label: "", isSunday: false };
}

function findScannerStatusBannerElements() {
  const candidates = new Set();
  const knownIds = [
    "session-status-badge",
    "realtime-session-badge",
    "scanner-status-label",
    "scan-status-pill",
    "status-sesi-badge",
    "jam-status-badge",
    "camera-status-badge",
    "scan-status-text"
  ];

  knownIds.forEach((id) => {
    const el = document.getElementById(id);
    if (el) candidates.add(el);
  });

  const btnCamText = document.getElementById("btn-camera-text");
  const camBtn = btnCamText ? (btnCamText.closest("button") || btnCamText.parentElement) : null;
  const sectionScope = camBtn ? (camBtn.closest("section, article, .rounded-2xl, .rounded-3xl") || document) : document;

  const scanTargets = [sectionScope, document];
  const labels = ["terlambat", "hadir", "libur", "pagi", "siang", "tutup", "non-aktif"];

  scanTargets.forEach((root) => {
    root.querySelectorAll("span, div, p, small, button, badge").forEach((el) => {
      if (el.id === "camera-off-placeholder" || el.closest("#camera-off-placeholder")) return;
      if (el.id === "btn-camera-text" || el.closest("button")?.id === "btn-camera-toggle") return;
      const txt = String(el.textContent || "").trim().toLowerCase();
      if (labels.includes(txt) && el.querySelectorAll("span, div, p, button").length === 0) {
        candidates.add(el);
      }
    });
  });

  return Array.from(candidates);
}

function applyHolidayBadgeStyle(el, labelText) {
  if (!el) return;
  if (!el.dataset.origClassName) {
    el.dataset.origClassName = el.className;
  }
  if (!Object.prototype.hasOwnProperty.call(el.dataset, "origHtml")) {
    el.dataset.origHtml = el.innerHTML;
  }

  el.textContent = "LIBUR";
  el.title = labelText || "Hari Libur Sekolah";
  el.className = el.className
    .replace(/\bbg-(emerald|green|amber|yellow|rose|red|blue|indigo|slate|gray)-\d+\b/g, "bg-amber-500")
    .replace(/\btext-(emerald|green|amber|yellow|rose|red|blue|indigo|slate|gray)-\d+\b/g, "text-slate-950")
    .replace(/\bborder-(emerald|green|amber|yellow|rose|red|blue|indigo|slate|gray)-\d+\b/g, "border-amber-400");
}

function restoreHolidayBadgeStyle(el) {
  if (!el) return;
  if (el.dataset.origClassName) {
    el.className = el.dataset.origClassName;
    delete el.dataset.origClassName;
  }
  if (Object.prototype.hasOwnProperty.call(el.dataset, "origHtml")) {
    el.innerHTML = el.dataset.origHtml;
    delete el.dataset.origHtml;
  }
}

function syncHolidaySessionBannerSafe() {
  const dateStr = getHolidayBannerDateSafe();
  const info = getHolidayBannerInfoSafe(dateStr);
  const elements = findScannerStatusBannerElements();

  if (info && info.isHoliday) {
    elements.forEach((el) => applyHolidayBadgeStyle(el, info.label));
    return true;
  }

  elements.forEach((el) => restoreHolidayBadgeStyle(el));
  return false;
}

function wrapRefreshRealtimeSessionUISafe() {
  try {
    if (typeof window.refreshRealtimeSessionUI !== "function") return;
    if (window.refreshRealtimeSessionUI.__holidayWrapped) return;

    const originalFn = window.refreshRealtimeSessionUI;
    const wrappedFn = function (...args) {
      const result = originalFn.apply(this, args);
      syncHolidaySessionBannerSafe();
      return result;
    };
    wrappedFn.__holidayWrapped = true;
    window.refreshRealtimeSessionUI = wrappedFn;
  } catch (_) {}
}

function initHolidayBannerObserverSafe() {
  wrapRefreshRealtimeSessionUISafe();
  syncHolidaySessionBannerSafe();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      wrapRefreshRealtimeSessionUISafe();
      syncHolidaySessionBannerSafe();
    });
  }

  if (!window.__holidayBannerTimer) {
    window.__holidayBannerTimer = setInterval(() => {
      wrapRefreshRealtimeSessionUISafe();
      syncHolidaySessionBannerSafe();
    }, 2000);
  }
}

window.syncServerHolidayDatesSafe = syncServerHolidayDatesSafe;
window.getScannerHolidayInfo = getScannerHolidayInfo;
window.renderScannerHolidayBanner = renderScannerHolidayBanner;
window.syncHolidaySessionBannerSafe = syncHolidaySessionBannerSafe;
window.triggerParentNotify = triggerParentNotify;
initHolidayBannerObserverSafe();
