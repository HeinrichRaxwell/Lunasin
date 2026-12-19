/**
 * ============================================================================
 *  Lunasin — payment.js
 *  Modul pembayaran yang dipakai bersama oleh semua kategori:
 *   - Render pilihan metode (Virtual Account, QRIS, Teller/Kasir, Saldo)
 *   - Alur: konfirmasi → proses → instruksi bayar → verifikasi → struk
 *   - Struk: cetak (window.print) & unduh PDF (jsPDF)
 * ============================================================================
 */
'use strict';

const METHOD_LABELS = {
  va: 'Virtual Account',
  qris: 'QRIS',
  teller: 'Teller / Kasir',
  saldo: 'Saldo Lunasin',
};

const STATUS_META = {
  success:   { label: 'Berhasil',     cls: 'badge-success', icon: 'fa-circle-check' },
  cancelled: { label: 'Dibatalkan',   cls: 'badge-muted',   icon: 'fa-ban' },
  expired:   { label: 'Kedaluwarsa',  cls: 'badge-warning', icon: 'fa-clock' },
  failed:    { label: 'Gagal',        cls: 'badge-danger',  icon: 'fa-circle-xmark' },
};

const Payment = {
  qrTimer: null,

  /* ------------------------------------------------------------------------ */
  /*  1. Komponen pilihan metode pembayaran                                    */
  /* ------------------------------------------------------------------------ */

  /**
   * Render pilihan metode pembayaran ke dalam container.
   * @param {HTMLElement} container
   * @param {string} name  nama grup radio (harus unik per halaman)
   */
  renderMethods(container, name) {
    const def = Store.state.defaultMethod;
    const methods = [
      { id: 'va',     icon: 'fa-building-columns', title: 'Virtual Account', desc: 'Transfer via ATM, m-Banking, atau Internet Banking' },
      { id: 'qris',   icon: 'fa-qrcode',           title: 'QRIS',            desc: 'Scan dengan aplikasi e-wallet atau m-Banking apa pun' },
      { id: 'teller', icon: 'fa-cash-register',    title: 'Teller / Kasir',  desc: 'Bayar tunai di kantor pos, minimarket, atau loket' },
      { id: 'saldo',  icon: 'fa-wallet',           title: 'Saldo Lunasin', desc: `Saldo tersedia ${Utils.rupiah(Store.state.balance)}` },
    ];
    container.innerHTML = `
      <fieldset class="space-y-2.5" data-method-group="${name}">
        <legend class="sr-only">Pilih metode pembayaran</legend>
        ${methods.map((m) => `
          <label class="method-card" data-method="${m.id}">
            <input type="radio" name="${name}" value="${m.id}" class="sr-only peer" ${def === m.id ? 'checked' : ''}>
            <span class="method-icon"><i class="fa-solid ${m.icon}" aria-hidden="true"></i></span>
            <span class="flex-1 min-w-0">
              <span class="block font-semibold text-sm">${m.title}${m.id === 'qris' ? `<span class="logo-pill ml-2"><img src="${QRIS_LOGO}" alt="" class="h-3.5"></span>` : ''}</span>
              <span class="block text-xs text-slate-500 dark:text-slate-400 truncate">${m.desc}</span>
            </span>
            <span class="method-check" aria-hidden="true"><i class="fa-solid fa-check"></i></span>
          </label>
          ${m.id === 'va' ? `
          <div class="bank-picker ${def === 'va' ? '' : 'hidden'}" data-bank-picker>
            <p class="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2" id="${name}-bank-label">Pilih bank tujuan</p>
            <div class="grid grid-cols-3 gap-2" role="radiogroup" aria-labelledby="${name}-bank-label">
              ${banks.map((b, i) => `
                <label class="bank-chip">
                  <input type="radio" name="${name}-bank" value="${b.id}" class="sr-only" ${i === 0 ? 'checked' : ''}>
                  <span style="--bank:${b.color}" title="${b.name}"><img src="${b.logo}" alt="${b.name}" loading="lazy" decoding="async"></span>
                </label>`).join('')}
            </div>
          </div>` : ''}`).join('')}
      </fieldset>
      <p class="field-hint is-error hidden mt-2" data-method-error role="alert">
        Pilih metode pembayaran terlebih dahulu.
      </p>`;

    // Tampilkan pilihan bank hanya jika VA dipilih
    container.onchange = (e) => {
      if (e.target.name === name) {
        container.querySelector('[data-bank-picker]').classList.toggle('hidden', e.target.value !== 'va');
        container.querySelector('[data-method-error]').classList.add('hidden');
        container.querySelector('fieldset').classList.remove('is-invalid');
      }
    };
  },

  /** Baca pilihan metode dari container. Null jika belum dipilih (edge case). */
  getSelection(container) {
    const group = container.querySelector('[data-method-group]');
    const name = group.dataset.methodGroup;
    const method = container.querySelector(`input[name="${name}"]:checked`)?.value;
    if (!method) {
      container.querySelector('[data-method-error]').classList.remove('hidden');
      group.classList.add('is-invalid');
      group.querySelector('input').focus();
      Toast.show('warning', 'Metode pembayaran belum dipilih', 'Silakan pilih salah satu metode pembayaran.');
      return null;
    }
    const bank = method === 'va' ? container.querySelector(`input[name="${name}-bank"]:checked`)?.value : null;
    return { method, bank };
  },

  /* ------------------------------------------------------------------------ */
  /*  2. Alur checkout                                                         */
  /* ------------------------------------------------------------------------ */

  /**
   * Mulai proses pembayaran.
   * @param {object} order
   * @param {string} order.category   kode kategori (pln, pdam, spp, pulsa, ...)
   * @param {string} order.title      judul transaksi
   * @param {string} order.customerId nomor pelanggan / NIM / nomor HP
   * @param {string} order.customerName
   * @param {Array<[string,string]>} order.details  rincian untuk struk
   * @param {number} order.amount     total tagihan sebelum admin
   * @param {number} order.fee        biaya admin
   * @param {Function} order.onSuccess  dipanggil setelah transaksi berhasil
   * @param {{method:string, bank:string}} selection
   */
  async checkout(order, selection) {
    const promo = Extras.discountFor(order);          // voucher aktif (bila memenuhi syarat)
    const discount = promo.discount;
    const total = order.amount + order.fee - discount;
    const bank = banks.find((b) => b.id === selection.bank);
    const methodText = selection.method === 'va' ? `${METHOD_LABELS.va} ${bank.name}` : METHOD_LABELS[selection.method];

    // Cek saldo cukup untuk metode Saldo Lunasin
    if (selection.method === 'saldo' && Store.state.balance < total) {
      Toast.show('error', 'Saldo tidak cukup', `Saldo Anda ${Utils.rupiah(Store.state.balance)}, butuh ${Utils.rupiah(total)}. Isi saldo atau pilih metode lain.`, 6000);
      return;
    }

    // a) Konfirmasi ringkasan (dilewati saat membuat ulang QR yang kedaluwarsa)
    const ok = order.skipConfirm || await Modal.confirm({
      title: 'Konfirmasi Pembayaran',
      icon: 'fa-shield-halved',
      confirmText: '<i class="fa-solid fa-lock mr-1.5" aria-hidden="true"></i>Bayar ' + Utils.rupiah(total),
      message: `
        <span class="block rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2 text-sm">
          ${this.row('Layanan', Utils.escape(CATEGORIES[order.category].label))}
          ${this.row('Keterangan', Utils.escape(order.title))}
          ${this.row('No. Pelanggan', Utils.escape(order.customerId))}
          ${this.row('Nama', Utils.escape(order.customerName))}
          ${this.row('Metode', Utils.escape(methodText))}
          <span class="block border-t border-dashed border-slate-200 dark:border-slate-700 my-2"></span>
          ${this.row('Tagihan', Utils.rupiah(order.amount))}
          ${this.row('Biaya Admin', order.fee ? Utils.rupiah(order.fee) : 'Gratis')}
          ${discount ? this.row('Voucher ' + Utils.escape(promo.voucher.code), '<span class="text-emerald-600 dark:text-emerald-400">−' + Utils.rupiah(discount) + '</span>') : ''}
          <span class="flex justify-between font-bold text-base pt-1"><span>Total Bayar</span><span class="text-brand-600 dark:text-brand-400">${Utils.rupiah(total)}</span></span>
        </span>
        <span class="block mt-3 text-xs text-slate-500"><i class="fa-solid fa-circle-info mr-1" aria-hidden="true"></i>Ini adalah transaksi simulasi. Tidak ada uang sungguhan yang ditarik.</span>`,
    });
    if (!ok) return;

    // b) Proses pembuatan kode pembayaran
    const tx = {
      id: Utils.txId(),
      category: order.category,
      title: order.title,
      customerId: order.customerId,
      customerName: order.customerName,
      details: order.details || [],
      amount: order.amount,
      fee: order.fee,
      discount,
      voucher: discount ? promo.voucher.code : null,
      total,
      method: selection.method,
      bank: selection.bank || null,
      paymentCode: null,
      status: 'pending',
      createdAt: new Date().toISOString(),
      refs: order.refs || null,      // referensi item yang dibayar (untuk tandai lunas)
    };

    await Loader.run('Memproses pembayaran...', () => Utils.simulateApi(), 'Menghubungkan ke gateway pembayaran');

    if (selection.method === 'saldo') {
      Store.update((s) => { s.balance -= total; });
      await this.finish(tx, order);
      return;
    }
    if (selection.method === 'va') tx.paymentCode = this.generateVA(bank, order.customerId);
    if (selection.method === 'qris') tx.paymentCode = 'QR' + Utils.randomDigits(12);
    if (selection.method === 'teller') tx.paymentCode = 'LN-' + Utils.randomDigits(4) + '-' + Utils.randomDigits(4) + '-' + Utils.randomDigits(4);

    this.showInstructions(tx, order);
  },

  /** Satu baris label–nilai di ringkasan. */
  row(label, value) {
    return `<span class="flex justify-between gap-4"><span class="text-slate-500 dark:text-slate-400 shrink-0">${label}</span><span class="font-medium text-right break-all">${value}</span></span>`;
  },

  /**
   * Generate nomor Virtual Account unik (16 digit) = prefix bank + 8 digit
   * terakhir nomor pelanggan + digit acak (padding sampai 16 digit).
   */
  generateVA(bank, customerId) {
    const tail = String(customerId).replace(/\D/g, '').slice(-8).padStart(8, '0');
    const base = bank.prefix + tail;
    return (base + Utils.randomDigits(16)).slice(0, 16);
  },

  /* ------------------------------------------------------------------------ */
  /*  3. Instruksi pembayaran per metode                                       */
  /* ------------------------------------------------------------------------ */

  showInstructions(tx, order) {
    let body = '';
    const amountBox = `
      <div class="flex items-center justify-between rounded-xl bg-brand-50 dark:bg-brand-500/10 px-4 py-3">
        <span class="text-sm text-slate-600 dark:text-slate-300">Total pembayaran</span>
        <span class="flex items-center gap-2">
          <strong class="text-lg text-brand-700 dark:text-brand-300">${Utils.rupiah(tx.total)}</strong>
          <button type="button" class="btn-icon btn-icon-sm" data-copy="${tx.total}" aria-label="Salin nominal"><i class="fa-regular fa-copy" aria-hidden="true"></i></button>
        </span>
      </div>`;

    if (tx.method === 'va') {
      const bank = banks.find((b) => b.id === tx.bank);
      const expiry = new Date(Date.now() + 24 * 3600 * 1000);
      body = `
        <div class="space-y-4">
          <div class="rounded-2xl border border-slate-200 dark:border-slate-700 p-5 text-center">
            <span class="inline-flex items-center gap-2.5 text-xs font-semibold">
              <span class="logo-pill !px-2.5 !py-1.5"><img src="${bank.logo}" alt="${bank.name}" class="h-5"></span> Virtual Account ${bank.name}
            </span>
            <p class="mt-3 text-xs text-slate-500 dark:text-slate-400">Nomor Virtual Account</p>
            <p class="mt-1 text-2xl sm:text-3xl font-extrabold tracking-wider font-mono" data-va>${Utils.groupDigits(tx.paymentCode)}</p>
            <button type="button" class="btn btn-soft btn-sm mt-3" data-copy="${tx.paymentCode}"><i class="fa-regular fa-copy" aria-hidden="true"></i> Salin Nomor VA</button>
            <p class="mt-3 text-xs text-slate-500 dark:text-slate-400"><i class="fa-regular fa-clock mr-1" aria-hidden="true"></i>Bayar sebelum <strong>${Utils.dateTime(expiry)}</strong></p>
          </div>
          ${amountBox}
          <div class="space-y-2" data-accordion>
            ${this.vaInstructions(bank, tx.paymentCode).map((g, i) => `
              <details class="accordion" ${i === 0 ? 'open' : ''}>
                <summary><span><i class="fa-solid ${g.icon} mr-2 text-brand-600" aria-hidden="true"></i>${g.title}</span><i class="fa-solid fa-chevron-down acc-chevron" aria-hidden="true"></i></summary>
                <ol class="list-decimal pl-5 space-y-1.5 text-sm text-slate-600 dark:text-slate-300 pb-3 px-1">${g.steps.map((s) => `<li>${s}</li>`).join('')}</ol>
              </details>`).join('')}
          </div>
        </div>`;
    }

    if (tx.method === 'qris') {
      body = `
        <div class="space-y-4 text-center">
          <div class="qris-frame mx-auto">
            <div class="flex flex-col items-center gap-1 pb-3">
              <img src="${QRIS_LOGO}" alt="QRIS" class="h-7">
              <span class="text-[10px] font-semibold text-slate-500">GPN · NMID ID${new Date().toISOString().slice(0, 10).replace(/-/g, '')}${Utils.randomDigits(4)}</span>
            </div>
            <div class="relative">
              <div id="qris-code" class="qris-code" role="img" aria-label="Kode QR pembayaran QRIS senilai ${Utils.rupiah(tx.total)}"></div>
              <div class="qris-expired hidden" data-qr-expired>
                <i class="fa-solid fa-clock-rotate-left text-3xl mb-2" aria-hidden="true"></i>
                <p class="font-bold">QR Kedaluwarsa</p>
              </div>
            </div>
            <p class="mt-2 text-sm font-bold text-slate-900">LUNASIN · ${Utils.escape(CATEGORIES[tx.category].short.toUpperCase())}</p>
          </div>
          ${amountBox}
          <div>
            <p class="text-xs text-slate-500 dark:text-slate-400">Selesaikan pembayaran dalam</p>
            <p class="text-3xl font-extrabold font-mono text-brand-700 dark:text-brand-300 mt-1" data-countdown aria-live="off">05:00</p>
            <div class="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden mt-2 max-w-xs mx-auto"><div class="h-full bg-brand-500 transition-all duration-1000 ease-linear" data-countdown-bar style="width:100%"></div></div>
            <p class="sr-only" data-countdown-sr aria-live="polite"></p>
          </div>
          <ol class="text-left list-decimal pl-5 space-y-1 text-sm text-slate-600 dark:text-slate-300">
            <li>Buka aplikasi e-wallet atau m-Banking yang mendukung QRIS.</li>
            <li>Pilih menu <strong>Scan / Bayar</strong>, arahkan kamera ke kode QR.</li>
            <li>Periksa nama merchant <strong>LUNASIN</strong> dan nominal, lalu konfirmasi.</li>
          </ol>
        </div>`;
    }

    if (tx.method === 'teller') {
      const expiry = new Date(Date.now() + 24 * 3600 * 1000);
      body = `
        <div class="space-y-4">
          <div class="rounded-2xl border-2 border-dashed border-brand-300 dark:border-brand-700 p-5 text-center bg-brand-50/50 dark:bg-brand-500/5">
            <p class="text-xs text-slate-500 dark:text-slate-400">Kode Pembayaran</p>
            <p class="mt-1 text-2xl sm:text-3xl font-extrabold tracking-wider font-mono">${tx.paymentCode}</p>
            <button type="button" class="btn btn-soft btn-sm mt-3" data-copy="${tx.paymentCode}"><i class="fa-regular fa-copy" aria-hidden="true"></i> Salin Kode</button>
            <p class="mt-3 text-xs text-slate-500 dark:text-slate-400"><i class="fa-regular fa-clock mr-1" aria-hidden="true"></i>Berlaku sampai <strong>${Utils.dateTime(expiry)}</strong></p>
          </div>
          ${amountBox}
          <div>
            <h3 class="text-sm font-bold mb-2">Cara bayar di teller / kasir</h3>
            <ol class="list-decimal pl-5 space-y-1 text-sm text-slate-600 dark:text-slate-300">
              <li>Datang ke salah satu lokasi pembayaran di bawah ini.</li>
              <li>Sampaikan ke petugas: <em>"Bayar tagihan Lunasin"</em> dan tunjukkan kode pembayaran.</li>
              <li>Bayar sesuai nominal, lalu simpan bukti dari kasir.</li>
            </ol>
          </div>
          <div>
            <h3 class="text-sm font-bold mb-2">Lokasi pembayaran terdekat</h3>
            <ul class="space-y-2">
              ${tellerLocations.map((l) => `
                <li class="flex gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-3">
                  <span class="icon-chip shrink-0"><i class="fa-solid ${l.icon}" aria-hidden="true"></i></span>
                  <span class="min-w-0">
                    <span class="block text-sm font-semibold">${l.name} <span class="badge badge-muted ml-1">${l.type}</span></span>
                    <span class="block text-xs text-slate-500 dark:text-slate-400 mt-0.5"><i class="fa-solid fa-location-dot mr-1" aria-hidden="true"></i>${l.address}</span>
                    <span class="block text-xs text-slate-500 dark:text-slate-400"><i class="fa-regular fa-clock mr-1" aria-hidden="true"></i>${l.hours}</span>
                  </span>
                </li>`).join('')}
            </ul>
          </div>
        </div>`;
    }

    const titles = { va: 'Transfer ke Virtual Account', qris: 'Scan QRIS untuk Membayar', teller: 'Bayar di Teller / Kasir' };
    let settled = false; // sudah berhasil / dibatalkan / kedaluwarsa?

    const panel = Modal.open({
      title: titles[tx.method],
      icon: { va: 'fa-building-columns', qris: 'fa-qrcode', teller: 'fa-cash-register' }[tx.method],
      size: 'md',
      dismissible: true,
      body,
      footer: `
        <button type="button" class="btn btn-ghost" data-act="cancel">Batalkan</button>
        <button type="button" class="btn btn-primary" data-act="check"><i class="fa-solid fa-rotate" aria-hidden="true"></i> ${tx.method === 'qris' ? 'Saya Sudah Bayar' : 'Cek Status Pembayaran'}</button>`,
      onClose: () => {
        clearInterval(this.qrTimer);
        // Menutup dialog tanpa membayar = transaksi dibatalkan
        if (!settled) { settled = true; this.record(tx, 'cancelled'); Toast.show('info', 'Pembayaran dibatalkan', 'Transaksi dicatat sebagai dibatalkan di Riwayat.'); }
      },
    });

    panel.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => Utils.copy(b.dataset.copy)));

    if (tx.method === 'qris') this.startQris(panel, tx, () => { settled = true; });

    panel.querySelector('[data-act="cancel"]').addEventListener('click', async () => {
      if (settled) { Modal.close(panel); return; } // QR sudah kedaluwarsa → langsung tutup
      const yes = await Modal.confirm({ title: 'Batalkan pembayaran?', message: 'Kode pembayaran akan dinonaktifkan dan transaksi dicatat sebagai dibatalkan.', confirmText: 'Ya, batalkan', danger: true, icon: 'fa-triangle-exclamation' });
      if (yes) Modal.close(panel);
    });

    panel.querySelector('[data-act="check"]').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      if (btn.dataset.regen) { // QR kedaluwarsa → buat ulang
        Modal.close(panel);
        this.checkout({ ...order, skipConfirm: true }, { method: 'qris' });
        return;
      }
      setButtonLoading(btn, true, 'Memverifikasi...');
      await Loader.run('Memproses pembayaran...', () => Utils.simulateApi(1000, 1500), 'Memverifikasi transaksi dengan bank');
      settled = true;
      clearInterval(this.qrTimer);
      Modal.close(panel);
      await this.finish(tx, order);
    });
  },

  /** Instruksi transfer VA per kanal. */
  vaInstructions(bank, va) {
    const v = `<strong class="font-mono">${va}</strong>`;
    return [
      { title: `m-Banking ${bank.name}`, icon: 'fa-mobile-screen-button', steps: [
        `Buka aplikasi m-Banking ${bank.name} dan login.`, 'Pilih menu <strong>Transfer</strong> → <strong>Virtual Account</strong>.',
        `Masukkan nomor VA ${v}.`, 'Periksa nama <strong>LUNASIN</strong> dan nominal tagihan.', 'Masukkan PIN untuk menyelesaikan transaksi.'] },
      { title: `ATM ${bank.name}`, icon: 'fa-credit-card', steps: [
        'Masukkan kartu ATM dan PIN.', 'Pilih <strong>Transaksi Lainnya</strong> → <strong>Transfer</strong> → <strong>Virtual Account</strong>.',
        `Masukkan nomor VA ${v}, lalu tekan <strong>Benar</strong>.`, 'Konfirmasi detail pembayaran dan simpan struk ATM.'] },
      { title: `Internet Banking ${bank.name}`, icon: 'fa-laptop', steps: [
        `Login ke Internet Banking ${bank.name}.`, 'Pilih <strong>Pembayaran</strong> → <strong>Virtual Account</strong>.',
        `Masukkan nomor VA ${v}.`, 'Masukkan token/OTP untuk menyelesaikan transaksi.'] },
    ];
  },

  /** Render kode QR + hitung mundur 5 menit. */
  startQris(panel, tx, onExpire) {
    const box = panel.querySelector('#qris-code');
    // Payload QRIS simulasi (bukan QRIS sungguhan)
    const payload = `00020101021226650014ID.LUNASIN.WWW0118${tx.paymentCode}5204489953033605404${tx.total}5802ID5907LUNASIN6006TANGSEL62${tx.id}6304SIMU`;
    if (typeof QRCode !== 'undefined') {
      try {
        new QRCode(box, { text: payload, width: 208, height: 208, colorDark: '#0f172a', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
      } catch (err) { console.warn('QR gagal dibuat:', err); this.qrFallback(box); }
    } else {
      this.qrFallback(box);
    }

    // Hitung sisa waktu dari tenggat (bukan sekadar decrement) agar tetap
    // akurat walau tab browser sempat tidak aktif.
    const TOTAL = 5 * 60;
    const deadline = Date.now() + TOTAL * 1000;
    let left = TOTAL;
    let warned = false;
    const cd = panel.querySelector('[data-countdown]');
    const bar = panel.querySelector('[data-countdown-bar]');
    const sr = panel.querySelector('[data-countdown-sr]');
    clearInterval(this.qrTimer);
    this.qrTimer = setInterval(() => {
      left = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      const m = String(Math.floor(left / 60)).padStart(2, '0');
      const s = String(left % 60).padStart(2, '0');
      cd.textContent = `${m}:${s}`;
      bar.style.width = `${(left / TOTAL) * 100}%`;
      if (left <= 60 && !warned) { warned = true; bar.classList.replace('bg-brand-500', 'bg-amber-500'); sr.textContent = 'Sisa waktu 1 menit.'; }
      if (left <= 0) {
        clearInterval(this.qrTimer);
        cd.textContent = '00:00';
        cd.classList.add('text-red-600');
        panel.querySelector('[data-qr-expired]').classList.remove('hidden');
        sr.textContent = 'Waktu habis. Kode QR kedaluwarsa.';
        const btn = panel.querySelector('[data-act="check"]');
        btn.dataset.regen = '1';
        btn.innerHTML = '<i class="fa-solid fa-arrows-rotate" aria-hidden="true"></i> Buat QR Baru';
        panel.querySelector('[data-act="cancel"]').textContent = 'Tutup';
        onExpire();
        this.record(tx, 'expired');
        Toast.show('warning', 'QRIS kedaluwarsa', 'Waktu pembayaran 5 menit telah habis. Buat QR baru untuk mencoba lagi.', 6000);
      }
    }, 1000);
  },

  /** Placeholder jika library qrcode.js gagal dimuat (misal offline). */
  qrFallback(box) {
    box.innerHTML = `<div class="w-[208px] h-[208px] grid place-items-center bg-slate-100 text-slate-500 text-xs text-center p-4 rounded-lg">
      <span><i class="fa-solid fa-qrcode text-5xl mb-2 block" aria-hidden="true"></i>QR simulasi (library QR tidak termuat)</span></div>`;
  },

  /* ------------------------------------------------------------------------ */
  /*  4. Penyelesaian & pencatatan transaksi                                   */
  /* ------------------------------------------------------------------------ */

  /** Simpan transaksi dengan status tertentu ke localStorage. */
  record(tx, status) {
    const saved = { ...tx, status, updatedAt: new Date().toISOString() };
    Store.addTransaction(saved);
    Extras.onRecorded(saved);
    return saved;
  },

  /** Transaksi berhasil: simpan, tandai tagihan lunas, tampilkan struk. */
  async finish(tx, order) {
    const saved = this.record(tx, 'success');
    if (typeof order.onSuccess === 'function') order.onSuccess(saved);
    Toast.show('success', 'Pembayaran berhasil!', `${tx.title} — ${Utils.rupiah(tx.total)}`, 5000);
    Receipt.open(saved, true);
  },
};

/* ========================================================================== */
/*  Receipt: struk / bukti pembayaran                                         */
/* ========================================================================== */
const Receipt = {
  /** HTML struk (dipakai di modal dan area cetak). */
  html(tx) {
    const st = STATUS_META[tx.status] || STATUS_META.success;
    const bank = tx.bank ? banks.find((b) => b.id === tx.bank) : null;
    const method = tx.method === 'va' && bank ? `VA ${bank.name}` : METHOD_LABELS[tx.method];
    const ok = tx.status === 'success';
    return `
      <article class="receipt" aria-label="Bukti pembayaran ${tx.id}">
        <header class="text-center">
          <div class="receipt-check ${ok ? '' : 'is-muted'}"><i class="fa-solid ${ok ? 'fa-check' : st.icon}" aria-hidden="true"></i></div>
          <p class="mt-3 text-sm text-slate-500">${ok ? 'Pembayaran Berhasil' : 'Status Transaksi'}</p>
          <p class="text-3xl font-extrabold mt-1">${Utils.rupiah(tx.total)}</p>
          <span class="badge ${st.cls} mt-2"><i class="fa-solid ${st.icon}" aria-hidden="true"></i>${st.label}</span>
        </header>
        <div class="receipt-divider"><span></span></div>
        <dl class="receipt-list">
          <div><dt>No. Transaksi</dt><dd class="font-mono">${tx.id}</dd></div>
          <div><dt>Tanggal</dt><dd>${Utils.dateTime(tx.updatedAt || tx.createdAt)}</dd></div>
          <div><dt>Layanan</dt><dd>${Utils.escape(CATEGORIES[tx.category]?.label || tx.category)}</dd></div>
          <div><dt>Keterangan</dt><dd>${Utils.escape(tx.title)}</dd></div>
          <div><dt>No. Pelanggan</dt><dd class="font-mono">${Utils.escape(tx.customerId)}</dd></div>
          <div><dt>Nama</dt><dd>${Utils.escape(tx.customerName)}</dd></div>
          ${(tx.details || []).map(([k, v]) => `<div><dt>${Utils.escape(k)}</dt><dd>${Utils.escape(v)}</dd></div>`).join('')}
          <div><dt>Metode</dt><dd>${Utils.escape(method)}</dd></div>
          ${tx.paymentCode ? `<div><dt>Kode Bayar</dt><dd class="font-mono">${tx.paymentCode}</dd></div>` : ''}
        </dl>
        <div class="receipt-divider"><span></span></div>
        <dl class="receipt-list">
          <div><dt>Tagihan</dt><dd>${Utils.rupiah(tx.amount)}</dd></div>
          <div><dt>Biaya Admin</dt><dd>${tx.fee ? Utils.rupiah(tx.fee) : 'Gratis'}</dd></div>
          ${tx.discount ? `<div><dt>Voucher ${Utils.escape(tx.voucher || '')}</dt><dd>−${Utils.rupiah(tx.discount)}</dd></div>` : ''}
          <div class="receipt-total"><dt>Total</dt><dd>${Utils.rupiah(tx.total)}</dd></div>
        </dl>
        <footer class="text-center mt-5 text-[11px] text-slate-400 leading-relaxed">
          <p class="font-semibold text-slate-500">Lunasin — Bayar Tagihan Jadi Mudah</p>
          <p>Simpan struk ini sebagai bukti pembayaran yang sah (simulasi).</p>
          <p>Layanan pelanggan: 1500-123 · halo@lunasin.id</p>
        </footer>
      </article>`;
  },

  /** Buka struk di modal. */
  open(tx, celebrate = false) {
    const panel = Modal.open({
      title: 'Bukti Pembayaran',
      icon: 'fa-receipt',
      size: 'sm',
      body: `<div class="${celebrate ? 'receipt-pop' : ''}">${this.html(tx)}</div>`,
      footer: `
        <button type="button" class="btn btn-ghost" data-act="print"><i class="fa-solid fa-print" aria-hidden="true"></i> Cetak</button>
        <button type="button" class="btn btn-primary" data-act="pdf"><i class="fa-solid fa-file-arrow-down" aria-hidden="true"></i> Unduh PDF</button>`,
    });
    panel.querySelector('[data-act="print"]').addEventListener('click', () => this.print(tx));
    panel.querySelector('[data-act="pdf"]').addEventListener('click', () => this.pdf(tx));
  },

  /** Cetak struk memakai window.print() + CSS @media print. */
  print(tx) {
    const area = document.getElementById('print-area');
    area.innerHTML = this.html(tx);
    document.body.classList.add('printing');
    const cleanup = () => { document.body.classList.remove('printing'); area.innerHTML = ''; window.removeEventListener('afterprint', cleanup); };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => { window.print(); setTimeout(cleanup, 500); }, 50);
  },

  /** Unduh struk sebagai PDF menggunakan jsPDF (digambar manual). */
  pdf(tx) {
    const jspdf = window.jspdf;
    if (!jspdf || !jspdf.jsPDF) {
      Toast.show('error', 'PDF tidak tersedia', 'Library jsPDF gagal dimuat. Periksa koneksi internet, atau gunakan tombol Cetak.');
      return;
    }
    // Tinggi kertas menyesuaikan jumlah baris rincian (kertas struk thermal 80 mm)
    const height = 150 + (tx.details || []).length * 6 + (tx.paymentCode ? 5 : 0);
    const doc = new jspdf.jsPDF({ unit: 'mm', format: [80, height] });
    const W = 80; const M = 6; let y = 0;
    const st = STATUS_META[tx.status] || STATUS_META.success;
    const bank = tx.bank ? banks.find((b) => b.id === tx.bank) : null;
    const method = tx.method === 'va' && bank ? `VA ${bank.name}` : METHOD_LABELS[tx.method];

    // Header berwarna
    doc.setFillColor(29, 79, 136); doc.rect(0, 0, W, 24, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
    doc.text('Lunasin', W / 2, 11, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
    doc.text('Bukti Pembayaran Elektronik', W / 2, 17, { align: 'center' });
    y = 33;

    doc.setTextColor(107, 98, 93); doc.setFontSize(8);
    doc.text(tx.status === 'success' ? 'PEMBAYARAN BERHASIL' : `STATUS: ${st.label.toUpperCase()}`, W / 2, y, { align: 'center' });
    y += 8;
    doc.setTextColor(28, 25, 23); doc.setFont('helvetica', 'bold'); doc.setFontSize(17);
    doc.text(Utils.rupiah(tx.total), W / 2, y, { align: 'center' });
    y += 7;

    const dash = () => { doc.setDrawColor(214, 205, 199); doc.setLineDashPattern([1, 1], 0); doc.line(M, y, W - M, y); doc.setLineDashPattern([], 0); y += 5; };
    const line = (k, v, bold = false) => {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(107, 98, 93);
      doc.text(k, M, y);
      doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setTextColor(28, 25, 23); doc.setFontSize(bold ? 9 : 7.5);
      const wrapped = doc.splitTextToSize(String(v), 40);
      doc.text(wrapped, W - M, y, { align: 'right' });
      y += 4.4 * wrapped.length + 0.6;
    };

    dash();
    line('No. Transaksi', tx.id);
    line('Tanggal', Utils.dateTime(tx.updatedAt || tx.createdAt));
    line('Layanan', CATEGORIES[tx.category]?.label || tx.category);
    line('Keterangan', tx.title);
    line('No. Pelanggan', tx.customerId);
    line('Nama', tx.customerName);
    (tx.details || []).forEach(([k, v]) => line(k, v));
    line('Metode', method);
    if (tx.paymentCode) line('Kode Bayar', tx.paymentCode);
    y += 1; dash();
    line('Tagihan', Utils.rupiah(tx.amount));
    line('Biaya Admin', tx.fee ? Utils.rupiah(tx.fee) : 'Gratis');
    if (tx.discount) line('Voucher ' + (tx.voucher || ''), '-' + Utils.rupiah(tx.discount));
    line('TOTAL', Utils.rupiah(tx.total), true);
    y += 2; dash();

    doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(168, 162, 158);
    ['Simpan struk ini sebagai bukti pembayaran (simulasi).', 'Layanan pelanggan: 1500-123 · halo@lunasin.id', `Dicetak ${Utils.dateTime(new Date())}`]
      .forEach((t) => { doc.text(t, W / 2, y, { align: 'center' }); y += 3.6; });

    doc.save(`Struk-Lunasin-${tx.id}.pdf`);
    Toast.show('success', 'PDF diunduh', `Struk-Lunasin-${tx.id}.pdf`);
  },
};
