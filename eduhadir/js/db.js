function isCorruptedStudentRecord(s) {
  if (!s) return true;
  const nama = String(s.nama || s.nama_lengkap || "").trim();
  const idSiswa = String(s.id_siswa || "").trim();
  if (!nama || !idSiswa) return true;
  if (nama.includes("\uFFFD") || idSiswa.includes("\uFFFD")) return true;
  return false;
}

function getDbNpsnFallback(explicitVal) {
  return String(
    explicitVal ||
    (typeof ACTIVE_NPSN === "string" ? ACTIVE_NPSN : "") ||
    localStorage.getItem("SCHOOL_NPSN") ||
    localStorage.getItem("EDUMARKET_NPSN") ||
    ""
  ).trim();
}

function getDbSchoolIdFallback(explicitVal) {
  return (
    explicitVal ||
    (typeof ACTIVE_SCHOOL_ID === "string" && ACTIVE_SCHOOL_ID.trim() ? ACTIVE_SCHOOL_ID.trim() : "") ||
    localStorage.getItem("SCHOOL_ID") ||
    localStorage.getItem("EDUMARKET_SCHOOL_ID") ||
    null
  );
}

function normalizeStudentForStore(s, cleanNpsn, cleanSchoolId) {
  const cleanId = String(s.id_siswa || "").trim();
  const kodeAktivasi = String(
    s.kode_aktivasi || s.kodeAktivasi || ""
  )
    .trim()
    .toUpperCase();

  return {
    ...s,
    id_siswa: cleanId,
    npsn: String(s.npsn || cleanNpsn || "").trim(),
    sekolah_id: s.sekolah_id || cleanSchoolId,
    kode_aktivasi: kodeAktivasi
  };
}

function initDatabase() {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }

    const req = indexedDB.open("AbsensiQR_DB", 3);

    req.onupgradeneeded = (e) => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains("students")) {
        database.createObjectStore("students", { keyPath: "id_siswa" });
      }
      if (!database.objectStoreNames.contains("attendance_queue")) {
        database.createObjectStore("attendance_queue", { keyPath: "queue_id" });
      }
      if (!database.objectStoreNames.contains("attendance_history")) {
        database.createObjectStore("attendance_history", { keyPath: "queue_id" });
      }
    };

    req.onblocked = () => {
      console.warn("IndexedDB AbsensiQR_DB terblokir oleh tab/sesi lain.");
    };

    req.onerror = (e) => {
      console.warn("Gagal membuka IndexedDB AbsensiQR_DB:", e.target?.error || e);
      resolve(null);
    };

    req.onsuccess = (e) => {
      db = e.target.result;
      if (typeof window !== "undefined") {
        window.db = db;
      }
      updateQueueCountUI();
      if (typeof loadLocalHistoryToMemory === "function") {
        loadLocalHistoryToMemory();
      }
      resolve(db);
    };
  });
}

function getAllStudentsFromDB() {
  return new Promise((resolve) => {
    if (!db) return resolve([]);
    try {
      const tx = db.transaction("students", "readonly");
      const req = tx.objectStore("students").getAll();
      req.onsuccess = (e) => resolve(e.target.result || []);
      req.onerror = () => resolve([]);
    } catch (_) {
      resolve([]);
    }
  });
}

function saveStudentsBatchToDB(studentList, npsnVal, schoolIdVal) {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error("Database lokal belum siap."));
    const cleanNpsn = getDbNpsnFallback(npsnVal);
    const cleanSchoolId = getDbSchoolIdFallback(schoolIdVal);

    const tx = db.transaction("students", "readwrite");
    const store = tx.objectStore("students");
    (studentList || []).forEach((s) => {
      if (isCorruptedStudentRecord(s)) return;
      const normalized = normalizeStudentForStore(s, cleanNpsn, cleanSchoolId);
      const getReq = store.get(normalized.id_siswa);
      getReq.onsuccess = () => {
        const oldRec = getReq.result || {};
        store.put({
          ...oldRec,
          ...normalized,
          kode_aktivasi: normalized.kode_aktivasi || oldRec.kode_aktivasi || ""
        });
      };
      getReq.onerror = () => {
        store.put(normalized);
      };
    });
    tx.oncomplete = () => resolve(true);
    tx.onerror = (e) => reject(e.target.error || new Error("Gagal menyimpan data siswa ke IndexedDB."));
  });
}

function replaceStudentsBatchInDB(studentList, npsnVal, schoolIdVal) {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error("Database lokal belum siap."));
    const cleanNpsn = getDbNpsnFallback(npsnVal);
    const cleanSchoolId = getDbSchoolIdFallback(schoolIdVal);

    const tx = db.transaction("students", "readwrite");
    const store = tx.objectStore("students");

    const oldReq = store.getAll();
    oldReq.onsuccess = () => {
      const oldMap = new Map(
        (oldReq.result || []).map((r) => [String(r.id_siswa || "").trim(), r])
      );

      store.clear();

      (studentList || []).forEach((s) => {
        if (isCorruptedStudentRecord(s)) return;
        const normalized = normalizeStudentForStore(s, cleanNpsn, cleanSchoolId);
        const oldRec = oldMap.get(normalized.id_siswa) || {};
        store.put({
          ...oldRec,
          ...normalized,
          kode_aktivasi: normalized.kode_aktivasi || oldRec.kode_aktivasi || ""
        });
      });
    };

    tx.oncomplete = () => resolve(true);
    tx.onerror = (e) => reject(e.target.error || new Error("Gagal memperbarui data siswa di IndexedDB."));
  });
}

function saveToAttendanceQueue(record) {
  return new Promise((resolve) => {
    if (!record || !record.queue_id) return resolve();
    const npsnVal = getDbNpsnFallback(record.npsn);
    const schoolIdVal = getDbSchoolIdFallback(record.sekolah_id);
    const enrichedRecord = {
      ...record,
      id_siswa: String(record.id_siswa || "").trim().toUpperCase(),
      npsn: npsnVal,
      sekolah_id: schoolIdVal
    };

    if (!db) {
      updateQueueCountUI();
      return resolve();
    }

    try {
      const tx = db.transaction("attendance_queue", "readwrite");
      tx.objectStore("attendance_queue").put(enrichedRecord);
      tx.oncomplete = () => {
        updateQueueCountUI();
        resolve();
      };
      tx.onerror = () => resolve();
    } catch (_) {
      resolve();
    }
  });
}

function saveToLocalHistoryDB(record) {
  return new Promise((resolve) => {
    if (!db || !record || !record.queue_id) return resolve();
    const npsnVal = getDbNpsnFallback(record.npsn);
    const schoolIdVal = getDbSchoolIdFallback(record.sekolah_id);

    try {
      const tx = db.transaction("attendance_history", "readwrite");
      tx.objectStore("attendance_history").put({
        ...record,
        id_siswa: String(record.id_siswa || "").trim().toUpperCase(),
        npsn: npsnVal,
        sekolah_id: schoolIdVal
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch (_) {
      resolve();
    }
  });
}

function getAllQueueFromDB() {
  return new Promise((resolve) => {
    if (!db) return resolve([]);
    try {
      const tx = db.transaction("attendance_queue", "readonly");
      const req = tx.objectStore("attendance_queue").getAll();
      req.onsuccess = (e) => resolve(e.target.result || []);
      req.onerror = () => resolve([]);
    } catch (_) {
      resolve([]);
    }
  });
}

function getAllLocalHistoryFromDB() {
  return new Promise((resolve) => {
    if (!db) return resolve([]);
    try {
      const tx = db.transaction("attendance_history", "readonly");
      const req = tx.objectStore("attendance_history").getAll();
      req.onsuccess = (e) => resolve(e.target.result || []);
      req.onerror = () => resolve([]);
    } catch (_) {
      resolve([]);
    }
  });
}

function updateQueueCountUI() {
  getAllQueueFromDB().then((recs) => {
    const el = document.getElementById("queue-count");
    if (el) el.innerText = String((recs || []).length);
  });
}

if (typeof window !== "undefined") {
  window.getAllStudentsFromDB = getAllStudentsFromDB;
  window.saveStudentsBatchToDB = saveStudentsBatchToDB;
  window.replaceStudentsBatchInDB = replaceStudentsBatchInDB;
}
