let __syncQueueInFlight = null;

async function resolveSchoolProfileByNpsn() {
  const ctx = resolveActiveSchoolContext();
  ACTIVE_NPSN = ctx.npsn;
  ACTIVE_SCHOOL_ID = ctx.sekolahId;

  if (!ACTIVE_NPSN && ACTIVE_SCHOOL_ID && navigator.onLine) {
    const { data: byId } = await supabaseClient
      .from("sekolah")
      .select("id, npsn, nama_sekolah, jenjang")
      .eq("id", ACTIVE_SCHOOL_ID)
      .maybeSingle();

    if (byId && byId.npsn) {
      ACTIVE_NPSN = String(byId.npsn).trim();
      ACTIVE_SCHOOL_ID = String(byId.id).trim();
      localStorage.setItem("SCHOOL_NPSN", ACTIVE_NPSN);
      localStorage.setItem("EDUMARKET_NPSN", ACTIVE_NPSN);
      localStorage.setItem("SCHOOL_ID", ACTIVE_SCHOOL_ID);
      localStorage.setItem("EDUMARKET_SCHOOL_ID", ACTIVE_SCHOOL_ID);
      if (byId.nama_sekolah) {
        localStorage.setItem("SCHOOL_NAME", byId.nama_sekolah);
        localStorage.setItem("EDUMARKET_SCHOOL_NAME", byId.nama_sekolah);
      }
    }
  }

  return {
    npsn: ACTIVE_NPSN,
    sekolahId: ACTIVE_SCHOOL_ID
  };
}

// Selaras dengan CHECK constraint: HADIR, ALPA, TERLAMBAT, SAKIT, IZIN, BOLOS
function normalizeStatusKehadiranCheck(rawStatus) {
  const clean = String(rawStatus || "").trim().toUpperCase();
  if (clean === "TERLAMBAT" || clean === "TELAT") return "TERLAMBAT";
  if (clean === "BOLOS") return "BOLOS";
  if (clean === "IZIN" || clean === "I") return "IZIN";
  if (clean === "SAKIT" || clean === "S") return "SAKIT";
  if (clean === "ALPHA" || clean === "ALPA" || clean === "A" || clean === "BELUM") return "ALPA";
  if (clean === "KEGIATAN" || clean === "KEG" || clean === "HADIR" || clean === "H") return "HADIR";
  return "HADIR";
}

function normalizePhoneForSync(rawPhone) {
  let digits = String(rawPhone ?? "").replace(/\.0$/, "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  else if (digits.startsWith("8")) digits = "62" + digits;
  return digits.length >= 10 ? digits : "";
}

function normalizeJkForSync(student, dapodikObj = {}) {
  if (typeof normalizeGenderLP === "function") {
    const normalized = normalizeGenderLP({ ...student, dapodik_data: dapodikObj });
    if (normalized) return normalized;
  }

  const raw = String(
    (student && (student.jk || student.jenis_kelamin || student.gender)) ||
      dapodikObj["JK"] ||
      dapodikObj["Jenis Kelamin"] ||
      ""
  )
    .trim()
    .toLowerCase();

  if (["l", "lk", "laki-laki", "laki", "male", "m"].includes(raw)) return "L";
  if (["p", "pr", "perempuan", "wanita", "female", "f"].includes(raw)) return "P";
  return "";
}

async function resolveSiswaUuidMapForSync(npsn, schoolId, queueData) {
  const map = new Map();
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const cleanNpsn = String(npsn || "").replace(/\s+/g, "").trim();
  const cleanSchoolId = String(schoolId || "").replace(/\s+/g, "").trim();

  const registerKeys = (row, uuidVal) => {
    if (!row || typeof row !== "object") return;
    const rowNpsn = String(row.npsn || "").replace(/\s+/g, "").trim();
    if (cleanNpsn && rowNpsn && rowNpsn !== cleanNpsn) return;

    const cleanUuid = String(uuidVal || "").trim();
    if (!cleanUuid || !uuidRegex.test(cleanUuid)) return;
    [row.id_siswa, row.kode_qr, row.qr_code_key, row.nisn, row.nipd, row.nis].forEach((k) => {
      const key = String(k || "").trim().toUpperCase();
      if (key && !map.has(key)) {
        map.set(key, cleanUuid);
      }
    });
  };

  if (typeof cachedStudents !== "undefined" && Array.isArray(cachedStudents)) {
    cachedStudents.forEach((st) => {
      if (!st) return;
      registerKeys(st, st.db_id || st.siswa_id || st.uuid || st.id);
    });
  }

  if (typeof db !== "undefined" && db) {
    try {
      const localStudents = await new Promise((resolve) => {
        const tx = db.transaction("students", "readonly");
        tx.objectStore("students").getAll().onsuccess = (e) => resolve(e.target.result || []);
      });
      localStudents.forEach((st) => {
        if (!st) return;
        registerKeys(st, st.db_id || st.siswa_id || st.uuid || st.id);
      });
    } catch (_) {}
  }

  if (typeof supabaseClient !== "undefined" && supabaseClient) {
    try {
      let q = supabaseClient
        .from("siswa")
        .select("id, id_siswa, kode_qr, qr_code_key, nisn, nipd, nis, npsn, sekolah_id");
      if (cleanNpsn) q = q.eq("npsn", cleanNpsn);
      else if (cleanSchoolId) q = q.eq("sekolah_id", cleanSchoolId);

      const { data, error } = await q;
      if (!error && Array.isArray(data)) {
        data.forEach((row) => registerKeys(row, row.id));
      }
    } catch (_) {}
  }

  (queueData || []).forEach((q) => {
    if (!q || !q.siswa_id || !uuidRegex.test(String(q.siswa_id).trim())) return;
    const qNpsn = String(q.npsn || "").replace(/\s+/g, "").trim();
    if (cleanNpsn && qNpsn && qNpsn !== cleanNpsn) return;
    const k = String(q.id_siswa || "").trim().toUpperCase();
    if (k && !map.has(k)) map.set(k, String(q.siswa_id).trim());
  });

  return map;
}

async function autoDownloadMasterStudents(targetDateStr) {
  if (!navigator.onLine) {
    if (typeof loadLocalHistoryToMemory === "function") loadLocalHistoryToMemory();
    return;
  }

  const schoolCtx = await resolveSchoolProfileByNpsn();
  if (!schoolCtx.npsn) {
    if (typeof loadLocalHistoryToMemory === "function") loadLocalHistoryToMemory();
    return;
  }

  if (!targetDateStr) {
    const d = new Date();
    const realToday = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const monDate = document.getElementById("monitoring-date-filter") ? document.getElementById("monitoring-date-filter").value : "";
    const dashDate = document.getElementById("dashboard-date-filter") ? document.getElementById("dashboard-date-filter").value : "";
    targetDateStr = formatCleanDateLocal(monDate || dashDate || realToday);
  } else {
    targetDateStr = formatCleanDateLocal(targetDateStr);
  }

  try {
    const { data: studentsData } = await supabaseClient
      .from("siswa")
      .select("id, id_siswa, nis, nisn, nama_lengkap, nama, kelas, jk, ttl, no_hp, no_wa_ortu, dapodik_data, status, status_aktif, npsn, kode_aktivasi")
      .eq("npsn", schoolCtx.npsn);

    const { data: allAttendanceData } = await supabaseClient
      .from("absensi_harian")
      .select("id, log_id, tanggal, siswa_id, id_siswa, nama, kelas, jam_pagi, status_pagi, jam_siang, status_siang, status_akhir, status_kehadiran, npsn")
      .eq("npsn", schoolCtx.npsn);

    const { data: tlData } = await supabaseClient
      .from("tindak_lanjut")
      .select("id_siswa, tanggal, catatan, kategori, npsn, sekolah_id, updated_at")
      .eq("npsn", schoolCtx.npsn);

    const { data: timeData } = await supabaseClient
      .from("pengaturan_waktu")
      .select("kunci_waktu, nilai, npsn")
      .eq("npsn", schoolCtx.npsn);

    if (timeData && Array.isArray(timeData) && timeData.length > 0) {
      const timeObj = {};
      timeData.forEach((t) => {
        const k = t.kunci_waktu || t.KUNCI_WAKTU;
        const v = t.nilai || t.NILAI;
        if (k) timeObj[k] = v;
      });
      if (typeof applyTimeSettingsFromCloud === "function") {
        applyTimeSettingsFromCloud(timeObj);
      }
    }

    const { data: configData } = await supabaseClient
      .from("pengaturan")
      .select("kunci, nilai, npsn")
      .eq("npsn", schoolCtx.npsn);

    if (configData && Array.isArray(configData) && configData.length > 0) {
      const cfgMap = {};
      configData.forEach((c) => {
        const k = c.kunci || c.KUNCI;
        const v = c.nilai || c.NILAI;
        if (k) cfgMap[k] = v;
      });

      const schoolName = cfgMap.SCHOOL_NAME || localStorage.getItem("SCHOOL_NAME") || "";
      const academicYear = cfgMap.ACADEMIC_YEAR || localStorage.getItem("ACADEMIC_YEAR") || "2026/2027";
      const principalName = cfgMap.PRINCIPAL_NAME || localStorage.getItem("PRINCIPAL_NAME") || "";
      const principalNip = cfgMap.PRINCIPAL_NIP || localStorage.getItem("PRINCIPAL_NIP") || "";

      if (schoolName) {
        localStorage.setItem("SCHOOL_NAME", schoolName);
        localStorage.setItem("ACADEMIC_YEAR", academicYear);
        localStorage.setItem("PRINCIPAL_NAME", principalName);
        localStorage.setItem("PRINCIPAL_NIP", principalNip);

        const headerEl = document.getElementById("app-header-school-name");
        const nameInput = document.getElementById("input-school-name");
        const yearInput = document.getElementById("input-academic-year");
        const prinNameInput = document.getElementById("input-principal-name");
        const prinNipInput = document.getElementById("input-principal-nip");

        if (headerEl) headerEl.innerText = schoolName;
        if (nameInput) nameInput.value = schoolName;
        if (yearInput) yearInput.value = academicYear;
        if (prinNameInput) prinNameInput.value = principalName;
        if (prinNipInput) prinNipInput.value = principalNip;
      }
    }

    if (studentsData && Array.isArray(studentsData)) {
      const normalizedStudents = studentsData
        .map((s) => {
          const id = s.id_siswa || s.id || "";
          const dapodikObj = s.dapodik_data && typeof s.dapodik_data === "object" ? s.dapodik_data : {};
          const nisVal =
            s.nis ||
            dapodikObj["NIPD"] ||
            dapodikObj["nipd"] ||
            dapodikObj["NIS"] ||
            "";
          const nisnVal = s.nisn || "-";
          const namaVal = s.nama_lengkap || s.nama || "";
          const kelasVal = s.kelas || "";
          const ttlVal = s.ttl || "-";
          const jkVal = normalizeJkForSync(s, dapodikObj);
          const rawHp = s.no_wa_ortu || s.no_hp || dapodikObj["HP"] || dapodikObj["Telepon"] || "";
          const cleanHp = normalizePhoneForSync(rawHp);
          const statusVal = s.status;
          let activeBool = true;

          if (statusVal !== undefined && statusVal !== null) {
            activeBool = statusVal === "Aktif" || statusVal === true || String(statusVal).toLowerCase() === "true";
          } else if (s.status_aktif !== undefined) {
            activeBool = typeof parseBool === "function" ? parseBool(s.status_aktif, true) : Boolean(s.status_aktif);
          }

          return {
            db_id: s.id || null,
            npsn: s.npsn || schoolCtx.npsn,
            id_siswa: String(id).trim(),
            nis: String(nisVal).trim(),
            nisn: String(nisnVal).trim(),
            nama: String(namaVal).trim(),
            kelas: String(kelasVal).trim(),
            jk: jkVal,
            ttl: String(ttlVal).trim(),
            no_hp: cleanHp,
            no_wa_ortu: normalizePhoneForSync(s.no_wa_ortu || ""),
            kode_aktivasi: String(s.kode_aktivasi || "").trim().toUpperCase(),
            dapodik_data: dapodikObj,
            active: activeBool
          };
        })
        .filter((s) => s.id_siswa);

      if (typeof cachedStudents !== "undefined") {
        cachedStudents = normalizedStudents;
      }

      if (db) {
        const tx = db.transaction("students", "readwrite");
        const store = tx.objectStore("students");
        store.clear();
        normalizedStudents.forEach((s) => store.put(s));
        tx.oncomplete = () => {
          if (typeof loadStudentsView === "function") loadStudentsView();
          if (typeof renderDashboardView === "function") renderDashboardView();
        };
      }
    }

    if (allAttendanceData && Array.isArray(allAttendanceData)) {
      const normalizedHistory = allAttendanceData.map((a) => {
        const tgl = formatCleanDateLocal(a.tanggal);
        const idS = a.id_siswa || a.siswa_id || "";
        const logId = a.log_id || `${schoolCtx.npsn}_${tgl}_${idS}`;
        const stAkhir = normalizeStatusKehadiranCheck(a.status_akhir || a.status_kehadiran || "HADIR");

        return {
          queue_id: String(logId),
          npsn: a.npsn || schoolCtx.npsn,
          sekolah_id: schoolCtx.sekolahId || null,
          siswa_id: a.siswa_id || null,
          tanggal: tgl,
          id_siswa: String(idS).trim().toUpperCase(),
          nama: a.nama || "",
          kelas: a.kelas || "",
          jam_pagi: a.jam_pagi || "",
          status_pagi: a.status_pagi ? normalizeStatusKehadiranCheck(a.status_pagi) : "",
          jam_siang: a.jam_siang || "",
          status_siang: a.status_siang ? normalizeStatusKehadiranCheck(a.status_siang) : "",
          status_akhir: stAkhir,
          status_presensi: stAkhir
        };
      });

      fetchedAttendanceHistory = normalizedHistory;
      fetchedTodayAttendance = normalizedHistory.filter((r) => r.tanggal === targetDateStr);
    } else {
      fetchedAttendanceHistory = [];
      fetchedTodayAttendance = [];
    }

    if (tlData && Array.isArray(tlData)) {
      const prevStore = typeof getScopedTLStatusStore === "function"
        ? getScopedTLStatusStore(schoolCtx.npsn)
        : {};
      const cloudTLStore = { ...prevStore };

      tlData.forEach((row) => {
        const idS = String(row.id_siswa || "").trim();
        if (!idS) return;
        const existing = cloudTLStore[idS];
        const cloudTime = row.updated_at ? Date.parse(row.updated_at) : 0;
        const localTime = existing && existing.updated_at ? Date.parse(existing.updated_at) : 0;
        if (!existing || cloudTime >= localTime) {
          cloudTLStore[idS] = {
            tanggal: row.tanggal || "",
            catatan: row.catatan || "",
            kategori: row.kategori || "",
            npsn: row.npsn || schoolCtx.npsn,
            sekolah_id: row.sekolah_id || schoolCtx.sekolahId || null,
            updated_at: row.updated_at || ""
          };
        }
      });

      if (typeof saveScopedTLStatusStore === "function") {
        saveScopedTLStatusStore(schoolCtx.npsn, cloudTLStore);
      } else {
        localStorage.setItem(`TL_STATUS_STORE_${schoolCtx.npsn}`, JSON.stringify(cloudTLStore));
      }
    }

    if (typeof updateMonitoringDashboard === "function") updateMonitoringDashboard();
    if (typeof renderDashboardView === "function") renderDashboardView();
  } catch (e) {
    console.error("Gagal memuat data dari Server:", e);
    if (typeof loadLocalHistoryToMemory === "function") loadLocalHistoryToMemory();
  }
}

async function triggerManualSync() {
  if (!navigator.onLine) {
    alert("Perangkat sedang Offline. Pastikan koneksi internet terhubung untuk mengirim antrean!");
    return;
  }

  const btnSync = document.getElementById("btn-manual-sync");
  const originalHTML = btnSync ? btnSync.innerHTML : "";

  if (btnSync) {
    btnSync.disabled = true;
    btnSync.innerHTML = `<i class="fa-solid fa-spinner fa-spin text-[10px]"></i><span>Mengirim...</span>`;
  }

  await syncQueueToGAS();

  if (btnSync) {
    btnSync.disabled = false;
    btnSync.innerHTML = originalHTML;
  }
}

async function syncQueueToGAS() {
  if (__syncQueueInFlight) {
    return __syncQueueInFlight;
  }

  __syncQueueInFlight = (async () => {
    const queueData = await getAllQueueFromDB();
    const infoEl = document.getElementById("sync-info-text");
    if (!Array.isArray(queueData) || queueData.length === 0) {
      if (infoEl) infoEl.innerText = "Antrean kosong (semua data tersimpan).";
      return;
    }

    const schoolCtx = await resolveSchoolProfileByNpsn();
    if (!schoolCtx.npsn && !schoolCtx.sekolahId) {
      alert("NPSN sekolah aktif belum terbaca. Buka aplikasi dari Portal Sekolah atau lengkapi NPSN.");
      return;
    }

    try {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const siswaUuidMap = await resolveSiswaUuidMapForSync(schoolCtx.npsn, schoolCtx.sekolahId, queueData);

      let skippedNoUuid = 0;
      const syncedQueueIds = [];

      const payload = queueData
        .map((q) => {
          const npsnItem = String(q.npsn || schoolCtx.npsn || "").trim();
          const idSiswaItem = String(q.id_siswa || q.kode_qr || "").trim();
          const idSiswaUpper = idSiswaItem.toUpperCase();
          const tglItem = formatCleanDateLocal(q.tanggal);
          if (!idSiswaItem || !tglItem) return null;

          const resolvedSchoolId = String(q.sekolah_id || schoolCtx.sekolahId || "").trim();
          const candidateUuid = String(
            q.siswa_id ||
            siswaUuidMap.get(idSiswaUpper) ||
            siswaUuidMap.get(String(q.kode_qr || "").trim().toUpperCase()) ||
            siswaUuidMap.get(String(q.nisn || "").trim().toUpperCase()) ||
            ""
          ).trim();

          if (!resolvedSchoolId || !candidateUuid || !uuidRegex.test(candidateUuid)) {
            skippedNoUuid += 1;
            return null;
          }

          const statusVal = normalizeStatusKehadiranCheck(q.status_akhir || q.status_presensi || "HADIR");
          const rawPagi = q.status_pagi || (q.sesi === "PAGI" ? q.status_presensi : null);
          const rawSiang = q.status_siang || (q.sesi === "SIANG" ? q.status_presensi : null);

          if (q.queue_id) syncedQueueIds.push(q.queue_id);

          return {
            log_id: `${npsnItem || resolvedSchoolId}_${tglItem}_${idSiswaItem}`,
            npsn: npsnItem || null,
            sekolah_id: resolvedSchoolId,
            siswa_id: candidateUuid,
            tanggal: tglItem,
            id_siswa: idSiswaItem,
            nama: q.nama || "",
            kelas: q.kelas || "",
            jam_pagi: q.jam_pagi || (q.sesi === "PAGI" ? q.jam : null),
            status_pagi: rawPagi ? normalizeStatusKehadiranCheck(rawPagi) : null,
            jam_siang: q.jam_siang || (q.sesi === "SIANG" ? q.jam : null),
            status_siang: rawSiang ? normalizeStatusKehadiranCheck(rawSiang) : null,
            status_akhir: statusVal,
            status_kehadiran: statusVal
          };
        })
        .filter(Boolean);

      if (payload.length === 0) {
        alert("Data siswa pada antrean belum cocok dengan UUID tabel siswa di Server. Pastikan data siswa sudah tersinkron ke Server.");
        return;
      }

      const { error } = await supabaseClient
        .from("absensi_harian")
        .upsert(payload, { onConflict: "sekolah_id,siswa_id,tanggal" });

      if (!error) {
        if (syncedQueueIds.length > 0 && db) {
          const tx = db.transaction("attendance_queue", "readwrite");
          const store = tx.objectStore("attendance_queue");
          syncedQueueIds.forEach((qid) => store.delete(qid));

          await new Promise((resolve) => {
            tx.oncomplete = resolve;
            tx.onerror = resolve;
          });
        }

        if (typeof updateQueueCountUI === "function") updateQueueCountUI();
        if (infoEl) {
          infoEl.innerText =
            skippedNoUuid > 0
              ? `Terkirim ${payload.length} data (${skippedNoUuid} menunggu sinkron siswa).`
              : "Berhasil terkirim ke Server!";
        }
      } else {
        console.error("Server Error:", error);
        alert("Gagal mengirim ke Server: " + error.message);
        if (infoEl) infoEl.innerText = "Gagal sinkron. Cek RLS / Koneksi.";
      }
    } catch (e) {
      console.error("Gagal sinkron ke Server:", e);
      alert("Terjadi kesalahan saat pengiriman data.");
    }
  })();

  try {
    return await __syncQueueInFlight;
  } finally {
    __syncQueueInFlight = null;
  }
}
