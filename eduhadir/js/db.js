function isCorruptedStudentRecord(s) {
  if (!s) return true;
  const nama = String(s.nama || s.nama_lengkap || "").trim();
  const idSiswa = String(s.id_siswa || "").trim();
  if (!nama || !idSiswa) return true;
  if (nama.includes("\uFFFD") || idSiswa.includes("\uFFFD")) return true;
  return false;
}

function initDatabase() {
  return new Promise((resolve) => {
    const req = indexedDB.open("AbsensiQR_DB", 3);
    req.onupgradeneeded = (e) => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains("students")) database.createObjectStore("students", { keyPath: "id_siswa" });
      if (!database.objectStoreNames.contains("attendance_queue")) database.createObjectStore("attendance_queue", { keyPath: "queue_id" });
      if (!database.objectStoreNames.contains("attendance_history")) database.createObjectStore("attendance_history", { keyPath: "queue_id" });
    };
    req.onsuccess = (e) => {
      db = e.target.result;
      updateQueueCountUI();
      if (typeof loadLocalHistoryToMemory === "function") {
        loadLocalHistoryToMemory();
      }
      resolve(db);
    };
  });
}

function saveStudentsBatchToDB(studentList, npsnVal, schoolIdVal) {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error("Database lokal belum siap."));
    const cleanNpsn = String(npsnVal || ACTIVE_NPSN || localStorage.getItem("SCHOOL_NPSN") || "").trim();
    const cleanSchoolId = schoolIdVal || ACTIVE_SCHOOL_ID || localStorage.getItem("SCHOOL_ID") || null;

    const tx = db.transaction("students", "readwrite");
    const store = tx.objectStore("students");
    (studentList || []).forEach((s) => {
      if (isCorruptedStudentRecord(s)) return;
      store.put({
        ...s,
        npsn: s.npsn || cleanNpsn,
        sekolah_id: s.sekolah_id || cleanSchoolId
      });
    });
    tx.oncomplete = () => resolve(true);
    tx.onerror = (e) => reject(e.target.error || new Error("Gagal menyimpan data siswa ke IndexedDB."));
  });
}

function replaceStudentsBatchInDB(studentList, npsnVal, schoolIdVal) {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error("Database lokal belum siap."));
    const cleanNpsn = String(npsnVal || ACTIVE_NPSN || localStorage.getItem("SCHOOL_NPSN") || "").trim();
    const cleanSchoolId = schoolIdVal || ACTIVE_SCHOOL_ID || localStorage.getItem("SCHOOL_ID") || null;

    const tx = db.transaction("students", "readwrite");
    const store = tx.objectStore("students");
    store.clear();

    (studentList || []).forEach((s) => {
      if (isCorruptedStudentRecord(s)) return;
      store.put({
        ...s,
        npsn: s.npsn || cleanNpsn,
        sekolah_id: s.sekolah_id || cleanSchoolId
      });
    });

    tx.oncomplete = () => resolve(true);
    tx.onerror = (e) => reject(e.target.error || new Error("Gagal memperbarui data siswa di IndexedDB."));
  });
}

function saveToAttendanceQueue(record) {
  return new Promise((resolve) => {
    const npsnVal = record.npsn || ACTIVE_NPSN || localStorage.getItem("SCHOOL_NPSN") || localStorage.getItem("EDUMARKET_NPSN") || "";
    const schoolIdVal = record.sekolah_id || ACTIVE_SCHOOL_ID || localStorage.getItem("SCHOOL_ID") || localStorage.getItem("EDUMARKET_SCHOOL_ID") || null;
    const enrichedRecord = {
      ...record,
      npsn: npsnVal,
      sekolah_id: schoolIdVal
    };
    const tx = db.transaction("attendance_queue", "readwrite");
    tx.objectStore("attendance_queue").put(enrichedRecord);
    tx.oncomplete = () => {
      updateQueueCountUI();
      resolve();
    };
  });
}

function saveToLocalHistoryDB(record) {
  return new Promise((resolve) => {
    if (!db) return resolve();
    const npsnVal = record.npsn || ACTIVE_NPSN || localStorage.getItem("SCHOOL_NPSN") || localStorage.getItem("EDUMARKET_NPSN") || "";
    const schoolIdVal = record.sekolah_id || ACTIVE_SCHOOL_ID || localStorage.getItem("SCHOOL_ID") || localStorage.getItem("EDUMARKET_SCHOOL_ID") || null;
    const tx = db.transaction("attendance_history", "readwrite");
    tx.objectStore("attendance_history").put({
      ...record,
      npsn: npsnVal,
      sekolah_id: schoolIdVal
    });
    tx.oncomplete = () => resolve();
  });
}

function getAllQueueFromDB() {
  return new Promise((resolve) => {
    if (!db) return resolve([]);
    const tx = db.transaction("attendance_queue", "readonly");
    tx.objectStore("attendance_queue").getAll().onsuccess = (e) => resolve(e.target.result || []);
  });
}

function getAllLocalHistoryFromDB() {
  return new Promise((resolve) => {
    if (!db) return resolve([]);
    const tx = db.transaction("attendance_history", "readonly");
    tx.objectStore("attendance_history").getAll().onsuccess = (e) => resolve(e.target.result || []);
  });
}

function updateQueueCountUI() {
  getAllQueueFromDB().then((recs) => {
    const el = document.getElementById("queue-count");
    if (el) el.innerText = recs.length;
  });
}
