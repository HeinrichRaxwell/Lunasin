/**
 * ============================================================================
 *  Lunasin — extras.js
 *  Fitur tambahan (Kreativitas & Extra Features), semuanya client-side dan
 *  tersimpan di localStorage:
 *
 *    Dompet · Voucher & Poin · Favorit · Kalender Tagihan · Anggaran ·
 *    Lacak Transaksi · Asisten Lunasin · Semua Fitur (hub + backup data) ·
 *    Pusat Notifikasi · Pencarian cepat Ctrl+K
 *
 *  Modul ini mendaftarkan halaman barunya sendiri ke App.routes, sehingga
 *  halaman wajib (Beranda, Tagihan, Kuliah, Pulsa, Riwayat) tidak berubah.
 * ============================================================================
 */
'use strict';

/* ---------------------------------------------------------------------------
 *  Katalog voucher. type: pct = persen (maks `max`), flat = potongan tetap,
 *  admin = gratis biaya admin. cost = poin yang dibutuhkan (0 = gratis).
 * ------------------------------------------------------------------------ */
const VOUCHERS = [
  { stub: '10%', unit: 'diskon', id: 'LUNAS10',  code: 'LUNAS10',  title: 'Diskon 10% Tagihan Rutin', desc: 'Listrik, air, dan internet. Maks. Rp15.000.', type: 'pct',   value: 10, max: 15000, min: 50000,  cats: ['pln', 'pdam', 'internet'], cost: 0,   icon: 'fa-bolt' },
  { stub: '3%', unit: 'diskon', id: 'QRIS3',    code: 'QRIS3',    title: 'Diskon 3% Semua Layanan',  desc: 'Semua kategori. Maks. Rp10.000.',            type: 'pct',   value: 3,  max: 10000, min: 20000,  cats: null,                        cost: 0,   icon: 'fa-qrcode' },
  { stub: '2rb', unit: 'potongan', id: 'PULSA2K',  code: 'PULSA2K',  title: 'Potongan Rp2.000 Pulsa',   desc: 'Pulsa & paket data, min. Rp25.000.',         type: 'flat',  value: 2000, max: 2000, min: 25000, cats: ['pulsa', 'paket'],          cost: 20,  icon: 'fa-mobile-screen' },
  { stub: '5rb', unit: 'potongan', id: 'HEMAT5K',  code: 'HEMAT5K',  title: 'Potongan Rp5.000',         desc: 'Semua kategori, min. Rp30.000.',             type: 'flat',  value: 5000, max: 5000, min: 30000, cats: null,                        cost: 50,  icon: 'fa-tag' },
  { stub: 'Rp0', unit: 'biaya admin', id: 'NOADMIN',  code: 'NOADMIN',  title: 'Gratis Biaya Admin',       desc: 'Biaya admin ditanggung Lunasin.',            type: 'admin', value: 0,  max: 0,     min: 20000,  cats: null,                        cost: 80,  icon: 'fa-receipt' },
  { stub: '25rb', unit: 'potongan', id: 'KULIAH25', code: 'KULIAH25', title: 'Potongan Rp25.000 Kuliah', desc: 'Khusus Biaya Kuliah, min. Rp500.000.',       type: 'flat',  value: 25000, max: 25000, min: 500000, cats: ['spp'],                  cost: 150, icon: 'fa-graduation-cap' },
];

const TIERS = [
  { name: 'Reguler',  from: 0,   perk: 'Kumpulkan 1 poin tiap Rp10.000.' },
  { name: 'Silver',   from: 100, perk: 'Akses semua voucher gratis.' },
  { name: 'Gold',     from: 300, perk: 'Prioritas bantuan pelanggan.' },
  { name: 'Platinum', from: 600, perk: 'Badge Platinum di profil.' },
];

const Extras = {
  dompetFilter: 'all',
  cal: null,
  chat: [],
  palette: { open: false, items: [], idx: 0 },

  /* ======================================================================== */
  /*  Util                                                                     */
  /* ======================================================================== */

  $(sel) { return document.querySelector(sel); },
  esc(s) { return Utils.escape(String(s ?? '')); },
  uid(p = 'X') { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); },
  iso(d) { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; },
  ym(d = new Date()) { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; },
  monthName(y, m) { return new Date(y, m, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }); },
  successTx() { return Store.state.transactions.filter((t) => t.status === 'success'); },
  monthSpend(ym = this.ym()) { return this.successTx().filter((t) => this.ym(t.createdAt) === ym).reduce((a, t) => a + t.total, 0); },
  catLabel(c) { return CATEGORIES[c]?.label || c; },

  download(filename, text, mime = 'text/plain') {
    const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  head(icon, title, sub, actions = '') {
    return `<div class="page-head"><div class="flex items-center gap-4 min-w-0"><span class="page-icon" aria-hidden="true"><i class="fa-solid ${icon}"></i></span><div class="min-w-0"><h2 class="page-title" id="x-h-${title.replace(/\W+/g, '')}">${title}</h2><p class="page-sub">${sub}</p></div></div>${actions ? `<div class="flex flex-wrap gap-2">${actions}</div>` : ''}</div>`;
  },

  empty(icon, title, text) {
    return `<div class="x-empty"><i class="fa-solid ${icon}" aria-hidden="true"></i><p class="font-semibold">${title}</p><p class="text-sm text-slate-500">${text}</p></div>`;
  },

  /* ======================================================================== */
  /*  Poin, tier & voucher                                                     */
  /* ======================================================================== */

  lifetimePoints() { return this.successTx().reduce((a, t) => a + Math.floor(t.total / 10000), 0); },
  points() { return Math.max(0, this.lifetimePoints() - (Store.state.pointsSpent || 0)); },
  tier() {
    const life = this.lifetimePoints();
    const idx = TIERS.reduce((a, t, i) => (life >= t.from ? i : a), 0);
    return { ...TIERS[idx], idx, next: TIERS[idx + 1] || null, life };
  },

  /** Diskon voucher aktif untuk sebuah order (dipanggil Payment.checkout). */
  discountFor(order) {
    const vs = Store.state.vouchers || {};
    const v = VOUCHERS.find((x) => x.id === vs.active);
    const none = { discount: 0, voucher: null };
    if (!v || !(vs.claimed || []).includes(v.id)) return none;
    if (v.cats && !v.cats.includes(order.category)) return none;
    if (order.amount < v.min) return none;
    let d = 0;
    if (v.type === 'pct') d = Math.min(Math.floor((order.amount * v.value) / 100), v.max);
    else if (v.type === 'flat') d = Math.min(v.value, order.amount);
    else if (v.type === 'admin') d = order.fee || 0;
    return d > 0 ? { discount: d, voucher: v } : none;
  },

  /** Baris ringkasan voucher untuk form pembayaran: { html, discount }. Kosong bila tidak ada voucher yang memenuhi syarat. */
  voucherRow(category, amount, fee) {
    const p = this.discountFor({ category, amount, fee });
    if (!p.discount) return { html: '', discount: 0 };
    return { discount: p.discount, html: `<div><dt>Voucher ${Utils.escape(p.voucher.code)}</dt><dd class="text-emerald-600 dark:text-emerald-400">−${Utils.rupiah(p.discount)}</dd></div>` };
  },

  /**
   * Kotak "Kode voucher" untuk form pembayaran. Menampilkan voucher terpasang (bisa dilepas),
   * kolom kode, dan voucher yang sudah diklaim sebagai pilihan cepat.
   */
  voucherBox(category, amount, fee) {
    const vs = Store.state.vouchers || { claimed: [], active: null };
    const act = VOUCHERS.find((v) => v.id === vs.active && (vs.claimed || []).includes(v.id));
    const cur = this.discountFor({ category, amount, fee });
    const msg = this._vmsg; this._vmsg = '';
    const chips = (vs.claimed || []).map((id) => VOUCHERS.find((v) => v.id === id)).filter((v) => v && (!act || v.id !== act.id))
      .map((v) => `<button type="button" class="vchip" data-vact="pick" data-id="${v.id}"><i class="fa-solid fa-ticket" aria-hidden="true"></i>${Utils.escape(v.code)}</button>`).join('');
    const state = cur.discount
      ? `<div class="vapplied"><i class="fa-solid fa-circle-check" aria-hidden="true"></i><span><b>${Utils.escape(cur.voucher.code)}</b> terpasang, hemat ${Utils.rupiah(cur.discount)}</span><button type="button" class="vlink" data-vact="clear">Lepas</button></div>`
      : act ? `<div class="vnote"><i class="fa-solid fa-circle-info" aria-hidden="true"></i><span><b>${Utils.escape(act.code)}</b> terpasang tetapi belum berlaku di sini: ${Utils.escape(this.whyNot(act, category, amount))}</span><button type="button" class="vlink" data-vact="clear">Lepas</button></div>` : '';
    return `<div class="vbox" data-vbox data-cat="${category}" data-amt="${amount}">
      <label class="vlabel" for="vbox-code"><i class="fa-solid fa-ticket" aria-hidden="true"></i> Kode voucher</label>
      <div class="vrow"><input id="vbox-code" class="field" data-vinput maxlength="16" autocomplete="off" autocapitalize="characters" placeholder="Contoh: LUNAS10" aria-describedby="vbox-msg"><button type="button" class="btn btn-primary" data-vact="apply">Pakai</button></div>
      <p id="vbox-msg" class="vmsg ${msg ? 'is-err' : ''}" role="status">${Utils.escape(msg || '')}</p>
      ${state}
      ${chips ? `<div class="vchips"><span class="text-xs text-slate-500">Voucher saya:</span>${chips}</div>` : ''}
    </div>`;
  },

  /** Alasan sebuah voucher belum berlaku untuk order ini (teks singkat), atau '' bila berlaku. */
  whyNot(v, category, amount) {
    if (v.cats && !v.cats.includes(category)) return 'khusus ' + v.cats.map((c) => (CATEGORIES[c] ? CATEGORIES[c].label : c)).join(', ') + '.';
    if (amount < v.min) return 'minimal tagihan ' + Utils.rupiah(v.min) + '.';
    return '';
  },

  /** Pakai kode yang diketik: klaim otomatis bila gratis, lalu pasang jika memenuhi syarat. */
  applyCode(raw, category, amount) {
    const code = String(raw || '').trim().toUpperCase();
    const fail = (m) => { this._vmsg = m; this.refreshVoucherViews(); };
    if (!code) return fail('Masukkan kode voucher dulu.');
    const v = VOUCHERS.find((x) => x.code === code);
    if (!v) return fail(`Kode "${code}" tidak dikenal.`);
    const vs = Store.state.vouchers;
    if ((vs.used || []).some((u) => u.id === v.id) && !(vs.claimed || []).includes(v.id)) return fail(`Voucher ${v.code} sudah pernah dipakai.`);
    if (!(vs.claimed || []).includes(v.id)) {
      if (v.cost > 0) return fail(`Voucher ${v.code} perlu ${v.cost} poin. Klaim dulu di menu Voucher & Poin.`);
      Store.update((s) => { s.vouchers.claimed.push(v.id); });
    }
    const why = this.whyNot(v, category, amount);
    if (why) return fail(`${v.code} belum berlaku: ${why}`);
    Store.update((s) => { s.vouchers.active = v.id; });
    Toast.show('success', 'Voucher dipakai', `${v.title} diterapkan.`, 2500);
    this.refreshVoucherViews();
  },

  /** Minta semua form pembayaran menggambar ulang ringkasan (diskon dan total). */
  refreshVoucherViews() { document.dispatchEvent(new CustomEvent('voucher:change')); },

  initVoucherBox() {
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-vact]'); if (!el) return;
      const box = el.closest('[data-vbox]'); if (!box) return;
      const act = el.dataset.vact;
      if (act === 'apply') this.applyCode(box.querySelector('[data-vinput]').value, box.dataset.cat, Number(box.dataset.amt));
      else if (act === 'pick') this.applyCode(VOUCHERS.find((v) => v.id === el.dataset.id)?.code, box.dataset.cat, Number(box.dataset.amt));
      else if (act === 'clear') { Store.update((s) => { s.vouchers.active = null; }); this.refreshVoucherViews(); }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !e.target.matches?.('[data-vinput]')) return;
      e.preventDefault();
      const box = e.target.closest('[data-vbox]');
      this.applyCode(e.target.value, box.dataset.cat, Number(box.dataset.amt));
    });
  },

  /** Dipanggil Payment.record setiap kali transaksi tersimpan. */
  onRecorded(tx) {
    if (tx.status === 'success') {
      if (tx.voucher) {
        Store.update((s) => {
          s.vouchers.used.push({ id: tx.voucher, tx: tx.id, at: tx.createdAt });
          s.vouchers.claimed = s.vouchers.claimed.filter((c) => c !== tx.voucher);
          if (s.vouchers.active === tx.voucher) s.vouchers.active = null;
        });
      }
      const pts = Math.floor(tx.total / 10000);
      this.notify('success', 'Pembayaran berhasil', `${tx.title} · ${Utils.rupiah(tx.total)}${pts ? ` · +${pts} poin` : ''}`);
      this.checkBudgetAlert();
    } else if (tx.status === 'cancelled' || tx.status === 'expired' || tx.status === 'failed') {
      this.notify('warning', tx.status === 'expired' ? 'Pembayaran kedaluwarsa' : 'Pembayaran dibatalkan', `${tx.title} (${tx.id})`);
    }
  },

  /* ======================================================================== */
  /*  Notifikasi                                                               */
  /* ======================================================================== */

  notify(type, title, msg, key = null) {
    const s = Store.state;
    if (key && s.notifications.some((n) => n.key === key)) return;
    s.notifications.unshift({ id: this.uid('N'), key, type, title, msg, at: new Date().toISOString(), read: false });
    s.notifications = s.notifications.slice(0, 40);
    Store.save();
  },

  unread() { return (Store.state.notifications || []).filter((n) => !n.read).length; },

  renderBadge() {
    const b = this.$('#notif-badge'); if (!b) return;
    const n = this.unread();
    b.hidden = n === 0; b.textContent = n > 9 ? '9+' : String(n);
    this.$('#open-notif')?.setAttribute('aria-label', n ? `Notifikasi, ${n} belum dibaca` : 'Notifikasi');
  },

  openNotifications() {
    const icon = { success: 'fa-circle-check', warning: 'fa-triangle-exclamation', info: 'fa-circle-info', promo: 'fa-ticket' };
    const list = () => {
      const items = Store.state.notifications;
      return items.length ? `<ul class="x-notif-list">${items.map((n) => `
        <li class="x-notif ${n.read ? '' : 'is-unread'} x-n-${n.type}"><span class="x-notif-ic"><i class="fa-solid ${icon[n.type] || 'fa-bell'}" aria-hidden="true"></i></span>
          <div class="min-w-0"><p class="font-semibold text-sm">${this.esc(n.title)}</p><p class="text-sm text-slate-500">${this.esc(n.msg)}</p><p class="text-xs text-slate-500 mt-1">${Utils.dateTime(n.at)}</p></div></li>`).join('')}</ul>`
        : this.empty('fa-bell-slash', 'Belum ada notifikasi', 'Pembayaran, pengingat, dan promo akan muncul di sini.');
    };
    const panel = Modal.open({
      title: 'Notifikasi', icon: 'fa-bell', size: 'md', body: `<div id="x-notif-body">${list()}</div>`,
      footer: '<button type="button" class="btn btn-ghost" data-x="clear">Hapus semua</button><button type="button" class="btn btn-primary" data-x="read">Tandai dibaca</button>',
    });
    // tandai dibaca setelah dibuka, tapi tampilkan dulu penanda "baru"
    panel.addEventListener('click', (e) => {
      const act = e.target.closest('[data-x]')?.dataset.x;
      if (act === 'read') { Store.update((s) => s.notifications.forEach((n) => { n.read = true; })); panel.querySelector('#x-notif-body').innerHTML = list(); }
      if (act === 'clear') { Store.update((s) => { s.notifications = []; }); panel.querySelector('#x-notif-body').innerHTML = list(); }
    });
  },

  /** Pengingat jatuh tempo (pengingat buatan sendiri + tagihan favorit). */
  checkReminders() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const soon = (d) => { const diff = Math.round((new Date(d + 'T00:00:00') - today) / 864e5); return diff >= 0 && diff <= 3 ? diff : null; };
    const label = (d) => (d === 0 ? 'hari ini' : d === 1 ? 'besok' : `${d} hari lagi`);
    Store.state.reminders.forEach((r) => {
      const d = soon(this.nextOccurrence(r, today));
      if (d !== null) this.notify('warning', `Pengingat: ${r.title}`, `Jatuh tempo ${label(d)}${r.amount ? ` · ${Utils.rupiah(r.amount)}` : ''}`, `rem:${r.id}:${this.nextOccurrence(r, today)}`);
    });
    Store.state.favorites.forEach((f) => {
      const b = this.lookupBill(f.cat, f.num);
      if (!b || b.paid) return;
      const d = soon(b.dueDate);
      if (d !== null) this.notify('warning', `${f.label} jatuh tempo ${label(d)}`, `${this.catLabel(f.cat)} · ${Utils.rupiah(b.amount)}`, `fav:${f.cat}:${f.num}:${b.dueDate}`);
    });
  },

  checkBudgetAlert() {
    const b = Store.state.budget; if (!b?.monthly) return;
    const pct = (this.monthSpend() / b.monthly) * 100, ym = this.ym();
    if (pct >= 100) this.notify('warning', 'Anggaran bulan ini terlampaui', `Pengeluaran sudah ${Math.round(pct)}% dari anggaran.`, `bud:${ym}:100`);
    else if (pct >= 80) this.notify('warning', 'Anggaran hampir habis', `Pengeluaran sudah ${Math.round(pct)}% dari anggaran bulanan.`, `bud:${ym}:80`);
  },

  /* ======================================================================== */
  /*  Data tagihan (untuk Kalender, Favorit, Asisten)                          */
  /* ======================================================================== */

  lookupBill(cat, num) {
    if (cat === 'spp') {
      const s = sppData[num]; if (!s) return null;
      const items = Object.values(s.semesters).flat().filter((i) => i.status !== 'paid' && !Store.state.paidSpp[i.code]).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      return items[0] ? { name: s.name, amount: items[0].amount, dueDate: items[0].dueDate, paid: false } : { name: s.name, amount: 0, dueDate: '', paid: true };
    }
    const b = billData[cat]?.[num]; if (!b) return null;
    const paid = b.status === 'paid' || Boolean(Store.state.paidBills[`${cat}:${num}`]);
    return { name: b.name, amount: b.amount + (b.penalty || 0), dueDate: b.dueDate, paid };
  },

  nextOccurrence(r, from) {
    if (!r.repeat) return r.date;
    const d = new Date(r.date + 'T00:00:00'); const f = new Date(from);
    while (d < f) d.setMonth(d.getMonth() + 1);
    return this.iso(d);
  },

  calendarEvents(y, m, showSample) {
    const ev = [];
    const inMonth = (d) => { const x = new Date(d + 'T00:00:00'); return x.getFullYear() === y && x.getMonth() === m; };
    if (showSample) {
      Object.entries(billData).forEach(([cat, rows]) => Object.entries(rows).forEach(([num, b]) => {
        if (b.status === 'paid' || Store.state.paidBills[`${cat}:${num}`] || !inMonth(b.dueDate)) return;
        ev.push({ date: b.dueDate, kind: 'bill', cat, num, title: `${CATEGORIES[cat].short} · ${b.name}`, amount: b.amount + (b.penalty || 0) });
      }));
      Object.entries(sppData).forEach(([nim, s]) => Object.values(s.semesters).flat().forEach((i) => {
        if (i.status === 'paid' || Store.state.paidSpp[i.code] || !inMonth(i.dueDate)) return;
        ev.push({ date: i.dueDate, kind: 'bill', cat: 'spp', num: nim, title: `Kuliah · ${s.name.split(' ')[0]} · ${i.type}`, amount: i.amount });
      }));
    }
    Store.state.reminders.forEach((r) => {
      const first = new Date(r.date + 'T00:00:00');
      if (r.repeat) {
        const day = Math.min(first.getDate(), new Date(y, m + 1, 0).getDate());
        const d = new Date(y, m, day);
        if (d >= first) ev.push({ date: this.iso(d), kind: 'reminder', id: r.id, cat: null, title: r.title, amount: r.amount });
      } else if (inMonth(r.date)) ev.push({ date: r.date, kind: 'reminder', id: r.id, cat: null, title: r.title, amount: r.amount });
    });
    return ev.sort((a, b) => a.date.localeCompare(b.date));
  },

  /** Buka halaman pembayaran dan isi nomor otomatis. */
  quickPay(cat, num) {
    const pulsa = cat === 'pulsa' || cat === 'paket';
    location.hash = '#/' + (cat === 'spp' ? 'spp' : pulsa ? 'pulsa' : `tagihan/${cat}`);
    setTimeout(() => {
      const input = this.$(cat === 'spp' ? '#nim-input' : pulsa ? '#phone-input' : '#bill-id');
      if (!input) return;
      input.value = num; input.dispatchEvent(new Event('input', { bubbles: true }));
      this.$(cat === 'spp' ? '#nim-btn' : pulsa ? '' : '#bill-check-btn')?.click();
    }, 380);
  },

  /* ======================================================================== */
  /*  Halaman: definisi & pendaftaran                                          */
  /* ======================================================================== */

  pages: {},

  definePages() {
    const X = this;
    this.pages = {
      dompet:   { title: 'Dompet',          nav: 'Dompet',           icon: 'fa-wallet',          desc: 'Saldo, mutasi, isi & tarik saldo.',            live: true,  render: () => X.renderDompet() },
      voucher:  { title: 'Voucher & Poin',  nav: 'Voucher & Poin',   icon: 'fa-ticket',          desc: 'Kumpulkan poin, tukar voucher, hemat tiap bayar.', live: true, render: () => X.renderVoucher() },
      favorit:  { title: 'Tagihan Favorit', nav: 'Favorit',          icon: 'fa-star',            desc: 'Simpan nomor langganan, bayar sekali klik.',   live: true,  render: () => X.renderFavorit() },
      kalender: { title: 'Kalender Tagihan', nav: 'Kalender',        icon: 'fa-calendar-days',   desc: 'Lihat jatuh tempo dan buat pengingat.',        live: true,  render: () => X.renderKalender() },
      anggaran: { title: 'Anggaran',        nav: 'Anggaran',         icon: 'fa-chart-pie',       desc: 'Batas bulanan, progres, dan laporan PDF.',     live: true,  render: () => X.renderAnggaran() },
      lacak:    { title: 'Lacak Transaksi', nav: 'Lacak Transaksi',  icon: 'fa-location-crosshairs', desc: 'Cek status pesanan dari nomor transaksi.', live: false, render: () => X.renderLacak() },
      asisten:  { title: 'Asisten Lunasin', nav: 'Asisten',          icon: 'fa-robot',           desc: 'Tanya saldo, tagihan, poin, atau cara bayar.', live: false, render: () => X.renderAsisten() },
      lainnya:  { title: 'Semua Fitur',     nav: null,               icon: 'fa-table-cells-large', desc: 'Pintasan fitur, cadangan data, dan pintasan keyboard.', live: false, render: () => X.renderLainnya() },
    };
  },

  registerViews() {
    const main = this.$('#main'), nav = this.$('#extras-nav');
    Object.entries(this.pages).forEach(([key, p]) => {
      const sec = document.createElement('section');
      sec.id = `view-${key}`; sec.className = 'view'; sec.dataset.view = key; sec.hidden = true;
      sec.setAttribute('aria-label', p.title);
      sec.innerHTML = `<div id="x-${key}"></div>`;
      main.appendChild(sec);
      App.routes[key] = { title: p.title, view: () => { p.render(); } };
      if (p.nav) {
        const li = document.createElement('li');
        li.innerHTML = `<a href="#/${key}" class="menu-link" data-nav="${key}"><span class="menu-ic"><i class="fa-solid ${p.icon}" aria-hidden="true"></i></span><span><b>${p.nav}</b><small>${p.desc}</small></span></a>`;
        nav.appendChild(li);
      }
    });
    // klik umum (delegasi) untuk seluruh halaman tambahan
    this.initVoucherBox();
    main.addEventListener('click', (e) => this.onClick(e));
    main.addEventListener('submit', (e) => this.onSubmit(e));
    main.addEventListener('change', (e) => this.onChange(e));
    // render ulang halaman aktif bila data berubah
    document.addEventListener('store:change', () => {
      this.renderBadge();
      const cur = this.pages[App.current];
      if (cur?.live && !this.editing()) cur.render();
    });
  },

  editing() { return false; },

  /* ======================================================================== */
  /*  Dompet                                                                   */
  /* ======================================================================== */

  ledger() {
    const log = Store.state.walletLog.map((e) => ({ id: e.id, at: e.at, label: e.label, sub: e.type === 'topup' ? 'Isi saldo' : 'Tarik saldo', amount: e.type === 'topup' ? e.amount : -e.amount, type: e.type }));
    const pay = Store.state.transactions.filter((t) => t.method === 'saldo' && t.status === 'success')
      .map((t) => ({ id: t.id, at: t.createdAt, label: t.title, sub: `Pembayaran ${this.catLabel(t.category)}`, amount: -t.total, type: 'pay', tx: t }));
    return [...log, ...pay].sort((a, b) => new Date(b.at) - new Date(a.at));
  },

  renderDompet() {
    const all = this.ledger(), f = this.dompetFilter;
    const rows = all.filter((r) => f === 'all' || (f === 'in' ? r.amount > 0 : r.amount < 0));
    const ym = this.ym(), mo = all.filter((r) => this.ym(r.at) === ym);
    const inn = mo.filter((r) => r.amount > 0).reduce((a, r) => a + r.amount, 0);
    const out = mo.filter((r) => r.amount < 0).reduce((a, r) => a - r.amount, 0);
    this.$('#x-dompet').innerHTML = `
      ${this.head('fa-wallet', 'Dompet', 'Kelola saldo simulasi dan lihat semua mutasi.')}
      <div class="grid lg:grid-cols-3 gap-5">
        <div class="x-balance lg:col-span-2">
          <p class="text-sm opacity-80">Saldo Lunasin</p>
          <p class="x-balance-num" data-balance>${Utils.rupiah(Store.state.balance)}</p>
          <div class="flex flex-wrap gap-2 mt-5">
            <button type="button" class="btn x-btn-light" data-act="topup"><i class="fa-solid fa-plus" aria-hidden="true"></i> Isi Saldo</button>
            <button type="button" class="btn x-btn-line" data-act="withdraw"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i> Tarik Saldo</button>
            <button type="button" class="btn x-btn-line" data-act="csv"><i class="fa-solid fa-file-csv" aria-hidden="true"></i> Ekspor CSV</button>
          </div>
        </div>
        <div class="card grid grid-cols-2 gap-4 content-center">
          <div><p class="text-xs text-slate-500">Masuk bulan ini</p><p class="text-xl font-bold text-emerald-600 dark:text-emerald-400">${Utils.rupiah(inn)}</p></div>
          <div><p class="text-xs text-slate-500">Keluar bulan ini</p><p class="text-xl font-bold">${Utils.rupiah(out)}</p></div>
          <p class="col-span-2 text-xs text-slate-500">Batas tarik per transaksi Rp10.000 – saldo tersedia. Biaya tarik Rp2.500.</p>
        </div>
      </div>
      <div class="card mt-5">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 class="section-title">Mutasi Saldo</h3>
          <div class="x-seg" role="group" aria-label="Filter mutasi">
            ${[['all', 'Semua'], ['in', 'Masuk'], ['out', 'Keluar']].map(([k, l]) => `<button type="button" data-act="dfilter" data-v="${k}" aria-pressed="${f === k}">${l}</button>`).join('')}
          </div>
        </div>
        ${rows.length ? `<ul class="x-list">${rows.map((r) => `
          <li class="x-row"><span class="x-ic ${r.amount > 0 ? 'is-in' : 'is-out'}"><i class="fa-solid ${r.amount > 0 ? 'fa-arrow-down' : 'fa-arrow-up'}" aria-hidden="true"></i></span>
            <div class="min-w-0 flex-1"><p class="font-semibold truncate">${this.esc(r.label)}</p><p class="text-xs text-slate-500">${this.esc(r.sub)} · ${Utils.dateTime(r.at)}</p></div>
            <p class="font-bold font-mono ${r.amount > 0 ? 'text-emerald-600 dark:text-emerald-400' : ''}">${r.amount > 0 ? '+' : '−'}${Utils.rupiah(Math.abs(r.amount))}</p>
            ${r.tx ? `<button type="button" class="btn-icon" data-act="receipt" data-id="${r.tx.id}" aria-label="Lihat struk ${r.tx.id}"><i class="fa-solid fa-receipt" aria-hidden="true"></i></button>` : ''}</li>`).join('')}</ul>`
          : this.empty('fa-inbox', 'Belum ada mutasi', 'Isi saldo atau bayar dengan Saldo Lunasin untuk melihat mutasi di sini.')}
      </div>`;
  },

  openWithdraw() {
    const panel = Modal.open({
      title: 'Tarik Saldo', icon: 'fa-arrow-up-right-from-square', size: 'sm',
      body: `<form id="x-wd-form" novalidate>
        <label class="field-label" for="x-wd-amt">Nominal</label>
        <input id="x-wd-amt" class="field font-mono" inputmode="numeric" placeholder="Min. Rp10.000">
        <p class="field-hint" id="x-wd-amt-m" data-hint=""></p>
        <label class="field-label mt-3" for="x-wd-bank">Bank tujuan</label>
        <select id="x-wd-bank" class="field">${banks.map((b) => `<option value="${b.id}">${b.name}</option>`).join('')}</select>
        <label class="field-label mt-3" for="x-wd-rek">Nomor rekening</label>
        <input id="x-wd-rek" class="field font-mono" inputmode="numeric" placeholder="8–16 digit">
        <p class="field-hint" id="x-wd-rek-m" data-hint=""></p>
        <p class="text-xs text-slate-500 mt-3">Biaya tarik Rp2.500 dipotong dari saldo. Simulasi, tidak ada uang sungguhan.</p></form>`,
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>Batal</button><button type="submit" form="x-wd-form" class="btn btn-primary">Tarik Saldo</button>',
    });
    const amt = panel.querySelector('#x-wd-amt'), rek = panel.querySelector('#x-wd-rek');
    amt.addEventListener('input', () => { amt.value = amt.value.replace(/\D/g, ''); });
    panel.querySelector('#x-wd-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = Number(amt.value), r = rek.value.trim();
      const msg = (id, t) => { const m = panel.querySelector(id); m.textContent = t; m.dataset.hint = t ? 'error' : ''; };
      let ok = true;
      if (!(v >= 10000)) { msg('#x-wd-amt-m', 'Minimal Rp10.000.'); ok = false; }
      else if (v + 2500 > Store.state.balance) { msg('#x-wd-amt-m', `Saldo tidak cukup (butuh ${Utils.rupiah(v + 2500)} termasuk biaya).`); ok = false; }
      else msg('#x-wd-amt-m', '');
      if (!/^\d{8,16}$/.test(r)) { msg('#x-wd-rek-m', 'Nomor rekening 8–16 digit angka.'); ok = false; } else msg('#x-wd-rek-m', '');
      if (!ok) return;
      const bank = banks.find((b) => b.id === panel.querySelector('#x-wd-bank').value);
      Modal.close(panel);
      await Loader.run('Memproses penarikan...', () => Utils.simulateApi());
      Store.update((s) => { s.balance -= v + 2500; s.walletLog.unshift({ id: this.uid('WD'), type: 'withdraw', amount: v + 2500, label: `Tarik ke ${bank.name} ••${r.slice(-4)}`, at: new Date().toISOString() }); });
      this.notify('info', 'Penarikan saldo berhasil', `${Utils.rupiah(v)} ke ${bank.name} ••${r.slice(-4)}`);
      Toast.show('success', 'Penarikan berhasil', `${Utils.rupiah(v)} dikirim ke ${bank.name}.`);
    });
  },

  exportLedgerCsv() {
    const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
    const rows = [['Tanggal', 'Keterangan', 'Jenis', 'Jumlah'], ...this.ledger().map((r) => [Utils.dateTime(r.at), r.label, r.sub, r.amount])];
    this.download('mutasi-lunasin.csv', '\ufeff' + rows.map((r) => r.map(q).join(',')).join('\n'), 'text/csv');
    Toast.show('success', 'Mutasi diekspor', 'File mutasi-lunasin.csv terunduh.');
  },

  /* ======================================================================== */
  /*  Voucher & Poin                                                           */
  /* ======================================================================== */

  renderVoucher() {
    const t = this.tier(), pts = this.points(), vs = Store.state.vouchers;
    const prog = t.next ? Math.min(100, Math.round(((t.life - t.from) / (t.next.from - t.from)) * 100)) : 100;
    const mine = vs.claimed.map((id) => VOUCHERS.find((v) => v.id === id)).filter(Boolean);
    const card = (v, owned) => {
      const active = vs.active === v.id;
      const claimed = vs.claimed.includes(v.id);
      const used = vs.used.some((u) => u.id === v.id);
      return `<article class="x-voucher ${active ? 'is-active' : ''}">
        <div class="x-v-stub"><b>${v.stub}</b><small>${v.unit}</small></div>
        <div class="x-v-body">
          <div class="min-w-0 flex-1"><p class="font-bold">${v.title}</p><p class="text-sm text-slate-500">${v.desc}</p>
            <p class="text-xs mt-1 font-mono text-slate-500">${v.code} · min. ${Utils.rupiah(v.min)}</p></div>
          ${owned
            ? `<button type="button" class="btn ${active ? 'btn-primary' : 'btn-ghost'}" data-act="vuse" data-id="${v.id}">${active ? '<i class="fa-solid fa-check" aria-hidden="true"></i> Terpasang' : 'Pasang'}</button>`
            : claimed ? '<span class="badge badge-info">Sudah diklaim</span>'
            : `<button type="button" class="btn btn-ghost" data-act="vclaim" data-id="${v.id}" ${pts < v.cost ? 'disabled' : ''}>${v.cost ? `Tukar ${v.cost} poin` : 'Klaim gratis'}${used ? ' lagi' : ''}</button>`}
        </div>
      </article>`;
    };
    this.$('#x-voucher').innerHTML = `
      ${this.head('fa-ticket', 'Voucher & Poin', 'Setiap Rp10.000 yang dibayar memberi 1 poin. Tukar poin dengan voucher.')}
      <div class="grid lg:grid-cols-3 gap-5">
        <div class="x-balance lg:col-span-2">
          <p class="text-sm opacity-80">Poin kamu</p>
          <p class="x-balance-num">${pts.toLocaleString('id-ID')} <span class="text-lg font-semibold opacity-80">poin</span></p>
          <div class="flex items-center gap-3 mt-4"><span class="x-tier"><i class="fa-solid fa-crown" aria-hidden="true"></i> ${t.name}</span>
            <span class="text-sm opacity-80">${t.next ? `${t.next.from - t.life} poin lagi menuju ${t.next.name}` : 'Tier tertinggi tercapai'}</span></div>
          <div class="x-bar mt-3" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${prog}" aria-label="Progres tier"><span style="width:${prog}%"></span></div>
        </div>
        <div class="card"><h3 class="section-title mb-3">Tingkatan</h3>
          <ul class="space-y-2 text-sm">${TIERS.map((x, i) => `<li class="flex justify-between gap-3 ${i === t.idx ? 'font-bold text-brand-700 dark:text-brand-300' : 'text-slate-500'}"><span>${x.name}${i === t.idx ? ' ✓' : ''}</span><span class="font-mono">${x.from}+</span></li>`).join('')}</ul>
          <p class="text-xs text-slate-500 mt-3">${t.perk}</p></div>
      </div>
      <div class="card mt-5"><h3 class="section-title mb-1">Voucher Saya</h3>
        <p class="text-sm text-slate-500 mb-4">Pasang satu voucher, lalu diskon otomatis muncul saat konfirmasi pembayaran.</p>
        ${mine.length ? `<div class="x-grid">${mine.map((v) => card(v, true)).join('')}</div>` : this.empty('fa-ticket', 'Belum ada voucher', 'Klaim voucher dari katalog di bawah.')}
      </div>
      <div class="card mt-5"><h3 class="section-title mb-4">Katalog Voucher</h3><div class="x-grid">${VOUCHERS.map((v) => card(v, false)).join('')}</div></div>`;
  },

  /* ======================================================================== */
  /*  Favorit                                                                  */
  /* ======================================================================== */

  renderFavorit() {
    const favs = Store.state.favorites;
    const seen = new Set(favs.map((f) => `${f.cat}|${f.num}`));
    const sug = []; const keys = new Set();
    this.successTx().forEach((t) => {
      const cat = t.category === 'paket' ? 'pulsa' : t.category, k = `${cat}|${t.customerId}`;
      if (!['pln', 'pdam', 'internet', 'seminar', 'spp', 'pulsa'].includes(cat) || seen.has(k) || keys.has(k)) return;
      keys.add(k); sug.push({ cat, num: t.customerId, name: t.customerName });
    });
    this.$('#x-favorit').innerHTML = `
      ${this.head('fa-star', 'Tagihan Favorit', 'Simpan nomor langganan yang sering dibayar.')}
      <div class="grid lg:grid-cols-3 gap-5">
        <div class="lg:col-span-2 card"><h3 class="section-title mb-4">Daftar Favorit</h3>
          ${favs.length ? `<ul class="x-list">${favs.map((f) => {
            const b = this.lookupBill(f.cat, f.num); const c = CATEGORIES[f.cat] || CATEGORIES.pulsa;
            return `<li class="x-row"><span class="x-ic" style="--c:${c.color}"><i class="fa-solid ${c.icon}" aria-hidden="true"></i></span>
              <div class="min-w-0 flex-1"><p class="font-semibold truncate">${this.esc(f.label)}</p>
                <p class="text-xs text-slate-500 font-mono">${this.catLabel(f.cat)} · ${this.esc(f.num)}${b ? ` · ${this.esc(b.name)}` : ''}</p>
                ${b && !b.paid && b.dueDate ? `<p class="text-xs mt-0.5 ${Utils.daysUntil(b.dueDate) < 0 ? 'text-red-600' : 'text-slate-500'}">Jatuh tempo ${Utils.date(b.dueDate)} · ${Utils.rupiah(b.amount)}</p>` : b?.paid ? '<p class="text-xs mt-0.5 text-emerald-600">Sudah lunas</p>' : ''}</div>
              <button type="button" class="btn btn-primary" data-act="fpay" data-cat="${f.cat}" data-num="${this.esc(f.num)}">Bayar</button>
              <button type="button" class="btn-icon" data-act="fdel" data-id="${f.id}" aria-label="Hapus favorit ${this.esc(f.label)}"><i class="fa-regular fa-trash-can" aria-hidden="true"></i></button></li>`;
          }).join('')}</ul>` : this.empty('fa-star', 'Belum ada favorit', 'Tambahkan nomor langganan lewat formulir di samping.')}
          ${sug.length ? `<h4 class="font-semibold mt-6 mb-2 text-sm">Disarankan dari riwayat kamu</h4><div class="flex flex-wrap gap-2">${sug.slice(0, 6).map((s) => `<button type="button" class="x-chip" data-act="fsug" data-cat="${s.cat}" data-num="${this.esc(s.num)}" data-name="${this.esc(s.name)}"><i class="fa-solid fa-plus" aria-hidden="true"></i> ${CATEGORIES[s.cat].short} ${this.esc(s.num)}</button>`).join('')}</div>` : ''}
        </div>
        <form class="card" id="x-fav-form" novalidate><h3 class="section-title mb-4">Tambah Favorit</h3>
          <label class="field-label" for="x-fav-cat">Layanan</label>
          <select id="x-fav-cat" class="field">${['pln', 'pdam', 'internet', 'seminar', 'spp', 'pulsa'].map((c) => `<option value="${c}">${CATEGORIES[c].label}</option>`).join('')}</select>
          <label class="field-label mt-3" for="x-fav-label">Nama panggilan</label>
          <input id="x-fav-label" class="field" maxlength="30" placeholder="Contoh: Rumah, Kos, Kantor">
          <label class="field-label mt-3" for="x-fav-num">Nomor pelanggan / NIM / HP</label>
          <input id="x-fav-num" class="field font-mono" placeholder="Nomor">
          <p class="field-hint" id="x-fav-msg" data-hint=""></p>
          <button class="btn btn-primary w-full mt-4" type="submit"><i class="fa-solid fa-star" aria-hidden="true"></i> Simpan Favorit</button></form>
      </div>`;
  },

  addFavorite(cat, num, label) {
    const v = cat === 'spp' ? Validators.nim(num) : cat === 'pulsa' ? Validators.phone(num) : Validators.customerId(num, { alnum: cat === 'seminar' });
    if (!v.valid) return v.message;
    if (!label.trim()) return 'Nama panggilan tidak boleh kosong.';
    if (Store.state.favorites.some((f) => f.cat === cat && f.num === num.trim())) return 'Nomor ini sudah ada di favorit.';
    Store.update((s) => { s.favorites.unshift({ id: this.uid('F'), cat, num: num.trim(), label: label.trim() }); });
    Toast.show('success', 'Favorit disimpan', label.trim());
    return null;
  },

  /* ======================================================================== */
  /*  Kalender                                                                 */
  /* ======================================================================== */

  renderKalender() {
    const now = new Date();
    this.cal = this.cal || { y: now.getFullYear(), m: now.getMonth(), sel: this.iso(now), sample: true };
    const { y, m, sel, sample } = this.cal;
    const ev = this.calendarEvents(y, m, sample), byDay = {};
    ev.forEach((e) => { (byDay[e.date] = byDay[e.date] || []).push(e); });
    const first = new Date(y, m, 1), pad = (first.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
    const todayIso = this.iso(now);
    const cells = [];
    for (let i = 0; i < pad; i++) cells.push('<span class="x-day is-blank" aria-hidden="true"></span>');
    for (let d = 1; d <= days; d++) {
      const iso = this.iso(new Date(y, m, d)), list = byDay[iso] || [];
      cells.push(`<button type="button" class="x-day ${iso === sel ? 'is-sel' : ''} ${iso === todayIso ? 'is-today' : ''}" data-act="cday" data-d="${iso}" aria-label="${d} ${this.monthName(y, m)}${list.length ? `, ${list.length} jatuh tempo` : ''}" aria-pressed="${iso === sel}">
        <span>${d}</span><span class="x-dots">${list.slice(0, 3).map((e) => `<i style="background:${e.cat ? CATEGORIES[e.cat].color : '#f0a35a'}"></i>`).join('')}</span></button>`);
    }
    const selEv = byDay[sel] || [];
    const upcoming = this.calendarEvents(now.getFullYear(), now.getMonth(), sample).concat(this.calendarEvents(now.getFullYear(), now.getMonth() + 1, sample))
      .filter((e) => e.date >= todayIso).slice(0, 6);
    const evRow = (e) => `<li class="x-row"><span class="x-ic" style="--c:${e.cat ? CATEGORIES[e.cat].color : '#f0a35a'}"><i class="fa-solid ${e.cat ? CATEGORIES[e.cat].icon : 'fa-bell'}" aria-hidden="true"></i></span>
      <div class="min-w-0 flex-1"><p class="font-semibold truncate">${this.esc(e.title)}</p><p class="text-xs text-slate-500">${Utils.date(e.date)}${e.amount ? ` · ${Utils.rupiah(e.amount)}` : ''}</p></div>
      ${e.kind === 'bill' ? `<button type="button" class="btn btn-ghost" data-act="fpay" data-cat="${e.cat}" data-num="${e.num}">Bayar</button>` : `<button type="button" class="btn-icon" data-act="rdel" data-id="${e.id}" aria-label="Hapus pengingat"><i class="fa-regular fa-trash-can" aria-hidden="true"></i></button>`}</li>`;
    this.$('#x-kalender').innerHTML = `
      ${this.head('fa-calendar-days', 'Kalender Tagihan', 'Jatuh tempo dan pengingat dalam satu tampilan.')}
      <div class="grid xl:grid-cols-3 gap-5">
        <div class="xl:col-span-2 card">
          <div class="flex items-center justify-between mb-4">
            <button type="button" class="btn-icon" data-act="cprev" aria-label="Bulan sebelumnya"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
            <h3 class="section-title capitalize">${this.monthName(y, m)}</h3>
            <button type="button" class="btn-icon" data-act="cnext" aria-label="Bulan berikutnya"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
          </div>
          <div class="x-cal" role="group" aria-label="Kalender ${this.monthName(y, m)}">
            ${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => `<span class="x-dow">${d}</span>`).join('')}${cells.join('')}
          </div>
          <label class="x-check mt-4"><input type="checkbox" id="x-cal-sample" ${sample ? 'checked' : ''}> Tampilkan tagihan data contoh</label>
        </div>
        <div class="space-y-5">
          <div class="card"><h3 class="section-title mb-3">${Utils.date(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
            ${selEv.length ? `<ul class="x-list">${selEv.map(evRow).join('')}</ul>` : '<p class="text-sm text-slate-500">Tidak ada jatuh tempo di tanggal ini.</p>'}</div>
          <form class="card" id="x-rem-form" novalidate><h3 class="section-title mb-3">Pengingat Baru</h3>
            <label class="field-label" for="x-rem-title">Judul</label><input id="x-rem-title" class="field" maxlength="40" placeholder="Contoh: Cicilan motor">
            <label class="field-label mt-3" for="x-rem-date">Tanggal</label><input id="x-rem-date" type="date" class="field" value="${sel}">
            <label class="field-label mt-3" for="x-rem-amt">Nominal (opsional)</label><input id="x-rem-amt" class="field font-mono" inputmode="numeric" placeholder="Rp">
            <label class="x-check mt-3"><input type="checkbox" id="x-rem-rep"> Ulangi tiap bulan</label>
            <p class="field-hint" id="x-rem-msg" data-hint=""></p>
            <button class="btn btn-primary w-full mt-3" type="submit"><i class="fa-solid fa-bell" aria-hidden="true"></i> Simpan Pengingat</button></form>
          <div class="card"><h3 class="section-title mb-3">Akan Datang</h3>${upcoming.length ? `<ul class="x-list">${upcoming.map(evRow).join('')}</ul>` : '<p class="text-sm text-slate-500">Tidak ada jatuh tempo dalam waktu dekat.</p>'}</div>
        </div>
      </div>`;
  },

  /* ======================================================================== */
  /*  Anggaran                                                                 */
  /* ======================================================================== */

  renderAnggaran() {
    const b = Store.state.budget, ym = this.ym(), now = new Date();
    const spent = this.monthSpend(ym), pct = b.monthly ? Math.min(100, Math.round((spent / b.monthly) * 100)) : 0;
    const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), day = now.getDate();
    const left = Math.max(0, b.monthly - spent), dailyLeft = Math.floor(left / Math.max(1, dim - day + 1));
    const proj = Math.round((spent / Math.max(1, day)) * dim);
    const byCat = {};
    this.successTx().filter((t) => this.ym(t.createdAt) === ym).forEach((t) => { const c = t.category === 'paket' ? 'pulsa' : t.category; byCat[c] = (byCat[c] || 0) + t.total; });
    const tone = pct >= 100 ? 'is-over' : pct >= 80 ? 'is-warn' : '';
    this.$('#x-anggaran').innerHTML = `
      ${this.head('fa-chart-pie', 'Anggaran', `Pengeluaran ${this.monthName(now.getFullYear(), now.getMonth())} dibanding batas yang kamu tetapkan.`, '<button type="button" class="btn btn-ghost" data-act="budpdf"><i class="fa-solid fa-file-pdf" aria-hidden="true"></i> Laporan PDF</button>')}
      <div class="grid lg:grid-cols-3 gap-5">
        <div class="card lg:col-span-2">
          <div class="flex flex-wrap items-end justify-between gap-3"><div><p class="text-sm text-slate-500">Terpakai</p><p class="text-3xl font-extrabold">${Utils.rupiah(spent)}</p></div>
            <p class="text-sm text-slate-500">dari <strong class="text-slate-800 dark:text-slate-100">${Utils.rupiah(b.monthly)}</strong></p></div>
          <div class="x-bar x-bar-lg ${tone} mt-4" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Pemakaian anggaran"><span style="width:${pct}%"></span></div>
          <p class="text-sm mt-2 ${tone ? 'font-semibold' : 'text-slate-500'}">${pct >= 100 ? 'Anggaran terlampaui.' : pct >= 80 ? 'Hampir habis, hati-hati.' : `${pct}% terpakai, aman.`}</p>
          <div class="grid sm:grid-cols-3 gap-4 mt-6">
            <div><p class="text-xs text-slate-500">Sisa anggaran</p><p class="font-bold">${Utils.rupiah(left)}</p></div>
            <div><p class="text-xs text-slate-500">Jatah per hari tersisa</p><p class="font-bold">${Utils.rupiah(dailyLeft)}</p></div>
            <div><p class="text-xs text-slate-500">Proyeksi akhir bulan</p><p class="font-bold ${proj > b.monthly ? 'text-red-600' : ''}">${Utils.rupiah(proj)}</p></div>
          </div>
        </div>
        <form class="card" id="x-bud-form" novalidate><h3 class="section-title mb-3">Atur Anggaran Bulanan</h3>
          <label class="field-label" for="x-bud-amt">Batas per bulan</label>
          <input id="x-bud-amt" class="field font-mono" inputmode="numeric" value="${b.monthly}" placeholder="Rp">
          <p class="field-hint" id="x-bud-msg" data-hint=""></p>
          <button class="btn btn-primary w-full mt-3" type="submit">Simpan</button>
          <p class="text-xs text-slate-500 mt-3">Notifikasi muncul saat pemakaian mencapai 80% dan 100%.</p></form>
      </div>
      <div class="card mt-5"><h3 class="section-title mb-4">Per Kategori</h3>
        ${Object.keys(byCat).length ? `<ul class="space-y-4">${Object.entries(byCat).sort((a, c) => c[1] - a[1]).map(([c, v]) => {
          const share = spent ? Math.round((v / spent) * 100) : 0; const cc = CATEGORIES[c] || CATEGORIES.pulsa;
          return `<li><div class="flex justify-between text-sm mb-1.5"><span class="font-semibold"><i class="fa-solid ${cc.icon} mr-2" style="color:${cc.color}" aria-hidden="true"></i>${cc.label}</span><span class="font-mono">${Utils.rupiah(v)} · ${share}%</span></div><div class="x-bar"><span style="width:${share}%;background:${cc.color}"></span></div></li>`;
        }).join('')}</ul>` : this.empty('fa-chart-pie', 'Belum ada pengeluaran bulan ini', 'Pembayaran yang berhasil akan dihitung di sini.')}
      </div>`;
  },

  budgetPdf() {
    if (!window.jspdf) { Toast.show('error', 'PDF belum siap', 'Pustaka jsPDF belum termuat. Periksa koneksi internet.'); return; }
    const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const now = new Date(), ym = this.ym(), rows = this.successTx().filter((t) => this.ym(t.createdAt) === ym).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    const spent = this.monthSpend(ym), M = 16; let y = 0;
    doc.setFillColor(29, 79, 136); doc.rect(0, 0, 210, 28, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text('Lunasin — Laporan Pengeluaran', M, 13);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text(this.monthName(now.getFullYear(), now.getMonth()), M, 21);
    doc.setTextColor(28, 25, 23); y = 40;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text(`Total pengeluaran: ${Utils.rupiah(spent)}`, M, y); y += 7;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    doc.text(`Anggaran bulanan: ${Utils.rupiah(Store.state.budget.monthly)}  ·  Sisa: ${Utils.rupiah(Math.max(0, Store.state.budget.monthly - spent))}`, M, y); y += 10;
    doc.setFont('helvetica', 'bold'); doc.text('Tanggal', M, y); doc.text('Keterangan', M + 34, y); doc.text('Total', 194, y, { align: 'right' }); y += 2; doc.line(M, y, 194, y); y += 6;
    doc.setFont('helvetica', 'normal');
    rows.forEach((t) => {
      if (y > 275) { doc.addPage(); y = 20; }
      doc.text(Utils.date(t.createdAt), M, y); doc.text(doc.splitTextToSize(t.title, 110)[0], M + 34, y); doc.text(Utils.rupiah(t.total), 194, y, { align: 'right' }); y += 6.5;
    });
    if (!rows.length) doc.text('Belum ada transaksi berhasil bulan ini.', M, y);
    doc.setFontSize(8); doc.setTextColor(120, 113, 108); doc.text(`Dicetak ${Utils.dateTime(new Date())} · Dokumen simulasi Lunasin`, M, 290);
    doc.save(`laporan-lunasin-${ym}.pdf`);
  },

  /* ======================================================================== */
  /*  Lacak transaksi                                                          */
  /* ======================================================================== */

  renderLacak() {
    const recent = Store.state.transactions.slice(0, 5);
    this.$('#x-lacak').innerHTML = `
      ${this.head('fa-location-crosshairs', 'Lacak Transaksi', 'Masukkan nomor transaksi untuk melihat tahapannya.')}
      <div class="grid lg:grid-cols-3 gap-5">
        <div class="card"><form id="x-track-form" novalidate>
          <label class="field-label" for="x-track-id">Nomor transaksi</label>
          <input id="x-track-id" class="field font-mono" placeholder="Contoh: BK2612..." autocomplete="off">
          <p class="field-hint" id="x-track-msg" data-hint=""></p>
          <button class="btn btn-primary w-full mt-3" type="submit"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i> Lacak</button></form>
          ${recent.length ? `<p class="text-xs text-slate-500 mt-5 mb-2">Transaksi terakhir</p><div class="flex flex-wrap gap-2">${recent.map((t) => `<button type="button" class="x-chip font-mono" data-act="tpick" data-id="${t.id}">${t.id}</button>`).join('')}</div>` : ''}</div>
        <div class="lg:col-span-2" id="x-track-out"><div class="card">${this.empty('fa-route', 'Belum ada yang dilacak', 'Pilih salah satu transaksi atau ketik nomornya.')}</div></div>
      </div>`;
  },

  track(q) {
    const out = this.$('#x-track-out'), msg = this.$('#x-track-msg');
    const id = q.trim().toUpperCase();
    if (id.length < 4) { msg.textContent = 'Masukkan minimal 4 karakter nomor transaksi.'; msg.dataset.hint = 'error'; return; }
    const tx = Store.state.transactions.find((t) => t.id.toUpperCase() === id) || Store.state.transactions.find((t) => t.id.toUpperCase().includes(id));
    if (!tx) { msg.textContent = 'Transaksi tidak ditemukan.'; msg.dataset.hint = 'error'; out.innerHTML = `<div class="card">${this.empty('fa-circle-question', 'Tidak ditemukan', 'Periksa lagi nomor transaksi pada struk.')}</div>`; return; }
    msg.textContent = ''; msg.dataset.hint = '';
    const t0 = new Date(tx.createdAt).getTime(), t1 = new Date(tx.updatedAt || tx.createdAt).getTime();
    const at = (ms) => Utils.dateTime(new Date(ms));
    const ok = tx.status === 'success', st = STATUS_META[tx.status] || STATUS_META.success;
    const steps = [
      { l: 'Pesanan dibuat', t: at(t0), s: 'done' },
      { l: 'Menunggu pembayaran', t: at(t0 + 8000), s: 'done' },
      ok ? { l: 'Pembayaran diterima', t: at(t1), s: 'done' } : { l: st.label, t: at(t1), s: tx.status === 'success' ? 'done' : 'bad' },
      { l: 'Diproses penyedia layanan', t: ok ? at(t1 + 20000) : 'Tidak dilanjutkan', s: ok ? 'done' : 'off' },
      { l: 'Selesai', t: ok ? at(t1 + 45000) : '—', s: ok ? 'done' : 'off' },
    ];
    out.innerHTML = `<div class="card">
      <div class="flex flex-wrap items-start justify-between gap-3 mb-5"><div><p class="font-mono font-bold">${tx.id}</p><p class="text-sm text-slate-500">${this.esc(tx.title)} · ${Utils.rupiah(tx.total)}</p></div>
        <span class="badge ${st.cls}"><i class="fa-solid ${st.icon}" aria-hidden="true"></i>${st.label}</span></div>
      <ol class="x-steps">${steps.map((s) => `<li class="is-${s.s}"><span class="x-dot"></span><div><p class="font-semibold">${s.l}</p><p class="text-xs text-slate-500">${s.t}</p></div></li>`).join('')}</ol>
      <p class="text-xs text-slate-500 mt-4">Tahapan bersifat simulasi dan dihitung dari waktu transaksi.</p>
      <button type="button" class="btn btn-ghost mt-4" data-act="receipt" data-id="${tx.id}"><i class="fa-solid fa-receipt" aria-hidden="true"></i> Lihat struk</button></div>`;
  },

  /* ======================================================================== */
  /*  Asisten                                                                  */
  /* ======================================================================== */

  quickReplies: ['Berapa saldo saya?', 'Tagihan apa yang jatuh tempo?', 'Pengeluaran bulan ini', 'Poin dan voucher saya', 'Transaksi terakhir', 'Cara bayar pakai QRIS'],

  renderAsisten() {
    if (!this.chat.length) this.chat.push({ me: false, html: 'Halo! Aku asisten Lunasin. Tanyakan saldo, tagihan, pengeluaran, poin, atau cara bayar. Aku juga bisa membuka halaman, misalnya <em>"buka kalender"</em>.' });
    this.$('#x-asisten').innerHTML = `
      ${this.head('fa-robot', 'Asisten Lunasin', 'Jawaban dihitung dari data di perangkat ini, tanpa server.')}
      <div class="card x-chat-card">
        <div id="x-chat" class="x-chat" role="log" aria-live="polite" aria-label="Percakapan">${this.chat.map((m) => `<div class="x-msg ${m.me ? 'is-me' : ''}">${m.html}</div>`).join('')}</div>
        <div class="flex flex-wrap gap-2 mt-4">${this.quickReplies.map((q) => `<button type="button" class="x-chip" data-act="chat" data-q="${q}">${q}</button>`).join('')}</div>
        <form id="x-chat-form" class="flex gap-2 mt-4" novalidate><label class="sr-only" for="x-chat-in">Pesan</label>
          <input id="x-chat-in" class="field flex-1" placeholder="Tulis pertanyaan..." autocomplete="off" maxlength="120">
          <button class="btn btn-primary" type="submit"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i><span class="sr-only">Kirim</span></button></form>
      </div>`;
    const box = this.$('#x-chat'); box.scrollTop = box.scrollHeight;
  },

  ask(text) {
    const q = text.trim(); if (!q) return;
    this.chat.push({ me: true, html: this.esc(q) });
    this.chat.push({ me: false, html: this.answer(q.toLowerCase()) });
    this.chat = this.chat.slice(-30);
    this.renderAsisten();
    this.$('#x-chat-in')?.focus();
  },

  answer(q) {
    const s = Store.state, link = (h, t) => `<a href="#/${h}" class="underline font-semibold">${t}</a>`;
    const go = { dompet: 'dompet', voucher: 'voucher', poin: 'voucher', favorit: 'favorit', kalender: 'kalender', pengingat: 'kalender', anggaran: 'anggaran', lacak: 'lacak', pulsa: 'pulsa', paket: 'pulsa', riwayat: 'riwayat', kuliah: 'spp', spp: 'spp', tagihan: 'tagihan', profil: 'profil', bantuan: 'bantuan', beranda: 'dashboard', dashboard: 'dashboard' };
    const nav = q.match(/\b(buka|ke|menu|lihat halaman|pergi)\s+(?:halaman\s+)?([a-z]+)/);
    if (nav && go[nav[2]]) { location.hash = '#/' + go[nav[2]]; return `Membuka halaman ${link(go[nav[2]], nav[2])}.`; }
    if (/\b(halo|hai|hi|selamat)\b/.test(q)) return `Halo ${this.esc((s.user?.name || '').split(' ')[0] || 'kamu')}! Ada yang bisa dibantu?`;
    if (/terima kasih|makasih|thanks/.test(q)) return 'Sama-sama! 😊';
    if (/saldo/.test(q)) return `Saldo Lunasin kamu <strong>${Utils.rupiah(s.balance)}</strong>. ${link('dompet', 'Buka dompet')} untuk isi atau tarik saldo.`;
    if (/jatuh tempo|tunggak|belum (dibayar|lunas)|tagihan apa/.test(q)) {
      const today = this.iso(new Date()), found = [];
      s.favorites.forEach((f) => { const b = this.lookupBill(f.cat, f.num); if (b && !b.paid) found.push(`${this.esc(f.label)}: ${Utils.rupiah(b.amount)} (jatuh tempo ${Utils.date(b.dueDate)})`); });
      s.reminders.forEach((r) => { const d = this.nextOccurrence(r, new Date()); if (d >= today) found.push(`${this.esc(r.title)}: ${Utils.date(d)}`); });
      return found.length ? `Yang perlu diperhatikan:<ul class="list-disc pl-5 mt-1">${found.slice(0, 5).map((f) => `<li>${f}</li>`).join('')}</ul>${link('kalender', 'Lihat kalender')}` : `Tidak ada tagihan favorit atau pengingat yang menunggu. Tambahkan di ${link('favorit', 'Favorit')} atau ${link('kalender', 'Kalender')}.`;
    }
    if (/pengeluaran|belanja|habis|anggaran|budget/.test(q)) {
      const sp = this.monthSpend(), b = s.budget.monthly;
      return `Pengeluaran bulan ini <strong>${Utils.rupiah(sp)}</strong> dari anggaran ${Utils.rupiah(b)} (${b ? Math.round((sp / b) * 100) : 0}%). ${link('anggaran', 'Lihat detail')}`;
    }
    if (/poin|voucher|promo|diskon/.test(q)) {
      const act = VOUCHERS.find((v) => v.id === s.vouchers.active);
      return `Kamu punya <strong>${this.points()} poin</strong> (tier ${this.tier().name}). ${act ? `Voucher terpasang: <strong>${act.code}</strong>.` : 'Belum ada voucher terpasang.'} ${link('voucher', 'Kelola voucher')}`;
    }
    if (/transaksi terakhir|riwayat|terakhir/.test(q)) {
      const l = s.transactions.slice(0, 3);
      return l.length ? `<ul class="list-disc pl-5">${l.map((t) => `<li>${this.esc(t.title)} · ${Utils.rupiah(t.total)} (${(STATUS_META[t.status] || {}).label})</li>`).join('')}</ul>${link('riwayat', 'Semua riwayat')}` : 'Belum ada transaksi.';
    }
    if (/qris/.test(q)) return 'Pilih <strong>QRIS</strong> saat membayar, lalu pindai kode QR dari aplikasi e-wallet atau m-banking. Kode berlaku <strong>5 menit</strong>; setelah itu kedaluwarsa dan bisa dibuat ulang.';
    if (/\bva\b|virtual account/.test(q)) return 'Pilih <strong>Virtual Account</strong> dan bank, lalu transfer ke nomor VA 16 digit lewat ATM, m-banking, atau internet banking. Instruksi lengkap muncul setelah kamu mengonfirmasi.';
    if (/teller|kasir|loket/.test(q)) return 'Pilih <strong>Teller</strong>, tunjukkan kode bayar <span class="font-mono">LN-xxxx-xxxx-xxxx</span> ke kasir di lokasi terdekat, lalu tekan "Saya sudah bayar".';
    if (/lacak|status/.test(q)) return `Gunakan ${link('lacak', 'Lacak Transaksi')} dengan nomor dari struk.`;
    const hit = faqs.find((f) => q.split(/\s+/).filter((w) => w.length > 3).some((w) => f.q.toLowerCase().includes(w)));
    if (hit) return `<strong>${this.esc(hit.q)}</strong><br>${this.esc(hit.a)}`;
    return 'Maaf, aku belum paham. Coba tanya soal <em>saldo, tagihan, pengeluaran, poin, transaksi terakhir</em>, atau <em>cara bayar</em>.';
  },

  /* ======================================================================== */
  /*  Semua fitur + cadangan data                                              */
  /* ======================================================================== */

  renderLainnya() {
    const core = [
      ['dashboard', 'Beranda', 'fa-house', 'Ringkasan saldo & statistik'], ['tagihan', 'Bayar Tagihan', 'fa-file-invoice-dollar', 'PLN, PDAM, internet, seminar'],
      ['spp', 'Biaya Kuliah', 'fa-graduation-cap', 'Cicilan SPP per NIM'], ['pulsa', 'Pulsa & Paket', 'fa-mobile-screen', '6 operator'],
      ['riwayat', 'Riwayat', 'fa-clock-rotate-left', 'Semua transaksi & grafik'],
    ];
    const extra = Object.entries(this.pages).filter(([k]) => k !== 'lainnya').map(([k, p]) => [k, p.nav, p.icon, p.desc]);
    const tile = ([k, t, i, d]) => `<a class="x-tile" href="#/${k}"><span class="x-tile-ic"><i class="fa-solid ${i}" aria-hidden="true"></i></span><span class="font-bold">${t}</span><span class="text-sm text-slate-500">${d}</span></a>`;
    this.$('#x-lainnya').innerHTML = `
      ${this.head('fa-table-cells-large', 'Semua Fitur', 'Semua menu Lunasin di satu tempat.')}
      <h3 class="section-title mb-3">Layanan Utama</h3><div class="x-tiles">${core.map(tile).join('')}</div>
      <h3 class="section-title mt-8 mb-3">Fitur Tambahan</h3><div class="x-tiles">${extra.map(tile).join('')}</div>
      <div class="grid lg:grid-cols-2 gap-5 mt-8">
        <div class="card"><h3 class="section-title mb-1">Cadangan Data</h3><p class="text-sm text-slate-500 mb-4">Simpan seluruh data Lunasin (saldo, riwayat, favorit, voucher) ke file JSON, atau pulihkan dari cadangan.</p>
          <div class="flex flex-wrap gap-2"><button type="button" class="btn btn-primary" data-act="backup"><i class="fa-solid fa-download" aria-hidden="true"></i> Unduh Cadangan</button>
            <label class="btn btn-ghost cursor-pointer"><i class="fa-solid fa-upload" aria-hidden="true"></i> Pulihkan<input type="file" id="x-restore" accept="application/json,.json" class="sr-only"></label></div></div>
        <div class="card"><h3 class="section-title mb-3">Pintasan Keyboard</h3>
          <dl class="x-keys"><div><dt><kbd>Ctrl</kbd> <kbd>K</kbd></dt><dd>Cari menu & transaksi</dd></div><div><dt><kbd>Alt</kbd> <kbd>1</kbd>–<kbd>7</kbd></dt><dd>Pindah halaman utama</dd></div><div><dt><kbd>Alt</kbd> <kbd>D</kbd></dt><dd>Mode gelap / terang</dd></div><div><dt><kbd>Esc</kbd></dt><dd>Tutup jendela</dd></div></dl></div>
      </div>`;
  },

  backup() {
    const stamp = this.iso(new Date()).replace(/-/g, '');
    this.download(`lunasin-backup-${stamp}.json`, JSON.stringify({ app: 'lunasin', version: 1, exportedAt: new Date().toISOString(), state: Store.state }, null, 2), 'application/json');
    Toast.show('success', 'Cadangan diunduh', 'Simpan file JSON-nya di tempat aman.');
  },

  async restore(file) {
    if (!file) return;
    let data;
    try { data = JSON.parse(await file.text()); } catch { Toast.show('error', 'File tidak valid', 'Bukan file JSON yang benar.'); return; }
    const st = data?.state || data;
    if (!st || typeof st.balance !== 'number' || !Array.isArray(st.transactions)) { Toast.show('error', 'Cadangan tidak dikenali', 'Pastikan file berasal dari menu Unduh Cadangan.'); return; }
    const ok = await Modal.confirm({ title: 'Pulihkan data?', icon: 'fa-upload', danger: true, confirmText: 'Pulihkan', message: `Data saat ini akan diganti dengan cadangan (${st.transactions.length} transaksi, saldo ${Utils.rupiah(st.balance)}).` });
    if (!ok) return;
    const user = Store.state.user;
    Store.state = { ...Store.defaults(), ...st, user: user || st.user };
    Store.save();
    Toast.show('success', 'Data dipulihkan', 'Cadangan berhasil dimuat.');
    App.route();
  },

  /* ======================================================================== */
  /*  Pencarian cepat (Ctrl+K)                                                 */
  /* ======================================================================== */

  commands() {
    const X = this;
    const nav = [['dashboard', 'Beranda', 'fa-house'], ['tagihan', 'Bayar Tagihan', 'fa-file-invoice-dollar'], ['spp', 'Biaya Kuliah / SPP', 'fa-graduation-cap'], ['pulsa', 'Isi Pulsa & Paket', 'fa-mobile-screen'], ['riwayat', 'Riwayat Transaksi', 'fa-clock-rotate-left'], ['profil', 'Profil Saya', 'fa-user'], ['bantuan', 'Bantuan & FAQ', 'fa-circle-question']]
      .concat(Object.entries(this.pages).map(([k, p]) => [k, p.title, p.icon]))
      .map(([k, t, i]) => ({ group: 'Halaman', title: t, icon: i, run: () => { location.hash = '#/' + k; } }));
    return [...nav,
      { group: 'Aksi', title: 'Isi saldo', icon: 'fa-plus', run: () => Dashboard.openTopUp() },
      { group: 'Aksi', title: 'Tarik saldo', icon: 'fa-arrow-up-right-from-square', run: () => X.openWithdraw() },
      { group: 'Aksi', title: 'Ganti tema gelap / terang', icon: 'fa-circle-half-stroke', run: () => App.toggleTheme() },
      { group: 'Aksi', title: 'Unduh cadangan data', icon: 'fa-download', run: () => X.backup() },
      { group: 'Aksi', title: 'Buka notifikasi', icon: 'fa-bell', run: () => X.openNotifications() },
      { group: 'Aksi', title: 'Keluar', icon: 'fa-arrow-right-from-bracket', run: () => App.logout() }];
  },

  openPalette() {
    if (!Store.state.user || this.palette.open) return;
    const wrap = document.createElement('div');
    wrap.className = 'x-pal-backdrop'; wrap.id = 'x-pal';
    wrap.innerHTML = `<div class="x-pal" role="dialog" aria-modal="true" aria-label="Pencarian cepat">
      <div class="x-pal-in"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input id="x-pal-q" placeholder="Cari halaman, aksi, atau nomor transaksi..." autocomplete="off" role="combobox" aria-expanded="true" aria-controls="x-pal-list"><kbd>Esc</kbd></div>
      <ul id="x-pal-list" class="x-pal-list" role="listbox"></ul></div>`;
    document.body.appendChild(wrap);
    this.palette = { open: true, items: [], idx: 0, all: this.commands() };
    const input = wrap.querySelector('#x-pal-q');
    const draw = () => {
      const q = input.value.trim().toLowerCase();
      let items = this.palette.all.filter((c) => !q || c.title.toLowerCase().includes(q));
      if (q.length >= 3) {
        const tx = Store.state.transactions.filter((t) => `${t.id} ${t.title} ${t.customerName}`.toLowerCase().includes(q)).slice(0, 5)
          .map((t) => ({ group: 'Transaksi', title: `${t.title} · ${Utils.rupiah(t.total)}`, sub: t.id, icon: 'fa-receipt', run: () => Receipt.open(t) }));
        items = items.concat(tx);
      }
      this.palette.items = items.slice(0, 9); this.palette.idx = 0;
      wrap.querySelector('#x-pal-list').innerHTML = this.palette.items.length
        ? this.palette.items.map((c, i) => `<li role="option" id="x-pal-${i}" class="${i === 0 ? 'is-on' : ''}" data-i="${i}" aria-selected="${i === 0}"><i class="fa-solid ${c.icon}" aria-hidden="true"></i><span class="flex-1 truncate">${this.esc(c.title)}${c.sub ? ` <span class="font-mono text-xs text-slate-500">${c.sub}</span>` : ''}</span><span class="text-xs text-slate-500">${c.group}</span></li>`).join('')
        : '<li class="x-pal-none">Tidak ada hasil.</li>';
    };
    const mark = () => { wrap.querySelectorAll('li[data-i]').forEach((li) => { const on = Number(li.dataset.i) === this.palette.idx; li.classList.toggle('is-on', on); li.setAttribute('aria-selected', String(on)); if (on) { li.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', li.id); } }); };
    const run = (i) => { const it = this.palette.items[i]; this.closePalette(); if (it) setTimeout(it.run, 30); };
    input.addEventListener('input', draw);
    input.addEventListener('keydown', (e) => {
      const n = this.palette.items.length;
      if (e.key === 'ArrowDown') { e.preventDefault(); this.palette.idx = (this.palette.idx + 1) % Math.max(1, n); mark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); this.palette.idx = (this.palette.idx - 1 + n) % Math.max(1, n); mark(); }
      else if (e.key === 'Enter') { e.preventDefault(); run(this.palette.idx); }
      else if (e.key === 'Escape') { e.preventDefault(); this.closePalette(); }
    });
    wrap.addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) run(Number(li.dataset.i)); else if (e.target === wrap) this.closePalette(); });
    this.palette.prevFocus = document.activeElement;
    draw(); input.focus();
  },

  closePalette() {
    document.getElementById('x-pal')?.remove();
    this.palette.open = false;
    this.palette.prevFocus?.focus?.();
  },

  /* ======================================================================== */
  /*  Event delegasi                                                           */
  /* ======================================================================== */

  onClick(e) {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const d = el.dataset, S = Store.state;
    switch (d.act) {
      case 'topup': Dashboard.openTopUp(); break;
      case 'withdraw': this.openWithdraw(); break;
      case 'csv': this.exportLedgerCsv(); break;
      case 'dfilter': this.dompetFilter = d.v; this.renderDompet(); break;
      case 'receipt': { const tx = S.transactions.find((t) => t.id === d.id); if (tx) Receipt.open(tx); break; }
      case 'vclaim': {
        const v = VOUCHERS.find((x) => x.id === d.id); if (!v) break;
        if (this.points() < v.cost) { Toast.show('error', 'Poin belum cukup', `Butuh ${v.cost} poin.`); break; }
        Store.update((s) => { s.pointsSpent += v.cost; if (!s.vouchers.claimed.includes(v.id)) s.vouchers.claimed.push(v.id); });
        Toast.show('success', 'Voucher diklaim', `${v.title} siap dipasang.`); break;
      }
      case 'vuse': Store.update((s) => { s.vouchers.active = s.vouchers.active === d.id ? null : d.id; });
        Toast.show('info', Store.state.vouchers.active ? 'Voucher terpasang' : 'Voucher dilepas', Store.state.vouchers.active ? 'Diskon otomatis diterapkan saat konfirmasi bayar.' : '', 2500); break;
      case 'fpay': this.quickPay(d.cat, d.num); break;
      case 'fdel': Store.update((s) => { s.favorites = s.favorites.filter((f) => f.id !== d.id); }); Toast.show('info', 'Favorit dihapus', '', 2000); break;
      case 'fsug': { const label = d.name?.split(' ')[0] || CATEGORIES[d.cat].short; const err = this.addFavorite(d.cat, d.num, label); if (err) Toast.show('error', 'Gagal menyimpan', err); break; }
      case 'cprev': { const c = this.cal; c.m--; if (c.m < 0) { c.m = 11; c.y--; } this.renderKalender(); break; }
      case 'cnext': { const c = this.cal; c.m++; if (c.m > 11) { c.m = 0; c.y++; } this.renderKalender(); break; }
      case 'cday': this.cal.sel = d.d; this.renderKalender(); break;
      case 'rdel': Store.update((s) => { s.reminders = s.reminders.filter((r) => r.id !== d.id); }); Toast.show('info', 'Pengingat dihapus', '', 2000); break;
      case 'budpdf': this.budgetPdf(); break;
      case 'tpick': this.$('#x-track-id').value = d.id; this.track(d.id); break;
      case 'chat': this.ask(d.q); break;
      case 'backup': this.backup(); break;
      default: break;
    }
  },

  onSubmit(e) {
    const id = e.target.id; if (!id?.startsWith('x-')) return;
    e.preventDefault();
    const val = (s) => this.$(s)?.value ?? '';
    const msg = (s, t) => { const m = this.$(s); if (m) { m.textContent = t; m.dataset.hint = t ? 'error' : ''; } };
    if (id === 'x-fav-form') {
      const err = this.addFavorite(val('#x-fav-cat'), val('#x-fav-num'), val('#x-fav-label'));
      msg('#x-fav-msg', err || '');
    } else if (id === 'x-rem-form') {
      const title = val('#x-rem-title').trim(), date = val('#x-rem-date'), amt = Number(val('#x-rem-amt').replace(/\D/g, '')) || 0;
      if (!title) return msg('#x-rem-msg', 'Judul pengingat tidak boleh kosong.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return msg('#x-rem-msg', 'Pilih tanggal yang valid.');
      Store.update((s) => { s.reminders.push({ id: this.uid('R'), title, date, amount: amt, repeat: this.$('#x-rem-rep').checked }); });
      this.checkReminders();
      Toast.show('success', 'Pengingat disimpan', title);
    } else if (id === 'x-bud-form') {
      const v = Number(val('#x-bud-amt').replace(/\D/g, ''));
      if (!(v >= 100000 && v <= 1e9)) return msg('#x-bud-msg', 'Isi anggaran antara Rp100.000 dan Rp1.000.000.000.');
      Store.update((s) => { s.budget.monthly = v; });
      this.checkBudgetAlert();
      Toast.show('success', 'Anggaran disimpan', Utils.rupiah(v));
    } else if (id === 'x-track-form') this.track(val('#x-track-id'));
    else if (id === 'x-chat-form') this.ask(val('#x-chat-in'));
  },

  onChange(e) {
    if (e.target.id === 'x-cal-sample') { this.cal.sample = e.target.checked; this.renderKalender(); }
    else if (e.target.id === 'x-restore') { this.restore(e.target.files[0]); e.target.value = ''; }
  },

  /* ======================================================================== */
  /*  Init                                                                     */
  /* ======================================================================== */

  /** Isi contoh sekali (mutasi, notifikasi, favorit, voucher) agar halaman tidak kosong. */
  seedOnce() {
    const s = Store.state; if (s.extrasSeeded) return;
    const day = (n) => new Date(Date.now() - n * 864e5).toISOString();
    s.walletLog = [
      { id: 'TP-S1', type: 'topup', amount: 1500000, label: 'Isi saldo', at: day(24) },
      { id: 'TP-S2', type: 'topup', amount: 500000, label: 'Isi saldo', at: day(9) },
      { id: 'WD-S1', type: 'withdraw', amount: 252500, label: 'Tarik ke BCA ••4821', at: day(4) },
    ];
    s.favorites = [
      { id: 'F-S1', cat: 'pln', num: '532101234567', label: 'Rumah' },
      { id: 'F-S2', cat: 'pdam', num: '1020304050', label: 'Kontrakan' },
      { id: 'F-S3', cat: 'spp', num: '241011700345', label: 'Kuliah Farhan' },
    ];
    s.vouchers = { claimed: ['LUNAS10'], used: [], active: 'LUNAS10' };
    s.notifications = [
      { id: 'N-S1', key: 'seed:welcome', type: 'info', title: 'Selamat datang di Lunasin', msg: 'Coba fitur baru: Dompet, Voucher & Poin, Kalender, Anggaran, dan Asisten.', at: day(0), read: false },
      { id: 'N-S2', key: 'seed:voucher', type: 'promo', title: 'Voucher LUNAS10 sudah terpasang', msg: 'Diskon 10% otomatis untuk pembayaran listrik, air, dan internet.', at: day(0), read: false },
    ];
    s.extrasSeeded = true;
    localStorage.setItem(Store.KEY, JSON.stringify(s));
  },

  init() {
    this.seedOnce();
    this.definePages();
    this.registerViews();
    this.$('#open-notif')?.addEventListener('click', () => this.openNotifications());
    this.$('#open-palette')?.addEventListener('click', () => this.openPalette());
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); this.palette.open ? this.closePalette() : this.openPalette(); }
    });
    this.checkReminders();
    this.renderBadge();
  },
};
