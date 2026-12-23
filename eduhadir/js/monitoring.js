(function () {
  "use strict";

  const ALLOWED_DB_STATUSES = new Set([
    "HADIR",
    "ALPA",
    "TERLAMBAT",
    "SAKIT",
    "IZIN",
    "BOLOS"
  ]);

  function getActiveNpsnSafe() {
    if (typeof ACTIVE_NPSN === "string" && ACTIVE_NPSN.trim()) {
      return ACTIVE_NPSN.trim();
    }
    const fromStorage = (
      localStorage.getItem("SCHOOL_NPSN") ||
      localStorage.getItem("EDUMARKET_NPSN") ||
      ""
    ).trim();
    if (fromStorage && typeof ACTIVE_NPSN !== "undefined") {
      ACTIVE_NPSN = fromStorage;
    }
    return fromStorage;
  }

  function getActiveSchoolIdSafe() {
    if (typeof ACTIVE_SCHOOL_ID === "string" && ACTIVE_SCHOOL_ID.trim()) {
      return ACTIVE_SCHOOL_ID.trim();
    }
    const fromStorage = (
      localStorage.getItem("SCHOOL_ID") ||
      localStorage.getItem("EDUMARKET_SCHOOL_ID") ||
      ""
    ).trim();
    if (fromStorage && typeof ACTIVE_SCHOOL_ID !== "undefined") {
      ACTIVE_SCHOOL_ID = fromStorage;
    }
    return fromStorage || null;
  }

  function normalizeScopeCodeSafe(val) {
    return String(val || "").replace(/\s+/g, "").trim();
  }

  function isRecordInActiveSchoolScopeSafe(row) {
    if (!row || typeof row !== "object") return false;
    const activeNpsn = normalizeScopeCodeSafe(getActiveNpsnSafe());
    const activeSchoolId = normalizeScopeCodeSafe(getActiveSchoolIdSafe());
    if (!activeNpsn && !activeSchoolId) return true;

    const rowNpsn = normalizeScopeCodeSafe(row.npsn);
    const rowSchoolId = normalizeScopeCodeSafe(row.sekolah_id || row.school_id);

    if (activeNpsn && rowNpsn) return rowNpsn === activeNpsn;
    if (activeSchoolId && rowSchoolId) return rowSchoolId === activeSchoolId;
    return false;
  }

  function getScopedActiveStudentsSafe() {
    const list = Array.isArray(cachedStudents) ? cachedStudents : [];
    return list.filter(
      (s) => s && (s.active === undefined || s.active === true) && isRecordInActiveSchoolScopeSafe(s)
    );
  }

  function buildWaDeepLinkButtonSafe(waRecord = {}, labelText = "WA Wali") {
    if (typeof renderWaDeepLinkButtonHtml !== "function") {
      return "";
    }
    return renderWaDeepLinkButtonHtml(waRecord, labelText);
  }

  function getRealTodayDateStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function normalizeStatusUpper(val) {
    return String(val || "").trim().toUpperCase();
  }

  // Menjamin nilai selalu lolos CHECK constraint absensi_harian_status_kehadiran_check
  function normalizeDbStatusSafe(val, fallback = "HADIR") {
    const raw = normalizeStatusUpper(val);
    if (raw === "KEGIATAN" || raw === "KEG") return "HADIR";
    if (raw === "BELUM") return "ALPA";
    if (ALLOWED_DB_STATUSES.has(raw)) return raw;
    const fb = normalizeStatusUpper(fallback);
    if (fb === "KEGIATAN" || fb === "KEG") return "HADIR";
    return ALLOWED_DB_STATUSES.has(fb) ? fb : "HADIR";
  }

  function parseRecordTimestampSafe(rec) {
    if (!rec || typeof rec !== "object") return 0;
    if (typeof rec.timestamp === "number" && Number.isFinite(rec.timestamp)) {
      return rec.timestamp;
    }
    const raw = rec.updated_at || rec.created_at || rec.timestamp;
    if (!raw) return 0;
    const parsed = Date.parse(String(raw));
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function computeMonitoringStatusAkhir(statusPagi, statusSiang, jamSiang = "", fallback = "") {
    const p = normalizeStatusUpper(statusPagi);
    const s = normalizeStatusUpper(statusSiang);
    const f = normalizeStatusUpper(fallback);
    const hasJamSiang = Boolean(String(jamSiang || "").trim());

    if (s === "HADIR") return "HADIR";
    if ((p === "HADIR" || p === "TERLAMBAT") && (s === "ALPA" || (f === "ALPA" && !hasJamSiang))) {
      return "BOLOS";
    }
    if (p === "TERLAMBAT" && (!s || s === "BELUM")) return "TERLAMBAT";
    if (p === "IZIN" || s === "IZIN") return "IZIN";
    if (p === "SAKIT" || s === "SAKIT") return "SAKIT";
    if (p === "KEGIATAN" || p === "KEG" || s === "KEGIATAN" || s === "KEG") return "HADIR";
    if (f === "BOLOS") return "BOLOS";
    return normalizeDbStatusSafe(f || s || p || "ALPA", "ALPA");
  }

  async function getScopedAttendanceRecordsForDateSafe(targetDate) {
    const activeNpsn = getActiveNpsnSafe();
    const activeSchoolId = getActiveSchoolIdSafe();

    let cloudRows = [];
    if (
      navigator.onLine &&
      typeof supabaseClient !== "undefined" &&
      supabaseClient &&
      (activeNpsn || activeSchoolId)
    ) {
      try {
        let query = supabaseClient
          .from("absensi_harian")
          .select("log_id, tanggal, id_siswa, siswa_id, nama, kelas, jam_pagi, status_pagi, jam_siang, status_siang, status_akhir, status_kehadiran, npsn, sekolah_id, updated_at")
          .eq("tanggal", targetDate);

        query = activeNpsn
          ? query.eq("npsn", activeNpsn)
          : query.eq("sekolah_id", activeSchoolId);

        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          cloudRows = data;
        }
      } catch (_) {}
    }

    const queueRecords = typeof getAllQueueFromDB === "function" ? await getAllQueueFromDB() : [];
    const localHist = typeof getAllLocalHistoryFromDB === "function" ? await getAllLocalHistoryFromDB() : [];
    const todayArr = typeof fetchedTodayAttendance !== "undefined" && Array.isArray(fetchedTodayAttendance)
      ? fetchedTodayAttendance
      : [];
    const histArr = typeof fetchedAttendanceHistory !== "undefined" && Array.isArray(fetchedAttendanceHistory)
      ? fetchedAttendanceHistory
      : [];

    const merged = [
      ...cloudRows,
      ...todayArr,
      ...histArr,
      ...(Array.isArray(localHist) ? localHist : []),
      ...(Array.isArray(queueRecords) ? queueRecords : [])
    ].filter((r) => formatCleanDateLocal(r.tanggal) === targetDate && isRecordInActiveSchoolScopeSafe(r));

    const dedup = new Map();
    merged.forEach((r) => {
      const idS = normalizeStatusUpper(r.id_siswa || r.siswa_id);
      if (!idS) return;

      const candidate = {
        ...r,
        id_siswa: idS,
        tanggal: targetDate
      };

      const prev = dedup.get(idS);
      if (!prev) {
        dedup.set(idS, candidate);
        return;
      }

      const prevTs = parseRecordTimestampSafe(prev);
      const candTs = parseRecordTimestampSafe(candidate);
      if (candTs >= prevTs) {
        dedup.set(idS, candidate);
      }
    });

    return Array.from(dedup.values());
  }

  async function renderDashboardView() {
    const scopedStudents = getScopedActiveStudentsSafe();
    if (scopedStudents.length === 0 && typeof loadStudentsView === "function") {
      await loadStudentsView();
    }

    const dateInputEl = document.getElementById("dashboard-date-filter");
    const realTodayStr = getRealTodayDateStr();

    const rawDateVal = dateInputEl ? dateInputEl.value : realTodayStr;
    const targetDate = formatCleanDateLocal(rawDateVal) || realTodayStr;
    if (dateInputEl) dateInputEl.value = targetDate;

    const rawRecords = await getScopedAttendanceRecordsForDateSafe(targetDate);
    const activeStudents = getScopedActiveStudentsSafe();

    const recordByStudentId = new Map();
    for (const r of rawRecords || []) {
      const recDate = r.tanggal ? formatCleanDateLocal(r.tanggal) : targetDate;
      if (recDate !== targetDate) continue;
      const key = normalizeStatusUpper(r.id_siswa);
      if (!key) continue;
      recordByStudentId.set(key, r);
    }

    const totalStd = activeStudents.length;
    let countHadirStrict = 0;
    let countTerlambat = 0;
    let countBolos = 0;
    let countIzin = 0;
    let countSakit = 0;
    let countKegiatan = 0;
    let countAlpa = 0;

    activeStudents.forEach((std) => {
      const rec = recordByStudentId.get(normalizeStatusUpper(std.id_siswa));
      if (!rec) {
        countAlpa++;
        return;
      }

      const stPagi = normalizeStatusUpper(rec.status_pagi);
      const stSiang = normalizeStatusUpper(rec.status_siang);
      const stAkhir = normalizeStatusUpper(rec.status_akhir || rec.status_kehadiran || rec.status_presensi);

      const isTerlambatPagi = stPagi === "TERLAMBAT";
      const isBolos = stAkhir === "BOLOS";

      if (isTerlambatPagi) countTerlambat++;
      if (isBolos) countBolos++;

      if (stAkhir === "IZIN") {
        countIzin++;
        return;
      }
      if (stAkhir === "SAKIT") {
        countSakit++;
        return;
      }
      if (stAkhir === "KEGIATAN" || stAkhir === "KEG") {
        countKegiatan++;
        return;
      }

      const isHadir =
        isTerlambatPagi ||
        stPagi === "HADIR" ||
        stSiang === "HADIR" ||
        stAkhir === "HADIR" ||
        stAkhir === "TERLAMBAT" ||
        Boolean(rec.jam_pagi);

      if (isHadir) {
        countHadirStrict++;
      } else if (!isBolos) {
        countAlpa++;
      }
    });

    const countHadirKartu = Math.max(countHadirStrict, countTerlambat);
    const pctHadir = totalStd > 0 ? Math.round((countHadirKartu / totalStd) * 100) : 0;

    const setElText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.innerText = String(val);
    };

    setElText("dash-pct-total", `${pctHadir}%`);
    setElText("dash-pct-sub", `${countHadirKartu} dari ${totalStd} Siswa Hadir`);
    setElText("dash-pct-hadir", `${pctHadir}%`);
    setElText("dash-summary-hadir", `${countHadirKartu} dari ${totalStd} Siswa Hadir`);
    setElText("dash-count-hadir", countHadirKartu);
    setElText("dash-count-terlambat", countTerlambat);
    setElText("dash-count-alpa", countAlpa);
    setElText("dash-count-bolos", countBolos);
    setElText("dash-count-izin", countIzin);
    setElText("dash-count-sakit", countSakit);
    setElText("dash-count-izinsakit", countIzin + countSakit);
    setElText("dash-count-kegiatan", countKegiatan);

    if (typeof renderDashboardClassSummary === "function") {
      await renderDashboardClassSummary(activeStudents, "dashboard-class-summary");
    }
    if (typeof renderDashboardStudentTable === "function") {
      await renderDashboardStudentTable();
    }
  }

  async function renderDashboardStudentTable() {
    const realTodayStr = getRealTodayDateStr();
    const dateEl = document.getElementById("dashboard-date-filter");
    const targetDate = formatCleanDateLocal(dateEl ? dateEl.value : realTodayStr) || realTodayStr;
    const selectedClass = document.getElementById("dash-filter-class")?.value || "ALL";
    const selectedStatus = normalizeStatusUpper(document.getElementById("dash-filter-status")?.value || "ALL");
    const searchQ = (document.getElementById("dash-search-student")?.value || "").toLowerCase();

    const rawRecords = await getScopedAttendanceRecordsForDateSafe(targetDate);
    const container = document.getElementById("dash-student-table-container");
    if (!container) return;

    const activeStudents = getScopedActiveStudentsSafe();
    const recMap = new Map(rawRecords.map((r) => [normalizeStatusUpper(r.id_siswa), r]));

    const filtered = activeStudents.filter((std) => {
      const matchClass = selectedClass === "ALL" || std.kelas === selectedClass;
      const matchQ = (std.nama || "").toLowerCase().includes(searchQ) || (std.id_siswa || "").toLowerCase().includes(searchQ);

      const rec = recMap.get(normalizeStatusUpper(std.id_siswa));
      const status = rec
        ? normalizeStatusUpper(rec.status_akhir || rec.status_kehadiran || rec.status_presensi || rec.status_siang || rec.status_pagi || "ALPA")
        : "ALPA";
      const matchStatus = selectedStatus === "ALL" || status === selectedStatus;

      return matchClass && matchQ && matchStatus;
    });

    if (filtered.length === 0) {
      container.innerHTML = `<div class="text-xs text-gray-400 text-center py-3">Tidak ada siswa yang sesuai filter.</div>`;
      return;
    }

    container.innerHTML = filtered.map((std) => {
      const rec = recMap.get(normalizeStatusUpper(std.id_siswa));
      const status = rec
        ? normalizeStatusUpper(rec.status_akhir || rec.status_kehadiran || rec.status_presensi || rec.status_siang || rec.status_pagi || "ALPA")
        : "ALPA";
      const jamScan = rec ? (rec.jam_pagi || rec.jam_siang || rec.jam || "-") : "-";

      let badgeStyle = "bg-gray-100 text-gray-700";
      if (status === "HADIR") badgeStyle = "bg-emerald-100 text-emerald-800";
      else if (status === "TERLAMBAT") badgeStyle = "bg-amber-100 text-amber-800";
      else if (status === "ALPA") badgeStyle = "bg-red-100 text-red-800";
      else if (status === "BOLOS") badgeStyle = "bg-rose-100 text-rose-800";
      else if (status === "IZIN" || status === "SAKIT") badgeStyle = "bg-indigo-100 text-indigo-800";
      else if (status === "KEGIATAN") badgeStyle = "bg-purple-100 text-purple-800";

      return `
        <div onclick="showStudentDetailModal('${std.id_siswa}')" class="p-2.5 bg-slate-50 border border-gray-100 rounded-xl flex items-center justify-between cursor-pointer hover:bg-slate-100 transition">
          <div>
            <h5 class="font-bold text-xs text-gray-900">${std.nama}</h5>
            <p class="text-[10px] text-gray-500">${std.kelas} | Jam: ${jamScan}</p>
          </div>
          <span class="text-[9px] font-extrabold px-2 py-0.5 rounded-md ${badgeStyle}">${status}</span>
        </div>
      `;
    }).join("");
  }

  function showStudentDetailModal(idSiswa) {
    const std = getScopedActiveStudentsSafe().find((s) => normalizeStatusUpper(s.id_siswa) === normalizeStatusUpper(idSiswa));
    if (!std) return;

    document.getElementById("modal-std-name").innerText = std.nama;
    document.getElementById("modal-std-sub").innerText = `Kelas: ${std.kelas} | ID: ${std.id_siswa} | NISN: ${std.nisn || "-"}`;

    const realTodayStr = getRealTodayDateStr();
    const dateFilterEl = document.getElementById("dashboard-date-filter");
    const targetDate = formatCleanDateLocal(dateFilterEl ? dateFilterEl.value : realTodayStr) || realTodayStr;

    const todayArr = typeof fetchedTodayAttendance !== "undefined" && Array.isArray(fetchedTodayAttendance)
      ? fetchedTodayAttendance
      : [];
    const histArr = typeof fetchedAttendanceHistory !== "undefined" && Array.isArray(fetchedAttendanceHistory)
      ? fetchedAttendanceHistory
      : [];

    const rec = [...todayArr, ...histArr].find(
      (r) =>
        isRecordInActiveSchoolScopeSafe(r) &&
        normalizeStatusUpper(r.id_siswa) === normalizeStatusUpper(idSiswa) &&
        formatCleanDateLocal(r.tanggal) === targetDate
    );

    const contentEl = document.getElementById("modal-std-status-content");
    if (rec) {
      contentEl.innerHTML = `
        <p>Tanggal: <b>${rec.tanggal}</b></p>
        <p>Jam Pagi: <b>${rec.jam_pagi || "-"}</b> | Jam Siang: <b>${rec.jam_siang || "-"}</b></p>
        <p>Status Pagi: <b>${rec.status_pagi || "-"}</b> | Status Siang: <b>${rec.status_siang || "-"}</b></p>
        <p>Status Akhir Presensi: <b class="text-blue-700">${rec.status_akhir || rec.status_kehadiran || rec.status_presensi || "ALPA"}</b></p>
      `;
    } else {
      contentEl.innerHTML = `<p class="text-rose-600 font-bold">Belum Melakukan Absensi / Tanpa Keterangan (Alpa)</p>`;
    }

    document.getElementById("student-detail-modal").classList.remove("hidden");
  }

  function closeStudentDetailModal() {
    document.getElementById("student-detail-modal").classList.add("hidden");
  }

  function onMonitoringDateChange() {
    const realTodayStr = getRealTodayDateStr();
    const dateEl = document.getElementById("monitoring-date-filter");
    const targetDate = formatCleanDateLocal(dateEl ? dateEl.value : realTodayStr) || realTodayStr;
    updateMonitoringDashboard();
    if (navigator.onLine && typeof autoDownloadMasterStudents === "function") {
      autoDownloadMasterStudents(targetDate);
    }
  }

  async function updateMonitoringDashboard() {
    const realTodayStr = getRealTodayDateStr();
    const dateEl = document.getElementById("monitoring-date-filter");
    const targetDate = formatCleanDateLocal(dateEl ? dateEl.value : realTodayStr) || realTodayStr;
    const selectedClass = String(document.getElementById("monitoring-class-filter")?.value || "ALL").trim();
    const selectedSessionFilter = normalizeStatusUpper(
      document.getElementById("monitoring-session-filter")?.value || "PAGI"
    );
    const selectedStatusFilter = normalizeStatusUpper(
      document.getElementById("monitoring-status-filter")?.value || "ALL"
    );

    const rawRecords = await getScopedAttendanceRecordsForDateSafe(targetDate);
    const activeStudents = getScopedActiveStudentsSafe() || [];
    const classStudents = activeStudents.filter(
      (s) => selectedClass === "ALL" || String(s.kelas || "").trim() === selectedClass
    );

    const recMap = new Map();
    for (const r of rawRecords || []) {
      const recDate = r?.tanggal ? formatCleanDateLocal(r.tanggal) : targetDate;
      if (recDate !== targetDate) continue;
      const key = normalizeStatusUpper(r?.id_siswa || r?.siswa_id);
      if (key) recMap.set(key, r);
    }

    let hadir = 0;
    let terlambat = 0;
    let bolos = 0;
    let alpa = 0;
    let sakit = 0;
    let izin = 0;
    let kegiatan = 0;
    const filteredActionStudents = [];

    const dateObj = new Date(`${targetDate}T12:00:00`);
    const timeConfig = (typeof getTodayTimeConfig === "function" ? getTodayTimeConfig(dateObj) : null) || {};
    const now = new Date();
    const nowStr = padZeroTime(now.toTimeString().split(" ")[0]);
    const sLimitBase = String(timeConfig.sLimit || "13:45").slice(0, 5);
    const nowHHMM = String(nowStr || "").slice(0, 5);
    const isPastSiangLimit =
      targetDate < realTodayStr ||
      (targetDate === realTodayStr && nowHHMM > sLimitBase);

    classStudents.forEach((std) => {
      const stdRec = recMap.get(normalizeStatusUpper(std.id_siswa || std.id));
      const stPagi = normalizeStatusUpper(stdRec?.status_pagi);
      const stSiang = normalizeStatusUpper(stdRec?.status_siang);
      const stAkhir = normalizeStatusUpper(
        stdRec?.status_akhir || stdRec?.status_kehadiran || stdRec?.status_presensi
      );

      let targetStatus = "";
      if (stdRec) {
        if (selectedSessionFilter === "PAGI") {
          targetStatus = stPagi || stAkhir;
        } else if (selectedSessionFilter === "SIANG") {
          targetStatus = stSiang || stAkhir;
        } else {
          targetStatus = stAkhir || stSiang || stPagi;
        }
      }

      const evalStatus = !targetStatus ? (isPastSiangLimit ? "ALPA" : "BELUM") : targetStatus;
      const isTerlambatPagi = stPagi === "TERLAMBAT";
      const isBolos = stAkhir === "BOLOS";

      if (isBolos) bolos++;

      if (evalStatus === "SAKIT") {
        sakit++;
      } else if (evalStatus === "IZIN") {
        izin++;
      } else if (evalStatus === "KEGIATAN" || evalStatus === "KEG") {
        kegiatan++;
      } else {
        if (isTerlambatPagi) terlambat++;

        if (evalStatus === "ALPA" && !isTerlambatPagi && stPagi !== "HADIR" && stSiang !== "HADIR" && !stdRec?.jam_pagi) {
          alpa++;
        } else if (
          evalStatus === "HADIR" ||
          evalStatus === "TERLAMBAT" ||
          isTerlambatPagi ||
          stPagi === "HADIR" ||
          stSiang === "HADIR" ||
          Boolean(stdRec?.jam_pagi)
        ) {
          hadir++;
        } else if (evalStatus === "BOLOS") {
          alpa++;
        }
      }

      let matchStatus = selectedStatusFilter === "ALL";
      if (!matchStatus) {
        if (selectedStatusFilter === "HADIR") {
          matchStatus =
            evalStatus === "HADIR" ||
            isTerlambatPagi ||
            stPagi === "HADIR" ||
            stSiang === "HADIR" ||
            Boolean(stdRec?.jam_pagi);
        } else if (selectedStatusFilter === "TERLAMBAT") {
          matchStatus = isTerlambatPagi;
        } else if (selectedStatusFilter === "BOLOS") {
          matchStatus = isBolos;
        } else if (selectedStatusFilter === "ALPA") {
          matchStatus = stAkhir === "ALPA" || (!stdRec && isPastSiangLimit);
        } else {
          matchStatus = evalStatus === selectedStatusFilter;
        }
      }

      if (matchStatus) {
        filteredActionStudents.push({
          student: std,
          record: stdRec || null,
          status: evalStatus,
          isAbsented: !!targetStatus
        });
      }
    });

    if (terlambat > hadir) hadir = terlambat;

    const setStat = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.innerText = String(val);
    };

    setStat("stat-hadir", hadir);
    setStat("stat-terlambat", terlambat);
    setStat("stat-bolos", bolos);
    setStat("stat-alpa", alpa);
    setStat("stat-sakit", sakit);
    setStat("stat-izin", izin);
    setStat("stat-kegiatan", kegiatan);

    renderPieChart(hadir, terlambat, alpa, sakit, izin, kegiatan, classStudents.length);
    renderClassBarChartHorizontal(rawRecords, selectedSessionFilter, targetDate);
    renderMonitoringActionListFiltered(
      targetDate,
      filteredActionStudents,
      isPastSiangLimit,
      selectedSessionFilter,
      selectedStatusFilter
    );
  }

  function renderClassBarChartHorizontal(attendanceRecords, selectedSessionFilter, targetDate = "") {
    const container = document.getElementById("classBarChartContainer");
    const canvas = document.getElementById("classBarChart");
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (typeof myBarChart !== "undefined" && myBarChart) myBarChart.destroy();

    const activeStudents = getScopedActiveStudentsSafe();
    const sessionMode = normalizeStatusUpper(selectedSessionFilter || "PAGI");
    const classes = [...new Set(activeStudents.map((s) => String(s.kelas || "").trim()))].filter(Boolean).sort();
    const labels = [];
    const percentages = [];

    const recMap = new Map(
      (attendanceRecords || [])
        .filter((r) => !targetDate || formatCleanDateLocal(r.tanggal) === targetDate)
        .map((r) => [normalizeStatusUpper(r.id_siswa), r])
    );

    classes.forEach((cls) => {
      const studentsInCls = activeStudents.filter((s) => String(s.kelas || "").trim() === cls);
      let countHadirVal = 0;

      studentsInCls.forEach((std) => {
        const stdRec = recMap.get(normalizeStatusUpper(std.id_siswa));
        if (!stdRec) return;

        const stPagi = normalizeStatusUpper(stdRec.status_pagi);
        const stSiang = normalizeStatusUpper(stdRec.status_siang);
        const stAkhir = normalizeStatusUpper(
          stdRec.status_akhir || stdRec.status_kehadiran || stdRec.status_presensi
        );

        const isTerlambatPagi = stPagi === "TERLAMBAT";
        const isNonHadirMurni =
          ["IZIN", "SAKIT", "IZIN/SAKIT", "ALPA"].includes(stAkhir) &&
          !isTerlambatPagi &&
          !stdRec.jam_pagi;

        if (isNonHadirMurni) return;

        let st = "";
        if (sessionMode === "PAGI") {
          st = stPagi || stAkhir;
        } else if (sessionMode === "SIANG") {
          st = stSiang || stAkhir;
        } else {
          st = stAkhir || stSiang || stPagi;
        }

        const isHadir =
          st === "HADIR" ||
          isTerlambatPagi ||
          (sessionMode === "PAGI" && Boolean(stdRec.jam_pagi)) ||
          (sessionMode === "SIANG" && Boolean(stdRec.jam_siang)) ||
          (sessionMode !== "PAGI" && sessionMode !== "SIANG" && (Boolean(stdRec.jam_pagi) || Boolean(stdRec.jam_siang)));

        if (isHadir) countHadirVal++;
      });

      const pct = studentsInCls.length > 0 ? Math.round((countHadirVal / studentsInCls.length) * 100) : 0;
      labels.push(cls);
      percentages.push(pct);
    });

    const dynamicHeight = Math.max(160, classes.length * 28);
    container.style.height = `${dynamicHeight}px`;

    myBarChart = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [{
          label: "% Kehadiran",
          data: percentages,
          backgroundColor: "#0b3c5d",
          borderRadius: 6,
          barThickness: 14
        }]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, max: 100, ticks: { callback: (v) => v + "%" } },
          y: { ticks: { font: { size: 10, weight: "bold" } } }
        },
        onClick: (e, elements) => {
          if (elements.length > 0) {
            const idx = elements[0].index;
            const clsFilter = document.getElementById("monitoring-class-filter");
            if (clsFilter) {
              clsFilter.value = labels[idx];
              updateMonitoringDashboard();
            }
          }
        }
      }
    });
  }

  function handleActionBtnClick(idSiswa, status) {
    const realTodayStr = getRealTodayDateStr();
    const dateEl = document.getElementById("monitoring-date-filter");
    const targetDate = formatCleanDateLocal(dateEl ? dateEl.value : realTodayStr) || realTodayStr;
    setManualPresensiAction(idSiswa, status, targetDate);
  }

  function renderMonitoringActionListFiltered(targetDate, studentItems, isPastLimit, selectedSessionFilter, selectedStatusFilter) {
    const container = document.getElementById("monitoring-student-action-list");
    const badgeEl = document.getElementById("monitoring-count-badge");
    const headerTitleEl = document.getElementById("monitoring-action-header-title");
    const activeNpsn = getActiveNpsnSafe();

    if (headerTitleEl) headerTitleEl.innerText = "Daftar Siswa & Aksi Presensi";
    if (badgeEl) {
      badgeEl.innerText = `${studentItems.length} Siswa Filtered`;
      badgeEl.className = "text-[10px] text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200";
    }
    if (!container) return;

    if (studentItems.length === 0) {
      container.innerHTML = `<div class="bg-gray-50 border border-gray-200 p-4 rounded-xl text-center text-xs text-gray-500 font-bold"><i class="fa-solid fa-circle-info"></i> Tidak ada siswa yang sesuai kriteria filter.</div>`;
      return;
    }

    container.innerHTML = studentItems.map((item) => {
      const std = item.student;
      const rec = item.record || {};
      const st = item.status;

      let badgeStyle = "bg-gray-100 text-gray-700";
      if (st === "HADIR") badgeStyle = "bg-emerald-100 text-emerald-800";
      else if (st === "TERLAMBAT") badgeStyle = "bg-amber-100 text-amber-800";
      else if (st === "ALPA") badgeStyle = "bg-red-100 text-red-800";
      else if (st === "BOLOS") badgeStyle = "bg-rose-100 text-rose-800";
      else if (st === "IZIN" || st === "SAKIT") badgeStyle = "bg-indigo-100 text-indigo-800";
      else if (st === "KEGIATAN") badgeStyle = "bg-purple-100 text-purple-800";
      else if (st === "BELUM") badgeStyle = "bg-amber-50 text-amber-700 border border-amber-200";

      const jamVal = selectedSessionFilter === "SIANG" ? (rec.jam_siang || rec.jam || "") : (rec.jam_pagi || rec.jam || "");
      const waBtnHtml = buildWaDeepLinkButtonSafe({
        npsn: std.npsn || rec.npsn || activeNpsn || "",
        id_siswa: std.id_siswa,
        nisn: std.nisn || "",
        nama: std.nama,
        kelas: std.kelas,
        tanggal: targetDate,
        sesi: selectedSessionFilter || "",
        jam: jamVal,
        status_presensi: st,
        catatan: rec.catatan || ""
      }, "WA Wali");

      return `
        <div id="action-item-${std.id_siswa}" class="p-2.5 bg-slate-50 border border-gray-200 rounded-xl space-y-1.5 transition-all duration-300">
          <div class="flex items-center justify-between gap-2">
            <div class="min-w-0 flex-1">
              <h5 class="font-bold text-xs text-gray-900 truncate">${std.nama}</h5>
              <p class="text-[10px] text-gray-500">${std.kelas} | ID: ${std.id_siswa}</p>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${waBtnHtml}
              <span class="text-[9px] font-extrabold px-2 py-0.5 rounded-full ${badgeStyle}">${st}</span>
            </div>
          </div>
          <div class="grid grid-cols-5 gap-1 pt-1">
            <button onclick="handleActionBtnClick('${std.id_siswa}', 'HADIR')" class="py-1 bg-emerald-600 text-white font-bold text-[9px] rounded-lg shadow-sm hover:opacity-90 active:scale-95 transition">Hadir</button>
            <button onclick="handleActionBtnClick('${std.id_siswa}', 'IZIN')" class="py-1 bg-indigo-600 text-white font-bold text-[9px] rounded-lg shadow-sm hover:opacity-90 active:scale-95 transition">Izin</button>
            <button onclick="handleActionBtnClick('${std.id_siswa}', 'SAKIT')" class="py-1 bg-blue-600 text-white font-bold text-[9px] rounded-lg shadow-sm hover:opacity-90 active:scale-95 transition">Sakit</button>
            <button onclick="handleActionBtnClick('${std.id_siswa}', 'KEGIATAN')" class="py-1 bg-purple-600 text-white font-bold text-[9px] rounded-lg shadow-sm hover:opacity-90 active:scale-95 transition">Keg.</button>
            <button onclick="handleActionBtnClick('${std.id_siswa}', 'ALPA')" class="py-1 bg-rose-600 text-white font-bold text-[9px] rounded-lg shadow-sm hover:opacity-90 active:scale-95 transition flex items-center justify-center gap-0.5" title="Koreksi ke Alpa">
              <i class="fa-solid fa-rotate-left text-[8px]"></i> Alpa
            </button>
          </div>
        </div>
      `;
    }).join("");
  }

  async function setManualPresensiAction(idSiswa, status, targetDate) {
    const student = getScopedActiveStudentsSafe().find((s) => normalizeStatusUpper(s.id_siswa) === normalizeStatusUpper(idSiswa));
    if (!student) return;

    const npsn = getActiveNpsnSafe();
    const schoolId = getActiveSchoolIdSafe();
    const selectedSessionFilter = normalizeStatusUpper(document.getElementById("monitoring-session-filter")?.value || "PAGI");
    const cleanTargetDate = formatCleanDateLocal(targetDate);
    const manualActive = typeof isManualTimeMode !== "undefined" && isManualTimeMode;
    const manualTime = typeof customScanTimeOverride !== "undefined" ? customScanTimeOverride : "";
    const timeStr = padZeroTime(manualActive && manualTime ? manualTime : new Date().toTimeString().split(" ")[0].substring(0, 5));
    const normId = normalizeStatusUpper(idSiswa);
    const queueId = npsn ? `${npsn}_${cleanTargetDate}_${normId}` : `${cleanTargetDate}_${normId}`;
    const dbStatus = normalizeDbStatusSafe(status, "HADIR");

    const todayArr = typeof fetchedTodayAttendance !== "undefined" && Array.isArray(fetchedTodayAttendance)
      ? fetchedTodayAttendance
      : [];

    const existing = todayArr.find(
      (r) =>
        isRecordInActiveSchoolScopeSafe(r) &&
        normalizeStatusUpper(r.id_siswa) === normId &&
        formatCleanDateLocal(r.tanggal) === cleanTargetDate
    );

    let jamPagi = existing ? (existing.jam_pagi || "") : "";
    let statusPagi = existing ? normalizeDbStatusSafe(existing.status_pagi, "HADIR") : "";
    let jamSiang = existing ? (existing.jam_siang || "") : "";
    let statusSiang = existing ? normalizeDbStatusSafe(existing.status_siang, "HADIR") : "";

    if (!existing) {
      statusPagi = "";
      statusSiang = "";
    }

    if (selectedSessionFilter === "PAGI") {
      jamPagi = timeStr;
      statusPagi = dbStatus;
    } else if (selectedSessionFilter === "SIANG") {
      jamSiang = timeStr;
      statusSiang = dbStatus;
    }

    const statusAkhir = normalizeDbStatusSafe(
      computeMonitoringStatusAkhir(statusPagi, statusSiang, jamSiang, dbStatus),
      dbStatus
    );

    const record = {
      queue_id: queueId,
      npsn,
      sekolah_id: schoolId,
      tanggal: cleanTargetDate,
      jam: timeStr,
      id_siswa: normId,
      nama: student.nama,
      kelas: student.kelas,
      sesi: selectedSessionFilter,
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

    const sameKey = (r) =>
      isRecordInActiveSchoolScopeSafe(r) &&
      normalizeStatusUpper(r.id_siswa) === normId &&
      formatCleanDateLocal(r.tanggal) === cleanTargetDate;

    fetchedTodayAttendance = todayArr.filter((r) => !sameKey(r));
    fetchedTodayAttendance.push(record);

    const histArr = typeof fetchedAttendanceHistory !== "undefined" && Array.isArray(fetchedAttendanceHistory)
      ? fetchedAttendanceHistory
      : [];
    fetchedAttendanceHistory = histArr.filter((r) => !sameKey(r));
    fetchedAttendanceHistory.push(record);

    setTimeout(() => {
      updateMonitoringDashboard();
      renderDashboardView();
    }, 150);

    if (navigator.onLine && typeof syncQueueToGAS === "function") {
      try {
        await Promise.resolve(syncQueueToGAS());
      } catch (_) {}
    }

    if (typeof window.triggerParentNotify === "function") {
      window.triggerParentNotify({
        npsn: student.npsn || npsn,
        sekolah_id: student.sekolah_id || schoolId || null,
        siswa_id: student.id || student.siswa_id || null,
        kode_aktivasi: student.kode_aktivasi || "",
        nama_siswa: student.nama_lengkap || student.nama,
        kelas: student.nama_kelas || student.kelas,
        status_kehadiran: dbStatus,
        tanggal: cleanTargetDate,
        waktu: timeStr
      });
    }
  }

  function renderPieChart(hadir, terlambat, alpa, sakit, izin, kegiatan, totalStudentsCount) {
    const canvas = document.getElementById("attendancePieChart");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (myPieChart) myPieChart.destroy();

    const effectiveTotal = totalStudentsCount || (hadir + terlambat + alpa + sakit + izin + kegiatan);
    const percentVal = effectiveTotal > 0 ? Math.round((hadir / effectiveTotal) * 100) : 0;

    const centerEl = document.getElementById("chart-center-percent");
    if (centerEl) centerEl.innerText = `${percentVal}%`;

    myPieChart = new Chart(ctx, {
      type: "doughnut",
      data: {
        labels: ["Hadir", "Terlambat", "Alpa", "Sakit", "Izin", "Kegiatan"],
        datasets: [{ data: [hadir, terlambat, alpa, sakit, izin, kegiatan], backgroundColor: ["#10b981", "#f59e0b", "#ef4444", "#3b82f6", "#6366f1", "#a855f7"] }]
      },
      options: { responsive: true, maintainAspectRatio: false, cutout: "72%", plugins: { legend: { display: false } } }
    });
  }

  window.getActiveNpsnSafe = getActiveNpsnSafe;
  window.getActiveSchoolIdSafe = getActiveSchoolIdSafe;
  window.normalizeScopeCodeSafe = normalizeScopeCodeSafe;
  window.isRecordInActiveSchoolScopeSafe = isRecordInActiveSchoolScopeSafe;
  window.getScopedActiveStudentsSafe = getScopedActiveStudentsSafe;
  window.buildWaDeepLinkButtonSafe = buildWaDeepLinkButtonSafe;
  window.getScopedAttendanceRecordsForDateSafe = getScopedAttendanceRecordsForDateSafe;
  window.renderDashboardView = renderDashboardView;
  window.renderDashboardStudentTable = renderDashboardStudentTable;
  window.showStudentDetailModal = showStudentDetailModal;
  window.closeStudentDetailModal = closeStudentDetailModal;
  window.onMonitoringDateChange = onMonitoringDateChange;
  window.updateMonitoringDashboard = updateMonitoringDashboard;
  window.renderClassBarChartHorizontal = renderClassBarChartHorizontal;
  window.handleActionBtnClick = handleActionBtnClick;
  window.renderMonitoringActionListFiltered = renderMonitoringActionListFiltered;
  window.setManualPresensiAction = setManualPresensiAction;
  window.renderPieChart = renderPieChart;
})();
