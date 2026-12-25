/** Kas & tunggakan — tampilan per pekan / bulan / 3 bulan / semester + unduh rekap PDF & Excel (v1.1.0). */
(function () {
  'use strict';
  const { esc, ic, fmt, $, $$, on } = UI;
  const KAT_KELUAR = ['Perlengkapan', 'Kegiatan', 'Konsumsi', 'Kebersihan', 'Sosial', 'Lainnya'];
  const MODE_KEY = 'oc_kas_mode';
  const ambilMode = () => { try { return localStorage.getItem(MODE_KEY) || ''; } catch (e) { return ''; } };
  const simpanMode = m => { try { localStorage.setItem(MODE_KEY, m); } catch (e) { /* abaikan */ } };
  const KATA = { pekan: 'Pekan', bulan: 'Bulan', triwulan: '3 Bulan', semester: 'Semester' };
  const INI = { pekan: 'pekan ini', bulan: 'bulan ini', triwulan: '3 bulan ini', semester: 'semester ini' };

  /** "7–13 Des" atau "30 Nov–6 Des" (tanpa tahun) untuk judul kolom pekan. */
  function tglPekan(senin) {
    const B = UI.BULAN, a = senin.split('-'), b = UI.addDays(senin, 6).split('-');
    return a[1] === b[1] ? +a[2] + '–' + +b[2] + ' ' + B[+b[1] - 1] : +a[2] + ' ' + B[+a[1] - 1] + '–' + +b[2] + ' ' + B[+b[1] - 1];
  }

  async function buktiPayload(file) {
    if (!file) return null;
    if (file.type === 'application/pdf') {
      if (file.size > 5 * 1048576) throw new Error('PDF bukti maksimal 5 MB.');
      return { data: await UI.readAsDataURL(file), mime: 'application/pdf' };
    }
    if (!/^image\//.test(file.type)) throw new Error('Bukti harus berupa gambar (JPG/PNG) atau PDF.');
    const d = await UI.resizeImage(file, 1400, 'image/jpeg', .82);
    if (UI.dataUrlBytes(d) > 5 * 1048576) throw new Error('Gambar bukti terlalu besar.');
    return { data: d, mime: 'image/jpeg' };
  }
  function dropzone(label) { return '<div class="dropzone" data-dz>' + ic('upload') + '<b>' + esc(label) + '</b><div class="small">JPG, PNG, atau PDF · maks. 5 MB</div><input type="file" accept="image/*,application/pdf" data-file></div><div data-fileinfo></div>'; }
  function bindDropzone(m, onFile) {
    const inp = m.$('[data-file]'), info = m.$('[data-fileinfo]'), dz = m.$('[data-dz]');
    ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, () => dz.classList.add('drag')));
    ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, () => dz.classList.remove('drag')));
    inp.addEventListener('change', () => {
      const f = inp.files[0]; onFile(f || null);
      info.innerHTML = f ? '<div class="file-chip mt-sm">' + ic(f.type === 'application/pdf' ? 'file' : 'image') + '<div class="grow" style="flex:1;min-width:0"><b class="small" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(f.name) + '</b><span class="small muted">' + Math.round(f.size / 1024) + ' KB</span></div><button type="button" class="btn btn-ghost btn-icon btn-xs" data-clear aria-label="Hapus">' + ic('x', 'ic-sm') + '</button></div>' : '';
      const c = info.querySelector('[data-clear]'); if (c) c.onclick = () => { inp.value = ''; info.innerHTML = ''; onFile(null); };
    });
  }

  // ---------------------------------------------------------------
  //  FORM PEMBAYARAN / PEMASUKAN
  // ---------------------------------------------------------------
  function formBayar(k, siswaList, pre, done) {
    pre = pre || {};
    const conf = k.pengaturan, satuan = conf.periode === 'bulanan' ? 'bulan' : 'pekan', tung = {};
    k.tunggakan.forEach(t => { tung[t.id_siswa] = t; });
    let file = null, kategori = pre.kategori || 'Iuran';
    const m = UI.modal({
      title: 'Catat Pembayaran', sub: 'Iuran ' + fmt.rp(conf.nominal_iuran) + ' per ' + satuan, size: 'lg',
      body: '<form class="form-stack" novalidate data-f>' +
        '<div class="field"><label>Jenis pemasukan</label><div class="seg" data-kat style="width:100%"><button type="button" style="flex:1" data-v="Iuran" class="' + (kategori === 'Iuran' ? 'on' : '') + '">Iuran kas</button><button type="button" style="flex:1" data-v="Lainnya" class="' + (kategori !== 'Iuran' ? 'on' : '') + '">Pemasukan lain</button></div></div>' +
        '<div class="form-grid"><div class="field"><label>Siswa<span class="req" data-req>*</span></label><select class="select" name="id_siswa">' + UI.siswaOptions(siswaList, pre.id_siswa) + '</select></div>' +
        '<div class="field"><label>Tanggal<span class="req">*</span></label><input class="input" type="date" name="tanggal" value="' + UI.today() + '" max="' + UI.today() + '"></div></div>' +
        '<div class="field" data-periode-box><div class="row between"><label>Periode yang dibayar</label><button type="button" class="link-btn" data-pilih-tunggak>Pilih semua tunggakan</button></div><div class="period-chips" data-periode></div><span class="help">Garis merah = belum dibayar. Garis putus-putus = bayar di muka.</span></div>' +
        '<div class="form-grid"><div class="field"><label>Nominal<span class="req">*</span></label><div class="input-wrap"><span class="input-prefix">Rp</span><input class="input num" name="nominal" inputmode="numeric" placeholder="0"></div><span class="help" data-nom-help></span></div>' +
        '<div class="field"><label>Keterangan</label><input class="input" name="keterangan" maxlength="200" placeholder="Opsional"></div></div>' +
        '<div class="field"><label>Bukti pembayaran (opsional)</label>' + dropzone('Unggah foto atau PDF bukti') + '</div><div data-err></div></form>',
      foot: '<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" data-save>' + ic('check') + 'Simpan Pembayaran</button>'
    });
    const form = m.$('[data-f]'), idem = API.newIdem();
    let dipilih = {};
    const nomInp = $('[name=nominal]', form);
    const fmtNom = v => (Number(String(v).replace(/\D/g, '')) || 0).toLocaleString('id-ID');
    nomInp.addEventListener('input', () => { nomInp.value = nomInp.value.replace(/\D/g, '') ? fmtNom(nomInp.value) : ''; });
    function paintPeriode() {
      const sid = $('[name=id_siswa]', form).value, t = tung[sid], belum = {};
      (t ? t.periode : []).forEach(p => { belum[p] = 1; });
      $('[data-periode]', form).innerHTML = sid ? k.periode_pilihan.map(p => '<button type="button" class="pchip ' + (belum[p.short] ? 'unpaid ' : '') + (p.depan ? 'future ' : '') + (dipilih[p.key] ? 'on' : '') + '" data-p="' + esc(p.key) + '" title="' + esc(p.label) + '">' + (dipilih[p.key] ? ic('check', 'ic-sm') : '') + esc(p.short) + '</button>').join('') : '<span class="small muted">Pilih siswa terlebih dahulu.</span>';
      const n = Object.keys(dipilih).length;
      if (kategori === 'Iuran') { nomInp.value = n ? fmtNom(n * conf.nominal_iuran) : ''; $('[data-nom-help]', form).textContent = n ? n + ' ' + satuan + ' × ' + fmt.rp(conf.nominal_iuran) : (t ? 'Tunggakan: ' + fmt.rp(t.jumlah) + ' (' + t.jumlah_periode + ' ' + satuan + ')' : sid ? 'Siswa ini sudah lunas.' : ''); }
    }
    function pilihTunggakan() { const t = tung[$('[name=id_siswa]', form).value]; dipilih = {}; if (t) k.periode_pilihan.forEach(p => { if (t.periode.indexOf(p.short) > -1) dipilih[p.key] = 1; }); paintPeriode(); }
    function paintKat() {
      $$('[data-kat] button', form).forEach(b => b.classList.toggle('on', b.dataset.v === kategori));
      $('[data-periode-box]', form).classList.toggle('hidden', kategori !== 'Iuran');
      $('[data-req]', form).classList.toggle('hidden', kategori !== 'Iuran');
      if (kategori !== 'Iuran') { $('[data-nom-help]', form).textContent = 'Mis. donasi, sisa kegiatan, dll.'; }
      else paintPeriode();
    }
    on(form, 'click', '[data-kat] button', (e, b) => { kategori = b.dataset.v; dipilih = {}; nomInp.value = ''; paintKat(); });
    $('[name=id_siswa]', form).addEventListener('change', () => { pilihTunggakan(); });
    on(form, 'click', '[data-p]', (e, b) => { const key = b.dataset.p; if (dipilih[key]) delete dipilih[key]; else dipilih[key] = 1; paintPeriode(); });
    on(form, 'click', '[data-pilih-tunggak]', pilihTunggakan);
    bindDropzone(m, f => { file = f; });
    if (pre.id_siswa && pre.periode && pre.periode.length) { dipilih = {}; pre.periode.forEach(key => { if (k.periode_pilihan.some(p => p.key === key)) dipilih[key] = 1; }); }
    else if (pre.id_siswa) pilihTunggakan();
    paintKat();
    m.$('[data-save]').addEventListener('click', async e => {
      const d = UI.formData(form), nominal = Number(String(d.nominal).replace(/\D/g, ''));
      if (kategori === 'Iuran' && !d.id_siswa) return UI.fieldError(form, 'id_siswa', 'Pilih siswa.');
      if (!d.tanggal) return UI.fieldError(form, 'tanggal', 'Isi tanggal.');
      if (!(nominal > 0)) return UI.fieldError(form, 'nominal', 'Nominal harus lebih dari 0.');
      if (kategori === 'Iuran' && !Object.keys(dipilih).length && !(await UI.confirmDlg({ message: 'Belum ada periode yang dipilih. Simpan pembayaran tanpa periode?', okText: 'Simpan' }))) return;
      UI.fieldError(form);
      let bukti = null;
      try { bukti = await buktiPayload(file); } catch (err) { return UI.toast(err.message, 'error'); }
      UI.setBusy(e.currentTarget, true);
      const r = await API.api('kas.save', { trx: { jenis: 'Pemasukan', kategori, id_siswa: d.id_siswa, tanggal: d.tanggal, nominal, keterangan: d.keterangan, periode_dibayar: Object.keys(dipilih) }, bukti, _idem: idem });
      UI.setBusy(e.currentTarget, false);
      if (!r.success) { m.$('[data-err]').innerHTML = '<div class="banner danger">' + ic('alert-circle') + '<div>' + esc(r.message) + '</div></div>'; return; }
      m.close(); UI.toast(r.message); done();
    });
  }
  function formKeluar(k, done) {
    let file = null;
    const m = UI.modal({
      title: 'Catat Pengeluaran', sub: 'Saldo saat ini ' + fmt.rp(k.ringkasan.saldo),
      body: '<form class="form-stack" novalidate data-f><div class="form-grid">' +
        '<div class="field"><label>Tanggal<span class="req">*</span></label><input class="input" type="date" name="tanggal" value="' + UI.today() + '" max="' + UI.today() + '"></div>' +
        '<div class="field"><label>Kategori</label><select class="select" name="kategori">' + KAT_KELUAR.map(x => '<option>' + x + '</option>').join('') + '</select></div>' +
        '<div class="field full"><label>Nominal<span class="req">*</span></label><div class="input-wrap"><span class="input-prefix">Rp</span><input class="input num" name="nominal" inputmode="numeric" placeholder="0"></div></div>' +
        '<div class="field full"><label>Keterangan</label><input class="input" name="keterangan" maxlength="200" placeholder="mis. Beli spidol & penghapus"></div></div>' +
        '<div class="field"><label>Bukti / nota (opsional)</label>' + dropzone('Unggah foto nota atau PDF') + '</div><div data-err></div></form>',
      foot: '<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" data-save>' + ic('check') + 'Simpan Pengeluaran</button>'
    });
    const form = m.$('[data-f]'), idem = API.newIdem(), nom = $('[name=nominal]', form);
    nom.addEventListener('input', () => { const v = nom.value.replace(/\D/g, ''); nom.value = v ? Number(v).toLocaleString('id-ID') : ''; });
    bindDropzone(m, f => { file = f; });
    m.$('[data-save]').addEventListener('click', async e => {
      const d = UI.formData(form), nominal = Number(String(d.nominal).replace(/\D/g, ''));
      if (!(nominal > 0)) return UI.fieldError(form, 'nominal', 'Nominal harus lebih dari 0.');
      if (nominal > k.ringkasan.saldo && !(await UI.confirmDlg({ message: 'Pengeluaran melebihi saldo kas (' + fmt.rp(k.ringkasan.saldo) + '). Tetap simpan?', okText: 'Tetap simpan' }))) return;
      UI.fieldError(form);
      let bukti = null; try { bukti = await buktiPayload(file); } catch (err) { return UI.toast(err.message, 'error'); }
      UI.setBusy(e.currentTarget, true);
      const r = await API.api('kas.save', { trx: { jenis: 'Pengeluaran', kategori: d.kategori, tanggal: d.tanggal, nominal, keterangan: d.keterangan }, bukti, _idem: idem });
      UI.setBusy(e.currentTarget, false);
      if (!r.success) { m.$('[data-err]').innerHTML = '<div class="banner danger">' + ic('alert-circle') + '<div>' + esc(r.message) + '</div></div>'; return; }
      m.close(); UI.toast(r.message); done();
    });
  }
  function formSetting(k, done) {
    const c = k.pengaturan;
    const m = UI.modal({
      title: 'Atur Nominal & Jadwal Iuran', size: 'sm',
      body: '<form class="form-stack" data-f><div class="field"><label>Nominal iuran</label><div class="input-wrap"><span class="input-prefix">Rp</span><input class="input num" name="nominal_iuran" inputmode="numeric" value="' + Number(c.nominal_iuran).toLocaleString('id-ID') + '"></div></div>' +
        '<div class="field"><label>Periode</label><div class="seg" data-per style="width:100%"><button type="button" style="flex:1" data-v="mingguan" class="' + (c.periode === 'mingguan' ? 'on' : '') + '">Mingguan</button><button type="button" style="flex:1" data-v="bulanan" class="' + (c.periode === 'bulanan' ? 'on' : '') + '">Bulanan</button></div></div>' +
        '<div class="field"><label>Mulai ditagih sejak</label><input class="input" type="date" name="tanggal_mulai" value="' + esc(c.tanggal_mulai) + '"></div>' +
        '<div class="banner warn">' + ic('info') + '<div class="small">Mengubah nominal, periode, atau tanggal mulai akan menghitung ulang tunggakan seluruh siswa.</div></div></form>',
      foot: '<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-primary" data-save>Simpan</button>'
    });
    let periode = c.periode;
    on(m.el, 'click', '[data-per] button', (e, b) => { periode = b.dataset.v; m.$$('[data-per] button').forEach(x => x.classList.toggle('on', x === b)); });
    m.$('[data-save]').addEventListener('click', async e => {
      const d = UI.formData(m.$('[data-f]'));
      UI.setBusy(e.currentTarget, true);
      const r = await API.api('kas.setting', { nominal_iuran: Number(String(d.nominal_iuran).replace(/\D/g, '')), periode, tanggal_mulai: d.tanggal_mulai });
      UI.setBusy(e.currentTarget, false);
      if (!r.success) return UI.toast(r.message, 'error');
      m.close(); UI.toast(r.message); done();
    });
  }

  // ---------------------------------------------------------------
  //  UNDUH REKAP (PDF lewat server, Excel dibuat di browser)
  // ---------------------------------------------------------------
  const slug = s => String(s || 'Kelas').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'Kelas';
  function excelRekap(R) {
    const cfg = App.config || {}, I = R.iuran, S = R.ringkasan, sat = R.satuan, kelas = UI.namaKelas(cfg.nama_kelas);
    const kop = [[{ v: 'Rekap Kas ' + kelas, s: 'title' }], [{ v: (cfg.nama_sekolah || cfg.nama_aplikasi || 'Our Class') + (cfg.tahun_ajaran ? ' · TA ' + cfg.tahun_ajaran : ''), s: 'muted' }],
      [{ v: 'Periode: ' + (R.mode === 'pekan' ? R.label : R.label.replace(/\s*\(.*\)$/, '') + ' · ' + KasPeriode.rentangTgl(R.dari, R.sampai)), s: 'muted' }], [{ v: 'Diunduh: ' + fmt.waktu(new Date().toISOString()), s: 'muted' }], []];
    const head = a => a.map(v => ({ v, s: 'head' }));
    const ringkas = kop.concat([head(['Uraian', 'Jumlah']),
      [{ v: 'Saldo awal (' + fmt.tgl(R.dari) + ')', s: 'cell' }, { v: S.saldo_awal, s: 'rp' }],
      [{ v: 'Pemasukan iuran (uang diterima)', s: 'cell' }, { v: S.iuran, s: 'rp' }],
      [{ v: 'Pemasukan lain', s: 'cell' }, { v: S.lain, s: 'rp' }],
      [{ v: 'Pengeluaran', s: 'cell' }, { v: S.pengeluaran, s: 'rp' }],
      [{ v: 'Saldo akhir (' + fmt.tgl(R.sampai) + ')', s: 'bold' }, { v: S.saldo_akhir, s: 'rpBold' }], [],
      head(['Iuran', 'Nilai']),
      [{ v: 'Nominal per ' + sat, s: 'cell' }, { v: R.pengaturan.nominal_iuran, s: 'rp' }],
      [{ v: 'Jumlah ' + sat + ' jatuh tempo', s: 'cell' }, { v: I.wajib, s: 'center' }],
      [{ v: 'Target iuran periode ini', s: 'cell' }, { v: I.target, s: 'rp' }],
      [{ v: 'Sudah dibayar', s: 'cell' }, { v: I.terkumpul, s: 'rp' }],
      [{ v: 'Kekurangan', s: 'cell' }, { v: I.kurang, s: 'rp' }],
      [{ v: 'Persentase terkumpul', s: 'cell' }, I.persen === null ? { v: '-', s: 'center' } : { v: I.persen, s: 'pct' }],
      [{ v: 'Siswa lunas', s: 'cell' }, { v: I.siswa_lunas + ' dari ' + I.jumlah_siswa, s: 'center' }]]);
    if (R.kategori_keluar.length) { ringkas.push([], head(['Pengeluaran per kategori', 'Jumlah'])); R.kategori_keluar.forEach(k => ringkas.push([{ v: k.kategori, s: 'cell' }, { v: k.total, s: 'rp' }])); }
    const P = I.periode;
    const iuran = kop.concat([head(['No', 'NIS', 'Nama'].concat(P.map(p => sat === 'pekan' && p.nomor ? 'Pekan ' + p.nomor + ' (' + tglPekan(p.key) + ')' : p.short), ['Lunas', 'Jatuh tempo', 'Belum', 'Kurang', 'Dibayar periode ini']))]);
    R.siswa.forEach((s, i) => iuran.push([{ v: Number(s.no_absen) || i + 1, s: 'center' }, { v: String(s.nis || ''), s: 'cell' }, { v: s.nama, s: 'cell' }]
      .concat(P.map(p => s.bayar[p.key] ? { v: '✓', s: 'ok' } : p.depan ? { v: '·', s: 'na' } : { v: '✗', s: 'no' }),
        [{ v: s.lunas, s: 'center' }, { v: s.wajib, s: 'center' }, { v: s.belum, s: 'center' }, { v: s.kurang, s: 'rp' }, { v: s.dibayar_rp, s: 'rp' }])));
    iuran.push([{ v: 'Total', s: 'bold' }, { v: '', s: 'bold' }, { v: I.siswa_lunas + ' siswa lunas', s: 'bold' }].concat(P.map(p => ({ v: R.siswa.filter(s => s.bayar[p.key]).length + '/' + R.siswa.length, s: 'bold' })),
      [{ v: '', s: 'bold' }, { v: '', s: 'bold' }, { v: '', s: 'bold' }, { v: I.kurang, s: 'rpBold' }, { v: R.siswa.reduce((a, s) => a + s.dibayar_rp, 0), s: 'rpBold' }]), [], [{ v: '✓ = lunas · ✗ = belum bayar · · = belum jatuh tempo', s: 'muted' }]);
    const pekan = kop.concat([head(['Pekan', 'Tanggal', 'Pemasukan', 'Pengeluaran', 'Lunas iuran'])]);
    R.per_pekan.forEach(w => pekan.push([{ v: w.nomor ? 'Pekan ' + w.nomor : '-', s: 'cell' }, { v: w.label, s: 'cell' }, { v: w.masuk, s: 'rp' }, { v: w.keluar, s: 'rp' }, { v: w.siswa_bayar === null || (w.depan && !w.siswa_bayar) ? '-' : w.siswa_bayar + '/' + I.jumlah_siswa, s: 'center' }]));
    pekan.push([{ v: 'Jumlah', s: 'bold' }, { v: '', s: 'bold' }, { v: S.pemasukan, s: 'rpBold' }, { v: S.pengeluaran, s: 'rpBold' }, { v: '', s: 'bold' }]);
    const trx = kop.concat([head(['Tanggal', 'Jenis', 'Kategori', 'Siswa', 'Jumlah ' + sat, 'Keterangan', 'Pemasukan', 'Pengeluaran', 'Dicatat oleh'])]);
    R.transaksi.forEach(t => { const masuk = t.jenis !== 'Pengeluaran'; trx.push([{ v: t.tanggal, s: 'date' }, { v: t.jenis, s: 'cell' }, { v: t.kategori, s: 'cell' }, { v: t.nama_siswa, s: 'cell' }, { v: t.jumlah_periode || '', s: 'center' }, { v: t.keterangan, s: 'cell' }, { v: masuk ? t.nominal : '', s: 'rp' }, { v: masuk ? '' : t.nominal, s: 'rp' }, { v: t.dicatat_oleh, s: 'cell' }]); });
    trx.push([{ v: 'Jumlah', s: 'bold' }, { v: '', s: 'bold' }, { v: '', s: 'bold' }, { v: '', s: 'bold' }, { v: '', s: 'bold' }, { v: R.transaksi.length + ' transaksi', s: 'bold' }, { v: S.pemasukan, s: 'rpBold' }, { v: S.pengeluaran, s: 'rpBold' }, { v: '', s: 'bold' }]);
    const h = kop.length;
    return XLSXMini.build([
      { name: 'Ringkasan', cols: [40, 20], rows: ringkas, merges: ['A1:B1'] },
      { name: 'Iuran Siswa', cols: [6, 13, 28].concat(P.map(() => 11), [8, 11, 8, 14, 18]), rows: iuran, freeze: { rows: h + 1, cols: 3 }, landscape: true },
      { name: 'Per Pekan', cols: [11, 26, 16, 16, 12], rows: pekan, freeze: { rows: h + 1 } },
      { name: 'Transaksi', cols: [12, 13, 14, 26, 10, 34, 15, 15, 18], rows: trx, freeze: { rows: h + 1 }, landscape: true }
    ]);
  }
  async function unduhExcel(mode, ref, btn) {
    if (btn) UI.setBusy(btn, true, 'Menyusun Excel…');
    const r = await API.api('kas.rekap', { mode, ref });
    if (btn) UI.setBusy(btn, false);
    if (!r.success) { UI.toast(r.message, 'error'); return false; }
    try {
      const nama = 'Rekap-Kas_' + mode + '_' + r.data.dari + '_' + slug((App.config || {}).nama_kelas) + '.xlsx';
      XLSXMini.download(excelRekap(r.data), nama);
      UI.toast('Excel diunduh: ' + nama);
      return true;
    } catch (e) { UI.toast('Excel gagal dibuat: ' + e.message, 'error'); return false; }
  }
  function unduhPdf(mode, ref, btn) { return Pages.laporan.buat('kas', { mode, ref }, btn); }
  /** Dialog pilih periode + format. Dipakai halaman Kas & Laporan. */
  function dialogUnduh(opsi) {
    opsi = opsi || {};
    let mode = opsi.mode || 'pekan', ref = opsi.ref || UI.today();
    const minDate = opsi.minDate || '';
    const m = UI.modal({
      title: 'Unduh Rekap Kas', sub: 'Pilih periode, lalu format berkas.', size: 'sm',
      body: '<div class="form-stack"><div class="field"><label>Rekap per</label><div class="seg seg-full" data-dmode>' + KasPeriode.MODES.map(x => '<button type="button" data-v="' + x[0] + '"' + (x[0] === mode ? ' class="on"' : '') + '>' + x[1] + '</button>').join('') + '</div></div>' +
        '<div class="field"><label for="dl-per">Periode</label><select class="select" id="dl-per" data-dper></select></div>' +
        '<div class="banner info">' + ic('info') + '<div class="small">Berisi ringkasan saldo, iuran per siswa (lunas/belum tiap ' + ((opsi.satuan) || 'pekan') + '), ringkasan per pekan, rincian transaksi, dan pengeluaran per kategori.</div></div></div>',
      foot: '<button class="btn btn-outline" data-close>Batal</button><button class="btn btn-outline" data-xls>' + ic('sheet') + 'Excel (.xlsx)</button><button class="btn btn-primary" data-pdf>' + ic('file') + 'PDF</button>'
    });
    function isiPilihan() {
      const list = KasPeriode.daftar(mode, minDate), cur = KasPeriode.rentang(mode, ref);
      if (!list.some(p => p.dari === cur.dari)) list.unshift(cur);
      m.$('[data-dper]').innerHTML = list.map(p => '<option value="' + p.dari + '"' + (p.dari === cur.dari ? ' selected' : '') + '>' + esc(p.label + (p.berjalan ? ' (berjalan)' : p.akanDatang ? ' (akan datang)' : '')) + '</option>').join('');
    }
    on(m.el, 'click', '[data-dmode] button', (e, b) => { mode = b.dataset.v; m.$$('[data-dmode] button').forEach(x => x.classList.toggle('on', x === b)); isiPilihan(); });
    m.$('[data-dper]').addEventListener('change', e => { ref = e.target.value; });
    m.$('[data-xls]').addEventListener('click', async e => { ref = m.$('[data-dper]').value; if (await unduhExcel(mode, ref, e.currentTarget)) m.close(); });
    m.$('[data-pdf]').addEventListener('click', async e => { ref = m.$('[data-dper]').value; const d = await unduhPdf(mode, ref, e.currentTarget); if (d) m.close(); });
    isiPilihan();
  }
  window.KasRekap = { dialog: dialogUnduh, unduhExcel, unduhPdf, excelRekap };

  // ---------------------------------------------------------------
  //  HALAMAN
  // ---------------------------------------------------------------
  async function render(view, query) {
    let k = null, siswa = [], R = null, rekapErr = '', q = '', qm = '', jf = 'semua', lingkup = 'periode';
    let animOnce = false;
    let tab = query.get('tab') || 'rekap', mode = query.get('mode') || ambilMode() || 'pekan', ref = query.get('ref') || UI.today();
    if (!KATA[mode]) mode = 'pekan';
    if (['rekap', 'tunggakan', 'transaksi', 'statistik'].indexOf(tab) === -1) tab = 'rekap';
    view.innerHTML = App.head('Kas &amp; Tunggakan', 'Memuat…', '', [['Kas']]) + UI.skeleton('list');
    const [rk, rs, rr] = await Promise.all([API.load('kas.get', {}, { maxAge: 15000 }), API.load('siswa.list', {}, { maxAge: 120000 }), API.load('kas.rekap', { mode, ref }, { maxAge: 15000 })]);
    if (!rk.success) { view.innerHTML = App.head('Kas &amp; Tunggakan', '', '', [['Kas']]) + App.errorBox(rk.message, true); $('[data-retry]', view).onclick = () => App.reload(); return; }
    k = rk.data; siswa = rs.success ? rs.data.siswa.filter(s => s.status === 'aktif') : [];
    if (rr.success) R = rr.data; else rekapErr = /Aksi tidak dikenal/.test(rr.message || '') ? 'Backend belum diperbarui ke versi 1.1.0. Tempel Kode.gs terbaru di Apps Script lalu buat versi deployment baru agar rekap per pekan aktif.' : rr.message;
    const thumbs = {}; siswa.forEach(s => { thumbs[s.id] = s.foto_thumb; });
    const c = k.pengaturan, satuan = c.periode === 'bulanan' ? 'bulan' : 'pekan', Rg = k.ringkasan;
    const reload = () => { API.invalidate(); App.reload(); };
    const minDate = [c.tanggal_mulai].concat(k.transaksi.length ? [k.transaksi[k.transaksi.length - 1].tanggal] : []).sort()[0];
    const setUrl = () => history.replaceState(null, '', '#/kas?tab=' + tab + '&mode=' + mode + '&ref=' + (R ? R.dari : ref));

    // ---------- kartu ringkasan per periode ----------
    function statsHtml() {
      if (!R) {
        return '<div class="grid g4 stagger">' + statCard('Saldo Kas Saat Ini', 'wallet', 'ic-green', Rg.saldo, Rg.saldo >= 0 ? 'Sehat & aman' : 'Saldo minus', '') +
          statCard('Pemasukan Bulan Ini', 'in', 'ic-green', Rg.masuk_bulan_ini, fmt.bulan(UI.today().slice(0, 7)), 't-green') + statCard('Pengeluaran Bulan Ini', 'out', 'ic-red', Rg.keluar_bulan_ini, 'Operasional kelas', 't-red') +
          '<div class="card stat"><div class="row between"><span class="t-label">Siswa Menunggak</span><span class="icon-chip sm ic-red">' + ic('alert') + '</span></div><div class="val"><span class="t-metric">' + Rg.siswa_menunggak + '</span><small>siswa</small></div><div class="foot">Total <b class="t-red">' + fmt.rp(Rg.total_tunggakan) + '</b></div></div></div>';
      }
      const S = R.ringkasan, I = R.iuran, kini = R.berjalan ? INI[mode] : KATA[mode].toLowerCase() + ' ini';
      return '<div class="grid g4 stagger">' +
        statCard('Saldo Kas Saat Ini', 'wallet', 'ic-green', Rg.saldo, R.berjalan ? (Rg.saldo >= 0 ? 'Sehat & aman' : 'Saldo minus') : 'Saldo akhir periode: <b>' + fmt.rp(S.saldo_akhir) + '</b>', '', '--deco:var(--success-soft)') +
        statCard('Pemasukan ' + cap(kini), 'in', 'ic-green', S.pemasukan, 'Iuran ' + fmt.rp(S.iuran) + (S.lain ? ' · lain ' + fmt.rp(S.lain) : ''), 't-green') +
        statCard('Pengeluaran ' + cap(kini), 'out', 'ic-red', S.pengeluaran, R.kategori_keluar.length ? esc(R.kategori_keluar[0].kategori) + (R.kategori_keluar.length > 1 ? ' +' + (R.kategori_keluar.length - 1) + ' kategori' : '') : 'Belum ada pengeluaran', 't-red') +
        '<div class="card stat" style="--deco:var(--primary-soft)"><div class="row between"><span class="t-label">Iuran Terkumpul</span><span class="icon-chip sm">' + ic('check-check') + '</span></div><div class="val">' +
        (I.persen === null ? '<span class="t-metric">–</span>' : '<span class="t-metric">' + fmt.pct(I.persen) + '</span>') + '</div><div class="foot">' +
        (I.wajib ? '<b>' + I.siswa_lunas + '</b> dari ' + I.jumlah_siswa + ' siswa lunas' : I.jumlah_siswa ? 'Belum ada ' + satuan + ' jatuh tempo' : 'Belum ada siswa aktif') + '</div></div></div>';
    }
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    function statCard(label, icon, chip, val, foot, cls, style) {
      return '<div class="card stat"' + (style ? ' style="' + style + '"' : '') + '><div class="row between"><span class="t-label">' + esc(label) + '</span><span class="icon-chip sm ' + chip + '">' + ic(icon) + '</span></div><div class="val"><span class="t-metric ' + (cls || '') + '" data-count="' + val + '" data-fmt="rp">' + fmt.rp(val) + '</span></div><div class="foot">' + foot + '</div></div>';
    }
    function realisasiHtml() {
      if (!R) return '';
      const I = R.iuran;
      const pct = I.target ? Math.min(100, Math.round(I.terkumpul / I.target * 100)) : 0;
      return '<div class="card"><div class="row between wrap gap-sm"><span class="t-over">Realisasi iuran · ' + esc(R.label) + '</span><span class="small muted">' + (I.target ? 'Target ' + fmt.rp(I.target) + ' (' + I.wajib + ' ' + satuan + ' × ' + I.jumlah_siswa + ' siswa)' : '') + '</span></div>' +
        (I.target ? '<div class="progress lg mt-sm" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="Iuran terkumpul"><i data-w="' + pct + '%" style="width:0;background:var(--primary)"></i></div>' +
          '<div class="legend mt-sm"><span><i style="background:var(--primary)"></i>Terkumpul ' + pct + '% (' + fmt.rp(I.terkumpul) + ')</span><span><i style="background:var(--surface-muted);border:1px solid var(--border)"></i>Belum dibayar (' + fmt.rp(I.kurang) + ')</span>' +
          (Rg.siswa_menunggak ? '<button type="button" class="link-btn" data-tab-go="tunggakan">Tunggakan keseluruhan: ' + Rg.siswa_menunggak + ' siswa · ' + fmt.rp(Rg.total_tunggakan) + '</button>' : '') + '</div>'
          : '<p class="small muted mt-sm">' + (R.akan_datang ? 'Periode ini belum berjalan. Pembayaran di muka tetap tercatat di tabel iuran.' : I.jumlah_siswa ? 'Tidak ada ' + satuan + ' iuran yang jatuh tempo pada periode ini.' : 'Tambahkan siswa di menu Siswa agar iuran bisa dihitung.') + '</p>') + '</div>';
    }
    function periodeBar() {
      const rg = R ? R : KasPeriode.rentang(mode, ref), berjalan = R ? R.berjalan : rg.berjalan;
      const nextOk = R ? R.sesudah <= addMonths() : true;
      return '<div class="card pbar-card"><div class="pbar"><div class="seg" data-mode role="group" aria-label="Rekap per">' + KasPeriode.MODES.map(x => '<button type="button" data-v="' + x[0] + '"' + (x[0] === mode ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + x[1] + '</button>').join('') + '</div>' +
        '<div class="pnav"><button type="button" class="btn btn-outline btn-icon" data-nav="prev" aria-label="Periode sebelumnya">' + ic('chev-l') + '</button>' +
        '<div class="plabel"><b data-plabel>' + esc(R ? R.label : rg.label) + '</b><span>' + (berjalan ? 'Periode berjalan' : R && R.akan_datang ? 'Akan datang' : esc(fmt.tgl(rg.dari) + ' – ' + fmt.tgl(rg.sampai))) + '</span></div>' +
        '<button type="button" class="btn btn-outline btn-icon" data-nav="next" aria-label="Periode berikutnya"' + (nextOk ? '' : ' disabled') + '>' + ic('chev-r') + '</button></div>' +
        (berjalan ? '' : '<button type="button" class="btn btn-ghost btn-sm" data-nav="now">' + ic('history') + 'Ke ' + INI[mode] + '</button>') + '</div></div>';
    }
    const addMonths = () => UI.addDays(UI.today(), 62);

    // ---------- tab: rekap iuran (centang per pekan) ----------
    function cell(s, p) {
      const paid = !!s.bayar[p.key];
      if (paid && p.depan) return '<span class="mxc pre" title="' + esc(p.label) + ' · dibayar di muka">' + ic('check') + '</span>';
      if (paid) return '<span class="mxc ok" title="' + esc(p.label) + ' · lunas">' + ic('check') + '</span>';
      if (p.depan) return '<span class="mxc na" title="' + esc(p.label) + ' · belum jatuh tempo">·</span>';
      return '<button type="button" class="mxc no" data-bayar="' + esc(s.id) + '" data-per="' + esc(p.key) + '" title="' + esc(p.label) + ' · belum bayar — klik untuk catat" aria-label="Catat bayar ' + esc(s.nama) + ' ' + esc(p.label) + '">' + ic('x') + '</button>';
    }
    function rekapHtml() {
      if (!R) return '<div class="banner warn">' + ic('alert') + '<div>' + esc(rekapErr || 'Rekap belum tersedia.') + '</div></div>';
      const P = R.iuran.periode, qq = qm.toLowerCase();
      if (!R.siswa.length) return UI.empty('Belum ada siswa aktif', 'Tambahkan siswa di menu Siswa untuk mulai mencatat iuran.');
      if (!P.length) return '<div class="banner info">' + ic('info') + '<div>Tidak ada ' + satuan + ' iuran pada periode ini (iuran mulai ' + esc(fmt.tgl(c.tanggal_mulai)) + ').</div></div>';
      const list = R.siswa.filter(s => !qq || s.nama.toLowerCase().indexOf(qq) > -1 || String(s.nis).indexOf(qq) > -1);
      const tools = '<div class="toolbar mb"><div class="input-wrap">' + ic('search') + '<input class="input" type="search" data-qm placeholder="Cari siswa / NIS…" value="' + esc(qm) + '" aria-label="Cari siswa"></div>' +
        '<div class="mx-legend"><span><i class="lg ok"></i>Lunas</span><span><i class="lg no"></i>Belum bayar</span><span><i class="lg na"></i>Belum jatuh tempo</span>' + (P.some(p => p.depan) ? '<span><i class="lg pre"></i>Dibayar di muka</span>' : '') + '</div>' +
        '<div class="row gap-sm ml-auto"><button class="btn btn-outline btn-sm" data-dl="xls">' + ic('sheet') + 'Excel</button><button class="btn btn-outline btn-sm" data-dl="pdf">' + ic('file') + 'PDF</button></div></div>';
      const th = P.map(p => '<th scope="col" title="' + esc(p.label) + '">' + (satuan === 'pekan' && p.nomor ? 'Pekan ' + p.nomor + '<small>' + esc(tglPekan(p.key)) + '</small>' : esc(p.short)) + '</th>').join('');
      const table = '<div class="kas-mx-wrap"><table class="kas-mx"><thead><tr><th scope="col" class="no">No</th><th scope="col" class="nm">Nama siswa</th>' + th + '<th scope="col">Lunas</th><th scope="col" class="r">Kurang</th></tr></thead><tbody>' +
        list.map((s, i) => '<tr><td class="no">' + esc(s.no_absen || i + 1) + '</td><td class="nm"><a href="#/siswa/' + esc(s.id) + '">' + esc(s.nama) + '</a></td>' + P.map(p => '<td>' + cell(s, p) + '</td>').join('') +
          '<td><span class="badge ' + (!s.wajib ? 'b-outline' : s.belum ? 'b-red' : 'b-green') + '">' + s.lunas + '/' + s.wajib + '</span></td><td class="r num ' + (s.kurang ? 't-red' : 'muted') + '">' + (s.kurang ? fmt.rp(s.kurang) : '–') + '</td></tr>').join('') +
        '</tbody><tfoot><tr><td></td><td class="nm"><b>' + R.iuran.siswa_lunas + ' dari ' + R.siswa.length + ' lunas</b></td>' + P.map(p => '<td class="small muted">' + R.siswa.filter(s => s.bayar[p.key]).length + '/' + R.siswa.length + '</td>').join('') + '<td></td><td class="r num t-red"><b>' + (R.iuran.kurang ? fmt.rp(R.iuran.kurang) : '–') + '</b></td></tr></tfoot></table></div>';
      const cards = '<div class="mx-cards">' + list.map(s => '<div class="mx-card"><div class="row gap-sm">' + UI.avatar(s.nama, thumbs[s.id]) + '<div class="grow" style="min-width:0"><a class="ttl" href="#/siswa/' + esc(s.id) + '">' + esc(s.nama) + '</a><div class="sub">' + (s.wajib ? s.lunas + ' dari ' + s.wajib + ' ' + satuan + ' lunas' : 'Belum jatuh tempo') + (s.di_muka ? ' · ' + s.di_muka + ' di muka' : '') + '</div></div>' +
        '<span class="badge ' + (!s.wajib ? 'b-outline' : s.belum ? 'b-red' : 'b-green') + '">' + (s.belum ? fmt.rp(s.kurang) : s.wajib ? 'Lunas' : '–') + '</span></div>' +
        '<div class="mx-dots" aria-hidden="true">' + P.map(p => '<i class="' + (s.bayar[p.key] ? (p.depan ? 'pre' : 'ok') : p.depan ? 'na' : 'no') + '" title="' + esc(p.short) + '"></i>').join('') + '</div>' +
        (s.belum ? '<button class="btn btn-primary btn-sm btn-block" data-bayar="' + esc(s.id) + '">' + ic('check', 'ic-sm') + 'Catat Bayar</button>' : '') + '</div>').join('') + '</div>';
      const perPekan = R.per_pekan.length > 1 ? '<div class="divider"></div><div class="card-title mb">Ringkasan per pekan</div><div class="table-wrap"><table class="table"><thead><tr><th>Pekan</th><th>Tanggal</th><th class="r">Pemasukan</th><th class="r">Pengeluaran</th>' + (satuan === 'pekan' ? '<th>Lunas iuran</th>' : '') + '</tr></thead><tbody>' +
        R.per_pekan.map(w => '<tr><td>' + (w.nomor ? '<b>Pekan ' + w.nomor + '</b>' : '<span class="muted">–</span>') + '</td><td>' + esc(w.label) + '</td><td class="r num t-green">' + fmt.rp(w.masuk) + '</td><td class="r num t-red">' + fmt.rp(w.keluar) + '</td>' +
          (satuan === 'pekan' ? '<td>' + (w.siswa_bayar === null || (w.depan && !w.siswa_bayar) ? '<span class="muted">–</span>' : '<div class="bar-inline"><div class="progress"><i style="width:' + Math.round(w.siswa_bayar / Math.max(1, R.iuran.jumlah_siswa) * 100) + '%"></i></div><span class="small num">' + w.siswa_bayar + '/' + R.iuran.jumlah_siswa + '</span></div>') + '</td>' : '') + '</tr>').join('') + '</tbody></table></div>' : '';
      return tools + table + cards + (list.length ? '' : UI.empty('Tidak ada yang cocok', '')) + perPekan;
    }
    // ---------- tab: tunggakan (keseluruhan) ----------
    function tunggakanHtml() {
      const qq = q.toLowerCase(), list = k.tunggakan.filter(t => !qq || t.nama.toLowerCase().indexOf(qq) > -1 || String(t.nis).indexOf(qq) > -1);
      if (!k.tunggakan.length) return '<div class="banner ok">' + ic('check-circle') + '<div><b>Semua siswa lunas.</b> Tidak ada tunggakan sampai periode berjalan.</div></div>';
      return '<p class="small muted mb">Tunggakan dihitung sejak iuran dimulai (' + esc(fmt.tgl(c.tanggal_mulai)) + ') sampai ' + satuan + ' berjalan.</p><div class="toolbar mb"><div class="input-wrap">' + ic('search') + '<input class="input" type="search" data-q placeholder="Cari siswa / NIS…" value="' + esc(q) + '"></div><button class="btn btn-outline" data-salin-semua>' + ic('copy') + 'Salin daftar penagihan</button></div>' +
        '<div class="list">' + list.map((t, i) => '<div class="li" style="' + (i === 0 && !q ? 'border:1.5px solid #FCA5A5;box-shadow:0 6px 18px -12px rgba(220,38,38,.45);' : '') + 'flex-wrap:wrap">' + UI.avatar(t.nama, thumbs[t.id_siswa]) +
          '<div class="grow"><div class="row gap-sm"><a class="ttl" href="#/siswa/' + esc(t.id_siswa) + '" style="color:var(--text)">' + esc(t.nama) + '</a><span class="badge b-red">' + t.jumlah_periode + ' ' + satuan + '</span></div><div class="sub">NIS: ' + esc(t.nis) + (t.no_absen ? ' · Absen ' + esc(t.no_absen) : '') + '</div>' +
          '<div class="period-chips mt-sm">' + t.periode.slice(0, 8).map(p => '<span class="badge b-outline">' + esc(p) + '</span>').join('') + (t.periode.length > 8 ? '<span class="badge b-outline">+' + (t.periode.length - 8) + '</span>' : '') + '</div></div>' +
          '<div style="text-align:right"><div class="small muted">Tunggakan</div><div class="t-h3 t-red num">' + fmt.rp(t.jumlah) + '</div><div class="row gap-sm mt-sm" style="justify-content:flex-end"><button class="btn btn-outline btn-xs" data-salin="' + esc(t.id_siswa) + '">' + ic('copy', 'ic-sm') + 'Salin Pengingat</button><button class="btn btn-primary btn-xs" data-bayar="' + esc(t.id_siswa) + '">' + ic('check', 'ic-sm') + 'Catat Bayar</button></div></div></div>').join('') + '</div>' +
        (list.length ? '' : UI.empty('Tidak ada yang cocok', ''));
    }
    // ---------- tab: transaksi ----------
    function trxList() { return k.transaksi.filter(t => (lingkup === 'semua' || !R || (t.tanggal >= R.dari && t.tanggal <= R.sampai)) && (jf === 'semua' || t.jenis === jf)); }
    function trxHtml() {
      const list = trxList();
      return '<div class="toolbar mb"><div class="seg" data-lingkup><button type="button" data-v="periode"' + (lingkup === 'periode' ? ' class="on"' : '') + '>' + esc(R ? R.label : 'Periode ini') + '</button><button type="button" data-v="semua"' + (lingkup === 'semua' ? ' class="on"' : '') + '>Semua waktu</button></div>' +
        '<div class="chips">' + [['semua', 'Semua'], ['Pemasukan', 'Pemasukan'], ['Pengeluaran', 'Pengeluaran']].map(x => '<button class="chip' + (jf === x[0] ? ' on' : '') + '" data-jf="' + x[0] + '">' + x[1] + '</button>').join('') + '</div></div>' +
        (list.length ? list.map(t => {
          const masuk = t.jenis !== 'Pengeluaran', per = t.periode_dibayar ? String(t.periode_dibayar).split(',').length : 0;
          return '<div class="trx"><span class="io ' + (masuk ? 'in' : 'out') + '">' + ic(masuk ? 'in' : 'out') + '</span><div class="grow"><div class="ttl">' + esc(masuk ? (t.nama_siswa || t.kategori) : (t.keterangan || t.kategori)) + ' ' + (per ? '<span class="badge b-green">' + per + ' ' + satuan + '</span>' : '<span class="badge b-outline">' + esc(t.kategori) + '</span>') + '</div>' +
            '<div class="sub">' + esc(fmt.tgl(t.tanggal)) + ' · dicatat ' + esc(t.dicatat_oleh || '-') + (masuk && t.keterangan ? ' · ' + esc(t.keterangan) : '') + '</div></div>' +
            (t.bukti_file_id ? '<button class="btn btn-ghost btn-icon btn-xs" data-file="' + esc(t.bukti_file_id) + '" title="Lihat bukti" aria-label="Lihat bukti">' + ic('clip', 'ic-sm') + '</button>' : '') +
            '<span class="amt ' + (masuk ? 't-green' : 't-red') + '">' + (masuk ? '+' : '−') + fmt.rp(t.nominal) + '</span><button class="btn btn-ghost btn-icon btn-xs" data-tmore="' + esc(t.id) + '" aria-label="Lainnya">' + ic('more', 'ic-sm') + '</button></div>';
        }).join('') : UI.empty('Belum ada transaksi', lingkup === 'periode' ? 'Tidak ada transaksi pada ' + (R ? R.label : 'periode ini') + '.' : 'Catat pembayaran iuran atau pengeluaran kelas.'));
    }
    // ---------- tab: statistik ----------
    function statHtml() {
      const top = k.tunggakan.slice(0, 10), max = top.length ? top[0].jumlah : 1;
      const tren = R && R.tren.length ? R.tren : k.statistik.map(b => ({ label: b.label, masuk: b.masuk, keluar: b.keluar }));
      const judul = R && R.tren.length ? R.tren.length + ' ' + KasPeriode.nama(mode) + ' terakhir' : '6 bulan';
      return '<div class="grid g2"><div><div class="card-title mb">Pemasukan vs pengeluaran (' + esc(judul) + ')</div>' + UI.groupBars(tren.map(b => ({ label: b.label, a: b.masuk, b: b.keluar })), { la: 'Pemasukan', lb: 'Pengeluaran', label: 'Pemasukan dan pengeluaran per periode' }) +
        '<div class="legend mt-sm"><span><i style="background:var(--primary)"></i>Pemasukan</span><span><i style="background:#94A3B8"></i>Pengeluaran</span></div></div>' +
        '<div><div class="card-title mb">Tunggakan per siswa</div>' + (top.length ? '<div class="hbars">' + top.map(t => '<div class="hbar"><span class="nm">' + esc(t.nama) + '</span><div class="progress"><i data-w="' + Math.round(t.jumlah / max * 100) + '%" style="width:0;background:var(--danger)"></i></div><b class="num small">' + fmt.rp(t.jumlah) + '</b></div>').join('') + '</div>' : '<div class="banner ok">' + ic('check-circle') + '<div>Tidak ada tunggakan.</div></div>') + '</div></div>';
    }
    function tabsHtml() {
      return [['rekap', 'Rekap Iuran', R ? R.iuran.siswa_belum || undefined : undefined], ['tunggakan', 'Tunggakan', k.tunggakan.length], ['transaksi', 'Transaksi', trxList().length], ['statistik', 'Statistik']]
        .map(x => '<button data-tab="' + x[0] + '" class="' + (tab === x[0] ? 'on' : '') + '">' + x[1] + (x[2] !== undefined ? '<span class="count">' + x[2] + '</span>' : '') + '</button>').join('');
    }
    function panel() { const p = $('[data-panel]', view); p.innerHTML = tab === 'rekap' ? rekapHtml() : tab === 'tunggakan' ? tunggakanHtml() : tab === 'transaksi' ? trxHtml() : statHtml(); UI.animate(p); }
    function paintPeriode() {
      $('[data-pbar]', view).innerHTML = periodeBar();
      $('[data-stats]', view).innerHTML = statsHtml() + realisasiHtml();
      $('[data-tabs]', view).innerHTML = tabsHtml();
      if (!animOnce) { animOnce = true; UI.animate($('[data-stats]', view)); }   // ganti periode: angka langsung tampil, tanpa hitung ulang dari 0
      panel();
    }
    async function gantiPeriode(newMode, newRef) {
      mode = newMode; ref = newRef; simpanMode(mode);
      const lbl = $('[data-plabel]', view); if (lbl) lbl.textContent = KasPeriode.rentang(mode, ref).label;
      view.classList.add('is-loading');
      const r = await API.load('kas.rekap', { mode, ref }, { maxAge: 15000 });
      view.classList.remove('is-loading');
      if (r.success) { R = r.data; rekapErr = ''; } else { UI.toast(r.message, 'error'); return; }
      setUrl(); paintPeriode();
    }

    view.innerHTML = App.head('Kas &amp; Tunggakan', esc(UI.namaKelas((App.config || {}).nama_kelas)) + ' · ' + fmt.rp(c.nominal_iuran) + '/' + satuan,
      '<button class="btn btn-primary" data-act="bayar">' + ic('plus-circle') + 'Catat Bayar</button><button class="btn btn-outline" data-act="keluar">' + ic('out') + 'Pengeluaran</button><button class="btn btn-outline" data-act="unduh">' + ic('download') + 'Unduh Rekap</button><button class="btn btn-ghost btn-icon" data-act="atur" title="Atur iuran" aria-label="Atur iuran">' + ic('pengaturan') + '</button>', [['Kas']]) +
      '<div class="stack"><div class="banner info">' + ic('info') + '<div><b>Iuran aktif: ' + fmt.rp(c.nominal_iuran) + ' / ' + satuan + '</b> · mulai ' + esc(fmt.tgl(c.tanggal_mulai)) + (k.periode_berjalan ? ' · periode berjalan: ' + esc(k.periode_berjalan.label) : '') + '</div></div>' +
      (rekapErr ? '<div class="banner warn">' + ic('alert') + '<div>' + esc(rekapErr) + '</div></div>' : '') +
      '<div data-pbar></div><div class="stack" data-stats></div><div class="tabs" data-tabs></div><div class="card" data-panel></div></div>';
    paintPeriode(); setUrl();

    on(view, 'click', '[data-act]', (e, b) => { const a = b.dataset.act; if (a === 'bayar') formBayar(k, siswa, {}, reload); else if (a === 'keluar') formKeluar(k, reload); else if (a === 'unduh') dialogUnduh({ mode, ref: R ? R.dari : ref, minDate, satuan }); else formSetting(k, reload); });
    on(view, 'click', '[data-mode] button', (e, b) => { if (b.dataset.v !== mode) gantiPeriode(b.dataset.v, R && R.berjalan ? UI.today() : (R ? R.dari : ref)); });
    on(view, 'click', '[data-nav]', (e, b) => { const n = b.dataset.nav; if (!R) return; gantiPeriode(mode, n === 'prev' ? R.sebelum : n === 'next' ? R.sesudah : UI.today()); });
    on(view, 'click', '[data-tab]', (e, b) => { tab = b.dataset.tab; $$('[data-tab]', view).forEach(x => x.classList.toggle('on', x === b)); panel(); setUrl(); });
    on(view, 'click', '[data-tab-go]', (e, b) => { tab = b.dataset.tabGo; $$('[data-tab]', view).forEach(x => x.classList.toggle('on', x.dataset.tab === tab)); panel(); setUrl(); });
    on(view, 'click', '[data-dl]', (e, b) => { if (b.dataset.dl === 'xls') unduhExcel(mode, R.dari, b); else unduhPdf(mode, R.dari, b); });
    on(view, 'click', '[data-bayar]', (e, b) => formBayar(k, siswa, { id_siswa: b.dataset.bayar, periode: b.dataset.per ? [b.dataset.per] : null }, reload));
    on(view, 'click', '[data-jf]', (e, b) => { jf = b.dataset.jf; panel(); });
    on(view, 'click', '[data-lingkup] button', (e, b) => { lingkup = b.dataset.v; panel(); $('[data-tabs]', view).innerHTML = tabsHtml(); });
    const keep = (sel, v) => { const i = $(sel, view); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); } };
    on(view, 'input', '[data-q]', UI.debounce((e, t) => { q = t.value; panel(); keep('[data-q]', q); }, 200));
    on(view, 'input', '[data-qm]', UI.debounce((e, t) => { qm = t.value; panel(); keep('[data-qm]', qm); }, 200));
    on(view, 'click', '[data-file]', (e, b) => UI.openFile(b.dataset.file, 'Bukti transaksi'));
    const kelas = UI.namaKelas((App.config || {}).nama_kelas || '');
    const pesan = t => 'Halo, mengingatkan iuran kas ' + kelas + ' atas nama ' + t.nama + ' sebesar ' + fmt.rp(t.jumlah) + ' (' + t.jumlah_periode + ' ' + satuan + ': ' + t.periode.join(', ') + '). Terima kasih.';
    on(view, 'click', '[data-salin]', (e, b) => { const t = k.tunggakan.find(x => x.id_siswa === b.dataset.salin); UI.copyText(pesan(t), 'Pesan pengingat disalin.'); });
    on(view, 'click', '[data-salin-semua]', () => UI.copyText('Daftar tunggakan kas ' + kelas + ' per ' + fmt.tgl(UI.today()) + ':\n' + k.tunggakan.map((t, i) => (i + 1) + '. ' + t.nama + ' — ' + fmt.rp(t.jumlah) + ' (' + t.jumlah_periode + ' ' + satuan + ')').join('\n'), 'Daftar penagihan disalin.'));
    on(view, 'click', '[data-tmore]', (e, b) => {
      const t = k.transaksi.find(x => x.id === b.dataset.tmore);
      UI.popover(b, UI.menuItems([].concat(t.bukti_file_id ? [{ v: 'bukti', label: 'Lihat bukti', icon: 'image' }] : []).concat([{ v: 'arsip', label: 'Arsipkan transaksi', icon: 'archive', danger: true }])), {
        onPick: async v => {
          if (v === 'bukti') return UI.openFile(t.bukti_file_id, 'Bukti transaksi');
          if (!(await UI.confirmDlg({ title: 'Arsipkan transaksi?', message: t.jenis + ' ' + fmt.rp(t.nominal) + ' tanggal ' + fmt.tgl(t.tanggal) + ' akan dikeluarkan dari perhitungan saldo dan tunggakan. Wali kelas dapat memulihkannya dari Arsip.', okText: 'Arsipkan', danger: true }))) return;
          const r = await API.api('kas.archive', { id: t.id }); UI.toast(r.message, r.success ? 'success' : 'error'); if (r.success) reload();
        }
      });
    });
    const aksi = query.get('aksi');
    if (aksi) { setUrl(); if (aksi === 'bayar') formBayar(k, siswa, { id_siswa: query.get('siswa') || '' }, reload); else if (aksi === 'keluar') formKeluar(k, reload); else if (aksi === 'unduh') dialogUnduh({ mode, ref: R ? R.dari : ref, minDate, satuan }); }
  }

  Pages.kas = { title: 'Kas', render: (view, r) => render(view, r.query) };
})();
