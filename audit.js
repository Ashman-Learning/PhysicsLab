/* Physics Lab build audit: node audit.js
 * 1. Every card is followed by a quick check; ids unique; answers valid.
 * 2. Principle 16: the right answer is not the longest (or shortest) much more often than chance.
 * 3. Taught before tested: no question uses a key term before the card/lesson that teaches it.
 */
global.window = {}; require('./lessons.js'); const LS = window.LESSONS;
const strip = s => String(s || '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const deep = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').toLowerCase();   // keeps diagram labels
let problems = 0; const bad = m => { problems++; console.log('  ✗ ' + m); };
const items = l => [...l.teach.flatMap(c => (c.qc || []).filter(q => typeof q === 'object')), ...l.faded.map(f => f.item), ...l.practice, ...l.check];
console.log('1. Structure');
const ids = new Set();
LS.forEach(l => {
  l.teach.forEach((c, i) => { if (c.type !== 'contrast' && !(c.qc && c.qc.length)) bad(`${l.id} card ${i + 1} "${strip(c.title)}" has no quick check`); });
  items(l).forEach(it => { if (ids.has(it.id)) bad('duplicate id ' + it.id); ids.add(it.id);
    if (it.type === 'mc' && !(it.answer >= 0 && it.answer < it.options.length)) bad('bad answer index ' + it.id);
    if (it.type === 'num' && !isFinite(it.answer)) bad('bad number ' + it.id); });
});
console.log(`   ${LS.length} lessons, ${ids.size} questions.`);
console.log('2. Principle 16 (length clue) — text options only');
let n = 0, lo = 0, sh = 0, exp = 0;
LS.forEach(l => items(l).forEach(it => {
  if (it.type !== 'mc' || it.diagramOptions || /kbd/.test(it.options[0])) return;
  const L = it.options.map(o => strip(o).length), c = L[it.answer], mx = Math.max(...L), mn = Math.min(...L);
  n++; exp += 1 / L.length;
  if (c === mx) lo += 1 / L.filter(x => x === mx).length;
  if (c === mn) sh += 1 / L.filter(x => x === mn).length;
}));
console.log(`   ${n} questions. Correct answer longest: ${lo.toFixed(1)}, shortest: ${sh.toFixed(1)}, chance: ${exp.toFixed(1)}.`);
if (lo > exp * 1.35) bad('correct answer is the longest too often');
if (sh > exp * 1.35) bad('correct answer is the shortest too often');
console.log('3. Taught before tested');
const TERMS = ['net force','free-body','normal force','friction','tension','third law','second law','first law','centripetal','centrifugal','banked','design speed','slope','component','period','radian','significant','system','internal','tangent','conical','vertical circle','hump','minimum speed','sin θ','cos θ','tan θ','×10ˣ','(−)','acceleration','velocity','terminal','parachute','air resistance','lift','mg sin','mg cos','2πr','v²/r','sin⁻¹','tan⁻¹','f↔d','set up','μs','ka','gv','km','third-law','f n','f g','f net','f air','f f','f drive','f resist'];
let prior = '';
const card = c => deep([c.title, c.html, c.svg, c.caption, c.rule, c.from, c.to, c.fromCap, c.toCap, ...(c.examples || []).map(x => x.text + ' ' + (x.why || '')), ...(c.nonexamples || []).map(x => x.text + ' ' + (x.why || ''))].join(' '));
const check = (it, taught, where) => { const t = deep([it.q, it.stem, ...(it.options || []), ...(it.mc || [])].join(' '));
  TERMS.forEach(x => { if (t.includes(x) && !taught.includes(x)) bad(`${where} ${it.id}: "${x}" is used before it is taught`); }); };
LS.forEach(l => {
  let cur = prior + ' ' + deep(l.title + ' ' + l.pretrain.map(p => p.term + ' ' + p.def).join(' '));
  l.teach.forEach(c => { cur += ' ' + card(c); (c.qc || []).forEach(q => typeof q === 'object' && check(q, cur, 'quick check')); });
  l.worked.forEach(w => cur += ' ' + deep(w.prompt + w.steps.join(' ') + w.answer + (w.svg || '')));
  l.faded.forEach(f => { check(f.item, cur + deep(f.prompt + f.given.join(' ') + (f.svg || '')), 'your turn'); cur += ' ' + deep(f.prompt + f.given.join(' ') + f.item.q + (f.svg || '')); });
  [...l.practice, ...l.check].forEach(it => check(it, cur, 'practice/check'));
  prior = cur;
});
console.log(problems ? `\n${problems} problem(s).` : '\nAll checks passed.');
process.exitCode = problems ? 1 : 0;
