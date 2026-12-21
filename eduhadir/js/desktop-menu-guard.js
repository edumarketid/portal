(function () {
  "use strict";

  // Hanya 2 menu ini yang AKTIF saat mode PETUGAS (selaras dengan adminOnly: false di renderMenuModalGrid)
  const PETUGAS_ALLOWED_PATTERNS = [
    "kirim presensi ke wali",
    "kirim wa ke wali",
    "wa wali",
    "tentang aplikasi",
    "tindak lanjut"
  ];

  // Menu yang WAJIB terkunci saat mode PETUGAS
  const ADMIN_ONLY_PATTERNS = [
    "unggah kolektif",
    "tambah siswa",
    "edit data siswa",
    "kelola data siswa",
    "atur hari libur",
    "pindah/naik kelas",
    "pindah & naik kelas",
    "naik kelas",
    "laporan rekap",
    "cetak qr code",
    "ganti pin sekolah",
    "pengaturan system",
    "pengaturan sistem",
    "pengaturan"
  ];

  function isAdminRole() {
    const role = String(
      (typeof currentUserRole !== "undefined" ? currentUserRole : "") ||
      localStorage.getItem("ACTIVE_ROLE") ||
      ""
    )
      .trim()
      .toUpperCase();
    return role === "ADMIN";
  }

  function isDesktopView() {
    return window.innerWidth >= 1024;
  }

  function normalizeText(el) {
    return String(el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
  }

  function isAllowedForPetugas(text) {
    return PETUGAS_ALLOWED_PATTERNS.some((p) => text.includes(p));
  }

  function isAdminOnlyLabel(text) {
    return ADMIN_ONLY_PATTERNS.some((p) => text.includes(p));
  }

  function applyDesktopPetugasLock() {
    const desktop = isDesktopView();
    const admin = isAdminRole();
    const lockActive = desktop && !admin;

    const containers = document.querySelectorAll(
      "aside, .sidebar, .sidebar-nav, #desktop-sidebar, [data-desktop-nav='left']"
    );

    containers.forEach((root) => {
      root.querySelectorAll("a, button, [role='button']").forEach((el) => {
        const text = normalizeText(el);
        if (!text) return;

        // Jika memang menu yang diizinkan untuk Petugas, pastikan selalu terbuka
        if (isAllowedForPetugas(text)) {
          el.dataset.desktopLocked = "false";
          el.setAttribute("aria-disabled", "false");
          el.style.opacity = "";
          el.style.cursor = "";
          return;
        }

        // Jika termasuk menu adminOnly, kunci saat bukan ADMIN
        if (isAdminOnlyLabel(text)) {
          el.dataset.desktopLocked = lockActive ? "true" : "false";
          el.setAttribute("aria-disabled", lockActive ? "true" : "false");
          el.style.opacity = lockActive ? "0.5" : "";
          el.style.cursor = lockActive ? "not-allowed" : "";

          if (!el.dataset.desktopGuardBound) {
            el.dataset.desktopGuardBound = "true";
            el.addEventListener(
              "click",
              function (event) {
                if (el.dataset.desktopLocked === "true") {
                  event.preventDefault();
                  event.stopPropagation();
                  if (typeof event.stopImmediatePropagation === "function") {
                    event.stopImmediatePropagation();
                  }
                  alert("Menu khusus Admin! Silakan login admin terlebih dahulu.");
                }
              },
              true
            );
          }
        }
      });
    });
  }

  window.syncDesktopMenuLock = applyDesktopPetugasLock;

  window.addEventListener("load", applyDesktopPetugasLock);
  window.addEventListener("resize", applyDesktopPetugasLock);
  window.addEventListener("storage", applyDesktopPetugasLock);

  // Pantau jika navigasi kiri di-render ulang oleh JS
  const observer = new MutationObserver(() => applyDesktopPetugasLock());
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  } else {
    document.addEventListener("DOMContentLoaded", () => {
      observer.observe(document.body, { childList: true, subtree: true });
    });
  }
})();
