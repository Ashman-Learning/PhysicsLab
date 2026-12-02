/* Physics Lab build audit for lessons2.js (lessons 10–18): node audit2.js
 * Run it in the repository folder, next to lessons.js and lessons2.js.
 * 1. Every card has a quick check; ids unique (and unlike lessons 1–9); answers valid.
 * 2. Principle 16: the right text option is not the longest (or shortest) much more often than chance.
 * 3. Taught before tested: no question uses a key term before the card/lesson that teaches it.
 *    Terms taught in lessons 1–9 count as already taught. */
const vm = require('vm'), fs = require('fs'); const w = {};
const ctx = vm.createContext({window: w, Math, console, String, Number, Object, Array, JSON, isFinite});
vm.runInContext(fs.readFileSync('lessons.js', 'utf8'), ctx); vm.runInContext(fs.readFileSync('lessons2.js', 'utf8'), ctx);
const LS = w.LESSONS.filter(l => +l.id.slice(-2) >= 10);
const strip = s => String(s || '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const deep = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').toLowerCase();
let problems = 0; const bad = m => { problems++; console.log('  ✗ ' + m); };
const items = l => [...l.teach.flatMap(c => (c.qc || []).filter(q => typeof q === 'object')), ...l.faded.map(f => f.item), ...l.practice, ...l.check];
console.log('1. Structure');
const ids = new Set();
LS.forEach(l => {
  if (!/^U3A1-1\d$/.test(l.id)) bad('unexpected lesson id ' + l.id);
  l.teach.forEach((c, i) => { if (c.type !== 'contrast' && !(c.qc && c.qc.length)) bad(`${l.id} card ${i + 1} has no quick check`); });
  items(l).forEach(it => { if (ids.has(it.id)) bad('duplicate id ' + it.id); ids.add(it.id);
    if (!it.id.startsWith(l.id + '-')) bad('id not in its lesson: ' + it.id);
    if (it.type === 'mc' && !(it.answer >= 0 && it.answer < it.options.length)) bad('bad answer index ' + it.id);
    if (it.type === 'mc' && new Set(it.options.map(strip)).size !== it.options.length && !it.diagramOptions) bad('repeated option text ' + it.id);
    if (it.type === 'num' && !isFinite(it.answer)) bad('bad number ' + it.id);
    if (it.type === 'tf' && typeof it.answer !== 'boolean') bad('bad tf ' + it.id);
    if (!it.explain) bad('no explanation ' + it.id); });
  if (l.practice.length < 5 || l.check.length < 5) bad(l.id + ' has too few practice/check items');
});
console.log(`   ${LS.length} lessons, ${ids.size} questions.`);
console.log('2. Principle 16 (length clue) — text options only');
let n = 0, lo = 0, sh = 0, exp = 0; const longList = [];
LS.forEach(l => items(l).forEach(it => {
  if (it.type !== 'mc' || it.diagramOptions || /kbd/.test(it.options[0])) return;
  const L = it.options.map(o => strip(o).length), c = L[it.answer], mx = Math.max(...L), mn = Math.min(...L);
  n++; exp += 1 / L.length;
  if (c === mx) { lo += 1 / L.filter(x => x === mx).length; longList.push(it.id); }
  if (c === mn) sh += 1 / L.filter(x => x === mn).length;
}));
console.log(`   ${n} questions. Correct answer longest: ${lo.toFixed(1)}, shortest: ${sh.toFixed(1)}, chance: ${exp.toFixed(1)}.`);
if (lo > exp * 1.35) bad('correct answer is the longest too often: ' + longList.join(', '));
if (sh > exp * 1.35) bad('correct answer is the shortest too often');
console.log('3. Taught before tested');
const PRIOR = 'net force free-body force due to gravity normal force friction tension newton’s first law second law third law acceleration velocity air resistance perpendicular component sin cos tan radian degree mode significant figures si unit ×10ˣ (−) f g f n f net f air isolated system circular motion centripetal';
const TERMS = ['displacement','initial velocity','final velocity','constant acceleration','gradient','area','velocity–time','projectile','vx','vy','range','time of flight','launch angle','maximum height','u cos θ','u sin θ','air resistance',
  'momentum','impulse','force–time','n s','kg m s⁻¹','isolated system','conservation of momentum','recoil','work','joule','force–distance','kinetic energy','ek','gravitational potential energy','eg','dissipated','ediss',
  'spring constant','extension','hooke','elastic potential energy','es','n m⁻¹','elastic collision','inelastic','energy bar','conservation of energy'];
let prior = PRIOR.toLowerCase();
const card = c => deep([c.title, c.html, c.svg, c.caption, c.rule, c.from, c.to, c.fromCap, c.toCap, ...(c.examples || []).map(x => x.text + ' ' + (x.why || '')), ...(c.nonexamples || []).map(x => x.text + ' ' + (x.why || ''))].join(' '));
const check = (it, taught, where) => { const t = deep([it.q, it.stem, ...(it.options || []), ...(it.mc || [])].join(' '));
  const has = (txt, x) => new RegExp('(^|[^a-z0-9])' + x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])').test(txt);
  TERMS.forEach(x => { if (has(t, x) && !has(taught, x)) bad(`${where} ${it.id}: "${x}" is used before it is taught`); }); };
LS.forEach(l => {
  let cur = prior + ' ' + deep(l.title + ' ' + l.pretrain.map(p => p.term + ' ' + p.def).join(' '));
  l.teach.forEach(c => { cur += ' ' + card(c); (c.qc || []).forEach(q => typeof q === 'object' && check(q, cur, 'quick check')); });
  l.worked.forEach(wk => cur += ' ' + deep(wk.prompt + wk.steps.join(' ') + wk.answer + (wk.svg || '')));
  l.faded.forEach(f => { check(f.item, cur + deep(f.prompt + f.given.join(' ') + (f.svg || '')), 'your turn'); cur += ' ' + deep(f.prompt + f.given.join(' ') + f.item.q + (f.svg || '')); });
  [...l.practice, ...l.check].forEach(it => check(it, cur, 'practice/check'));
  prior = cur;
});
console.log(problems ? `\n${problems} problem(s).` : '\nAll checks passed.');
process.exitCode = problems ? 1 : 0;
