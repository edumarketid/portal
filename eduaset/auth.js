// auth.js - Login Multi-Sekolah (NPSN + Username/PIN) untuk EduAset
// Otomatis siap terhubung ke tabel sekolah_akun milik edumarket.id
(function () {
  const DB = window.EduAsetDB;
  const cfg = window.EDUASET_CONFIG;
  const SESSION_KEY = 'eduaset_session';

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function saveSession(sessionObj) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
    if (sessionObj?.npsn) {
      DB.setNpsn(sessionObj.npsn);
    }
  }

  function logout() {
    if (!confirm('Keluar dari sesi sekolah saat ini?')) return;
    localStorage.removeItem(SESSION_KEY);
    openLoginModal();
  }

  // Update badge NPSN & nama sekolah di header jika sudah login
  function applySessionToHeader(session) {
    const badgeNpsn = document.getElementById('badge-npsn');
    if (badgeNpsn && session?.npsn) {
      badgeNpsn.textContent = 'NPSN: ' + session.npsn;
    }
  }

  // Proses verifikasi login (Mode Dev vs Mode edumarket.id)
  async function verifyLogin(npsn, username, pin) {
    // 1. Jika SUDAH digabung ke Supabase edumarket.id
    if (cfg.USE_EDUMARKET_TABLES) {
      const sb = DB.client;
      const { data: akun, error } = await sb
        .from(cfg.TABLES.SEKOLAH_AKUN)
        .select('*')
        .eq('npsn', npsn)
        .eq('username', username)
        .maybeSingle();

      if (error) throw error;
      if (!akun) {
        throw new Error('NPSN atau Username tidak ditemukan di sekolah_akun.');
      }

      // Sesuaikan nama kolom password/pin jika berbeda di tabel sekolah_akun
      const storedSecret = String(akun.pin ?? akun.password ?? '');
      if (storedSecret && storedSecret !== String(pin)) {
        throw new Error('PIN / Password salah.');
      }

      return {
        npsn: akun.npsn,
        username: akun.username,
        nama_user: akun.nama_lengkap || akun.nama || username,
        role: akun.role || 'admin',
        mode: 'edumarket'
      };
    }

    // 2. Mode PENGEMBANGAN (Supabase terpisah khusus EduAset)
    // Terima login selama NPSN diisi & PIN minimal 4 karakter (default demo: admin / 123456)
    if (!/^\d{8}$/.test(npsn)) {
      throw new Error('NPSN harus terdiri dari 8 digit angka.');
    }
    if (pin.length < 4) {
      throw new Error('PIN / Password minimal 4 karakter.');
    }

    return {
      npsn,
      username,
      nama_user: username,
      role: 'admin_dev',
      mode: 'dev'
    };
  }

  // Tampilkan Modal Login Full-Screen Overlay
  function openLoginModal() {
    document.getElementById('modal-login-eduaset')?.remove();
    const lastNpsn = DB.npsn || cfg.DEFAULT_NPSN || '';

    const overlay = document.createElement('div');
    overlay.id = 'modal-login-eduaset';
    overlay.className = 'fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-[60] flex items-center justify-center p-4';
    overlay.innerHTML = `
      <div class="bg-white w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden">
        <div class="bg-teal-700 text-white px-6 py-5 text-center space-y-1">
          <div class="w-12 h-12 rounded-2xl bg-white/15 mx-auto flex items-center justify-center mb-2">
            <i data-lucide="boxes" class="w-6 h-6 text-white"></i>
          </div>
          <h2 class="text-lg font-bold tracking-tight">EduAset</h2>
          <p class="text-[11px] text-teal-100">Manajemen Sarpras & Inventaris Sekolah</p>
        </div>

        <form id="login-form-eduaset" class="p-6 space-y-3.5 text-xs">
          ${!cfg.USE_EDUMARKET_TABLES ? `
            <div class="bg-amber-50 text-amber-800 border border-amber-200 rounded-xl px-3 py-2 text-[10px] leading-relaxed">
              <strong>Mode Pengembangan:</strong> Belum terhubung ke <code>sekolah_akun</code>. Masukkan NPSN sekolah Anda & username/PIN (contoh: <code>admin</code> / <code>123456</code>).
            </div>
          ` : ''}

          <div>
            <label class="block font-semibold text-slate-700 mb-1">NPSN Sekolah *</label>
            <input name="npsn" type="text" inputmode="numeric" maxlength="8" required
              value="${esc(lastNpsn)}" placeholder="8 digit NPSN sekolah"
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-600 font-mono" />
          </div>

          <div>
            <label class="block font-semibold text-slate-700 mb-1">Username *</label>
            <input name="username" type="text" required autocomplete="username"
              value="admin" placeholder="Contoh: admin"
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-600" />
          </div>

          <div>
            <label class="block font-semibold text-slate-700 mb-1">PIN / Password *</label>
            <input name="pin" type="password" required autocomplete="current-password"
              placeholder="Masukkan PIN / Password"
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-600" />
          </div>

          <p id="login-error-msg" class="text-[11px] text-rose-600 font-semibold hidden"></p>

          <button type="submit" id="btn-login-submit"
            class="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm transition">
            Masuk ke EduAset
          </button>
        </form>
      </div>
    `;

    document.body.appendChild(overlay);
    lucide.createIcons();

    const form = document.getElementById('login-form-eduaset');
    const errBox = document.getElementById('login-error-msg');
    const btn = document.getElementById('btn-login-submit');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errBox.classList.add('hidden');
      btn.disabled = true;
      btn.textContent = 'Memverifikasi...';

      const fd = new FormData(form);
      const npsn = fd.get('npsn').trim();
      const username = fd.get('username').trim();
      const pin = fd.get('pin').trim();

      try {
        const session = await verifyLogin(npsn, username, pin);
        saveSession(session);
        applySessionToHeader(session);
        overlay.remove();
        // Muat ulang dashboard sesuai NPSN yang baru login
        location.reload();
      } catch (err) {
        errBox.textContent = err.message || 'Login gagal.';
        errBox.classList.remove('hidden');
        btn.disabled = false;
        btn.textContent = 'Masuk ke EduAset';
      }
    });
  }

  // Otomatis cek sesi saat halaman dibuka
  document.addEventListener('DOMContentLoaded', () => {
    const session = getSession();
    if (!session) {
      openLoginModal();
    } else {
      DB.setNpsn(session.npsn);
      applySessionToHeader(session);
    }
  });

  window.EduAsetAuth = {
    getSession,
    openLogin: openLoginModal,
    logout
  };
})();
