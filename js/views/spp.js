/**
 * ============================================================================
 *  Lunasin — views/spp.js
 *  Fitur unggulan: Biaya Kuliah / SPP.
 *   - Cari dengan NIM → daftar cicilan per semester, pilih beberapa (checkbox),
 *     total otomatis, lalu bayar sekaligus.
 *   - Cari dengan Kode Tagihan (15 digit) → detail satu tagihan.
 * ============================================================================
 */
'use strict';

const Spp = {
  nim: null,             // NIM yang sedang ditampilkan
  semester: '20261',     // semester aktif
  selected: new Set(),   // kode tagihan yang dicentang
  codeItem: null,        // hasil pencarian kode tagihan

  init() {
    document.addEventListener('voucher:change', () => {
      if (document.getElementById('spp-summary') && document.getElementById('spp-summary').offsetParent) this.renderSummary();
      if (this.codeItem && document.getElementById('code-pay-btn')) this.renderCode(true);
    });
    // Tab NIM / Kode tagihan
    initTabs(document.getElementById('spp-tabs'), (tab) => {
      const nim = tab.dataset.mode === 'nim';
      document.getElementById('spp-panel-nim').hidden = !nim;
      document.getElementById('spp-panel-code').hidden = nim;
    });

    /* ---------- Form NIM ---------- */
    const nimInput = document.getElementById('nim-input');
    nimInput.addEventListener('input', () => {
      document.getElementById('nim-count').textContent = `${nimInput.value.length}/12`;
      setFieldState(nimInput, nimInput.value ? Validators.nim(nimInput.value) : null);
    });
    document.getElementById('nim-form').addEventListener('submit', (e) => { e.preventDefault(); this.lookupNim(); });
    renderSampleChips(document.getElementById('nim-samples'),
      [...Object.keys(sppData).map((n) => ({ value: n })), { value: '231011409999', tag: 'tidak terdaftar' }],
      (v) => { nimInput.value = v; nimInput.dispatchEvent(new Event('input')); this.lookupNim(); });

    /* ---------- Form kode tagihan ---------- */
    const codeInput = document.getElementById('code-input');
    codeInput.addEventListener('input', () => {
      document.getElementById('code-count').textContent = `${codeInput.value.length}/15`;
      setFieldState(codeInput, codeInput.value ? Validators.billCode(codeInput.value) : null);
    });
    document.getElementById('code-form').addEventListener('submit', (e) => { e.preventDefault(); this.lookupCode(); });
    renderSampleChips(document.getElementById('code-samples'),
      [{ value: '986248962486438', tag: 'belum lunas' }, { value: '986248962487106' }, { value: '986248962486431', tag: 'lunas' }],
      (v) => { codeInput.value = v; codeInput.dispatchEvent(new Event('input')); this.lookupCode(); });

    /* ---------- Interaksi daftar cicilan (event delegation) ---------- */
    const result = document.getElementById('spp-result');
    result.addEventListener('change', (e) => {
      if (e.target.matches('[data-code]')) this.toggle(e.target.dataset.code, e.target.checked);
      if (e.target.matches('[data-select-all]')) this.toggleAll(e.target.checked);
      if (e.target.id === 'spp-semester') { this.semester = e.target.value; this.selected.clear(); this.renderList(); this.renderSummary(); }
    });

    this.renderEmpty();
    this.renderSummary();
  },

  render() { /* state dipertahankan saat pindah halaman */ },

  /** Status lunas: dari data awal atau dari transaksi yang sudah dibayar. */
  isPaid(item) { return item.status === 'paid' || Boolean(Store.state.paidSpp[item.code]); },

  student() { return this.nim ? sppData[this.nim] : null; },
  items() { const s = this.student(); return s ? (s.semesters[this.semester] || []) : []; },

  renderEmpty() {
    document.getElementById('spp-result').innerHTML = `
      <div class="card empty-state !min-h-[280px]">
        <div class="empty-illus"><i class="fa-solid fa-graduation-cap" aria-hidden="true"></i></div>
        <h2 class="font-bold text-lg">Cek tagihan kuliah Anda</h2>
        <p class="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md">Masukkan NIM untuk melihat seluruh cicilan semester. Anda bisa memilih beberapa cicilan sekaligus dan membayarnya dalam satu transaksi.</p>
      </div>`;
  },

  /** Cari mahasiswa berdasarkan NIM. */
  async lookupNim() {
    const input = document.getElementById('nim-input');
    const v = Validators.nim(input.value);
    setFieldState(input, v);
    if (!v.valid) { input.focus(); Toast.show('error', 'NIM belum valid', v.message); return; }

    const btn = document.getElementById('nim-btn');
    setButtonLoading(btn, true, 'Mencari...');
    document.getElementById('spp-result').innerHTML = `
      <div class="card space-y-4" aria-busy="true"><div class="flex gap-4"><div class="skeleton w-16 h-16 rounded-2xl"></div><div class="flex-1 space-y-2"><div class="skeleton h-4 w-1/2"></div><div class="skeleton h-3 w-1/3"></div><div class="skeleton h-3 w-1/4"></div></div></div>
      ${'<div class="skeleton h-12 w-full"></div>'.repeat(5)}<p class="sr-only">Memuat tagihan...</p></div>`;
    await Utils.simulateApi();
    setButtonLoading(btn, false);

    const nim = input.value.trim();
    if (!sppData[nim]) {
      this.nim = null; this.selected.clear();
      document.getElementById('spp-result').innerHTML = `
        <div class="card empty-state !min-h-[280px]">
          <div class="empty-illus !bg-red-50 !text-red-500 dark:!bg-red-500/10"><i class="fa-solid fa-user-xmark" aria-hidden="true"></i></div>
          <h2 class="font-bold text-lg">NIM tidak terdaftar</h2>
          <p class="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md">NIM <strong class="font-mono">${Utils.escape(nim)}</strong> tidak ditemukan di sistem akademik. Pastikan NIM sudah benar.</p>
        </div>`;
      this.renderSummary();
      Toast.show('error', 'NIM tidak terdaftar', `Tidak ada data mahasiswa untuk NIM ${nim}.`);
      return;
    }
    this.nim = nim;
    // Kunci angka diurutkan otomatis oleh JS (naik), ambil semester terbaru
    this.semester = Object.keys(sppData[nim].semesters).sort().reverse()[0];
    this.selected.clear();
    this.renderStudent();
    this.renderSummary();
    Toast.show('info', 'Data mahasiswa ditemukan', `${sppData[nim].name} · ${sppData[nim].program}`);
  },

  renderStudent() {
    const s = this.student();
    const semOptions = Object.keys(s.semesters).sort().reverse().map((k) => `<option value="${k}" ${k === this.semester ? 'selected' : ''}>${SEMESTER_LABELS[k] || k}</option>`).join('');
    document.getElementById('spp-result').innerHTML = `
      <div class="card">
        <div class="flex flex-col md:flex-row md:items-center gap-4">
          <span class="avatar !w-16 !h-16 !rounded-2xl !text-xl">${Utils.initials(s.name)}</span>
          <div class="flex-1 min-w-0">
            <div class="flex flex-wrap items-center gap-2"><h2 class="text-lg font-bold">${Utils.escape(s.name)}</h2><span class="badge badge-success">${s.status}</span></div>
            <p class="text-sm text-slate-500 dark:text-slate-400 font-mono">${this.nim}</p>
            <p class="text-sm mt-0.5">${s.program} · ${s.faculty}</p>
          </div>
          <dl class="grid grid-cols-2 gap-3 text-sm md:w-64">
            <div class="stat-mini"><dt>Angkatan</dt><dd>${s.batch}</dd></div>
            <div class="stat-mini"><dt>Kampus</dt><dd class="truncate">${s.campus}</dd></div>
          </dl>
        </div>
      </div>
      <div class="card mt-5 p-0 overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 class="section-title">Daftar Tagihan Semester</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5" id="spp-progress"></p>
          </div>
          <div class="flex items-center gap-2">
            <label for="spp-semester" class="text-xs font-semibold text-slate-500 dark:text-slate-400">Semester</label>
            <select id="spp-semester" class="field !py-2 !w-auto text-sm">${semOptions}</select>
          </div>
        </div>
        <div id="spp-list"></div>
      </div>`;
    this.renderList();
  },

  /** Render tabel (desktop) dan kartu (mobile) cicilan. */
  renderList() {
    const items = this.items();
    const unpaid = items.filter((i) => !this.isPaid(i));
    const paidSum = items.filter((i) => this.isPaid(i)).reduce((a, i) => a + i.amount, 0);
    const allSum = items.reduce((a, i) => a + i.amount, 0);
    const pct = allSum ? Math.round((paidSum / allSum) * 100) : 0;
    document.getElementById('spp-progress').innerHTML = `${items.length - unpaid.length} dari ${items.length} tagihan lunas · ${pct}% terbayar`;

    const statusBadge = (it) => {
      if (this.isPaid(it)) return '<span class="badge badge-success"><i class="fa-solid fa-check" aria-hidden="true"></i>Lunas</span>';
      const d = Utils.daysUntil(it.dueDate);
      return d < 0 ? '<span class="badge badge-danger">Belum Lunas · lewat tempo</span>' : '<span class="badge badge-warning">Belum Lunas</span>';
    };

    const allChecked = unpaid.length > 0 && unpaid.every((i) => this.selected.has(i.code));
    document.getElementById('spp-list').innerHTML = `
      <div class="px-4 sm:px-5 pt-4">
        <div class="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Persentase tagihan terbayar">
          <div class="h-full rounded-full bg-brand-600" style="width:${pct}%"></div>
        </div>
      </div>
      ${unpaid.length ? `
      <div class="flex items-center gap-3 px-4 sm:px-5 py-3 md:hidden">
        <input type="checkbox" id="spp-select-all-m" data-select-all ${allChecked ? 'checked' : ''} class="w-5 h-5 accent-brand-600">
        <label for="spp-select-all-m" class="text-sm font-semibold">Pilih semua yang belum lunas (${unpaid.length})</label>
      </div>` : ''}

      <!-- Tabel (tablet & desktop) -->
      <div class="hidden md:block overflow-x-auto mt-3">
        <table class="data-table">
          <caption class="sr-only">Daftar cicilan semester ${SEMESTER_LABELS[this.semester] || this.semester}</caption>
          <thead><tr>
            <th scope="col" class="w-12">${unpaid.length ? `<input type="checkbox" data-select-all ${allChecked ? 'checked' : ''} aria-label="Pilih semua tagihan yang belum lunas">` : ''}</th>
            <th scope="col" class="w-12">No</th>
            <th scope="col">Deskripsi</th>
            <th scope="col">Jatuh Tempo</th>
            <th scope="col" class="text-right">Jumlah</th>
            <th scope="col">Status</th>
          </tr></thead>
          <tbody>
            ${items.map((it, idx) => {
              const paid = this.isPaid(it); const sel = this.selected.has(it.code);
              return `<tr class="${paid ? 'is-paid' : ''} ${sel ? 'is-selected' : ''}" data-row="${it.code}">
                <td><input type="checkbox" data-code="${it.code}" ${paid ? 'disabled' : ''} ${sel ? 'checked' : ''} aria-label="Pilih ${Utils.escape(it.desc)}"></td>
                <td class="text-slate-500">${idx + 1}</td>
                <td><p class="font-semibold">${Utils.escape(it.desc)}</p><p class="text-xs text-slate-500 dark:text-slate-400 font-mono">${it.code} · ${it.type}</p></td>
                <td class="whitespace-nowrap">${Utils.date(it.dueDate)}</td>
                <td class="text-right font-bold whitespace-nowrap">${Utils.rupiah(it.amount)}</td>
                <td>${statusBadge(it)}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>

      <!-- Kartu (mobile) -->
      <ul class="md:hidden space-y-2.5 px-4 pb-4" role="list">
        ${items.map((it, idx) => {
          const paid = this.isPaid(it); const sel = this.selected.has(it.code);
          return `<li><label class="spp-card ${paid ? 'is-paid' : ''} ${sel ? 'is-selected' : ''}" data-row="${it.code}">
            <input type="checkbox" data-code="${it.code}" ${paid ? 'disabled' : ''} ${sel ? 'checked' : ''} class="mt-1">
            <span class="flex-1 min-w-0">
              <span class="block text-sm font-semibold">${idx + 1}. ${Utils.escape(it.desc)}</span>
              <span class="block text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">${it.code}</span>
              <span class="flex items-center justify-between mt-2"><span class="font-bold">${Utils.rupiah(it.amount)}</span>${statusBadge(it)}</span>
              <span class="block text-xs text-slate-500 dark:text-slate-400 mt-1">Jatuh tempo ${Utils.date(it.dueDate)}</span>
            </span>
          </label></li>`;
        }).join('')}
      </ul>`;
  },

  /** Centang / hapus centang satu cicilan. Sinkron antara tabel & kartu. */
  toggle(code, on) {
    if (on) this.selected.add(code); else this.selected.delete(code);
    Utils.$$(`[data-code="${code}"]`).forEach((cb) => { cb.checked = on; });
    Utils.$$(`[data-row="${code}"]`).forEach((r) => r.classList.toggle('is-selected', on));
    const unpaid = this.items().filter((i) => !this.isPaid(i));
    Utils.$$('[data-select-all]').forEach((cb) => { cb.checked = unpaid.length > 0 && unpaid.every((i) => this.selected.has(i.code)); });
    this.renderSummary();
  },

  toggleAll(on) {
    this.items().filter((i) => !this.isPaid(i)).forEach((i) => { if (on) this.selected.add(i.code); else this.selected.delete(i.code); });
    this.renderList();
    this.renderSummary();
  },

  /** Panel ringkasan di kanan: daftar terpilih, total otomatis, metode bayar. */
  renderSummary() {
    const box = document.getElementById('spp-summary');
    const s = this.student();
    if (!s) {
      MobileBar.update('spp', null);
      box.innerHTML = `
        <div class="card">
          <h2 class="section-title">Cara membayar biaya kuliah</h2>
          <ol class="mt-4 space-y-4">
            ${[['fa-id-card', 'Masukkan NIM', 'NIM 12 digit sesuai kartu mahasiswa.'], ['fa-list-check', 'Pilih cicilan', 'Centang satu atau beberapa tagihan sekaligus.'], ['fa-credit-card', 'Pilih metode', 'Virtual Account, QRIS, Teller, atau Saldo.'], ['fa-receipt', 'Simpan struk', 'Cetak atau unduh bukti pembayaran PDF.']]
              .map(([ic, t, d], i) => `<li class="flex gap-3"><span class="icon-chip shrink-0"><i class="fa-solid ${ic}" aria-hidden="true"></i></span><span><span class="block text-sm font-semibold">${i + 1}. ${t}</span><span class="block text-xs text-slate-500 dark:text-slate-400">${d}</span></span></li>`).join('')}
          </ol>
        </div>`;
      return;
    }
    const items = this.items();
    const chosen = items.filter((i) => this.selected.has(i.code));
    const unpaid = items.filter((i) => !this.isPaid(i));
    MobileBar.update('spp', unpaid.length ? {
      label: chosen.length ? `${chosen.length} cicilan dipilih` : 'Belum ada cicilan dipilih',
      total: chosen.length ? Utils.rupiah(chosen.reduce((a, i) => a + i.amount, 0) + ADMIN_FEE.spp - Extras.voucherRow('spp', chosen.reduce((a, i) => a + i.amount, 0), ADMIN_FEE.spp).discount) : 'Pilih cicilan dulu',
      target: '#spp-methods',
    } : null);
    const subtotal = chosen.reduce((a, i) => a + i.amount, 0);
    const fee = chosen.length ? ADMIN_FEE.spp : 0;
    const vchB = chosen.length ? Extras.voucherRow('spp', subtotal, fee) : { html: '', discount: 0 };

    if (!unpaid.length) {
      box.innerHTML = `
        <div class="card text-center">
          <div class="empty-illus mx-auto"><i class="fa-solid fa-champagne-glasses" aria-hidden="true"></i></div>
          <h2 class="font-bold text-lg">Semua tagihan lunas</h2>
          <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">Tidak ada tagihan tersisa untuk semester ${SEMESTER_LABELS[this.semester] || this.semester}.</p>
        </div>`;
      return;
    }

    box.innerHTML = `
      <div class="card">
        <div class="flex items-center justify-between">
          <h2 class="section-title">Ringkasan Pembayaran</h2>
          <span class="badge ${chosen.length ? 'badge-info' : 'badge-muted'}" aria-live="polite">${chosen.length} dipilih</span>
        </div>
        <ul class="mt-4 space-y-2 max-h-52 overflow-y-auto" role="list">
          ${chosen.length ? chosen.map((i) => `<li class="flex justify-between gap-3 text-sm"><span class="text-slate-600 dark:text-slate-300 truncate">${Utils.escape(i.desc)}</span><span class="font-semibold shrink-0">${Utils.rupiah(i.amount)}</span></li>`).join('')
            : '<li class="text-sm text-slate-500 dark:text-slate-400 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3"><i class="fa-regular fa-square-check mr-1.5" aria-hidden="true"></i>Centang tagihan di daftar untuk mulai menghitung total.</li>'}
        </ul>
        <dl class="summary-list mt-3 border-t border-slate-100 dark:border-slate-800 pt-2">
          <div><dt>Subtotal</dt><dd>${Utils.rupiah(subtotal)}</dd></div>
          <div><dt>Biaya Admin</dt><dd>${fee ? Utils.rupiah(fee) : 'Rp0'}</dd></div>
          ${vchB.html}
          <div class="summary-total"><dt>Total</dt><dd aria-live="polite">${Utils.rupiah(subtotal + fee - vchB.discount)}</dd></div>
        </dl>
      </div>
      <div class="card">
        ${chosen.length ? Extras.voucherBox('spp', subtotal, fee) : ''}
        <h2 class="section-title mt-5 mb-4">Metode Pembayaran</h2>
        <div id="spp-methods"></div>
        <button type="button" class="btn btn-primary btn-lg w-full mt-5" id="spp-pay-btn" ${chosen.length ? '' : 'aria-disabled="true"'}><i class="fa-solid fa-lock" aria-hidden="true"></i> Bayar ${chosen.length ? Utils.rupiah(subtotal + fee - vchB.discount) : 'Sekarang'}</button>
      </div>`;

    const methods = document.getElementById('spp-methods');
    // pertahankan pilihan metode saat ringkasan dirender ulang
    const prev = this._method;
    Payment.renderMethods(methods, 'spp-method');
    if (prev) {
      const r = methods.querySelector(`input[name="spp-method"][value="${prev.method}"]`);
      if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
      if (prev.bank) { const b = methods.querySelector(`input[name="spp-method-bank"][value="${prev.bank}"]`); if (b) b.checked = true; }
    }
    methods.addEventListener('change', () => {
      const m = methods.querySelector('input[name="spp-method"]:checked')?.value;
      const b = methods.querySelector('input[name="spp-method-bank"]:checked')?.value;
      this._method = m ? { method: m, bank: b } : null;
    });
    document.getElementById('spp-pay-btn').addEventListener('click', () => this.payNim(methods));
  },

  payNim(methods) {
    const chosen = this.items().filter((i) => this.selected.has(i.code));
    if (!chosen.length) {
      Toast.show('warning', 'Belum ada tagihan dipilih', 'Centang minimal satu tagihan yang ingin dibayar.');
      document.querySelector('#spp-list input[data-code]:not(:disabled)')?.focus();
      return;
    }
    // edge case: tagihan yang sudah lunas tidak bisa dibayar (data dicek ulang)
    if (chosen.some((i) => this.isPaid(i))) { Toast.show('error', 'Ada tagihan yang sudah lunas', 'Muat ulang daftar tagihan.'); return; }
    const sel = Payment.getSelection(methods);
    if (!sel) return;
    const s = this.student();
    const nim = this.nim;
    Payment.checkout({
      category: 'spp',
      title: `Biaya Kuliah — ${chosen.length} tagihan (${this.semester})`,
      customerId: nim,
      customerName: s.name,
      details: [['Program Studi', s.program], ['Semester', SEMESTER_LABELS[this.semester] || this.semester], ...chosen.map((i) => [i.desc, Utils.rupiah(i.amount)])],
      amount: chosen.reduce((a, i) => a + i.amount, 0),
      fee: ADMIN_FEE.spp,
      refs: chosen.map((i) => i.code),
      onSuccess: (tx) => {
        Store.update((st) => { chosen.forEach((i) => { st.paidSpp[i.code] = tx.id; }); });
        this.selected.clear();
        if (this.nim === nim) { this.renderList(); this.renderSummary(); }
      },
    }, sel);
  },

  /* ---------------------------------------------------------------------- */
  /*  Pencarian dengan kode tagihan                                          */
  /* ---------------------------------------------------------------------- */

  /** Cari item tagihan berdasarkan kode di seluruh data mahasiswa. */
  findByCode(code) {
    for (const [nim, s] of Object.entries(sppData)) {
      for (const [sem, list] of Object.entries(s.semesters)) {
        const item = list.find((i) => i.code === code);
        if (item) return { nim, student: s, semester: sem, item };
      }
    }
    return null;
  },

  async lookupCode() {
    const input = document.getElementById('code-input');
    const v = Validators.billCode(input.value);
    setFieldState(input, v);
    if (!v.valid) { input.focus(); Toast.show('error', 'Kode tagihan belum valid', v.message); return; }
    const btn = document.getElementById('code-btn');
    setButtonLoading(btn, true, 'Mengecek...');
    const out = document.getElementById('code-result');
    out.innerHTML = '<div class="card space-y-3"><div class="skeleton h-12 w-full"></div><div class="skeleton h-4 w-2/3"></div><div class="skeleton h-4 w-1/2"></div><div class="skeleton h-24 w-full"></div></div>';
    document.getElementById('code-pay').innerHTML = '';
    await Utils.simulateApi();
    setButtonLoading(btn, false);

    const found = this.findByCode(input.value.trim());
    this.codeItem = found;
    if (!found) {
      out.innerHTML = `<div class="card empty-state !min-h-[220px]"><div class="empty-illus !bg-red-50 !text-red-500 dark:!bg-red-500/10"><i class="fa-solid fa-barcode" aria-hidden="true"></i></div><h2 class="font-bold">Kode tagihan tidak ditemukan</h2><p class="text-sm text-slate-500 dark:text-slate-400 mt-1">Periksa kembali 15 digit kode tagihan Anda.</p></div>`;
      Toast.show('error', 'Kode tidak ditemukan', `Kode ${input.value.trim()} tidak terdaftar.`);
      return;
    }
    this.renderCode();
  },

  /** @param {boolean} silent  true = tanpa toast "sudah lunas" */
  renderCode(silent = false) {
    const { nim, student, semester, item } = this.codeItem;
    const paid = this.isPaid(item);
    document.getElementById('code-result').innerHTML = `
      <div class="card space-y-4">
        <div>
          <p class="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Detail tagihan</p>
          <p class="detail-line" aria-label="Kode ${item.code}, ${item.desc}, semester ${semester}, ${paid ? 'lunas' : 'belum lunas'}">
            ${item.code}<span class="sep">|</span>${Utils.escape(item.type === 'SPP' ? 'SPP ' + (item.desc.match(/Cicilan ke-\d+/) || [''])[0] : 'Tagihan ' + item.type)}<span class="sep">|</span>Semester ${semester}<span class="sep">|</span><span class="${paid ? 'text-emerald-400' : 'text-amber-300'}">${paid ? 'Lunas' : 'Belum Lunas'}</span>
          </p>
        </div>
        <dl class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <div><dt class="text-xs text-slate-500 dark:text-slate-400">Nama Mahasiswa</dt><dd class="font-semibold">${Utils.escape(student.name)}</dd></div>
          <div><dt class="text-xs text-slate-500 dark:text-slate-400">NIM</dt><dd class="font-semibold font-mono">${nim}</dd></div>
          <div><dt class="text-xs text-slate-500 dark:text-slate-400">Program Studi</dt><dd class="font-semibold">${student.program}</dd></div>
          <div><dt class="text-xs text-slate-500 dark:text-slate-400">Semester</dt><dd class="font-semibold">${SEMESTER_LABELS[semester] || semester}</dd></div>
          <div class="sm:col-span-2"><dt class="text-xs text-slate-500 dark:text-slate-400">Deskripsi</dt><dd class="font-semibold">${Utils.escape(item.desc)}</dd></div>
          <div><dt class="text-xs text-slate-500 dark:text-slate-400">Jatuh Tempo</dt><dd class="font-semibold">${Utils.date(item.dueDate, { day: 'numeric', month: 'long', year: 'numeric' })}</dd></div>
          <div><dt class="text-xs text-slate-500 dark:text-slate-400">Jumlah</dt><dd class="font-bold text-lg">${Utils.rupiah(item.amount)}</dd></div>
        </dl>
      </div>`;

    const pay = document.getElementById('code-pay');
    if (paid) {
      pay.innerHTML = `<div class="card text-center"><div class="empty-illus mx-auto"><i class="fa-solid fa-circle-check" aria-hidden="true"></i></div><h2 class="font-bold text-lg">Tagihan sudah lunas</h2><p class="text-sm text-slate-500 dark:text-slate-400 mt-1">Tagihan ini tidak dapat dibayar ulang.</p></div>`;
      if (!silent) Toast.show('warning', 'Tagihan sudah lunas', 'Tagihan ini tidak dapat dibayar ulang.');
      return;
    }
    const total = item.amount + ADMIN_FEE.spp;
    const vchS = Extras.voucherRow('spp', item.amount, ADMIN_FEE.spp);
    pay.innerHTML = `
      <div class="card">
        <dl class="summary-list">
          <div><dt>Tagihan</dt><dd>${Utils.rupiah(item.amount)}</dd></div>
          <div><dt>Biaya Admin</dt><dd>${Utils.rupiah(ADMIN_FEE.spp)}</dd></div>
          ${vchS.html}
          <div class="summary-total"><dt>Total</dt><dd>${Utils.rupiah(total - vchS.discount)}</dd></div>
        </dl>
        ${Extras.voucherBox('spp', item.amount, ADMIN_FEE.spp)}
        <h2 class="section-title mt-5 mb-3">Metode Pembayaran</h2>
        <div id="code-methods"></div>
        <button type="button" class="btn btn-primary btn-lg w-full mt-5" id="code-pay-btn"><i class="fa-solid fa-lock" aria-hidden="true"></i> Bayar ${Utils.rupiah(total - vchS.discount)}</button>
      </div>`;
    const methods = document.getElementById('code-methods');
    Payment.renderMethods(methods, 'code-method');
    document.getElementById('code-pay-btn').addEventListener('click', () => {
      const sel = Payment.getSelection(methods);
      if (!sel) return;
      Payment.checkout({
        category: 'spp',
        title: `Biaya Kuliah — ${item.desc}`,
        customerId: nim,
        customerName: student.name,
        details: [['Kode Tagihan', item.code], ['Semester', SEMESTER_LABELS[semester] || semester], ['Program Studi', student.program]],
        amount: item.amount,
        fee: ADMIN_FEE.spp,
        refs: [item.code],
        onSuccess: (tx) => {
          Store.update((st) => { st.paidSpp[item.code] = tx.id; });
          if (this.codeItem?.item.code === item.code) this.renderCode(true);
          if (this.nim === nim) { this.renderList(); this.renderSummary(); }
        },
      }, sel);
    });
  },
};
