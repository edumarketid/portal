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
        .select("log_id, tanggal, id_siswa, siswa_id, nama, kelas, jam_pagi, status_pagi, jam_siang, status_siang, status_akhir, status_kehadiran, npsn, sekolah_id")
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

  const merged = [
    ...cloudRows,
    ...(Array.isArray(fetchedTodayAttendance) ? fetchedTodayAttendance : []),
    ...(Array.isArray(fetchedAttendanceHistory) ? fetchedAttendanceHistory : []),
    ...(Array.isArray(localHist) ? localHist : []),
    ...(Array.isArray(queueRecords) ? queueRecords : [])
  ].filter((r) => formatCleanDateLocal(r.tanggal) === targetDate && isRecordInActiveSchoolScopeSafe(r));

  const dedup = new Map();
  merged.forEach((r) => {
    const idS = String(r.id_siswa || r.siswa_id || "").trim().toUpperCase();
    if (!idS) return;
    dedup.set(idS, {
      ...r,
      id_siswa: idS,
      tanggal: targetDate
    });
  });

  return Array.from(dedup.values());
}

async function renderDashboardView() {
  const scopedStudents = getScopedActiveStudentsSafe();
  if (scopedStudents.length === 0 && typeof loadStudentsView === "function") {
    await loadStudentsView();
  }

  const dateInputEl = document.getElementById("dashboard-date-filter");
  const d = new Date();
  const realTodayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  const rawDateVal = dateInputEl ? dateInputEl.value : realTodayStr;
  const targetDate = formatCleanDateLocal(rawDateVal) || realTodayStr;

  if (dateInputEl) dateInputEl.value = targetDate;

  const rawRecords = await getScopedAttendanceRecordsForDateSafe(targetDate);
  const activeStudents = getScopedActiveStudentsSafe();

  const totalStd = activeStudents.length;
  let countHadir = 0;
  let countTerlambat = 0;
  let countAlpa = 0;
  let countIzin = 0;
  let countSakit = 0;
  let countKegiatan = 0;
  let countBolos = 0;

  activeStudents.forEach((std) => {
    const rec = rawRecords.find(
      (r) => String(r.id_siswa).trim().toUpperCase() === String(std.id_siswa).trim().toUpperCase()
    );

    if (!rec) {
      countAlpa++;
      return;
    }

    const stAkhir = String(rec.status_akhir || rec.status_kehadiran || rec.status_presensi || "ALPA").trim().toUpperCase();
    const stPagi = String(rec.status_pagi || "").trim().toUpperCase();

    if (stPagi === "TERLAMBAT" || stAkhir === "TERLAMBAT") {
      countTerlambat++;
      countHadir++;
    } else if (stAkhir === "HADIR" || stPagi === "HADIR") {
      countHadir++;
    } else if (stAkhir === "BOLOS") {
      countBolos++;
    } else if (stAkhir === "IZIN") {
      countIzin++;
    } else if (stAkhir === "SAKIT") {
      countSakit++;
    } else if (stAkhir === "KEGIATAN") {
      countKegiatan++;
    } else {
      countAlpa++;
    }
  });

  const pctHadir = totalStd > 0 ? Math.round((countHadir / totalStd) * 100) : 0;

  const setElText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.innerText = val;
  };

  setElText("dash-pct-total", `${pctHadir}%`);
  setElText("dash-pct-sub", `${countHadir} dari ${totalStd} Siswa Hadir`);
  setElText("dash-count-hadir", countHadir);
  setElText("dash-count-terlambat", countTerlambat);
  setElText("dash-count-alpa", countAlpa);
  setElText("dash-count-bolos", countBolos);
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
  const d = new Date();
  const realTodayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const dateEl = document.getElementById("dashboard-date-filter");
  const targetDate = formatCleanDateLocal(dateEl ? dateEl.value : realTodayStr) || realTodayStr;
  const selectedClass = document.getElementById("dash-filter-class") ? document.getElementById("dash-filter-class").value : "ALL";
  const selectedStatus = document.getElementById("dash-filter-status") ? document.getElementById("dash-filter-status").value : "ALL";
  const searchQ = document.getElementById("dash-search-student") ? document.getElementById("dash-search-student").value.toLowerCase() : "";

  const rawRecords = await getScopedAttendanceRecordsForDateSafe(targetDate);
  const container = document.getElementById("dash-student-table-container");
  if (!container) return;

  const activeStudents = getScopedActiveStudentsSafe();

  const filtered = activeStudents.filter((std) => {
    const matchClass = selectedClass === "ALL" || std.kelas === selectedClass;
    const matchQ = (std.nama || "").toLowerCase().includes(searchQ) || (std.id_siswa || "").toLowerCase().includes(searchQ);

    const rec = rawRecords.find((r) => String(r.id_siswa).trim().toUpperCase() === String(std.id_siswa).trim().toUpperCase());
    const status = rec ? String(rec.status_akhir || rec.status_kehadiran || rec.status_presensi || "HADIR").toUpperCase() : "ALPA";
    const matchStatus = selectedStatus === "ALL" || status === selectedStatus;

    return matchClass && matchQ && matchStatus;
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="text-xs text-gray-400 text-center py-3">Tidak ada siswa yang sesuai filter.</div>`;
    return;
  }

  container.innerHTML = filtered.map((std) => {
    const rec = rawRecords.find((r) => String(r.id_siswa).trim().toUpperCase() === String(std.id_siswa).trim().toUpperCase());
    const status = rec ? String(rec.status_akhir || rec.status_kehadiran || rec.status_presensi || "HADIR").toUpperCase() : "ALPA";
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
  const std = getScopedActiveStudentsSafe().find((s) => s.id_siswa === idSiswa);
  if (!std) return;

  document.getElementById("modal-std-name").innerText = std.nama;
  document.getElementById("modal-std-sub").innerText = `Kelas: ${std.kelas} | ID: ${std.id_siswa} | NISN: ${std.nisn || "-"}`;

  const d = new Date();
  const realTodayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const targetDate = formatCleanDateLocal(document.getElementById("dashboard-date-filter").value) || realTodayStr;
  const rec = [...fetchedTodayAttendance, ...fetchedAttendanceHistory].find(
    (r) =>
      isRecordInActiveSchoolScopeSafe(r) &&
      String(r.id_siswa).trim().toUpperCase() === String(idSiswa).trim().toUpperCase() &&
      formatCleanDateLocal(r.tanggal) === targetDate
  );

  const contentEl = document.getElementById("modal-std-status-content");
  if (rec) {
    contentEl.innerHTML = `
      <p>Tanggal: <b>${rec.tanggal}</b></p>
      <p>Jam Pagi: <b>${rec.jam_pagi || "-"}</b> | Jam Siang: <b>${rec.jam_siang || "-"}</b></p>
      <p>Status Pagi: <b>${rec.status_pagi || "-"}</b> | Status Siang: <b>${rec.status_siang || "-"}</b></p>
      <p>Status Akhir Presensi: <b class="text-blue-700">${rec.status_akhir || rec.status_kehadiran || rec.status_presensi || "HADIR"}</b></p>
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
  const d = new Date();
  const realTodayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const targetDate = formatCleanDateLocal(document.getElementById("monitoring-date-filter").value) || realTodayStr;
  updateMonitoringDashboard();
  if (navigator.onLine && typeof autoDownloadMasterStudents === "function") {
    autoDownloadMasterStudents(targetDate);
  }
}

async function updateMonitoringDashboard() {
  const d = new Date();
  const realTodayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const targetDate = formatCleanDateLocal(document.getElementById("monitoring-date-filter").value) || realTodayStr;
  const selectedClass = document.getElementById("monitoring-class-filter").value;
  const selectedSessionFilter = document.getElementById("monitoring-session-filter").value;
  const selectedStatusFilter = document.getElementById("monitoring-status-filter").value || "ALL";

  const rawRecords = await getScopedAttendanceRecordsForDateSafe(targetDate);
  const activeStudents = getScopedActiveStudentsSafe();
  const classStudents = activeStudents.filter((s) => selectedClass === "ALL" || s.kelas === selectedClass);

  let hadir = 0;
  let terlambat = 0;
  let alpa = 0;
  let sakit = 0;
  let izin = 0;
  let kegiatan = 0;
  const filteredActionStudents = [];

  const dateObj = new Date(targetDate + "T00:00:00");
  const timeConfig = getTodayTimeConfig(dateObj);
  const now = new Date();
  const nowStr = padZeroTime(now.toTimeString().split(" ")[0]);
  const isPastSiangLimit = targetDate < realTodayStr || (targetDate === realTodayStr && nowStr >= timeConfig.sLimit + ":01");

  classStudents.forEach((std) => {
    const stdRec = rawRecords.find(
      (r) =>
        String(r.id_siswa).trim().toUpperCase() === String(std.id_siswa).trim().toUpperCase() &&
        formatCleanDateLocal(r.tanggal) === targetDate
    );

    let targetStatus = "";
    if (stdRec) {
      if (selectedSessionFilter === "PAGI") {
        targetStatus = String(stdRec.status_pagi || stdRec.status_kehadiran || stdRec.status_akhir || "").toUpperCase();
      } else if (selectedSessionFilter === "SIANG") {
        targetStatus = String(stdRec.status_siang || stdRec.status_kehadiran || stdRec.status_akhir || "").toUpperCase();
      }
    }

    const evalStatus = !targetStatus ? (isPastSiangLimit ? "ALPA" : "BELUM") : targetStatus;

    if (evalStatus === "HADIR") hadir++;
    else if (evalStatus === "TERLAMBAT") terlambat++;
    else if (evalStatus === "ALPA") alpa++;
    else if (evalStatus === "SAKIT") sakit++;
    else if (evalStatus === "IZIN") izin++;
    else if (evalStatus === "KEGIATAN") kegiatan++;

    const matchStatus = selectedStatusFilter === "ALL" || evalStatus === selectedStatusFilter;
    if (matchStatus) {
      filteredActionStudents.push({
        student: std,
        record: stdRec || null,
        status: targetStatus || (isPastSiangLimit ? "ALPA" : "BELUM"),
        isAbsented: !!targetStatus
      });
    }
  });

  document.getElementById("stat-hadir").innerText = hadir + terlambat;
  document.getElementById("stat-terlambat").innerText = terlambat;
  document.getElementById("stat-alpa").innerText = alpa;
  document.getElementById("stat-sakit").innerText = sakit;
  document.getElementById("stat-izin").innerText = izin;
  document.getElementById("stat-kegiatan").innerText = kegiatan;

  renderPieChart(hadir, terlambat, alpa, sakit, izin, kegiatan, classStudents.length);
  renderClassBarChartHorizontal(rawRecords, selectedSessionFilter);
  renderMonitoringActionListFiltered(targetDate, filteredActionStudents, isPastSiangLimit, selectedSessionFilter, selectedStatusFilter);
}

function renderClassBarChartHorizontal(attendanceRecords, selectedSessionFilter) {
  const container = document.getElementById("classBarChartContainer");
  const ctx = document.getElementById("classBarChart").getContext("2d");
  if (myBarChart) myBarChart.destroy();

  const activeStudents = getScopedActiveStudentsSafe();
  const classes = [...new Set(activeStudents.map((s) => s.kelas))].filter(Boolean).sort();
  const labels = [];
  const percentages = [];

  classes.forEach((cls) => {
    const studentsInCls = activeStudents.filter((s) => s.kelas === cls);
    let countHadirVal = 0;

    studentsInCls.forEach((std) => {
      const stdRec = attendanceRecords.find(
        (r) => String(r.id_siswa).trim().toUpperCase() === String(std.id_siswa).trim().toUpperCase()
      );

      if (stdRec) {
        let st = "";
        if (selectedSessionFilter === "PAGI") {
          st = String(stdRec.status_pagi || stdRec.status_kehadiran || stdRec.status_akhir || "").toUpperCase();
        } else if (selectedSessionFilter === "SIANG") {
          st = String(stdRec.status_siang || stdRec.status_kehadiran || stdRec.status_akhir || "").toUpperCase();
        }
        if (st === "HADIR" || st === "TERLAMBAT") countHadirVal++;
      }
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
          document.getElementById("monitoring-class-filter").value = labels[idx];
          updateMonitoringDashboard();
        }
      }
    }
  });
}

function handleActionBtnClick(idSiswa, status) {
  const d = new Date();
  const realTodayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const targetDate = formatCleanDateLocal(document.getElementById("monitoring-date-filter").value) || realTodayStr;
  setManualPresensiAction(idSiswa, status, targetDate);
}

function renderMonitoringActionListFiltered(targetDate, studentItems, isPastLimit, selectedSessionFilter, selectedStatusFilter) {
  const container = document.getElementById("monitoring-student-action-list");
  const badgeEl = document.getElementById("monitoring-count-badge");
  const headerTitleEl = document.getElementById("monitoring-action-header-title");
  const activeNpsn = getActiveNpsnSafe();

  headerTitleEl.innerText = "Daftar Siswa & Aksi Presensi";
  badgeEl.innerText = `${studentItems.length} Siswa Filtered`;
  badgeEl.className = "text-[10px] text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200";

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
  const student = getScopedActiveStudentsSafe().find((s) => s.id_siswa === idSiswa);
  if (!student) return;

  const npsn = getActiveNpsnSafe();
  const schoolId = getActiveSchoolIdSafe();
  const selectedSessionFilter = document.getElementById("monitoring-session-filter").value || "PAGI";
  const cleanTargetDate = formatCleanDateLocal(targetDate);
  const timeStr = padZeroTime(isManualTimeMode && customScanTimeOverride ? customScanTimeOverride : new Date().toTimeString().split(" ")[0].substring(0, 5));
  const queueId = npsn ? `${npsn}_${cleanTargetDate}_${idSiswa}` : `${cleanTargetDate}_${idSiswa}`;

  const existing = fetchedTodayAttendance.find(
    (r) =>
      isRecordInActiveSchoolScopeSafe(r) &&
      String(r.id_siswa).trim().toUpperCase() === String(idSiswa).trim().toUpperCase() &&
      formatCleanDateLocal(r.tanggal) === cleanTargetDate
  );

  let jamPagi = existing ? (existing.jam_pagi || "") : "";
  let statusPagi = existing ? (existing.status_pagi || "") : "";
  let jamSiang = existing ? (existing.jam_siang || "") : "";
  let statusSiang = existing ? (existing.status_siang || "") : "";

  if (selectedSessionFilter === "PAGI") {
    jamPagi = timeStr;
    statusPagi = status;
  } else if (selectedSessionFilter === "SIANG") {
    jamSiang = timeStr;
    statusSiang = status;
  }

  const record = {
    queue_id: queueId,
    npsn,
    sekolah_id: schoolId,
    tanggal: cleanTargetDate,
    jam: timeStr,
    id_siswa: idSiswa,
    nama: student.nama,
    kelas: student.kelas,
    sesi: selectedSessionFilter,
    status_presensi: status,
    status_pagi: statusPagi,
    jam_pagi: jamPagi,
    status_siang: statusSiang,
    jam_siang: jamSiang,
    status_akhir: status,
    timestamp: Date.now()
  };

  await saveToAttendanceQueue(record);
  await saveToLocalHistoryDB(record);

  const sameKey = (r) =>
    isRecordInActiveSchoolScopeSafe(r) &&
    String(r.id_siswa).trim().toUpperCase() === String(idSiswa).trim().toUpperCase() &&
    formatCleanDateLocal(r.tanggal) === cleanTargetDate;

  fetchedTodayAttendance = fetchedTodayAttendance.filter((r) => !sameKey(r));
  fetchedTodayAttendance.push(record);

  fetchedAttendanceHistory = fetchedAttendanceHistory.filter((r) => !sameKey(r));
  fetchedAttendanceHistory.push(record);

  setTimeout(() => {
    updateMonitoringDashboard();
    renderDashboardView();
  }, 150);

  if (navigator.onLine && typeof syncQueueToGAS === "function") syncQueueToGAS();
}

function renderPieChart(hadir, terlambat, alpa, sakit, izin, kegiatan, totalStudentsCount) {
  const ctx = document.getElementById("attendancePieChart").getContext("2d");
  if (myPieChart) myPieChart.destroy();

  const totalHadirVal = hadir + terlambat;
  const effectiveTotal = totalStudentsCount || (hadir + terlambat + alpa + sakit + izin + kegiatan);
  const percentVal = effectiveTotal > 0 ? Math.round((totalHadirVal / effectiveTotal) * 100) : 0;

  document.getElementById("chart-center-percent").innerText = `${percentVal}%`;

  myPieChart = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: ["Hadir", "Terlambat", "Alpa", "Sakit", "Izin", "Kegiatan"],
      datasets: [{ data: [hadir, terlambat, alpa, sakit, izin, kegiatan], backgroundColor: ["#10b981", "#f59e0b", "#ef4444", "#3b82f6", "#6366f1", "#a855f7"] }]
    },
    options: { responsive: true, maintainAspectRatio: false, cutout: "72%", plugins: { legend: { display: false } } }
  });
}

function switchTLTab(tabName) {
  currentTLTab = tabName;
  const btnPending = document.getElementById("tl-tab-btn-pending");
  const btnDone = document.getElementById("tl-tab-btn-done");

  if (tabName === "pending") {
    btnPending.className = "flex-1 py-1.5 rounded-lg bg-white text-rose-700 shadow-sm transition";
    btnDone.className = "flex-1 py-1.5 rounded-lg text-gray-600 transition";
  } else {
    btnDone.className = "flex-1 py-1.5 rounded-lg bg-white text-emerald-700 shadow-sm transition";
    btnPending.className = "flex-1 py-1.5 rounded-lg text-gray-600 transition";
  }
  renderTindakLanjutView();
}

function getLocalTLStatusList() {
  try {
    return JSON.parse(localStorage.getItem("TL_STATUS_STORE") || "{}");
  } catch (e) {
    return {};
  }
}

function saveLocalTLStatus(idSiswa, dataObj) {
  const store = getLocalTLStatusList();
  store[idSiswa] = dataObj;
  localStorage.setItem("TL_STATUS_STORE", JSON.stringify(store));
}

function removeLocalTLStatus(idSiswa) {
  const store = getLocalTLStatusList();
  delete store[idSiswa];
  localStorage.setItem("TL_STATUS_STORE", JSON.stringify(store));
}

async function getMergedDeduplicatedAttendanceHistory() {
  const localHist = typeof getAllLocalHistoryFromDB === "function" ? await getAllLocalHistoryFromDB() : [];
  const queueHist = typeof getAllQueueFromDB === "function" ? await getAllQueueFromDB() : [];
  const combined = [...fetchedAttendanceHistory, ...fetchedTodayAttendance, ...localHist, ...queueHist]
    .filter((r) => isRecordInActiveSchoolScopeSafe(r));

  const uniqueMap = new Map();
  combined.forEach((r) => {
    const tgl = formatCleanDateLocal(r.tanggal || r.TANGGAL);
    const idS = String(r.id_siswa || r.ID_SISWA || "").trim().toUpperCase();
    if (tgl && idS) {
      uniqueMap.set(`${tgl}_${idS}`, {
        ...r,
        tanggal: tgl,
        id_siswa: idS,
        status_pagi: String(r.status_pagi || r.STATUS_PAGI || "").trim().toUpperCase(),
        status_siang: String(r.status_siang || r.STATUS_SIANG || "").trim().toUpperCase(),
        status_akhir: String(r.status_akhir || r.STATUS_AKHIR || r.status_kehadiran || r.status_presensi || "").trim().toUpperCase()
      });
    }
  });

  return Array.from(uniqueMap.values());
}

function evaluateStudentViolations(std, allUniqueHistory) {
  const idS = String(std.id_siswa).trim().toUpperCase();
  const stdRecords = allUniqueHistory.filter((r) => r.id_siswa === idS);
  stdRecords.sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)));

  let totalAlpa = 0;
  stdRecords.forEach((r) => {
    if (r.status_akhir === "ALPA") totalAlpa++;
  });

  let maxSeqTerlambat = 0;
  let currentSeqTerlambat = 0;
  stdRecords.forEach((r) => {
    if (r.status_pagi === "TERLAMBAT") {
      currentSeqTerlambat++;
      if (currentSeqTerlambat > maxSeqTerlambat) maxSeqTerlambat = currentSeqTerlambat;
    } else if (r.status_pagi === "HADIR") {
      currentSeqTerlambat = 0;
    }
  });

  let maxSeqBolos = 0;
  let currentSeqBolos = 0;
  stdRecords.forEach((r) => {
    if (r.status_akhir === "BOLOS") {
      currentSeqBolos++;
      if (currentSeqBolos > maxSeqBolos) maxSeqBolos = currentSeqBolos;
    } else if (r.status_akhir !== "") {
      currentSeqBolos = 0;
    }
  });

  const categories = [];
  if (totalAlpa >= 3) categories.push(`Akumulasi ${totalAlpa}x Alpa`);
  if (maxSeqTerlambat >= 3) categories.push(`3x Terlambat Berturut-turut`);
  if (maxSeqBolos >= 3) categories.push(`3x Bolos Berturut-turut`);

  return categories;
}

async function sendTLClassSummaryWA() {
  const selectedClass = document.getElementById("tl-filter-class").value;
  const schoolName = localStorage.getItem("SCHOOL_NAME") || "Sekolah";

  if (selectedClass === "ALL") {
    return alert("Pilih kelas tertentu terlebih dahulu pada filter kelas!");
  }

  const allHistory = await getMergedDeduplicatedAttendanceHistory();
  const tlStore = getLocalTLStatusList();
  const activeStudents = getScopedActiveStudentsSafe().filter((s) => s.kelas === selectedClass);

  if (activeStudents.length === 0) return alert(`Tidak ada siswa di kelas ${selectedClass}.`);

  const detectedStudents = activeStudents
    .map((std) => {
      const categories = evaluateStudentViolations(std, allHistory);
      if (categories.length === 0) return null;
      return {
        nama: std.nama,
        kategori: categories.join(", "),
        status: tlStore[std.id_siswa] ? "Sudah Ditindak" : "Perlu Penanganan"
      };
    })
    .filter(Boolean);

  if (detectedStudents.length === 0) return alert(`Selamat! Tidak ada siswa di kelas ${selectedClass} yang terdeteksi melanggar.`);

  let message = `Yth. Bapak/Ibu Wali Kelas *${selectedClass}*,\n\nBerikut daftar rekap tindak lanjut kedisiplinan siswa di kelas Anda:\n\n`;
  detectedStudents.forEach((item, index) => {
    message += `${index + 1}. *${item.nama}*\n   - Catatan: ${item.kategori}\n   - Status: ${item.status}\n\n`;
  });
  message += `Mohon untuk dapat dilakukan pembinaan atau koordinasi dengan orang tua siswa terkait. Terima kasih.\n\n_Salam Kedisiplinan ${schoolName}_`;

  window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank");
}

function getTLStorageKeySafe(npsn) {
  const cleanNpsn = String(npsn || getActiveNpsnSafe() || "default").trim();
  return `TL_STATUS_STORE_${cleanNpsn}`;
}

function getScopedTLStatusStore(npsn) {
  const scopedKey = getTLStorageKeySafe(npsn);
  try {
    const rawScoped = localStorage.getItem(scopedKey);
    if (rawScoped) {
      const parsed = JSON.parse(rawScoped);
      if (parsed && typeof parsed === "object") return parsed;
    }

    // Fallback baca kunci lama jika migrasi belum penuh
    const rawLegacy = localStorage.getItem("TL_STATUS_STORE");
    if (rawLegacy) {
      const parsedLegacy = JSON.parse(rawLegacy);
      if (parsedLegacy && typeof parsedLegacy === "object") return parsedLegacy;
    }
  } catch (_) {}

  if (typeof getLocalTLStatusList === "function") {
    try {
      const fallbackList = getLocalTLStatusList();
      if (fallbackList && typeof fallbackList === "object") return fallbackList;
    } catch (_) {}
  }
  return {};
}

function saveScopedTLStatusStore(npsn, storeObj) {
  const scopedKey = getTLStorageKeySafe(npsn);
  localStorage.setItem(scopedKey, JSON.stringify(storeObj || {}));
}

async function renderTindakLanjutView() {
  const container = document.getElementById("tindak-lanjut-list-container");
  const filterEl = document.getElementById("tl-filter-class");
  const selectedClassFilter = filterEl ? filterEl.value : "ALL";
  const npsn = String(getActiveNpsnSafe() || "").trim();
  const schoolId = typeof getActiveSchoolIdSafe === "function" ? getActiveSchoolIdSafe() : null;
  const d = new Date();
  const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  if (!container) return;
  container.innerHTML = `<div class="text-center py-6 text-xs text-gray-400 font-bold"><i class="fa-solid fa-spinner fa-spin mr-1"></i> Menganalisis riwayat absensi siswa...</div>`;

  if (navigator.onLine && npsn) {
    try {
      const { data: fullHistData, error: histError } = await supabaseClient
        .from("absensi_harian")
        .select("log_id, tanggal, id_siswa, siswa_id, nama, kelas, jam_pagi, status_pagi, jam_siang, status_siang, status_akhir, status_kehadiran, npsn, sekolah_id")
        .eq("npsn", npsn);

      if (histError) {
        console.warn("Gagal memuat riwayat absensi_harian:", histError.message);
      } else if (Array.isArray(fullHistData)) {
        fetchedAttendanceHistory = fullHistData.map((a) => {
          const tgl = formatCleanDateLocal(a.tanggal);
          const idS = String(a.id_siswa || a.siswa_id || "").trim();
          const logId = a.log_id || `${npsn}_${tgl}_${idS}`;
          const stAkhir = a.status_akhir || a.status_kehadiran || "HADIR";
          return {
            queue_id: String(logId),
            npsn: a.npsn || npsn,
            sekolah_id: a.sekolah_id || null,
            tanggal: tgl,
            id_siswa: idS,
            nama: a.nama || "",
            kelas: a.kelas || "",
            jam_pagi: a.jam_pagi || "",
            status_pagi: a.status_pagi || "",
            jam_siang: a.jam_siang || "",
            status_siang: a.status_siang || "",
            status_akhir: String(stAkhir).toUpperCase(),
            status_presensi: String(stAkhir).toUpperCase()
          };
        });
      }

      let tlQuery = supabaseClient
        .from("tindak_lanjut")
        .select("id_siswa, tanggal, catatan, kategori, npsn, sekolah_id, updated_at")
        .eq("npsn", npsn)
        .order("tanggal", { ascending: false });

      if (schoolId) {
        tlQuery = tlQuery.eq("sekolah_id", schoolId);
      }

      const { data: tlCloudData, error: tlError } = await tlQuery;

      if (tlError) {
        console.warn("Gagal memuat tindak_lanjut dari server:", tlError.message);
      } else if (Array.isArray(tlCloudData)) {
        const cloudStore = {};
        tlCloudData.forEach((row) => {
          const idS = String(row.id_siswa || "").trim();
          if (idS && !cloudStore[idS]) {
            cloudStore[idS] = {
              tanggal: row.tanggal || "",
              catatan: row.catatan || "",
              kategori: row.kategori || "",
              sekolah_id: row.sekolah_id || schoolId || null
            };
          }
        });
        saveScopedTLStatusStore(npsn, cloudStore);
      }
    } catch (e) {
      console.warn("Menggunakan cache lokal untuk Tindak Lanjut:", e);
    }
  }

  const allHistory = await getMergedDeduplicatedAttendanceHistory();
  const tlStore = getScopedTLStatusStore(npsn);
  const filteredByClassStudents = getScopedActiveStudentsSafe().filter(
    (s) => selectedClassFilter === "ALL" || s.kelas === selectedClassFilter
  );

  const detectedList = filteredByClassStudents
    .map((std) => {
      const studentId = String(std.id_siswa || "").trim();
      const savedInfo = tlStore[studentId] || null;
      const categories = evaluateStudentViolations(std, allHistory);

      if (categories.length === 0 && !savedInfo) return null;

      const displayCategory = categories.length > 0
        ? categories.join(", ")
        : (savedInfo && savedInfo.kategori ? savedInfo.kategori : "Riwayat Tindak Lanjut");

      return {
        student: { ...std, id_siswa: studentId },
        categories,
        categoryText: displayCategory,
        isDone: Boolean(savedInfo),
        savedInfo
      };
    })
    .filter(Boolean);

  const pendingItems = detectedList.filter((item) => !item.isDone);
  const doneItems = detectedList.filter((item) => item.isDone);

  const pendingEl = document.getElementById("tl-count-pending");
  const doneEl = document.getElementById("tl-count-done");
  if (pendingEl) pendingEl.innerText = pendingItems.length;
  if (doneEl) doneEl.innerText = doneItems.length;

  const activeItems = currentTLTab === "pending" ? pendingItems : doneItems;

  if (activeItems.length === 0) {
    container.innerHTML = `
      <div class="bg-white p-6 rounded-2xl border border-gray-200 text-center text-xs text-gray-500 space-y-1">
        <i class="fa-solid fa-circle-check text-2xl ${currentTLTab === "pending" ? "text-emerald-500" : "text-gray-300"}"></i>
        <p class="font-bold text-gray-700">${currentTLTab === "pending" ? "Tidak Ada Siswa Perlu Penanganan" : "Belum Ada Siswa Selesai Ditindak"}</p>
        <p class="text-[10px] text-gray-400">${currentTLTab === "pending" ? "Seluruh siswa aman dari kriteria pelanggaran." : "Siswa yang sudah ditindaklanjuti akan muncul di sini."}</p>
      </div>
    `;
    return;
  }

  container.innerHTML = activeItems.map((item) => {
    const std = item.student;
    const isDone = item.isDone;
    const info = item.savedInfo;

    const waBtnHtml = buildWaDeepLinkButtonSafe({
      npsn: std.npsn || npsn || "",
      id_siswa: std.id_siswa,
      nisn: std.nisn || "",
      nama: std.nama,
      kelas: std.kelas,
      tanggal: (info && info.tanggal) || todayStr,
      sesi: "TINDAK LANJUT",
      status_presensi: item.categoryText,
      catatan: (info && info.catatan) || ""
    }, "WA Wali");

    const safeNamaJs = String(std.nama || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    const safeKategoriJs = String(item.categoryText || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    const safeIdJs = String(std.id_siswa || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");

    return `
      <div class="bg-white p-3.5 rounded-2xl border ${isDone ? "border-emerald-200 bg-emerald-50/20" : "border-rose-200 shadow-sm"} space-y-2">
        <div class="flex items-start justify-between gap-2">
          <div>
            <h4 class="font-bold text-xs text-gray-900">${std.nama}</h4>
            <p class="text-[10px] text-gray-500">Kelas: <b>${std.kelas}</b> | ID: ${std.id_siswa}</p>
          </div>
          <span class="text-[9px] font-extrabold px-2 py-0.5 rounded-md ${isDone ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}">
            ${isDone ? "Sudah Ditindak" : "Perlu Penanganan"}
          </span>
        </div>

        <div class="p-2 rounded-xl text-xs font-semibold ${isDone ? "bg-emerald-50 text-emerald-900 border border-emerald-100" : "bg-rose-50 text-rose-900 border border-rose-100"}">
          <i class="fa-solid fa-triangle-exclamation text-[10px] mr-1"></i> ${isDone ? "Riwayat Kasus" : "Pelanggaran"}: ${item.categoryText}
        </div>

        ${isDone ? `
          <div class="bg-gray-50 p-2 rounded-xl text-[11px] text-gray-700 border border-gray-200 space-y-0.5">
            <p><b>Catatan Tindakan:</b> ${(info && info.catatan) || "-"}</p>
            <p class="text-[9px] text-gray-400">Ditangani tgl: ${(info && info.tanggal) || "-"}</p>
          </div>
        ` : ""}

        <div class="pt-1 flex justify-end items-center gap-2 border-t border-gray-100">
          ${waBtnHtml}
          ${!isDone ? `
            <button onclick="openTLActionModal('${safeIdJs}', '${safeNamaJs}', '${safeKategoriJs}')" class="px-3 py-1.5 bg-rose-600 text-white font-bold text-xs rounded-xl shadow-sm hover:bg-rose-700 active:scale-95 transition flex items-center gap-1.5">
              <i class="fa-solid fa-user-shield"></i> Tindak Lanjut
            </button>
          ` : `
            <button onclick="reopenTLStatus('${safeIdJs}')" class="px-3 py-1 bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[10px] rounded-lg hover:bg-amber-100 transition flex items-center gap-1">
              <i class="fa-solid fa-arrow-rotate-left"></i> Buka Kembali
            </button>
          `}
        </div>
      </div>
    `;
  }).join("");
}

function openTLActionModal(idSiswa, nama, kategoriText) {
  document.getElementById("tl-modal-id-siswa").value = String(idSiswa || "").trim();
  document.getElementById("tl-modal-nama").value = nama || "";
  document.getElementById("tl-modal-kategori-text").value = kategoriText || "";
  document.getElementById("tl-modal-catatan").value = "";
  document.getElementById("tl-action-modal").classList.remove("hidden");
}

function closeTLActionModal() {
  document.getElementById("tl-action-modal").classList.add("hidden");
}

async function confirmSaveTLAction() {
  const idSiswa = String(document.getElementById("tl-modal-id-siswa").value || "").trim();
  const catatan = String(document.getElementById("tl-modal-catatan").value || "").trim();
  const kategoriText = String(document.getElementById("tl-modal-kategori-text").value || "").trim();
  const npsn = String(getActiveNpsnSafe() || "").trim();
  const schoolId = typeof getActiveSchoolIdSafe === "function" ? getActiveSchoolIdSafe() : null;

  if (!idSiswa) return alert("ID siswa tidak valid!");
  if (!catatan) return alert("Isi catatan penanganan terlebih dahulu!");

  const d = new Date();
  const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const nowIso = new Date().toISOString();

  if (typeof saveLocalTLStatus === "function") {
    saveLocalTLStatus(idSiswa, {
      tanggal: todayStr,
      catatan,
      kategori: kategoriText
    });
  }

  const scopedStore = getScopedTLStatusStore(npsn);
  scopedStore[idSiswa] = {
    tanggal: todayStr,
    catatan,
    kategori: kategoriText,
    sekolah_id: schoolId || null
  };
  saveScopedTLStatusStore(npsn, scopedStore);

  if (navigator.onLine && npsn) {
    try {
      const payload = {
        npsn,
        sekolah_id: schoolId || null,
        id_siswa: idSiswa,
        tanggal: todayStr,
        catatan,
        kategori: kategoriText,
        updated_at: nowIso
      };

      const { error } = await supabaseClient
        .from("tindak_lanjut")
        .upsert([payload], { onConflict: "npsn,id_siswa" });

      if (error) {
        alert("Tersimpan di HP, tetapi GAGAL masuk ke database Supabase: " + error.message);
      } else {
        alert("Catatan tindak lanjut berhasil disimpan ke Database Server!");
      }
    } catch (e) {
      alert("Catatan tindak lanjut tersimpan secara lokal.");
    }
  } else {
    alert("Perangkat offline atau NPSN belum diset. Catatan tindak lanjut tersimpan di HP ini.");
  }

  closeTLActionModal();
  renderTindakLanjutView();
}

async function reopenTLStatus(idSiswa) {
  const cleanId = String(idSiswa || "").trim();
  const npsn = String(getActiveNpsnSafe() || "").trim();
  const schoolId = typeof getActiveSchoolIdSafe === "function" ? getActiveSchoolIdSafe() : null;

  if (!cleanId) return;

  if (confirm("Yakin ingin membatalkan status penanganan dan mengembalikan ke daftar 'Perlu Penanganan'?")) {
    if (typeof removeLocalTLStatus === "function") {
      removeLocalTLStatus(cleanId);
    }

    const scopedStore = getScopedTLStatusStore(npsn);
    delete scopedStore[cleanId];
    saveScopedTLStatusStore(npsn, scopedStore);

    if (navigator.onLine && npsn) {
      try {
        let delQuery = supabaseClient
          .from("tindak_lanjut")
          .delete()
          .eq("npsn", npsn)
          .eq("id_siswa", cleanId);

        if (schoolId) {
          delQuery = delQuery.eq("sekolah_id", schoolId);
        }

        const { error } = await delQuery;

        if (error) {
          alert("Status lokal dibuka kembali, tetapi GAGAL menghapus di server: " + error.message);
        }
      } catch (e) {
        console.error("Gagal menghapus tindak_lanjut dari server:", e);
      }
    }

    renderTindakLanjutView();
  }
}

    renderTindakLanjutView();
  }
}
