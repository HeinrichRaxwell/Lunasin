/**
 * ============================================================================
 *  Lunasin — app.js
 *  Titik masuk aplikasi: memuat state, login simulasi, tema gelap/terang,
 *  router berbasis hash (#/dashboard, #/tagihan/pln, ...), pintasan
 *  keyboard, dan sinkronisasi tampilan saat data berubah.
 * ============================================================================
 */
'use strict';

const App = {
  current: null,
  inited: false,

  /** Judul halaman untuk setiap rute. */
  routes: {
    dashboard: { title: 'Beranda',            view: () => Dashboard.render() },
    tagihan:   { title: 'Bayar Tagihan',      view: (sub) => Bills.render(sub) },
    spp:       { title: 'Biaya Kuliah / SPP', view: () => Spp.render() },
    pulsa:     { title: 'Isi Pulsa & Paket',  view: (sub) => Pulsa.render(sub) },
    riwayat:   { title: 'Riwayat Transaksi',  view: () => History.render() },
    profil:    { title: 'Profil Saya',        view: () => Account.renderProfile() },
    bantuan:   { title: 'Bantuan & FAQ',      view: () => {} },
  },
  order: ['dashboard', 'tagihan', 'spp', 'pulsa', 'riwayat', 'profil', 'bantuan'],

  start() {
    Store.load();
    this.seed();
    this.applyTheme(document.documentElement.classList.contains('dark'), false);
    document.getElementById('today-date').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    this.initLogin();
    MobileBar.init();
    this.initMenus();
    // Skip link: fokus ke konten tanpa mengubah hash (hash dipakai router)
    document.querySelector('.skip-link')?.addEventListener('click', (e) => { e.preventDefault(); document.getElementById('main').focus(); });
    document.getElementById('theme-toggle').addEventListener('click', () => this.toggleTheme());
    document.addEventListener('click', (e) => { if (e.target.closest('[data-logout]')) this.logout(); });
    document.addEventListener('keydown', (e) => this.shortcuts(e));
    window.addEventListener('hashchange', () => this.route());
    document.addEventListener('store:change', () => this.onStoreChange());

    // Ikuti perubahan tema sistem bila pengguna belum memilih manual
    window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', (e) => {
      if (!Store.state.theme) this.applyTheme(e.matches, false);
    });

    // Sesi hanya berlaku selama tab/browser terbuka (sessionStorage): membuka web lagi selalu mulai dari halaman masuk.
    if (Store.state.user && this.hasSession()) this.enterApp();
    else this.showLogin();
  },

  SESSION_KEY: 'lunasin:session',
  hasSession() { try { return sessionStorage.getItem(this.SESSION_KEY) === '1'; } catch { return false; } },
  setSession(on) { try { on ? sessionStorage.setItem(this.SESSION_KEY, '1') : sessionStorage.removeItem(this.SESSION_KEY); } catch { /* mode privat */ } },

  /** Menu dropdown di header (Fitur lainnya, akun): buka/tutup, Esc, klik luar. */
  initMenus() {
    const pairs = [['more-btn', 'more-menu'], ['user-btn', 'user-menu']];
    const closeAll = () => pairs.forEach(([b, m]) => {
      document.getElementById(m).hidden = true;
      document.getElementById(b).setAttribute('aria-expanded', 'false');
    });
    pairs.forEach(([b, m]) => {
      const btn = document.getElementById(b), menu = document.getElementById(m);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = menu.hidden;
        closeAll();
        menu.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
        if (open) menu.querySelector('a, button')?.focus({ preventScroll: true });
      });
      // Navigasi papan ketik: ↓/↑ pindah item, Home/End ke ujung, Esc menutup dan mengembalikan fokus ke tombol
      const items = () => [...menu.querySelectorAll('a, button')].filter((el) => !el.disabled);
      btn.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        if (menu.hidden) btn.click();
        else (e.key === 'ArrowDown' ? items()[0] : items().at(-1))?.focus();
      });
      menu.addEventListener('keydown', (e) => {
        const list = items(), i = list.indexOf(document.activeElement);
        const to = { ArrowDown: (i + 1) % list.length, ArrowUp: (i - 1 + list.length) % list.length, Home: 0, End: list.length - 1 }[e.key];
        if (to !== undefined) { e.preventDefault(); list[to].focus(); }
        else if (e.key === 'Escape') { closeAll(); btn.focus(); }
      });
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.menu-wrap') || e.target.closest('.menu-panel a, .menu-panel [data-logout]')) closeAll();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });
    window.addEventListener('hashchange', closeAll);
  },

  /* ----------------------------- Data awal ------------------------------ */

  /** Isi riwayat contoh sekali saja agar beranda & grafik tidak kosong. */
  seed() {
    if (Store.state.seeded) return;
    const now = Date.now();
    const txs = sampleTransactions.map((s, i) => {
      const d = new Date(now - s.daysAgo * 864e5);
      d.setHours(8 + ((i * 3) % 12), (i * 17) % 60, 0, 0);
      const fee = ADMIN_FEE[s.category] || 0;
      const stamp = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
      return {
        id: `BK${stamp}${String(1000 + i * 137).slice(-4)}`,
        category: s.category,
        title: s.title,
        customerId: s.customerId,
        customerName: s.customerName,
        details: [],
        amount: s.amount,
        fee,
        total: s.amount + fee,
        method: s.method,
        bank: s.bank || null,
        paymentCode: s.method === 'teller' ? Utils.randomDigits(12) : null,
        status: s.status,
        createdAt: d.toISOString(),
        updatedAt: d.toISOString(),
        sample: true,
      };
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    Store.state.transactions = [...Store.state.transactions, ...txs];
    Store.state.seeded = true;
    localStorage.setItem(Store.KEY, JSON.stringify(Store.state)); // simpan tanpa memicu render
  },

  /* ----------------------------- Login ---------------------------------- */

  initLogin() {
    const form = document.getElementById('login-form');
    const email = document.getElementById('login-email');
    const pass = document.getElementById('login-password');
    const passCheck = (v) => (v.length >= 6 ? { valid: true, message: '' } : { valid: false, message: v ? 'Kata sandi minimal 6 karakter.' : 'Kata sandi tidak boleh kosong.' });

    email.addEventListener('input', () => setFieldState(email, email.value ? Validators.email(email.value) : null, false));
    pass.addEventListener('input', () => setFieldState(pass, pass.value ? passCheck(pass.value) : null, false));

    document.getElementById('toggle-password').addEventListener('click', (e) => {
      const show = pass.type === 'password';
      pass.type = show ? 'text' : 'password';
      e.currentTarget.setAttribute('aria-pressed', String(show));
      e.currentTarget.setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
      e.currentTarget.innerHTML = `<i class="fa-regular ${show ? 'fa-eye-slash' : 'fa-eye'}" aria-hidden="true"></i>`;
    });

    document.getElementById('login-demo').addEventListener('click', () => {
      email.value = DEMO_ACCOUNT.email;
      pass.value = DEMO_ACCOUNT.password;
      setFieldState(email, null); setFieldState(pass, null);
      form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true }));
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const re = Validators.email(email.value);
      const rp = passCheck(pass.value);
      setFieldState(email, re, false);
      setFieldState(pass, rp, false);
      if (!re.valid || !rp.valid) { (re.valid ? pass : email).focus(); return; }

      const btn = form.querySelector('[type="submit"]');
      setButtonLoading(btn, true, 'Memverifikasi...');
      await Utils.simulateApi(800, 1200);
      setButtonLoading(btn, false);

      const isDemo = email.value.trim().toLowerCase() === DEMO_ACCOUNT.email;
      const prev = Store.state.user;
      const name = isDemo ? DEMO_ACCOUNT.name
        : (prev?.email === email.value.trim() ? prev.name : email.value.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
      Store.update((s) => {
        s.user = {
          name,
          email: email.value.trim(),
          phone: isDemo ? DEMO_ACCOUNT.phone : (prev?.phone || ''),
          joinedAt: prev?.joinedAt || new Date().toISOString(),
        };
      });
      pass.value = '';
      this.setSession(true);
      this.enterApp();
      Toast.show('success', `Selamat datang, ${name}!`, 'Anda berhasil masuk ke Lunasin.');
    });
  },

  showLogin() {
    document.getElementById('login-screen').classList.add('is-open');
    document.getElementById('app').hidden = true;
    document.title = 'Masuk — Lunasin';
    setTimeout(() => document.getElementById('login-email').focus(), 50);
  },

  enterApp() {
    document.getElementById('login-screen').classList.remove('is-open');
    document.getElementById('app').hidden = false;
    if (!this.inited) {
      // Setiap halaman di-init sekali; render() dipanggil tiap kali dibuka
      [Dashboard, Bills, Spp, Pulsa, History, Account, Extras].forEach((v) => {
        try { v.init(); } catch (err) { console.error('Gagal memuat modul', err); }
      });
      this.inited = true;
    }
    this.renderUser();
    this.renderBalance();
    if (!location.hash || location.hash === '#/' || location.hash === '#') location.replace('#/dashboard');
    this.route();
  },

  async logout() {
    let wipe = false;
    const track = (e) => { if (e.target.id === 'logout-wipe') wipe = e.target.checked; };
    document.addEventListener('change', track);
    const ok = await Modal.confirm({
      title: 'Keluar dari Lunasin?',
      icon: 'fa-arrow-right-from-bracket',
      confirmText: 'Keluar',
      message: `Sesi Anda akan diakhiri. Saldo dan riwayat transaksi tetap tersimpan di perangkat ini.
        <label class="mt-3 flex items-start gap-2 text-sm cursor-pointer"><input type="checkbox" id="logout-wipe" class="mt-1"> <span>Hapus juga semua data di perangkat ini (saldo, riwayat, voucher, pengaturan).</span></label>`,
    });
    document.removeEventListener('change', track);
    if (!ok) return;
    this.setSession(false);
    Modal.closeAll?.();
    history.replaceState(null, '', location.pathname);   // buang #/rute agar login berikutnya mulai dari Beranda
    if (wipe) { Store.reset(); location.reload(); return; }
    Store.update((s) => { s.user = null; });
    this.showLogin();
    Toast.show('info', 'Anda telah keluar', 'Sampai jumpa lagi!');
  },

  /* ----------------------------- Tampilan pengguna ---------------------- */

  renderUser() {
    const u = Store.state.user || { name: 'Pengguna', email: '-' };
    Utils.$$('[data-user-name]').forEach((el) => { el.textContent = u.name; });
    Utils.$$('[data-user-email]').forEach((el) => { el.textContent = u.email; });
    Utils.$$('[data-user-initials]').forEach((el) => { el.textContent = Utils.initials(u.name); });
    Utils.$$('[data-user-first]').forEach((el) => { el.textContent = u.name.split(' ')[0]; });
  },

  renderBalance() {
    const text = Dashboard.balanceHidden ? 'Rp ••••••' : Utils.rupiah(Store.state.balance);
    Utils.$$('[data-balance]').forEach((el) => { el.textContent = text; });
  },

  /** Dipanggil setiap kali Store menyimpan perubahan. */
  onStoreChange() {
    if (!Store.state.user) return;
    this.renderUser();
    this.renderBalance();
    // Render ulang halaman yang sedang aktif bila datanya bergantung pada riwayat
    if (this.current === 'dashboard') Dashboard.render();
    if (this.current === 'riwayat') History.render();
  },

  /* ----------------------------- Tema ----------------------------------- */

  applyTheme(dark, persist = true) {
    document.documentElement.classList.toggle('dark', dark);
    const btn = document.getElementById('theme-toggle');
    btn.setAttribute('aria-pressed', String(dark));
    btn.setAttribute('aria-label', dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap');
    document.getElementById('pref-dark')?.setAttribute('aria-checked', String(dark));
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1220' : '#2563a8');
    if (persist) Store.update((s) => { s.theme = dark ? 'dark' : 'light'; });
    // Grafik memakai warna teks sesuai tema → gambar ulang
    if (this.inited) {
      if (this.current === 'dashboard') Dashboard.renderChart();
      if (this.current === 'riwayat') History.renderCharts();
    }
  },

  toggleTheme() {
    const dark = !document.documentElement.classList.contains('dark');
    this.applyTheme(dark);
    Toast.show('info', dark ? 'Mode gelap aktif' : 'Mode terang aktif', '', 1800);
  },

  /* ----------------------------- Router --------------------------------- */

  route() {
    if (!Store.state.user) return;
    const [name, sub] = location.hash.replace(/^#\/?/, '').split('/');
    const key = this.routes[name] ? name : 'dashboard';
    const r = this.routes[key];
    const changed = key !== this.current;

    Utils.$$('main .view').forEach((v) => { v.hidden = v.dataset.view !== key; });
    Utils.$$('[data-nav]').forEach((a) => {
      const on = a.dataset.nav === key;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.getElementById('crumb').textContent = r.title;
    document.getElementById('page-title').textContent = r.title;
    document.title = `${r.title} — Lunasin`;

    this.current = key;
    try { r.view(sub); } catch (err) { console.error(err); }
    MobileBar.sync(key);

    if (changed) {
      window.scrollTo({ top: 0, behavior: 'instant' in document.documentElement.style ? 'instant' : 'auto' });
      // Pindahkan fokus ke konten utama untuk pengguna pembaca layar/keyboard
      document.getElementById('main').focus({ preventScroll: true });
    }
  },

  /* ----------------------------- Pintasan keyboard ---------------------- */

  shortcuts(e) {
    if (!e.altKey || e.ctrlKey || e.metaKey || !Store.state.user || Modal.stack?.length) return;
    const n = Number(e.key);
    if (n >= 1 && n <= this.order.length) {
      e.preventDefault();
      location.hash = `#/${this.order[n - 1]}`;
    } else if (e.key.toLowerCase() === 'd' || e.code === 'KeyD') {
      e.preventDefault();
      this.toggleTheme();
    }
  },
};

document.addEventListener('DOMContentLoaded', () => App.start());
