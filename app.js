/* Physics Lab — engine (v0.2.0)
 * Content lives in lessons.js. Lab Learning Architecture (17 principles):
 *  - Key terms first; rule → examples → NON-examples; a quick check after every card
 *  - Worked example → completion problem → practice → mastery check (80%)
 *  - Spaced, interleaved review; optional extra practice; calculations come back with new numbers
 *  - Formats vary: quick check = multiple choice; practice = the other format; mastery check = typed/numerical
 *  - Feedback names the specific error (numerical answers are diagnosed against known mistakes)
 *  - Principle 17: stripped-down diagrams (drawn in lessons.js)
 *  - Built-in calculator modelled on the Abacus SX-II MATRIXn (physics keys only)
 */
'use strict';
const CONFIG = { mastery: 0.8, reviewCap: 20, intervals: [1, 3, 7, 14, 30, 60], storageKey: 'physics-lab-progress-v2', numTol: 0.02, aiEndpoint: null };
const $ = s => document.querySelector(s);
const app = () => $('#app');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const stripTags = s => String(s || '').replace(/<svg[\s\S]*?<\/svg>/g, '[diagram]').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];
function today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
function addDays(iso, n) { const [y,m,d] = iso.split('-').map(Number); const t = new Date(y, m-1, d + n); return t.getFullYear() + '-' + String(t.getMonth()+1).padStart(2,'0') + '-' + String(t.getDate()).padStart(2,'0'); }
const SUP = {'-':'⁻','0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹'};
function fmtNum(x, sf) {
  sf = sf || 3; if (!isFinite(x)) return String(x); if (x === 0) return '0';
  const ax = Math.abs(x);
  if (ax >= 1e4 || ax < 1e-2) { let e = Math.floor(Math.log10(ax)); let m = x / Math.pow(10, e); m = Number(m.toPrecision(sf)); if (Math.abs(m) >= 10) { m /= 10; e += 1; }
    return m.toPrecision(sf) + ' × 10' + String(e).split('').map(c => SUP[c]).join(''); }
  return String(Number(x.toPrecision(sf)));
}
let S;
function load() { try { S = JSON.parse(localStorage.getItem(CONFIG.storageKey)) || {}; } catch (e) { S = {}; }
  S.lessons = S.lessons || {}; S.items = S.items || {}; S.lastNew = S.lastNew || null; S.days = S.days || []; S.fmt = S.fmt || {}; }
function save() { try { localStorage.setItem(CONFIG.storageKey, JSON.stringify(S)); } catch (e) {} }
function streak() { let n = 0, d = today(); if (!S.days.includes(d)) d = addDays(d, -1); while (S.days.includes(d)) { n++; d = addDays(d, -1); } return n; }
function markActive() { const t = today(); if (!S.days.includes(t)) { S.days.push(t); S.days = S.days.slice(-400); } }
const LESSONS = (window.LESSONS || []).filter(l => l.released !== false);
const ITEM_INDEX = {};
LESSONS.forEach((l, li) => {
  const all = [...(l.practice||[]), ...(l.check||[]), ...(l.faded||[]).map(f => f.item).filter(Boolean)];
  (l.teach||[]).forEach(c => (c.qc||[]).forEach(q => { if (typeof q === 'object') all.push(q); }));
  all.forEach(it => { it._lesson = l.id; it._li = li; ITEM_INDEX[it.id] = it; });
});
const usable = it => it && (it.type !== 'short' || CONFIG.aiEndpoint);
function resolveQC(lesson, card, ci) {
  const out = [];
  (card.qc || []).forEach(q => { const it = typeof q === 'string' ? ITEM_INDEX[q] : q; if (usable(it)) out.push(it); });
  if (!out.length && card.type === 'contrast') out.push(autoContrast(lesson, card, ci));
  return out;
}
const GLOSSARY = [];
LESSONS.forEach((l, li) => (l.pretrain||[]).forEach(t => {
  const names = [t.term]; const m = t.term.match(/^(.*?)\s*\((.*?)\)\s*$/); if (m) names.push(m[1], m[2]);
  GLOSSARY.push({term: t.term, names: [...new Set(names.map(n => norm(n)))], def: stripTags(t.def), li});
}));
function glossaryFor(text) { const n = norm(stripTags(text)); if (!n) return null; return GLOSSARY.find(g => g.names.some(x => x && x === n)) || null; }
function norm(s) { return String(s).toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/'/g, '').replace(/\s+/g, ' ').trim().replace(/^(the|a|an) /, ''); }
function lev(a, b) { const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({length: n+1}, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j-1] + 1, prev[j-1] + (a[i-1] === b[j-1] ? 0 : 1)); prev = cur; }
  return prev[n]; }
function tolerance(len) { return len <= 4 ? 0 : len <= 8 ? 1 : 2; }
function markText(accept, given) { const g = norm(given); if (!g) return {ok:false};
  for (const a of accept) if (g === norm(a)) return {ok:true, exact:true};
  for (const a of accept) { const n = norm(a); if (lev(g, n) <= tolerance(n.length)) return {ok:true, exact:false}; }
  return {ok:false}; }
function parseNum(s) {
  let t = String(s).trim().replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => m.split('').map(c => Object.keys(SUP).find(k => SUP[k] === c)).join(''));
  t = t.replace(/[−–]/g, '-').replace(/,/g, '').replace(/\s+/g, '');
  t = t.replace(/(?:×|x|X|\*)10\^?\(?([-+]?\d+)\)?/, 'e$1');
  const m = t.match(/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/i); return m ? parseFloat(m[0]) : NaN; }
const close = (a, b, tol) => Math.abs(a - b) <= tol * Math.max(Math.abs(b), 1e-300);
function markNum(item, given) {
  const x = parseNum(given); if (isNaN(x)) return {ok:false, bad:true};
  const tol = item.tol || CONFIG.numTol;
  if (close(x, item.answer, tol)) return {ok:true};
  for (const d of (item.diag || [])) if (close(x, d.v, tol)) return {ok:false, msg:d.m};
  if (close(-x, item.answer, tol)) return {ok:false, msg:'Right size, wrong sign. Check which direction you chose as positive.'};
  for (const p of [-6,-3,-2,-1,1,2,3,6]) if (close(x, item.answer * Math.pow(10, p), tol))
    return {ok:false, msg:`Your number is out by a factor of 10${String(p).split('').map(c=>SUP[c]).join('')}. Check your unit conversions (g→kg, km→m, ms→s) and how you entered powers of ten.`};
  return {ok:false}; }
const NO_TYPED = /\b(not|of these|which list|which statement|which sentence|which pair|correctly|best describes|which diagram|which free-body|what is wrong|which feature|compared with|which key|why|which arrow)\b/i;
function typedVersion(it) {
  if (it.type === 'text') return {q: it.q, accept: it.accept};
  if (it.type !== 'mc' || it.diagramOptions) return null;
  if (it.typed) return {q: it.typed.q || it.q, accept: it.typed.accept};
  const c = stripTags(it.options[it.answer]);
  if (/[—–;→=:×\[]/.test(c) || c.split(' ').length > 3) return null;
  if (it.options.some(o => stripTags(o).split(' ').length > 5)) return null;
  if (NO_TYPED.test(stripTags(it.q))) return null;
  return {q: it.q, accept: [c]}; }
function mcVersion(it) {
  if (it.type === 'mc') return {q: it.q, options: it.options, answer: it.answer, fb: it.fb};
  if (it.type === 'num') { const d = (it.diag || []).filter(x => !close(x.v, it.answer, 0.05)); if (d.length < 2) return null;
    const u = it.unit ? ' ' + it.unit : ''; const ds = d.slice(0, 3); const fb = {}; ds.forEach((x, i) => fb[i+1] = x.m);
    return {q: it.q, options: [fmtNum(it.answer, it.sf) + u, ...ds.map(x => fmtNum(x.v, it.sf) + u)], answer: 0, fb}; }
  if (it.type === 'text' && it.mc) return {q: it.q, options: [it.accept[0], ...it.mc], answer: 0};
  return null; }
function formatFor(it, stage) {
  if (it.type === 'tf') return 'tf';
  const native = it.type === 'num' ? 'num' : it.type === 'text' ? 'text' : 'mc';
  const typedFmt = it.type === 'num' ? 'num' : 'text';
  const canMC = !!mcVersion(it), canT = it.type === 'num' || !!typedVersion(it);
  if (!canMC) return typedFmt; if (!canT) return 'mc';
  const last = S.fmt[it.id], other = f => f === 'mc' ? typedFmt : 'mc';
  if (stage === 'qc') return 'mc'; if (stage === 'faded') return native;
  if (stage === 'practice') return last ? other(last) : native;
  if (stage === 'check') return typedFmt;
  const box = S.items[it.id] ? S.items[it.id].box : 0; if (box >= 2) return typedFmt;
  return last ? other(last) : native; }
function view(it, fmt) {
  const base = {id: it.id, explain: it.explain, hint: it.hint, src: it.src, noShuffle: it.noShuffle, lead: it.lead, trig: it.trig, stem: it.stem};
  if (fmt === 'tf') return {...base, type:'tf', q: it.q, answer: it.answer};
  if (fmt === 'num') return {...base, type:'num', q: it.q, answer: it.answer, unit: it.unit, diag: it.diag, tol: it.tol, sf: it.sf};
  if (fmt === 'text') { const t = typedVersion(it); return {...base, type:'text', q: t.q, accept: t.accept}; }
  const m = mcVersion(it); return {...base, type:'mc', q: m.q, options: m.options, answer: m.answer, fb: m.fb, diagramOptions: it.diagramOptions}; }
function autoContrast(lesson, card, ci) {
  const pool = [...(card.examples||[]).map(x => ({x, ex:true})), ...(card.nonexamples||[]).map(x => ({x, ex:false}))].filter(p => p.x && p.x.text);
  const p = pick(pool);
  return {id:`${lesson.id}-auto-${ci}-${Math.random().toString(36).slice(2,6)}`, type:'mc', auto:true, noShuffle:true, lead:`<p class="muted">${esc(stripTags(card.title))}</p>`,
    q:`${p.x.text}<div class="muted" style="font-weight:400">${card.ask || 'Correct or not?'}</div>`,
    options: card.askOptions || ['✓ Correct','✗ Not correct'], answer: p.ex ? 0 : 1,
    explain: p.x.why || (p.ex ? 'This follows the rule on the card.' : 'This breaks the rule on the card.')}; }
function autoTerms(lesson) {
  const terms = lesson.pretrain || []; if (!terms.length) return null; const t = pick(terms);
  let opts = [t.term, ...shuffle(terms.map(x => x.term).filter(o => o !== t.term)).slice(0, 3)];
  let def = stripTags(t.def);
  t.term.replace(/\(.*?\)/g, '').split(/\s+/).filter(w => w.length > 3).forEach(w => { def = def.replace(new RegExp('\\b' + w.replace(/[^a-z]/gi, '') + '\\w*', 'gi'), '___'); });
  return {id:`${lesson.id}-auto-terms`, type:'mc', auto:true, q:`Which term means: <i>${esc(def)}</i>`, options: opts, answer: 0, explain:`<b>${t.term}</b> — ${stripTags(t.def)}`}; }
function scheduleResult(id, correct) {
  const r = S.items[id]; if (!r) return;
  if (correct) { r.right++; r.box = Math.min(r.box + 1, CONFIG.intervals.length - 1); r.due = addDays(today(), CONFIG.intervals[r.box]); }
  else { r.wrong++; r.box = 0; r.due = addDays(today(), 1); } }
function enrolItems(lesson) { const t = today();
  [...(lesson.practice||[]), ...(lesson.check||[])].forEach(it => { if (usable(it) && !S.items[it.id]) S.items[it.id] = {box: 0, due: addDays(t, 1), right: 0, wrong: 0}; }); }
/* ======================= CALCULATOR (Abacus SX-II MATRIXn layout, physics keys only) ======================= */
const CALC = {open:false, toks:[], ans:0, mode:'DEG', shift:false, out:'', frac:false, last:null, setup:false};
const KEYS = [
  [['2nd','shift'],['ALPHA',null],['MODE','mode','SET UP'],['DEL','del'],['AC','ac']],
  [['x⁻¹','inv'],['√','sqrt'],['x²','sq'],['xʸ','pow'],['log',null,'10ˣ'],['ln',null,'eˣ']],
  [['(−)','neg'],['°′″',null],['hyp',null],['sin','sin','sin⁻¹'],['cos','cos','cos⁻¹'],['tan','tan','tan⁻¹']],
  [['STO',null],['ENG',null],['(','('],[')',')'],['F↔D','fd'],['M+',null]],
  [['7','7'],['8','8'],['9','9'],['×','*'],['÷','/']],
  [['4','4'],['5','5'],['6','6'],['+','+'],['−','-']],
  [['1','1'],['2','2'],['3','3'],['0','0'],['.','.']],
  [['×10ˣ','exp','π'],['Ans','ans'],['=','eq']]
];
const TOKDISP = {'*':'×','/':'÷','-':'−','neg':'−','sqrt':'√(','sin':'sin(','cos':'cos(','tan':'tan(','asin':'sin⁻¹(','acos':'cos⁻¹(','atan':'tan⁻¹(','sq':'²','inv':'⁻¹','pow':'^(','exp':'×₁₀','pi':'π','ans':'Ans'};
function calcHTML() {
  return `<div id="calc" class="calc ${CALC.open ? 'open' : ''}" aria-label="Calculator">
    <div class="calc-top"><span>ABACUS-style calculator <span class="muted">(practice version)</span></span><button class="btn ghost" id="calcClose">✕</button></div>
    <div class="calc-screen"><div class="calc-ind"><span id="cShift"></span><span id="cMode">D</span></div><div class="calc-in" id="cIn"></div><div class="calc-out" id="cOut"></div></div>
    <div class="calc-keys">${KEYS.map(row => `<div class="calc-row r${row.length}">${row.map(([lab, act, sec]) =>
      `<button class="ck ${act ? '' : 'off'} ${act === 'eq' ? 'eq' : ''} ${/^[0-9.]$/.test(act||'') ? 'digit' : ''}" ${act ? `data-k="${act}"` : 'disabled'}>${sec ? `<small>${sec}</small>` : '<small>&nbsp;</small>'}${lab}</button>`).join('')}</div>`).join('')}</div></div>`; }
function calcRender() {
  const d = CALC.toks.map(t => TOKDISP[t] !== undefined ? TOKDISP[t] : t).join('');
  if ($('#cIn')) { $('#cIn').textContent = d || ' '; $('#cOut').innerHTML = CALC.setup ? 'SET UP — 1: Deg   2: Rad' : (CALC.out || '&nbsp;');
    $('#cShift').textContent = CALC.shift ? 'S' : ''; $('#cMode').textContent = CALC.mode === 'DEG' ? 'D' : 'R'; } }
function calcEval(toks) {
  let i = 0; const peek = () => toks[i], next = () => toks[i++];
  const isNumStart = t => t !== undefined && (/^[0-9.]$/.test(t));
  const trig = (f, x) => { const r = CALC.mode === 'DEG' ? Math.PI / 180 : 1;
    if (f === 'sin') return Math.sin(x * r); if (f === 'cos') return Math.cos(x * r); if (f === 'tan') return Math.tan(x * r);
    if (Math.abs(x) > 1 && f !== 'atan') throw 'Math ERROR';
    if (f === 'asin') return Math.asin(x) / r; if (f === 'acos') return Math.acos(x) / r; return Math.atan(x) / r; };
  function expPart(v) { let sg = 1; if (peek() === 'neg' || peek() === '-') { next(); sg = -1; } let e = ''; while (/^[0-9]$/.test(peek()||'')) e += next(); if (!e) throw 'Syntax ERROR'; return v * Math.pow(10, sg * parseInt(e, 10)); }
  function number() { let s = ''; while (isNumStart(peek())) s += next(); if ((s.match(/\./g)||[]).length > 1) throw 'Syntax ERROR';
    let v = parseFloat(s); if (peek() === 'exp') { next(); v = expPart(v); } return v; }
  function primary() { const t = peek(); if (t === undefined) throw 'Syntax ERROR';
    if (isNumStart(t)) return number();
    if (t === 'exp') { next(); return expPart(1); }
    if (t === 'pi') { next(); return Math.PI; } if (t === 'ans') { next(); return CALC.ans; }
    if (t === '(') { next(); const v = expr(); if (peek() === ')') next(); return v; }
    if (['sin','cos','tan','asin','acos','atan','sqrt'].includes(t)) { next(); const v = expr(); if (peek() === ')') next();
      if (t === 'sqrt') { if (v < 0) throw 'Math ERROR'; return Math.sqrt(v); } return trig(t, v); }
    throw 'Syntax ERROR'; }
  function postfix() { let v = primary(); while (peek() === 'sq' || peek() === 'inv') { const t = next(); if (t === 'sq') v = v * v; else { if (v === 0) throw 'Math ERROR'; v = 1 / v; } } return v; }
  function power() { let v = postfix(); if (peek() === 'pow') { next(); const e = unary(); if (peek() === ')') next(); v = Math.pow(v, e); } return v; }
  function unary() { if (peek() === 'neg') { next(); return -unary(); } return power(); }
  const startsFactor = t => t !== undefined && (isNumStart(t) || ['(', 'pi', 'ans', 'sin','cos','tan','asin','acos','atan','sqrt','exp'].includes(t));
  function term() { let v = unary(); for (;;) { const t = peek();
      if (t === '*') { next(); v *= unary(); } else if (t === '/') { next(); const d = unary(); if (d === 0) throw 'Math ERROR'; v /= d; }
      else if (startsFactor(t)) { v *= unary(); } else break; } return v; }
  function expr() { let v = term(); for (;;) { const t = peek(); if (t === '+') { next(); v += term(); } else if (t === '-') { next(); v -= term(); } else break; } return v; }
  const v = expr(); if (i < toks.length) throw 'Syntax ERROR'; if (!isFinite(v)) throw 'Math ERROR'; return v; }
function toFrac(x) { let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = x;
  for (let n = 0; n < 20; n++) { const a = Math.floor(b); [h1, h0] = [a*h1 + h0, h1]; [k1, k0] = [a*k1 + k0, k1];
    if (k1 > 9999) return null; if (Math.abs(x - h1/k1) < 1e-10) return k1 === 1 ? null : `${h1}⁄${k1}`; b = 1 / (b - a); if (!isFinite(b)) break; } return null; }
function calcShow(v) { const ax = Math.abs(v);
  if (ax !== 0 && (ax >= 1e10 || ax < 1e-3)) { const e = Math.floor(Math.log10(ax)); const m = Number((v / Math.pow(10, e)).toPrecision(10)); return `${m}<small>×10</small><sup>${e}</sup>`; }
  return String(Number(v.toPrecision(10))); }
function calcKey(k) {
  if (CALC.setup) { if (k === '1') CALC.mode = 'DEG'; else if (k === '2') CALC.mode = 'RAD'; CALC.setup = false; calcRender(); return; }
  if (k === 'shift') { CALC.shift = !CALC.shift; calcRender(); return; }
  const sh = CALC.shift; CALC.shift = false;
  if (CALC.last === 'eq' && !['shift','fd','eq','del'].includes(k)) { CALC.toks = ['+','-','*','/','sq','inv','pow'].includes(k) ? ['ans'] : []; CALC.out = ''; }
  CALC.last = k;
  if (k === 'mode') { if (sh) CALC.setup = true; calcRender(); return; }
  if (k === 'ac') { CALC.toks = []; CALC.out = ''; }
  else if (k === 'del') { CALC.toks.pop(); }
  else if (k === 'eq') { if (!CALC.toks.length) return;
    try { const v = calcEval(CALC.toks); CALC.ans = v; CALC.val = v; CALC.frac = false; CALC.out = calcShow(v); } catch (e) { CALC.out = typeof e === 'string' ? e : 'Syntax ERROR'; CALC.last = null; } }
  else if (k === 'fd') { if (CALC.val !== undefined) { CALC.frac = !CALC.frac; const f = CALC.frac ? toFrac(CALC.val) : null; CALC.out = f || calcShow(CALC.val); } CALC.last = 'eq'; }
  else if (['sin','cos','tan'].includes(k)) CALC.toks.push(sh ? 'a' + k : k);
  else if (k === 'exp') CALC.toks.push(sh ? 'pi' : 'exp');
  else CALC.toks.push(k);
  calcRender(); }
function calcToggle(force) { CALC.open = force !== undefined ? force : !CALC.open; const c = $('#calc'); if (c) c.classList.toggle('open', CALC.open); document.body.classList.toggle('calc-on', CALC.open); }
function calcMount() { const h = document.createElement('div'); h.innerHTML = calcHTML(); document.body.appendChild(h.firstElementChild);
  document.querySelectorAll('.ck[data-k]').forEach(b => b.onclick = () => calcKey(b.dataset.k)); $('#calcClose').onclick = () => calcToggle(false); calcRender(); }
/* ======================= ITEMS ======================= */
function renderItem(el, item0, opts) {
  let item = item0;
  if (item0.gen && ['review','extra'].includes(opts.stage)) item = Object.assign({}, item0, item0.gen());
  const fmt = item.auto ? 'mc' : formatFor(item, opts.stage || 'practice');
  const v = item.auto ? item : view(item, fmt);
  const src = v.src ? `<span class="chip">Exam link: ${esc(v.src)}</span>` : '';
  const calcBtn = (v.type === 'num' || item.calc) ? `<button class="btn ghost calcbtn">🧮 Calculator</button>` : '';
  let html = `${src}${v.lead || ''}${v.stem || ''}<div class="q">${v.q}</div>`;
  let answered = false;
  const finish = (correct, extra) => { if (answered) return; answered = true;
    if (!item.auto && fmt !== 'tf') S.fmt[item.id] = fmt;
    const fb = document.createElement('div'); fb.className = 'fb ' + (correct ? 'good' : 'bad');
    fb.innerHTML = `<h4>${correct ? '✓ Correct' : '✗ Not quite'}</h4>${extra || ''}${v.explain ? `<div>${v.explain}</div>` : ''}`;
    el.querySelector('.itembody').appendChild(fb); const hb = el.querySelector('.hintbtn'); if (hb) hb.remove(); opts.onDone(correct); };
  const tailored = chosen => { const g = glossaryFor(chosen); return g ? `<div class="tailored">You chose <b>${esc(stripTags(chosen))}</b>. <b>${esc(g.term)}</b> means: ${esc(g.def)}</div>` : ''; };
  if (v.type === 'mc' || v.type === 'tf') {
    const options = v.type === 'tf' ? ['True', 'False'] : v.options;
    const correctIdx = v.type === 'tf' ? (v.answer ? 0 : 1) : v.answer;
    const order = (v.type === 'tf' || v.noShuffle) ? options.map((_, i) => i) : shuffle(options.map((_, i) => i));
    html += `<div class="itembody ${v.diagramOptions ? 'diagopts' : ''} ${item.wide ? 'wide' : ''}">` + order.map((oi, k) => `<button class="opt" data-oi="${oi}"><span class="n">${k+1}</span>${options[oi]}</button>`).join('');
    if (opts.hint && v.hint) html += `<button class="btn ghost hintbtn">Show a hint</button>`;
    html += calcBtn + `</div>`; el.innerHTML = html;
    el.querySelectorAll('.opt').forEach(b => b.onclick = () => { if (answered) return;
      const oi = +b.dataset.oi, ok = oi === correctIdx;
      el.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (+x.dataset.oi === correctIdx) x.classList.add('correct'); });
      let extra = '';
      if (!ok) { b.classList.add('wrong'); if (v.fb && v.fb[oi]) extra = `<div class="tailored">${v.fb[oi]}</div>`; else if (v.type === 'mc' && !v.diagramOptions) extra = tailored(options[oi]); }
      finish(ok, extra); });
    el._keys = e => { const k = parseInt(e.key, 10); const bs = el.querySelectorAll('.opt'); if (k >= 1 && k <= bs.length && !answered && !CALC.open) bs[k-1].click(); };
  } else {
    const isNum = v.type === 'num';
    html += `<div class="itembody"><div class="numrow"><input type="text" ${isNum ? 'inputmode="decimal"' : ''} autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${isNum ? 'e.g. 4.5e-2 or 0.045' : 'Type your answer'}">${isNum && v.unit ? `<span class="unit">${v.unit}</span>` : ''}</div><button class="btn submit">Check</button>`;
    if (opts.hint && v.hint) html += `<button class="btn ghost hintbtn">Show a hint</button>`;
    html += calcBtn + `</div>`; el.innerHTML = html;
    const inp = el.querySelector('input'), sb = el.querySelector('.submit');
    const go = () => { if (answered || !inp.value.trim()) return; let extra = '';
      if (isNum) { const r = markNum(v, inp.value);
        if (r.bad) { inp.classList.add('shake'); setTimeout(() => inp.classList.remove('shake'), 400); return; }
        inp.disabled = true; sb.disabled = true;
        if (!r.ok) { extra = `<p>Answer: <b>${fmtNum(v.answer, v.sf)}${v.unit ? ' ' + v.unit : ''}</b></p>`; if (r.msg) extra += `<div class="tailored">${r.msg}</div>`; }
        finish(r.ok, extra);
      } else { const r = markText(v.accept, inp.value); inp.disabled = true; sb.disabled = true;
        if (r.ok && !r.exact) extra = `<p class="muted">Accepted — check spelling: <b>${esc(v.accept[0])}</b></p>`;
        if (!r.ok) extra = `<p>Answer: <b>${esc(v.accept[0])}</b></p>` + tailored(inp.value);
        finish(r.ok, extra); } };
    sb.onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') { e.stopPropagation(); go(); } };
    if (!CALC.open) setTimeout(() => inp.focus(), 50);
  }
  const cb = el.querySelector('.calcbtn'); if (cb) cb.onclick = () => calcToggle(true);
  const hb = el.querySelector('.hintbtn'); if (hb) hb.onclick = () => { hb.insertAdjacentHTML('afterend', `<div class="hint">💡 ${v.hint}</div>`); hb.remove(); };
}
let keyHandler = null;
document.addEventListener('keydown', e => { if (keyHandler) keyHandler(e);
  if (e.key === 'Enter' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA' && !e.target.classList.contains('ck')) {
    const n = document.querySelector('.nextbtn:not([disabled])'); if (n) { e.preventDefault(); n.click(); } } });
/* ======================= HOME ======================= */
function home() {
  keyHandler = null; L = null;
  const due = dueItems(), ni = nextLessonIndex(), doneToday = S.lastNew === today();
  const mastered = LESSONS.filter(l => S.lessons[l.id] && S.lessons[l.id].mastered).length;
  let html = `<div class="card"><h2>Today</h2>
    <p class="muted">Do your review first, then one new lesson. ${streak() ? `🔥 ${streak()}-day streak` : ''}</p>
    <div class="today"><div class="num">${Math.min(due.length, CONFIG.reviewCap)}</div>
      <div style="flex:1"><b>Review</b><br><span class="muted">${due.length ? 'Questions from earlier lessons, spaced out over time — calculations come back with new numbers.' : 'Nothing due — great.'}</span></div></div>
    ${due.length ? `<button class="btn block" id="goReview">Start review</button>` : ''}
    <hr style="border:0;border-top:1px solid var(--line);margin:16px 0">`;
  if (ni === -1) html += `<p><b>All released lessons mastered.</b> More will appear as the course moves on. Keep up your reviews.</p>`;
  else { const l = LESSONS[ni];
    html += `<div class="today"><div class="num">${ni+1}</div><div style="flex:1"><b>New lesson: ${esc(l.title)}</b><br><span class="muted">${esc(l.area)}</span></div></div>`;
    html += doneToday ? `<p class="muted">✓ You've mastered today's new lesson. The plan is one per day — spacing helps it stick.</p><button class="btn secondary block" id="goLesson">Start the next one anyway</button>`
      : `<button class="btn block" id="goLesson">${due.length ? 'Start lesson (after review)' : 'Start lesson'}</button>`; }
  html += `</div>` + extraCard();
  html += `<div class="card"><h2>Course map</h2><p class="muted">${mastered} of ${LESSONS.length} released lessons mastered.</p>`;
  let lastArea = '';
  LESSONS.forEach((l, i) => {
    if (l.area !== lastArea) { html += `<h3>${esc(l.area)}</h3>`; lastArea = l.area; }
    const st = lessonState(i); const best = S.lessons[l.id] && S.lessons[l.id].best != null ? ` · best check ${S.lessons[l.id].best}%` : '';
    html += `<div class="lesson-row"><div class="dot ${st}">${st === 'done' ? '✓' : st === 'locked' ? '🔒' : i+1}</div>
      <div class="t">${esc(l.title)}<small>${esc(l.kk || '')}${best}</small></div>
      ${st !== 'locked' ? `<button class="btn ghost" data-open="${i}">${st === 'done' ? 'Revisit' : 'Open'}</button>` : ''}</div>`;
  });
  html += `</div><div class="card"><h2>Your progress file</h2>
    <p class="muted">Progress is stored on this device only. Save a backup code to move to another device.</p>
    <button class="btn secondary" id="exp">Back up</button><button class="btn secondary" id="imp">Restore</button>
    <button class="btn ghost" id="rst">Reset everything</button><div id="io"></div></div>`;
  app().innerHTML = html;
  const gr = $('#goReview'); if (gr) gr.onclick = review;
  const gl = $('#goLesson'); if (gl) gl.onclick = () => startLesson(ni);
  wireExtra();
  document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => startLesson(+b.dataset.open));
  $('#exp').onclick = () => { const code = btoa(unescape(encodeURIComponent(JSON.stringify(S))));
    $('#io').innerHTML = `<p class="muted">Copy this code and keep it somewhere safe:</p><textarea rows="4" readonly>${code}</textarea>`;
    $('#io textarea').select(); try { navigator.clipboard.writeText(code); } catch (e) {} };
  $('#imp').onclick = () => { $('#io').innerHTML = `<textarea rows="4" placeholder="Paste your backup code"></textarea><button class="btn" id="doImp">Restore</button>`;
    $('#doImp').onclick = () => { try { const d = JSON.parse(decodeURIComponent(escape(atob($('#io textarea').value.trim())))); localStorage.setItem(CONFIG.storageKey, JSON.stringify(d)); load(); home(); }
      catch (e) { alert('That code did not work. Check you copied all of it.'); } }; };
  $('#rst').onclick = () => { if (confirm('Delete all progress on this device? This cannot be undone.')) { localStorage.removeItem(CONFIG.storageKey); load(); home(); } };
  window.scrollTo(0, 0);
}
function lessonState(i) {
  const l = LESSONS[i]; if (S.lessons[l.id] && S.lessons[l.id].mastered) return 'done';
  if (i === 0) return 'open'; const prev = LESSONS[i-1];
  return (S.lessons[prev.id] && S.lessons[prev.id].mastered) ? 'open' : 'locked';
}
function nextLessonIndex() { for (let i = 0; i < LESSONS.length; i++) if (lessonState(i) === 'open') return i; return -1; }
function dueItems() { const t = today();
  return Object.keys(S.items).filter(id => ITEM_INDEX[id] && usable(ITEM_INDEX[id]) && S.items[id].due <= t).sort((a,b) => S.items[a].due < S.items[b].due ? -1 : 1); }
/* ======================= LESSON FLOW ======================= */
let L = null;
function startLesson(i) {
  const lesson = LESSONS[i]; const steps = [];
  if (lesson.pretrain && lesson.pretrain.length) { steps.push({kind:'pretrain'}); const t = autoTerms(lesson); if (t) steps.push({kind:'qc', items:[t]}); }
  (lesson.teach || []).forEach((c, ci) => { steps.push({kind:'teach', card:c}); const q = resolveQC(lesson, c, ci); if (q.length) steps.push({kind:'qc', items:q}); });
  const W = lesson.worked || [], F = lesson.faded || [];
  for (let k = 0; k < Math.max(W.length, F.length); k++) { if (W[k]) steps.push({kind:'worked', w:W[k]}); if (F[k]) steps.push({kind:'faded', f:F[k]}); }
  steps.push({kind:'practice'}); steps.push({kind:'check'});
  L = {i, lesson, steps, pos: 0, firstTeach: steps.findIndex(s => s.kind === 'teach')};
  S.lessons[lesson.id] = S.lessons[lesson.id] || {attempts: 0};
  renderStep(); }
const STEP_LABEL = {pretrain:'Key terms first', teach:'Learn', qc:'Quick check', worked:'Worked example', faded:'Your turn — with support', practice:'Practice', check:'Mastery check'};
function frame(inner, step) { const pct = Math.round(100 * L.pos / L.steps.length);
  return `<div class="progress"><div style="width:${pct}%"></div></div><div class="steplabel">Lesson ${L.i+1} · ${STEP_LABEL[step.kind]}</div><div class="card">${inner}</div><button class="btn ghost" id="quit">← Back to home</button>`; }
function nextBtn(label, disabled) { return `<button class="btn block nextbtn" ${disabled ? 'disabled' : ''}>${label || 'Next →'}</button>`; }
function wireNext(fn) { const b = document.querySelector('.nextbtn'); if (b) b.onclick = fn || (() => { L.pos++; renderStep(); }); }
function renderCard(c) {
  let inner = `<h2>${c.title}</h2>`;
  if (c.type === 'rule') inner += c.html;
  if (c.type === 'watch') inner += `<div class="watch"><b>⚠ Watch out</b>${c.html}</div>`;
  if (c.type === 'diagram') inner += `${c.svg}${c.caption ? `<p class="muted">${c.caption}</p>` : ''}${c.html || ''}`;
  if (c.type === 'convert') inner += `<div class="convert"><div class="pic">${c.from}<div class="cap">${c.fromCap || 'The situation'}</div></div><div class="arrowc">→</div><div class="pic">${c.to}<div class="cap">${c.toCap || 'Free-body diagram'}</div></div></div>${c.html || ''}`;
  if (c.type === 'contrast') {
    inner += c.rule ? `<p>${c.rule}</p>` : '';
    inner += `<div class="${c.grid ? 'exgrid' : ''}">` + (c.examples || []).map(x => `<div class="ex"><b>✓ ${c.exLabel || 'Example'}</b>${x.text}${x.why ? `<div class="why">${x.why}</div>` : ''}</div>`).join('') +
      (c.nonexamples || []).map(x => `<div class="nonex"><b>✗ ${c.nonLabel || 'Not an example'}</b>${x.text}${x.why ? `<div class="why">${x.why}</div>` : ''}</div>`).join('') + `</div>`;
  }
  return inner; }
function renderStep() {
  keyHandler = null; markActive(); save();
  const step = L.steps[L.pos], les = L.lesson; let inner = '';
  if (step.kind === 'pretrain') {
    inner = `<h2>${esc(les.title)}</h2><p class="muted">${esc(les.kk || '')}</p><p>Before the lesson, read these terms carefully. Every one of them will be used.</p>` +
      les.pretrain.map(t => `<div class="term"><b>${t.term}</b> — ${t.def}</div>`).join('') + nextBtn('I\'ve read these →');
    app().innerHTML = frame(inner, step); wireNext();
  } else if (step.kind === 'teach') { app().innerHTML = frame(renderCard(step.card) + nextBtn(), step); wireNext(); }
  else if (step.kind === 'qc') { runQueue(step.items, {label:'Quick check on what you just read', hint:false, stage:'qc', requeueWrong:false, onFinish: () => { L.pos++; renderStep(); }}); return; }
  else if (step.kind === 'worked') { const w = step.w; let shown = 0;
    const draw = () => { let h = `<h2>${w.title || 'Worked example'}</h2>${w.svg || ''}<div class="q">${w.prompt}</div><p class="muted">Read each step. Ask yourself why it follows.</p>`;
      w.steps.forEach((s, k) => { if (k < shown) h += `<div class="step shown"><span class="sn">Step ${k+1}</span>${s}</div>`; });
      if (shown < w.steps.length) h += `<button class="btn nextbtn" id="more">Show step ${shown+1} of ${w.steps.length}</button>`;
      else h += `<div class="fb good"><h4>Answer</h4>${w.answer}</div>` + nextBtn();
      app().innerHTML = frame(h, step); const m = $('#more'); if (m) m.onclick = () => { shown++; draw(); }; else wireNext(); $('#quit').onclick = home; };
    draw(); return;
  } else if (step.kind === 'faded') { const f = step.f;
    inner = `<h2>${f.title || 'Your turn'}</h2>${f.svg || ''}<div class="q">${f.prompt}</div>` + f.given.map((s, k) => `<div class="step shown"><span class="sn">Step ${k+1}</span>${s}</div>`).join('') +
      `<div class="step"><span class="sn">Step ${f.given.length+1}</span>Now you finish it.</div><div id="it"></div>` + nextBtn('Next →', true);
    app().innerHTML = frame(inner, step); const el = $('#it');
    renderItem(el, f.item, {hint:true, stage:'faded', onDone: () => { document.querySelector('.nextbtn').disabled = false; }});
    keyHandler = el._keys || null; wireNext();
  } else if (step.kind === 'practice') { runPractice(); return; }
  else if (step.kind === 'check') { runCheck(); return; }
  $('#quit').onclick = home; window.scrollTo(0, 0); }
function runQueue(items, {label, hint, stage, requeueWrong, onAnswer, onFinish}) {
  const queue = items.slice(); const retried = new Set(); let n = 0; const total = items.length;
  const next = () => { if (!queue.length) return onFinish(); const it = queue.shift(); n++;
    const inner = `<p class="muted">${label} · ${Math.min(n, total)}${n > total ? ' (retry)' : ` of ${total}`}</p><div id="it"></div>${nextBtn('Next →', true)}`;
    app().innerHTML = L ? frame(inner, L.steps[L.pos] || {kind:'check'}) : reviewFrame(inner, n, total); const el = $('#it');
    renderItem(el, it, {hint, stage, onDone: ok => { if (onAnswer) onAnswer(it, ok, retried.has(it.id));
      if (!ok && requeueWrong && !retried.has(it.id)) { retried.add(it.id); queue.push(it); } document.querySelector('.nextbtn').disabled = false; }});
    keyHandler = el._keys || null; wireNext(next); $('#quit').onclick = home; window.scrollTo(0, 0); };
  next(); }
function runPractice() { const items = shuffle((L.lesson.practice || []).filter(usable));
  runQueue(items, {label:'Practice — hints allowed, wrong answers come back once', hint:true, stage:'practice', requeueWrong:true,
    onFinish: () => { const inner = `<h2>Practice done</h2><p>Next is the <b>mastery check</b>: ${(L.lesson.check||[]).length} questions, no hints. You need ${Math.round(CONFIG.mastery*100)}% to pass.</p>` + nextBtn('Start mastery check →');
      L.pos++; app().innerHTML = frame(inner, L.steps[L.pos]); wireNext(() => renderStep()); $('#quit').onclick = home; }}); }
function runCheck() { const items = shuffle((L.lesson.check || []).filter(usable)); let right = 0; const missed = [];
  runQueue(items, {label:'Mastery check — no hints', hint:false, stage:'check', requeueWrong:false,
    onAnswer: (it, ok) => { if (ok) right++; else missed.push(it); },
    onFinish: () => { const pct = Math.round(100 * right / items.length); const rec = S.lessons[L.lesson.id];
      rec.attempts = (rec.attempts || 0) + 1; rec.best = Math.max(rec.best || 0, pct); const pass = right / items.length >= CONFIG.mastery;
      let inner = `<div class="score">${pct}%</div>`; const missList = missed.map(m => `<div class="nonex">${m.q}<div class="why">${m.explain || ''}</div></div>`).join('');
      if (pass) { if (!rec.mastered) { rec.mastered = today(); S.lastNew = today(); } enrolItems(L.lesson); save();
        inner += `<h2 style="text-align:center">Mastered ✓</h2><p>These questions now join your review queue. You'll see them again tomorrow, then at longer and longer gaps.</p>` + (missed.length ? `<h3>Worth another look</h3>` + missList : '') + nextBtn('Back to home');
        L.pos = L.steps.length; app().innerHTML = frame(inner, {kind:'check'}); wireNext(home);
      } else { save(); inner += `<h2 style="text-align:center">Not yet</h2><p>You need ${Math.round(CONFIG.mastery*100)}%. Here's what to fix:</p>` + missList + `<button class="btn block nextbtn">Re-teach, then retry the check</button>`;
        app().innerHTML = frame(inner, {kind:'check'}); wireNext(() => { L.pos = L.firstTeach >= 0 ? L.firstTeach : 0; renderStep(); }); }
      $('#quit').onclick = home; }}); }
/* ======================= REVIEW ======================= */
let frameLabel = 'Spaced review';
function reviewFrame(inner, n, total) { const pct = Math.round(100 * Math.min(n-1, total) / Math.max(total,1));
  return `<div class="progress"><div style="width:${pct}%"></div></div><div class="steplabel">${frameLabel}</div><div class="card">${inner}</div><button class="btn ghost" id="quit">← Back to home</button>`; }
function review() {
  L = null; frameLabel = 'Spaced review';
  const items = shuffle(dueItems().slice(0, CONFIG.reviewCap)).map(id => ITEM_INDEX[id]); let right = 0;
  runQueue(items, {label:'Review — mixed topics', hint:false, stage:'review', requeueWrong:true,
    onAnswer: (it, ok, isRetry) => { if (!isRetry) { scheduleResult(it.id, ok); if (ok) right++; save(); } },
    onFinish: () => { markActive(); save();
      app().innerHTML = reviewFrame(`<div class="score">${right}/${items.length}</div><h2 style="text-align:center">Review done</h2>
        <p>Items you got right are spaced further out. Items you missed come back tomorrow.</p>${nextBtn('Back to home')}`, items.length+1, items.length);
      wireNext(home); $('#quit').onclick = home; }}); }
/* ======================= EXTRA PRACTICE ======================= */
const EXTRA_SIZE = 10;
function masteredLessons() { return LESSONS.filter(l => S.lessons[l.id] && S.lessons[l.id].mastered); }
function lessonItems(l) { return [...(l.practice||[]), ...(l.check||[])].filter(usable); }
function weight(id) { const r = S.items[id]; if (!r) return 3; return 1 + Math.max(0, 4 - r.box) + Math.min(r.wrong, 4); }
function weightedPick(ids, n) { const pool = ids.map(id => ({id, w: weight(id)})), out = [];
  while (out.length < n && pool.length) { let t = pool.reduce((a, p) => a + p.w, 0) * Math.random(), k = 0;
    while (k < pool.length - 1 && (t -= pool[k].w) > 0) k++; out.push(pool.splice(k, 1)[0].id); }
  return out; }
function extraCard() {
  const ms = masteredLessons(); if (!ms.length) return '';
  const doneToday = S.extraDay === today() ? S.extraCount || 0 : 0;
  let h = `<div class="card"><h2>Extra practice <span class="chip">optional</span></h2>
    <p class="muted">Mixed questions from lessons you've mastered, weighted towards the ones you find harder. Calculations use new numbers each time.${doneToday ? ` You've done ${doneToday} set${doneToday > 1 ? 's' : ''} today.` : ''}</p>
    <button class="btn block" id="xMixed">Mixed practice — ${EXTRA_SIZE} questions</button>
    <button class="btn secondary block" id="xWeak">My trickiest questions</button>
    <details style="margin-top:10px"><summary class="muted" style="cursor:pointer">Practise one topic…</summary>`;
  ms.forEach(l => { h += `<button class="btn ghost" style="display:block;text-align:left" data-xtopic="${l.id}">${LESSONS.indexOf(l)+1}. ${esc(l.title)}</button>`; });
  return h + `</details></div>`; }
function wireExtra() {
  const m = $('#xMixed'); if (!m) return;
  const all = masteredLessons().flatMap(l => lessonItems(l).map(i => i.id));
  m.onclick = () => extraPractice(weightedPick(all, EXTRA_SIZE), 'Extra practice — mixed');
  $('#xWeak').onclick = () => {
    const tricky = all.filter(id => S.items[id] && (S.items[id].wrong > 0 || S.items[id].box === 0))
      .sort((a, b) => (S.items[b].wrong - S.items[a].wrong) || (S.items[a].box - S.items[b].box)).slice(0, EXTRA_SIZE);
    if (tricky.length < 3) { alert('Not enough tricky questions yet — nice work. Try mixed practice instead.'); return; }
    extraPractice(shuffle(tricky), 'Extra practice — trickiest'); };
  document.querySelectorAll('[data-xtopic]').forEach(b => b.onclick = () => {
    const l = LESSONS.find(x => x.id === b.dataset.xtopic); extraPractice(shuffle(lessonItems(l).map(i => i.id)).slice(0, EXTRA_SIZE), 'Extra practice — ' + l.title); }); }
function extraPractice(ids, label) {
  L = null; frameLabel = label; const items = ids.map(id => ITEM_INDEX[id]).filter(Boolean); let right = 0;
  runQueue(items, {label:'Hints allowed · misses come back once', hint:true, stage:'extra', requeueWrong:true,
    onAnswer: (it, ok, isRetry) => { if (isRetry) return; if (ok) right++;
      else if (S.items[it.id]) { S.items[it.id].box = 0; S.items[it.id].wrong++; S.items[it.id].due = addDays(today(), 1); } save(); },
    onFinish: () => { if (S.extraDay !== today()) { S.extraDay = today(); S.extraCount = 0; } S.extraCount++; markActive(); save();
      app().innerHTML = reviewFrame(`<div class="score">${right}/${items.length}</div><h2 style="text-align:center">Set done</h2>
        <p>${right === items.length ? 'Perfect set.' : 'Anything you missed will come back in tomorrow’s review.'}</p>
        <button class="btn block" id="again">Another set</button>${nextBtn('Back to home')}`, items.length+1, items.length);
      $('#again').onclick = () => { home(); const b = $('#xMixed'); if (b) b.click(); };
      wireNext(home); $('#quit').onclick = home; }}); }
/* ======================= BOOT ======================= */
load();
// Content updates never reset progress: new questions in mastered lessons join tomorrow's review.
LESSONS.forEach(l => { if (S.lessons[l.id] && S.lessons[l.id].mastered) enrolItems(l); });
save();
$('#ver').textContent = 'v' + (window.CONTENT_VERSION || '?');
$('#homeLink').onclick = home;
calcMount();
$('#calcHeader').onclick = () => calcToggle();
home();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').then(reg => {
    reg.update();
    reg.addEventListener('updatefound', () => { const nw = reg.installing;
      nw && nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          const b = document.createElement('div'); b.className = 'banner';
          b.innerHTML = 'New lessons available. <button class="btn">Update now</button>';
          b.querySelector('button').onclick = () => location.reload(); document.body.appendChild(b); } }); });
  }).catch(() => {});
}
