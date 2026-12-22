function getAuthNpsnSafe() {
  if (typeof getActiveNpsnSafe === "function") {
    const val = String(getActiveNpsnSafe() || "").trim();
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

function getAuthRoleStorageKey(npsn) {
  const cleanNpsn = String(npsn || "").replace(/\s+/g, "").trim();
  return cleanNpsn ? `USER_ROLE_${cleanNpsn}` : "USER_ROLE";
}

function getAuthPassCacheKey(npsn) {
  const cleanNpsn = String(npsn || "").replace(/\s+/g, "").trim();
  return cleanNpsn ? `CACHED_ADMIN_PASSWORD_${cleanNpsn}` : "CACHED_ADMIN_PASSWORD";
}

function showLoginModal() {
  const el = document.getElementById("login-modal");
  if (el) el.classList.remove("hidden");
  const passInput = document.getElementById("admin-pass-input");
  if (passInput) {
    passInput.value = "";
    passInput.focus();
  }
}

function hideLoginModal() {
  const el = document.getElementById("login-modal");
  if (el) el.classList.add("hidden");
}

function handleRoleBadgeClick() {
  if (currentUserRole === "ADMIN") {
    if (confirm("Keluar dari Mode Admin dan kembali menjadi Petugas?")) {
      switchToPetugasRole();
    }
  } else {
    showLoginModal();
  }
}

function switchToPetugasRole() {
  const npsnAktif = getAuthNpsnSafe();
  currentUserRole = "PETUGAS";
  localStorage.setItem("USER_ROLE", "PETUGAS");
  localStorage.setItem(getAuthRoleStorageKey(npsnAktif), "PETUGAS");
  updateRoleUI();
  alert("Kembali ke mode Petugas.");
}

async function processAdminLogin() {
  const passInput = document.getElementById("admin-pass-input");
  const pass = passInput ? String(passInput.value || "").trim() : "";
  if (!pass) return alert("Masukkan password admin!");

  const npsnAktif = getAuthNpsnSafe();
  const cacheKey = getAuthPassCacheKey(npsnAktif);
  const cachedPass = localStorage.getItem(cacheKey) || "";
  let storedPassword = cachedPass || "123456";

  try {
    if (navigator.onLine && typeof supabaseClient !== "undefined" && supabaseClient) {
      let query = supabaseClient
        .from("pengaturan")
        .select("nilai")
        .eq("kunci", "ADMIN_PASSWORD");

      if (npsnAktif) {
        query = query.eq("npsn", npsnAktif);
      }

      const { data, error } = await query.maybeSingle();
      if (!error && data && data.nilai) {
        storedPassword = String(data.nilai).trim();
        localStorage.setItem(cacheKey, storedPassword);
      }
    }

    if (pass === storedPassword) {
      currentUserRole = "ADMIN";
      localStorage.setItem("USER_ROLE", "ADMIN");
      localStorage.setItem(getAuthRoleStorageKey(npsnAktif), "ADMIN");
      if (passInput) passInput.value = "";
      updateRoleUI();
      hideLoginModal();
      alert("Login Admin Berhasil!");
    } else {
      alert("Password Salah!");
    }
  } catch (e) {
    if (cachedPass && pass === cachedPass) {
      currentUserRole = "ADMIN";
      localStorage.setItem("USER_ROLE", "ADMIN");
      localStorage.setItem(getAuthRoleStorageKey(npsnAktif), "ADMIN");
      if (passInput) passInput.value = "";
      updateRoleUI();
      hideLoginModal();
      alert("Login Admin Berhasil (Mode Offline/Cache)!");
    } else {
      alert("Gagal memverifikasi password admin!");
    }
  }
}

function updateRoleUI() {
  const badge = document.getElementById("app-role-badge");
  const statusText = document.getElementById("menu-role-status-text");

  if (currentUserRole === "ADMIN") {
    if (badge) {
      badge.innerText = "ADMIN (LOGOUT)";
      badge.className = "text-[10px] font-bold text-emerald-300 bg-emerald-950/60 px-1.5 py-0.5 rounded-md border border-emerald-500/30 cursor-pointer select-none";
    }
    if (statusText) {
      statusText.innerText = "MODE ADMIN";
      statusText.className = "text-[9px] font-extrabold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800";
    }
  } else {
    if (badge) {
      badge.innerText = "PETUGAS";
      badge.className = "text-[10px] font-bold text-amber-300 bg-amber-950/60 px-1.5 py-0.5 rounded-md border border-amber-500/30 cursor-pointer select-none";
    }
    if (statusText) {
      statusText.innerText = "MODE PETUGAS";
      statusText.className = "text-[9px] font-extrabold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800";
    }
  }
  if (typeof renderMenuModalGrid === "function") {
    renderMenuModalGrid();
  }
}
