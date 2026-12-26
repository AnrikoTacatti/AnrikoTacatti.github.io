// Расчёт и заполнение шаблона Excel. Работает и в браузере, и в Node (для проверки).
(function (g) {
const N = 30, D = 86400000;
const CODES = [['Б','Больничный'],['О','Отпуск'],['ОУ','Учебный отпуск'],['ОР','Отпуск по уходу за ребёнком'],['К','Командировка'],['Г','Государственные обязанности'],['ВУ','Выходной по учёбе'],['А','Неявка с разрешения администрации'],['П','Прогул'],['НН','Невыясненная причина']];
const HOL = {}; // дата -> [выходной при 5-дневке, выходной при 6-дневке]
for (const [d, a, b] of [['2026-11-04',1,1],['2026-12-31',1,1],['2027-01-01',1,1],['2027-01-02',1,1],['2027-01-03',1,1],['2027-01-04',1,1],['2027-01-05',1,1],['2027-01-06',1,1],['2027-01-07',1,1],['2027-01-08',1,1],['2027-02-22',1,0],['2027-02-23',1,1],['2027-03-08',1,1],['2027-05-01',1,1],['2027-05-03',1,0],['2027-05-09',1,1],['2027-05-10',1,1],['2027-06-12',1,1],['2027-06-14',1,0],['2027-11-04',1,1],['2027-11-05',1,0],['2027-12-31',1,1]]) HOL[d] = [a, b];
const WORKSAT = { '2027-02-20': 1 };
const MON = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const MONG = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const WD = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const num = v => { const x = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isFinite(x) && x > 0 ? x : 0; };
const r2 = x => Math.round((x + 1e-9) * 100) / 100;
const col = n => { let s = ''; n++; while (n) { s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; };
const serial = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / D);
const pct = v => Math.round(num(v) * 100) / 10000;

function calendar(ym, week) {
  const [y, m] = ym.split('-').map(Number), last = new Date(Date.UTC(y, m, 0)).getUTCDate(), days = [];
  for (let d = 1; d <= last; d++) {
    const wd = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7, k = `${ym}-${String(d).padStart(2, '0')}`;
    const work = week === 5 && WORKSAT[k] ? 1 : wd >= week ? 0 : HOL[k] && HOL[k][week === 5 ? 0 : 1] ? 0 : 1;
    days.push({ d, wd, work });
  }
  return { y, m, last, days };
}
function spread(total, week) { // равномерно по дням, лишние часы — в начало недели
  const out = [0, 0, 0, 0, 0, 0]; let left = Math.round(num(total) * 2);
  for (let i = 0; i < week; i++) { const p = Math.ceil(left / (week - i) / 2 - 1e-9) * 2; const q = Math.min(left, p); out[i] = q / 2; left -= q; }
  return out;
}
function compute(s) {
  const week = +s.week, cal = calendar(s.ym, week), { y, m, last, days } = cal, norm = days.reduce((a, x) => a + x.work, 0);
  const rk = pct(s.rk), fed = num(s.fed), reg = num(s.reg), kab = num(s.kab), yd = num(s.ydays), school = String(s.school || '');
  const mrot = num(s.mrot[y >= 2027 ? 1 : 0]), sy = m >= 9 ? `${y}/${y + 1}` : `${y - 1}/${y}`;
  const I = { 'Справочник': {}, 'Тарификация': {}, 'Расписание': {}, 'Табель': {}, 'Форма 0504421': {} }, V = { 'Тарификация': {}, 'Расписание': {}, 'Табель': {}, 'Форма 0504421': {} };
  const R = I['Справочник'], Ti = I['Тарификация'], Pi = I['Расписание'], Bi = I['Табель'], Oi = I['Форма 0504421'];
  const T = V['Тарификация'], P = V['Расписание'], B = V['Табель'], O = V['Форма 0504421'];
  Object.assign(R, { B5: school, B6: sy, B7: week, B8: yd, B9: rk, B10: fed, B11: reg, B12: kab, K22: num(s.mrot[0]), K23: num(s.mrot[1]) });
  s.pos.forEach((p, i) => { R['B' + (16 + i)] = num(p[1]); R['C' + (16 + i)] = num(p[2]); });
  s.cat.forEach((p, i) => { R['B' + (26 + i)] = pct(p[1]); });
  const stage = s.st.map(p => [num(p[0]), pct(p[1])]).sort((a, b) => a[0] - b[0]); stage[0][0] = 0;
  stage.forEach((p, i) => { R['A' + (33 + i)] = p[0]; R['B' + (33 + i)] = p[1]; });
  s.sub.forEach((p, i) => { R['B' + (40 + i)] = pct(p[1]); });
  Ti.V2 = serial(y, m, 1); Bi.C3 = m; Bi.C4 = y;
  Oi.AJ1 = num(s.num) || 1; Oi.AJ5 = s.okpo || null; Oi.B6 = s.dept || null;
  T.A1 = school === '' ? '' : `${school} — тарификация на ${sy} учебный год`;
  B.A1 = `${school} — табель учёта рабочего времени`; B.E3 = `${MON[m - 1]} ${y}`;
  O.A1 = `Табель № ${Oi.AJ1}`; O.A3 = `за период с 1 по ${last} ${MONG[m - 1]} ${y} г.`; O.B5 = school; O.B7 = 'первичный';
  const day = k => days[k] || null, fc = k => k < 15 ? 3 + k : 4 + k;
  for (let k = 0; k < 31; k++) { const c = col(4 + k), x = day(k); B[c + 5] = x ? k + 1 : ''; B[c + 6] = x ? WD[x.wd] : ''; B[c + 7] = x ? x.work : 0; }
  const ts = {}, bs = {}, add = (o, k, v) => { o[k] = (o[k] || 0) + (typeof v === 'number' ? v : 0); }, rows = [];
  for (let n = 0; n < N; n++) {
    const t = s.t[n], r = 5 + n, b = 8 + 2 * n, f = 12 + 2 * n, fio = t ? String(t.fio || '').trim() : '', on = !!fio;
    const p = on && s.pos.find(x => x[0] === t.pos), h = on ? t.h.map(num) : [], w = on ? t.w.map(num) : [];
    if (week === 5 && on) w[5] = 0;
    const put = { B: on ? fio : null, C: p ? p[0] : null, D: on && t.subj || null, E: on && t.cat || null, F: on ? num(t.st) : null, G: on ? h[0] : null, H: on ? h[1] : null, I: on ? h[2] : null, J: on && t.kr ? 'Да' : null, K: on && t.kab ? 'Да' : null, L: on && num(t.other) || null };
    for (const c in put) Ti[c + r] = put[c];
    let q = null;
    if (on) {
      const cat = s.cat.find(x => x[0] === t.cat), sub = s.sub.find(x => x[0] === t.subj), yrs = num(t.st), okl = num(p[1]), nh = num(p[2]);
      const M = h[0] + h[1] + h[2], St = nh ? M / nh : 0, Ok = r2(okl * (1 + (cat ? pct(cat[1]) : 0) + stage.filter(x => x[0] <= yrs).pop()[1]));
      const Pay = r2(Ok * St), Q = r2(okl * St * (sub ? pct(sub[1]) : 0)), KR = t.kr ? fed + reg : 0, S = t.kab ? kab : 0, L = num(t.other), RK = r2((Pay + Q + KR + S + L) * rk);
      q = { M, St, Ok, Pay, Q, KR, S, RK, U: Pay + Q + KR + S + L + RK, H: nh && yd ? r2(Ok * (1 + rk) / (nh * yd / week / 12)) : 0, W: r2(mrot * St) }; q.X = Math.max(0, q.W - q.Pay);
    }
    const tv = { M: 'M', N: 'St', O: 'Ok', P: 'Pay', Q: 'Q', R: 'KR', S: 'S', T: 'RK', U: 'U', V: 'H', W: 'W', X: 'X' };
    for (const c in tv) { T[c + r] = q ? q[tv[c]] : ''; if ('MNPQRSTU'.includes(c)) add(ts, c, T[c + r]); }
    const sw = w.reduce((a, x) => a + x, 0);
    'CDEFGH'.split('').forEach((c, i) => { Pi[c + r] = on ? w[i] : null; });
    P['B' + r] = fio; P['I' + r] = on ? sw : ''; P['J' + r] = on ? q.M : ''; P['K' + r] = on ? (Math.abs(sw - q.M) < 0.01 ? 'Совпадает' : 'Не совпадает с нагрузкой') : '';
    const code = Array(31).fill(null);
    if (on) for (const a of (t.abs && t.abs[s.ym]) || []) { const x = Math.max(1, Math.floor(num(a.a))), z = Math.min(last, Math.floor(num(a.b)) || x); for (let k = x; k <= z; k++) if (day(k - 1).work) code[k - 1] = a.c; }
    const zam = on && num((t.zam || {})[s.ym]) || null;
    B['A' + b] = undefined; delete B['A' + b]; B['B' + b] = fio; B['C' + b] = on ? p[0] : '';
    Oi['B' + f] = on && t.no ? String(t.no) : null; O['A' + f] = fio; O['C' + f] = on ? p[0] : '';
    let hrs = 0, cb = 0, co = 0, cx = 0, h1 = 0, h2 = 0, d1 = 0, d2 = 0;
    for (let k = 0; k < 31; k++) {
      const c = col(4 + k), o = col(fc(k)), x = day(k); Bi[c + b] = code[k];
      let v = ''; if (on && x) v = !x.work ? 'В' : code[k] ? 0 : (w[x.wd] || 0);
      B[c + (b + 1)] = v; if (typeof v === 'number') hrs += v;
      if (code[k] === 'Б') cb++; else if (code[k] === 'О') co++; else if (code[k]) cx++;
      const wk = on && x && x.work && !code[k]; O[o + f] = wk ? v : ''; O[o + (f + 1)] = !on || !x ? '' : !x.work ? 'В' : code[k] || 'Ф';
      if (wk) { if (k < 15) { h1 += v; d1++; } else { h2 += v; d2++; } }
    }
    O['S' + f] = on ? h1 : ''; O['S' + (f + 1)] = on ? d1 : ''; O['AJ' + f] = on ? h1 + h2 : ''; O['AJ' + (f + 1)] = on ? d1 + d2 : ''; O['AL' + f] = on ? (zam || 0) : '';
    Bi['AP' + b] = zam; add(bs, 'AP', zam);
    const wd = norm - cb - co - cx, AR = on ? r2(q.U * wd / norm) : 0, AS = on ? r2((zam || 0) * q.H) : 0;
    const bv = on ? { AJ: norm, AK: wd, AL: cb, AM: co, AN: cx, AO: hrs, AQ: q.U, AR, AS, AT: AR + AS, AU: r2(Math.max(0, mrot * q.St - q.Pay) * wd / norm) } : {};
    for (const c of ['AJ','AK','AL','AM','AN','AO','AQ','AR','AS','AT','AU']) { B[c + b] = on ? bv[c] : ''; if (['AO','AQ','AR','AS','AT','AU'].includes(c)) add(bs, c, B[c + b]); }
    if (on) rows.push({ n, fio, st: q.St, month: q.U, norm, days: wd, hours: hrs, pay: bv.AT, lack: bv.AU, load: q.M, week: sw, bad: Math.abs(sw - q.M) >= 0.01 });
  }
  for (const c in ts) T[c + 35] = ts[c];
  for (const c in bs) B[c + 68] = bs[c];
  return { inputs: I, values: V, rows, norm };
}
const esc = v => String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function patch(xml, inp, val) {
  const left = new Set(Object.keys(inp).concat(Object.keys(val)));
  const out = xml.replace(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>(.*?)<\/c>)/gs, (all, a, attr, body) => {
    const st = (attr.match(/ s="\d+"/) || [''])[0];
    if (a in inp) { left.delete(a); const v = inp[a];
      if (v === null) return `<c r="${a}"${st}/>`;
      return typeof v === 'number' ? `<c r="${a}"${st}><v>${v}</v></c>` : `<c r="${a}"${st} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`; }
    if (a in val) { const f = (body || '').match(/<f[ >].*?<\/f>/s); if (!f) return all; left.delete(a); const v = val[a];
      return typeof v === 'number' ? `<c r="${a}"${st}>${f[0]}<v>${v}</v></c>` : `<c r="${a}"${st} t="str">${f[0]}<v>${esc(v)}</v></c>`; }
    return all;
  });
  if (left.size) throw new Error('В шаблоне нет ячеек: ' + [...left].slice(0, 5).join(', '));
  return out;
}
async function build(JSZip, template, s) {
  const zip = await JSZip.loadAsync(template), c = compute(s);
  const names = ['Инструкция','Справочник','Тарификация','Расписание','Табель','Форма 0504421'];
  for (let i = 1; i < names.length; i++) { const p = `xl/worksheets/sheet${i + 1}.xml`; zip.file(p, patch(await zip.file(p).async('string'), c.inputs[names[i]], c.values[names[i]] || {})); }
  return zip.generateAsync({ type: typeof window === 'undefined' ? 'nodebuffer' : 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const defaults = () => ({ school: '', week: 5, ydays: 247, rk: 0, fed: 5000, reg: 0, kab: 1000, mrot: [27093, 28935], ym: '2026-12', okpo: '', dept: '', num: 1,
  pos: [['Учитель',30000,18],['Учитель-логопед',30000,20],['Воспитатель ГПД',29000,30],['Педагог-психолог',29000,36],['Социальный педагог',29000,36]],
  cat: [['Без категории',0],['Первая',15],['Высшая',30]], st: [[0,0],[3,5],[10,10],[20,15]],
  sub: [['Начальные классы',10],['Русский язык и литература',15],['Математика',10],['Иностранный язык',5],['Физика',5],['Химия',5],['Биология',5],['История и обществознание',0],['География',0],['Информатика',0],['Труд (технология)',0],['Физкультура',0],['Музыка, ИЗО',0],['ОБЗР',0],['Другое',0]], t: [] });
const teacher = () => ({ fio: '', pos: 'Учитель', subj: 'Начальные классы', cat: 'Без категории', st: 0, h: [0, 0, 0], kr: false, kab: false, other: 0, w: [0,0,0,0,0,0], auto: true, no: '', abs: {}, zam: {} });
const api = { N, CODES, MON, calendar, spread, compute, build, defaults, teacher, num };
if (typeof module !== 'undefined') module.exports = api; else g.Tabel = api;
})(this);
