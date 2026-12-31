function bukaHalamanLaporan() {
  window.open("./laporan.html", "_blank");
}

function bukaHalamanCetakQR() {
  window.open("./kartuqrcode.html", "_blank");
}

function bukaHalamanCetakAktivasi() {
  const npsn =
    (typeof currentSchoolNpsn !== "undefined" && currentSchoolNpsn) ||
    localStorage.getItem("eduhadir_npsn") ||
    "40404230";
  window.open(`./cetak-aktivasi.html?npsn=${encodeURIComponent(npsn)}`, "_blank");
}

function computeAutoAcademicPeriod(dateObj = new Date()) {
  const dt = dateObj instanceof Date && !isNaN(dateObj.getTime()) ? dateObj : new Date();
  const year = dt.getFullYear();
  const monthIndex = dt.getMonth();

  if (monthIndex >= 6) {
    return {
      academicYear: `${year}/${year + 1}`,
      semester: "Ganjil"
    };
  }
  return {
    academicYear: `${year - 1}/${year}`,
    semester: "Genap"
  };
}

function getExpectedNpsnFromUrlOrPending() {
  const params = new URLSearchParams(window.location.search);
  const fromUrl = String(params.get("npsn") || "").trim();
  if (fromUrl) return fromUrl;
  return String(localStorage.getItem("PENDING_SCHOOL_NPSN") || "").trim();
}

function isSchoolPinVerifiedForSession(expectedNpsn = "") {
  const verifiedFlag = localStorage.getItem("SCHOOL_PIN_VERIFIED") === "true";
  const activeNpsn = getCurrentNpsn();
  const activeSchoolId = getCurrentSchoolId();
  if (!verifiedFlag || (!activeNpsn && !activeSchoolId)) return false;
  if (expectedNpsn && activeNpsn && activeNpsn !== expectedNpsn) return false;
  return true;
}

function getCurrentNpsn() {
  if (typeof ACTIVE_NPSN !== "undefined" && ACTIVE_NPSN) {
    return String(ACTIVE_NPSN).trim();
  }
  const fromStorage = (localStorage.getItem("SCHOOL_NPSN") || "").trim();
  if (fromStorage) {
    if (typeof ACTIVE_NPSN !== "undefined") {
      ACTIVE_NPSN = fromStorage;
    }
    return fromStorage;
  }
  return "";
}

function setActiveSchoolSession(npsnVal, schoolIdVal, schoolNameVal, pinVerified = false) {
  const cleanNpsn = String(npsnVal || "").trim();
  const cleanSchoolId = String(schoolIdVal || "").trim();
  const cleanSchoolName = String(schoolNameVal || "").trim();

  if (cleanNpsn) {
    localStorage.setItem("SCHOOL_NPSN", cleanNpsn);
    if (typeof ACTIVE_NPSN !== "undefined") {
      ACTIVE_NPSN = cleanNpsn;
    }
  }
  if (cleanSchoolId && cleanSchoolId.toLowerCase() !== "null" && cleanSchoolId.toLowerCase() !== "undefined") {
    localStorage.setItem("SCHOOL_ID", cleanSchoolId);
    if (typeof ACTIVE_SCHOOL_ID !== "undefined") {
      ACTIVE_SCHOOL_ID = cleanSchoolId;
    }
  }
  if (cleanSchoolName) {
    localStorage.setItem("SCHOOL_NAME", cleanSchoolName);
  }
  if (pinVerified) {
    localStorage.setItem("SCHOOL_PIN_VERIFIED", "true");
    localStorage.removeItem("PENDING_SCHOOL_NPSN");
  }
}

function getCurrentSchoolId() {
  const candidates = [
    typeof ACTIVE_SCHOOL_ID !== "undefined" ? ACTIVE_SCHOOL_ID : "",
    localStorage.getItem("SCHOOL_ID"),
    localStorage.getItem("EDUMARKET_SCHOOL_ID"),
    localStorage.getItem("ACTIVE_SCHOOL_ID")
  ];

  for (let i = 0; i < candidates.length; i++) {
    const val = String(candidates[i] || "").trim();
    if (val && val.toLowerCase() !== "null" && val.toLowerCase() !== "undefined") {
      if (typeof ACTIVE_SCHOOL_ID !== "undefined") {
        ACTIVE_SCHOOL_ID = val;
      }
      return val;
    }
  }
  return null;
}

function buildSiswaPayload(baseFields, schoolId) {
  const payload = { ...baseFields };
  if (schoolId) {
    payload.sekolah_id = schoolId;
  }
  return payload;
}

function findSchoolHeaderElement() {
  const byId =
    document.getElementById("app-header-school-name") ||
    document.getElementById("header-school-name") ||
    document.getElementById("school-name-header") ||
    document.getElementById("nama-sekolah-header");
  if (byId) return byId;

  const candidates = Array.from(document.querySelectorAll("header h1, header h2, header p, header span, nav h1, nav p, nav span"));
  return candidates.find((el) => {
    const txt = String(el.textContent || "").trim().toLowerCase();
    return txt.includes("memuat nama sekolah") || txt.startsWith("npsn ") || txt.includes("belum diatur");
  }) || null;
}

function findSchoolNameInputElement() {
  return (
    document.getElementById("input-school-name") ||
    document.getElementById("setting-school-name") ||
    document.getElementById("nama-sekolah-input") ||
    document.querySelector('input[name*="school_name" i], input[name*="nama_sekolah" i]')
  );
}

function findYearInputElement() {
  return (
    document.getElementById("input-academic-year") ||
    document.getElementById("setting-academic-year") ||
    document.getElementById("tahun-ajaran-input")
  );
}

function findPrincipalNameInputElement() {
  return (
    document.getElementById("input-principal-name") ||
    document.getElementById("setting-principal-name") ||
    document.getElementById("nama-kepsek-input")
  );
}

function findPrincipalNipInputElement() {
  return (
    document.getElementById("input-principal-nip") ||
    document.getElementById("setting-principal-nip") ||
    document.getElementById("nip-kepsek-input")
  );
}

function ensureIdentityExtraControls() {
  const nipInput = findPrincipalNipInputElement();
  const yearInput = findYearInputElement();
  let semInput = document.getElementById("input-semester") || document.getElementById("setting-semester");
  let pltToggle = document.getElementById("input-kepsek-plt") || document.getElementById("setting-kepsek-plt");

  if (yearInput) {
    yearInput.readOnly = true;
    yearInput.classList.add("bg-slate-100", "cursor-not-allowed");
  }

  if (nipInput && (!semInput || !pltToggle)) {
    const anchor = nipInput.closest(".mb-3, .mb-4, .space-y-3, .space-y-2, div") || nipInput.parentElement;
    if (anchor && anchor.parentElement) {
      if (!semInput) {
        const semBox = document.createElement("div");
        semBox.id = "wrap-input-semester";
        semBox.className = "mt-3";
        semBox.innerHTML = `
          <label for="input-semester" class="block text-xs font-bold text-gray-700 mb-1">Semester <span class="text-[10px] font-normal text-emerald-700">(Otomatis sesuai kalender)</span></label>
          <select id="input-semester" disabled class="w-full px-3.5 py-2.5 bg-slate-100 border border-gray-300 rounded-xl text-xs font-bold text-gray-800 cursor-not-allowed">
            <option value="Ganjil">Ganjil</option>
            <option value="Genap">Genap</option>
          </select>
        `;
        anchor.insertAdjacentElement("afterend", semBox);
        semInput = document.getElementById("input-semester");
      }

      if (!pltToggle) {
        const pltBox = document.createElement("div");
        pltBox.id = "wrap-input-kepsek-plt";
        pltBox.className = "mt-3 p-3 bg-amber-50/70 border border-amber-200 rounded-xl flex items-center justify-between gap-3";
        pltBox.innerHTML = `
          <div>
            <span class="block text-xs font-bold text-gray-800">Status Plt. Kepala Sekolah</span>
            <span class="block text-[10px] text-gray-600">Aktifkan jika kepala sekolah masih berstatus Plt. pada cetak laporan</span>
          </div>
          <label class="relative inline-flex items-center cursor-pointer flex-shrink-0">
            <input type="checkbox" id="input-kepsek-plt" class="sr-only peer">
            <div class="w-10 h-5 bg-gray-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-600"></div>
          </label>
        `;
        const targetAfter = document.getElementById("wrap-input-semester") || anchor;
        targetAfter.insertAdjacentElement("afterend", pltBox);
        pltToggle = document.getElementById("input-kepsek-plt");
      }
    }
  }

  return { semInput, pltToggle };
}

function applySchoolIdentityToUI() {
  const { semInput, pltToggle } = ensureIdentityExtraControls();
  const autoPeriod = computeAutoAcademicPeriod(new Date());
  const npsn = getCurrentNpsn();
  const schoolName = (localStorage.getItem("SCHOOL_NAME") || "").trim();
  const academicYear = autoPeriod.academicYear;
  const semesterVal = autoPeriod.semester;
  const principalName = (localStorage.getItem("PRINCIPAL_NAME") || "").trim();
  const principalNip = (localStorage.getItem("PRINCIPAL_NIP") || "").trim();
  const isPlt = localStorage.getItem("IS_PLT_KEPSEK") === "true";
  const pinVerified = isSchoolPinVerifiedForSession();

  localStorage.setItem("ACADEMIC_YEAR", academicYear);
  localStorage.setItem("SEMESTER", semesterVal);

  const headerEl = findSchoolHeaderElement();
  const nameInput = findSchoolNameInputElement();
  const yearInput = findYearInputElement();
  const princInput = findPrincipalNameInputElement();
  const nipInput = findPrincipalNipInputElement();

  if (headerEl) {
    if (pinVerified && schoolName) {
      headerEl.innerText = schoolName;
    } else if (pinVerified && npsn) {
      headerEl.innerText = `NPSN ${npsn}`;
    } else {
      headerEl.innerText = "Input PIN Sekolah";
    }
  }

  if (nameInput) nameInput.value = pinVerified ? (schoolName || (npsn ? `NPSN ${npsn}` : "")) : "";
  if (yearInput) yearInput.value = academicYear;
  if (semInput) {
    semInput.value = semesterVal;
    semInput.disabled = true;
  }
  if (princInput) princInput.value = principalName;
  if (nipInput) nipInput.value = principalNip;
  if (pltToggle) pltToggle.checked = isPlt;
}

function setPinModalFeedback(message, isError) {
  const modal = ensureSchoolPinModal();
  const errEl = modal.querySelector("#school-pin-error-msg");
  const okEl = modal.querySelector("#school-pin-success-msg");

  if (errEl) {
    errEl.innerText = isError ? message : "";
    errEl.style.display = isError && message ? "block" : "none";
    errEl.classList.toggle("hidden", !(isError && message));
  }
  if (okEl) {
    okEl.innerText = !isError ? message : "";
    okEl.style.display = !isError && message ? "block" : "none";
    okEl.classList.toggle("hidden", !(!isError && message));
  }
}

function getStoredSchoolPinValue(npsn = "", schoolId = "") {
  const cleanNpsn = String(npsn || getCurrentNpsn() || "").trim();
  const cleanSchoolId = String(schoolId || getCurrentSchoolId() || "").trim();

  const keys = [
    cleanNpsn ? `SCHOOL_PIN_${cleanNpsn}` : "",
    cleanSchoolId ? `SCHOOL_PIN_${cleanSchoolId}` : "",
    "SCHOOL_PIN_CODE",
    "SCHOOL_PIN",
    "EDUMARKET_SCHOOL_PIN"
  ].filter(Boolean);

  for (let i = 0; i < keys.length; i++) {
    const val = String(localStorage.getItem(keys[i]) || "").trim();
    if (val) return val;
  }
  return "";
}

function saveStoredSchoolPinValue(newPin, npsn = "", schoolId = "") {
  const cleanPin = String(newPin || "").trim();
  const cleanNpsn = String(npsn || getCurrentNpsn() || "").trim();
  const cleanSchoolId = String(schoolId || getCurrentSchoolId() || "").trim();

  if (!cleanPin) return;
  localStorage.setItem("SCHOOL_PIN_CODE", cleanPin);
  localStorage.setItem("SCHOOL_PIN", cleanPin);
  localStorage.setItem("EDUMARKET_SCHOOL_PIN", cleanPin);
  if (cleanNpsn) localStorage.setItem(`SCHOOL_PIN_${cleanNpsn}`, cleanPin);
  if (cleanSchoolId) localStorage.setItem(`SCHOOL_PIN_${cleanSchoolId}`, cleanPin);
}

async function syncSchoolPinToServerIfAvailable(newPin, npsn, schoolId) {
  const cleanPin = String(newPin || "").trim();
  const cleanNpsn = String(npsn || getCurrentNpsn() || "").trim();
  const cleanSchoolId = String(schoolId || getCurrentSchoolId() || "").trim();

  if (!cleanPin) {
    return { synced: false, reason: "empty_pin" };
  }
  if (typeof supabaseClient === "undefined" || !supabaseClient || !navigator.onLine) {
    return { synced: false, reason: "offline" };
  }

  const targets = [
    { table: "sekolah_portal", column: "pin_akses" },
    { table: "sekolah", column: "pin_sekolah" },
    { table: "sekolah", column: "pin" },
    { table: "sekolah_akun", column: "pin_sekolah" },
    { table: "sekolah_akun", column: "pin" }
  ];

  let lastError = null;

  for (let i = 0; i < targets.length; i++) {
    const { table, column } = targets[i];
    try {
      let query = supabaseClient.from(table).update({ [column]: cleanPin });
      if (cleanNpsn) {
        query = query.eq("npsn", cleanNpsn);
      } else if (cleanSchoolId) {
        query = query.eq("sekolah_id", cleanSchoolId);
      } else {
        continue;
      }

      const { data, error } = await query.select("npsn");
      if (!error && Array.isArray(data) && data.length > 0) {
        return { synced: true, table, column, updatedCount: data.length };
      }
      if (!error && Array.isArray(data) && data.length === 0 && cleanSchoolId && cleanNpsn) {
        const { data: byIdData, error: byIdError } = await supabaseClient
          .from(table)
          .update({ [column]: cleanPin })
          .eq("sekolah_id", cleanSchoolId)
          .select("npsn");
        if (!byIdError && Array.isArray(byIdData) && byIdData.length > 0) {
          return { synced: true, table, column, updatedCount: byIdData.length };
        }
      }
      if (error) {
        lastError = error;
      }
    } catch (err) {
      lastError = err;
    }
  }

  try {
    const { data: rpcRes, error: rpcErr } = await supabaseClient.rpc("ganti_pin_sekolah", {
      p_npsn: cleanNpsn || null,
      p_sekolah_id: cleanSchoolId || null,
      p_pin_baru: cleanPin,
      p_modul: "absensi"
    });
    if (!rpcErr && rpcRes && rpcRes.ok === true) {
      return { synced: true, method: "rpc:ganti_pin_sekolah" };
    }
    if (rpcErr) {
      lastError = rpcErr;
    }
  } catch (err) {
    lastError = err;
  }

  console.warn("Gagal menyinkronkan PIN ke server:", lastError && lastError.message ? lastError.message : lastError);
  return {
    synced: false,
    reason: lastError && lastError.message ? lastError.message : "update_rejected"
  };
}

function setSchoolPinModalMode(mode = "login", expectedNpsn = "") {
  const modal = ensureSchoolPinModal();
  const isChangeMode = mode === "change";
  modal.dataset.pinMode = isChangeMode ? "change" : "login";

  const titleEl = modal.querySelector("#school-pin-title");
  const subtitleEl = modal.querySelector("#school-pin-subtitle");
  const loginBox = modal.querySelector("#school-pin-login-fields");
  const changeBox = modal.querySelector("#school-pin-change-fields");
  const submitBtn = modal.querySelector("#btn-submit-school-pin");
  const targetNpsn = String(expectedNpsn || getCurrentNpsn() || getExpectedNpsnFromUrlOrPending() || "").trim();

  if (isChangeMode) {
    if (titleEl) titleEl.innerText = "Ganti PIN Sekolah";
    if (subtitleEl) {
      subtitleEl.innerHTML = targetNpsn
        ? `Perbarui PIN untuk <b>NPSN ${escapeHtmlAttr(targetNpsn)}</b>`
        : `Masukkan PIN lama lalu buat PIN baru sekolah`;
    }
    if (loginBox) loginBox.style.display = "none";
    if (changeBox) changeBox.style.display = "flex";
    if (submitBtn) {
      submitBtn.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Simpan PIN Baru`;
    }
  } else {
    if (titleEl) titleEl.innerText = "Konfirmasi PIN Sekolah";
    if (subtitleEl) {
      subtitleEl.innerHTML = targetNpsn
        ? `Konfirmasi PIN untuk <b>NPSN ${escapeHtmlAttr(targetNpsn)}</b> dari portal <b>edumarket.id</b>`
        : `Masukkan PIN dari portal <b>edumarket.id</b>`;
    }
    if (loginBox) loginBox.style.display = "block";
    if (changeBox) changeBox.style.display = "none";
    if (submitBtn) {
      submitBtn.innerHTML = `<i class="fa-solid fa-circle-check"></i> Konfirmasi & Masuk`;
    }
  }
}

function openSchoolPinModal(expectedNpsn = "") {
  const modal = ensureSchoolPinModal();
  setSchoolPinModalMode("login", expectedNpsn);

  const inputEl = modal.querySelector("#input-school-pin-code");
  setPinModalFeedback("", false);
  setPinModalFeedback("", true);
  if (inputEl) inputEl.value = "";

  modal.classList.remove("hidden");
  modal.style.display = "flex";
  if (inputEl) setTimeout(() => inputEl.focus(), 80);
}

function openChangeSchoolPinModal(expectedNpsn = "") {
  const modal = ensureSchoolPinModal();
  setSchoolPinModalMode("change", expectedNpsn);

  const oldInput = modal.querySelector("#input-old-school-pin");
  const newInput = modal.querySelector("#input-new-school-pin");
  const confirmInput = modal.querySelector("#input-confirm-school-pin");

  if (oldInput) oldInput.value = "";
  if (newInput) newInput.value = "";
  if (confirmInput) confirmInput.value = "";

  setPinModalFeedback("", false);
  setPinModalFeedback("", true);

  modal.classList.remove("hidden");
  modal.style.display = "flex";
  if (oldInput) setTimeout(() => oldInput.focus(), 80);
}

function closeSchoolPinModal() {
  const modal = document.getElementById("school-pin-login-modal");
  if (!modal) return;
  modal.classList.add("hidden");
  modal.style.display = "none";
}

function ensureSchoolPinModal() {
  let modal = document.getElementById("school-pin-login-modal");
  if (modal) return modal;

  modal = document.createElement("div");
  modal.id = "school-pin-login-modal";
  modal.dataset.pinMode = "login";
  modal.className = "fixed inset-0 z-[9999] bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4 hidden";
  modal.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.75);display:none;align-items:center;justify-content:center;padding:16px;";
  modal.innerHTML = `
    <div style="background:#ffffff;width:100%;max-width:380px;border-radius:24px;padding:20px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.35);display:flex;flex-direction:column;gap:14px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <div style="width:44px;height:44px;border-radius:16px;background:#ecfdf5;color:#059669;display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;">
            <i class="fa-solid fa-key"></i>
          </div>
          <div>
            <h3 id="school-pin-title" style="margin:0;font-size:15px;font-weight:800;color:#111827;">Konfirmasi PIN Sekolah</h3>
            <p id="school-pin-subtitle" style="margin:2px 0 0;font-size:11px;color:#6b7280;">Masukkan PIN dari portal <b>edumarket.id</b></p>
          </div>
        </div>
        <button type="button" onclick="closeSchoolPinModal()" title="Tutup" style="width:32px;height:32px;border-radius:10px;border:1px solid #e5e7eb;background:#f9fafb;color:#4b5563;font-size:13px;font-weight:700;cursor:pointer;flex-shrink:0;">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <div id="school-pin-login-fields">
        <label for="input-school-pin-code" style="display:block;font-size:12px;font-weight:700;color:#374151;margin-bottom:6px;">PIN Sekolah</label>
        <input type="password" id="input-school-pin-code" inputmode="numeric" autocomplete="off" placeholder="Ketik PIN Sekolah..." style="width:100%;box-sizing:border-box;padding:12px 14px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:16px;font-size:14px;font-weight:800;letter-spacing:2px;text-align:center;color:#111827;">
      </div>

      <div id="school-pin-change-fields" style="display:none;flex-direction:column;gap:10px;">
        <div>
          <label for="input-old-school-pin" style="display:block;font-size:11px;font-weight:700;color:#374151;margin-bottom:4px;">PIN Lama</label>
          <input type="password" id="input-old-school-pin" inputmode="numeric" autocomplete="off" placeholder="Masukkan PIN Lama..." style="width:100%;box-sizing:border-box;padding:10px 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:14px;font-size:13px;font-weight:800;letter-spacing:2px;text-align:center;color:#111827;">
        </div>
        <div>
          <label for="input-new-school-pin" style="display:block;font-size:11px;font-weight:700;color:#374151;margin-bottom:4px;">PIN Baru</label>
          <input type="password" id="input-new-school-pin" inputmode="numeric" autocomplete="off" placeholder="Buat PIN Baru (min. 4 digit)..." style="width:100%;box-sizing:border-box;padding:10px 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:14px;font-size:13px;font-weight:800;letter-spacing:2px;text-align:center;color:#111827;">
        </div>
        <div>
          <label for="input-confirm-school-pin" style="display:block;font-size:11px;font-weight:700;color:#374151;margin-bottom:4px;">Konfirmasi PIN Baru</label>
          <input type="password" id="input-confirm-school-pin" inputmode="numeric" autocomplete="off" placeholder="Ulangi PIN Baru..." style="width:100%;box-sizing:border-box;padding:10px 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:14px;font-size:13px;font-weight:800;letter-spacing:2px;text-align:center;color:#111827;">
        </div>
      </div>

      <div>
        <p id="school-pin-error-msg" style="margin:0;font-size:11px;font-weight:700;color:#dc2626;display:none;"></p>
        <p id="school-pin-success-msg" style="margin:0;font-size:11px;font-weight:700;color:#059669;display:none;"></p>
      </div>

      <button type="button" id="btn-submit-school-pin" onclick="submitSchoolPinLogin()" style="width:100%;padding:12px 16px;background:#059669;color:#ffffff;border:none;border-radius:16px;font-size:12px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;">
        <i class="fa-solid fa-circle-check"></i> Konfirmasi & Masuk
      </button>
    </div>
  `;
  document.body.appendChild(modal);

  const inputIds = [
    "#input-school-pin-code",
    "#input-old-school-pin",
    "#input-new-school-pin",
    "#input-confirm-school-pin"
  ];
  inputIds.forEach((sel) => {
    const inp = modal.querySelector(sel);
    if (inp) {
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          submitSchoolPinLogin();
        }
      });
    }
  });

  return modal;
}

async function submitSchoolPinLogin() {
  const modal = ensureSchoolPinModal();
  const mode = modal.dataset.pinMode || "login";
  const btnEl = modal.querySelector("#btn-submit-school-pin");
  const npsn = String(getCurrentNpsn() || getExpectedNpsnFromUrlOrPending() || "").trim();
  const schoolId = String(getCurrentSchoolId() || "").trim();
  const expectedNpsn = getExpectedNpsnFromUrlOrPending();

  setPinModalFeedback("", false);
  setPinModalFeedback("", true);

  if (mode === "change") {
    const oldPin = String(modal.querySelector("#input-old-school-pin")?.value || "").trim();
    const newPin = String(modal.querySelector("#input-new-school-pin")?.value || "").trim();
    const confirmPin = String(modal.querySelector("#input-confirm-school-pin")?.value || "").trim();

    if (!oldPin) {
      setPinModalFeedback("Masukkan PIN Lama terlebih dahulu.", true);
      return;
    }
    if (!newPin || newPin.length < 4) {
      setPinModalFeedback("PIN Baru minimal 4 karakter/angka.", true);
      return;
    }
    if (newPin !== confirmPin) {
      setPinModalFeedback("Konfirmasi PIN Baru tidak sama.", true);
      return;
    }
    if (newPin === oldPin) {
      setPinModalFeedback("PIN Baru harus berbeda dari PIN Lama.", true);
      return;
    }

    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan PIN Baru...`;
    }

    try {
      const currentSavedPin = getStoredSchoolPinValue(npsn, schoolId);
      let isOldPinValid = currentSavedPin ? oldPin === currentSavedPin : true;

      if (navigator.onLine && typeof supabaseClient !== "undefined" && supabaseClient) {
        try {
          const { data: rpcOld } = await supabaseClient.rpc("verifikasi_pin_sekolah", {
            p_pin: oldPin,
            p_modul: "absensi"
          });
          if (rpcOld && rpcOld.ok === true) {
            isOldPinValid = true;
          } else if (currentSavedPin && oldPin !== currentSavedPin) {
            isOldPinValid = false;
          }
        } catch (_) {}
      }

      if (!isOldPinValid) {
        setPinModalFeedback("PIN Lama tidak sesuai.", true);
        return;
      }

      saveStoredSchoolPinValue(newPin, npsn, schoolId);
      setActiveSchoolSession(npsn, schoolId, localStorage.getItem("SCHOOL_NAME") || "", true);
      await syncSchoolPinToServerIfAvailable(newPin, npsn, schoolId);

      setPinModalFeedback("PIN Sekolah berhasil diperbarui!", false);
      setTimeout(() => {
        closeSchoolPinModal();
      }, 600);
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Simpan PIN Baru`;
      }
    }
    return;
  }

  const inputEl = modal.querySelector("#input-school-pin-code");
  const pinVal = String((inputEl && inputEl.value) || "").trim();

  if (!pinVal) {
    setPinModalFeedback("Silakan ketik PIN sekolah terlebih dahulu.", true);
    if (inputEl) inputEl.focus();
    return;
  }

  if (!navigator.onLine) {
    const localPin = getStoredSchoolPinValue(npsn, schoolId);
    if (localPin && pinVal === localPin && (npsn || schoolId)) {
      setActiveSchoolSession(npsn, schoolId, localStorage.getItem("SCHOOL_NAME") || "", true);
      applySchoolIdentityToUI();
      setPinModalFeedback("PIN terkonfirmasi (mode offline).", false);
      setTimeout(() => closeSchoolPinModal(), 300);
      return;
    }
    setPinModalFeedback("Perangkat offline. Hubungkan internet untuk konfirmasi PIN.", true);
    return;
  }

  if (btnEl) {
    btnEl.disabled = true;
    btnEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Mengonfirmasi PIN...`;
  }

  try {
    const { data, error } = await supabaseClient.rpc("verifikasi_pin_sekolah", {
      p_pin: pinVal,
      p_modul: "absensi"
    });

    if (error) {
      throw new Error(error.message || "Gagal mengonfirmasi PIN.");
    }

    if (!data || data.ok !== true) {
      const msg = (data && data.message) || "PIN tidak valid atau modul absensi belum aktif.";
      setPinModalFeedback(msg, true);
      return;
    }

    const resolvedNpsn = String(data.npsn || "").trim();
    if (expectedNpsn && resolvedNpsn !== expectedNpsn) {
      setPinModalFeedback(`PIN tidak sesuai dengan NPSN tujuan (${expectedNpsn}).`, true);
      return;
    }

    const resolvedName = String(data.nama_sekolah || "").trim();
    if (data.nama_kepsek || data.kepala_sekolah) {
      localStorage.setItem("PRINCIPAL_NAME", String(data.nama_kepsek || data.kepala_sekolah).trim());
    }
    if (data.nip_kepsek || data.nip) {
      localStorage.setItem("PRINCIPAL_NIP", String(data.nip_kepsek || data.nip).trim());
    }

    saveStoredSchoolPinValue(pinVal, resolvedNpsn, data.sekolah_id);
    setActiveSchoolSession(resolvedNpsn, data.sekolah_id, resolvedName, true);
    applySchoolIdentityToUI();

    if (window.location.search.includes("npsn=")) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    await loadSchoolSettingsFromServer(resolvedNpsn, data.sekolah_id);
    if (typeof autoDownloadMasterStudents === "function") {
      await autoDownloadMasterStudents();
    }
    const studentsLoaded = await fetchAndStoreStudentsFromServer(resolvedNpsn, data.sekolah_id);
    await loadHariLiburFromServer();

    const finalSchoolName = (localStorage.getItem("SCHOOL_NAME") || resolvedName || `NPSN ${resolvedNpsn}`).trim();
    setPinModalFeedback(
      `PIN terkonfirmasi: ${finalSchoolName} (${studentsLoaded.length} siswa dimuat).`,
      false
    );

    setTimeout(() => {
      closeSchoolPinModal();
      alert(`Konfirmasi PIN berhasil! Sekolah aktif: ${finalSchoolName}`);
    }, 350);
  } catch (err) {
    setPinModalFeedback(
      err && err.message ? err.message : "Terjadi kesalahan saat konfirmasi PIN.",
      true
    );
  } finally {
    if (btnEl) {
      btnEl.disabled = false;
      btnEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> Konfirmasi & Masuk`;
    }
  }
}

function normalizeStudentFromServerRow(row, fallbackNpsn, fallbackSchoolId) {
  const r = row || {};
  const npsnVal = String(r.npsn || fallbackNpsn || getCurrentNpsn() || "").trim();
  const schoolIdVal = String(r.sekolah_id || r.school_id || fallbackSchoolId || getCurrentSchoolId() || "").trim();
  const idSiswaVal = String(r.id_siswa || r.id || r.kode_siswa || r.nisn || r.nis || "").trim();
  const namaVal = String(r.nama_lengkap || r.nama || r.nama_siswa || "").trim();
  const kelasVal = String(r.kelas || r.rombel || r.nama_kelas || "Umum").trim();
  const nipdVal = String(r.nipd || r.NIPD || r.nis || r.NIS || "").trim();
  const nisnVal = String(r.nisn || r.NISN || "-").trim();
  const dapodikObj = r.dapodik_data && typeof r.dapodik_data === "object" ? r.dapodik_data : {};
  const hpVal = normalizeDapodikPhoneDigits(r.no_hp || r.hp || dapodikObj["HP"] || dapodikObj["Telepon"] || "");
  const qrVal = String(r.kode_qr || r.qr_code_key || buildUniqueQrCode(npsnVal, idSiswaVal, 3) || idSiswaVal).trim();
  const statusRaw = String(r.status || "Aktif").toLowerCase();
  const isActive = r.active !== undefined ? Boolean(r.active) : !statusRaw.includes("non");

  return {
    db_id: r.id || null,
    npsn: npsnVal,
    sekolah_id: schoolIdVal || null,
    id_siswa: idSiswaVal,
    nis: nipdVal || "-",
    nipd: nipdVal,
    nisn: nisnVal || "-",
    nama: namaVal,
    nama_lengkap: namaVal,
    kelas: kelasVal || "Umum",
    jk: String(r.jk || r.jenis_kelamin || dapodikObj["JK"] || "").trim(),
    ttl: String(r.ttl || r.tempat_tanggal_lahir || "-").trim(),
    no_hp: hpVal,
    dapodik_data: dapodikObj,
    kode_qr: qrVal,
    qr_code_key: qrVal,
    active: isActive
  };
}

async function fetchAndStoreStudentsFromServer(targetNpsn, targetSchoolId) {
  const npsn = String(targetNpsn || getCurrentNpsn() || "").trim();
  const schoolId = String(targetSchoolId || getCurrentSchoolId() || "").trim();
  if (!navigator.onLine || typeof supabaseClient === "undefined" || !supabaseClient) return [];
  if (!npsn && !schoolId) return [];

  try {
    let rows = [];

    if (npsn) {
      const resByNpsn = await supabaseClient.from("siswa").select("*").eq("npsn", npsn);
      if (!resByNpsn.error && Array.isArray(resByNpsn.data) && resByNpsn.data.length > 0) {
        rows = resByNpsn.data;
      }
    }

    if (rows.length === 0 && schoolId) {
      const resBySchool = await supabaseClient.from("siswa").select("*").eq("sekolah_id", schoolId);
      if (!resBySchool.error && Array.isArray(resBySchool.data) && resBySchool.data.length > 0) {
        rows = resBySchool.data;
      }
    }

    if (rows.length === 0 && npsn) {
      const resAll = await supabaseClient.from("siswa").select("*");
      if (!resAll.error && Array.isArray(resAll.data)) {
        rows = resAll.data.filter((item) => {
          const itemNpsn = String(item.npsn || "").trim();
          const itemSchoolId = String(item.sekolah_id || item.school_id || "").trim();
          return (npsn && itemNpsn === npsn) || (schoolId && itemSchoolId === schoolId);
        });
      }
    }

    const normalized = rows
      .map((r) => normalizeStudentFromServerRow(r, npsn, schoolId))
      .filter((s) => s.id_siswa && s.nama);

    if (normalized.length > 0) {
      if (!db) await initDatabase();
      await new Promise((resolve) => {
        const tx = db.transaction("students", "readwrite");
        const store = tx.objectStore("students");
        store.clear();
        normalized.forEach((st) => store.put(st));
        tx.oncomplete = resolve;
        tx.onerror = resolve;
      });
    }

    cachedStudents = normalized;
    filterStudentsList();
    renderClassSummaryBadges();
    populateClassDropdowns();

    const dashView = document.getElementById("view-dashboard");
    if (dashView && !dashView.classList.contains("hidden") && typeof renderDashboardClassSummary === "function") {
      renderDashboardClassSummary(normalized, "dashboard-class-summary");
    }
    return normalized;
  } catch (e) {
    return [];
  }
}

async function promptDirectSchoolLoginIfNeeded() {
  const urlParams = new URLSearchParams(window.location.search);
  const urlPin = (urlParams.get("pin") || "").trim();
  const urlNpsn = (urlParams.get("npsn") || "").trim();
  const urlSchoolId = (urlParams.get("sekolah_id") || urlParams.get("school_id") || "").trim();

  if (urlNpsn || urlSchoolId) {
    const currentVerifiedNpsn = getCurrentNpsn();
    const alreadyVerifiedTarget =
      isSchoolPinVerifiedForSession(urlNpsn) &&
      (!urlNpsn || currentVerifiedNpsn === urlNpsn);

    if (alreadyVerifiedTarget) {
      applySchoolIdentityToUI();
      return true;
    }

    localStorage.removeItem("SCHOOL_PIN_VERIFIED");
    localStorage.removeItem("SCHOOL_ID");
    localStorage.removeItem("SCHOOL_NAME");
    currentUserRole = "PETUGAS";
    localStorage.setItem("USER_ROLE", "PETUGAS");
    if (typeof updateRoleUI === "function") updateRoleUI();
    if (typeof ACTIVE_SCHOOL_ID !== "undefined") {
      ACTIVE_SCHOOL_ID = "";
    }
    if (urlNpsn) {
      localStorage.setItem("PENDING_SCHOOL_NPSN", urlNpsn);
      if (typeof ACTIVE_NPSN !== "undefined") {
        ACTIVE_NPSN = urlNpsn;
      }
    }

    applySchoolIdentityToUI();
    openSchoolPinModal(urlNpsn);
    return false;
  }

  if (urlPin && navigator.onLine) {
    const modal = ensureSchoolPinModal();
    const inputEl = modal.querySelector("#input-school-pin-code");
    if (inputEl) inputEl.value = urlPin;
    await submitSchoolPinLogin();
    if (isSchoolPinVerifiedForSession()) return true;
  }

  if (isSchoolPinVerifiedForSession()) {
    applySchoolIdentityToUI();
    return true;
  }

  applySchoolIdentityToUI();
  openSchoolPinModal();
  return false;
}

async function loadPengaturanWaktuFromServer(targetNpsn, targetSchoolId) {
  const npsn = String(targetNpsn || getCurrentNpsn() || "").trim();
  const schoolId = String(targetSchoolId || getCurrentSchoolId() || "").trim();
  if (!navigator.onLine || typeof supabaseClient === "undefined" || !supabaseClient) return;
  if (!npsn && !schoolId) return;

  try {
    let q = supabaseClient.from("pengaturan_waktu").select("npsn, sekolah_id, kunci_waktu, nilai");
    q = npsn ? q.eq("npsn", npsn) : q.eq("sekolah_id", schoolId);
    const { data, error } = await q;
    if (error) throw error;

    if (Array.isArray(data) && data.length > 0) {
      const timeObj = {};
      data.forEach((row) => {
        if (row && row.kunci_waktu) {
          timeObj[String(row.kunci_waktu).trim()] = row.nilai ?? "";
        }
      });
      applyTimeSettingsFromCloud(timeObj);
    }
  } catch (e) {
    console.warn("Gagal memuat pengaturan_waktu dari server:", e && e.message ? e.message : e);
  }
}

async function loadSchoolSettingsFromServer(targetNpsn, targetSchoolId) {
  const npsn = String(targetNpsn || getCurrentNpsn() || "").trim();
  const schoolId = String(targetSchoolId || getCurrentSchoolId() || "").trim();
  if (!navigator.onLine || typeof supabaseClient === "undefined" || !supabaseClient) return;
  if (!npsn && !schoolId) return;

  try {
    let data = [];
    if (npsn) {
      const res = await supabaseClient.from("pengaturan").select("kunci, nilai, sekolah_id, npsn").eq("npsn", npsn);
      if (!res.error && Array.isArray(res.data)) data = res.data;
    }
    if (data.length === 0 && schoolId) {
      const resById = await supabaseClient.from("pengaturan").select("kunci, nilai, sekolah_id, npsn").eq("sekolah_id", schoolId);
      if (!resById.error && Array.isArray(resById.data)) data = resById.data;
    }

    if (Array.isArray(data) && data.length > 0) {
      data.forEach((row) => {
        const key = String(row.kunci || "").trim();
        const val = String(row.nilai || "").trim();
        if ((row.npsn || row.sekolah_id) && (!getCurrentNpsn() || !getCurrentSchoolId())) {
          setActiveSchoolSession(row.npsn || npsn, row.sekolah_id || schoolId, "", isSchoolPinVerifiedForSession());
        }
        if (key === "SCHOOL_NAME" && val) localStorage.setItem("SCHOOL_NAME", val);
        if (key === "PRINCIPAL_NAME") localStorage.setItem("PRINCIPAL_NAME", val);
        if (key === "PRINCIPAL_NIP") localStorage.setItem("PRINCIPAL_NIP", val);
        if (key === "IS_PLT_KEPSEK") {
          localStorage.setItem("IS_PLT_KEPSEK", String(val.toLowerCase() === "true" || val === "1"));
        }
      });
    }

    const autoPeriod = computeAutoAcademicPeriod(new Date());
    localStorage.setItem("ACADEMIC_YEAR", autoPeriod.academicYear);
    localStorage.setItem("SEMESTER", autoPeriod.semester);
    applySchoolIdentityToUI();

    await loadPengaturanWaktuFromServer(npsn, schoolId);
  } catch (e) {
    applySchoolIdentityToUI();
  }
}

function extractSequenceNumberInfo(studentList) {
  let maxNum = 0;
  let padLen = 3;

  (studentList || []).forEach((s) => {
    const rawId = String((s && s.id_siswa) || "").trim();
    const rawQr = String((s && (s.kode_qr || s.qr_code_key)) || "").trim();
    const npsnVal = String((s && s.npsn) || getCurrentNpsn() || "").trim();

    let suffixDigits = "";
    const trailingMatch = rawId.match(/(\d+)$/);
    if (trailingMatch) {
      suffixDigits = trailingMatch[1];
    } else if (rawQr) {
      const withoutNpsn = npsnVal && rawQr.startsWith(npsnVal) ? rawQr.slice(npsnVal.length) : rawQr;
      const qrMatch = withoutNpsn.match(/(\d+)$/);
      if (qrMatch) suffixDigits = qrMatch[1];
    }

    if (suffixDigits) {
      const parsed = parseInt(suffixDigits, 10);
      if (!isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
        padLen = Math.max(3, suffixDigits.length);
      }
    }
  });

  return { maxNum, padLen };
}

function formatSequenceCode(num, padLen) {
  const width = Math.max(3, Number(padLen) || 3);
  return String(num).padStart(width, "0");
}

function buildUniqueQrCode(npsn, seqOrId, padLen) {
  const cleanNpsn = String(npsn || "").trim();
  const rawVal = String(seqOrId || "").trim();
  if (!rawVal) return "";

  let seqCode = rawVal;
  if (/^\d+$/.test(rawVal)) {
    const width = Math.max(3, Number(padLen) || Math.max(3, rawVal.length));
    seqCode = String(parseInt(rawVal, 10)).padStart(width, "0");
  } else {
    const trailingDigits = rawVal.match(/(\d+)$/);
    if (trailingDigits) {
      const width = Math.max(3, Number(padLen) || Math.max(3, trailingDigits[1].length));
      seqCode = String(parseInt(trailingDigits[1], 10)).padStart(width, "0");
    }
  }

  if (cleanNpsn && seqCode.startsWith(cleanNpsn)) {
    return seqCode;
  }
  return cleanNpsn ? `${cleanNpsn}${seqCode}` : seqCode;
}

function resolveNisNipd(studentObj) {
  const s = studentObj || {};
  const nipdVal = String(s.nipd || s.NIPD || "").trim();
  const nisVal = String(s.nis || s.NIS || "").trim();
  return nipdVal || nisVal || "-";
}

function getAvailableClassesFromStudents() {
  const fromCache = Array.isArray(cachedStudents)
    ? cachedStudents.map((s) => String((s && s.kelas) || "").trim())
    : [];
  return [...new Set(fromCache.filter(Boolean))].sort((a, b) => a.localeCompare(b, "id"));
}

function escapeHtmlAttr(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function ensureAddStudentFormControls() {
  const modal = document.getElementById("add-student-modal");
  if (!modal) return { nisNipdEl: null, kelasEl: null };

  let nisNipdEl = modal.querySelector("#new-std-nis-nipd") || modal.querySelector("#new-std-nipd");
  const nisnEl = modal.querySelector("#new-std-nisn");
  if (!nisNipdEl && nisnEl) {
    const parentBox = nisnEl.parentElement;
    if (parentBox) {
      const wrapper = document.createElement("div");
      wrapper.id = "wrap-new-std-nis-nipd";
      wrapper.className = "mt-3";
      wrapper.innerHTML = `
        <label class="block text-xs font-bold text-gray-700 mb-1">NIS / NIPD</label>
        <input type="text" id="new-std-nis-nipd" placeholder="Nomor Induk Siswa / NIPD" class="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none focus:border-emerald-600">
      `;
      parentBox.insertAdjacentElement("afterend", wrapper);
      nisNipdEl = modal.querySelector("#new-std-nis-nipd");
    }
  }

  const classes = getAvailableClassesFromStudents();
  const selectOptionsHtml =
    '<option value="">-- Pilih Kelas --</option>' +
    classes.map((cls) => `<option value="${escapeHtmlAttr(cls)}">${escapeHtmlAttr(cls)}</option>`).join("");

  let kelasEl = modal.querySelector("#new-std-kelas");
  if (kelasEl) {
    const prevVal = String(kelasEl.value || "").trim();
    if (kelasEl.tagName !== "SELECT") {
      const selectEl = document.createElement("select");
      selectEl.id = "new-std-kelas";
      selectEl.className =
        kelasEl.className ||
        "w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:border-emerald-600";
      kelasEl.parentNode.replaceChild(selectEl, kelasEl);
      kelasEl = selectEl;
    }
    kelasEl.innerHTML = selectOptionsHtml;
    if (prevVal && classes.includes(prevVal)) {
      kelasEl.value = prevVal;
    }
  }

  return { nisNipdEl, kelasEl };
}

function getSelectedKelasValue(kelasEl) {
  if (!kelasEl) return "";
  const directVal = String(kelasEl.value || "").trim();
  if (directVal) return directVal;
  if (kelasEl.tagName === "SELECT" && kelasEl.selectedIndex >= 0) {
    const opt = kelasEl.options[kelasEl.selectedIndex];
    return String((opt && (opt.value || opt.textContent)) || "").trim();
  }
  return "";
}

function renderMenuModalGrid() {
  const grid = document.getElementById("menu-grid-box");
  if (!grid) return;
  const isAdmin = currentUserRole === "ADMIN";

  const items = [
    { label: "Unggah Kolektif", icon: "fa-file-excel", color: "emerald", action: "toggleView('upload-batch')", adminOnly: true },
    { label: "Tambah Siswa", icon: "fa-user-plus", color: "teal", action: "toggleAddStudentModal()", adminOnly: true },
    { label: "Edit Data Siswa", icon: "fa-user-pen", color: "indigo", action: "toggleView('edit-students')", adminOnly: true },
    { label: "Atur Hari Libur", icon: "fa-calendar-day", color: "amber", action: "toggleView('hari-libur')", adminOnly: true },
    { label: "Tindak Lanjut", icon: "fa-user-shield", color: "rose", action: "toggleView('tindak-lanjut')", adminOnly: true },
    { label: "Pindah/Naik Kelas", icon: "fa-graduation-cap", color: "purple", action: "toggleView('promotion')", adminOnly: true },
    { label: "Laporan Rekap", icon: "fa-file-invoice", color: "blue", action: "bukaHalamanLaporan()", adminOnly: true },
    { label: "Cetak QR Code", icon: "fa-print", color: "indigo", action: "bukaHalamanCetakQR()", adminOnly: true },
    { label: "Kode Aktivasi", icon: "fa-bell", color: "teal", action: "bukaHalamanCetakAktivasi()", adminOnly: true },
    { label: "Ganti PIN Sekolah", icon: "fa-key", color: "amber", action: "openChangeSchoolPinModal()", adminOnly: true },
    { label: "Kirim Presensi Ke Wali", icon: "fa-brands fa-whatsapp", color: "emerald", action: "openWaWaliBroadcastModal('PAGI')", adminOnly: false },
    { label: "Tentang Aplikasi", icon: "fa-circle-info", color: "teal", action: "toggleView('about')", adminOnly: false },
    { label: "Baca Panduan", icon: "fa-book-open", color: "blue", action: "window.location.href='baca-panduan.html'", adminOnly: false },
    { label: "Pengaturan", icon: "fa-gear", color: "purple", action: "toggleView('settings')", adminOnly: true }
  ];

  const htmlContent = items.map((item) => {
    const isDisabled = item.adminOnly && !isAdmin;
    const iconPrefix = String(item.icon || "").startsWith("fa-brands ") ? "" : "fa-solid ";
    if (isDisabled) {
      return `
        <div onclick="alert('Menu khusus Admin! Silakan login admin terlebih dahulu.')" class="p-3 bg-gray-100 border border-gray-200 rounded-2xl flex flex-col items-center justify-center gap-1.5 opacity-50 cursor-not-allowed">
          <i class="${iconPrefix}${item.icon} text-xl text-gray-400"></i>
          <span class="text-xs font-bold text-gray-500">${item.label}</span>
        </div>
      `;
    }
    return `
      <button onclick="toggleMenuModal(); ${item.action};" class="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-1.5 hover:bg-${item.color}-50 transition">
        <i class="${iconPrefix}${item.icon} text-xl text-${item.color}-600"></i>
        <span class="text-xs font-bold text-gray-800">${item.label}</span>
      </button>
    `;
  }).join("");

  grid.innerHTML = htmlContent;
}

function getTodayTimeConfig(dateObj) {
  const dayKeys = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const dayKey = dayKeys[dateObj.getDay()];
  const def = DEFAULT_TIME_CONFIGS[dayKey];

  const rawActive = localStorage.getItem(`DAY_ACTIVE_${dayKey}`);
  const active = parseBool(rawActive, def.active);

  const rawPStart = localStorage.getItem(`TIME_${dayKey}_PAGI_START`);
  const rawPLimit = localStorage.getItem(`TIME_${dayKey}_PAGI_LIMIT`);
  const rawSStart = localStorage.getItem(`TIME_${dayKey}_SIANG_START`);
  const rawSLimit = localStorage.getItem(`TIME_${dayKey}_SIANG_LIMIT`);

  const pStart = padZeroTime(rawPStart && rawPStart.includes(":") ? rawPStart : def.pStart);
  const pLimit = padZeroTime(rawPLimit && rawPLimit.includes(":") ? rawPLimit : def.pLimit);
  const sStart = padZeroTime(rawSStart && rawSStart.includes(":") ? rawSStart : def.sStart);
  const sLimit = padZeroTime(rawSLimit && rawSLimit.includes(":") ? rawSLimit : def.sLimit);

  return { dayKey, active, pStart, pLimit, sStart, sLimit };
}

function autoDetectOrSyncSessionMode(timeStr, targetDateObj) {
  if (!targetDateObj) targetDateObj = new Date();
  const timeClean = padZeroTime(timeStr);
  const config = getTodayTimeConfig(targetDateObj);
  const textEl = document.getElementById("session-mode-text");
  const iconEl = document.getElementById("session-icon");

  if (!config.active) {
    if (textEl) textEl.innerText = "Hari Libur";
    if (iconEl) iconEl.className = "fa-solid fa-umbrella-beach text-amber-400 text-xs";
    currentScanSession = "PAGI";
    return;
  }

  if (timeClean < config.pStart) {
    if (textEl) textEl.innerText = "Belum Mulai";
    if (iconEl) iconEl.className = "fa-solid fa-hourglass-start text-amber-400 text-xs";
    currentScanSession = "PAGI";
  } else if (timeClean >= config.pStart && timeClean <= config.pLimit) {
    if (textEl) textEl.innerText = "Mode Pagi";
    if (iconEl) iconEl.className = "fa-solid fa-sun text-amber-400 text-xs";
    currentScanSession = "PAGI";
  } else if (timeClean > config.pLimit && timeClean < config.sStart) {
    if (textEl) textEl.innerText = "Terlambat";
    if (iconEl) iconEl.className = "fa-solid fa-triangle-exclamation text-amber-400 text-xs";
    currentScanSession = "PAGI";
  } else if (timeClean >= config.sStart && timeClean <= config.sLimit) {
    if (textEl) textEl.innerText = "Mode Siang";
    if (iconEl) iconEl.className = "fa-solid fa-cloud-sun text-blue-400 text-xs";
    currentScanSession = "SIANG";
  } else {
    if (textEl) textEl.innerText = "Selesai";
    if (iconEl) iconEl.className = "fa-solid fa-circle-check text-emerald-400 text-xs";
    currentScanSession = "SIANG";
  }
}

function getWitaDateAndTimeParts(dateObj = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).formatToParts(dateObj);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const dateStr = `${map.year}-${map.month}-${map.day}`;
  const timeStr = `${map.hour}:${map.minute}:${map.second}`;
  const dtWita = new Date(`${dateStr}T${timeStr}+08:00`);
  return { dateStr, timeStr, dtWita };
}

function addOneSecondToHHMM(hhmm) {
  const clean = padZeroTime(hhmm || "13:45");
  const [hStr, mStr] = clean.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return "13:45:01";
  const totalSec = h * 3600 + m * 60 + 1;
  const clamped = Math.min(totalSec, 23 * 3600 + 59 * 59);
  const outH = String(Math.floor(clamped / 3600)).padStart(2, "0");
  const outM = String(Math.floor((clamped % 3600) / 60)).padStart(2, "0");
  const outS = String(clamped % 60).padStart(2, "0");
  return `${outH}:${outM}:${outS}`;
}

async function checkAndFinalizeAttendanceAfterCutoff() {
  if (window.__finalisasiAbsensiRunning) return null;
  if (typeof isSchoolPinVerifiedForSession === "function" && !isSchoolPinVerifiedForSession()) {
    return null;
  }

  const npsn = typeof getCurrentNpsn === "function" ? String(getCurrentNpsn() || "").trim() : "";
  if (!npsn || !navigator.onLine || typeof supabaseClient === "undefined" || !supabaseClient) {
    return null;
  }

  const { dateStr, timeStr, dtWita } = getWitaDateAndTimeParts(new Date());
  if (!dtWita || Number.isNaN(dtWita.getTime()) || dtWita.getDay() === 0) return null;

  const config = typeof getTodayTimeConfig === "function" ? getTodayTimeConfig(dtWita) : null;
  if (!config || !config.active || !config.sLimit) return null;

  const cutoffTime = addOneSecondToHHMM(config.sLimit);
  if (timeStr < cutoffTime) return null;

  const guardKey = `FINALIZED_ABSENSI_${npsn}_${dateStr}`;
  if (localStorage.getItem(guardKey) === "1") return null;

  const failKey = `FINALIZED_FAIL_${npsn}_${dateStr}`;
  const lastFail = Number(localStorage.getItem(failKey) || 0);
  if (lastFail && Date.now() - lastFail < 15 * 60 * 1000) return null;

  if (typeof getScannerHolidayInfo === "function") {
    const info = getScannerHolidayInfo(dateStr);
    if (info && info.isHoliday) {
      localStorage.setItem(guardKey, "1");
      localStorage.removeItem(failKey);
      return { ok: true, skipped: true, reason: "HARI_LIBUR" };
    }
  }

  window.__finalisasiAbsensiRunning = true;
  try {
    const { data, error } = await supabaseClient.rpc("finalisasi_absensi_harian", {
      p_npsn: npsn,
      p_tanggal: dateStr
    });

    if (error || (data && data.ok === false)) {
      localStorage.setItem(failKey, String(Date.now()));
      console.warn("Gagal finalisasi_absensi_harian:", error?.message || data?.error || "RPC ok:false");
      return null;
    }

    localStorage.removeItem(failKey);
    localStorage.setItem(guardKey, "1");
    return data;
  } catch (err) {
    localStorage.setItem(failKey, String(Date.now()));
    console.warn("Error jaringan saat finalisasi_absensi_harian:", err);
    return null;
  } finally {
    window.__finalisasiAbsensiRunning = false;
  }
}

function toggleTimeModeSetting() {
  if (!isManualTimeMode) {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const todayStr = `${year}-${month}-${day}`;
    const nowTimeStr = padZeroTime(d.toTimeString().split(" ")[0].substring(0, 5));

    const inputDate = prompt("Mode Manual: Tanggal Scan (YYYY-MM-DD):", todayStr);
    if (!inputDate || !inputDate.trim()) return;
    const inputTime = prompt("Mode Manual: Jam Scan (HH:MM):", nowTimeStr);
    if (!inputTime || !inputTime.trim()) return;

    isManualTimeMode = true;
    customScanDateOverride = formatCleanDateLocal(inputDate.trim());
    customScanTimeOverride = padZeroTime(inputTime.trim());
  } else {
    isManualTimeMode = false;
    customScanDateOverride = null;
    customScanTimeOverride = null;
  }

  updateTimeModeIndicator();
  refreshRealtimeSessionUI();
}

function updateTimeModeIndicator() {
  const indicator = document.getElementById("scan-mode-indicator");
  if (!indicator) return;
  if (isManualTimeMode && customScanDateOverride && customScanTimeOverride) {
    indicator.innerText = `MANUAL (${customScanDateOverride} ${customScanTimeOverride})`;
  } else {
    indicator.innerText = "Mode Waktu: AUTO (Realtime)";
  }
}

function refreshRealtimeSessionUI() {
  let activeDateObj = new Date();
  let activeTimeStr = padZeroTime(activeDateObj.toTimeString().split(" ")[0].substring(0, 5));

  if (isManualTimeMode && customScanDateOverride && customScanTimeOverride) {
    activeDateObj = new Date(customScanDateOverride + "T00:00:00");
    activeTimeStr = customScanTimeOverride;
  }

  autoDetectOrSyncSessionMode(activeTimeStr, activeDateObj);
}

function normalizeDapodikPhoneDigits(rawVal) {
  let digits = String(rawVal ?? "").replace(/\.0$/, "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  else if (digits.startsWith("8")) digits = "62" + digits;
  return digits.length >= 10 ? digits : "";
}

function normalizeDapodikPhone(rawVal) {
  return normalizeDapodikPhoneDigits(rawVal);
}

function pickCaseInsensitiveField(rawMap, keys = []) {
  if (!rawMap || typeof rawMap !== "object") return null;
  const entries = Object.entries(rawMap);

  for (let i = 0; i < keys.length; i++) {
    const target = String(keys[i] || "").replace(/\s+/g, " ").trim().toLowerCase();
    if (!target) continue;

    for (let j = 0; j < entries.length; j++) {
      const [k, v] = entries[j];
      const cleanKey = String(k || "").replace(/\s+/g, " ").trim().toLowerCase();
      if (cleanKey === target && v !== undefined && v !== null && String(v).trim() !== "") {
        return String(v).trim();
      }
    }
  }
  return null;
}

function buildDapodikHeadersList(headerRow = [], subHeaderRow = []) {
  let lastGroup = "";
  const maxLen = Math.max(
    Array.isArray(headerRow) ? headerRow.length : 0,
    Array.isArray(subHeaderRow) ? subHeaderRow.length : 0
  );

  const result = [];
  for (let idx = 0; idx < maxLen; idx++) {
    const mainTitle = String((headerRow && headerRow[idx]) ?? "").replace(/\r?\n/g, " ").trim();
    const subTitle = String((subHeaderRow && subHeaderRow[idx]) ?? "").replace(/\r?\n/g, " ").trim();
    const isUnnamed = !mainTitle || /^unnamed:\s*\d+$/i.test(mainTitle);

    if (!isUnnamed && subTitle && subTitle.toLowerCase() !== mainTitle.toLowerCase()) {
      lastGroup = mainTitle;
      result.push(`${mainTitle} - ${subTitle}`);
    } else if (isUnnamed && subTitle && lastGroup) {
      result.push(`${lastGroup} - ${subTitle}`);
    } else if (!isUnnamed) {
      lastGroup = mainTitle;
      result.push(mainTitle);
    } else if (subTitle) {
      result.push(subTitle);
    } else {
      result.push(`Kolom_${idx + 1}`);
    }
  }
  return result;
}

function extractAllDapodikFieldsFromRow(headers = [], rowCells = [], existingMeta = {}) {
  const fullData = { ...(existingMeta.dapodik_data || {}) };

  if (Array.isArray(headers) && headers.length > 0 && Array.isArray(rowCells)) {
    headers.forEach((key, idx) => {
      const val = rowCells[idx];
      if (val !== undefined && val !== null && String(val).trim() !== "") {
        fullData[key] = typeof val === "string" ? val.trim() : val;
      }
    });
  }

  const rawHpCandidate =
    pickCaseInsensitiveField(fullData, ["hp", "no hp", "no. hp", "nomor hp"]) ||
    existingMeta.no_hp ||
    pickCaseInsensitiveField(fullData, ["telepon", "no telepon", "no. telepon"]) ||
    "";

  const cleanHp = normalizeDapodikPhone(rawHpCandidate);
  const nama = String(
    existingMeta.nama ||
    existingMeta.nama_siswa ||
    pickCaseInsensitiveField(fullData, ["nama", "nama lengkap", "nama peserta didik"]) ||
    ""
  ).trim();
  const nipd = String(
    existingMeta.nipd ||
    existingMeta.nis ||
    pickCaseInsensitiveField(fullData, ["nipd", "nis"]) ||
    ""
  ).trim();
  const nisn = String(
    existingMeta.nisn ||
    pickCaseInsensitiveField(fullData, ["nisn"]) ||
    "-"
  ).trim();
  const kelas = String(
    existingMeta.kelas ||
    existingMeta.rombel ||
    pickCaseInsensitiveField(fullData, ["rombel saat ini", "rombel", "kelas"]) ||
    "Umum"
  ).trim();
  const jk = String(existingMeta.jk || pickCaseInsensitiveField(fullData, ["jk", "jenis kelamin"]) || "").trim();

  const tempatLahir = String(pickCaseInsensitiveField(fullData, ["tempat lahir"]) || "").trim();
  const tglLahir = String(pickCaseInsensitiveField(fullData, ["tanggal lahir"]) || "").trim();
  const computedTtl = [tempatLahir, tglLahir].filter(Boolean).join(", ");
  const ttl = String(existingMeta.ttl || computedTtl || "-").trim();

  return {
    ...existingMeta,
    nis: nipd || "-",
    nipd: nipd,
    nisn: nisn || "-",
    nama: nama,
    kelas: kelas || "Umum",
    jk: jk,
    no_hp: cleanHp,
    ttl: ttl || "-",
    dapodik_data: fullData
  };
}

async function parseExcelAllColumnsFallback(file) {
  if (typeof XLSX === "undefined" || !file) return [];

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  if (!workbook || !Array.isArray(workbook.SheetNames) || workbook.SheetNames.length === 0) {
    return [];
  }

  const preferredSheet =
    workbook.SheetNames.find((name) => String(name).toLowerCase().includes("peserta didik")) ||
    workbook.SheetNames[0];
  const sheet = workbook.Sheets[preferredSheet];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
  if (!Array.isArray(rows) || rows.length < 2) return [];

  let headerRowIdx = rows.findIndex((r) =>
    Array.isArray(r) &&
    r.some((cell) => String(cell ?? "").trim().toLowerCase() === "nama") &&
    r.some((cell) => String(cell ?? "").trim().toLowerCase().includes("nisn") || String(cell ?? "").trim().toLowerCase().includes("nipd"))
  );
  if (headerRowIdx < 0) headerRowIdx = 0;

  const headerRow = rows[headerRowIdx] || [];
  const nextRow = rows[headerRowIdx + 1] || [];
  const looksLikeSubHeader =
    Array.isArray(nextRow) &&
    nextRow.some((c) => ["tahun lahir", "jenjang pendidikan", "pekerjaan", "penghasilan", "nik"].includes(String(c ?? "").trim().toLowerCase()));

  const headers = buildDapodikHeadersList(headerRow, looksLikeSubHeader ? nextRow : []);
  const dataStartIdx = headerRowIdx + (looksLikeSubHeader ? 2 : 1);

  const items = [];
  for (let i = dataStartIdx; i < rows.length; i++) {
    const cells = rows[i] || [];
    const mapped = extractAllDapodikFieldsFromRow(headers, cells, {});
    if (mapped.nama) {
      items.push(mapped);
    }
  }
  return items;
}

async function previewCSVFile() {
  const fileInput = document.getElementById("input-csv-file");
  const file = fileInput && fileInput.files && fileInput.files[0];
  if (!file) return;

  const npsn = getCurrentNpsn();
  const previewContainer = document.getElementById("csv-preview-container");
  const previewCount = document.getElementById("csv-preview-count");
  const previewBox = document.getElementById("csv-preview-table-box");
  const fileName = String(file.name || "").toLowerCase();
  const isExcel = fileName.endsWith(".xlsx") || fileName.endsWith(".xls") || fileName.endsWith(".ods");

  try {
    parsedBatchStudents = [];

    if (isExcel) {
      const excelRows = await parseExcelAllColumnsFallback(file);
      parsedBatchStudents = excelRows.map((st, idx) => {
        const seqCode = formatSequenceCode(idx + 1, 3);
        const qrKey = buildUniqueQrCode(npsn, seqCode, 3);
        return {
          id_siswa: seqCode,
          nis: st.nis,
          nipd: st.nipd,
          nisn: st.nisn,
          nama: st.nama,
          kelas: st.kelas,
          jk: st.jk,
          no_hp: st.no_hp,
          ttl: st.ttl,
          dapodik_data: st.dapodik_data || {},
          kode_qr: qrKey,
          qr_code_key: qrKey,
          active: true
        };
      });
    }

    if (
      parsedBatchStudents.length === 0 &&
      window.DapodikImporter &&
      typeof window.DapodikImporter.parseDapodikFile === "function"
    ) {
      const res = await window.DapodikImporter.parseDapodikFile(file, { npsn });
      const rawList = Array.isArray(res && res.students) ? res.students : [];
      const rawHeaders = Array.isArray(res && res.headers) ? res.headers : [];

      parsedBatchStudents = rawList
        .map((st, idx) => {
          const seqCode = formatSequenceCode(idx + 1, 3);
          const qrKey = buildUniqueQrCode(npsn, seqCode, 3);
          const extra = extractAllDapodikFieldsFromRow(rawHeaders, [], {
            ...st,
            dapodik_data: st.dapodik_data || st.raw || {}
          });

          return {
            id_siswa: seqCode,
            nis: extra.nis,
            nipd: extra.nipd,
            nisn: extra.nisn,
            nama: extra.nama || st.nama || st.nama_siswa || "",
            kelas: extra.kelas,
            jk: extra.jk,
            no_hp: extra.no_hp,
            ttl: extra.ttl,
            dapodik_data: extra.dapodik_data,
            kode_qr: qrKey,
            qr_code_key: qrKey,
            active: true
          };
        })
        .filter((s) => s.nama);
    }

    if (parsedBatchStudents.length === 0 && !isExcel) {
      const text = await file.text();
      const lines = text.split(/\r\n|\n/);
      const rawCsvHeaders = lines[0] ? parseCSVLine(lines[0]) : [];
      let seqCounter = 0;

      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const cols = parseCSVLine(lines[i]);

        if (cols.length >= 3 && cols[2]) {
          seqCounter += 1;
          const seqCode = formatSequenceCode(seqCounter, 3);
          const nipdVal = String(cols[5] || cols[1] || "").trim();
          const qrKey = buildUniqueQrCode(npsn, seqCode, 3);
          const extra = extractAllDapodikFieldsFromRow(rawCsvHeaders, cols, {
            nis: nipdVal || "-",
            nipd: nipdVal,
            nisn: cols[1] || "-",
            nama: cols[2] || "",
            kelas: cols[3] || "Umum",
            ttl: cols[4] || "-"
          });

          parsedBatchStudents.push({
            id_siswa: seqCode,
            nis: extra.nis,
            nipd: extra.nipd,
            nisn: extra.nisn,
            nama: extra.nama,
            kelas: extra.kelas,
            jk: extra.jk,
            no_hp: extra.no_hp,
            ttl: extra.ttl,
            dapodik_data: extra.dapodik_data || {},
            kode_qr: qrKey,
            qr_code_key: qrKey,
            active: true
          });
        }
      }
    }

    if (parsedBatchStudents.length > 0) {
      previewCount.innerText = `${parsedBatchStudents.length} Siswa Terbaca`;
      previewBox.innerHTML = parsedBatchStudents.map((s, idx) => `
        <div class="p-1.5 bg-white rounded-lg border border-gray-100 flex flex-col gap-0.5">
          <div class="flex items-center justify-between">
            <b>${idx + 1}. ${s.nama}</b>
            <span class="text-[9px] font-extrabold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">${s.kelas}</span>
          </div>
          <div class="text-[9px] text-gray-500 flex justify-between gap-2">
            <span>ID: ${s.id_siswa} | QR: ${s.kode_qr || buildUniqueQrCode(npsn, s.id_siswa, 3)} | NIS/NIPD: ${resolveNisNipd(s)}</span>
            <span class="font-bold text-gray-700">HP: ${s.no_hp || "-"} | TTL: ${s.ttl || "-"}</span>
          </div>
        </div>
      `).join("");
      previewContainer.classList.remove("hidden");
    } else {
      alert("File Dapodik / CSV tidak berisi data siswa yang valid.");
      previewContainer.classList.add("hidden");
    }
  } catch (err) {
    alert("Gagal membaca file: " + (err && err.message ? err.message : err));
    previewContainer.classList.add("hidden");
  }
}

function buildDapodikSiswaRowPayload(studentObj, npsn, schoolId, padLen) {
  const rawMap = studentObj && typeof studentObj.dapodik_data === "object" && studentObj.dapodik_data !== null
    ? studentObj.dapodik_data
    : {};

  const pickField = (keys) => pickCaseInsensitiveField(rawMap, keys);

  const seqCode = String(studentObj.id_siswa || "").trim();
  const uniqueQr = buildUniqueQrCode(npsn, seqCode, padLen);
  const namaVal = String(studentObj.nama || pickField(["nama"]) || "").trim();
  const nipdVal = String(studentObj.nipd || pickField(["nipd"]) || "").trim() || null;
  const nisnRaw = String(studentObj.nisn || pickField(["nisn"]) || "").trim();
  const nisnVal = !nisnRaw || nisnRaw === "-" ? null : nisnRaw;
  const hpRaw = pickField(["hp", "no hp", "no. hp", "nomor hp"]) || studentObj.no_hp || null;
  const telpRaw = pickField(["telepon", "no telepon", "no. telepon"]) || null;
  const cleanHp = normalizeDapodikPhone(hpRaw || telpRaw || "") || null;

  const row = {
    npsn: npsn,
    no_urut: seqCode || pickField(["no"]) || null,
    nama: namaVal,
    nipd: nipdVal,
    jk: pickField(["jk", "jenis kelamin"]) || studentObj.jk || null,
    nisn: nisnVal,
    tempat_lahir: pickField(["tempat lahir"]) || null,
    tanggal_lahir: pickField(["tanggal lahir"]) || null,
    nik: pickField(["nik"]) || null,
    agama: pickField(["agama"]) || null,
    alamat: pickField(["alamat"]) || null,
    rt: pickField(["rt"]) || null,
    rw: pickField(["rw"]) || null,
    dusun: pickField(["dusun"]) || null,
    kelurahan: pickField(["kelurahan", "desa/kelurahan"]) || null,
    kecamatan: pickField(["kecamatan"]) || null,
    kode_pos: pickField(["kode pos"]) || null,
    jenis_tinggal: pickField(["jenis tinggal"]) || null,
    alat_transportasi: pickField(["alat transportasi"]) || null,
    telepon: telpRaw,
    hp: hpRaw,
    no_hp: cleanHp,
    email: pickField(["e-mail", "email"]) || null,
    ayah_nama: pickField(["data ayah - nama", "ayah - nama"]) || null,
    ayah_tahun_lahir: pickField(["data ayah - tahun lahir", "ayah - tahun lahir"]) || null,
    ayah_pendidikan: pickField(["data ayah - jenjang pendidikan", "ayah - jenjang pendidikan"]) || null,
    ayah_pekerjaan: pickField(["data ayah - pekerjaan", "ayah - pekerjaan"]) || null,
    ayah_penghasilan: pickField(["data ayah - penghasilan", "ayah - penghasilan"]) || null,
    ayah_nik: pickField(["data ayah - nik", "ayah - nik"]) || null,
    ibu_nama: pickField(["data ibu - nama", "ibu - nama"]) || null,
    ibu_tahun_lahir: pickField(["data ibu - tahun lahir", "ibu - tahun lahir"]) || null,
    ibu_pendidikan: pickField(["data ibu - jenjang pendidikan", "ibu - jenjang pendidikan"]) || null,
    ibu_pekerjaan: pickField(["data ibu - pekerjaan", "ibu - pekerjaan"]) || null,
    ibu_penghasilan: pickField(["data ibu - penghasilan", "ibu - penghasilan"]) || null,
    ibu_nik: pickField(["data ibu - nik", "ibu - nik"]) || null,
    wali_nama: pickField(["data wali - nama", "wali - nama"]) || null,
    wali_tahun_lahir: pickField(["data wali - tahun lahir", "wali - tahun lahir"]) || null,
    wali_pendidikan: pickField(["data wali - jenjang pendidikan", "wali - jenjang pendidikan"]) || null,
    wali_pekerjaan: pickField(["data wali - pekerjaan", "wali - pekerjaan"]) || null,
    wali_penghasilan: pickField(["data wali - penghasilan", "wali - penghasilan"]) || null,
    wali_nik: pickField(["data wali - nik", "wali - nik"]) || null,
    rombel_saat_ini: pickField(["rombel saat ini", "rombel"]) || studentObj.kelas || null,
    no_kk: pickField(["no kk", "no. kk"]) || null,
    sekolah_asal: pickField(["sekolah asal"]) || null,
    raw_dapodik: {
      ...rawMap,
      _id_siswa: seqCode,
      _kode_qr: uniqueQr
    },
    updated_at: new Date().toISOString()
  };

  if (schoolId) {
    row.sekolah_id = schoolId;
  }

  return row;
}

async function processBatchUploadSiswa() {
  if (parsedBatchStudents.length === 0) return alert("Belum ada data siswa yang terbaca.");

  const npsn = getCurrentNpsn();
  const schoolId = getCurrentSchoolId();
  if (!npsn || !isSchoolPinVerifiedForSession()) {
    openSchoolPinModal();
    return alert("NPSN sekolah aktif belum terkonfirmasi PIN. Masukkan PIN Sekolah terlebih dahulu.");
  }

  const btn = document.getElementById("btn-process-upload-batch");
  btn.disabled = true;
  btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan ${parsedBatchStudents.length} Siswa...`;

  try {
    const padLen = Math.max(3, String(parsedBatchStudents.length).length);
    const normalizedBatch = parsedBatchStudents.map((s, idx) => {
      const seqCode = formatSequenceCode(idx + 1, padLen);
      const nipdVal = String(s.nipd || s.nis || "").trim();
      const uniqueQr = buildUniqueQrCode(npsn, seqCode, padLen);
      const cleanHp = normalizeDapodikPhone(
        s.no_hp ||
        pickCaseInsensitiveField(s.dapodik_data, ["hp", "no hp", "no. hp", "telepon", "no telepon"]) ||
        ""
      );

      return {
        ...s,
        id_siswa: seqCode,
        nis: nipdVal || "-",
        nipd: nipdVal,
        no_hp: cleanHp,
        dapodik_data: s.dapodik_data || {},
        kode_qr: uniqueQr,
        qr_code_key: uniqueQr
      };
    });

    if (typeof replaceStudentsBatchInDB === "function") {
      await replaceStudentsBatchInDB(normalizedBatch, npsn, schoolId);
    } else if (typeof saveStudentsBatchToDB === "function") {
      await saveStudentsBatchToDB(normalizedBatch, npsn, schoolId);
    } else {
      const tx = db.transaction("students", "readwrite");
      const store = tx.objectStore("students");
      store.clear();
      normalizedBatch.forEach((s) => {
        const localObj = { ...s, npsn };
        if (schoolId) localObj.sekolah_id = schoolId;
        store.put(localObj);
      });
      await new Promise((resolve) => {
        tx.oncomplete = resolve;
      });
    }

    await loadStudentsView();
    populateClassDropdowns();

    if (navigator.onLine) {
      try {
        const dapodikPayload = normalizedBatch.map((s) =>
          buildDapodikSiswaRowPayload(s, npsn, schoolId, padLen)
        );

        let dapodikError = null;
        const { error: errInsertDapodik } = await supabaseClient
          .from("dapodik_siswa")
          .insert(dapodikPayload);

        if (errInsertDapodik) {
          let delQ = supabaseClient.from("dapodik_siswa").delete().eq("npsn", npsn);
          if (schoolId) delQ = delQ.eq("sekolah_id", schoolId);
          await delQ;
          const { error: errReinsert } = await supabaseClient
            .from("dapodik_siswa")
            .insert(dapodikPayload);
          dapodikError = errReinsert || null;
        }

        const mappedForSupabase = normalizedBatch.map((s) => {
          const seqCode = String(s.id_siswa).trim();
          const uniqueQr = buildUniqueQrCode(npsn, seqCode, padLen);
          const nisNipd = resolveNisNipd(s);
          const cleanHp = normalizeDapodikPhone(
            s.no_hp ||
            pickCaseInsensitiveField(s.dapodik_data, ["hp", "no hp", "no. hp", "telepon", "no telepon"]) ||
            ""
          );

          return buildSiswaPayload(
            {
              npsn: npsn,
              id_siswa: seqCode,
              nis: nisNipd,
              nipd: nisNipd === "-" ? null : nisNipd,
              nisn: s.nisn,
              nama_lengkap: s.nama,
              nama: s.nama,
              kelas: s.kelas,
              jk: s.jk || null,
              ttl: s.ttl,
              no_hp: cleanHp || null,
              dapodik_data: s.dapodik_data || {},
              status: s.active ? "Aktif" : "Non-Aktif",
              kode_qr: uniqueQr,
              qr_code_key: uniqueQr
            },
            schoolId
          );
        });

        const { error } = await supabaseClient
          .from("siswa")
          .upsert(mappedForSupabase, { onConflict: "npsn,id_siswa" });

        if (!error && !dapodikError) {
          alert("Data siswa & referensi Dapodik berhasil disimpan ke Server!");
        } else if (!error && dapodikError) {
          alert("Data tabel siswa tersimpan, namun dapodik_siswa gagal: " + dapodikError.message);
        } else {
          alert("Gagal memperbarui Server: " + error.message);
        }
      } catch (e) {
        alert("Data tersimpan di HP secara offline.");
      }
    } else {
      alert("Data siswa tersimpan secara lokal offline di HP.");
    }
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<i class="fa-solid fa-cloud-arrow-up"></i> Simpan Data Siswa ke System`;
    document.getElementById("input-csv-file").value = "";
    document.getElementById("csv-preview-container").classList.add("hidden");
    parsedBatchStudents = [];
    toggleView("students");
  }
}

async function renderTimeSettingsSummary() {
  const container = document.getElementById("saved-time-summary-box");
  if (!container) return;

  let html = "";
  DAYS_LIST.forEach((day) => {
    const def = DEFAULT_TIME_CONFIGS[day.key];
    const rawActive = localStorage.getItem(`DAY_ACTIVE_${day.key}`);
    const active = parseBool(rawActive, def.active);

    const rawPStart = localStorage.getItem(`TIME_${day.key}_PAGI_START`);
    const rawPLimit = localStorage.getItem(`TIME_${day.key}_PAGI_LIMIT`);
    const rawSStart = localStorage.getItem(`TIME_${day.key}_SIANG_START`);
    const rawSLimit = localStorage.getItem(`TIME_${day.key}_SIANG_LIMIT`);

    const pStart = padZeroTime(rawPStart && rawPStart.includes(":") ? rawPStart : def.pStart);
    const pLimit = padZeroTime(rawPLimit && rawPLimit.includes(":") ? rawPLimit : def.pLimit);
    const sStart = padZeroTime(rawSStart && rawSStart.includes(":") ? rawSStart : def.sStart);
    const sLimit = padZeroTime(rawSLimit && rawSLimit.includes(":") ? rawSLimit : def.sLimit);

    html += `
      <div class="p-2 bg-slate-50 border border-gray-100 rounded-xl flex items-center justify-between text-[10px]">
        <div>
          <span class="font-bold text-gray-900">${day.label}</span>
          ${active
            ? `<p class="text-gray-500">Pagi: <b class="text-emerald-700">${pStart} -${pLimit}</b> | Siang: <b class="text-blue-700">${sStart} -${sLimit}</b></p>`
            : `<p class="text-rose-500 font-semibold">Status: Libur / Non-Aktif</p>`
          }
        </div>
        <span class="px-2 py-0.5 rounded-md font-bold text-[9px] ${active ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-500"}">
          ${active ? "Aktif" : "Libur"}
        </span>
      </div>
    `;
  });
  container.innerHTML = html;
}

function renderDaysConfigForm() {
  const container = document.getElementById("days-config-container");
  if (!container) return;
  let html = "";
  DAYS_LIST.forEach((day) => {
    const def = DEFAULT_TIME_CONFIGS[day.key];
    const rawActive = localStorage.getItem(`DAY_ACTIVE_${day.key}`);
    const active = parseBool(rawActive, def.active);

    const rawPStart = localStorage.getItem(`TIME_${day.key}_PAGI_START`);
    const rawPLimit = localStorage.getItem(`TIME_${day.key}_PAGI_LIMIT`);
    const rawSStart = localStorage.getItem(`TIME_${day.key}_SIANG_START`);
    const rawSLimit = localStorage.getItem(`TIME_${day.key}_SIANG_LIMIT`);

    const pStart = padZeroTime(rawPStart && rawPStart.includes(":") ? rawPStart : def.pStart);
    const pLimit = padZeroTime(rawPLimit && rawPLimit.includes(":") ? rawPLimit : def.pLimit);
    const sStart = padZeroTime(rawSStart && rawSStart.includes(":") ? rawSStart : def.sStart);
    const sLimit = padZeroTime(rawSLimit && rawSLimit.includes(":") ? rawSLimit : def.sLimit);

    html += `
      <div class="p-3 bg-slate-50 border border-gray-200 rounded-xl space-y-2">
        <div class="flex items-center justify-between border-b border-gray-200 pb-1.5">
          <span class="font-bold text-xs ${day.key === "sun" ? "text-amber-700" : "text-gray-800"}">${day.label}</span>
          <label class="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" id="toggle-${day.key}" ${active ? "checked" : ""} class="sr-only peer" onchange="toggleDayActiveUI('${day.key}')">
            <div class="w-9 h-5 bg-gray-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
            <span id="label-status-${day.key}" class="ml-2 text-[10px] font-bold ${active ? "text-blue-600" : "text-gray-400"}">${active ? "Aktif" : "Libur"}</span>
          </label>
        </div>
        <div id="inputs-box-${day.key}" class="grid grid-cols-2 gap-2 ${active ? "" : "opacity-40 pointer-events-none"}">
          <div><label class="block text-[9px] font-semibold text-gray-600 mb-0.5">Mulai Pagi</label><input type="time" id="pagi-start-${day.key}" value="${pStart}" class="w-full px-2 py-1 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-800"></div>
          <div><label class="block text-[9px] font-semibold text-gray-600 mb-0.5">Toleransi Pagi</label><input type="time" id="pagi-limit-${day.key}" value="${pLimit}" class="w-full px-2 py-1 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-800"></div>
          <div><label class="block text-[9px] font-semibold text-gray-600 mb-0.5">Mulai Siang</label><input type="time" id="siang-start-${day.key}" value="${sStart}" class="w-full px-2 py-1 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-800"></div>
          <div><label class="block text-[9px] font-semibold text-gray-600 mb-0.5">Batas Siang</label><input type="time" id="siang-limit-${day.key}" value="${sLimit}" class="w-full px-2 py-1 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-800"></div>
        </div>
      </div>
    `;
  });
  container.innerHTML = html;
  renderTimeSettingsSummary();
}

function setAllDaysActiveState(status) {
  DAYS_LIST.forEach((day) => {
    const toggleEl = document.getElementById(`toggle-${day.key}`);
    if (toggleEl) {
      toggleEl.checked = status;
      toggleDayActiveUI(day.key);
    }
  });
}

function toggleDayActiveUI(dayKey) {
  const isChecked = document.getElementById(`toggle-${dayKey}`).checked;
  const inputsBox = document.getElementById(`inputs-box-${dayKey}`);
  const labelStatus = document.getElementById(`label-status-${dayKey}`);

  localStorage.setItem(`DAY_ACTIVE_${dayKey}`, String(isChecked));

  if (isChecked) {
    inputsBox.classList.remove("opacity-40", "pointer-events-none");
    labelStatus.innerText = "Aktif";
    labelStatus.className = "ml-2 text-[10px] font-bold text-blue-600";
  } else {
    inputsBox.classList.add("opacity-40", "pointer-events-none");
    labelStatus.innerText = "Libur";
    labelStatus.className = "ml-2 text-[10px] font-bold text-gray-400";
  }
  renderTimeSettingsSummary();
  refreshRealtimeSessionUI();
}

async function saveDaysTimeSettings() {
  const npsn = getCurrentNpsn();
  const schoolId = getCurrentSchoolId();
  const timeSettingsToSave = {};

  DAYS_LIST.forEach((day) => {
    const def = DEFAULT_TIME_CONFIGS[day.key];
    const active = document.getElementById(`toggle-${day.key}`).checked;
    const pStart = padZeroTime(document.getElementById(`pagi-start-${day.key}`).value || def.pStart);
    const pLimit = padZeroTime(document.getElementById(`pagi-limit-${day.key}`).value || def.pLimit);
    const sStart = padZeroTime(document.getElementById(`siang-start-${day.key}`).value || def.sStart);
    const sLimit = padZeroTime(document.getElementById(`siang-limit-${day.key}`).value || def.sLimit);

    localStorage.setItem(`DAY_ACTIVE_${day.key}`, String(active));
    localStorage.setItem(`TIME_${day.key}_PAGI_START`, pStart);
    localStorage.setItem(`TIME_${day.key}_PAGI_LIMIT`, pLimit);
    localStorage.setItem(`TIME_${day.key}_SIANG_START`, sStart);
    localStorage.setItem(`TIME_${day.key}_SIANG_LIMIT`, sLimit);

    timeSettingsToSave[`DAY_ACTIVE_${day.key}`] = String(active);
    timeSettingsToSave[`TIME_${day.key}_PAGI_START`] = pStart;
    timeSettingsToSave[`TIME_${day.key}_PAGI_LIMIT`] = pLimit;
    timeSettingsToSave[`TIME_${day.key}_SIANG_START`] = sStart;
    timeSettingsToSave[`TIME_${day.key}_SIANG_LIMIT`] = sLimit;
  });

  renderTimeSettingsSummary();
  refreshRealtimeSessionUI();

  if (!npsn || !isSchoolPinVerifiedForSession()) {
    alert("Pengaturan jam tersimpan lokal. Konfirmasi PIN sekolah agar tersinkron ke Server.");
    return;
  }

  if (navigator.onLine && typeof supabaseClient !== "undefined" && supabaseClient) {
    try {
      const settingsArray = Object.keys(timeSettingsToSave).map((k) =>
        buildSiswaPayload(
          {
            npsn: npsn,
            kunci_waktu: k,
            nilai: timeSettingsToSave[k],
            updated_at: new Date().toISOString()
          },
          schoolId
        )
      );

      const { error } = await supabaseClient
        .from("pengaturan_waktu")
        .upsert(settingsArray, { onConflict: "npsn,kunci_waktu" });

      if (error) throw error;

      await loadPengaturanWaktuFromServer(npsn, schoolId);
      alert("Pengaturan jam berhasil tersimpan di Server!");
    } catch (e) {
      alert("Tersimpan lokal, gagal simpan ke Server: " + (e && e.message ? e.message : e));
    }
  } else {
    alert("Perangkat offline. Pengaturan tersimpan lokal di HP.");
  }
}

function applyTimeSettingsFromCloud(timeObj) {
  for (const key in timeObj) {
    if (Object.prototype.hasOwnProperty.call(timeObj, key) && timeObj[key] !== "") {
      const valStr = String(timeObj[key]).trim();
      if (valStr.toLowerCase() === "true" || valStr.toLowerCase() === "false") {
        localStorage.setItem(key, valStr.toLowerCase());
      } else if (valStr.includes(":")) {
        localStorage.setItem(key, padZeroTime(valStr));
      } else {
        localStorage.setItem(key, valStr);
      }
    }
  }
  renderDaysConfigForm();
  refreshRealtimeSessionUI();
}

function loadLocalHistoryToMemory() {
  if (localStorage.getItem("CACHE_TINDAK_LANJUT")) {
    fetchedTindakLanjutHistory = JSON.parse(localStorage.getItem("CACHE_TINDAK_LANJUT"));
  }
  if (localStorage.getItem("CACHE_HARI_LIBUR")) {
    fetchedHariLiburList = JSON.parse(localStorage.getItem("CACHE_HARI_LIBUR"));
  }
  if (db) {
    const tx = db.transaction("attendance_history", "readonly");
    tx.objectStore("attendance_history").getAll().onsuccess = (e) => {
      fetchedAttendanceHistory = e.target.result || [];
      if (typeof updateMonitoringDashboard === "function") updateMonitoringDashboard();
      if (typeof renderDashboardView === "function") renderDashboardView();
    };
  }
}

function populateClassDropdowns() {
  const classes = getAvailableClassesFromStudents();
  const optionsHtml = '<option value="ALL">Semua Kelas</option>' + classes.map((c) => `<option value="${escapeHtmlAttr(c)}">${escapeHtmlAttr(c)}</option>`).join("");
  const optionsNoAllHtml = classes.map((c) => `<option value="${escapeHtmlAttr(c)}">${escapeHtmlAttr(c)}</option>`).join("");

  const stdFilter = document.getElementById("filter-class-select");
  const monFilter = document.getElementById("monitoring-class-filter");
  const promFilter = document.getElementById("promote-from-class");
  const dashFilter = document.getElementById("dash-filter-class");
  const tlFilter = document.getElementById("tl-filter-class");

  if (stdFilter) stdFilter.innerHTML = optionsHtml;
  if (monFilter) monFilter.innerHTML = optionsHtml;
  if (dashFilter) dashFilter.innerHTML = optionsHtml;
  if (tlFilter) tlFilter.innerHTML = optionsHtml;
  if (promFilter) promFilter.innerHTML = optionsNoAllHtml;
}

async function loadStudentsView() {
  if (!isSchoolPinVerifiedForSession()) {
    cachedStudents = [];
    filterStudentsList();
    renderClassSummaryBadges();
    return;
  }

  if (!db) await initDatabase();
  const tx = db.transaction("students", "readonly");
  tx.objectStore("students").getAll().onsuccess = async (e) => {
    const rawList = e.target.result || [];
    const scope = getActiveSchoolScope();
    const scopedList = rawList.filter((s) => isRowInActiveSchoolScope(s, scope));

    cachedStudents = typeof isCorruptedStudentRecord === "function"
      ? scopedList.filter((s) => !isCorruptedStudentRecord(s))
      : scopedList;

    if (cachedStudents.length === 0 && navigator.onLine && (scope.npsn || scope.schoolId)) {
      await fetchAndStoreStudentsFromServer(scope.npsn, scope.schoolId);
      return;
    }

    filterStudentsList();
    renderClassSummaryBadges();

    const monFilter = document.getElementById("monitoring-class-filter");
    if (monFilter && monFilter.options.length <= 1) {
      populateClassDropdowns();
    }
  };
}

function renderClassSummaryBadges() {
  const badgeContainer = document.getElementById("class-summary-badges");
  if (!badgeContainer) return;
  const classes = getAvailableClassesFromStudents();

  badgeContainer.innerHTML = classes.map((cls) => {
    const count = cachedStudents.filter((s) => s.kelas === cls && (s.active === undefined || s.active === true)).length;
    return `
      <button onclick="document.getElementById('filter-class-select').value='${escapeHtmlAttr(cls)}'; filterStudentsList();" class="flex-shrink-0 px-2.5 py-1 bg-white border border-gray-200 rounded-lg text-[10px] font-bold text-gray-700 shadow-sm hover:border-blue-400">
        ${escapeHtmlAttr(cls)}: <span class="text-blue-600 font-extrabold">${count}</span>
      </button>
    `;
  }).join("");
}

function filterStudentsList() {
  const searchEl = document.getElementById("search-student-input");
  const classEl = document.getElementById("filter-class-select");
  if (!searchEl || !classEl) return;

  const q = searchEl.value.toLowerCase();
  const cls = classEl.value;
  const activeStudents = cachedStudents.filter((s) => s.active === undefined || s.active === true);
  const totalEl = document.getElementById("std-count-total");
  if (totalEl) totalEl.innerText = activeStudents.length;

  const filtered = activeStudents.filter((s) => {
    const nisNipd = resolveNisNipd(s).toLowerCase();
    const matchQ = (s.nama || "").toLowerCase().includes(q) || (s.id_siswa || "").toLowerCase().includes(q) || nisNipd.includes(q) || (s.nisn && s.nisn.includes(q));
    const matchC = cls === "ALL" || s.kelas === cls;
    return matchQ && matchC;
  });
  const filteredEl = document.getElementById("std-count-filtered");
  if (filteredEl) filteredEl.innerText = filtered.length;

  const container = document.getElementById("students-list-container");
  if (!container) return;

  if (filtered.length === 0) {
    container.innerHTML = `<div class="text-xs text-gray-400 text-center py-4">Belum ada data siswa terbaca.</div>`;
    return;
  }

  container.innerHTML = filtered.map((s) => `
    <div class="bg-white p-3 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between">
      <div><h4 class="font-bold text-xs text-gray-900">${s.nama}</h4><p class="text-[10px] text-gray-500">ID: ${s.id_siswa} | NIS/NIPD: ${resolveNisNipd(s)}</p></div>
      <span class="px-2 py-1 bg-emerald-50 text-emerald-700 font-bold text-[10px] rounded-lg">${s.kelas}</span>
    </div>
  `).join("");
}

function generateNextStudentId() {
  const { maxNum, padLen } = extractSequenceNumberInfo(cachedStudents);
  const nextNum = maxNum + 1;
  return formatSequenceCode(nextNum, padLen);
}

function toggleView(viewName) {
  const views = ["scanner", "success", "students", "monitoring", "dashboard", "about", "tindak-lanjut", "hari-libur", "settings", "promotion", "edit-students", "upload-batch"];
  views.forEach((v) => {
    const el = document.getElementById("view-" + v);
    if (el) el.classList.add("hidden");
  });
  const targetView = document.getElementById("view-" + viewName);
  if (targetView) targetView.classList.remove("hidden");

  if (viewName === "students") loadStudentsView();
  if (viewName === "monitoring" && typeof onMonitoringDateChange === "function") onMonitoringDateChange();
  if (viewName === "dashboard" && typeof renderDashboardView === "function") renderDashboardView();
  if (viewName === "tindak-lanjut" && typeof renderTindakLanjutView === "function") renderTindakLanjutView();
  if (viewName === "hari-libur") {
    renderHariLiburView();
    loadHariLiburFromServer();
  }
  if (viewName === "settings") {
    applySchoolIdentityToUI();
    renderDaysConfigForm();
    loadSchoolSettingsFromServer();
  }
  if (viewName === "about") updateAboutStorageMetrics();
  if (viewName === "scanner") refreshRealtimeSessionUI();
  if (viewName === "edit-students") renderEditStudentsList();
}

function toggleMenuModal() {
  renderMenuModalGrid();
  document.getElementById("menu-modal").classList.toggle("hidden");
}

function toggleAddStudentModal() {
  const modal = document.getElementById("add-student-modal");
  if (!modal) return;
  const isHidden = modal.classList.contains("hidden");

  if (isHidden) {
    const { nisNipdEl, kelasEl } = ensureAddStudentFormControls();
    const autoId = generateNextStudentId();
    const idEl = modal.querySelector("#new-std-id");
    const nisnEl = modal.querySelector("#new-std-nisn");
    const namaEl = modal.querySelector("#new-std-nama");
    const ttlEl = modal.querySelector("#new-std-ttl");

    if (idEl) idEl.value = autoId;
    if (nisnEl) nisnEl.value = "";
    if (nisNipdEl) nisNipdEl.value = "";
    if (namaEl) namaEl.value = "";
    if (kelasEl) kelasEl.value = "";
    if (ttlEl) ttlEl.value = "";
  }
  modal.classList.toggle("hidden");
}

function renderEditStudentsList() {
  const container = document.getElementById("edit-students-list-container");
  const q = document.getElementById("edit-std-search").value.toLowerCase();

  const filtered = cachedStudents.filter((s) => {
    const nisNipd = resolveNisNipd(s).toLowerCase();
    return s.nama.toLowerCase().includes(q) ||
      s.id_siswa.toLowerCase().includes(q) ||
      nisNipd.includes(q) ||
      (s.nisn && s.nisn.includes(q));
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="text-xs text-gray-400 text-center py-4">Siswa tidak ditemukan.</div>`;
    return;
  }

  container.innerHTML = filtered.map((s) => {
    const isActive = s.active === undefined || s.active === true;
    return `
      <div class="bg-white p-3 rounded-2xl border ${isActive ? "border-gray-200" : "border-rose-200 bg-rose-50/20"} shadow-sm flex items-center justify-between">
        <div class="min-w-0 flex-1">
          <div class="flex items-center space-x-1.5">
            <h4 class="font-bold text-xs text-gray-900 truncate">${s.nama}</h4>
            <span class="px-1.5 py-0.5 rounded text-[8px] font-extrabold ${isActive ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}">
              ${isActive ? "Aktif" : "Non-Aktif"}
            </span>
          </div>
          <p class="text-[10px] text-gray-500">ID: ${s.id_siswa} | NIS/NIPD: ${resolveNisNipd(s)} | Kelas: <b>${s.kelas}</b></p>
        </div>
        <button onclick="openEditStudentModal('${s.id_siswa}')" class="px-3 py-1.5 bg-blue-50 text-blue-600 border border-blue-200 rounded-xl text-xs font-bold hover:bg-blue-100">
          <i class="fa-solid fa-pen"></i> Edit
        </button>
      </div>
    `;
  }).join("");
}

function ensureEditStudentFormControls() {
  const modal = document.getElementById("edit-student-modal");
  const nisnEl = document.getElementById("edit-modal-nisn") || (modal && modal.querySelector("#edit-modal-nisn"));
  if (!nisnEl) return { nisnEl: null, nisNipdEl: null };

  let nisNipdEl =
    document.getElementById("edit-modal-nis-nipd") ||
    (modal && modal.querySelector("#edit-modal-nis-nipd"));

  if (!nisNipdEl) {
    const parentBox = nisnEl.closest(".mb-3, .mb-4, .space-y-3, .space-y-2, div") || nisnEl.parentElement;
    if (parentBox && parentBox.parentElement) {
      const wrapper = document.createElement("div");
      wrapper.id = "wrap-edit-modal-nis-nipd";
      wrapper.className = "mt-3";
      wrapper.innerHTML = `
        <label for="edit-modal-nis-nipd" class="block text-xs font-bold text-gray-700 mb-1">NIS / NIPD</label>
        <input type="text" id="edit-modal-nis-nipd" placeholder="Nomor Induk Siswa / NIPD" class="${
          nisnEl.className ||
          "w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none focus:border-blue-600"
        }">
      `;
      parentBox.insertAdjacentElement("afterend", wrapper);
      nisNipdEl = document.getElementById("edit-modal-nis-nipd");
    }
  }

  return { nisnEl, nisNipdEl };
}

function openEditStudentModal(idSiswa) {
  const std = cachedStudents.find((s) => s.id_siswa === idSiswa);
  if (!std) return;

  const { nisnEl, nisNipdEl } = ensureEditStudentFormControls();
  const currentNisNipd = String(std.nipd || std.nis || "").trim();
  const currentNisn = String(std.nisn || "").trim();
  const editJkEl = document.getElementById("edit-modal-jk");
  const normalizedJk =
    typeof normalizeGenderLP === "function"
      ? normalizeGenderLP(std)
      : String(std.jk || "").trim().toUpperCase();

  document.getElementById("edit-modal-id-siswa").value = std.id_siswa;
  document.getElementById("edit-modal-nama").value = std.nama || "";

  if (nisNipdEl) {
    nisNipdEl.value = currentNisNipd === "-" ? "" : currentNisNipd;
  }
  if (nisnEl) {
    nisnEl.value = currentNisn === "-" ? "" : currentNisn;
  }

  document.getElementById("edit-modal-kelas").value = std.kelas || "";
  if (editJkEl) {
    editJkEl.value = normalizedJk === "L" || normalizedJk === "P" ? normalizedJk : "";
  }
  document.getElementById("edit-modal-ttl").value = std.ttl || "";
  document.getElementById("edit-modal-status-toggle").checked = std.active === undefined || std.active === true;

  document.getElementById("edit-student-modal").classList.remove("hidden");
}

function closeEditStudentModal() {
  document.getElementById("edit-student-modal").classList.add("hidden");
}

async function saveEditStudentDetails() {
  const idSiswa = document.getElementById("edit-modal-id-siswa").value;
  const nama = document.getElementById("edit-modal-nama").value.trim();
  const { nisnEl, nisNipdEl } = ensureEditStudentFormControls();

  const rawNisNipd = String((nisNipdEl && nisNipdEl.value) || "").trim();
  const rawNisn = String((nisnEl && nisnEl.value) || "").trim();
  const kelas = document.getElementById("edit-modal-kelas").value.trim();
  const editJkEl = document.getElementById("edit-modal-jk");
  const rawJk = editJkEl ? String(editJkEl.value || "").trim().toUpperCase() : "";
  const ttl = document.getElementById("edit-modal-ttl").value.trim();
  const isActive = document.getElementById("edit-modal-status-toggle").checked;
  const btnSave = document.getElementById("btn-save-edit-student");
  const npsn = getCurrentNpsn();
  const schoolId = getCurrentSchoolId();

  if (!nama || !kelas) return alert("Nama dan Kelas wajib diisi!");

  const std = cachedStudents.find((s) => s.id_siswa === idSiswa);
  if (std) {
    const { padLen } = extractSequenceNumberInfo(cachedStudents);
    const cleanNisNipd = rawNisNipd || String(std.nipd || std.nis || "").trim() || "-";
    const cleanNisn = rawNisn || String(std.nisn || "").trim() || "-";
    const existingJk =
      typeof normalizeGenderLP === "function"
        ? normalizeGenderLP(std)
        : String(std.jk || "").trim().toUpperCase();
    const cleanJk = rawJk === "L" || rawJk === "P" ? rawJk : (existingJk === "L" || existingJk === "P" ? existingJk : "");
    const uniqueQr = buildUniqueQrCode(npsn, std.id_siswa, padLen);

    std.nama = nama;
    std.nis = cleanNisNipd;
    std.nipd = cleanNisNipd === "-" ? "" : cleanNisNipd;
    std.nisn = cleanNisn;
    std.kelas = kelas;
    std.jk = cleanJk;
    std.ttl = ttl;
    std.active = isActive;
    std.kode_qr = uniqueQr;
    std.qr_code_key = uniqueQr;
    if (npsn) std.npsn = npsn;
    if (schoolId) std.sekolah_id = schoolId;

    btnSave.disabled = true;
    btnSave.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan Perubahan...`;

    const tx = db.transaction("students", "readwrite");
    tx.objectStore("students").put(std);

    tx.oncomplete = async () => {
      renderEditStudentsList();
      loadStudentsView();
      populateClassDropdowns();
      if (typeof renderDashboardClassSummary === "function") {
        renderDashboardClassSummary(cachedStudents, "dashboard-class-summary");
      }

      if (navigator.onLine && npsn) {
        try {
          const payload = buildSiswaPayload(
            {
              npsn: npsn,
              id_siswa: std.id_siswa,
              nis: cleanNisNipd,
              nipd: cleanNisNipd === "-" ? null : cleanNisNipd,
              nisn: cleanNisn,
              nama_lengkap: std.nama,
              nama: std.nama,
              kelas: std.kelas,
              jk: cleanJk || null,
              ttl: std.ttl,
              status: std.active ? "Aktif" : "Non-Aktif",
              kode_qr: uniqueQr,
              qr_code_key: uniqueQr
            },
            schoolId
          );

          const { error } = await supabaseClient
            .from("siswa")
            .upsert(payload, { onConflict: "npsn,id_siswa" });

          if (!error) {
            alert("Perubahan data siswa berhasil disimpan ke Server!");
          } else {
            alert("Gagal memperbarui Server: " + error.message);
          }
        } catch (e) {
          alert("Data tersimpan lokal.");
        }
      } else {
        alert("Data siswa tersimpan di HP secara offline.");
      }

      btnSave.disabled = false;
      btnSave.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Simpan Perubahan`;
      closeEditStudentModal();
    };
  }
}

function parseLocalDateOnly(dateStr) {
  const clean = formatCleanDateLocal(dateStr);
  if (!clean || !/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const [y, m, d] = clean.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

function formatDateYMD(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateID(dateStr) {
  const clean = formatCleanDateLocal(dateStr);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  const [y, m, d] = clean.split("-");
  return `${d}/${m}/${y}`;
}

function expandHolidayDateRange(startStr, endStr) {
  const startDate = parseLocalDateOnly(startStr);
  if (!startDate) return [];

  const endDate = endStr ? parseLocalDateOnly(endStr) : new Date(startDate.getTime());
  if (!endDate) return [formatDateYMD(startDate)];

  if (endDate < startDate) {
    return { error: "Tanggal Selesai tidak boleh lebih awal dari Tanggal Mulai." };
  }

  const dates = [];
  const cursor = new Date(startDate.getTime());
  let guard = 0;
  while (cursor <= endDate && guard < 180) {
    dates.push(formatDateYMD(cursor));
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return dates;
}

function ensureHolidayRangeFormUI() {
  const startInput = document.getElementById("input-libur-tanggal");
  if (!startInput) return;

  if (!document.getElementById("input-libur-tanggal-selesai")) {
    const startLabel = startInput.previousElementSibling;
    if (startLabel && startLabel.tagName === "LABEL") {
      startLabel.textContent = "Tanggal Mulai Libur";
    }

    const endWrapper = document.createElement("div");
    endWrapper.id = "wrap-libur-tanggal-selesai";
    endWrapper.className = "mt-3";
    endWrapper.innerHTML = `
      <label for="input-libur-tanggal-selesai" class="block text-xs font-bold text-gray-700 mb-1">
        Tanggal Selesai Libur <span class="text-[10px] font-normal text-gray-500">(kosongkan jika 1 hari)</span>
      </label>
      <input type="date" id="input-libur-tanggal-selesai" class="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-xs font-semibold text-gray-800 focus:outline-none focus:border-blue-600">
    `;
    startInput.insertAdjacentElement("afterend", endWrapper);
  }
}

async function loadHariLiburFromServer() {
  ensureHolidayRangeFormUI();
  const npsn = getCurrentNpsn();
  const schoolId = getCurrentSchoolId();
  if (!navigator.onLine || typeof supabaseClient === "undefined" || !supabaseClient) return;
  if (!npsn && !schoolId) return;

  try {
    let query = supabaseClient
      .from("hari_libur")
      .select("id, npsn, sekolah_id, tanggal, keterangan_libur")
      .order("tanggal", { ascending: true });

    query = npsn ? query.eq("npsn", npsn) : query.eq("sekolah_id", schoolId);
    const { data, error } = await query;

    if (!error && Array.isArray(data)) {
      fetchedHariLiburList = data.map((row) => ({
        id: row.id,
        npsn: row.npsn || npsn || "",
        sekolah_id: row.sekolah_id || schoolId || null,
        tanggal: formatCleanDateLocal(row.tanggal),
        keterangan_libur: row.keterangan_libur || ""
      }));
      localStorage.setItem("CACHE_HARI_LIBUR", JSON.stringify(fetchedHariLiburList));
      renderHariLiburView();
    }
  } catch (e) {}
}

async function deleteHariLiburItem(indexOrTanggal) {
  const npsn = getCurrentNpsn();
  const schoolId = getCurrentSchoolId();
  let targetItem = null;

  if (typeof indexOrTanggal === "number") {
    targetItem = fetchedHariLiburList[indexOrTanggal];
  } else {
    targetItem = fetchedHariLiburList.find(
      (it) => formatCleanDateLocal(it.tanggal || it.TANGGAL) === formatCleanDateLocal(indexOrTanggal)
    );
  }
  if (!targetItem) return;

  const tglClean = formatCleanDateLocal(targetItem.tanggal || targetItem.TANGGAL);
  const ketText = targetItem.keterangan_libur || targetItem.keterangan || targetItem.KETERANGAN_LIBUR || "-";
  if (!confirm(`Hapus hari libur ${formatDateID(tglClean)} (${ketText})?`)) return;

  fetchedHariLiburList = fetchedHariLiburList.filter(
    (it) => formatCleanDateLocal(it.tanggal || it.TANGGAL) !== tglClean
  );
  localStorage.setItem("CACHE_HARI_LIBUR", JSON.stringify(fetchedHariLiburList));
  renderHariLiburView();

  if (navigator.onLine && (npsn || schoolId) && typeof supabaseClient !== "undefined" && supabaseClient) {
    try {
      let delQuery = supabaseClient.from("hari_libur").delete().eq("tanggal", tglClean);
      delQuery = npsn ? delQuery.eq("npsn", npsn) : delQuery.eq("sekolah_id", schoolId);
      const { error } = await delQuery;

      if (error) {
        alert("Dihapus lokal, gagal hapus di Server: " + error.message);
      }
    } catch (e) {}
  }

  if (typeof syncServerHolidayDatesSafe === "function") {
    await syncServerHolidayDatesSafe({ force: true });
  }
  if (typeof syncHolidaySessionBannerSafe === "function") {
    syncHolidaySessionBannerSafe();
  }
}

function renderHariLiburView() {
  ensureHolidayRangeFormUI();
  const container = document.getElementById("hari-libur-list-container");
  if (!container) return;

  if (!Array.isArray(fetchedHariLiburList) || fetchedHariLiburList.length === 0) {
    container.innerHTML = `<div class="text-xs text-gray-400 text-center py-4">Belum ada data hari libur tersimpan.</div>`;
    return;
  }

  container.innerHTML = fetchedHariLiburList.map((item, idx) => {
    const tgl = formatCleanDateLocal(item.tanggal || item.TANGGAL);
    const ket = item.keterangan_libur || item.keterangan || item.KETERANGAN_LIBUR || "-";
    return `
      <div class="bg-white p-3 rounded-xl border border-gray-200 flex items-center justify-between text-xs gap-2">
        <div>
          <span class="font-bold text-blue-900 block">${formatDateID(tgl)} <span class="text-[10px] font-normal text-gray-400">(${tgl})</span></span>
          <span class="text-gray-700">${escapeHtmlAttr(ket)}</span>
        </div>
        <button onclick="deleteHariLiburItem(${idx})" class="px-2.5 py-1 bg-rose-50 text-rose-600 border border-rose-200 rounded-lg text-[10px] font-bold hover:bg-rose-100">
          <i class="fa-solid fa-trash"></i> Hapus
        </button>
      </div>
    `;
  }).join("");
}

async function saveHariLiburNew() {
  ensureHolidayRangeFormUI();

  const tglMulaiEl = document.getElementById("input-libur-tanggal");
  const tglSelesaiEl = document.getElementById("input-libur-tanggal-selesai");
  const ketEl = document.getElementById("input-libur-ket");

  const tglMulai = tglMulaiEl ? tglMulaiEl.value : "";
  const tglSelesai = tglSelesaiEl ? tglSelesaiEl.value : "";
  const ket = ketEl ? ketEl.value.trim() : "";
  const npsn = getCurrentNpsn();
  const schoolId = getCurrentSchoolId();

  if (!tglMulai || !ket) {
    return alert("Tanggal Mulai Libur & Keterangan wajib diisi!");
  }

  if (!npsn || !isSchoolPinVerifiedForSession()) {
    openSchoolPinModal();
    return alert("Konfirmasi PIN sekolah terlebih dahulu agar data tersimpan ke server!");
  }

  const expanded = expandHolidayDateRange(tglMulai, tglSelesai);
  if (expanded && expanded.error) {
    return alert(expanded.error);
  }
  if (!Array.isArray(expanded) || expanded.length === 0) {
    return alert("Format tanggal libur tidak valid.");
  }

  const labelRentang =
    expanded.length > 1
      ? `${ket} (${formatDateID(expanded[0])} - ${formatDateID(expanded[expanded.length - 1])})`
      : ket;

  const newItems = expanded.map((cleanTgl) =>
    buildSiswaPayload(
      {
        npsn: npsn,
        tanggal: cleanTgl,
        keterangan_libur: labelRentang
      },
      schoolId
    )
  );

  newItems.forEach((item) => {
    const existingIdx = fetchedHariLiburList.findIndex(
      (it) => formatCleanDateLocal(it.tanggal || it.TANGGAL) === item.tanggal
    );
    if (existingIdx >= 0) {
      fetchedHariLiburList[existingIdx] = item;
    } else {
      fetchedHariLiburList.push(item);
    }
  });

  fetchedHariLiburList.sort((a, b) =>
    formatCleanDateLocal(a.tanggal || a.TANGGAL).localeCompare(formatCleanDateLocal(b.tanggal || b.TANGGAL))
  );

  localStorage.setItem("CACHE_HARI_LIBUR", JSON.stringify(fetchedHariLiburList));
  renderHariLiburView();

  if (tglMulaiEl) tglMulaiEl.value = "";
  if (tglSelesaiEl) tglSelesaiEl.value = "";
  if (ketEl) ketEl.value = "";

  if (navigator.onLine && typeof supabaseClient !== "undefined" && supabaseClient) {
    try {
      const { error } = await supabaseClient
        .from("hari_libur")
        .upsert(newItems, { onConflict: "npsn,tanggal" });

      if (!error) {
        await loadHariLiburFromServer();
        if (typeof syncServerHolidayDatesSafe === "function") {
          await syncServerHolidayDatesSafe({ force: true });
        }
        if (typeof syncHolidaySessionBannerSafe === "function") {
          syncHolidaySessionBannerSafe();
        }
        alert(
          expanded.length > 1
            ? `Berhasil menyimpan ${expanded.length} hari libur (${formatDateID(expanded[0])} - ${formatDateID(expanded[expanded.length - 1])}) ke Server!`
            : "Hari libur berhasil disimpan ke Server!"
        );
      } else {
        alert("Tersimpan lokal, gagal simpan ke Server: " + error.message);
      }
    } catch (e) {
      alert("Tersimpan lokal, gagal terhubung ke Server: " + (e && e.message ? e.message : e));
    }
  } else {
    alert("Perangkat offline. Hari libur tersimpan lokal di HP.");
  }
}

async function saveSchoolSettings() {
  const { pltToggle } = ensureIdentityExtraControls();
  const autoPeriod = computeAutoAcademicPeriod(new Date());
  const nameInput = findSchoolNameInputElement();
  const princInput = findPrincipalNameInputElement();
  const nipInput = findPrincipalNipInputElement();

  const schoolName = String((nameInput && nameInput.value) || "").trim();
  const academicYear = autoPeriod.academicYear;
  const semesterVal = autoPeriod.semester;
  const principalName = String((princInput && princInput.value) || "").trim();
  const principalNip = String((nipInput && nipInput.value) || "").trim();
  const isPlt = Boolean(pltToggle && pltToggle.checked);
  const npsn = getCurrentNpsn();
  const schoolId = getCurrentSchoolId();

  if (!npsn || !isSchoolPinVerifiedForSession()) {
    openSchoolPinModal();
    return alert("Silakan konfirmasi PIN sekolah terlebih dahulu!");
  }

  if (!schoolName) return alert("Nama sekolah wajib diisi!");

  localStorage.setItem("SCHOOL_NAME", schoolName);
  localStorage.setItem("ACADEMIC_YEAR", academicYear);
  localStorage.setItem("SEMESTER", semesterVal);
  localStorage.setItem("PRINCIPAL_NAME", principalName);
  localStorage.setItem("PRINCIPAL_NIP", principalNip);
  localStorage.setItem("IS_PLT_KEPSEK", String(isPlt));
  applySchoolIdentityToUI();

  if (navigator.onLine && npsn) {
    try {
      const schoolSettingsArray = [
        buildSiswaPayload({ npsn, kunci: "SCHOOL_NAME", nilai: schoolName }, schoolId),
        buildSiswaPayload({ npsn, kunci: "ACADEMIC_YEAR", nilai: academicYear }, schoolId),
        buildSiswaPayload({ npsn, kunci: "SEMESTER", nilai: semesterVal }, schoolId),
        buildSiswaPayload({ npsn, kunci: "PRINCIPAL_NAME", nilai: principalName }, schoolId),
        buildSiswaPayload({ npsn, kunci: "PRINCIPAL_NIP", nilai: principalNip }, schoolId),
        buildSiswaPayload({ npsn, kunci: "IS_PLT_KEPSEK", nilai: String(isPlt) }, schoolId)
      ];
      const { error } = await supabaseClient
        .from("pengaturan")
        .upsert(schoolSettingsArray, { onConflict: "npsn,kunci" });

      if (!error) {
        alert("Identitas sekolah berhasil disimpan ke Server!");
      } else {
        alert("Tersimpan lokal, gagal update Server: " + error.message);
      }
    } catch (e) {
      alert("Identitas sekolah tersimpan lokal di HP.");
    }
  } else {
    alert("Identitas sekolah tersimpan di HP!");
  }
}

async function executeMassPromotion() {
  const fromCls = document.getElementById("promote-from-class").value;
  const toCls = document.getElementById("promote-to-class").value.trim();
  const npsn = getCurrentNpsn();
  const schoolId = getCurrentSchoolId();
  if (!fromCls || !toCls) return alert("Pilih kelas asal dan isi nama kelas baru!");

  const targetStudents = cachedStudents.filter((s) => s.kelas === fromCls);
  if (targetStudents.length === 0) return alert("Tidak ada siswa di kelas tersebut!");

  if (!confirm(`Yakin memindahkan ${targetStudents.length} siswa dari ${fromCls} ke ${toCls}?`)) return;

  const tx = db.transaction("students", "readwrite");
  const store = tx.objectStore("students");
  targetStudents.forEach((s) => {
    s.kelas = toCls;
    store.put(s);
  });

  tx.oncomplete = () => {
    loadStudentsView();
    alert("Kenaikan kelas lokal berhasil diterapkan!");
  };

  if (navigator.onLine && npsn) {
    const updatesData = targetStudents.map((s) =>
      buildSiswaPayload(
        {
          npsn: npsn,
          id_siswa: s.id_siswa,
          kelas: toCls,
          nama_lengkap: s.nama,
          nama: s.nama
        },
        schoolId
      )
    );
    await supabaseClient.from("siswa").upsert(updatesData, { onConflict: "npsn,id_siswa" });
    await fetchAndStoreStudentsFromServer(npsn, schoolId);
  }
}

async function updateAboutStorageMetrics() {
  const localKB = (JSON.stringify(localStorage).length / 1024).toFixed(1);
  const localEl = document.getElementById("about-local-size");
  if (localEl) localEl.innerText = `${localKB} KB`;

  const cacheEl = document.getElementById("about-cache-size");
  if ("storage" in navigator && "estimate" in navigator.storage) {
    const estimate = await navigator.storage.estimate();
    const usageMB = ((estimate.usage || 0) / (1024 * 1024)).toFixed(2);
    if (cacheEl) cacheEl.innerText = `${usageMB} MB`;
  } else if (cacheEl) {
    cacheEl.innerText = "12.4 MB";
  }
}

function clearAppCacheOnly() {
  if ("caches" in window) {
    caches.keys().then((keys) => {
      Promise.all(keys.map((key) => caches.delete(key))).then(() => {
        alert("Cache file aplikasi berhasil dibersihkan!");
        window.location.reload();
      });
    });
  } else {
    alert("Cache berhasil dibersihkan!");
    window.location.reload();
  }
}

function forceCheckAppUpdate() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      for (const registration of registrations) {
        registration.update();
      }
    });
  }
  alert("Aplikasi telah menyegarkan file sistem terbaru!");
  window.location.reload();
}

async function saveNewStudentToDB() {
  const modal = document.getElementById("add-student-modal");
  const { nisNipdEl, kelasEl } = ensureAddStudentFormControls();
  const { maxNum, padLen } = extractSequenceNumberInfo(cachedStudents);
  const fallbackNextId = formatSequenceCode(maxNum + 1, padLen);

  const idEl = (modal && modal.querySelector("#new-std-id")) || document.getElementById("new-std-id");
  const nisnEl = (modal && modal.querySelector("#new-std-nisn")) || document.getElementById("new-std-nisn");
  const namaEl = (modal && modal.querySelector("#new-std-nama")) || document.getElementById("new-std-nama");
  const ttlEl = (modal && modal.querySelector("#new-std-ttl")) || document.getElementById("new-std-ttl");
  const activeKelasEl = kelasEl || (modal && modal.querySelector("#new-std-kelas")) || document.getElementById("new-std-kelas");

  const rawInputId = String((idEl && idEl.value) || "").trim();
  const idSiswa = rawInputId || fallbackNextId;
  const nisn = String((nisnEl && nisnEl.value) || "").trim();
  const nisNipd = String((nisNipdEl && nisNipdEl.value) || "").trim();
  const nama = String((namaEl && namaEl.value) || "").trim();
  const kelas = getSelectedKelasValue(activeKelasEl);
  const ttl = String((ttlEl && ttlEl.value) || "").trim();
  const npsn = getCurrentNpsn();
  const schoolId = getCurrentSchoolId();

  if (!idSiswa || !nama || !kelas) {
    return alert("ID, Nama, dan Kelas Wajib diisi!");
  }

  const cleanNisn = nisn || "-";
  const cleanNipd = nisNipd || "-";
  const uniqueQr = buildUniqueQrCode(npsn, idSiswa, padLen);
  const newStudentLocal = {
    npsn,
    id_siswa: idSiswa,
    nis: cleanNipd,
    nipd: cleanNipd === "-" ? "" : cleanNipd,
    nisn: cleanNisn,
    nama: nama,
    kelas: kelas,
    ttl: ttl || "-",
    kode_qr: uniqueQr,
    qr_code_key: uniqueQr,
    active: true
  };
  if (schoolId) newStudentLocal.sekolah_id = schoolId;

  const tx = db.transaction("students", "readwrite");
  tx.objectStore("students").put(newStudentLocal);
  tx.oncomplete = async () => {
    alert("Siswa baru berhasil disimpan!");
    toggleAddStudentModal();
    loadStudentsView();
  };

  if (navigator.onLine && npsn) {
    const newStudentSupabase = buildSiswaPayload(
      {
        npsn: npsn,
        id_siswa: idSiswa,
        nis: cleanNipd,
        nipd: cleanNipd === "-" ? null : cleanNipd,
        nisn: cleanNisn,
        nama_lengkap: nama,
        nama: nama,
        kelas: kelas,
        ttl: ttl || "-",
        status: "Aktif",
        kode_qr: uniqueQr,
        qr_code_key: uniqueQr
      },
      schoolId
    );
    await supabaseClient.from("siswa").upsert([newStudentSupabase], { onConflict: "npsn,id_siswa" });
  }
}

if (!window.__finalisasiAbsensiTimer) {
  window.__finalisasiAbsensiTimer = setInterval(() => {
    const isOnline = navigator.onLine;
    const dotEl = document.getElementById("status-dot");
    const textEl = document.getElementById("status-text");
    if (dotEl) dotEl.className = `w-2.5 h-2.5 rounded-full ${isOnline ? "bg-green-400" : "bg-amber-400"} inline-block`;
    if (textEl) textEl.innerText = isOnline ? "Online" : "Offline";

    refreshRealtimeSessionUI();
    checkAndFinalizeAttendanceAfterCutoff();
  }, 1000);
}

window.addEventListener("online", () => {
  if (!isSchoolPinVerifiedForSession()) return;
  syncQueueToGAS();
  if (typeof autoDownloadMasterStudents === "function") {
    autoDownloadMasterStudents();
  }
  fetchAndStoreStudentsFromServer();
  loadHariLiburFromServer();
  loadSchoolSettingsFromServer();
  checkAndFinalizeAttendanceAfterCutoff();
});

window.addEventListener("DOMContentLoaded", () => {
  ensureSchoolPinModal();
  ensureIdentityExtraControls();
  applySchoolIdentityToUI();
});

window.onload = async () => {
  const activeNpsnInit = getCurrentNpsn();
  const scopedRoleKey = activeNpsnInit ? `USER_ROLE_${activeNpsnInit}` : "";
  const storedRole = (scopedRoleKey && localStorage.getItem(scopedRoleKey)) || localStorage.getItem("USER_ROLE");
  if (storedRole) currentUserRole = storedRole;
  updateRoleUI();

  ensureSchoolPinModal();
  ensureIdentityExtraControls();
  applySchoolIdentityToUI();

  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const todayRealStr = `${year}-${month}-${day}`;

  const monDateFilter = document.getElementById("monitoring-date-filter");
  const dashDateFilter = document.getElementById("dashboard-date-filter");
  if (monDateFilter) monDateFilter.value = todayRealStr;
  if (dashDateFilter) dashDateFilter.value = todayRealStr;

  await initDatabase();
  renderDaysConfigForm();

  const hasSchoolSession = await promptDirectSchoolLoginIfNeeded();

  if (navigator.onLine && hasSchoolSession) {
    await loadSchoolSettingsFromServer();
    if (typeof autoDownloadMasterStudents === "function") {
      await autoDownloadMasterStudents(todayRealStr);
    }
    await fetchAndStoreStudentsFromServer();
    await loadHariLiburFromServer();
    await checkAndFinalizeAttendanceAfterCutoff();
  } else if (!navigator.onLine && hasSchoolSession) {
    loadLocalHistoryToMemory();
  }

  await loadStudentsView();
  populateClassDropdowns();
  refreshRealtimeSessionUI();
};

function normalizeGenderLP(student) {
  const dapodikObj =
    student && student.dapodik_data && typeof student.dapodik_data === "object"
      ? student.dapodik_data
      : {};

  const raw = String(
    (student && (student.jk || student.jenis_kelamin || student.gender)) ||
      dapodikObj["JK"] ||
      dapodikObj["jk"] ||
      dapodikObj["Jenis Kelamin"] ||
      ""
  )
    .trim()
    .toLowerCase();

  if (["l", "lk", "laki-laki", "laki", "male", "m"].includes(raw)) return "L";
  if (["p", "pr", "perempuan", "wanita", "female", "f"].includes(raw)) return "P";
  return "";
}

function getActiveSchoolScope() {
  const npsn = String(
    (typeof getCurrentNpsn === "function" && getCurrentNpsn()) ||
      (typeof ACTIVE_NPSN !== "undefined" && ACTIVE_NPSN) ||
      localStorage.getItem("SCHOOL_NPSN") ||
      localStorage.getItem("EDUMARKET_NPSN") ||
      ""
  ).trim();

  const schoolId = String(
    (typeof getCurrentSchoolId === "function" && getCurrentSchoolId()) ||
      (typeof ACTIVE_SCHOOL_ID !== "undefined" && ACTIVE_SCHOOL_ID) ||
      localStorage.getItem("SCHOOL_ID") ||
      ""
  ).trim();

  return { npsn, schoolId };
}

function getActiveNpsn() {
  return getActiveSchoolScope().npsn;
}

function isRowInActiveSchoolScope(row, scope = getActiveSchoolScope()) {
  if (!row || typeof row !== "object") return false;
  const { npsn, schoolId } = scope;
  if (!npsn && !schoolId) return true;

  const rowNpsn = String(row.npsn || "").trim();
  const rowSchoolId = String(row.sekolah_id || row.school_id || "").trim();

  if (npsn && rowNpsn) return rowNpsn === npsn;
  if (schoolId && rowSchoolId) return rowSchoolId === schoolId;
  return false;
}

function filterByActiveNpsn(rows = []) {
  if (!Array.isArray(rows)) return [];
  const scope = getActiveSchoolScope();
  if (!scope.npsn && !scope.schoolId) return rows;
  return rows.filter((row) => isRowInActiveSchoolScope(row, scope));
}

async function getStudentsForDashboardSummary(students = []) {
  const scope = getActiveSchoolScope();

  if (Array.isArray(students) && students.length > 0) {
    return filterByActiveNpsn(students);
  }

  if (typeof cachedStudents !== "undefined" && Array.isArray(cachedStudents) && cachedStudents.length > 0) {
    const scopedCached = filterByActiveNpsn(cachedStudents);
    if (scopedCached.length > 0) return scopedCached;
  }

  if (typeof db !== "undefined" && db) {
    try {
      const rows = await new Promise((resolve) => {
        const tx = db.transaction("students", "readonly");
        const req = tx.objectStore("students").getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      });
      const scopedRows = filterByActiveNpsn(rows);
      if (scopedRows.length > 0) {
        if (typeof cachedStudents !== "undefined") cachedStudents = scopedRows;
        return scopedRows;
      }
    } catch (_) {}
  }

  return [];
}

async function fetchStudentsGenderFromSupabase(students = []) {
  if (
    !Array.isArray(students) ||
    students.length === 0 ||
    !navigator.onLine ||
    typeof supabaseClient === "undefined" ||
    !supabaseClient
  ) {
    return students;
  }

  const scope = getActiveSchoolScope();
  if (!scope.npsn && !scope.schoolId) return students;

  try {
    let query = supabaseClient
      .from("siswa")
      .select("id, id_siswa, nisn, jk, npsn, sekolah_id");

    query = scope.npsn
      ? query.eq("npsn", scope.npsn)
      : query.eq("sekolah_id", scope.schoolId);

    const { data, error } = await query;
    if (error || !Array.isArray(data) || data.length === 0) return students;

    const scopedData = data.filter((row) => isRowInActiveSchoolScope(row, scope));
    if (scopedData.length === 0) return students;

    const jkById = new Map();
    const jkByNisn = new Map();

    scopedData.forEach((row) => {
      const jkClean = normalizeGenderLP(row);
      if (!jkClean) return;
      if (row.id) jkById.set(String(row.id).trim(), jkClean);
      if (row.id_siswa) jkById.set(String(row.id_siswa).trim(), jkClean);
      if (row.nisn) jkByNisn.set(String(row.nisn).trim(), jkClean);
    });

    return students.map((st) => {
      if (!st) return st;
      const existingJk = normalizeGenderLP(st);
      if (existingJk) return { ...st, jk: existingJk };

      const matchedJk =
        jkById.get(String(st.db_id || st.id || st.id_siswa || "").trim()) ||
        jkByNisn.get(String(st.nisn || "").trim()) ||
        "";

      return matchedJk ? { ...st, jk: matchedJk } : st;
    });
  } catch (_) {
    return students;
  }
}

function buildClassGenderSummary(students = []) {
  const map = new Map();
  let totalL = 0;
  let totalP = 0;
  let totalUnknown = 0;

  students.forEach((st) => {
    if (!st || st.active === false) return;

    const kelas = String(st.kelas || "Tanpa Kelas").trim() || "Tanpa Kelas";
    const gender = normalizeGenderLP(st);

    if (!map.has(kelas)) {
      map.set(kelas, { kelas, total: 0, l: 0, p: 0, unknown: 0 });
    }

    const row = map.get(kelas);
    row.total += 1;

    if (gender === "L") {
      row.l += 1;
      totalL += 1;
    } else if (gender === "P") {
      row.p += 1;
      totalP += 1;
    } else {
      row.unknown += 1;
      totalUnknown += 1;
    }
  });

  const rows = Array.from(map.values()).sort((a, b) =>
    a.kelas.localeCompare(b.kelas, "id", { numeric: true })
  );

  return {
    rows,
    totals: {
      total: totalL + totalP + totalUnknown,
      l: totalL,
      p: totalP,
      unknown: totalUnknown
    }
  };
}

let __dashboardSummaryRenderSeq = 0;
let __dashboardSummaryScopeKey = "";

async function renderDashboardClassSummary(students = [], containerId = "dashboard-class-summary") {
  const container = document.getElementById(containerId);
  if (!container) return;

  const scope = getActiveSchoolScope();
  const scopeKey = `${scope.npsn}|${scope.schoolId}`;
  if (__dashboardSummaryScopeKey !== scopeKey) {
    __dashboardSummaryScopeKey = scopeKey;
    container.innerHTML = `<p class="text-xs text-gray-500 text-center py-4">Memuat ringkasan kelas...</p>`;
  }

  const seq = ++__dashboardSummaryRenderSeq;
  const baseStudents = await getStudentsForDashboardSummary(students);
  if (seq !== __dashboardSummaryRenderSeq || `${getActiveSchoolScope().npsn}|${getActiveSchoolScope().schoolId}` !== scopeKey) {
    return;
  }

  if (baseStudents.length === 0) {
    container.innerHTML = `<p class="text-xs text-gray-500 text-center py-4">Belum ada data siswa.</p>`;
    return;
  }

  const enrichedStudents = await fetchStudentsGenderFromSupabase(baseStudents);
  if (seq !== __dashboardSummaryRenderSeq || `${getActiveSchoolScope().npsn}|${getActiveSchoolScope().schoolId}` !== scopeKey) {
    return;
  }

  const { rows, totals } = buildClassGenderSummary(enrichedStudents);

  const classCardsHtml = rows
    .map(
      (r) => `
      <div class="flex items-center justify-between px-3 py-2 rounded-xl border border-gray-200 bg-white">
        <div>
          <div class="text-xs font-bold text-gray-800">${r.kelas}</div>
          <div class="text-[11px] text-gray-500">Total: ${r.total} siswa</div>
        </div>
        <div class="flex items-center gap-1.5 text-[11px] font-semibold">
          <span class="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">L: ${r.l}</span>
          <span class="px-2 py-0.5 rounded-full bg-pink-50 text-pink-700 border border-pink-200">P: ${r.p}</span>
        </div>
      </div>
    `
    )
    .join("");

  container.innerHTML = `
    <div class="space-y-2">
      <div class="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-900 text-white">
        <span class="text-xs font-bold">Keseluruhan (${totals.total} Siswa)</span>
        <div class="flex items-center gap-2 text-xs font-extrabold">
          <span class="px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30">L: ${totals.l}</span>
          <span class="px-2.5 py-0.5 rounded-full bg-pink-500/20 text-pink-200 border border-pink-400/30">P: ${totals.p}</span>
        </div>
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2">
        ${classCardsHtml}
      </div>
    </div>
  `;
}

if (typeof renderDashboardView === "function" && !window.__eduhadirSummaryWrapped) {
  window.__eduhadirSummaryWrapped = true;
  const __origRenderDashboardView = renderDashboardView;
  renderDashboardView = function (...args) {
    const res = __origRenderDashboardView.apply(this, args);
    const src =
      typeof cachedStudents !== "undefined" && Array.isArray(cachedStudents)
        ? cachedStudents
        : [];
    const scopedSrc = filterByActiveNpsn(src);

    if (typeof renderDashboardClassSummary === "function") {
      Promise.resolve(renderDashboardClassSummary(scopedSrc, "dashboard-class-summary")).catch(() => {});
    }
    return res;
  };
}

window.checkAndFinalizeAttendanceAfterCutoff = checkAndFinalizeAttendanceAfterCutoff;


// Tempel di bagian paling bawah file JS yang ada
function bukaHalamanCetakAktivasi() {
  const npsn = (typeof currentSchoolNpsn !== "undefined" && currentSchoolNpsn) || localStorage.getItem("eduhadir_npsn") || "";
  const sekolah = (typeof currentSchoolName !== "undefined" && currentSchoolName) || localStorage.getItem("eduhadir_nama_sekolah") || "";
  window.open(`./cetak-aktivasi.html?npsn=${encodeURIComponent(npsn)}&sekolah=${encodeURIComponent(sekolah)}`, "_blank");
}
