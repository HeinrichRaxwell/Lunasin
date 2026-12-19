/* ==========================================================================
 *  Lunasin — Halaman Isi Pulsa & Paket Data
 *  - Validasi nomor HP real-time (diawali 08, 10–13 digit)
 *  - Deteksi operator otomatis dari prefix (PREFIX_MAP di data.js)
 *  - Grid operator, nominal pulsa + nominal bebas, paket data per operator
 *  - Preview ringkasan pembelian sebelum bayar
 * ========================================================================== */

const Pulsa = {
  type: 'pulsa',        // 'pulsa' | 'paket'
  provider: null,       // id provider terpilih
  detected: null,       // id provider hasil deteksi prefix
  product: null,        // { kind:'pulsa'|'custom'|'paket', value, price, name, ... }
  tabs: null,
  ready: false,

  init() {
    document.addEventListener('voucher:change', () => { if (document.getElementById('pulsa-preview')) this.renderPreview(); });
    const input = document.getElementById('phone-input');
    const form = document.getElementById('pulsa-form');

    // Nomor HP: buang spasi/tanda hubung, validasi & deteksi operator
    input.addEventListener('input', () => {
      const clean = input.value.replace(/[^\d]/g, '');
      if (clean !== input.value) input.value = clean;
      this.onPhoneChange(true);
    });
    input.addEventListener('blur', () => { if (input.value) this.onPhoneChange(true); });

    renderSampleChips(document.getElementById('phone-samples'), [
      { value: '081234567890', tag: 'Telkomsel' },
      { value: '087812345678', tag: 'XL' },
      { value: '085712345678', tag: 'Indosat' },
      { value: '089612345678', tag: 'Tri' },
      { value: '088812345678', tag: 'Smartfren' },
      { value: '083812345678', tag: 'Axis' },
      { value: '07123456789', tag: 'tidak valid' },
    ], (v) => { input.value = v; this.onPhoneChange(true); input.focus(); });

    this.renderProviders();

    document.getElementById('provider-grid').addEventListener('change', (e) => {
      if (e.target.name !== 'provider') return;
      this.provider = e.target.value;
      document.getElementById('provider-msg').classList.add('hidden');
      // Paket data spesifik operator → reset pilihan paket saat operator berubah
      if (this.product?.kind === 'paket') this.product = null;
      this.renderProducts();
      this.checkMismatch();
      this.renderPreview();
    });

    this.tabs = initTabs(document.getElementById('pulsa-tabs'), (tab) => {
      this.type = tab.dataset.type;
      document.getElementById('pulsa-products').setAttribute('aria-labelledby', tab.id);
      this.product = null;
      this.renderProducts();
      this.renderPreview();
    });

    // Pilihan produk (delegasi)
    const products = document.getElementById('pulsa-products');
    products.addEventListener('change', (e) => {
      if (e.target.name !== 'product') return;
      document.getElementById('product-msg').classList.add('hidden');
      const custom = document.getElementById('custom-nominal');
      if (e.target.value === 'custom') {
        custom?.removeAttribute('disabled');
        custom?.focus();
        this.readCustom(false);
      } else {
        if (custom) { custom.setAttribute('disabled', ''); setFieldState(custom, null); }
        this.product = this.findProduct(e.target.value);
      }
      this.renderPreview();
    });
    products.addEventListener('input', (e) => {
      if (e.target.id !== 'custom-nominal') return;
      const raw = e.target.value.replace(/\D/g, '');
      e.target.value = raw ? Number(raw).toLocaleString('id-ID') : '';
      this.readCustom(true);
      this.renderPreview();
    });

    Payment.renderMethods(document.getElementById('pulsa-methods'), 'pulsa-method');

    form.addEventListener('submit', (e) => { e.preventDefault(); this.pay(); });

    this.renderProducts();
    this.renderPreview();
    this.ready = true;
  },

  /** Dipanggil router. sub = 'paket' membuka tab paket data. */
  render(sub) {
    const want = sub === 'paket' ? 'paket' : 'pulsa';
    if (want !== this.type) this.tabs.select(document.getElementById(want === 'paket' ? 'tab-type-paket' : 'tab-type-pulsa'));
    // Perbarui teks saldo pada kartu metode "Saldo Lunasin"
    const saldo = document.querySelector('#pulsa-methods [data-method="saldo"] .truncate');
    if (saldo) saldo.textContent = `Saldo tersedia ${Utils.rupiah(Store.state.balance)}`;
  },

  phone() { return document.getElementById('phone-input').value.replace(/\D/g, ''); },

  /* ----------------------------- Nomor HP ------------------------------- */

  onPhoneChange(showState) {
    const input = document.getElementById('phone-input');
    const v = this.phone();
    const badge = document.getElementById('phone-provider-badge');
    const res = Validators.phone(v);

    // Deteksi operator cukup dari 4 digit pertama
    const prefix = v.slice(0, 4);
    const detected = v.length >= 4 ? (PREFIX_MAP[prefix] || null) : null;
    let result = res;
    if (v.length >= 4 && v.startsWith('08') && !detected) {
      result = { valid: false, message: `Prefix ${prefix} tidak dikenali sebagai operator seluler Indonesia.` };
    }

    if (!v) setFieldState(input, null);
    else if (showState) setFieldState(input, result.valid ? { valid: true, message: `Nomor valid — ${providers.find((p) => p.id === detected).name}.` } : result);

    if (detected !== this.detected) {
      this.detected = detected;
      Utils.$$('#provider-grid .provider-card').forEach((c) => c.classList.toggle('is-detected', c.dataset.provider === detected));
      if (detected) {
        const p = providers.find((x) => x.id === detected);
        badge.innerHTML = `<span class="badge" style="background:${p.color}1a;color:${p.color}"><span class="w-2 h-2 rounded-full" style="background:${p.color}"></span>${Utils.escape(p.name)}</span>`;
        // Otomatis pilih operator hasil deteksi
        const radio = document.querySelector(`#provider-grid input[value="${detected}"]`);
        if (radio && !radio.checked) {
          radio.checked = true;
          radio.dispatchEvent(new Event('change', { bubbles: true }));
        }
      } else {
        badge.innerHTML = '';
      }
    }
    this.checkMismatch();
    this.renderPreview();
    return result.valid;
  },

  /** Peringatan jika operator yang dipilih manual beda dengan prefix nomor. */
  checkMismatch() {
    const msg = document.getElementById('provider-msg');
    if (this.detected && this.provider && this.detected !== this.provider) {
      const d = providers.find((p) => p.id === this.detected);
      msg.innerHTML = `<i class="fa-solid fa-triangle-exclamation mr-1" aria-hidden="true"></i>Nomor ini terdeteksi sebagai <b>${Utils.escape(d.name)}</b>. Pastikan operator yang dipilih sesuai.`;
      msg.classList.remove('hidden');
      return false;
    }
    if (msg.dataset.kind !== 'required') msg.classList.add('hidden');
    return true;
  },

  /* ----------------------------- Render --------------------------------- */

  renderProviders() {
    document.getElementById('provider-grid').innerHTML = providers.map((p) => `
      <label class="provider-card" data-provider="${p.id}">
        <input type="radio" name="provider" value="${p.id}" class="sr-only">
        <span class="provider-logo" aria-hidden="true"><img src="${p.logo}" alt="" loading="lazy" decoding="async"></span>
        <span class="p-name">${Utils.escape(p.name)}</span>
      </label>`).join('');
  },

  renderProducts() {
    const box = document.getElementById('pulsa-products');
    const selected = this.product;

    if (this.type === 'pulsa') {
      const isCustom = selected?.kind === 'custom';
      box.innerHTML = `
        <fieldset>
          <legend class="sr-only">Pilih nominal pulsa</legend>
          <div class="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
            ${pulsaNominals.map((n) => `
              <label class="nominal-card">
                <input type="radio" name="product" value="p-${n.value}" class="sr-only" ${selected?.kind === 'pulsa' && selected.value === n.value ? 'checked' : ''}>
                <span class="flex items-center justify-between"><span class="text-xs font-semibold text-slate-500 dark:text-slate-400">Pulsa</span><span class="nom-icon" aria-hidden="true"><i class="fa-solid fa-mobile-screen-button"></i></span></span>
                <span class="nom block">${Utils.rupiah(n.value).replace('Rp', 'Rp ')}</span>
                <span class="price block mt-1">Bayar <b class="text-slate-700 dark:text-slate-200">${Utils.rupiah(n.price)}</b></span>
              </label>`).join('')}
            <label class="nominal-card col-span-2 sm:col-span-3 xl:col-span-6">
              <span class="flex items-center gap-3">
                <input type="radio" name="product" value="custom" class="sr-only" ${isCustom ? 'checked' : ''}>
                <span class="icon-chip" style="--c:#3a7fc4"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i></span>
                <span class="flex-1">
                  <span class="block font-bold text-sm">Nominal lain</span>
                  <span class="block text-xs text-slate-500 dark:text-slate-400">Rp5.000 – Rp1.000.000, kelipatan Rp1.000</span>
                </span>
              </span>
              <span class="block mt-3">
                <span class="field-wrap">
                  <span class="field-icon text-sm font-bold" aria-hidden="true">Rp</span>
                  <input id="custom-nominal" type="text" inputmode="numeric" class="field has-icon font-mono" placeholder="Contoh: 75.000" aria-label="Nominal pulsa lain" aria-describedby="custom-nominal-msg" ${isCustom ? '' : 'disabled'} value="${isCustom ? selected.value.toLocaleString('id-ID') : ''}">
                </span>
                <span id="custom-nominal-msg" class="field-hint block" data-hint="Harga termasuk biaya layanan.">Harga termasuk biaya layanan.</span>
              </span>
            </label>
          </div>
        </fieldset>`;
      return;
    }

    // Paket data
    if (!this.provider) {
      box.innerHTML = `
        <div class="empty-state py-8">
          <div class="empty-illus"><i class="fa-solid fa-signal" aria-hidden="true"></i></div>
          <p class="font-semibold">Pilih operator terlebih dahulu</p>
          <p class="text-sm text-slate-500 dark:text-slate-400">Masukkan nomor HP — operator akan terdeteksi otomatis dan paket datanya tampil di sini.</p>
        </div>`;
      return;
    }
    const p = providers.find((x) => x.id === this.provider);
    box.innerHTML = `
      <fieldset>
        <legend class="text-sm text-slate-500 dark:text-slate-400 mb-3">Paket data populer <b class="text-slate-700 dark:text-slate-200">${Utils.escape(p.name)}</b></legend>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          ${dataPackages[p.id].map((pk) => `
            <label class="nominal-card">
              <input type="radio" name="product" value="${pk.id}" class="sr-only" ${selected?.id === pk.id ? 'checked' : ''}>
              <span class="flex items-start justify-between gap-3">
                <span class="flex items-start gap-3">
                <span class="nom-icon shrink-0" aria-hidden="true"><i class="fa-solid fa-wifi"></i></span>
                <span>
                  <span class="block font-bold">${Utils.escape(pk.name)}</span>
                  <span class="block text-sm text-slate-500 dark:text-slate-400 mt-0.5"><i class="fa-solid fa-database mr-1" aria-hidden="true"></i>${Utils.escape(pk.quota)}</span>
                  <span class="block text-sm text-slate-500 dark:text-slate-400"><i class="fa-regular fa-clock mr-1" aria-hidden="true"></i>Masa aktif ${Utils.escape(pk.validity)}</span>
                </span>
                </span>
                ${pk.tag ? `<span class="badge badge-brand shrink-0">${Utils.escape(pk.tag)}</span>` : ''}
              </span>
              <span class="block mt-3 text-lg font-bold tabular text-brand-700 dark:text-brand-300">${Utils.rupiah(pk.price)}</span>
            </label>`).join('')}
        </div>
      </fieldset>`;
  },

  /** Cari produk dari value radio. */
  findProduct(value) {
    if (value.startsWith('p-')) {
      const n = pulsaNominals.find((x) => `p-${x.value}` === value);
      return { kind: 'pulsa', value: n.value, price: n.price, name: `Pulsa ${Utils.rupiah(n.value)}` };
    }
    const pk = (dataPackages[this.provider] || []).find((x) => x.id === value);
    return pk ? { kind: 'paket', ...pk } : null;
  },

  /** Baca input nominal bebas. Harga = nominal + biaya layanan simulasi. */
  readCustom(showState) {
    const input = document.getElementById('custom-nominal');
    const raw = input.value.replace(/\D/g, '');
    const res = Validators.nominal(raw);
    if (showState) setFieldState(input, raw ? res : null, false);
    if (res.valid) {
      const v = Number(raw);
      const price = v < 50000 ? v + 1500 : v + 500;
      this.product = { kind: 'custom', value: v, price, name: `Pulsa ${Utils.rupiah(v)}` };
    } else {
      this.product = { kind: 'custom', value: Number(raw) || 0, price: 0, invalid: true, name: 'Pulsa nominal lain' };
    }
    return res.valid;
  },

  renderPreview() {
    const dl = document.getElementById('pulsa-preview');
    const phone = this.phone();
    const pv = providers.find((p) => p.id === this.provider);
    const pr = this.product && !this.product.invalid ? this.product : null;
    const vch = pr ? Extras.voucherRow(pr.kind === 'paket' ? 'paket' : 'pulsa', pr.price, 0) : { html: '', discount: 0 };
    const row = (k, v, muted) => `<div><dt>${k}</dt><dd class="${muted ? 'text-slate-400 font-normal' : ''}">${v}</dd></div>`;
    dl.innerHTML = `
      ${row('Nomor HP', phone ? `<span class="font-mono">${Utils.escape(phone.replace(/(\d{4})(?=\d)/g, '$1 '))}</span>` : '—', !phone)}
      ${row('Operator', pv ? Utils.escape(pv.name) : '—', !pv)}
      ${row('Produk', pr ? Utils.escape(pr.name) : '—', !pr)}
      ${pr?.kind === 'paket' ? row('Kuota', Utils.escape(pr.quota)) + row('Masa aktif', Utils.escape(pr.validity)) : ''}
      ${row('Biaya admin', 'Gratis')}
      ${vch.html}
      <div class="summary-total"><dt>Total bayar</dt><dd>${pr ? Utils.rupiah(pr.price - vch.discount) : 'Rp0'}</dd></div>`;
    const vbox = document.getElementById('pulsa-voucher');
    if (vbox) vbox.innerHTML = pr ? Extras.voucherBox(pr.kind === 'paket' ? 'paket' : 'pulsa', pr.price, 0) : '';
    MobileBar.update('pulsa', {
      label: pr ? `${pv ? pv.name + ' · ' : ''}${pr.name}` : 'Belum ada pilihan',
      total: pr ? Utils.rupiah(pr.price - vch.discount) : 'Pilih produk dulu',
      target: '#pulsa-methods',
    });
    document.getElementById('pulsa-pay-btn').innerHTML = `<i class="fa-solid fa-lock" aria-hidden="true"></i> ${pr ? 'Bayar ' + Utils.rupiah(pr.price) : 'Bayar Sekarang'}`;
  },

  /* ----------------------------- Bayar ---------------------------------- */

  pay() {
    // Validasi saat submit: nomor → operator → produk → metode
    const input = document.getElementById('phone-input');
    if (!this.onPhoneChange(true)) {
      input.focus();
      Toast.show('error', 'Nomor HP tidak valid', input.getAttribute('aria-invalid') === 'true'
        ? document.getElementById('phone-msg').textContent : 'Periksa kembali nomor HP tujuan.');
      return;
    }
    if (!this.provider) {
      const msg = document.getElementById('provider-msg');
      msg.textContent = 'Pilih operator seluler.';
      msg.classList.remove('hidden');
      return;
    }
    if (!this.checkMismatch()) {
      Toast.show('warning', 'Operator tidak sesuai', 'Operator yang dipilih tidak cocok dengan prefix nomor HP.');
      document.querySelector('#provider-grid input:checked')?.focus();
      return;
    }
    const prodMsg = document.getElementById('product-msg');
    if (!this.product) {
      prodMsg.innerHTML = `<i class="fa-solid fa-circle-exclamation mr-1" aria-hidden="true"></i>Pilih ${this.type === 'paket' ? 'paket data' : 'nominal pulsa'} terlebih dahulu.`;
      prodMsg.classList.remove('hidden');
      Toast.show('warning', 'Produk belum dipilih', `Pilih ${this.type === 'paket' ? 'paket data' : 'nominal pulsa'} yang ingin dibeli.`);
      return;
    }
    if (this.product.kind === 'custom' && !this.readCustom(true)) {
      document.getElementById('custom-nominal').focus();
      Toast.show('error', 'Nominal tidak valid', Validators.nominal(document.getElementById('custom-nominal').value).message);
      return;
    }
    const sel = Payment.getSelection(document.getElementById('pulsa-methods'));
    if (!sel) return;

    const phone = this.phone();
    const pv = providers.find((p) => p.id === this.provider);
    const pr = this.product;
    const isPaket = pr.kind === 'paket';
    const details = [['Operator', pv.name], ['Nomor HP', phone]];
    if (isPaket) details.push(['Paket', pr.name], ['Kuota', pr.quota], ['Masa aktif', pr.validity]);
    else details.push(['Nominal pulsa', Utils.rupiah(pr.value)]);

    Payment.checkout({
      category: isPaket ? 'paket' : 'pulsa',
      title: isPaket ? `Paket ${pv.name} — ${pr.name}` : `Pulsa ${pv.name} ${Utils.rupiah(pr.value)}`,
      customerId: phone,
      customerName: (Store.state.user?.phone === phone ? Store.state.user.name : null) || `Pelanggan ${pv.name}`,
      details,
      amount: pr.price,
      fee: ADMIN_FEE[isPaket ? 'paket' : 'pulsa'],
      onSuccess: () => {
        // Kosongkan pilihan produk agar tidak terbeli dua kali tanpa sengaja
        this.product = null;
        this.renderProducts();
        this.renderPreview();
      },
    }, sel);
  },
};
