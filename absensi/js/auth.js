function showLoginModal() {
  const el = document.getElementById("login-modal");
  if (el) el.classList.remove("hidden");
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
  currentUserRole = "PETUGAS";
  localStorage.setItem("USER_ROLE", "PETUGAS");
  updateRoleUI();
  alert("Kembali ke mode Petugas.");
}

async function processAdminLogin() {
  const passInput = document.getElementById("admin-pass-input");
  const pass = passInput ? passInput.value : "";
  if (!pass) return alert("Masukkan password admin!");

  const npsnAktif = ACTIVE_NPSN || localStorage.getItem("SCHOOL_NPSN") || localStorage.getItem("EDUMARKET_NPSN") || "";
  const cacheKey = npsnAktif ? `CACHED_ADMIN_PASSWORD_${npsnAktif}` : "CACHED_ADMIN_PASSWORD";
  const cachedPass = localStorage.getItem(cacheKey) || localStorage.getItem("CACHED_ADMIN_PASSWORD");
  let storedPassword = cachedPass || "123456";

  try {
    if (navigator.onLine) {
      let query = supabaseClient
        .from("pengaturan")
        .select("nilai")
        .eq("kunci", "ADMIN_PASSWORD");

      if (npsnAktif) {
        query = query.eq("npsn", npsnAktif);
      }

      const { data } = await query.maybeSingle();
      if (data && data.nilai) {
        storedPassword = data.nilai;
        localStorage.setItem(cacheKey, storedPassword);
        localStorage.setItem("CACHED_ADMIN_PASSWORD", storedPassword);
      }
    }

    if (pass === storedPassword) {
      currentUserRole = "ADMIN";
      localStorage.setItem("USER_ROLE", "ADMIN");
      if (passInput) passInput.value = "";
      updateRoleUI();
      hideLoginModal();
      alert("Login Admin Berhasil!");
    } else {
      alert("Password Salah!");
    }
  } catch (e) {
    if (pass === storedPassword) {
      currentUserRole = "ADMIN";
      localStorage.setItem("USER_ROLE", "ADMIN");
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
      badge.className = "text-[10px] font-bold text-emerald-300 bg-emerald-950/60 px-1.5 py-0.2 rounded-md border border-emerald-500/30 cursor-pointer select-none";
    }
    if (statusText) {
      statusText.innerText = "MODE ADMIN";
      statusText.className = "text-[9px] font-extrabold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800";
    }
  } else {
    if (badge) {
      badge.innerText = "PETUGAS";
      badge.className = "text-[10px] font-bold text-amber-300 bg-amber-950/60 px-1.5 py-0.2 rounded-md border border-amber-500/30 cursor-pointer select-none";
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
