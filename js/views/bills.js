/**
 * ============================================================================
 *  Lunasin — views/bills.js
 *  Halaman Bayar Tagihan umum: Listrik (PLN), PDAM, Internet, Seminar/Event.
 *  Alur: input nomor → validasi → cek tagihan (loading) → detail → pilih
 *  metode → bayar → struk.
 * ============================================================================
 */
'use strict';

const Bills = {
  cat: 'pln',
  current: null,      // { id, bill } hasil cek terakhir
  tabs: null,

  /** Deskripsi singkat per kategori untuk header form. */
  descriptions: {
    pln: 'Tagihan listrik pascabayar',
    pdam: 'Tagihan air bersih bulanan',
    internet: 'Internet rumah & TV kabel',
    seminar: 'Tiket seminar, workshop & event',
  },

  init() {
    this.form = document.getElementById('bill-form');
    this.input = document.getElementById('bill-id');
    this.counter = document.getElementById('bill-id-count');
    this.result = document.getElementById('bill-result');

    document.addEventListener('voucher:change', () => { if (this.current && this.result.querySelector('#bill-pay-btn')) this.renderBill(true); });
    this.tabs = initTabs(document.getElementById('bill-tabs'), (tab) => this.setCategory(tab.dataset.cat));

    // Validasi real-time saat mengetik
    this.input.addEventListener('input', () => {
      if (CATEGORIES[this.cat].alnum) this.input.value = this.input.value.toUpperCase();
      this.counter.textContent = `${this.input.value.length}/12`;
      if (!this.input.value) { setFieldState(this.input, null); return; }
      setFieldState(this.input, this.validate());
    });

    // Validasi saat submit
    this.form.addEventListener('submit', (e) => { e.preventDefault(); this.check(); });

    this.setCategory('pln');
  },

  render(sub) {
    if (sub && CATEGORIES[sub] && sub !== this.cat && ['pln', 'pdam', 'internet', 'seminar'].includes(sub)) {
      this.tabs.select(document.getElementById(`tab-${sub}`));
    }
  },

  validate() {
    return Validators.customerId(this.input.value, { min: 8, max: 12, alnum: CATEGORIES[this.cat].alnum });
  },

  /** Ganti kategori: perbarui label, placeholder, contoh nomor, dan reset hasil. */
  setCategory(cat) {
    this.cat = cat;
    this.current = null;
    const c = CATEGORIES[cat];
    document.getElementById('bill-panel').setAttribute('aria-labelledby', `tab-${cat}`);
    const icon = document.getElementById('bill-cat-icon');
    icon.style.setProperty('--cat', c.color);
    icon.innerHTML = `<i class="fa-solid ${c.icon}" aria-hidden="true"></i>`;
    document.getElementById('bill-cat-title').textContent = c.label;
    document.getElementById('bill-cat-desc').textContent = this.descriptions[cat];
    document.getElementById('bill-id-label').textContent = c.idLabel;

    const msg = document.getElementById('bill-id-msg');
    msg.dataset.hint = c.alnum ? 'Masukkan 8–12 karakter huruf/angka (tanpa spasi).' : 'Masukkan 8–12 digit angka.';
    this.input.placeholder = c.placeholder;
    this.input.inputMode = c.alnum ? 'text' : 'numeric';
    this.input.autocapitalize = c.alnum ? 'characters' : 'off';
    this.input.value = '';
    this.counter.textContent = '0/12';
    setFieldState(this.input, null);

    // Contoh nomor uji coba
    const samples = Object.entries(billData[cat]).map(([id, b]) => ({ value: id, tag: b.status === 'paid' ? 'lunas' : '' }));
    samples.push({ value: cat === 'seminar' ? 'TIDAKADA01' : '999999999999', tag: 'tidak terdaftar' });
    renderSampleChips(document.getElementById('bill-samples'), samples, (v) => {
      this.input.value = v;
      this.input.dispatchEvent(new Event('input'));
      this.check();
    });

    this.renderEmpty();
  },

  /** Dipanggil dari Beranda: buka kategori + isi nomor + langsung cek. */
  prefill(cat, id) {
    location.hash = `#/tagihan/${cat}`;
    setTimeout(() => {
      if (this.cat !== cat) this.tabs.select(document.getElementById(`tab-${cat}`));
      this.input.value = id;
      this.input.dispatchEvent(new Event('input'));
      this.check();
    }, 50);
  },

  renderEmpty() {
    const c = CATEGORIES[this.cat];
    this.result.innerHTML = `
      <div class="card empty-state h-full">
        <div class="empty-illus"><i class="fa-solid ${c.icon}" aria-hidden="true"></i></div>
        <h2 class="font-bold text-lg">Cek tagihan ${c.label}</h2>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm">Masukkan ${c.idLabel.toLowerCase()} lalu tekan <strong>Cek Tagihan</strong>. Rincian tagihan dan pilihan pembayaran akan tampil di sini.</p>
        <div class="flex flex-wrap justify-center gap-4 mt-6 text-xs text-slate-500 dark:text-slate-400">
          <span><i class="fa-solid fa-shield-halved text-brand-500 mr-1" aria-hidden="true"></i>Aman</span>
          <span><i class="fa-solid fa-bolt text-brand-500 mr-1" aria-hidden="true"></i>Instan</span>
          <span><i class="fa-solid fa-receipt text-brand-500 mr-1" aria-hidden="true"></i>Struk resmi</span>
        </div>
      </div>`;
  },

  renderSkeleton() {
    this.result.setAttribute('aria-busy', 'true');
    this.result.innerHTML = `
      <div class="card space-y-5" aria-label="Memuat data tagihan">
        <div class="flex items-center gap-4"><div class="skeleton w-14 h-14 rounded-2xl"></div><div class="flex-1 space-y-2"><div class="skeleton h-4 w-1/2"></div><div class="skeleton h-3 w-1/3"></div></div></div>
        <div class="grid grid-cols-2 gap-4">${'<div class="space-y-2"><div class="skeleton h-3 w-1/3"></div><div class="skeleton h-4 w-3/4"></div></div>'.repeat(4)}</div>
        <div class="skeleton h-24 w-full rounded-2xl"></div>
        <div class="skeleton h-12 w-full rounded-xl"></div>
        <p class="sr-only">Sedang mengecek tagihan...</p>
      </div>`;
  },

  /** Cek tagihan (simulasi API dengan setTimeout). */
  async check() {
    const v = this.validate();
    setFieldState(this.input, v);
    if (!v.valid) {
      this.input.focus();
      Toast.show('error', 'Nomor belum valid', v.message);
      return;
    }
    const id = this.input.value.trim().toUpperCase();
    const btn = document.getElementById('bill-check-btn');
    setButtonLoading(btn, true, 'Mengecek...');
    this.renderSkeleton();
    await Utils.simulateApi();
    setButtonLoading(btn, false);
    this.result.setAttribute('aria-busy', 'false');

    const bill = billData[this.cat][id];
    if (!bill) {
      this.current = null;
      this.renderNotFound(id);
      Toast.show('error', 'Tagihan tidak ditemukan', `${CATEGORIES[this.cat].idLabel} ${id} tidak terdaftar.`);
      return;
    }
    this.current = { id, bill };
    this.renderBill();
  },

  renderNotFound(id) {
    this.result.innerHTML = `
      <div class="card empty-state">
        <div class="empty-illus !bg-red-50 !text-red-500 dark:!bg-red-500/10"><i class="fa-solid fa-file-circle-xmark" aria-hidden="true"></i></div>
        <h2 class="font-bold text-lg">Nomor tidak terdaftar</h2>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm">Kami tidak menemukan tagihan untuk <strong class="font-mono">${Utils.escape(id)}</strong>. Periksa kembali nomor Anda atau gunakan nomor uji coba.</p>
      </div>`;
  },

  isPaid(id, bill) {
    return bill.status === 'paid' || Boolean(Store.state.paidBills[`${this.cat}:${id}`]);
  },

  /** Baris-baris detail tagihan sesuai kategori. */
  detailRows(id, bill) {
    const c = this.cat;
    const rows = [['Nama Pelanggan', bill.name], [CATEGORIES[c].idLabel, id]];
    if (c === 'seminar') {
      rows.push(['Nama Event', bill.event], ['Tanggal Event', Utils.date(bill.eventDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })], ['Lokasi', bill.venue], ['Kategori Tiket', bill.ticket]);
    } else {
      rows.push(['Alamat', bill.address], ['Periode Tagihan', bill.period]);
      if (c === 'pln') rows.push(['Tarif / Daya', bill.tariff], ['Stand Meter', bill.meter]);
      if (c === 'pdam') rows.push(['Penyedia', bill.provider], ['Pemakaian', bill.usage]);
      if (c === 'internet') rows.push(['Penyedia', bill.provider], ['Paket', bill.plan]);
    }
    rows.push(['Jatuh Tempo', Utils.date(bill.dueDate, { day: 'numeric', month: 'long', year: 'numeric' })]);
    return rows;
  },

  /** @param {boolean} silent  true = jangan tampilkan toast "sudah lunas" */
  renderBill(silent = false) {
    const { id, bill } = this.current;
    const c = CATEGORIES[this.cat];
    const paid = this.isPaid(id, bill);
    const fee = ADMIN_FEE[this.cat];
    const vch = Extras.voucherRow(this.cat, bill.amount + bill.penalty, fee);
    const total = bill.amount + bill.penalty + fee - vch.discount;
    const days = Utils.daysUntil(bill.dueDate);
    const dueBadge = paid
      ? '<span class="badge badge-success"><i class="fa-solid fa-circle-check" aria-hidden="true"></i>Lunas</span>'
      : days < 0 ? `<span class="badge badge-danger"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>Terlambat ${-days} hari</span>`
      : `<span class="badge badge-warning"><i class="fa-regular fa-clock" aria-hidden="true"></i>Belum Lunas · ${days === 0 ? 'jatuh tempo hari ini' : days + ' hari lagi'}</span>`;

    const rows = this.detailRows(id, bill);
    this.result.innerHTML = `
      <div class="card space-y-5">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="flex items-center gap-4 min-w-0">
            <span class="avatar !w-14 !h-14 !rounded-2xl !text-lg">${Utils.initials(bill.name)}</span>
            <div class="min-w-0">
              <p class="text-xs text-slate-500 dark:text-slate-400">${c.label}</p>
              <h2 class="text-lg font-bold truncate">${Utils.escape(bill.name)}</h2>
              <p class="text-xs font-mono text-slate-500 dark:text-slate-400">${Utils.escape(id)}</p>
            </div>
          </div>
          ${dueBadge}
        </div>

        <dl class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
          ${rows.slice(2).map(([k, v]) => `<div><dt class="text-xs text-slate-500 dark:text-slate-400">${k}</dt><dd class="font-semibold mt-0.5">${Utils.escape(v)}</dd></div>`).join('')}
        </dl>

        <dl class="summary-list rounded-2xl bg-slate-50 dark:bg-slate-800/50 px-4 py-2">
          <div><dt>Tagihan Pokok</dt><dd>${Utils.rupiah(bill.amount)}</dd></div>
          <div><dt>Denda Keterlambatan</dt><dd class="${bill.penalty ? 'text-red-600' : ''}">${bill.penalty ? Utils.rupiah(bill.penalty) : 'Rp0'}</dd></div>
          <div><dt>Biaya Admin</dt><dd>${fee ? Utils.rupiah(fee) : 'Gratis'}</dd></div>
          ${vch.html}
          <div class="summary-total"><dt>Total Bayar</dt><dd>${Utils.rupiah(total)}</dd></div>
        </dl>

        ${paid ? `
          <div class="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-500/10 p-4 flex gap-3" role="status">
            <i class="fa-solid fa-circle-check text-emerald-600 text-xl mt-0.5" aria-hidden="true"></i>
            <div>
              <p class="font-bold text-emerald-800 dark:text-emerald-300">Tagihan ini sudah lunas</p>
              <p class="text-sm text-emerald-700/90 dark:text-emerald-300/80">Tidak perlu membayar lagi. ${bill.paidAt ? 'Dibayar pada ' + Utils.dateTime(bill.paidAt) + '.' : 'Pembayaran tercatat di Riwayat Transaksi.'}</p>
            </div>
          </div>` : `
          ${Extras.voucherBox(this.cat, bill.amount + bill.penalty, fee)}
          <div>
            <h3 class="section-title mb-3">Metode Pembayaran</h3>
            <div id="bill-methods"></div>
            <button type="button" class="btn btn-primary btn-lg w-full mt-5" id="bill-pay-btn"><i class="fa-solid fa-lock" aria-hidden="true"></i> Bayar Sekarang · ${Utils.rupiah(total)}</button>
          </div>`}
      </div>`;

    if (paid) {
      if (!silent) Toast.show('warning', 'Tagihan sudah lunas', 'Tagihan ini tidak dapat dibayar ulang.');
      return;
    }
    const methods = document.getElementById('bill-methods');
    Payment.renderMethods(methods, 'bill-method');
    document.getElementById('bill-pay-btn').addEventListener('click', () => this.pay(methods));
  },

  pay(methods) {
    const sel = Payment.getSelection(methods);
    if (!sel) return;
    const { id, bill } = this.current;
    const cat = this.cat;
    const c = CATEGORIES[cat];
    const details = this.detailRows(id, bill).slice(2).filter(([k]) => !['Alamat', 'Jatuh Tempo'].includes(k));
    if (bill.penalty) details.push(['Denda', Utils.rupiah(bill.penalty)]);
    Payment.checkout({
      category: cat,
      title: cat === 'seminar' ? `Tiket ${bill.event}` : `Tagihan ${c.label} — ${bill.period}`,
      customerId: id,
      customerName: bill.name,
      details,
      amount: bill.amount + bill.penalty,
      fee: ADMIN_FEE[cat],
      onSuccess: (tx) => {
        Store.update((s) => { s.paidBills[`${cat}:${id}`] = tx.id; });
        if (this.cat === cat && this.current?.id === id) this.renderBill(true);
      },
    }, sel);
  },
};
