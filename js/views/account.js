/**
 * ============================================================================
 *  Lunasin — views/account.js
 *  Halaman Profil (data akun, preferensi, reset data) dan Bantuan
 *  (FAQ dengan pencarian + tabel data uji coba).
 * ============================================================================
 */
'use strict';

const Account = {
  init() {
    /* ---------- Profil ---------- */
    const form = document.getElementById('profile-form');
    const fields = {
      name: [document.getElementById('p-name'), Validators.name],
      email: [document.getElementById('p-email'), Validators.email],
      phone: [document.getElementById('p-phone'), Validators.phone],
    };
    Object.values(fields).forEach(([input, fn]) => {
      input.addEventListener('input', () => {
        if (input.id === 'p-phone') input.value = input.value.replace(/\D/g, '');
        setFieldState(input, input.value ? fn(input.value) : null, false);
      });
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let firstBad = null;
      Object.values(fields).forEach(([input, fn]) => {
        const r = fn(input.value);
        setFieldState(input, r, false);
        if (!r.valid && !firstBad) firstBad = input;
      });
      if (firstBad) {
        firstBad.focus();
        Toast.show('error', 'Data belum valid', 'Periksa kembali isian yang ditandai merah.');
        return;
      }
      Store.update((s) => {
        s.user = { ...s.user, name: fields.name[0].value.trim(), email: fields.email[0].value.trim(), phone: fields.phone[0].value };
      });
      Toast.show('success', 'Profil disimpan', 'Perubahan data akun berhasil disimpan.');
    });

    /* ---------- Preferensi ---------- */
    document.getElementById('pref-dark').addEventListener('click', () => App.toggleTheme());
    document.getElementById('pref-method').addEventListener('change', (e) => {
      Store.update((s) => { s.defaultMethod = e.target.value; });
      Toast.show('success', 'Preferensi disimpan', e.target.value
        ? `${METHOD_LABELS[e.target.value]} akan terpilih otomatis saat pembayaran.`
        : 'Metode pembayaran tidak dipilih otomatis.');
      // Render ulang pilihan metode pulsa agar mengikuti preferensi baru
      Payment.renderMethods(document.getElementById('pulsa-methods'), 'pulsa-method');
    });

    document.getElementById('reset-app').addEventListener('click', async () => {
      const ok = await Modal.confirm({
        title: 'Reset semua data?',
        icon: 'fa-triangle-exclamation',
        danger: true,
        confirmText: 'Ya, reset data',
        message: 'Semua riwayat, saldo, status lunas tagihan, dan akun di perangkat ini akan dihapus. Tindakan ini tidak dapat dibatalkan.',
      });
      if (!ok) return;
      Store.reset();
      App.setSession(false);
      location.hash = '#/dashboard';
      location.reload();
    });

    /* ---------- Bantuan ---------- */
    this.renderFaq();
    document.getElementById('faq-search').addEventListener('input', Utils.debounce((e) => this.renderFaq(e.target.value), 150));
    this.renderSamples();
  },

  /** Isi form profil dari Store setiap halaman dibuka. */
  renderProfile() {
    const u = Store.state.user || {};
    document.getElementById('p-name').value = u.name || '';
    document.getElementById('p-email').value = u.email || '';
    document.getElementById('p-phone').value = u.phone || '';
    ['p-name', 'p-email', 'p-phone'].forEach((id) => setFieldState(document.getElementById(id), null));
    document.getElementById('profile-tx').textContent = Store.state.transactions.length.toLocaleString('id-ID');
    document.getElementById('profile-joined').textContent = u.joinedAt
      ? new Date(u.joinedAt).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }) : '-';
    document.getElementById('pref-dark').setAttribute('aria-checked', String(document.documentElement.classList.contains('dark')));
    document.getElementById('pref-method').value = Store.state.defaultMethod || '';
  },

  renderFaq(query = '') {
    const q = query.trim().toLowerCase();
    const list = faqs.filter((f) => !q || f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q));
    const box = document.getElementById('faq-list');
    if (!list.length) {
      box.innerHTML = `<p class="text-sm text-slate-500 dark:text-slate-400 py-6 text-center"><i class="fa-solid fa-magnifying-glass mr-1" aria-hidden="true"></i>Tidak ada pertanyaan yang cocok dengan "${Utils.escape(query)}".</p>`;
      return;
    }
    box.innerHTML = list.map((f, i) => `
      <details class="accordion" ${i === 0 && !q ? 'open' : ''}>
        <summary>${Utils.escape(f.q)}<i class="fa-solid fa-chevron-down acc-chevron" aria-hidden="true"></i></summary>
        <p class="pb-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${Utils.escape(f.a)}</p>
      </details>`).join('');
  },

  /** Tabel data uji coba diambil langsung dari data dummy. */
  renderSamples() {
    const rows = [];
    ['pln', 'pdam', 'internet', 'seminar'].forEach((cat) => {
      Object.entries(billData[cat]).forEach(([id, b]) => {
        rows.push([CATEGORIES[cat].short, id, b.name, b.status === 'paid' ? 'Sudah lunas' : (b.penalty ? 'Belum lunas + denda' : 'Belum lunas')]);
      });
    });
    Object.entries(sppData).forEach(([nim, s]) => {
      rows.push(['NIM', nim, s.name, `${s.program}`]);
    });
    rows.push(['Kode Tagihan', '986248962486438', 'Tagihan UTS 20252', 'Belum lunas']);
    rows.push(['NIM', '231011409999', '—', 'Tidak terdaftar (uji error)']);
    document.getElementById('sample-table').innerHTML = `
      <caption class="sr-only">Daftar nomor uji coba</caption>
      <thead><tr><th scope="col">Layanan</th><th scope="col">Nomor</th><th scope="col">Nama</th><th scope="col">Keterangan</th></tr></thead>
      <tbody>${rows.map((r) => `
        <tr>
          <td>${Utils.escape(r[0])}</td>
          <td><button type="button" class="font-mono text-xs text-brand-700 dark:text-brand-300 hover:underline" data-copy="${Utils.escape(r[1])}" aria-label="Salin ${Utils.escape(r[1])}">${Utils.escape(r[1])} <i class="fa-regular fa-copy ml-1" aria-hidden="true"></i></button></td>
          <td>${Utils.escape(r[2])}</td>
          <td class="text-slate-500 dark:text-slate-400">${Utils.escape(r[3])}</td>
        </tr>`).join('')}</tbody>`;
    document.getElementById('sample-table').addEventListener('click', (e) => {
      const b = e.target.closest('[data-copy]');
      if (b) Utils.copy(b.dataset.copy, 'Nomor disalin');
    });
  },
};
