(function () {
  "use strict";

  function getTLNpsnSafe() {
    if (typeof getActiveNpsnSafe === "function") {
      return String(getActiveNpsnSafe() || "").trim();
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

  function getTLSchoolIdSafe() {
    if (typeof getActiveSchoolIdSafe === "function") {
      return getActiveSchoolIdSafe();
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

  function normalizeTLStudentId(idSiswa) {
    return String(idSiswa || "").trim();
  }

  function normalizeTLDateStr(val) {
    if (!val) return "";
    if (typeof formatCleanDateLocal === "function") {
      const cleaned = formatCleanDateLocal(val);
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(cleaned || ""))) return String(cleaned);
    }
    const raw = String(val).trim();
    const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : raw;
  }

  function getTLTodayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function escapeJsSingleQuote(val) {
    return String(val || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  }

  function getHolidayDateSetSafe() {
    const dates = new Set();
    const addEntry = (item) => {
      if (!item) return;
      if (typeof item === "string") {
        const clean = normalizeTLDateStr(item);
        if (clean) dates.add(clean);
        return;
      }
      if (typeof item === "object") {
        const start = normalizeTLDateStr(
          item.tanggal || item.date || item.tgl_mulai || item.start_date || item.mulai || ""
        );
        const end = normalizeTLDateStr(
          item.tgl_selesai || item.end_date || item.selesai || start
        );
        if (!start) return;
        const startDt = new Date(`${start}T12:00:00`);
        const endDt = new Date(`${end || start}T12:00:00`);
        if (Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime())) {
          dates.add(start);
          return;
        }
        const cur = new Date(startDt);
        let guard = 0;
        while (cur <= endDt && guard < 366) {
          const y = cur.getFullYear();
          const m = String(cur.getMonth() + 1).padStart(2, "0");
          const d = String(cur.getDate()).padStart(2, "0");
          dates.add(`${y}-${m}-${d}`);
          cur.setDate(cur.getDate() + 1);
          guard++;
        }
      }
    };

    const globalsToCheck = [
      typeof holidayDates !== "undefined" ? holidayDates : null,
      typeof HOLIDAY_DATES !== "undefined" ? HOLIDAY_DATES : null,
      typeof cachedHolidays !== "undefined" ? cachedHolidays : null,
      typeof serverHolidays !== "undefined" ? serverHolidays : null
    ];

    globalsToCheck.forEach((src) => {
      if (Array.isArray(src)) src.forEach(addEntry);
    });

    const npsn = getTLNpsnSafe();
    const storageKeys = [
      npsn ? `SERVER_HOLIDAYS_${npsn}` : "",
      npsn ? `SCHOOL_HOLIDAYS_${npsn}` : "",
      npsn ? `HOLIDAY_DATES_${npsn}` : "",
      "SCHOOL_HOLIDAYS",
      "HOLIDAY_DATES",
      "EDUMARKET_HOLIDAYS"
    ].filter(Boolean);

    storageKeys.forEach((key) => {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) parsed.forEach(addEntry);
      } catch (_) {}
    });

    return dates;
  }

  function isNonSchoolDayForTL(dateStr) {
    const cleanDate = normalizeTLDateStr(dateStr);
    if (!cleanDate) return false;

    const dt = new Date(`${cleanDate}T12:00:00`);
    if (!Number.isNaN(dt.getTime()) && dt.getDay() === 0) {
      return true;
    }

    if (typeof isHolidayDate === "function") {
      try {
        if (isHolidayDate(cleanDate)) return true;
      } catch (_) {}
    }

    return getHolidayDateSetSafe().has(cleanDate);
  }

  function getTLStorageKeySafe(npsn) {
    const cleanNpsn = String(npsn || getTLNpsnSafe() || "default").trim();
    return `TL_STATUS_STORE_${cleanNpsn}`;
  }

  function getScopedTLStatusStore(npsn) {
    const cleanNpsn = String(npsn || getTLNpsnSafe() || "").trim();
    const scopedKey = getTLStorageKeySafe(cleanNpsn);

    try {
      const rawScoped = localStorage.getItem(scopedKey);
      if (rawScoped) {
        const parsed = JSON.parse(rawScoped);
        if (parsed && typeof parsed === "object") {
          const normalized = {};
          Object.entries(parsed).forEach(([k, v]) => {
            const cleanKey = normalizeTLStudentId(k);
            if (cleanKey && v && typeof v === "object") {
              normalized[cleanKey] = v;
            }
          });
          return normalized;
        }
      }
    } catch (_) {}

    try {
      const rawLegacy = localStorage.getItem("TL_STATUS_STORE");
      if (rawLegacy) {
        const parsedLegacy = JSON.parse(rawLegacy);
        if (parsedLegacy && typeof parsedLegacy === "object") {
          const migrated = {};
          Object.entries(parsedLegacy).forEach(([k, v]) => {
            const cleanKey = normalizeTLStudentId(k);
            if (!cleanKey || !v || typeof v !== "object") return;
            const rowNpsn = String(v.npsn || "").trim();
            if (!cleanNpsn || !rowNpsn || rowNpsn === cleanNpsn) {
              migrated[cleanKey] = v;
            }
          });
          return migrated;
        }
      }
    } catch (_) {}

    return {};
  }

  function saveScopedTLStatusStore(npsn, storeObj) {
    const scopedKey = getTLStorageKeySafe(npsn);
    const cleanObj = {};
    if (storeObj && typeof storeObj === "object") {
      Object.entries(storeObj).forEach(([k, v]) => {
        const cleanKey = normalizeTLStudentId(k);
        if (cleanKey && v && typeof v === "object") {
          cleanObj[cleanKey] = v;
        }
      });
    }
    localStorage.setItem(scopedKey, JSON.stringify(cleanObj));
  }

  function findTLStoreEntry(store, idSiswa) {
    if (!store || typeof store !== "object") return null;
    const target = normalizeTLStudentId(idSiswa).toUpperCase();
    if (!target) return null;
    if (store[idSiswa]) return store[idSiswa];
    const matchKey = Object.keys(store).find((k) => normalizeTLStudentId(k).toUpperCase() === target);
    return matchKey ? store[matchKey] : null;
  }

  function getLocalTLStatusList() {
    return getScopedTLStatusStore(getTLNpsnSafe());
  }

  function saveLocalTLStatus(idSiswa, dataObj) {
    const cleanId = normalizeTLStudentId(idSiswa);
    if (!cleanId) return;
    const npsn = getTLNpsnSafe();
    const store = getScopedTLStatusStore(npsn);
    store[cleanId] = {
      ...(dataObj && typeof dataObj === "object" ? dataObj : {}),
      npsn: npsn || (dataObj && dataObj.npsn) || ""
    };
    saveScopedTLStatusStore(npsn, store);
  }

  function removeLocalTLStatus(idSiswa) {
    const cleanId = normalizeTLStudentId(idSiswa);
    if (!cleanId) return;
    const npsn = getTLNpsnSafe();
    const store = getScopedTLStatusStore(npsn);
    const targetUpper = cleanId.toUpperCase();
    Object.keys(store).forEach((k) => {
      if (normalizeTLStudentId(k).toUpperCase() === targetUpper) {
        delete store[k];
      }
    });
    saveScopedTLStatusStore(npsn, store);
  }

  function switchTLTab(tabName) {
    currentTLTab = tabName;
    const btnPending = document.getElementById("tl-tab-btn-pending");
    const btnDone = document.getElementById("tl-tab-btn-done");

    if (btnPending && btnDone) {
      if (tabName === "pending") {
        btnPending.className = "flex-1 py-1.5 rounded-lg bg-white text-rose-700 shadow-sm transition";
        btnDone.className = "flex-1 py-1.5 rounded-lg text-gray-600 transition";
      } else {
        btnDone.className = "flex-1 py-1.5 rounded-lg bg-white text-emerald-700 shadow-sm transition";
        btnPending.className = "flex-1 py-1.5 rounded-lg text-gray-600 transition";
      }
    }
    renderTindakLanjutView();
  }

  async function getMergedDeduplicatedAttendanceHistory() {
    const localHist = typeof getAllLocalHistoryFromDB === "function" ? await getAllLocalHistoryFromDB() : [];
    const queueHist = typeof getAllQueueFromDB === "function" ? await getAllQueueFromDB() : [];
    const histArr = Array.isArray(fetchedAttendanceHistory) ? fetchedAttendanceHistory : [];
    const todayArr = Array.isArray(fetchedTodayAttendance) ? fetchedTodayAttendance : [];

    const combined = [...histArr, ...todayArr, ...localHist, ...queueHist].filter((r) =>
      typeof isRecordInActiveSchoolScopeSafe === "function" ? isRecordInActiveSchoolScopeSafe(r) : true
    );

    const uniqueMap = new Map();
    combined.forEach((r) => {
      const tgl = normalizeTLDateStr(r.tanggal || r.TANGGAL);
      const idS = String(r.id_siswa || r.siswa_id || r.ID_SISWA || "").trim().toUpperCase();
      if (tgl && idS) {
        uniqueMap.set(`${tgl}_${idS}`, {
          ...r,
          tanggal: tgl,
          id_siswa: idS,
          status_pagi: String(r.status_pagi || r.STATUS_PAGI || "").trim().toUpperCase(),
          status_siang: String(r.status_siang || r.STATUS_SIANG || "").trim().toUpperCase(),
          status_akhir: String(
            r.status_akhir || r.STATUS_AKHIR || r.status_kehadiran || r.status_presensi || ""
          )
            .trim()
            .toUpperCase()
        });
      }
    });

    return Array.from(uniqueMap.values());
  }

  function evaluateStudentViolations(std, allUniqueHistory) {
    const idS = String((std && std.id_siswa) || "").trim().toUpperCase();
    const stdRecords = (Array.isArray(allUniqueHistory) ? allUniqueHistory : [])
      .filter((r) => String(r.id_siswa || "").trim().toUpperCase() === idS)
      .sort((a, b) => String(normalizeTLDateStr(a.tanggal)).localeCompare(String(normalizeTLDateStr(b.tanggal))));

    const effectiveRecords = stdRecords.filter((r) => {
      const tgl = normalizeTLDateStr(r.tanggal);
      const stAkhir = String(r.status_akhir || "").trim().toUpperCase();
      if (stAkhir === "LIBUR") return false;
      return !isNonSchoolDayForTL(tgl);
    });

    // Akumulasi ALPA + BOLOS berdasarkan status_akhir
    let totalAlpaBolos = 0;
    effectiveRecords.forEach((r) => {
      const stAkhir = String(r.status_akhir || "").trim().toUpperCase();
      if (stAkhir === "ALPA" || stAkhir === "BOLOS") totalAlpaBolos++;
    });

    // Streak TERLAMBAT berturut-turut berdasarkan status_pagi
    let maxSeqTerlambat = 0;
    let currentSeqTerlambat = 0;
    effectiveRecords.forEach((r) => {
      const stPagi = String(r.status_pagi || "").trim().toUpperCase();
      const stAkhir = String(r.status_akhir || "").trim().toUpperCase();
      const isLate = stPagi === "TERLAMBAT" || (!stPagi && stAkhir === "TERLAMBAT");

      if (isLate) {
        currentSeqTerlambat++;
        if (currentSeqTerlambat > maxSeqTerlambat) maxSeqTerlambat = currentSeqTerlambat;
      } else {
        currentSeqTerlambat = 0;
      }
    });

    const categories = [];
    if (totalAlpaBolos >= 3) categories.push(`Akumulasi ${totalAlpaBolos}x Alpa/Bolos`);
    if (maxSeqTerlambat >= 3) categories.push(`${maxSeqTerlambat}x Terlambat Berturut-turut`);

    return categories;
  }

  async function fetchEvaluasiTindakLanjutRPC(npsn, minAccum = 3, minStreak = 3) {
    if (!navigator.onLine || !npsn || typeof supabaseClient === "undefined" || !supabaseClient) {
      return null;
    }

    try {
      const { data, error } = await supabaseClient.rpc("evaluasi_tindak_lanjut", {
        p_npsn: npsn,
        p_batas_akumulasi: minAccum,
        p_batas_streak_terlambat: minStreak
      });

      if (error) {
        console.warn("RPC evaluasi_tindak_lanjut gagal, fallback lokal:", error.message);
        return null;
      }

      if (!Array.isArray(data)) return null;

      const map = new Map();
      data.forEach((row) => {
        const key = normalizeTLStudentId(row.id_siswa || row.siswa_id).toUpperCase();
        if (!key) return;
        const totalAlpaBolos = Number(row.total_alpa_bolos || 0);
        const streakTerlambat = Number(row.streak_terlambat_pagi || 0);
        const categories = [];
        if (row.memenuhi_alpa_bolos || totalAlpaBolos >= minAccum) {
          categories.push(`Akumulasi ${totalAlpaBolos}x Alpa/Bolos`);
        }
        if (row.memenuhi_terlambat_berturut || streakTerlambat >= minStreak) {
          categories.push(`${streakTerlambat}x Terlambat Berturut-turut`);
        }
        map.set(key, {
          categories,
          ringkasan_alasan: String(row.ringkasan_alasan || "").trim()
        });
      });

      return map;
    } catch (err) {
      console.warn("Error jaringan saat panggil evaluasi_tindak_lanjut:", err);
      return null;
    }
  }

  function buildViolationBadgesHtml(categories = []) {
    return (Array.isArray(categories) ? categories : [])
      .map((cat) => {
        const isLate = /terlambat/i.test(cat);
        const cls = isLate
          ? "bg-amber-100 text-amber-900 border-amber-300"
          : "bg-rose-100 text-rose-800 border-rose-200";
        return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${cls}">${cat}</span>`;
      })
      .join(" ");
  }

  async function renderTindakLanjutView() {
    const container = document.getElementById("tindak-lanjut-list-container");
    if (!container) return;

    const filterEl = document.getElementById("tl-filter-class");
    const selectedClassFilter = filterEl ? filterEl.value : "ALL";
    const npsn = getTLNpsnSafe();
    const schoolId = getTLSchoolIdSafe();
    const todayStr = getTLTodayStr();

    container.innerHTML = `<div class="text-center py-6 text-xs text-gray-400 font-bold"><i class="fa-solid fa-spinner fa-spin mr-1"></i> Menganalisis riwayat absensi siswa...</div>`;

    let rpcMap = null;
    const prevLocalStore = getScopedTLStatusStore(npsn);

    if (navigator.onLine && npsn && typeof supabaseClient !== "undefined" && supabaseClient) {
      try {
        if (typeof syncServerHolidayDatesSafe === "function") {
          await syncServerHolidayDatesSafe();
        }

        rpcMap = await fetchEvaluasiTindakLanjutRPC(npsn, 3, 3);

        const { data: fullHistData, error: histError } = await supabaseClient
          .from("absensi_harian")
          .select("log_id, tanggal, id_siswa, siswa_id, nama, kelas, jam_pagi, status_pagi, jam_siang, status_siang, status_akhir, status_kehadiran, npsn, sekolah_id")
          .eq("npsn", npsn);

        if (histError) {
          console.warn("Gagal memuat riwayat absensi_harian:", histError.message);
        } else if (Array.isArray(fullHistData)) {
          fetchedAttendanceHistory = fullHistData.map((a) => {
            const tgl = normalizeTLDateStr(a.tanggal);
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

        const { data: tlCloudData, error: tlError } = await supabaseClient
          .from("tindak_lanjut")
          .select("id_siswa, tanggal, catatan, kategori, npsn, sekolah_id, updated_at")
          .eq("npsn", npsn)
          .order("tanggal", { ascending: false });

        if (tlError) {
          console.warn("Gagal memuat tindak_lanjut dari server:", tlError.message);
        } else if (Array.isArray(tlCloudData)) {
          const mergedStore = { ...prevLocalStore };
          tlCloudData.forEach((row) => {
            if (schoolId && row.sekolah_id && String(row.sekolah_id) !== String(schoolId)) {
              return;
            }
            const idS = normalizeTLStudentId(row.id_siswa);
            if (!idS) return;
            const existingLocal = findTLStoreEntry(mergedStore, idS);
            const cloudTime = row.updated_at ? Date.parse(row.updated_at) : 0;
            const localTime = existingLocal && existingLocal.updated_at ? Date.parse(existingLocal.updated_at) : 0;

            if (!existingLocal || cloudTime >= localTime) {
              mergedStore[idS] = {
                tanggal: row.tanggal || "",
                catatan: row.catatan || "",
                kategori: row.kategori || "",
                npsn: row.npsn || npsn,
                sekolah_id: row.sekolah_id || schoolId || null,
                updated_at: row.updated_at || ""
              };
            }
          });
          saveScopedTLStatusStore(npsn, mergedStore);
        }
      } catch (e) {
        console.warn("Menggunakan cache lokal untuk Tindak Lanjut:", e);
      }
    }

    const allHistory = await getMergedDeduplicatedAttendanceHistory();
    const tlStore = getScopedTLStatusStore(npsn);
    const scopedStudents = typeof getScopedActiveStudentsSafe === "function"
      ? getScopedActiveStudentsSafe()
      : (Array.isArray(cachedStudents) ? cachedStudents : []);

    const filteredByClassStudents = scopedStudents.filter(
      (s) => selectedClassFilter === "ALL" || s.kelas === selectedClassFilter
    );

    const detectedList = filteredByClassStudents
      .map((std) => {
        const studentId = normalizeTLStudentId(std.id_siswa);
        const savedInfo = findTLStoreEntry(tlStore, studentId);
        const rpcHit = rpcMap ? rpcMap.get(studentId.toUpperCase()) : null;
        const categories = rpcHit && rpcHit.categories.length > 0
          ? rpcHit.categories
          : evaluateStudentViolations(std, allHistory);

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

    const activeTab = typeof currentTLTab !== "undefined" ? currentTLTab : "pending";
    const activeItems = activeTab === "pending" ? pendingItems : doneItems;

    if (activeItems.length === 0) {
      container.innerHTML = `
        <div class="bg-white p-6 rounded-2xl border border-gray-200 text-center text-xs text-gray-500 space-y-1">
          <i class="fa-solid fa-circle-check text-2xl ${activeTab === "pending" ? "text-emerald-500" : "text-gray-300"}"></i>
          <p class="font-bold text-gray-700">${activeTab === "pending" ? "Tidak Ada Siswa Perlu Penanganan" : "Belum Ada Siswa Selesai Ditindak"}</p>
          <p class="text-[10px] text-gray-400">${activeTab === "pending" ? "Seluruh siswa aman dari kriteria pelanggaran." : "Siswa yang sudah ditindaklanjuti akan muncul di sini."}</p>
        </div>
      `;
      return;
    }

    container.innerHTML = activeItems
      .map((item) => {
        const std = item.student;
        const isDone = item.isDone;
        const info = item.savedInfo;

        const waBtnHtml = typeof buildWaDeepLinkButtonSafe === "function"
          ? buildWaDeepLinkButtonSafe(
              {
                npsn: std.npsn || npsn || "",
                id_siswa: std.id_siswa,
                nisn: std.nisn || "",
                nama: std.nama,
                kelas: std.kelas,
                tanggal: (info && info.tanggal) || todayStr,
                sesi: "TINDAK LANJUT",
                status_presensi: item.categoryText,
                catatan: (info && info.catatan) || ""
              },
              "WA Wali"
            )
          : "";

        const safeIdJs = escapeJsSingleQuote(std.id_siswa);
        const safeNamaJs = escapeJsSingleQuote(std.nama);
        const safeKategoriJs = escapeJsSingleQuote(item.categoryText);
        const badgesHtml = item.categories.length > 0 ? buildViolationBadgesHtml(item.categories) : "";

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

            <div class="p-2 rounded-xl text-xs font-semibold ${isDone ? "bg-emerald-50 text-emerald-900 border border-emerald-100" : "bg-rose-50 text-rose-900 border border-rose-100"} space-y-1">
              <div><i class="fa-solid fa-triangle-exclamation text-[10px] mr-1"></i> ${isDone ? "Riwayat Kasus" : "Pelanggaran"}: ${item.categoryText}</div>
              ${badgesHtml ? `<div class="flex flex-wrap gap-1">${badgesHtml}</div>` : ""}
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
      })
      .join("");
  }

  function openTLActionModal(idSiswa, nama, kategoriText) {
    const idEl = document.getElementById("tl-modal-id-siswa");
    const nameEl = document.getElementById("tl-modal-nama");
    const catEl = document.getElementById("tl-modal-kategori-text");
    const noteEl = document.getElementById("tl-modal-catatan");
    const modalEl = document.getElementById("tl-action-modal");

    if (idEl) idEl.value = normalizeTLStudentId(idSiswa);
    if (nameEl) nameEl.value = nama || "";
    if (catEl) catEl.value = kategoriText || "";
    if (noteEl) noteEl.value = "";
    if (modalEl) modalEl.classList.remove("hidden");
  }

  function closeTLActionModal() {
    const modalEl = document.getElementById("tl-action-modal");
    if (modalEl) modalEl.classList.add("hidden");
  }

  async function confirmSaveTLAction() {
    const idEl = document.getElementById("tl-modal-id-siswa");
    const noteEl = document.getElementById("tl-modal-catatan");
    const catEl = document.getElementById("tl-modal-kategori-text");

    const idSiswa = normalizeTLStudentId(idEl ? idEl.value : "");
    const catatan = String(noteEl ? noteEl.value : "").trim();
    const kategoriText = String(catEl ? catEl.value : "").trim();
    const npsn = getTLNpsnSafe();
    const schoolId = getTLSchoolIdSafe();

    if (!idSiswa) return alert("ID siswa tidak valid!");
    if (!catatan) return alert("Isi catatan penanganan terlebih dahulu!");

    const todayStr = getTLTodayStr();
    const nowIso = new Date().toISOString();

    saveLocalTLStatus(idSiswa, {
      tanggal: todayStr,
      catatan,
      kategori: kategoriText,
      sekolah_id: schoolId || null,
      updated_at: nowIso
    });

    if (navigator.onLine && npsn && typeof supabaseClient !== "undefined" && supabaseClient) {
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
    const cleanId = normalizeTLStudentId(idSiswa);
    const npsn = getTLNpsnSafe();

    if (!cleanId) return;

    if (confirm("Yakin ingin membatalkan status penanganan dan mengembalikan ke daftar 'Perlu Penanganan'?")) {
      removeLocalTLStatus(cleanId);

      if (navigator.onLine && npsn && typeof supabaseClient !== "undefined" && supabaseClient) {
        try {
          const { error } = await supabaseClient
            .from("tindak_lanjut")
            .delete()
            .eq("npsn", npsn)
            .eq("id_siswa", cleanId);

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

  async function sendTLClassSummaryWA() {
    const filterEl = document.getElementById("tl-filter-class");
    const selectedClass = filterEl ? filterEl.value : "ALL";
    const schoolName = localStorage.getItem("SCHOOL_NAME") || "Sekolah";
    const npsn = getTLNpsnSafe();

    if (selectedClass === "ALL") {
      return alert("Pilih kelas tertentu terlebih dahulu pada filter kelas!");
    }

    const rpcMap = await fetchEvaluasiTindakLanjutRPC(npsn, 3, 3);
    const allHistory = await getMergedDeduplicatedAttendanceHistory();
    const tlStore = getScopedTLStatusStore(npsn);
    const scopedStudents = typeof getScopedActiveStudentsSafe === "function"
      ? getScopedActiveStudentsSafe()
      : (Array.isArray(cachedStudents) ? cachedStudents : []);
    const activeStudents = scopedStudents.filter((s) => s.kelas === selectedClass);

    if (activeStudents.length === 0) {
      return alert(`Tidak ada siswa di kelas ${selectedClass}.`);
    }

    const detectedStudents = activeStudents
      .map((std) => {
        const cleanId = normalizeTLStudentId(std.id_siswa);
        const rpcHit = rpcMap ? rpcMap.get(cleanId.toUpperCase()) : null;
        const categories = rpcHit && rpcHit.categories.length > 0
          ? rpcHit.categories
          : evaluateStudentViolations(std, allHistory);
        if (categories.length === 0) return null;
        return {
          nama: std.nama,
          kategori: categories.join(", "),
          status: findTLStoreEntry(tlStore, cleanId) ? "Sudah Ditindak" : "Perlu Penanganan"
        };
      })
      .filter(Boolean);

    if (detectedStudents.length === 0) {
      return alert(`Selamat! Tidak ada siswa di kelas ${selectedClass} yang terdeteksi melanggar.`);
    }

    let message = `Yth. Bapak/Ibu Wali Kelas *${selectedClass}*,\n\nBerikut daftar rekap tindak lanjut kedisiplinan siswa di kelas Anda:\n\n`;
    detectedStudents.forEach((item, index) => {
      message += `${index + 1}. *${item.nama}*\n   - Catatan: ${item.kategori}\n   - Status: ${item.status}\n\n`;
    });
    message += `Mohon untuk dapat dilakukan pembinaan atau koordinasi dengan orang tua siswa terkait. Terima kasih.\n\n_Salam Kedisiplinan ${schoolName}_`;

    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank");
  }

  window.isNonSchoolDayForTL = isNonSchoolDayForTL;
  window.getTLStorageKeySafe = getTLStorageKeySafe;
  window.getScopedTLStatusStore = getScopedTLStatusStore;
  window.saveScopedTLStatusStore = saveScopedTLStatusStore;
  window.getLocalTLStatusList = getLocalTLStatusList;
  window.saveLocalTLStatus = saveLocalTLStatus;
  window.removeLocalTLStatus = removeLocalTLStatus;
  window.switchTLTab = switchTLTab;
  window.getMergedDeduplicatedAttendanceHistory = getMergedDeduplicatedAttendanceHistory;
  window.evaluateStudentViolations = evaluateStudentViolations;
  window.renderTindakLanjutView = renderTindakLanjutView;
  window.openTLActionModal = openTLActionModal;
  window.closeTLActionModal = closeTLActionModal;
  window.confirmSaveTLAction = confirmSaveTLAction;
  window.reopenTLStatus = reopenTLStatus;
  window.sendTLClassSummaryWA = sendTLClassSummaryWA;
})();
