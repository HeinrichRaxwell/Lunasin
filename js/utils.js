/**
 * ============================================================================
 *  Lunasin — utils.js
 *  Kumpulan fungsi bantu: format angka/tanggal, validasi, penyimpanan
 *  (localStorage), notifikasi toast, modal yang aksesibel, dan loading overlay.
 * ============================================================================
 */
'use strict';

/* ========================================================================== */
/*  Utils: format & helper umum                                               */
/* ========================================================================== */
const Utils = {
  /** Format angka ke Rupiah: 245000 → "Rp245.000" */
  rupiah(n) {
    const v = Math.round(Number(n) || 0);
    return 'Rp' + v.toLocaleString('id-ID');
  },

  /** Format tanggal Indonesia, contoh: "20 Des 2026". */
  date(value, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('id-ID', opts);
  },

  /** Format tanggal + jam, contoh: "18 Des 2026, 16.45". */
  dateTime(value) {
    const d = value instanceof Date ? value : new Date(value);
    return d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  },

  /** Selisih hari dari hari ini ke tanggal tertentu (negatif = sudah lewat). */
  daysUntil(value) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const d = new Date(value); d.setHours(0, 0, 0, 0);
    return Math.round((d - today) / 86400000);
  },

  /** Menunggu sekian milidetik (dipakai untuk simulasi API). */
  sleep(ms) { return new Promise((r) => setTimeout(r, ms)); },

  /** Simulasi panggilan API dengan jeda acak 800–1500 ms. */
  simulateApi(min = 800, max = 1500) {
    return Utils.sleep(Math.floor(min + Math.random() * (max - min)));
  },

  /** Angka acak berupa string dengan panjang tertentu. */
  randomDigits(len) {
    let s = '';
    for (let i = 0; i < len; i++) s += Math.floor(Math.random() * 10);
    return s;
  },

  /** ID transaksi unik: BK + yyMMddHHmm + 4 digit acak. */
  txId() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `LN${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${Utils.randomDigits(4)}`;
  },

  /** Escape karakter HTML agar input pengguna aman saat dirender via innerHTML. */
  escape(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  /** Kelompokkan nomor per 4 digit agar mudah dibaca: 1234 5678 9012. */
  groupDigits(str, size = 4) {
    return String(str).replace(new RegExp(`(.{${size}})(?=.)`, 'g'), '$1 ');
  },

  /** Inisial nama, contoh: "Budi Santoso" → "BS". */
  initials(name) {
    return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  },

  /** Salin teks ke clipboard dengan fallback untuk browser lama. */
  async copy(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch { /* abaikan */ }
      ta.remove();
    }
    Toast.show('success', 'Tersalin', `"${text}" disalin ke clipboard.`);
  },

  /** Debounce: tunda eksekusi fungsi sampai pengguna berhenti mengetik. */
  debounce(fn, wait = 250) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); };
  },

  /** Ambil elemen tunggal (shorthand). */
  $(sel, root = document) { return root.querySelector(sel); },
  /** Ambil banyak elemen sebagai array (shorthand). */
  $$(sel, root = document) { return Array.from(root.querySelectorAll(sel)); },
};

/* ========================================================================== */
/*  Validators: validasi input dengan pesan error berbahasa Indonesia         */
/* ========================================================================== */
const Validators = {
  /** Nomor pelanggan: hanya angka, panjang min–max. */
  customerId(value, { min = 8, max = 12, alnum = false } = {}) {
    const v = String(value).trim();
    if (!v) return { valid: false, message: 'Nomor tidak boleh kosong.' };
    if (alnum) {
      if (!/^[A-Za-z0-9]+$/.test(v)) return { valid: false, message: 'Hanya huruf dan angka, tanpa spasi atau simbol.' };
    } else if (!/^\d+$/.test(v)) {
      return { valid: false, message: 'Hanya boleh berisi angka.' };
    }
    if (v.length < min) return { valid: false, message: `Minimal ${min} karakter (sekarang ${v.length}).` };
    if (v.length > max) return { valid: false, message: `Maksimal ${max} karakter (sekarang ${v.length}).` };
    return { valid: true, message: 'Format nomor valid.' };
  },

  /** NIM: tepat 12 digit angka. */
  nim(value) {
    const v = String(value).trim();
    if (!v) return { valid: false, message: 'NIM tidak boleh kosong.' };
    if (!/^\d+$/.test(v)) return { valid: false, message: 'NIM hanya boleh berisi angka.' };
    if (v.length !== 12) return { valid: false, message: `NIM harus 12 digit (sekarang ${v.length}).` };
    return { valid: true, message: 'Format NIM valid.' };
  },

  /** Kode tagihan kuliah: tepat 15 digit angka. */
  billCode(value) {
    const v = String(value).trim();
    if (!v) return { valid: false, message: 'Kode tagihan tidak boleh kosong.' };
    if (!/^\d+$/.test(v)) return { valid: false, message: 'Kode tagihan hanya boleh berisi angka.' };
    if (v.length !== 15) return { valid: false, message: `Kode tagihan harus 15 digit (sekarang ${v.length}).` };
    return { valid: true, message: 'Format kode tagihan valid.' };
  },

  /** Nomor HP Indonesia: diawali 08, total 10–13 digit. */
  phone(value) {
    const v = String(value).replace(/[\s-]/g, '');
    if (!v) return { valid: false, message: 'Nomor HP tidak boleh kosong.' };
    if (!/^\d+$/.test(v)) return { valid: false, message: 'Nomor HP hanya boleh berisi angka.' };
    if (!v.startsWith('08')) return { valid: false, message: 'Nomor HP harus diawali 08.' };
    if (v.length < 10) return { valid: false, message: `Minimal 10 digit (sekarang ${v.length}).` };
    if (v.length > 13) return { valid: false, message: `Maksimal 13 digit (sekarang ${v.length}).` };
    return { valid: true, message: 'Nomor HP valid.' };
  },

  /** Email sederhana. */
  email(value) {
    const v = String(value).trim();
    if (!v) return { valid: false, message: 'Email tidak boleh kosong.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return { valid: false, message: 'Format email tidak valid.' };
    return { valid: true, message: '' };
  },

  /** Nama: minimal 3 huruf. */
  name(value) {
    const v = String(value).trim();
    if (v.length < 3) return { valid: false, message: 'Nama minimal 3 karakter.' };
    if (!/^[\p{L}0-9 .'-]+$/u.test(v)) return { valid: false, message: 'Nama hanya boleh berisi huruf, angka, spasi, titik, atau tanda hubung.' };
    return { valid: true, message: '' };
  },

  /** Nominal pulsa custom: kelipatan 1.000, antara 5.000–1.000.000. */
  nominal(value) {
    const v = Number(String(value).replace(/\D/g, ''));
    if (!v) return { valid: false, message: 'Masukkan nominal.' };
    if (v < 5000) return { valid: false, message: 'Nominal minimal Rp5.000.' };
    if (v > 1000000) return { valid: false, message: 'Nominal maksimal Rp1.000.000.' };
    if (v % 1000 !== 0) return { valid: false, message: 'Nominal harus kelipatan Rp1.000.' };
    return { valid: true, message: '' };
  },
};

/**
 * Tampilkan status validasi pada sebuah field (border + pesan + ARIA).
 * @param {HTMLInputElement} input
 * @param {{valid:boolean,message:string}} result
 * @param {boolean} showSuccess  tampilkan pesan hijau saat valid
 */
function setFieldState(input, result, showSuccess = true) {
  const msg = document.getElementById(input.getAttribute('aria-describedby')?.split(' ')[0] || '');
  input.classList.remove('field-error', 'field-success');
  if (result === null) { // reset
    input.removeAttribute('aria-invalid');
    if (msg) { msg.textContent = msg.dataset.hint || ''; msg.className = 'field-hint'; }
    return;
  }
  input.setAttribute('aria-invalid', String(!result.valid));
  input.classList.add(result.valid ? 'field-success' : 'field-error');
  if (msg) {
    msg.textContent = result.valid ? (showSuccess ? result.message : (msg.dataset.hint || '')) : result.message;
    msg.className = result.valid ? 'field-hint is-success' : 'field-hint is-error';
  }
}

/* ========================================================================== */
/*  Store: state aplikasi yang disimpan di localStorage                       */
/* ========================================================================== */
const Store = {
  KEY: 'lunasin:v1',
  state: null,

  /** Struktur state default saat aplikasi pertama kali dibuka. */
  defaults() {
    return {
      user: null,                 // { name, email, phone, joinedAt }
      balance: INITIAL_BALANCE,   // saldo dompet simulasi
      transactions: [],           // daftar transaksi (terbaru di depan)
      paidBills: {},              // { 'pln:532101234567': txId }
      paidSpp: {},                // { '986248962486441': txId }
      theme: null,                // 'dark' | 'light' | null (ikut sistem)
      defaultMethod: '',          // metode bayar favorit
      seeded: false,              // sudah memuat transaksi contoh?
      // --- fitur tambahan (extras.js) ---
      favorites: [],              // [{ id, cat, num, label }]
      reminders: [],              // [{ id, title, date, amount, repeat }]
      walletLog: [],              // mutasi saldo non-transaksi: topup / tarik
      notifications: [],          // [{ id, type, title, msg, at, read }]
      vouchers: { claimed: [], used: [], active: null },
      pointsSpent: 0,             // poin yang sudah ditukar voucher
      budget: { monthly: 3000000, cats: {} },
      extrasSeeded: false,
    };
  },

  /** Muat state dari localStorage (dengan penanganan data rusak). */
  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      this.state = raw ? { ...this.defaults(), ...JSON.parse(raw) } : this.defaults();
    } catch (err) {
      console.warn('State rusak, memulai ulang:', err);
      this.state = this.defaults();
    }
    return this.state;
  },

  /** Simpan state ke localStorage. */
  save() {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(this.state));
    } catch (err) {
      Toast.show('error', 'Gagal menyimpan', 'Penyimpanan browser penuh atau diblokir.');
    }
    document.dispatchEvent(new CustomEvent('store:change'));
  },

  /** Ubah state melalui fungsi lalu simpan. */
  update(fn) { fn(this.state); this.save(); },

  /** Tambah transaksi baru di urutan teratas. */
  addTransaction(tx) { this.update((s) => { s.transactions.unshift(tx); }); },

  /** Hapus seluruh state (reset aplikasi). */
  reset() { localStorage.removeItem(this.KEY); this.state = this.defaults(); this.save(); },
};

/* ========================================================================== */
/*  Toast: notifikasi singkat (sukses, error, info, peringatan)               */
/* ========================================================================== */
const Toast = {
  icons: { success: 'fa-circle-check', error: 'fa-circle-xmark', info: 'fa-circle-info', warning: 'fa-triangle-exclamation' },

  /**
   * Tampilkan toast.
   * @param {'success'|'error'|'info'|'warning'} type
   * @param {string} title
   * @param {string} [message]
   * @param {number} [timeout=4000]
   */
  show(type, title, message = '', timeout = 4000) {
    const region = document.getElementById('toast-region');
    if (!region) return;
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `
      <i class="fa-solid ${this.icons[type]} toast-icon" aria-hidden="true"></i>
      <div class="flex-1 min-w-0">
        <p class="font-semibold text-sm">${Utils.escape(title)}</p>
        ${message ? `<p class="text-xs mt-0.5 opacity-80">${Utils.escape(message)}</p>` : ''}
      </div>
      <button type="button" class="toast-close" aria-label="Tutup notifikasi"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
      <span class="toast-progress" style="animation-duration:${timeout}ms"></span>`;
    const close = () => { el.classList.add('toast-leave'); setTimeout(() => el.remove(), 250); };
    el.querySelector('.toast-close').addEventListener('click', close);
    region.appendChild(el);
    // batasi maksimal 4 toast sekaligus
    while (region.children.length > 4) region.firstElementChild.remove();
    setTimeout(close, timeout);
  },
};

/* ========================================================================== */
/*  Modal: dialog aksesibel (focus trap, Esc untuk tutup, kembalikan fokus)   */
/* ========================================================================== */
const Modal = {
  stack: [],
  seq: 0,

  /**
   * Buka modal.
   * @param {object} o
   * @param {string} o.title           judul modal
   * @param {string} o.body            HTML isi modal
   * @param {string} [o.footer]        HTML footer (tombol)
   * @param {'sm'|'md'|'lg'} [o.size]  lebar modal
   * @param {boolean} [o.dismissible]  boleh ditutup dengan Esc/klik luar
   * @param {Function} [o.onClose]     callback ketika modal ditutup
   * @param {string} [o.icon]          ikon Font Awesome di samping judul
   * @returns {HTMLElement} elemen dialog
   */
  open({ title, body, footer = '', size = 'md', dismissible = true, onClose, icon = '' }) {
    const root = document.getElementById('modal-root');
    const id = 'modal-' + (++Modal.seq);
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `
      <div class="modal-panel modal-${size}" role="dialog" aria-modal="true" aria-labelledby="${id}-title" tabindex="-1">
        <div class="modal-header">
          <h2 id="${id}-title" class="text-lg font-bold flex items-center gap-2.5">
            ${icon ? `<span class="icon-chip"><i class="fa-solid ${icon}" aria-hidden="true"></i></span>` : ''}
            <span>${title}</span>
          </h2>
          ${dismissible ? '<button type="button" class="btn-icon" data-modal-close aria-label="Tutup dialog"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>' : ''}
        </div>
        <div class="modal-body">${body}</div>
        ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
      </div>`;
    const panel = wrap.firstElementChild;
    const entry = { wrap, panel, onClose, dismissible, returnFocus: document.activeElement };
    this.stack.push(entry);
    root.appendChild(wrap);
    document.body.classList.add('overflow-hidden');

    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap && dismissible) this.close(panel); });
    wrap.querySelectorAll('[data-modal-close]').forEach((b) => b.addEventListener('click', () => this.close(panel)));

    requestAnimationFrame(() => {
      wrap.classList.add('is-open');
      const first = panel.querySelector('[autofocus], input, select, button:not([data-modal-close]), [href]');
      (first || panel).focus();
    });
    return panel;
  },

  /** Tutup modal (default: modal paling atas). */
  close(panel) {
    const idx = panel ? this.stack.findIndex((m) => m.panel === panel) : this.stack.length - 1;
    if (idx < 0) return;
    const [entry] = this.stack.splice(idx, 1);
    entry.wrap.classList.remove('is-open');
    setTimeout(() => entry.wrap.remove(), 200);
    if (!this.stack.length) document.body.classList.remove('overflow-hidden');
    if (typeof entry.onClose === 'function') entry.onClose();
    if (entry.returnFocus && document.contains(entry.returnFocus)) entry.returnFocus.focus();
  },

  /** Tutup semua modal yang terbuka. */
  closeAll() { while (this.stack.length) this.close(); },

  /**
   * Dialog konfirmasi. Mengembalikan Promise<boolean>.
   */
  confirm({ title = 'Konfirmasi', message = '', confirmText = 'Ya, lanjutkan', cancelText = 'Batal', danger = false, icon = 'fa-circle-question' }) {
    return new Promise((resolve) => {
      let answered = false;
      const panel = this.open({
        title, icon, size: 'sm',
        body: `<p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${message}</p>`,
        footer: `
          <button type="button" class="btn btn-ghost" data-act="cancel">${cancelText}</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-act="ok">${confirmText}</button>`,
        onClose: () => { if (!answered) resolve(false); },
      });
      panel.querySelector('[data-act="cancel"]').addEventListener('click', () => { answered = true; resolve(false); this.close(panel); });
      panel.querySelector('[data-act="ok"]').addEventListener('click', () => { answered = true; resolve(true); this.close(panel); });
      setTimeout(() => panel.querySelector('[data-act="ok"]').focus(), 30);
    });
  },

  /** Penanganan keyboard global: Esc menutup, Tab terkunci di dalam modal. */
  handleKey(e) {
    const top = Modal.stack[Modal.stack.length - 1];
    if (!top) return;
    if (e.key === 'Escape' && top.dismissible) { e.preventDefault(); Modal.close(top.panel); return; }
    if (e.key === 'Tab') {
      const f = Array.from(top.panel.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'))
        .filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!f.length) return;
      const first = f[0]; const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  },
};
document.addEventListener('keydown', Modal.handleKey);

/* ========================================================================== */
/*  Loader: overlay layar penuh dengan spinner                                */
/* ========================================================================== */
const Loader = {
  show(text = 'Memuat...', sub = 'Mohon tunggu sebentar') {
    const el = document.getElementById('loader');
    el.querySelector('[data-loader-text]').textContent = text;
    el.querySelector('[data-loader-sub]').textContent = sub;
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
  },
  hide() {
    const el = document.getElementById('loader');
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
  },
  /** Jalankan proses async dengan overlay loading. */
  async run(text, fn, sub) {
    this.show(text, sub);
    try { return await fn(); } finally { this.hide(); }
  },
};

/** Tombol dalam status loading (spinner di dalam tombol). */
function setButtonLoading(btn, loading, text = 'Memproses...') {
  if (loading) {
    btn.dataset.label = btn.innerHTML;
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    btn.innerHTML = `<span class="spinner-sm" aria-hidden="true"></span><span>${text}</span>`;
  } else {
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
    if (btn.dataset.label) btn.innerHTML = btn.dataset.label;
  }
}

/* ========================================================================== */
/*  MobileBar: ringkasan pesanan menempel di bawah layar (ponsel)             */
/* ========================================================================== */
const MobileBar = {
  state: {},   // { pulsa: {label,total,target}, spp: {...} }

  /** Simpan ringkasan untuk sebuah halaman (null = tidak ada), lalu segarkan. */
  update(view, data) { this.state[view] = data; this.sync(App.current); },

  /** Tampilkan bar hanya jika halaman aktif punya ringkasan. */
  sync(view) {
    const el = document.getElementById('mobile-bar');
    if (!el) return;
    const d = this.state[view];
    el.classList.toggle('is-visible', Boolean(d));
    document.body.classList.toggle('has-mobile-bar', Boolean(d));
    if (!d) return;
    el.querySelector('[data-mb-label]').textContent = d.label;
    el.querySelector('[data-mb-total]').textContent = d.total;
  },

  init() {
    document.querySelector('[data-mb-go]')?.addEventListener('click', () => {
      const d = this.state[App.current];
      document.querySelector(d?.target || 'main')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  },
};

/* ========================================================================== */
/*  Tabs: tab aksesibel (role=tablist) dengan navigasi panah kiri/kanan       */
/* ========================================================================== */
/**
 * @param {HTMLElement} tablist  elemen ber-role="tablist"
 * @param {(tab:HTMLElement)=>void} onSelect  dipanggil saat tab dipilih
 * @returns {{select:(tab:HTMLElement, focus?:boolean)=>void}}
 */
function initTabs(tablist, onSelect) {
  const tabs = () => Array.from(tablist.querySelectorAll('[role="tab"]'));
  const select = (tab, focus = false) => {
    tabs().forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    if (focus) tab.focus();
    onSelect(tab);
  };
  tablist.addEventListener('click', (e) => {
    const tab = e.target.closest('[role="tab"]');
    if (tab && tab.getAttribute('aria-selected') !== 'true') select(tab);
  });
  tablist.addEventListener('keydown', (e) => {
    const list = tabs();
    const i = list.indexOf(document.activeElement);
    if (i < 0) return;
    let next = null;
    if (e.key === 'ArrowRight') next = list[(i + 1) % list.length];
    if (e.key === 'ArrowLeft') next = list[(i - 1 + list.length) % list.length];
    if (e.key === 'Home') next = list[0];
    if (e.key === 'End') next = list[list.length - 1];
    if (next) { e.preventDefault(); select(next, true); }
  });
  return { select };
}

/**
 * Render chip "data uji coba" yang bisa diklik untuk mengisi input otomatis.
 * @param {HTMLElement} container
 * @param {Array<{value:string, tag?:string}>} items
 * @param {(value:string)=>void} onPick
 */
function renderSampleChips(container, items, onPick) {
  container.innerHTML = items.map((it) => `
    <button type="button" class="chip" data-value="${Utils.escape(it.value)}" aria-label="Isi dengan ${Utils.escape(it.value)}${it.tag ? ' (' + Utils.escape(it.tag) + ')' : ''}">
      ${Utils.escape(it.value)}${it.tag ? `<span class="chip-tag">${Utils.escape(it.tag)}</span>` : ''}
    </button>`).join('');
  container.onclick = (e) => {
    const b = e.target.closest('[data-value]');
    if (b) onPick(b.dataset.value);
  };
}
