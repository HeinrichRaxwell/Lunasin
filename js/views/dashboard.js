/**
 * ============================================================================
 *  Lunasin — views/dashboard.js
 *  Halaman Beranda: kartu saldo, promo, akses cepat, grafik, pengingat
 *  tagihan, dan transaksi terakhir. Juga berisi helper statistik bersama.
 * ============================================================================
 */
'use strict';

/* -------------------------------------------------------------------------- */
/*  Stats: perhitungan statistik transaksi (dipakai Beranda & Riwayat)        */
/* -------------------------------------------------------------------------- */
const Stats = {
  /** Hanya transaksi berhasil. */
  success(list = Store.state.transactions) { return list.filter((t) => t.status === 'success'); },

  /** Jumlah total dari daftar transaksi. */
  sum(list) { return list.reduce((a, t) => a + (t.total || 0), 0); },

  /** Transaksi pada bulan berjalan. */
  thisMonth(list = Store.state.transactions) {
    const now = new Date();
    return list.filter((t) => { const d = new Date(t.createdAt); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); });
  },

  /** Ringkasan per bulan untuk N bulan terakhir: [{label, total, count}]. */
  monthly(n = 6, list = Store.state.transactions) {
    const now = new Date();
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const items = list.filter((t) => { const x = new Date(t.createdAt); return t.status === 'success' && x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear(); });
      out.push({ label: d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }), total: this.sum(items), count: items.length });
    }
    return out;
  },

  /** Total pengeluaran per kategori: { pln: 123000, ... }. */
  byCategory(list = Store.state.transactions) {
    return this.success(list).reduce((m, t) => { m[t.category] = (m[t.category] || 0) + t.total; return m; }, {});
  },
};

/** Warna teks/grid grafik sesuai tema aktif. */
function chartTheme() {
  const dark = document.documentElement.classList.contains('dark');
  return { text: dark ? '#94a3b8' : '#556070', grid: dark ? 'rgba(148,163,184,.12)' : 'rgba(148,163,184,.22)', surface: dark ? '#0f172a' : '#ffffff' };
}

/** HTML satu baris transaksi (dipakai di Beranda). */
function txItemHTML(tx) {
  const cat = CATEGORIES[tx.category] || { label: tx.category, icon: 'fa-receipt', color: '#556070' };
  const st = STATUS_META[tx.status] || STATUS_META.success;
  return `
    <li>
      <button type="button" class="w-full flex items-center gap-3 sm:gap-4 py-3.5 text-left rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 -mx-2" data-tx="${tx.id}" aria-label="Lihat struk ${Utils.escape(tx.title)}">
        <span class="qt-icon-sm" style="--c:${cat.color}"><i class="fa-solid ${cat.icon}" aria-hidden="true"></i></span>
        <span class="flex-1 min-w-0">
          <span class="block text-sm font-semibold truncate">${Utils.escape(tx.title)}</span>
          <span class="block text-xs text-slate-500 dark:text-slate-400 truncate">${Utils.dateTime(tx.createdAt)} · ${METHOD_LABELS[tx.method] || '-'}</span>
        </span>
        <span class="text-right shrink-0">
          <span class="block text-sm font-bold ${tx.status === 'success' ? '' : 'text-slate-400 line-through'}">-${Utils.rupiah(tx.total)}</span>
          <span class="badge ${st.cls} mt-1">${st.label}</span>
        </span>
      </button>
    </li>`;
}

/* -------------------------------------------------------------------------- */
/*  Dashboard view                                                            */
/* -------------------------------------------------------------------------- */
const Dashboard = {
  chart: null,
  promoIndex: 0,
  promoTimer: null,
  balanceHidden: false,

  init() {
    // Akses cepat
    const tiles = [
      { href: '#/tagihan/pln', cat: 'pln', label: 'Listrik' },
      { href: '#/tagihan/pdam', cat: 'pdam', label: 'PDAM' },
      { href: '#/tagihan/internet', cat: 'internet', label: 'Internet' },
      { href: '#/tagihan/seminar', cat: 'seminar', label: 'Seminar' },
      { href: '#/spp', cat: 'spp', label: 'Biaya Kuliah' },
      { href: '#/pulsa', cat: 'pulsa', label: 'Pulsa' },
      { href: '#/pulsa/paket', cat: 'paket', label: 'Paket Data' },
      { href: '#/riwayat', icon: 'fa-clock-rotate-left', color: '#556070', label: 'Riwayat' },
    ];
    document.getElementById('quick-access').innerHTML = tiles.map((t) => {
      const c = t.cat ? CATEGORIES[t.cat] : { icon: t.icon, color: t.color };
      const sub = ({ pln: 'Token & tagihan', pdam: 'Air bulanan', internet: 'WiFi & TV kabel', seminar: 'Tiket & event', spp: 'Cicilan per NIM', pulsa: 'Semua operator', paket: 'Kuota populer' })[t.cat] || 'Semua transaksi';
      return `<a href="${t.href}" class="quick-tile"><span class="qt-icon" style="--c:${c.color}"><i class="fa-solid ${c.icon}" aria-hidden="true"></i></span><span class="qt-text"><b>${t.label}</b><small>${sub}</small></span></a>`;
    }).join('');

    this.initPromo();

    document.getElementById('btn-topup').addEventListener('click', () => this.openTopUp());
    document.getElementById('toggle-balance').addEventListener('click', (e) => {
      this.balanceHidden = !this.balanceHidden;
      e.currentTarget.setAttribute('aria-pressed', String(this.balanceHidden));
      e.currentTarget.setAttribute('aria-label', this.balanceHidden ? 'Tampilkan saldo' : 'Sembunyikan saldo');
      e.currentTarget.innerHTML = `<i class="fa-regular ${this.balanceHidden ? 'fa-eye-slash' : 'fa-eye'}" aria-hidden="true"></i>`;
      App.renderBalance();
    });

    // Klik transaksi terakhir → buka struk
    document.getElementById('recent-list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tx]');
      if (!b) return;
      const tx = Store.state.transactions.find((t) => t.id === b.dataset.tx);
      if (tx) Receipt.open(tx);
    });

    // Tombol bayar di pengingat tagihan
    document.getElementById('reminder-list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-pay]');
      if (!b) return;
      const [cat, id] = b.dataset.pay.split(':');
      Bills.prefill(cat, id);
    });
  },

  render() {
    const s = Store.state;
    const h = new Date().getHours();
    const greet = h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
    document.getElementById('greeting').textContent = greet;
    const gi = document.getElementById('greeting-icon');
    if (gi) gi.className = `fa-solid ${h < 15 ? 'fa-sun' : h < 18 ? 'fa-cloud-sun' : 'fa-moon'}`;

    const month = Stats.thisMonth();
    document.getElementById('stat-month-spend').textContent = Utils.rupiah(Stats.sum(Stats.success(month)));
    document.getElementById('stat-month-count').textContent = String(month.length);
    const rate = s.transactions.length ? Math.round((Stats.success().length / s.transactions.length) * 100) : 0;
    document.getElementById('stat-success-rate').textContent = `${rate}%`;

    this.renderChart();
    this.renderReminders();

    const recent = s.transactions.slice(0, 5);
    document.getElementById('recent-list').innerHTML = recent.length
      ? recent.map(txItemHTML).join('')
      : `<li class="py-10 text-center text-sm text-slate-500"><i class="fa-solid fa-receipt text-3xl text-slate-300 dark:text-slate-700 mb-3 block" aria-hidden="true"></i>Belum ada transaksi. Yuk bayar tagihan pertamamu!</li>`;
  },

  /** Grafik batang pengeluaran 6 bulan (Chart.js). */
  renderChart() {
    const data = Stats.monthly(6);
    document.getElementById('stat-6m').textContent = Utils.rupiah(data.reduce((a, d) => a + d.total, 0));
    const canvas = document.getElementById('chart-dashboard');
    if (typeof Chart === 'undefined') { canvas.parentElement.innerHTML = '<p class="text-sm text-slate-500 text-center pt-24">Grafik tidak tersedia (Chart.js gagal dimuat).</p>'; return; }
    const th = chartTheme();
    if (this.chart) this.chart.destroy();
    const ctx = canvas.getContext('2d');
    this.chart = new Chart(ctx, {
      type: 'bar',
      data: { labels: data.map((d) => d.label), datasets: [{ label: 'Pengeluaran', data: data.map((d) => d.total), backgroundColor: '#3a7fc4', hoverBackgroundColor: '#1d4f88', borderRadius: 8, borderSkipped: false, maxBarThickness: 48 }] },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${Utils.rupiah(c.raw)} · ${data[c.dataIndex].count} transaksi` } } },
        scales: {
          x: { grid: { display: false }, ticks: { color: th.text, font: { family: 'Figtree', weight: 600 } } },
          y: { grid: { color: th.grid }, border: { display: false }, ticks: { color: th.text, callback: (v) => v >= 1e6 ? `${v / 1e6} jt` : v >= 1e3 ? `${v / 1e3} rb` : v } },
        },
      },
    });
  },

  /**
   * Pengingat: nomor pelanggan yang pernah dibayar (dari riwayat) dan
   * punya tagihan baru yang belum lunas di data simulasi.
   */
  renderReminders() {
    const seen = new Set();
    const items = [];
    Store.state.transactions.forEach((t) => {
      const key = `${t.category}:${t.customerId}`;
      if (seen.has(key) || !billData[t.category]) return;
      seen.add(key);
      const bill = billData[t.category][t.customerId];
      if (bill && bill.status === 'unpaid' && !Store.state.paidBills[key]) items.push({ cat: t.category, id: t.customerId, bill });
    });
    document.getElementById('reminder-count').textContent = `${items.length} tagihan`;
    const list = document.getElementById('reminder-list');
    if (!items.length) {
      list.innerHTML = `<li class="text-center py-8 text-sm text-slate-500"><i class="fa-solid fa-circle-check text-3xl text-brand-400 mb-3 block" aria-hidden="true"></i>Semua tagihan langganan Anda sudah lunas.</li>`;
      return;
    }
    list.innerHTML = items.map(({ cat, id, bill }) => {
      const c = CATEGORIES[cat];
      const days = Utils.daysUntil(bill.dueDate);
      const due = days < 0 ? `<span class="text-red-600 font-semibold">Terlambat ${-days} hari</span>` : days === 0 ? '<span class="text-amber-600 font-semibold">Jatuh tempo hari ini</span>' : `Jatuh tempo ${days} hari lagi`;
      return `
        <li class="flex items-center gap-3 rounded-2xl border border-slate-100 dark:border-slate-800 p-3">
          <span class="qt-icon-sm" style="--c:${c.color}"><i class="fa-solid ${c.icon}" aria-hidden="true"></i></span>
          <span class="flex-1 min-w-0">
            <span class="block text-sm font-semibold truncate">${c.short} · ${Utils.rupiah(bill.amount + bill.penalty + ADMIN_FEE[cat])}</span>
            <span class="block text-xs text-slate-500 dark:text-slate-400 truncate">${due}</span>
          </span>
          <button type="button" class="btn btn-soft btn-sm" data-pay="${cat}:${id}" aria-label="Bayar tagihan ${c.label} ${id}">Bayar</button>
        </li>`;
    }).join('');
  },

  /** Carousel promo dengan auto-slide (berhenti saat hover/fokus). */
  initPromo() {
    const track = document.getElementById('promo-track');
    const dots = document.getElementById('promo-dots');
    track.innerHTML = promos.map((p, i) => `
      <div class="promo-slide ${i === 0 ? 'is-active' : ''}" style="--promo:${p.color}" role="group" aria-roledescription="slide" aria-label="${i + 1} dari ${promos.length}" ${i === 0 ? '' : 'aria-hidden="true"'}>
        <span class="promo-icon" aria-hidden="true"><i class="fa-solid ${p.icon}"></i></span>
        <div>
          <span class="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider"><i class="fa-solid fa-tag" aria-hidden="true"></i>Promo</span>
          <p class="text-xl font-bold tracking-tight mt-3 leading-snug pr-12">${p.title}</p>
          <p class="text-sm text-white/85 mt-1.5">${p.desc}</p>
        </div>
        <button type="button" class="self-start inline-flex items-center gap-2 rounded-xl bg-white/20 hover:bg-white/30 px-3 py-2 text-xs font-bold font-mono" data-copy-promo="${p.code}" tabindex="${i === 0 ? 0 : -1}">
          ${p.code} <i class="fa-regular fa-copy" aria-hidden="true"></i>
        </button>
      </div>`).join('');
    dots.innerHTML = promos.map((p, i) => `<button type="button" role="tab" class="promo-dot" aria-selected="${i === 0}" aria-label="Promo ${i + 1}: ${p.title}" data-i="${i}"></button>`).join('');

    const go = (i) => {
      this.promoIndex = (i + promos.length) % promos.length;
      Utils.$$('.promo-slide', track).forEach((el, k) => {
        const on = k === this.promoIndex;
        el.classList.toggle('is-active', on);
        if (on) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', 'true');
        el.querySelector('button').tabIndex = on ? 0 : -1;
      });
      Utils.$$('.promo-dot', dots).forEach((d, k) => d.setAttribute('aria-selected', String(k === this.promoIndex)));
    };
    const start = () => { clearInterval(this.promoTimer); this.promoTimer = setInterval(() => go(this.promoIndex + 1), 6000); };
    const stop = () => clearInterval(this.promoTimer);

    document.getElementById('promo-prev').addEventListener('click', () => { go(this.promoIndex - 1); start(); });
    document.getElementById('promo-next').addEventListener('click', () => { go(this.promoIndex + 1); start(); });
    dots.addEventListener('click', (e) => { const d = e.target.closest('[data-i]'); if (d) { go(Number(d.dataset.i)); start(); } });
    track.addEventListener('click', (e) => { const b = e.target.closest('[data-copy-promo]'); if (b) Utils.copy(b.dataset.copyPromo); });
    const box = track.parentElement;
    box.addEventListener('mouseenter', stop); box.addEventListener('mouseleave', start);
    box.addEventListener('focusin', stop); box.addEventListener('focusout', start);
    start();
  },

  /** Modal isi saldo (simulasi). */
  openTopUp() {
    const options = [50000, 100000, 250000, 500000, 1000000];
    const panel = Modal.open({
      title: 'Isi Saldo Lunasin',
      icon: 'fa-wallet',
      size: 'sm',
      body: `
        <form id="topup-form" novalidate>
          <p class="text-sm text-slate-500 dark:text-slate-400">Saldo saat ini <strong class="text-slate-800 dark:text-slate-100">${Utils.rupiah(Store.state.balance)}</strong></p>
          <fieldset class="grid grid-cols-3 gap-2 mt-4">
            <legend class="field-label">Pilih nominal</legend>
            ${options.map((v) => `<label class="nominal-card text-center !p-3"><input type="radio" name="topup" value="${v}" class="sr-only"><span class="text-sm font-bold">${Utils.rupiah(v)}</span></label>`).join('')}
          </fieldset>
          <label for="topup-custom" class="field-label mt-4">Atau masukkan nominal lain</label>
          <input id="topup-custom" class="field font-mono" inputmode="numeric" placeholder="Min. Rp10.000, maks. Rp10.000.000" aria-describedby="topup-msg">
          <p id="topup-msg" class="field-hint" data-hint=""></p>
        </form>`,
      footer: '<button type="button" class="btn btn-ghost" data-modal-close>Batal</button><button type="submit" form="topup-form" class="btn btn-primary"><i class="fa-solid fa-plus" aria-hidden="true"></i> Isi Saldo</button>',
    });
    panel.querySelectorAll('[data-modal-close]').forEach((b) => b.addEventListener('click', () => Modal.close(panel)));
    const custom = panel.querySelector('#topup-custom');
    custom.addEventListener('input', () => {
      custom.value = custom.value.replace(/\D/g, '');
      panel.querySelectorAll('input[name="topup"]').forEach((r) => { r.checked = false; });
      setFieldState(custom, null);
    });
    panel.querySelectorAll('input[name="topup"]').forEach((r) => r.addEventListener('change', () => { custom.value = ''; setFieldState(custom, null); }));
    panel.querySelector('#topup-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const picked = panel.querySelector('input[name="topup"]:checked');
      const value = picked ? Number(picked.value) : Number(custom.value);
      if (!value || value < 10000 || value > 10000000) {
        setFieldState(custom, { valid: false, message: 'Pilih nominal atau masukkan Rp10.000 – Rp10.000.000.' });
        custom.focus();
        return;
      }
      Modal.close(panel);
      await Loader.run('Memproses isi saldo...', () => Utils.simulateApi());
      Store.update((s) => { s.balance += value; s.walletLog.unshift({ id: 'TP' + Date.now(), type: 'topup', amount: value, label: 'Isi saldo', at: new Date().toISOString() }); });
      Toast.show('success', 'Saldo berhasil ditambahkan', `+${Utils.rupiah(value)} · Saldo sekarang ${Utils.rupiah(Store.state.balance)}`);
    });
  },
};
