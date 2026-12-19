/**
 * ============================================================================
 *  Lunasin — views/history.js
 *  Riwayat Transaksi: KPI, grafik per kategori & tren bulanan, filter
 *  (pencarian, kategori, status, periode), tabel + kartu mobile dengan
 *  pagination, buka struk, ekspor CSV, dan hapus riwayat.
 * ============================================================================
 */
'use strict';

const History = {
  page: 1,
  perPage: 8,
  charts: { category: null, trend: null },

  init() {
    // Isi opsi kategori dari data CATEGORIES
    const sel = document.getElementById('f-category');
    sel.insertAdjacentHTML('beforeend', Object.entries(CATEGORIES)
      .map(([id, c]) => `<option value="${id}">${Utils.escape(c.label)}</option>`).join(''));

    const form = document.getElementById('hist-filter');
    const onFilter = () => { this.page = 1; this.renderTable(); };
    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('change', onFilter);
    document.getElementById('f-search').addEventListener('input', Utils.debounce(onFilter, 200));
    form.addEventListener('reset', () => setTimeout(onFilter, 0));

    // Klik baris/kartu → buka struk; klik nomor halaman → pindah halaman
    document.getElementById('hist-table').addEventListener('click', (e) => {
      const tx = e.target.closest('[data-tx]');
      if (tx) {
        const t = Store.state.transactions.find((x) => x.id === tx.dataset.tx);
        if (t) Receipt.open(t);
        return;
      }
      const pg = e.target.closest('[data-page]');
      if (pg && !pg.disabled) {
        this.page = Number(pg.dataset.page);
        this.renderTable();
        document.getElementById('hist-filter').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    document.getElementById('hist-export').addEventListener('click', () => this.exportCsv());
    document.getElementById('hist-clear').addEventListener('click', () => this.clear());
  },

  render() {
    this.renderKpi();
    this.renderCharts();
    this.renderTable();
  },

  /* ----------------------------- KPI ------------------------------------ */
  renderKpi() {
    const all = Store.state.transactions;
    const ok = Stats.success(all);
    const month = Stats.success(Stats.thisMonth(all));
    const failed = all.filter((t) => t.status !== 'success').length;
    const cards = [
      { icon: 'fa-receipt',      c: '#3a7fc4', label: 'Total transaksi',      value: all.length.toLocaleString('id-ID'), sub: `${ok.length} berhasil` },
      { icon: 'fa-sack-dollar',  c: '#6366f1', label: 'Total pengeluaran',    value: Utils.rupiah(Stats.sum(ok)), sub: 'Transaksi berhasil' },
      { icon: 'fa-calendar-day', c: '#f59e0b', label: 'Bulan ini',            value: Utils.rupiah(Stats.sum(month)), sub: `${month.length} transaksi` },
      { icon: 'fa-ban',          c: '#ef4444', label: 'Batal / kedaluwarsa',  value: failed.toLocaleString('id-ID'), sub: all.length ? `${Math.round((ok.length / all.length) * 100)}% tingkat sukses` : 'Belum ada data' },
    ];
    document.getElementById('hist-kpi').innerHTML = cards.map((k) => `
      <div class="card kpi">
        <span class="kpi-icon" style="--c:${k.c}"><i class="fa-solid ${k.icon}" aria-hidden="true"></i></span>
        <div>
          <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">${k.label}</p>
          <p class="kpi-value mt-0.5">${k.value}</p>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${k.sub}</p>
        </div>
      </div>`).join('');
  },

  /* ----------------------------- Grafik --------------------------------- */
  renderCharts() {
    if (typeof Chart === 'undefined') return; // CDN gagal dimuat → lewati grafik
    const th = chartTheme();
    const byCat = Stats.byCategory();
    const cats = Object.keys(byCat);

    this.charts.category?.destroy();
    this.charts.trend?.destroy();

    const catCanvas = document.getElementById('chart-category');
    this.charts.category = new Chart(catCanvas, {
      type: 'doughnut',
      data: {
        labels: cats.length ? cats.map((c) => CATEGORIES[c]?.short || c) : ['Belum ada data'],
        datasets: [{
          data: cats.length ? cats.map((c) => byCat[c]) : [1],
          backgroundColor: cats.length ? cats.map((c) => CATEGORIES[c]?.color || '#94a3b8') : [th.grid],
          borderColor: th.surface,
          borderWidth: 3,
          hoverOffset: 6,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '68%',
        plugins: {
          legend: { position: 'bottom', labels: { color: th.text, usePointStyle: true, boxWidth: 8, padding: 14, font: { family: 'Figtree', size: 11 } } },
          tooltip: { enabled: cats.length > 0, callbacks: { label: (ctx) => ` ${ctx.label}: ${Utils.rupiah(ctx.parsed)}` } },
        },
      },
    });

    const m = Stats.monthly(6);
    this.charts.trend = new Chart(document.getElementById('chart-trend'), {
      data: {
        labels: m.map((x) => x.label),
        datasets: [
          { type: 'line', label: 'Nilai transaksi', data: m.map((x) => x.total), borderColor: '#3a7fc4', backgroundColor: 'rgba(37,99,168,.12)', fill: true, tension: .2, pointRadius: 4, pointBackgroundColor: '#3a7fc4', yAxisID: 'y' },
          { type: 'bar', label: 'Jumlah transaksi', data: m.map((x) => x.count), backgroundColor: 'rgba(240,163,90,.55)', borderRadius: 6, maxBarThickness: 26, yAxisID: 'y1' },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom', labels: { color: th.text, usePointStyle: true, boxWidth: 8, font: { family: 'Figtree', size: 11 } } },
          tooltip: { callbacks: { label: (ctx) => ctx.dataset.yAxisID === 'y' ? ` ${ctx.dataset.label}: ${Utils.rupiah(ctx.parsed.y)}` : ` ${ctx.dataset.label}: ${ctx.parsed.y}` } },
        },
        scales: {
          x: { ticks: { color: th.text }, grid: { display: false } },
          y: { position: 'left', beginAtZero: true, ticks: { color: th.text, callback: (v) => v >= 1e6 ? `${(v / 1e6).toLocaleString('id-ID')} jt` : `${(v / 1e3).toLocaleString('id-ID')} rb` }, grid: { color: th.grid } },
          y1: { position: 'right', ticks: { color: th.text, precision: 0 }, grid: { display: false }, beginAtZero: true },
        },
      },
    });
  },

  /* ----------------------------- Filter --------------------------------- */
  filtered() {
    const q = document.getElementById('f-search').value.trim().toLowerCase();
    const cat = document.getElementById('f-category').value;
    const st = document.getElementById('f-status').value;
    const days = Number(document.getElementById('f-period').value) || 0;
    const since = days ? Date.now() - days * 864e5 : 0;
    return Store.state.transactions.filter((t) => {
      if (cat && t.category !== cat) return false;
      if (st && t.status !== st) return false;
      if (since && new Date(t.createdAt).getTime() < since) return false;
      if (q && ![t.id, t.title, t.customerId, t.customerName].some((v) => String(v || '').toLowerCase().includes(q))) return false;
      return true;
    });
  },

  /* ----------------------------- Tabel ---------------------------------- */
  renderTable() {
    const box = document.getElementById('hist-table');
    const all = Store.state.transactions;
    const list = this.filtered();

    if (!all.length) {
      box.innerHTML = `
        <div class="empty-state">
          <div class="empty-illus"><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i></div>
          <p class="font-bold text-lg">Belum ada transaksi</p>
          <p class="text-sm text-slate-500 dark:text-slate-400 max-w-sm mt-1">Riwayat pembayaran tagihan, biaya kuliah, dan pulsa akan muncul di sini.</p>
          <a href="#/tagihan" class="btn btn-primary mt-5"><i class="fa-solid fa-file-invoice" aria-hidden="true"></i> Bayar Tagihan</a>
        </div>`;
      return;
    }
    if (!list.length) {
      box.innerHTML = `
        <div class="empty-state">
          <div class="empty-illus"><i class="fa-solid fa-filter-circle-xmark" aria-hidden="true"></i></div>
          <p class="font-bold text-lg">Tidak ada transaksi yang cocok</p>
          <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">Coba ubah kata kunci atau filter yang dipilih.</p>
        </div>`;
      return;
    }

    const pages = Math.max(1, Math.ceil(list.length / this.perPage));
    this.page = Math.min(this.page, pages);
    const start = (this.page - 1) * this.perPage;
    const rows = list.slice(start, start + this.perPage);
    const catOf = (t) => CATEGORIES[t.category] || { label: t.category, short: t.category, icon: 'fa-receipt', color: '#556070' };
    const method = (t) => t.method === 'va' ? `VA ${banks.find((b) => b.id === t.bank)?.name || ''}` : (METHOD_LABELS[t.method] || '-');

    box.innerHTML = `
      <div class="hidden md:block overflow-x-auto">
        <table class="data-table">
          <caption class="sr-only">Daftar transaksi, ${list.length} hasil</caption>
          <thead>
            <tr>
              <th scope="col">Tanggal</th>
              <th scope="col">Transaksi</th>
              <th scope="col">No. Pelanggan</th>
              <th scope="col">Metode</th>
              <th scope="col" class="text-right">Total</th>
              <th scope="col">Status</th>
              <th scope="col"><span class="sr-only">Aksi</span></th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((t) => {
              const c = catOf(t); const st = STATUS_META[t.status] || STATUS_META.failed;
              return `
              <tr>
                <td class="whitespace-nowrap text-slate-500 dark:text-slate-400">${Utils.dateTime(t.createdAt)}</td>
                <td>
                  <div class="flex items-center gap-3 min-w-[220px]">
                    <span class="qt-icon-sm" style="--c:${c.color}"><i class="fa-solid ${c.icon}" aria-hidden="true"></i></span>
                    <div class="min-w-0">
                      <p class="font-semibold truncate max-w-[280px]">${Utils.escape(t.title)}</p>
                      <p class="text-xs text-slate-500 dark:text-slate-400 font-mono">${t.id}</p>
                    </div>
                  </div>
                </td>
                <td><span class="font-mono text-xs">${Utils.escape(t.customerId)}</span><br><span class="text-xs text-slate-500 dark:text-slate-400">${Utils.escape(t.customerName || '')}</span></td>
                <td class="whitespace-nowrap">${Utils.escape(method(t))}</td>
                <td class="text-right font-bold whitespace-nowrap ${t.status === 'success' ? '' : 'text-slate-400 line-through'}">${Utils.rupiah(t.total)}</td>
                <td><span class="badge ${st.cls}"><i class="fa-solid ${st.icon}" aria-hidden="true"></i>${st.label}</span></td>
                <td class="text-right"><button type="button" class="btn btn-ghost btn-sm" data-tx="${t.id}" aria-label="Lihat struk ${t.id}"><i class="fa-solid fa-receipt" aria-hidden="true"></i> Struk</button></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>

      <div class="md:hidden">
        ${rows.map((t) => {
          const c = catOf(t); const st = STATUS_META[t.status] || STATUS_META.failed;
          return `
          <button type="button" class="tx-card" data-tx="${t.id}" aria-label="Lihat struk ${Utils.escape(t.title)}">
            <span class="qt-icon-sm" style="--c:${c.color}"><i class="fa-solid ${c.icon}" aria-hidden="true"></i></span>
            <span class="flex-1 min-w-0">
              <span class="block text-sm font-semibold truncate">${Utils.escape(t.title)}</span>
              <span class="block text-xs text-slate-500 dark:text-slate-400 truncate">${Utils.dateTime(t.createdAt)} · ${Utils.escape(method(t))}</span>
            </span>
            <span class="text-right shrink-0">
              <span class="block text-sm font-bold ${t.status === 'success' ? '' : 'text-slate-400 line-through'}">${Utils.rupiah(t.total)}</span>
              <span class="badge ${st.cls} mt-1">${st.label}</span>
            </span>
          </button>`;
        }).join('')}
      </div>

      <nav class="pager" aria-label="Halaman riwayat">
        <span>Menampilkan <b class="text-slate-700 dark:text-slate-200">${start + 1}–${start + rows.length}</b> dari <b class="text-slate-700 dark:text-slate-200">${list.length}</b> transaksi</span>
        <span class="flex items-center gap-1.5">
          <button type="button" class="pager-btn" data-page="${this.page - 1}" ${this.page === 1 ? 'disabled' : ''} aria-label="Halaman sebelumnya"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
          ${Array.from({ length: pages }, (_, i) => i + 1).map((p) => `
            <button type="button" class="pager-btn" data-page="${p}" ${p === this.page ? 'aria-current="page"' : ''} aria-label="Halaman ${p}">${p}</button>`).join('')}
          <button type="button" class="pager-btn" data-page="${this.page + 1}" ${this.page === pages ? 'disabled' : ''} aria-label="Halaman berikutnya"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
        </span>
      </nav>`;
  },

  /* ----------------------------- Aksi ----------------------------------- */
  exportCsv() {
    const list = this.filtered();
    if (!list.length) { Toast.show('info', 'Tidak ada data', 'Tidak ada transaksi untuk diekspor.'); return; }
    const head = ['No. Transaksi', 'Tanggal', 'Kategori', 'Keterangan', 'No. Pelanggan', 'Nama', 'Metode', 'Tagihan', 'Admin', 'Total', 'Status'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = list.map((t) => [
      t.id, new Date(t.createdAt).toLocaleString('id-ID'), CATEGORIES[t.category]?.label || t.category, t.title,
      t.customerId, t.customerName, METHOD_LABELS[t.method] || '', t.amount, t.fee, t.total, STATUS_META[t.status]?.label || t.status,
    ].map(esc).join(';'));
    // BOM agar Excel membaca UTF-8, pemisah ; sesuai locale Indonesia
    const blob = new Blob(['\ufeff' + [head.map(esc).join(';'), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Riwayat-Lunasin-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    Toast.show('success', 'Ekspor berhasil', `${list.length} transaksi diekspor ke CSV.`);
  },

  async clear() {
    const n = Store.state.transactions.length;
    if (!n) { Toast.show('info', 'Riwayat sudah kosong', 'Tidak ada transaksi untuk dihapus.'); return; }
    const ok = await Modal.confirm({
      title: 'Hapus semua riwayat?',
      icon: 'fa-trash-can',
      danger: true,
      confirmText: `<i class="fa-solid fa-trash-can mr-1.5" aria-hidden="true"></i>Hapus ${n} transaksi`,
      message: `${n} transaksi akan dihapus permanen dari perangkat ini. Status lunas tagihan tetap tersimpan sehingga tagihan yang sudah dibayar tidak bisa dibayar dua kali.`,
    });
    if (!ok) return;
    Store.update((s) => { s.transactions = []; });
    this.page = 1;
    Toast.show('success', 'Riwayat dihapus', 'Semua riwayat transaksi telah dibersihkan.');
  },
};
