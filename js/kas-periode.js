/**
 * Periode rekap kas: per pekan, per bulan, per 3 bulan, per semester.
 * Rumusnya sama persis dengan rentangKas_() di Kode.gs (v1.1.0).
 */
(function () {
  'use strict';
  const { addDays, dow, BULAN, BULAN_P } = UI;
  const MODES = [['pekan', 'Pekan', 'pekan'], ['bulan', 'Bulan', 'bulan'], ['triwulan', '3 Bulan', '3 bulan'], ['semester', 'Semester', 'semester']];
  const JUMLAH = { pekan: 52, bulan: 24, triwulan: 8, semester: 6 };
  const pad = n => (n < 10 ? '0' : '') + n;
  const senin = s => addDays(s, 1 - dow(s));
  const akhirBulan = s => addDays(addDays(s.slice(0, 8) + '01', 32).slice(0, 8) + '01', -1);
  const tgl = s => { const p = s.split('-'); return +p[2] + ' ' + BULAN[+p[1] - 1] + ' ' + p[0]; };
  function rentangTgl(a, b) {
    if (a === b) return tgl(a);
    const pa = a.split('-'), pb = b.split('-');
    if (pa[0] !== pb[0]) return tgl(a) + ' – ' + tgl(b);
    if (pa[1] !== pb[1]) return +pa[2] + ' ' + BULAN[+pa[1] - 1] + ' – ' + tgl(b);
    return +pa[2] + '–' + tgl(b);
  }
  function rentang(mode, ref) {
    if (!JUMLAH[mode]) mode = 'pekan';
    ref = UI.isDate(ref) ? ref : /^\d{4}-\d{2}$/.test(String(ref || '')) ? ref + '-01' : UI.today();
    const y = +ref.slice(0, 4), m = +ref.slice(5, 7);
    let dari, sampai, label;
    if (mode === 'pekan') { dari = senin(ref); sampai = addDays(dari, 6); label = rentangTgl(dari, sampai); }
    else if (mode === 'bulan') { dari = ref.slice(0, 8) + '01'; sampai = akhirBulan(dari); label = BULAN_P[m - 1] + ' ' + y; }
    else if (mode === 'triwulan') {
      const q = Math.floor((m - 1) / 3) * 3 + 1;
      dari = y + '-' + pad(q) + '-01'; sampai = akhirBulan(y + '-' + pad(q + 2) + '-01');
      label = BULAN_P[q - 1] + ' – ' + BULAN_P[q + 1] + ' ' + y;
    } else {
      const ganjil = m >= 7;
      dari = ganjil ? y + '-07-01' : y + '-01-01'; sampai = ganjil ? y + '-12-31' : y + '-06-30';
      label = 'Semester ' + (ganjil ? 'Ganjil ' + y + '/' + (y + 1) + ' (Jul–Des ' : 'Genap ' + (y - 1) + '/' + y + ' (Jan–Jun ') + y + ')';
    }
    const today = UI.today();
    return { mode, dari, sampai, label, sebelum: addDays(dari, -1), sesudah: addDays(sampai, 1), berjalan: dari <= today && today <= sampai, akanDatang: dari > today };
  }
  /** Daftar periode dari yang berjalan mundur ke belakang (terbaru dulu), berhenti sebelum `minDate`. */
  function daftar(mode, minDate) {
    const out = []; let ref = UI.today();
    for (let i = 0; i < JUMLAH[mode]; i++) {
      const r = rentang(mode, ref);
      if (minDate && r.sampai < minDate && out.length) break;
      out.push(r); ref = r.sebelum;
    }
    return out;
  }
  const nama = mode => (MODES.find(x => x[0] === mode) || MODES[0])[2];
  window.KasPeriode = { MODES, rentang, daftar, rentangTgl, nama, senin };
})();
