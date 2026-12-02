/* Physics Lab — lessons 10–18 (v0.3.0)
 * Unit 3 AOS 1, part 2: projectiles, impulse and momentum, work and energy.
 * Loads after lessons.js and adds nine lessons to window.LESSONS.
 * Uses the diagram library in lessons.js (canvas, fbd, labW, OPT, pair2, K, G, rad, rnd and the colours).
 * Everything is inside one function, so no name here can clash with a name in lessons.js.
 * ------------------------------------------------------------------------------------------
 * NEVER change or reuse an item id. Bump CONTENT_VERSION here and CACHE in sw.js on every update.
 * Principle 17 conventions (same as lessons 1–9): objects are dots; forces are solid navy arrows from the dot;
 * velocities are dashed grey arrows; components and results are teal; graphs show only the axes, ticks and
 * lines the question needs; energy bar charts use one colour per type of energy.
 */
(() => {
window.CONTENT_VERSION = '0.3.0';
const AMBER = '#b26a00', LGREY = '#b6bec8', FILL = '#d6ebef';
const AXDEFS = `<defs><marker id="axh" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto"><path d="M0,1 L10,5 L0,9 z" fill="${MUTE}"/></marker></defs>`;
const f1 = n => (+n).toFixed(1);
const ptsStr = pts => pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ');
const boxOf = (pts, pad) => { pad = pad || 2; const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad]; };
const poly = (C, pts, attrs) => C.raw(`<polyline points="${ptsStr(pts)}" fill="none" ${attrs}/>`, boxOf(pts));
const BOLD = 'font-weight="700"';

/* ---------- graph(o): axes, ticks, lines, shaded areas, notes ----------
 * o: {W, H, xmax, ymax, ymin, xt:[ticks], yt:[ticks], xl:'time (s)', yl:'v (m s⁻¹)',
 *     lines:[{pts:[[x,y]...], c, dash, w}], shade:[{pts}], notes:[{x, y, t, a, c, s}], guides:[[x1,y1,x2,y2]], dots:[[x,y]], box} */
function graph(o) {
  const C = canvas(), W = o.W || 190, H = o.H || 118, ymin = o.ymin || 0, ymax = o.ymax, xmax = o.xmax;
  const X = x => x / xmax * W, Y = y => -(y - ymin) / (ymax - ymin) * H, y0 = Y(0);
  C.raw(AXDEFS);
  (o.shade || []).forEach(sh => C.raw(`<polygon points="${ptsStr(sh.pts.map(p => [X(p[0]), Y(p[1])]))}" fill="${sh.fill || FILL}" stroke="none"/>`));
  (o.guides || []).forEach(g => C.line(X(g[0]), Y(g[1]), X(g[2]), Y(g[3]), `stroke="${LGREY}" stroke-width="1.5" stroke-dasharray="4 4"`));
  C.line(0, y0, W + 16, y0, `stroke="${MUTE}" stroke-width="1.5" marker-end="url(#axh)"`);
  C.line(0, Y(ymin), 0, -H - 16, `stroke="${MUTE}" stroke-width="1.5" marker-end="url(#axh)"`);
  (o.xt || []).forEach(t => { if (t === 0 && ymin < 0) return;
    if (t !== 0) C.line(X(t), y0, X(t), y0 + 4, `stroke="${MUTE}" stroke-width="1.2"`);
    C.text(X(t), y0 + 17, String(t), {size: 11}); });
  (o.yt || []).forEach(t => { if (t === 0 && ymin === 0) return;
    C.line(-4, Y(t), 0, Y(t), `stroke="${MUTE}" stroke-width="1.2"`);
    C.text(-7, Y(t) + 4, String(t), {size: 11, anchor: 'end'}); });
  if (o.xl) C.text(W + 16, y0 + 34, o.xl, {size: 12, fill: NAVY, anchor: 'end'});
  if (o.yl) C.text(8, -H - 22, o.yl, {size: 12, fill: NAVY, anchor: 'start'});
  (o.lines || []).forEach(ln => poly(C, ln.pts.map(p => [X(p[0]), Y(p[1])]),
    `stroke="${ln.c || NAVY}" stroke-width="${ln.w || 3}" stroke-linejoin="round"${ln.dash ? ' stroke-dasharray="6 4"' : ''}`));
  (o.dots || []).forEach(d => C.raw(`<circle cx="${f1(X(d[0]))}" cy="${f1(Y(d[1]))}" r="4" fill="${NAVY}"/>`, [X(d[0]) - 4, Y(d[1]) - 4, X(d[0]) + 4, Y(d[1]) + 4]));
  (o.notes || []).forEach(n => C.text(X(n.x), Y(n.y), n.t, {size: n.s || 12, anchor: n.a || 'middle', fill: n.c === 'teal' ? TEAL : n.c === 'navy' ? NAVY : MUTE, extra: BOLD}));
  if (o.box) C.raw('', o.box);
  return C.svg(o.alt || 'Graph', o.scale);
}
/* common graphs */
const vtGraph = (u, v, t, o) => graph(Object.assign({xmax: t * 1.15, ymax: Math.max(u, v) * 1.25, xt: [0, t], yt: [u, v].filter((x, i, a) => x && a.indexOf(x) === i),
  xl: 'time (s)', yl: 'velocity (m s⁻¹)', lines: [{pts: [[0, u], [t, v]]}], guides: [[t, 0, t, v], [0, v, t, v]]}, o || {}));
const ftGraph = (Fmax, dt, o) => graph(Object.assign({xmax: dt * 1.2, ymax: Fmax * 1.25, xt: [0, dt / 2, dt], yt: [Fmax], xl: 'time (s)', yl: 'force (N)',
  lines: [{pts: [[0, 0], [dt / 2, Fmax], [dt, 0]]}], guides: [[dt / 2, 0, dt / 2, Fmax], [0, Fmax, dt / 2, Fmax]]}, o || {}));

/* ---------- bars(stages, o): energy bar charts ----------
 * stages: [{t:'top', v:{k, g, s, d}, n:{k:'…'}}]   o: {types:['k','g'], max, H, nums} */
const BAR = {k: {l: 'E_k', c: TEAL}, g: {l: 'E_g', c: NAVY}, s: {l: 'E_s', c: AMBER}, d: {l: 'E_diss', c: GREY}};
function bars(stages, o) {
  o = o || {}; const C = canvas(), types = o.types || ['k', 'g'], H = o.H || 66, bw = 20, sp = 34, gap = 24, max = o.max || 1;
  const gw = (types.length - 1) * sp + bw; let x = 0;
  stages.forEach(st => {
    C.line(x - 5, 0, x + gw + 5, 0, `stroke="${MUTE}" stroke-width="1.5"`);
    types.forEach((t, ti) => { const v = (st.v || {})[t] || 0, h = v / max * H, bx = x + ti * sp;
      if (h > 0.5) C.raw(`<rect x="${f1(bx)}" y="${f1(-h)}" width="${bw}" height="${f1(h)}" fill="${BAR[t].c}"/>`, [bx, -h, bx + bw, 0]);
      C.label(BAR[t].l, bx + bw / 2, 13, 13, BAR[t].c === NAVY ? NAVY : BAR[t].c);
      if (o.nums && st.n && st.n[t] != null) C.text(bx + bw / 2, -h - 6, st.n[t], {size: 11, fill: NAVY}); });
    C.text(x + gw / 2, 40, st.t, {size: 12, fill: NAVY, extra: BOLD});
    C.raw('', [x - 6, -H - (o.nums ? 22 : 8), x + gw + 6, 46]);
    x += gw + gap;
  });
  return C.svg(o.alt || 'Energy bar chart', o.scale);
}

/* ---------- projectiles ---------- */
/* path points (px) for launch velocity (ux, uy) from height h0 (m) to the ground; s = px per metre */
function flight(ux, uy, h0, s, drag) {
  const pts = []; let x = 0, y = h0, vx = ux, vy = uy, t = 0; const dt = 0.002;
  pts.push([0, -h0 * s]);
  while (y >= 0 && t < 30) { const v = Math.hypot(vx, vy), k = drag || 0;
    const ax = -k * v * vx, ay = -G - k * v * vy; vx += ax * dt; vy += ay * dt; x += vx * dt; y += vy * dt; t += dt;
    if (Math.round(t / dt) % 10 === 0 || y < 0) pts.push([x * s, -Math.max(y, 0) * s]); }
  return pts;
}
const posAt = (ux, uy, h0, t) => [ux * t, h0 + uy * t - 0.5 * G * t * t];
/* projDiag(o): ledge + ground + path + dots with velocity components.
 * o: {ux, uy, h0, s, kv, times:[…], lab: index of the point to label, total: true (draw v), ledge: true, box} */
function projDiag(o) {
  const C = canvas(), s = o.s, kv = o.kv || 12, h0 = o.h0 || 0;
  const T = (o.uy + Math.sqrt(o.uy * o.uy + 2 * G * h0)) / G, R = o.ux * T;
  const gy = -h0 * s;   // launch height (ground is y = 0)
  C.line(-50, 0, R * s + 40, 0, `stroke="${GREY}" stroke-width="3"`);
  if (o.ledge && h0 > 0) { C.line(-50, gy, -4, gy, `stroke="${GREY}" stroke-width="3"`); C.line(-4, gy, -4, 0, `stroke="${GREY}" stroke-width="3"`); }
  poly(C, flight(o.ux, o.uy, h0, s), `stroke="${LGREY}" stroke-width="2"`);
  (o.times || [0, 0.5, 1]).forEach((fr, i) => {
    const t = fr * T, p = posAt(o.ux, o.uy, h0, t), px = p[0] * s, py = -p[1] * s, vy = o.uy - G * t;
    const lab = i === o.lab;
    if (o.comps !== false) {
      const Lx = o.ux * kv, Ly = Math.abs(vy) * kv;
      C.arrow(px, py, 0, Lx, {c: 'grey', start: 8});
      if (lab) C.label('v_x', px + 8 + Lx / 2, py - 15, 16, GREY);
      if (Ly > 4) { C.arrow(px, py, vy > 0 ? 90 : 270, Ly, {c: 'grey', start: 8});
        if (lab) C.label('v_y', px - 17, py + (vy > 0 ? -1 : 1) * (8 + Ly / 2), 16, GREY); }
    }
    C.dot(px, py, 6);
  });
  if (o.notes) o.notes.forEach(n => C.text(n.x, n.y, n.t, {size: n.s || 12, anchor: n.a || 'middle', fill: n.c === 'navy' ? NAVY : MUTE, extra: n.b ? BOLD : ''}));
  if (o.box) C.raw('', o.box);
  return C.svg(o.alt || 'Projectile path', o.scale);
}
/* path-shape options for "which path?" questions (all drawn in the same box) */
function pathShape(kind) {
  const C = canvas(), s = 110, h0 = 1.4, ux = 2.6, T = Math.sqrt(2 * h0 / G), R = ux * T, gy = -h0 * s, Rx = R * s;
  C.line(-40, 0, Rx + 40, 0, `stroke="${GREY}" stroke-width="3"`);
  C.line(-40, gy, -4, gy, `stroke="${GREY}" stroke-width="3"`); C.line(-4, gy, -4, 0, `stroke="${GREY}" stroke-width="3"`);
  let pts = [];
  if (kind === 'parabola') pts = flight(ux, 0, h0, s);
  if (kind === 'straight') pts = [[0, gy], [Rx, 0]];
  if (kind === 'cartoon') pts = [[0, gy], [Rx * 0.85, gy], [Rx, gy + 18], [Rx, 0]];
  if (kind === 'convex') for (let i = 0; i <= 30; i++) { const q = i / 30; pts.push([Rx * (1 - (1 - q) * (1 - q)), gy * (1 - q)]); }
  poly(C, pts, `stroke="${NAVY}" stroke-width="3" stroke-dasharray="7 5"`);
  C.dot(0, gy, 6);
  C.raw('', [-46, gy - 12, Rx + 46, 8]);
  return C.svg(`Possible path of a ball rolled off a ledge: ${kind}`);
}
/* two balls: one dropped, one launched horizontally, at equal time intervals */
function twoBalls() {
  const C = canvas(), s = 100, h0 = 1.6, ux = 3.0, T = Math.sqrt(2 * h0 / G), R = ux * T * s, xd = -46;
  C.line(xd - 30, 0, R + 36, 0, `stroke="${GREY}" stroke-width="3"`);
  poly(C, flight(ux, 0, h0, s), `stroke="${LGREY}" stroke-width="2"`);
  [0, 0.25, 0.5, 0.75, 1].forEach(fr => { const t = fr * T, y = -(h0 - 0.5 * G * t * t) * s, x = ux * t * s;
    if (fr > 0 && x - xd > 30) C.line(xd + 10, y, x - 10, y, `stroke="${LGREY}" stroke-width="1.5" stroke-dasharray="3 4"`);
    C.dot(xd, Math.min(y, -6), 6); C.dot(x, Math.min(y, -6), 6); });
  C.text(xd, 20, 'dropped', {size: 12, fill: NAVY});
  C.text(R + 30, 20, 'launched sideways', {size: 12, fill: NAVY, anchor: 'end'});
  return C.svg('Two balls released together from the same height: one dropped, one launched horizontally. At equal time intervals they are at the same heights, linked by dashed lines.');
}
/* launch velocity split into components */
function resolveDiag(theta, o) {
  o = o || {}; const C = canvas(), L = o.L || 110, t = rad(theta), cx = L * Math.cos(t), cy = -L * Math.sin(t);
  C.line(cx, 0, cx, cy, `stroke="${LGREY}" stroke-width="1.5" stroke-dasharray="3 4"`);
  C.line(0, cy, cx, cy, `stroke="${LGREY}" stroke-width="1.5" stroke-dasharray="3 4"`);
  C.arrow(0, 0, 0, cx - 10, {c: 'teal', dash: true, start: 10});
  C.arrow(0, 0, 90, -cy - 10, {c: 'teal', dash: true, start: 10});
  C.label(o.lx || 'u cos θ', cx / 2 + 6, 20, 16, TEAL);
  C.label(o.ly || 'u sin θ', -38, cy / 2, 16, TEAL);
  C.arrow(0, 0, theta, L - 10, {c: 'grey', l: 'u', start: 10});
  const r = 34; C.raw(`<path d="M ${r} 0 A ${r} ${r} 0 0 0 ${f1(r * Math.cos(t))} ${f1(-r * Math.sin(t))}" fill="none" stroke="${GREY}" stroke-width="1.5"/>`);
  C.text(46 * Math.cos(t / 2), -46 * Math.sin(t / 2) + 5, 'θ', {size: 15, extra: 'font-style="italic" font-family="Georgia,serif"', w: 9});
  C.dot(0, 0, 6);
  return C.svg(o.alt || `Launch velocity u at ${theta} degrees, split into a horizontal component u cos theta and a vertical component u sin theta`);
}
/* angled path with velocity at launch, top and landing, and the acceleration (teal) at each */
function topOfPath() {
  const C = canvas(), s = 23, u = 10, th = rad(55), ux = u * Math.cos(th), uy = u * Math.sin(th), T = 2 * uy / G, R = ux * T * s, kv = 4.6;
  C.line(-24, 0, R + 30, 0, `stroke="${GREY}" stroke-width="3"`);
  poly(C, flight(ux, uy, 0, s), `stroke="${LGREY}" stroke-width="2"`);
  const pt = fr => { const t = fr * T, p = posAt(ux, uy, 0, t); return {x: p[0] * s, y: -p[1] * s, vx: ux, vy: uy - G * t}; };
  [0, 0.5, 1].forEach((fr, i) => { const p = pt(fr), ang = Math.atan2(p.vy, p.vx) * 180 / Math.PI, sp = Math.hypot(p.vx, p.vy);
    C.arrow(p.x, p.y, ang, sp * kv, {c: 'grey', start: 8, l: i === 1 ? 'v' : null});
    C.arrow(p.x, p.y, 270, 34, {c: 'teal', start: 8, l: i === 1 ? 'a' : null});
    C.dot(p.x, p.y, 6); });
  C.text(R / 2 - 18, -uy * uy / (2 * G) * s - 10, 'P', {size: 14, fill: NAVY, extra: BOLD});
  return C.svg('Path of a ball launched at an angle. At the launch point, the top (P) and the landing point the velocity is shown as a dashed grey arrow along the path; at the top it is horizontal. A teal acceleration arrow points straight down at every point, the same length each time.');
}
/* air resistance: ideal path (dashed grey) and another path (solid navy) */
function airPaths(kind, o) {
  o = o || {}; const C = canvas(), s = 5.0, u = 22, th = rad(48), ux = u * Math.cos(th), uy = u * Math.sin(th);
  const ideal = flight(ux, uy, 0, s), R = ideal[ideal.length - 1][0];
  // Stylised (exaggerated) shapes so the difference is easy to see on a phone: the peak with air resistance
  // sits well past halfway and the path comes down more steeply than it went up.
  const Hi = Math.max(...ideal.map(p => -p[1]));
  const arch = (Rr, Hr, peak) => { const pts = [], xa = Rr * peak;
    for (let i = 0; i <= 40; i++) { const x = Rr * i / 40, q = x <= xa ? 1 - x / xa : (x - xa) / (Rr - xa); pts.push([x, -Hr * (1 - q * q)]); } return pts; };
  let real;
  if (kind === 'drag') real = arch(R * 0.62, Hi * 0.66, 0.66);
  if (kind === 'mirror') real = arch(R * 0.62, Hi * 0.66, 0.34);
  if (kind === 'lowsym') real = arch(R * 0.7, Hi * 0.62, 0.5);
  if (kind === 'higher') real = flight(ux * 1.1, uy * 1.1, 0, s);
  C.line(-14, 0, R * 1.25 + 10, 0, `stroke="${GREY}" stroke-width="3"`);
  poly(C, ideal, `stroke="${GREY}" stroke-width="2.5" stroke-dasharray="6 5"`);
  if (real) poly(C, real, `stroke="${NAVY}" stroke-width="3"`);
  C.dot(0, 0, 6);
  if (o.legend !== false) {
    C.line(0, 26, 30, 26, `stroke="${GREY}" stroke-width="2.5" stroke-dasharray="6 5"`); C.text(38, 30, 'no air resistance', {size: 12, anchor: 'start'});
    C.line(0, 46, 30, 46, `stroke="${NAVY}" stroke-width="3"`); C.text(38, 50, o.realLabel || 'with air resistance', {size: 12, anchor: 'start'});
  }
  C.raw('', [-16, -uy * uy / (2 * G) * s * 1.25 - 8, R * 1.25 + 14, o.legend === false ? 8 : 54]);
  return C.svg(o.alt || 'Two paths of a launched ball: dashed, with no air resistance; solid, another path');
}

/* ---------- collisions ---------- */
/* rows: [{t:'Before', b:[{x, m, v, vl, r}], wall}]; v in m s⁻¹ (sign = direction), drawn as dashed grey arrows */
function collide(rows, o) {
  o = o || {}; const C = canvas(), rowH = o.rowH || 92, k = o.k || 10;
  rows.forEach((row, ri) => { const y = ri * rowH, xs = row.b.map(b => b.x);
    C.text(Math.min(...xs) - 26, y - 40, row.t, {size: 12, fill: NAVY, anchor: 'start', extra: BOLD});
    if (row.wall != null) { C.line(row.wall, y - 26, row.wall, y + 22, `stroke="${GREY}" stroke-width="5"`); }
    row.b.forEach(b => {
      C.dot(b.x, y, b.r || 8);
      C.text(b.x, y + 28, b.m, {size: 12, fill: NAVY});
      if (b.v) { const L = 14 + Math.abs(b.v) * k, sg = Math.sign(b.v);
        C.arrow(b.x, y, sg > 0 ? 0 : 180, L, {c: 'grey', start: (b.r || 8) + 4});
        C.text(b.x + sg * ((b.r || 8) + 4 + L / 2), y - 13, b.vl || `${Math.abs(b.v)} m s⁻¹`, {size: 12}); }
      else C.text(b.x, y - 17, b.vl || 'at rest', {size: 12});
    });
  });
  if (o.box) C.raw('', o.box);
  return C.svg(o.alt || 'Before and after a collision: objects drawn as dots, velocities as dashed grey arrows');
}

/* ---------- work, springs and energy scenes ---------- */
function workDiag(o) {
  o = o || {}; const C = canvas(), d = o.d || 160;
  C.line(-30, 9, d + 60, 9, `stroke="${GREY}" stroke-width="3"`);
  C.raw(`<circle cx="${d}" cy="0" r="8" fill="#fff" stroke="${LGREY}" stroke-width="2"/>`, [d - 9, -9, d + 9, 9]);
  C.arrow(0, 0, 0, o.fl || 70, {l: 'F', dy: -10});
  C.line(0, 30, d, 30, `stroke="${TEAL}" stroke-width="2" marker-end="url(#aht)"`);
  C.line(0, 22, 0, 38, `stroke="${TEAL}" stroke-width="2"`);
  C.text(d / 2, 50, o.sl || 'distance moved, s', {size: 12, fill: TEAL, extra: BOLD});
  C.dot(0, 0);
  return C.svg(o.alt || 'An object pushed by a force F along a surface; it moves a distance s in the direction of the force (shown below as a teal arrow); its final position is a pale circle');
}
/* object moving in a circle (top view): velocity along the path, net force to the centre, at right angles */
function perpCircle() {
  const C = canvas(), R = 70;
  C.raw(`<circle cx="0" cy="0" r="${R}" fill="none" stroke="${LGREY}" stroke-width="2" stroke-dasharray="5 5"/>`, [-R - 2, -R - 2, R + 2, R + 2]);
  C.raw(`<circle cx="0" cy="0" r="4" fill="${MUTE}"/>`, [-4, -4, 4, 4]);
  C.arrow(R, 0, 90, 44, {c: 'grey', l: 'v', start: 12});
  C.arrow(R, 0, 180, 40, {c: 'teal', l: 'F_net', side: false, dy: 22, start: 11});
  C.raw(`<path d="M ${R - 14} 0 L ${R - 14} -14 L ${R} -14" fill="none" stroke="${MUTE}" stroke-width="1.5"/>`);
  C.dot(R, 0);
  return C.svg('Top view of an object moving in a circle: velocity along the circle, net force towards the centre, at right angles to each other');
}
/* spring: natural length (top) and stretched by Δx (bottom), wall on the left, object as a dot */
function springDiag(o) {
  o = o || {}; const C = canvas(), L0 = 105, dx = o.dx || 55, rowH = 70;
  const zig = (x0, x1, y) => { const n = 10, pts = [[x0, y], [x0 + 8, y]]; const w = (x1 - x0 - 16) / n;
    for (let i = 0; i < n; i++) pts.push([x0 + 8 + w * (i + 0.5), y + (i % 2 ? 9 : -9)]); pts.push([x1 - 8, y], [x1, y]); return pts; };
  [0, 1].forEach(r => { const y = r * rowH, end = L0 + (r ? dx : 0);
    C.line(0, y - 26, 0, y + 26, `stroke="${GREY}" stroke-width="5"`);
    poly(C, zig(2, end - 9, y), `stroke="${NAVY}" stroke-width="2"`);
    C.dot(end, y);
    C.text(-10, y + 4, r ? 'stretched' : 'natural length', {size: 12, anchor: 'end', fill: NAVY, extra: BOLD});
  });
  C.line(L0, -30, L0, rowH + 44, `stroke="${LGREY}" stroke-width="1.5" stroke-dasharray="3 4"`);
  C.line(L0, rowH + 34, L0 + dx - 2, rowH + 34, `stroke="${TEAL}" stroke-width="2" marker-end="url(#aht)"`);
  C.text(L0 + dx / 2, rowH + 54, 'Δx', {size: 15, fill: TEAL, extra: 'font-style="italic" font-weight="700" font-family="Georgia,serif"', w: 18});
  if (o.force !== false) C.arrow(L0 + dx, rowH, 0, 54, {l: 'F', start: 10});
  return C.svg('A spring fixed to a wall, shown at its natural length and stretched by delta x; delta x is measured from the natural length; a force F pulls the end');
}
/* hill for energy questions: a dot at the top (A) and the bottom (B), with the height drop marked */
function hillDiag(o) {
  o = o || {}; const C = canvas(), W = 230, H = 90;
  const pts = []; for (let i = 0; i <= 40; i++) { const q = i / 40; pts.push([q * W, -H * (0.5 + 0.5 * Math.cos(Math.PI * q))]); }
  C.line(-10, 0, W + 30, 0, `stroke="${GREY}" stroke-width="3"`);
  poly(C, pts, `stroke="${GREY}" stroke-width="3"`);
  C.dot(0, -H - 8, 7); C.dot(W + 4, -8, 7);
  C.text(0, -H - 24, 'A', {size: 14, fill: NAVY, extra: BOLD}); C.text(W + 4, -24, 'B', {size: 14, fill: NAVY, extra: BOLD});
  C.line(W + 30, -H - 8, W + 30, -10, `stroke="${TEAL}" stroke-width="2" marker-end="url(#aht)"`);
  C.text(W + 38, -H / 2, o.hl || 'Δh', {size: 14, fill: TEAL, anchor: 'start', extra: BOLD});
  return C.svg(o.alt || 'A slope from point A at the top to point B at the bottom, with the drop in height marked');
}
/* ---------- diagrams used in lessons 10–12 ---------- */
const VT1 = () => vtGraph(2, 14, 6, {shade: [{pts: [[0, 0], [0, 2], [6, 14], [6, 0]]}],
  notes: [{x: 3.6, y: 3.5, t: 'area = displacement', c: 'teal'}, {x: 0.3, y: 16.3, t: 'gradient = acceleration', c: 'navy', a: 'start'}],
  alt: 'Velocity–time graph: a straight line from 2 m/s at time 0 to 14 m/s at 6 s; the gradient is the acceleration and the shaded area under the line is the displacement'});
const VTflat = () => graph({xmax: 7, ymax: 10, xt: [0, 6], yt: [8], xl: 'time (s)', yl: 'velocity (m s⁻¹)', lines: [{pts: [[0, 8], [6, 8]]}],
  alt: 'Velocity–time graph: a horizontal line at 8 m/s from 0 to 6 s'});
const VTdown = () => vtGraph(20, 0, 4, {alt: 'Velocity–time graph: a straight line from 20 m/s at time 0 down to 0 at 4 s'});
const VTup = () => vtGraph(0, 12, 4, {alt: 'Velocity–time graph: a straight line from 0 at time 0 up to 12 m/s at 4 s'});
/* thrown straight up: u up (grey), a down (teal), positive direction marked */
function upDown() {
  const C = canvas();
  C.arrow(0, 0, 90, 60, {c: 'grey', l: 'u'});
  C.arrow(0, 0, 270, 44, {c: 'teal', l: 'a'});
  C.line(-90, 50, -90, -60, `stroke="${NAVY}" stroke-width="2" marker-end="url(#ah)"`);
  C.text(-90, -82, '+', {size: 18, fill: NAVY, extra: BOLD, w: 10});
  C.text(-90, 72, 'positive', {size: 12, fill: NAVY});
  C.dot(0, 0);
  return C.svg('A ball thrown straight up: its initial velocity u points up (dashed grey); its acceleration a points down (teal); up is chosen as positive');
}
const BALLFBD = () => fbd([{l: 'F_g', a: 270, n: 1}], {v: {a: -25, at: [58, -42]}, alt: 'A projectile at any point on its path: only the force due to gravity acts, straight down; its velocity is shown apart as a dashed grey arrow'});
const projBench = () => projDiag({ux: 3.0, uy: 0, h0: 1.6, s: 120, kv: 12, ledge: true, times: [0, 0.4, 0.8], lab: 2,
  alt: 'A ball rolling off a bench. At three points the horizontal velocity component (v x) is the same length; the vertical component (v y) grows downwards'});
const L2 = [
/* ============================================================ 10 TOOLKIT: CONSTANT ACCELERATION */
{ id:'U3A1-10', area:'Unit 3 AOS 1 · Toolkit', title:'Constant acceleration: equations and graphs',
  kk:'Key science skills: revising the constant-acceleration equations and velocity–time graphs, needed for projectiles',
  pretrain:[
    {term:'Displacement (s)', def:'The change in position, <span class="key">with direction</span>. Unit: m.'},
    {term:'Initial and final velocity (u and v)', def:'The velocity at the <span class="key">start</span> (u) and the <span class="key">end</span> (v) of the time interval. Unit: m s⁻¹.'},
    {term:'Acceleration (a)', def:'The rate of change of velocity: <span class="key">a = (v − u) ÷ t</span>. Unit: m s⁻².'},
    {term:'Constant acceleration', def:'Acceleration that does not change. The five equations of motion <span class="key">only</span> work when the acceleration is constant.'}
  ],
  teach:[
    {type:'rule', title:'Five equations, five quantities', html:`
      <p>Each equation leaves out one of s, u, v, a and t. All five are on your formula sheet.</p>
      <table class="mini"><tr><th>Equation</th><th>Leaves out</th></tr>
      <tr><td>v = u + at</td><td>s</td></tr><tr><td>s = ut + ½at²</td><td>v</td></tr><tr><td>s = vt − ½at²</td><td>u</td></tr>
      <tr><td>v² = u² + 2as</td><td>t</td></tr><tr><td>s = ½(u + v)t</td><td>a</td></tr></table>
      <p><b>Method:</b> write down s, u, v, a and t, marking each as known, wanted, or neither. Use the equation that leaves out the "neither" quantity.</p>`,
      qc:[{id:'U3A1-10-q1', type:'num', q:'A car starts from rest and accelerates at 2.0 m s⁻² for 5.0 s. What is its final velocity?', answer:10, unit:'m s⁻¹',
        diag:[{v:25, m:'That is the distance travelled (½at²). For velocity, use v = u + at.'},{v:7, m:'Multiply a by t: v = u + at = 0 + 2.0 × 5.0.'},{v:2.5, m:'Multiply, don’t divide: v = u + at.'}],
        explain:'v = u + at = 0 + 2.0 × 5.0 = 10 m s⁻¹.'}]},
    {type:'diagram', title:'Choose a positive direction — and keep it', svg:upDown(),
      caption:'A ball thrown straight up. With up as positive, u is positive and a = −9.8 m s⁻² (gravity points down).',
      html:`<p>Signs matter. Pick a positive direction at the start and give every vector a sign. At the highest point, <b>v = 0</b> — but the acceleration is still −9.8 m s⁻².</p>`,
      qc:[{id:'U3A1-10-q2', type:'num', q:'A ball is thrown straight up at 15 m s⁻¹. Taking up as positive, how long does it take to reach the top?', answer:1.531, unit:'s',
        diag:[{v:147, m:'Divide: t = (v − u) ÷ a = (0 − 15) ÷ (−9.8).'},{v:0.6533, m:'t = (v − u) ÷ a, not a ÷ u.'}],
        explain:'At the top v = 0: t = (0 − 15) ÷ (−9.8) = 1.5 s.'}]},
    {type:'diagram', title:'Velocity–time graphs', svg:VT1(),
      caption:'The gradient of a velocity–time graph is the acceleration. The area under it is the displacement.',
      html:`<p class="eqn">gradient = (v − u) ÷ t &nbsp;·&nbsp; area = ½(u + v)t</p>`,
      qc:[{id:'U3A1-10-q3', type:'num', q:'Use the graph: what is the acceleration?', answer:2, unit:'m s⁻²',
        diag:[{v:2.333, m:'Use the change in velocity: (14 − 2) ÷ 6.'},{v:48, m:'That is the area (displacement). Acceleration is the gradient.'},{v:0.5, m:'Gradient = rise ÷ run = (14 − 2) ÷ 6, not 6 ÷ 12.'}],
        explain:'(14 − 2) ÷ 6 = 2.0 m s⁻².'},
        {id:'U3A1-10-q4', type:'num', q:'Use the graph: what is the displacement over the 6.0 s?', answer:48, unit:'m',
        diag:[{v:84, m:'The area is a trapezium, not a rectangle: ½(2 + 14) × 6.'},{v:36, m:'That is only the triangle. Add the rectangle under it: ½(2 + 14) × 6.'},{v:2, m:'That is the gradient (acceleration). Displacement is the area.'}],
        explain:'Area = ½(2 + 14) × 6 = 48 m.'}]},
    {type:'contrast', title:'Using the equations: correct or not?', exLabel:'Correct', nonLabel:'Error',
      examples:[
        {text:'Finding the time to stop when you know u, v and a: use v = u + at.', why:'s isn’t known or needed, so use the equation without s.'},
        {text:'A dropped ball: u = 0 and a = 9.8 m s⁻², taking down as positive.', why:'Every vector points down, so all are positive.'}],
      nonexamples:[
        {text:'Using distance ÷ time for a car that is speeding up, and calling it the final speed.', why:'That gives the average velocity, not v.'},
        {text:'Taking up as positive and then using a = +9.8 m s⁻² for a ball thrown up.', why:'Gravity points down, so a = −9.8 m s⁻².'},
        {text:'Using the equations for a car whose acceleration keeps changing.', why:'They only apply when the acceleration is constant.'}],
      ask:'Correct use, or an error?', askOptions:['✓ Correct','✗ Error']}
  ],
  worked:[
    {title:'Dropped from a height', prompt:'A ball is dropped from rest from a height of 20 m. Ignoring air resistance, how long does it take to reach the ground?',
     steps:['Take down as positive: s = 20 m, u = 0, a = 9.8 m s⁻², t = ?','v is not known and not needed → use s = ut + ½at².','20 = 0 + ½ × 9.8 × t² → t² = 40 ÷ 9.8 = 4.08.','t = √4.08. Keys: '+K('√ 4 0 ÷ 9 . 8 ) =')],
     answer:'<b>t = 2.0 s</b> (2.02 s).'}
  ],
  faded:[
    {title:'Your turn', prompt:'A car travelling at 25 m s⁻¹ brakes to a stop in 50 m.',
     given:['Forwards is positive. u = 25, v = 0, s = 50, a = ? (t isn’t needed)','Use v² = u² + 2as → 0 = 25² + 2 × a × 50.'],
     item:{id:'U3A1-10-f1', type:'num', q:'So the acceleration is…', answer:-6.25, unit:'m s⁻²',
       diag:[{v:-0.25, m:'Square u: 0 = 625 + 100a.'},{v:-12.5, m:'Use 2as = 2 × a × 50 = 100a, so a = −625 ÷ 100.'}],
       explain:'a = −625 ÷ 100 = −6.25 m s⁻² (negative: it is slowing down).', hint:'Rearrange: a = (v² − u²) ÷ 2s.'}}
  ],
  practice:[
    {id:'U3A1-10-p1', type:'num', q:'A car starts from rest and accelerates at 3.0 m s⁻² for 4.0 s. How far does it travel?', answer:24, unit:'m',
     diag:[{v:12, m:'That is the final velocity (at). Distance: s = ut + ½at².'},{v:48, m:'Remember the ½: s = ½at².'}], explain:'s = 0 + ½ × 3.0 × 4.0² = 24 m.',
     gen:()=>{const a=rnd(1.5,4,1), t=rnd(2,8,0);return {q:`A car starts from rest and accelerates at ${a} m s⁻² for ${t}.0 s. How far does it travel?`, answer:0.5*a*t*t, diag:[{v:a*t,m:'That is the final velocity. Distance: s = ut + ½at².'},{v:a*t*t,m:'Remember the ½: s = ½at².'}]};}},
    {id:'U3A1-10-p2', type:'mc', q:'You know u, a and s, and want v. The time isn’t given. Which equation should you use?', options:['v² = u² + 2as','v = u + at','s = ut + ½at²','s = ½(u + v)t'], answer:0,
     explain:'t is neither known nor wanted, so use the equation without t.', fb:{1:'That needs t, which you don’t have.',2:'That doesn’t include v.',3:'That needs t.'}},
    {id:'U3A1-10-p3', type:'mc', stem:VTflat(), q:'What is this object doing?', options:['Moving at a steady 8 m s⁻¹','Standing still','Speeding up at 8 m s⁻²','Slowing down at a steady rate'], answer:0,
     explain:'A horizontal line on a velocity–time graph means constant velocity.', fb:{1:'The velocity is 8 m s⁻¹, not zero.',2:'A flat line has zero gradient, so zero acceleration.'}},
    {id:'U3A1-10-p4', type:'tf', q:'The area under a velocity–time graph gives the acceleration.', answer:false, explain:'False: the area gives the displacement; the gradient gives the acceleration.'},
    {id:'U3A1-10-p5', type:'num', q:'A ball is thrown straight up at 12 m s⁻¹. How high does it rise?', answer:7.347, unit:'m',
     diag:[{v:14.69, m:'Remember the 2: s = u² ÷ (2 × 9.8).'},{v:1.224, m:'That is the time to the top. Height: use v² = u² + 2as with v = 0.'}], explain:'0 = 12² − 2 × 9.8 × s → s = 144 ÷ 19.6 = 7.3 m.',
     gen:()=>{const u=rnd(8,20,0);return {q:`A ball is thrown straight up at ${u} m s⁻¹. How high does it rise?`, answer:u*u/(2*G), diag:[{v:u*u/G,m:'Remember the 2: s = u² ÷ (2 × 9.8).'},{v:u/G,m:'That is the time to the top.'}]};}},
    {id:'U3A1-10-p6', type:'num', stem:VTdown(), q:'Use the graph: what is the acceleration?', answer:-5, unit:'m s⁻²',
     diag:[{v:40, m:'That is the area (displacement). Acceleration is the gradient.'},{v:-0.2, m:'Gradient = change in velocity ÷ time = (0 − 20) ÷ 4.'}], explain:'(0 − 20) ÷ 4 = −5.0 m s⁻² (it is slowing down).'}
  ],
  check:[
    {id:'U3A1-10-c1', type:'num', q:'A trolley starts from rest and accelerates at 2.5 m s⁻² for 6.0 s. What is its final velocity?', answer:15, unit:'m s⁻¹',
     diag:[{v:45, m:'That is the distance (½at²). Use v = u + at.'},{v:8.5, m:'Multiply a by t.'}], explain:'v = 0 + 2.5 × 6.0 = 15 m s⁻¹.',
     gen:()=>{const a=rnd(1.5,4,1), t=rnd(3,9,0);return {q:`A trolley starts from rest and accelerates at ${a} m s⁻² for ${t}.0 s. What is its final velocity?`, answer:a*t, diag:[{v:0.5*a*t*t,m:'That is the distance. Use v = u + at.'},{v:a+t,m:'Multiply a by t.'}]};}},
    {id:'U3A1-10-c2', type:'num', q:'A stone is dropped from rest from a height of 45 m. How long does it take to reach the ground?', answer:3.030, unit:'s',
     diag:[{v:9.184, m:'Take the square root: t = √(2s ÷ g).'},{v:2.143, m:'Include the 2: t = √(2s ÷ g).'}], explain:'45 = ½ × 9.8 × t² → t = √(90 ÷ 9.8) = 3.0 s.',
     gen:()=>{const h=rnd(10,80,0);return {q:`A stone is dropped from rest from a height of ${h} m. How long does it take to reach the ground?`, answer:Math.sqrt(2*h/G), diag:[{v:2*h/G,m:'Take the square root.'},{v:Math.sqrt(h/G),m:'Include the 2.'}]};}},
    {id:'U3A1-10-c3', type:'num', stem:VTup(), q:'Use the graph: what is the displacement over the 4.0 s?', answer:24, unit:'m',
     diag:[{v:48, m:'The area is a triangle: ½ × base × height.'},{v:3, m:'That is the gradient (acceleration). Displacement is the area.'}], explain:'½ × 4 × 12 = 24 m.'},
    {id:'U3A1-10-c4', type:'mc', q:'A ball is thrown straight up. Taking up as positive, what is its acceleration on the way up and on the way down?', options:['−9.8 m s⁻² the whole time','−9.8 m s⁻² up, +9.8 m s⁻² down','+9.8 m s⁻² up, −9.8 m s⁻² down','Zero at the top, −9.8 m s⁻² elsewhere'], answer:0,
     explain:'Gravity always points down, so a = −9.8 m s⁻² throughout — even at the top.'},
    {id:'U3A1-10-c5', type:'tf', q:'At the highest point, a ball thrown straight up has zero velocity but is still accelerating.', answer:true, explain:'True: v = 0 at the top, but a = 9.8 m s⁻² downwards.'}
  ]
},
/* ============================================================ 11 HORIZONTAL LAUNCH */
{ id:'U3A1-11', area:'Unit 3 AOS 1 · Projectiles', title:'Projectiles launched horizontally',
  kk:'Investigate and analyse the motion of projectiles near Earth’s surface (horizontal launch)',
  pretrain:[
    {term:'Projectile', def:'An object moving through the air with <span class="key">only F<sub>g</sub></span> acting on it (ignoring air resistance).'},
    {term:'Components (v<sub>x</sub> and v<sub>y</sub>)', def:'The velocity split into a <span class="key">horizontal</span> part (v<sub>x</sub>) and a <span class="key">vertical</span> part (v<sub>y</sub>). The two parts are treated separately.'},
    {term:'Time of flight', def:'The total time the projectile is in the air. It is set by the <span class="key">vertical</span> motion.'},
    {term:'Range', def:'The <span class="key">horizontal distance</span> travelled before landing.'}
  ],
  teach:[
    {type:'diagram', title:'One path, two motions', svg:projBench(),
      caption:'A ball rolls off a bench. The horizontal component v<sub>x</sub> stays the same length. The vertical component v<sub>y</sub> starts at zero and grows downwards by 9.8 m s⁻¹ every second.',
      qc:[{id:'U3A1-11-q1', type:'mc', q:'A ball rolls off a table. Ignoring air resistance, what happens to its horizontal velocity as it falls?', options:['It stays the same','It increases','It decreases to zero','It becomes vertical'], answer:0,
        explain:'No horizontal force acts, so the horizontal velocity doesn’t change.', fb:{2:'Nothing pushes it backwards, so it doesn’t slow down horizontally.'}}]},
    {type:'diagram', title:'Only one force', svg:pair2(BALLFBD(), '✓ Only F<sub>g</sub>; velocity shown apart', fbd([{l:'F_g', a:270}, {l:'F_forward', a:0, n:0.7}], {alt:'Error: a forward force drawn on a projectile'}), '✗ No forward force'),
      caption:'After launch, nothing pushes the ball forwards. Only F<sub>g</sub> acts, so its acceleration is 9.8 m s⁻² straight down at every point.',
      qc:[{id:'U3A1-11-q2', type:'mc', diagramOptions:true, q:'Which free-body diagram shows a projectile partway along its path (no air resistance)?',
        options:[OPT(fbd([{l:'F_g',a:270}])), OPT(fbd([{l:'F_g',a:270},{l:'F_forward',a:0,n:0.7}])), OPT(fbd([{l:'F_forward',a:0,n:0.7}])), OPT(fbd([{l:'F_g',a:270},{l:'F_N',a:90}]))], answer:0,
        explain:'Only F<sub>g</sub> acts.', fb:{1:'Nothing pushes it forwards after launch.',2:'Gravity acts the whole time.',3:'Nothing touches it, so there is no normal force.'}}]},
    {type:'rule', title:'Treat each direction separately', html:`
      <table class="mini"><tr><th></th><th>Horizontal</th><th>Vertical</th></tr>
      <tr><td>Acceleration</td><td>0</td><td>9.8 m s⁻² down</td></tr>
      <tr><td>Starting velocity</td><td>the launch speed</td><td>0 (horizontal launch)</td></tr>
      <tr><td>Equation</td><td>range = v<sub>x</sub> × t</td><td>height = ½gt² &nbsp;·&nbsp; v<sub>y</sub> = gt</td></tr></table>
      <p><b>Method:</b> ① vertical: use the height to find t. ② horizontal: range = v<sub>x</sub> × t.</p>
      <p><b>Speed at any point:</b> v = √(v<sub>x</sub>² + v<sub>y</sub>²).</p>`,
      qc:[{id:'U3A1-11-q3', type:'num', q:'A ball rolls off a bench 1.25 m high. How long does it take to reach the floor?', answer:0.5051, unit:'s',
        diag:[{v:0.2551, m:'Take the square root: t = √(2h ÷ g).'},{v:0.3571, m:'Include the 2: t = √(2h ÷ g).'}], explain:'1.25 = ½ × 9.8 × t² → t = √(2.5 ÷ 9.8) = 0.51 s.'}]},
    {type:'diagram', title:'Dropped and launched together', svg:twoBalls(),
      caption:'Released at the same moment from the same height: at every instant the two balls are at the same height, so they land together. The horizontal motion doesn’t change the vertical motion.',
      qc:[{id:'U3A1-11-q4', type:'tf', q:'A ball launched horizontally from a table lands at the same time as a ball dropped from the same height at the same moment.', answer:true, explain:'True: both have the same vertical motion (u<sub>y</sub> = 0, a = 9.8 m s⁻² down).'}]}
  ],
  worked:[
    {title:'Off the bench', prompt:'A ball rolls off a 1.25 m high bench at 3.0 m s⁻¹. How far from the bench does it land?',
     steps:['Vertical: u<sub>y</sub> = 0, a = 9.8 m s⁻² down, height 1.25 m → t = √(2 × 1.25 ÷ 9.8) = 0.505 s.','Horizontal: no acceleration, so v<sub>x</sub> stays 3.0 m s⁻¹.','Range = v<sub>x</sub> × t = 3.0 × 0.505. Keys: '+K('3 × √ 2 × 1 . 2 5 ÷ 9 . 8 ) =')],
     answer:'<b>1.5 m</b> (1.52 m) from the bench.'}
  ],
  faded:[
    {title:'Your turn', prompt:'A stone is thrown horizontally at 12 m s⁻¹ from the top of a 20 m cliff.',
     given:['Vertical: t = √(2 × 20 ÷ 9.8) = 2.02 s.','Horizontal: v<sub>x</sub> = 12 m s⁻¹, constant.'],
     item:{id:'U3A1-11-f1', type:'num', q:'So the stone lands this far from the base of the cliff…', answer:24.24, unit:'m',
       diag:[{v:240, m:'Use the time, not the height: range = v<sub>x</sub> × t.'},{v:5.94, m:'Multiply: range = v<sub>x</sub> × t.'}], explain:'12 × 2.02 = 24 m.', hint:'range = v<sub>x</sub> × t'}}
  ],
  practice:[
    {id:'U3A1-11-p1', type:'num', q:'A marble rolls off a 0.80 m high table. How long is it in the air?', answer:0.4041, unit:'s',
     diag:[{v:0.1633, m:'Take the square root: t = √(2h ÷ g).'},{v:0.2857, m:'Include the 2: t = √(2h ÷ g).'}], explain:'t = √(1.6 ÷ 9.8) = 0.40 s.',
     gen:()=>{const h=rnd(0.6,2.0,2);return {q:`A marble rolls off a ${h} m high table. How long is it in the air?`, answer:Math.sqrt(2*h/G), diag:[{v:2*h/G,m:'Take the square root.'},{v:Math.sqrt(h/G),m:'Include the 2.'}]};}},
    {id:'U3A1-11-p2', type:'num', q:'A ball is launched horizontally at 8.0 m s⁻¹ from a height of 5.0 m. How far away does it land?', answer:8.081, unit:'m',
     diag:[{v:40, m:'Use the time of flight, not the height: range = v<sub>x</sub> × t.'},{v:5.714, m:'Include the 2: t = √(2h ÷ g).'}], explain:'t = √(10 ÷ 9.8) = 1.01 s; range = 8.0 × 1.01 = 8.1 m.',
     gen:()=>{const u=rnd(3,12,0), h=rnd(2,15,0);const t=Math.sqrt(2*h/G);return {q:`A ball is launched horizontally at ${u}.0 m s⁻¹ from a height of ${h}.0 m. How far away does it land?`, answer:u*t, diag:[{v:u*h,m:'Use the time, not the height.'},{v:u*Math.sqrt(h/G),m:'Include the 2.'}]};}},
    {id:'U3A1-11-p3', type:'mc', diagramOptions:true, wide:true, q:'Which dashed path shows a ball rolling off a ledge (no air resistance)?',
     options:[OPT(pathShape('parabola')), OPT(pathShape('straight')), OPT(pathShape('cartoon')), OPT(pathShape('convex'))], answer:0,
     explain:'Constant v<sub>x</sub> with v<sub>y</sub> growing steadily gives a smooth curve that gets steeper.', fb:{1:'A straight line would need v<sub>y</sub> to stay constant.',2:'It starts falling straight away; there is no "pause" before dropping.',3:'This path flattens out, as if it were slowing down vertically.'}},
    {id:'U3A1-11-p4', type:'tf', q:'A heavier ball rolled off the same table at the same speed lands further away.', answer:false, explain:'False: mass doesn’t affect the time to fall or v<sub>x</sub>.'},
    {id:'U3A1-11-p5', type:'num', q:'A ball is thrown horizontally from a 20 m high tower. What is its vertical velocity when it hits the ground?', answer:19.80, unit:'m s⁻¹',
     diag:[{v:392, m:'That is v<sub>y</sub>². Take the square root.'},{v:2.020, m:'That is the time. Vertical velocity: v<sub>y</sub> = gt, or v<sub>y</sub>² = 2gh.'}], explain:'v<sub>y</sub> = √(2 × 9.8 × 20) = 20 m s⁻¹.'},
    {id:'U3A1-11-p6', type:'mc', typed:{accept:['2.0 m s⁻¹','2.0','2','2 m/s','2.0 m/s']}, q:'A ball rolls off a table at 2.0 m s⁻¹. What is its horizontal velocity 0.30 s later?', options:['2.0 m s⁻¹','2.9 m s⁻¹','3.6 m s⁻¹','0.60 m s⁻¹'], answer:0,
     explain:'The horizontal velocity doesn’t change.', fb:{1:'That is v<sub>y</sub> (9.8 × 0.30). The question asks about v<sub>x</sub>.',2:'That is the speed (√(2.0² + 2.9²)). The horizontal part is still 2.0.',3:'That is the distance moved (2.0 × 0.30).'}}
  ],
  check:[
    {id:'U3A1-11-c1', type:'num', q:'A ball rolls off a 1.8 m high wall at 4.0 m s⁻¹. How far from the wall does it land?', answer:2.424, unit:'m',
     diag:[{v:7.2, m:'Use the time, not the height.'},{v:1.714, m:'Include the 2: t = √(2h ÷ g).'}], explain:'t = √(3.6 ÷ 9.8) = 0.606 s; range = 4.0 × 0.606 = 2.4 m.',
     gen:()=>{const u=rnd(2,8,0), h=rnd(1,5,1);const t=Math.sqrt(2*h/G);return {q:`A ball rolls off a ${h} m high wall at ${u}.0 m s⁻¹. How far from the wall does it land?`, answer:u*t, diag:[{v:u*h,m:'Use the time, not the height.'},{v:u*Math.sqrt(h/G),m:'Include the 2.'}]};}},
    {id:'U3A1-11-c2', type:'num', q:'A marble rolls off a 0.80 m high table and lands 0.60 m from its base. At what speed did it leave the table?', answer:1.485, unit:'m s⁻¹',
     diag:[{v:0.2424, m:'Divide: v<sub>x</sub> = range ÷ time.'},{v:0.75, m:'Divide the range by the time (0.40 s), not by the height.'}], explain:'t = 0.404 s; v<sub>x</sub> = 0.60 ÷ 0.404 = 1.5 m s⁻¹.'},
    {id:'U3A1-11-c3', type:'mc', diagramOptions:true, q:'A ball has just been thrown horizontally off a cliff. Which free-body diagram is correct (no air resistance)?',
     options:[OPT(fbd([{l:'F_g',a:270}])), OPT(fbd([{l:'F_g',a:270},{l:'F_throw',a:0,n:0.7}])), OPT(fbd([{l:'F_throw',a:0,n:0.7}])), OPT(fbd([{l:'F_g',a:270,n:0.5},{l:'F_throw',a:0,n:0.5}]))], answer:0,
     explain:'Once released, only F<sub>g</sub> acts.'},
    {id:'U3A1-11-c4', type:'tf', q:'The time a horizontally launched projectile spends in the air depends on its launch speed.', answer:false, explain:'False: it depends only on the height (and g).'},
    {id:'U3A1-11-c5', type:'num', q:'A ball is thrown horizontally at 6.0 m s⁻¹ from a height of 5.0 m. What is its speed just before it lands?', answer:11.58, unit:'m s⁻¹',
     diag:[{v:15.9, m:'Combine the components as vectors: v = √(v<sub>x</sub>² + v<sub>y</sub>²).'},{v:9.899, m:'That is only the vertical part. Combine it with the 6.0 m s⁻¹.'}],
     explain:'v<sub>y</sub> = √(2 × 9.8 × 5.0) = 9.9 m s⁻¹; v = √(6.0² + 9.9²) = 12 m s⁻¹.'}
  ]
},
/* ============================================================ 12 ANGLED LAUNCH + AIR RESISTANCE */
{ id:'U3A1-12', area:'Unit 3 AOS 1 · Projectiles', title:'Projectiles launched at an angle',
  kk:'Investigate and analyse the motion of projectiles near Earth’s surface, including a qualitative description of the effects of air resistance',
  pretrain:[
    {term:'Launch angle (θ)', def:'The angle of the launch velocity <span class="key">above the horizontal</span>.'},
    {term:'Components of the launch velocity', def:'u<sub>x</sub> = <span class="key">u cos θ</span> (horizontal) and u<sub>y</sub> = <span class="key">u sin θ</span> (vertical).'},
    {term:'Maximum height', def:'The highest point. There the <span class="key">vertical velocity is zero</span>; the horizontal velocity is unchanged.'},
    {term:'Air resistance', def:'A force from the air <span class="key">against the motion</span>. It grows as the speed increases.'}
  ],
  teach:[
    {type:'diagram', title:'Split the launch velocity', svg:resolveDiag(30),
      caption:'The dashed teal arrows are the components of the launch velocity u. u<sub>x</sub> = u cos θ stays the same; u<sub>y</sub> = u sin θ changes by 9.8 m s⁻¹ every second.',
      qc:[{id:'U3A1-12-q1', type:'num', trig:true, q:'A ball is kicked at 20 m s⁻¹ at 30° above the horizontal. What is the horizontal component of its velocity?', answer:17.32, unit:'m s⁻¹',
        diag:[{v:10, m:'You used sin. Horizontal: u cos θ.'},{v:3.085, m:'Your calculator is in radians. Switch to degrees.'},{v:11.55, m:'You used tan. Horizontal: u cos θ.'}],
        explain:'20 × cos 30° = 17 m s⁻¹.'}]},
    {type:'diagram', title:'At the top', svg:topOfPath(),
      caption:'Velocity (dashed grey) is along the path. At the top (P) it is horizontal: v<sub>y</sub> = 0 and only v<sub>x</sub> is left. Acceleration (teal) is 9.8 m s⁻² straight down at every point — including the top.',
      qc:[{id:'U3A1-12-q2', type:'mc', q:'At the highest point of its path, what is the ball’s acceleration (no air resistance)?', options:['9.8 m s⁻² straight down','Zero','9.8 m s⁻² straight up','9.8 m s⁻² horizontally'], answer:0,
        explain:'Only F<sub>g</sub> acts, so a = 9.8 m s⁻² down everywhere.', fb:{1:'The vertical velocity is zero at the top, but it is still changing.'}}]},
    {type:'rule', title:'The method', html:`
      <p>① Split u into u<sub>x</sub> = u cos θ and u<sub>y</sub> = u sin θ.</p>
      <p>② Vertical: time to the top <b>t = u<sub>y</sub> ÷ g</b>; maximum height <b>h = u<sub>y</sub>² ÷ (2g)</b>.</p>
      <p>③ If it lands at the launch height: total time = <b>2 × time to the top</b>.</p>
      <p>④ Horizontal: <b>range = u<sub>x</sub> × total time</b>.</p>`,
      qc:[{id:'U3A1-12-q3', type:'num', q:'A ball leaves the ground with a vertical velocity component of 10 m s⁻¹. What is its maximum height?', answer:5.102, unit:'m',
        diag:[{v:10.2, m:'Remember the 2: h = u<sub>y</sub>² ÷ (2g).'},{v:1.020, m:'That is the time to the top. Height: h = u<sub>y</sub>² ÷ (2g).'}], explain:'h = 10² ÷ 19.6 = 5.1 m.'}]},
    {type:'diagram', title:'Air resistance (described, not calculated)', svg:airPaths('drag'),
      caption:'With air resistance the ball reaches a lower maximum height and a shorter range, and the path is no longer symmetrical: it comes down more steeply than it went up. (The shape is exaggerated here so it is easy to see.)',
      qc:[{id:'U3A1-12-q4', type:'mc', q:'Compared with no air resistance, the path of a real ball is…', options:['lower, shorter and steeper coming down','the same shape, but a little shorter','higher and longer, with a gentler fall','symmetrical, but lower than before'], answer:0,
        explain:'Lower, shorter, and steeper on the way down.', fb:{1:'The shape changes: it is no longer symmetrical.',2:'Air resistance takes energy away, so it can’t go higher or further.',3:'It is not symmetrical: it falls more steeply than it rises.'}}]}
  ],
  worked:[
    {title:'Kicked at an angle', svg:resolveDiag(30, {alt:'Launch velocity at 30 degrees split into components'}), prompt:'A ball is kicked at 20 m s⁻¹ at 30° above the horizontal and lands at the same height. Find its maximum height and range.',
     steps:['u<sub>x</sub> = 20 cos 30° = 17.3 m s⁻¹; u<sub>y</sub> = 20 sin 30° = 10.0 m s⁻¹.','Maximum height: h = 10.0² ÷ (2 × 9.8) = 5.1 m.','Time to the top: t = 10.0 ÷ 9.8 = 1.02 s; total time = 2.04 s.','Range = 17.3 × 2.04. Keys: '+K('2 0 cos 3 0 ) × 2 × 1 0 ÷ 9 . 8 =')],
     answer:'Maximum height <b>5.1 m</b>; range <b>35 m</b>.'}
  ],
  faded:[
    {title:'Your turn', prompt:'A ball is thrown at 15 m s⁻¹ at 40° above the horizontal.',
     given:['u<sub>y</sub> = 15 sin 40° = 9.64 m s⁻¹.','At the top v<sub>y</sub> = 0, so h = u<sub>y</sub>² ÷ (2g).'],
     item:{id:'U3A1-12-f1', type:'num', q:'So the maximum height is…', answer:4.743, unit:'m',
       diag:[{v:9.485, m:'Remember the 2: h = u<sub>y</sub>² ÷ (2g).'},{v:6.736, m:'You used cos. The vertical component is u sin θ.'}], explain:'9.64² ÷ 19.6 = 4.7 m.', hint:'h = 9.64² ÷ 19.6'}}
  ],
  practice:[
    {id:'U3A1-12-p1', type:'num', trig:true, q:'A ball is launched at 25 m s⁻¹ at 50° above the horizontal. What is the vertical component of its velocity?', answer:19.15, unit:'m s⁻¹',
     diag:[{v:16.07, m:'You used cos. Vertical: u sin θ.'},{v:-6.559, m:'Your calculator is in radians. Switch to degrees.'}], explain:'25 × sin 50° = 19 m s⁻¹.',
     gen:()=>{const u=rnd(10,30,0), t=rnd(20,70,0);return {q:`A ball is launched at ${u} m s⁻¹ at ${t}° above the horizontal. What is the vertical component of its velocity?`, answer:u*Math.sin(rad(t)), diag:[{v:u*Math.cos(rad(t)),m:'You used cos. Vertical: u sin θ.'},{v:u*Math.sin(t),m:'Your calculator is in radians.'}]};}},
    {id:'U3A1-12-p2', type:'num', q:'A ball leaves the ground with a vertical velocity component of 14.7 m s⁻¹. How long does it take to reach the top?', answer:1.5, unit:'s',
     diag:[{v:144.1, m:'Divide: t = u<sub>y</sub> ÷ g.'},{v:0.6667, m:'Divide u<sub>y</sub> by g, not g by u<sub>y</sub>.'}], explain:'14.7 ÷ 9.8 = 1.5 s.',
     gen:()=>{const u=rnd(5,25,1);return {q:`A ball leaves the ground with a vertical velocity component of ${u} m s⁻¹. How long does it take to reach the top?`, answer:u/G, diag:[{v:u*G,m:'Divide: t = u<sub>y</sub> ÷ g.'},{v:G/u,m:'Divide u<sub>y</sub> by g.'}]};}},
    {id:'U3A1-12-p3', type:'mc', stem:topOfPath(), q:'At point P, the top of the path, which statement is correct?', options:['Velocity is horizontal; v<sub>y</sub> is zero','Velocity is zero in every direction','Acceleration is zero at this point','No forces act on the ball here'], answer:0,
     explain:'Only v<sub>y</sub> is zero; v<sub>x</sub> is unchanged, and a = 9.8 m s⁻² down.'},
    {id:'U3A1-12-p4', type:'tf', q:'Ignoring air resistance, the horizontal velocity of a projectile stays constant throughout its flight.', answer:true, explain:'True: no horizontal force acts.'},
    {id:'U3A1-12-p5', type:'num', q:'A ball is launched at 18 m s⁻¹ at 45° and lands at the same height. What is its range?', answer:33.06, unit:'m',
     diag:[{v:16.53, m:'Use the total time (up and down), not just the time to the top.'},{v:2.598, m:'That is the time of flight. Range = u<sub>x</sub> × total time.'}],
     explain:'u<sub>x</sub> = u<sub>y</sub> = 12.7 m s⁻¹; total time = 2 × 12.7 ÷ 9.8 = 2.60 s; range = 12.7 × 2.60 = 33 m.'},
    {id:'U3A1-12-p6', type:'mc', diagramOptions:true, wide:true, q:'The dashed path has no air resistance. Which solid path shows the same launch <b>with</b> air resistance?',
     options:[OPT(airPaths('drag',{legend:false})), OPT(airPaths('lowsym',{legend:false})), OPT(airPaths('higher',{legend:false})), OPT(airPaths('mirror',{legend:false}))], answer:0,
     explain:'Lower, shorter, and steeper on the way down.', fb:{1:'Lower and shorter, yes — but a real path is not symmetrical.',2:'Air resistance can’t make it go higher or further.',3:'This path rises steeply and falls gently — the wrong way round.'}}
  ],
  check:[
    {id:'U3A1-12-c1', type:'num', trig:true, q:'A ball is kicked at 30 m s⁻¹ at 35° above the horizontal. What is the horizontal component of its velocity?', answer:24.57, unit:'m s⁻¹',
     diag:[{v:17.21, m:'You used sin. Horizontal: u cos θ.'},{v:-27.11, m:'Your calculator is in radians. Switch to degrees.'}], explain:'30 × cos 35° = 25 m s⁻¹.',
     gen:()=>{const u=rnd(10,35,0), t=rnd(20,70,0);return {q:`A ball is kicked at ${u} m s⁻¹ at ${t}° above the horizontal. What is the horizontal component of its velocity?`, answer:u*Math.cos(rad(t)), diag:[{v:u*Math.sin(rad(t)),m:'You used sin.'},{v:u*Math.cos(t),m:'Your calculator is in radians.'}]};}},
    {id:'U3A1-12-c2', type:'num', trig:true, q:'A ball is launched at 16 m s⁻¹ at 60° above the horizontal. What is its maximum height?', answer:9.796, unit:'m',
     diag:[{v:19.59, m:'Remember the 2: h = u<sub>y</sub>² ÷ (2g).'},{v:3.265, m:'You used cos. The vertical component is u sin θ.'}], explain:'u<sub>y</sub> = 16 sin 60° = 13.9 m s⁻¹; h = 13.9² ÷ 19.6 = 9.8 m.'},
    {id:'U3A1-12-c3', type:'num', trig:true, q:'A ball is launched at 12 m s⁻¹ at 30° and lands at the same height. What is its range?', answer:12.73, unit:'m',
     diag:[{v:6.363, m:'Use the total time (up and down).'},{v:14.69, m:'Multiply by the horizontal component (u cos θ = 10.4 m s⁻¹), not the launch speed.'}],
     explain:'u<sub>x</sub> = 10.4 m s⁻¹, u<sub>y</sub> = 6.0 m s⁻¹; total time = 1.22 s; range = 10.4 × 1.22 = 13 m.'},
    {id:'U3A1-12-c4', type:'mc', diagramOptions:true, wide:true, q:'The dashed path has no air resistance. Which solid path shows the effect of air resistance?',
     options:[OPT(airPaths('drag',{legend:false})), OPT(airPaths('mirror',{legend:false})), OPT(airPaths('lowsym',{legend:false})), OPT(airPaths('higher',{legend:false}))], answer:0,
     explain:'Lower, shorter, and steeper coming down.'},
    {id:'U3A1-12-c5', type:'tf', q:'At the highest point of a projectile’s path, its acceleration is zero.', answer:false, explain:'False: a = 9.8 m s⁻² down at every point.'}
  ]
},
/* ============================================================ 13 IMPULSE */
{ id:'U3A1-13', area:'Unit 3 AOS 1 · Momentum', title:'Momentum and impulse',
  kk:'Investigate and analyse impulse in an isolated system for collisions between objects moving in a straight line: FΔt = mΔv',
  pretrain:[
    {term:'Momentum (p)', def:'<span class="key">p = mv</span>. A vector, in the same direction as the velocity. Unit: kg m s⁻¹.'},
    {term:'Change in momentum (Δp)', def:'<span class="key">Δp = m(v − u)</span>, using signs for direction.'},
    {term:'Impulse', def:'<span class="key">FΔt</span>: force multiplied by the time it acts. Impulse = change in momentum. Unit: N s.'},
    {term:'Force–time graph', def:'A graph of force against time. The <span class="key">area under it</span> equals the impulse.'}
  ],
  teach:[
    {type:'diagram', title:'Momentum and its change', svg:collide([{t:'Before', b:[{x:0, m:'0.20 kg', v:10, vl:'10 m s⁻¹'}], wall:150}, {t:'After', b:[{x:60, m:'0.20 kg', v:-8, vl:'8.0 m s⁻¹'}], wall:150}],
      {alt:'A 0.20 kg ball moving right at 10 metres per second hits a wall and bounces back to the left at 8.0 metres per second'}),
      caption:'A ball bounces off a wall. Take its starting direction (right) as positive: u = +10 m s⁻¹ and v = −8.0 m s⁻¹.',
      html:`<p class="eqn">Δp = m(v − u)</p><p>A ball that <b>bounces back</b> has a bigger change in momentum than one that just stops, because its velocity changes sign.</p>`,
      qc:[{id:'U3A1-13-q1', type:'num', q:'Use the diagram. Taking the ball’s starting direction as positive, what is its change in momentum?', answer:-3.6, unit:'kg m s⁻¹',
        diag:[{v:-0.4, m:'The ball bounces back, so v = −8.0 m s⁻¹: Δp = 0.20 × (−8.0 − 10).'},{v:0.4, m:'The ball bounces back, so v = −8.0 m s⁻¹: Δp = 0.20 × (−8.0 − 10).'},{v:-2, m:'Use the final velocity too: Δp = m(v − u).'}],
        explain:'Δp = 0.20 × (−8.0 − 10) = −3.6 kg m s⁻¹ (the negative sign means towards the left).'}]},
    {type:'rule', title:'Impulse = change in momentum', html:`
      <p class="eqn">FΔt = mΔv</p>
      <p>The same change in momentum can come from a <b>large force for a short time</b> or a <b>small force for a long time</b>.</p>
      <p>Average force: <b>F = Δp ÷ Δt</b>.</p>`,
      qc:[{id:'U3A1-13-q2', type:'num', q:'In the bouncing-ball example, the wall is in contact with the ball for 0.050 s. What is the size of the average force on the ball? (|Δp| = 3.6 kg m s⁻¹)', answer:72, unit:'N',
        diag:[{v:0.18, m:'Divide: F = Δp ÷ Δt.'},{v:3.6, m:'That is the impulse. Divide by the time to get the force.'}], explain:'F = 3.6 ÷ 0.050 = 72 N.'}]},
    {type:'diagram', title:'Force–time graphs', svg:ftGraph(300, 0.020, {shade:[{pts:[[0,0],[0.01,300],[0.02,0]]}], guides:[[0,300,0.01,300]], notes:[{x:0.01, y:90, t:'area = impulse', c:'teal'}],
      alt:'Force–time graph for a collision: the force rises from 0 to 300 newtons at 0.010 seconds and falls back to 0 at 0.020 seconds; the shaded triangle under the line is the impulse'}),
      caption:'During a collision the force usually rises and falls. The area under the force–time graph is the impulse.',
      qc:[{id:'U3A1-13-q3', type:'num', q:'Use the graph: what is the impulse?', answer:3, unit:'N s',
        diag:[{v:6, m:'The area of a triangle is ½ × base × height.'},{v:15000, m:'Impulse is the area under the graph, not the gradient.'}], explain:'½ × 0.020 × 300 = 3.0 N s.'}]},
    {type:'contrast', title:'Longer time, smaller force', exLabel:'Correct', nonLabel:'Misconception',
      rule:'For the same change in momentum, increasing the time of impact <b>reduces the force</b>.',
      examples:[
        {text:'An airbag stops a passenger over a longer time, so the force on them is smaller.', why:'Same Δp, bigger Δt → smaller F.'},
        {text:'Bending your knees when you land spreads the stop over more time.'},
        {text:'A car’s crumple zone crushes slowly, increasing the collision time.'}],
      nonexamples:[
        {text:'"An airbag reduces the passenger’s change in momentum."', why:'No — the passenger still goes from moving to stopped. The airbag increases Δt.'},
        {text:'"Impulse is measured in newtons."', why:'Impulse is force × time: N s (the same as kg m s⁻¹).'}],
      ask:'Correct physics or a misconception?', askOptions:['✓ Correct','✗ Misconception']}
  ],
  worked:[
    {title:'Airbag', prompt:'A 70 kg passenger moving at 15 m s⁻¹ is stopped by an airbag in 0.30 s. What is the size of the average force on the passenger?',
     steps:['Δp = m(v − u) = 70 × (0 − 15) = −1050 kg m s⁻¹.','F = Δp ÷ Δt = −1050 ÷ 0.30.','Compare: hitting the dashboard and stopping in 0.050 s would need −1050 ÷ 0.050 = −21 000 N.'],
     answer:'<b>3.5 × 10³ N</b> — six times smaller than stopping in 0.050 s.'}
  ],
  faded:[
    {title:'Your turn', prompt:'A 0.058 kg tennis ball arrives at 20 m s⁻¹ and leaves the racquet at 30 m s⁻¹ in the opposite direction.',
     given:['Positive = the direction the ball leaves. u = −20 m s⁻¹, v = +30 m s⁻¹.','Impulse = Δp = 0.058 × (30 − (−20)) = 0.058 × 50.'],
     item:{id:'U3A1-13-f1', type:'num', q:'So the impulse on the ball is…', answer:2.9, unit:'N s',
       diag:[{v:0.58, m:'The ball reverses: Δv = 30 − (−20) = 50 m s⁻¹, not 10.'},{v:1.74, m:'Use both speeds: Δv = 30 − (−20) = 50 m s⁻¹.'}], explain:'0.058 × 50 = 2.9 N s.', hint:'0.058 × 50'}}
  ],
  practice:[
    {id:'U3A1-13-p1', type:'num', q:'What is the momentum of a 1500 kg car travelling at 20 m s⁻¹?', answer:30000, unit:'kg m s⁻¹',
     diag:[{v:75, m:'p = mv: multiply.'},{v:300000, m:'p = mv, not ½mv² (that is energy).'}], explain:'1500 × 20 = 3.0 × 10⁴ kg m s⁻¹.',
     gen:()=>{const m=rnd(800,2000,0), v=rnd(5,30,0);return {q:`What is the momentum of a ${m} kg car travelling at ${v} m s⁻¹?`, answer:m*v, diag:[{v:m/v,m:'p = mv: multiply.'},{v:0.5*m*v*v,m:'p = mv, not ½mv².'}]};}},
    {id:'U3A1-13-p2', type:'num', q:'A 0.15 kg ball travelling at 30 m s⁻¹ is caught and stopped in 0.10 s. What is the size of the average force on it?', answer:45, unit:'N',
     diag:[{v:0.45, m:'Divide: F = Δp ÷ Δt.'},{v:4.5, m:'That is the impulse. Divide by the time.'}], explain:'Δp = 0.15 × 30 = 4.5 N s; F = 4.5 ÷ 0.10 = 45 N.',
     gen:()=>{const m=rnd(0.1,0.5,2), v=rnd(10,40,0), t=rnd(0.05,0.3,2);return {q:`A ${m} kg ball travelling at ${v} m s⁻¹ is caught and stopped in ${t} s. What is the size of the average force on it?`, answer:m*v/t, diag:[{v:m*v*t,m:'Divide: F = Δp ÷ Δt.'},{v:m*v,m:'That is the impulse. Divide by the time.'}]};}},
    {id:'U3A1-13-p3', type:'mc', stem:graph({xmax:0.06, ymax:500, xt:[0,0.01,0.04], yt:[100,400], xl:'time (s)', yl:'force (N)',
        lines:[{pts:[[0,0],[0.005,400],[0.01,0]]},{pts:[[0,0],[0.02,100],[0.04,0]], dash:true}], notes:[{x:0.007, y:440, t:'A', c:'navy', a:'start'},{x:0.024, y:115, t:'B', c:'navy', a:'start'}],
        alt:'Two force–time graphs for stopping the same ball: A is a tall narrow triangle reaching 400 newtons over 0.010 seconds; B is a low wide triangle reaching 100 newtons over 0.040 seconds'}),
     q:'Graphs A and B show two ways of stopping the same ball. Which statement is correct?', options:['Equal areas, so equal impulse','A gives the larger impulse','B gives the larger impulse','Impulse depends only on peak force'], answer:0,
     explain:'A: ½ × 0.010 × 400 = 2.0 N s. B: ½ × 0.040 × 100 = 2.0 N s. Same impulse; B has the smaller peak force.'},
    {id:'U3A1-13-p4', type:'tf', q:'Bending your knees when you land reduces the force on you because it increases the time over which you stop.', answer:true, explain:'True: same Δp, longer Δt, smaller F.'},
    {id:'U3A1-13-p5', type:'num', stem:graph({xmax:0.25, ymax:65, xt:[0,0.2], yt:[50], xl:'time (s)', yl:'force (N)', shade:[{pts:[[0,0],[0,50],[0.2,50],[0.2,0]]}],
        lines:[{pts:[[0,50],[0.2,50],[0.2,0]]}], alt:'Force–time graph: a constant 50 newton force from 0 to 0.20 seconds'}),
     q:'Use the graph: what is the impulse?', answer:10, unit:'N s',
     diag:[{v:5, m:'It is a rectangle, so no ½: 50 × 0.20.'},{v:250, m:'Multiply force by time: 50 × 0.20.'}], explain:'50 × 0.20 = 10 N s.'},
    {id:'U3A1-13-p6', type:'mc', typed:{accept:['N s','Ns','newton seconds','newton second','kg m s⁻¹','kg m/s']}, q:'Which unit is used for impulse?', options:['N s','N','J','N s⁻¹'], answer:0, explain:'Force × time: newton seconds (N s), the same as kg m s⁻¹.'}
  ],
  check:[
    {id:'U3A1-13-c1', type:'num', q:'A 0.40 kg ball hits a wall at 6.0 m s⁻¹ and rebounds at 6.0 m s⁻¹. Taking its starting direction as positive, what is its change in momentum?', answer:-4.8, unit:'kg m s⁻¹',
     diag:[{v:0, m:'The direction reverses: Δp = 0.40 × (−6.0 − 6.0).'},{v:-2.4, m:'Use both velocities: Δp = 0.40 × (−6.0 − 6.0).'}], explain:'0.40 × (−6.0 − 6.0) = −4.8 kg m s⁻¹.',
     gen:()=>{const m=rnd(0.2,0.8,1), u=rnd(3,10,0), v=rnd(2,u,0);return {q:`A ${m} kg ball hits a wall at ${u}.0 m s⁻¹ and rebounds at ${v}.0 m s⁻¹. Taking its starting direction as positive, what is its change in momentum?`, answer:-m*(u+v), diag:[{v:-m*(u-v)||0.001,m:'The direction reverses: use v = −' + v + '.0 m s⁻¹.'},{v:m*(v-u)||0.001,m:'The direction reverses: use v = −' + v + '.0 m s⁻¹.'}]};}},
    {id:'U3A1-13-c2', type:'num', q:'A 1200 kg car travelling at 15 m s⁻¹ crashes and stops in 0.12 s. What is the size of the average force on it?', answer:150000, unit:'N',
     diag:[{v:2160, m:'Divide: F = Δp ÷ Δt.'},{v:18000, m:'That is the impulse. Divide by the time.'}], explain:'Δp = 1200 × 15 = 18 000 N s; F = 18 000 ÷ 0.12 = 1.5 × 10⁵ N.',
     gen:()=>{const m=rnd(800,1800,0), v=rnd(8,25,0), t=rnd(0.08,0.3,2);return {q:`A ${m} kg car travelling at ${v} m s⁻¹ crashes and stops in ${t} s. What is the size of the average force on it?`, answer:m*v/t, diag:[{v:m*v*t,m:'Divide: F = Δp ÷ Δt.'},{v:m*v,m:'That is the impulse. Divide by the time.'}]};}},
    {id:'U3A1-13-c3', type:'num', stem:ftGraph(600, 0.040, {alt:'Force–time graph: a triangle rising to 600 newtons at 0.020 seconds and back to zero at 0.040 seconds'}), q:'Use the graph: what is the impulse?', answer:12, unit:'N s',
     diag:[{v:24, m:'The area of a triangle is ½ × base × height.'},{v:15000, m:'Impulse is the area, not the gradient.'}], explain:'½ × 0.040 × 600 = 12 N s.'},
    {id:'U3A1-13-c4', type:'tf', q:'An airbag reduces the change in momentum of a passenger in a crash.', answer:false, explain:'False: it increases the stopping time, which reduces the force.'},
    {id:'U3A1-13-c5', type:'mc', q:'Why does a crumple zone make a car safer?', options:['Longer stopping time, so a smaller force','It reduces the car’s change in momentum','A lighter car has less momentum to lose','It stops the car bouncing back after impact'], answer:0,
     explain:'Same Δp over a longer Δt means a smaller force.', fb:{1:'The car still goes from moving to stopped: Δp is the same.'}}
  ]
},
/* ============================================================ 14 CONSERVATION OF MOMENTUM */
{ id:'U3A1-14', area:'Unit 3 AOS 1 · Momentum', title:'Conservation of momentum',
  kk:'Investigate and apply the law of conservation of momentum in isolated systems in one dimension',
  pretrain:[
    {term:'Isolated system', def:'A group of objects with <span class="key">no external net force</span> acting on them, such as two trolleys colliding on a smooth track.'},
    {term:'Conservation of momentum', def:'In an isolated system, the <span class="key">total momentum before = total momentum after</span>.'},
    {term:'Recoil', def:'Objects that start at rest and <span class="key">push apart</span>. Their total momentum stays zero, so they move in opposite directions.'}
  ],
  teach:[
    {type:'diagram', title:'Total momentum before = total momentum after', svg:collide([{t:'Before', b:[{x:0, m:'2.0 kg', v:3, vl:'3.0 m s⁻¹'}, {x:130, m:'1.0 kg', v:0}]}, {t:'After', b:[{x:40, m:'3.0 kg (stuck)', v:2, vl:'v = ?', r:11}]}],
      {alt:'Before: a 2.0 kg trolley moving right at 3.0 metres per second towards a 1.0 kg trolley at rest. After: the two trolleys stuck together, 3.0 kg, moving right at an unknown velocity v'}),
      caption:'Two trolleys collide and stick together.',
      html:`<p class="eqn">m₁u₁ + m₂u₂ = m₁v₁ + m₂v₂</p><p>Before: 2.0 × 3.0 + 1.0 × 0 = 6.0 kg m s⁻¹. After: the same 6.0 kg m s⁻¹ is shared by 3.0 kg.</p>`,
      qc:[{id:'U3A1-14-q1', type:'num', q:'Use the diagram: what is the velocity of the stuck-together trolleys?', answer:2, unit:'m s⁻¹',
        diag:[{v:6, m:'That is the total momentum. Divide by the combined mass (3.0 kg).'},{v:3, m:'They now share the momentum: divide the total (6.0) by the combined mass (3.0 kg).'}], explain:'v = 6.0 ÷ 3.0 = 2.0 m s⁻¹.'}]},
    {type:'diagram', title:'Directions matter', svg:collide([{t:'Before', b:[{x:0, m:'2.0 kg', v:4, vl:'4.0 m s⁻¹'}, {x:170, m:'3.0 kg', v:-2, vl:'2.0 m s⁻¹'}]}, {t:'After', b:[{x:70, m:'5.0 kg (stuck)', v:1, vl:'v = ?', r:11}]}],
      {alt:'Before: a 2.0 kg trolley moving right at 4.0 metres per second and a 3.0 kg trolley moving left at 2.0 metres per second, heading towards each other. After: stuck together, 5.0 kg, velocity unknown'}),
      caption:'A head-on collision. Take right as positive: the 3.0 kg trolley has u = −2.0 m s⁻¹.',
      html:`<p>Total before = 2.0 × 4.0 + 3.0 × (−2.0) = 8.0 − 6.0 = 2.0 kg m s⁻¹.</p>`,
      qc:[{id:'U3A1-14-q2', type:'num', q:'What is the velocity of the stuck trolleys after the collision?', answer:0.4, unit:'m s⁻¹',
        diag:[{v:2.8, m:'The 3.0 kg trolley moves left, so its momentum is negative: 8.0 − 6.0.'},{v:2, m:'That is the total momentum. Divide by the combined mass (5.0 kg).'}], explain:'v = 2.0 ÷ 5.0 = 0.40 m s⁻¹ to the right.'}]},
    {type:'diagram', title:'Pushing apart from rest', svg:collide([{t:'Before', b:[{x:40, m:'60 kg + 40 kg', v:0, vl:'both at rest'}]}, {t:'After', b:[{x:0, m:'60 kg', v:-2, vl:'2.0 m s⁻¹'}, {x:110, m:'40 kg', v:3, vl:'v = ?'}]}],
      {alt:'Before: two skaters, 60 kg and 40 kg, together and at rest. After: the 60 kg skater moves left at 2.0 metres per second and the 40 kg skater moves right at an unknown speed'}),
      caption:'Two skaters at rest push apart. Total momentum before = 0, so it must still be 0 afterwards.',
      html:`<p>60 × (−2.0) + 40 × v = 0. The <b>lighter</b> skater moves <b>faster</b>.</p>`,
      qc:[{id:'U3A1-14-q3', type:'num', q:'How fast does the 40 kg skater move?', answer:3, unit:'m s⁻¹',
        diag:[{v:2, m:'Momentum, not velocity, is shared: 60 × 2.0 = 40 × v.'},{v:1.333, m:'Swap the masses: 40 × v = 60 × 2.0, so the lighter skater is faster.'}], explain:'40v = 60 × 2.0 → v = 3.0 m s⁻¹.'}]},
    {type:'rule', title:'Why momentum is conserved', html:`
      <p>During a collision, Newton’s third law gives <b>F<sub>on A by B</sub> = −F<sub>on B by A</sub></b>, acting for the <b>same time</b>.</p>
      <p>So the impulses are equal and opposite: <b>Δp<sub>A</sub> = −Δp<sub>B</sub></b>. What one object gains, the other loses, and the total doesn’t change.</p>
      <p>This only works if no <b>external</b> net force acts (an isolated system).</p>`,
      qc:[{id:'U3A1-14-q4', type:'tf', q:'In a collision between a truck and a small car, the truck’s change in momentum is larger than the car’s.', answer:false, explain:'False: they are equal in size and opposite in direction.'}]}
  ],
  worked:[
    {title:'Railway wagons', prompt:'An 8000 kg wagon moving at 4.0 m s⁻¹ couples with a 12 000 kg wagon at rest. What is their common velocity?',
     steps:['Total momentum before = 8000 × 4.0 + 12 000 × 0 = 32 000 kg m s⁻¹.','After, they move together: total mass = 20 000 kg.','v = 32 000 ÷ 20 000.'],
     answer:'<b>1.6 m s⁻¹</b> in the original direction.'}
  ],
  faded:[
    {title:'Your turn', prompt:'A 0.050 kg bullet is fired at 400 m s⁻¹ from a 4.0 kg rifle that starts at rest.',
     given:['Total momentum before = 0. Take the bullet’s direction as positive.','After: 0.050 × 400 + 4.0 × v = 0.'],
     item:{id:'U3A1-14-f1', type:'num', q:'So the rifle’s recoil velocity is…', answer:-5, unit:'m s⁻¹',
       diag:[{v:-400, m:'Use the rifle’s mass (4.0 kg): v = −(0.050 × 400) ÷ 4.0.'},{v:-20, m:'That is the rifle’s momentum. Divide by its mass.'}], explain:'v = −20 ÷ 4.0 = −5.0 m s⁻¹ (backwards).', hint:'4.0v = −20'}}
  ],
  practice:[
    {id:'U3A1-14-p1', type:'num', q:'A 3.0 kg trolley moving at 4.0 m s⁻¹ hits a 1.0 kg trolley at rest, and they stick together. What is their velocity afterwards?', answer:3, unit:'m s⁻¹',
     diag:[{v:4, m:'They share the momentum: divide by the combined mass.'},{v:12, m:'That is the total momentum. Divide by the combined mass (4.0 kg).'}], explain:'12 ÷ 4.0 = 3.0 m s⁻¹.',
     gen:()=>{const m1=rnd(1,5,1), u=rnd(2,8,0), m2=rnd(0.5,4,1);return {q:`A ${m1} kg trolley moving at ${u}.0 m s⁻¹ hits a ${m2} kg trolley at rest, and they stick together. What is their velocity afterwards?`, answer:m1*u/(m1+m2), diag:[{v:u,m:'They share the momentum: divide by the combined mass.'},{v:m1*u,m:'That is the total momentum. Divide by the combined mass.'}]};}},
    {id:'U3A1-14-p2', type:'num', q:'A 1.5 kg trolley at 2.0 m s⁻¹ hits a 0.50 kg trolley at rest. Afterwards the 1.5 kg trolley moves at 1.0 m s⁻¹ in the same direction. What is the velocity of the 0.50 kg trolley?', answer:3, unit:'m s⁻¹',
     diag:[{v:6, m:'Subtract the 1.5 kg trolley’s momentum afterwards (1.5 kg m s⁻¹) first.'},{v:1, m:'Work with momentum (mass × velocity), not velocity alone.'}], explain:'Before: 3.0. After: 1.5 × 1.0 + 0.50v = 3.0 → v = 3.0 m s⁻¹.'},
    {id:'U3A1-14-p3', type:'mc', q:'In a collision in an isolated system, which quantity is the same before and after?', options:['The total momentum of the system','The velocity of each object','The momentum of each object','The sum of the two speeds'], answer:0,
     explain:'Only the total is conserved; each object’s momentum changes.'},
    {id:'U3A1-14-p4', type:'tf', q:'Momentum is conserved in a collision only if the objects stick together.', answer:false, explain:'False: it is conserved in any collision in an isolated system.'},
    {id:'U3A1-14-p5', type:'num', q:'A 1.0 kg trolley moving right at 5.0 m s⁻¹ hits a 2.0 kg trolley moving left at 1.0 m s⁻¹. They stick together. What is their velocity afterwards (right is positive)?', answer:1, unit:'m s⁻¹',
     diag:[{v:2.333, m:'The 2.0 kg trolley moves left: its momentum is −2.0. Total = 5.0 − 2.0.'},{v:3, m:'That is the total momentum. Divide by the combined mass (3.0 kg).'}], explain:'(5.0 − 2.0) ÷ 3.0 = 1.0 m s⁻¹ to the right.'},
    {id:'U3A1-14-p6', type:'mc', q:'A 50 kg skater and a 75 kg friend stand still on ice and push apart. Which statement is correct?', options:['Equal and opposite momentum','Equal speeds, opposite directions','The heavier friend moves faster','Only the one who pushed moves'], answer:0,
     explain:'Total momentum stays zero, so their momenta are equal and opposite; the lighter skater moves faster.'}
  ],
  check:[
    {id:'U3A1-14-c1', type:'num', q:'A 2.5 kg trolley moving at 4.0 m s⁻¹ hits a 1.5 kg trolley at rest, and they stick together. What is their velocity afterwards?', answer:2.5, unit:'m s⁻¹',
     diag:[{v:4, m:'Divide the momentum by the combined mass.'},{v:10, m:'That is the total momentum. Divide by the combined mass.'}], explain:'10 ÷ 4.0 = 2.5 m s⁻¹.',
     gen:()=>{const m1=rnd(1,5,1), u=rnd(2,8,0), m2=rnd(0.5,4,1);return {q:`A ${m1} kg trolley moving at ${u}.0 m s⁻¹ hits a ${m2} kg trolley at rest, and they stick together. What is their velocity afterwards?`, answer:m1*u/(m1+m2), diag:[{v:u,m:'Divide the momentum by the combined mass.'},{v:m1*u,m:'That is the total momentum.'}]};}},
    {id:'U3A1-14-c2', type:'num', q:'A 3.0 kg trolley moving right at 2.0 m s⁻¹ hits a 1.0 kg trolley moving left at 4.0 m s⁻¹. They stick together. What is their velocity (right is positive)?', answer:0.5, unit:'m s⁻¹',
     diag:[{v:2.5, m:'The 1.0 kg trolley moves left: its momentum is −4.0. Total = 6.0 − 4.0.'},{v:2, m:'That is the total momentum. Divide by the combined mass.'}], explain:'(6.0 − 4.0) ÷ 4.0 = 0.50 m s⁻¹ to the right.'},
    {id:'U3A1-14-c3', type:'num', q:'A 60 kg skater and a 40 kg skater stand still and push apart. The 60 kg skater moves off at 1.0 m s⁻¹. How fast does the 40 kg skater move?', answer:1.5, unit:'m s⁻¹',
     diag:[{v:0.6667, m:'Swap the masses: 40 × v = 60 × 1.0.'},{v:1, m:'Momentum, not speed, is shared equally.'}], explain:'40v = 60 × 1.0 → v = 1.5 m s⁻¹.'},
    {id:'U3A1-14-c4', type:'mc', q:'Momentum is conserved in a collision provided that…', options:['no external net force acts','the objects stick together','the objects bounce apart','the two masses are equal'], answer:0,
     explain:'The system must be isolated.'},
    {id:'U3A1-14-c5', type:'tf', q:'When two objects collide, they exert equal and opposite impulses on each other.', answer:true, explain:'True: equal and opposite forces for the same time.'}
  ]
},
/* ============================================================ 15 WORK */
{ id:'U3A1-15', area:'Unit 3 AOS 1 · Energy', title:'Work done by a force',
  kk:'Investigate and apply the concept of work done by a force: work done = force × distance moved in the direction of the force; work done = area under a force–distance graph',
  pretrain:[
    {term:'Work (W)', def:'Energy transferred by a force: <span class="key">W = Fs</span>, where s is the distance moved <span class="key">in the direction of the force</span>.'},
    {term:'Joule (J)', def:'The unit of work and energy: <span class="key">1 J = 1 N × 1 m</span>.'},
    {term:'Force–distance graph', def:'A graph of force against distance moved. The <span class="key">area under it</span> equals the work done.'}
  ],
  teach:[
    {type:'diagram', title:'Work = force × distance', svg:workDiag(),
      caption:'The force F and the distance moved s are in the same direction.',
      html:`<p class="eqn">W = Fs</p><p>Force in newtons, distance in metres, work in joules.</p>`,
      qc:[{id:'U3A1-15-q1', type:'num', q:'A 40 N force pushes a box 3.0 m along the floor, in the direction of the force. How much work does it do?', answer:120, unit:'J',
        diag:[{v:13.33, m:'Multiply: W = Fs.'},{v:43, m:'Multiply, don’t add: W = F × s.'}], explain:'40 × 3.0 = 120 J.'}]},
    {type:'watch', title:'No movement along the force, no work', html:`
      ${pair2(fbd([{l:'F_hand',a:90},{l:'F_g',a:270}], {alt:'A bag held still: the hand pushes up and gravity pulls down; it does not move'}), 'Held still: s = 0, so W = 0', perpCircle(), 'Force at right angles to the motion: W = 0')}
      <p>A force does <b>no work</b> if the object doesn’t move, or if the force is <b>at right angles</b> to the motion — for example F<sub>N</sub> on a car driving along a flat road, or the net force in uniform circular motion.</p>`,
      qc:[{id:'U3A1-15-q2', type:'tf', q:'In uniform circular motion, the net force does work on the object.', answer:false, explain:'False: the net force is at right angles to the velocity, so it does no work. The speed stays constant.'}]},
    {type:'diagram', title:'Force–distance graphs', svg:pair2(
        graph({W:120, H:90, xmax:6, ymax:26, xt:[0,5], yt:[20], xl:'distance (m)', yl:'force (N)', shade:[{pts:[[0,0],[0,20],[5,20],[5,0]]}], lines:[{pts:[[0,20],[5,20],[5,0]]}],
          alt:'Force–distance graph: a constant 20 newton force over 5 metres; the shaded rectangle is the work done'}), 'Constant force: area = 20 × 5 = 100 J',
        graph({W:120, H:90, xmax:0.48, ymax:40, xt:[0,0.4], yt:[30], xl:'distance (m)', yl:'force (N)', shade:[{pts:[[0,0],[0.4,30],[0.4,0]]}], lines:[{pts:[[0,0],[0.4,30]]}], guides:[[0.4,0,0.4,30],[0,30,0.4,30]],
          alt:'Force–distance graph: a force rising steadily from 0 to 30 newtons over 0.40 metres; the shaded triangle is the work done'}), 'Increasing force: area = ½ × 0.40 × 30'),
      caption:'When the force changes, the work done is still the area under the force–distance graph.',
      qc:[{id:'U3A1-15-q3', type:'num', q:'Use the second graph: how much work is done?', answer:6, unit:'J',
        diag:[{v:12, m:'The area of a triangle is ½ × base × height.'},{v:75, m:'Work is the area under the graph, not the gradient.'}], explain:'½ × 0.40 × 30 = 6.0 J.'}]},
    {type:'rule', title:'Work transfers energy', html:`
      <p>Work done on an object changes its energy by the same amount:</p>
      <p>· pushing a trolley from rest makes it move — it gains energy of motion;</p>
      <p>· lifting a box onto a shelf gives it energy because of its height;</p>
      <p>· friction does work that transfers energy to the surroundings as heat and sound.</p>`,
      qc:[{id:'U3A1-15-q4', type:'mc', q:'A student does 200 J of work lifting a box onto a shelf (no friction). What happens to the box’s energy?', options:['It increases by 200 J','It decreases by 200 J','It stays exactly the same','It increases by 100 J'], answer:0,
        explain:'The work done on the box is transferred to it: its energy increases by 200 J.'}]}
  ],
  worked:[
    {title:'Pulling a sled', prompt:'A horizontal rope pulls a sled 12 m along flat snow with a force of 25 N. How much work does the rope do? How much work does the normal force do?',
     steps:['The rope’s force and the movement are in the same direction: W = Fs = 25 × 12.','The normal force is vertical; the sled moves horizontally.','A force at right angles to the motion does no work.'],
     answer:'Rope: <b>300 J</b>. Normal force: <b>0 J</b>.'}
  ],
  faded:[
    {title:'Your turn', svg:graph({xmax:0.12, ymax:65, xt:[0,0.1], yt:[50], xl:'distance (m)', yl:'force (N)', lines:[{pts:[[0,0],[0.1,50]]}], guides:[[0.1,0,0.1,50],[0,50,0.1,50]],
       alt:'Force–distance graph: force rising from 0 to 50 newtons over 0.10 metres'}),
     prompt:'The graph shows the force on a toy’s spring-loaded plunger as it is pushed in by 0.10 m.',
     given:['Work = area under the graph.','The area is a triangle: ½ × 0.10 × 50.'],
     item:{id:'U3A1-15-f1', type:'num', q:'So the work done is…', answer:2.5, unit:'J',
       diag:[{v:5, m:'Remember the ½ for a triangle.'},{v:500, m:'Work is the area, not the gradient.'}], explain:'½ × 0.10 × 50 = 2.5 J.', hint:'½ × base × height'}}
  ],
  practice:[
    {id:'U3A1-15-p1', type:'num', q:'A 65 N force moves a trolley 8.0 m in the direction of the force. How much work is done?', answer:520, unit:'J',
     diag:[{v:8.125, m:'Multiply: W = Fs.'},{v:73, m:'Multiply, don’t add.'}], explain:'65 × 8.0 = 520 J.',
     gen:()=>{const F=rnd(20,200,0), s=rnd(2,15,0);return {q:`A ${F} N force moves a trolley ${s}.0 m in the direction of the force. How much work is done?`, answer:F*s, diag:[{v:F/s,m:'Multiply: W = Fs.'},{v:F+s,m:'Multiply, don’t add.'}]};}},
    {id:'U3A1-15-p2', type:'num', q:'A 150 N force does 600 J of work. How far does the object move in the direction of the force?', answer:4, unit:'m',
     diag:[{v:90000, m:'Rearrange: s = W ÷ F.'},{v:0.25, m:'s = W ÷ F, not F ÷ W.'}], explain:'600 ÷ 150 = 4.0 m.'},
    {id:'U3A1-15-p3', type:'num', stem:graph({xmax:7, ymax:20, xt:[0,4,6], yt:[15], xl:'distance (m)', yl:'force (N)', shade:[{pts:[[0,0],[0,15],[4,15],[6,0]]}], lines:[{pts:[[0,15],[4,15],[6,0]]}], guides:[[4,0,4,15]],
       alt:'Force–distance graph: 15 newtons constant from 0 to 4 metres, then falling steadily to 0 at 6 metres'}),
     q:'Use the graph: how much work is done over the 6.0 m?', answer:75, unit:'J',
     diag:[{v:90, m:'The force drops after 4 m: add the rectangle (15 × 4) and the triangle (½ × 2 × 15).'},{v:60, m:'Add the triangle from 4 m to 6 m as well.'}], explain:'15 × 4 + ½ × 2 × 15 = 60 + 15 = 75 J.'},
    {id:'U3A1-15-p4', type:'tf', q:'Holding a heavy bag still for a minute does no work on the bag.', answer:true, explain:'True: the bag doesn’t move, so s = 0.'},
    {id:'U3A1-15-p5', type:'mc', q:'Which force does no work on a car driving along a flat road?', options:['The normal force from the road','The driving force from the engine','Air resistance against the car','Friction from the brakes'], answer:0,
     explain:'The normal force is vertical; the car moves horizontally.'},
    {id:'U3A1-15-p6', type:'num', stem:graph({xmax:0.36, ymax:75, xt:[0,0.3], yt:[60], xl:'distance (m)', yl:'force (N)', lines:[{pts:[[0,0],[0.3,60]]}], guides:[[0.3,0,0.3,60],[0,60,0.3,60]],
       alt:'Force–distance graph: force rising from 0 to 60 newtons over 0.30 metres'}),
     q:'Use the graph: how much work is done?', answer:9, unit:'J',
     diag:[{v:18, m:'Remember the ½ for a triangle.'},{v:200, m:'Work is the area, not the gradient.'}], explain:'½ × 0.30 × 60 = 9.0 J.'}
  ],
  check:[
    {id:'U3A1-15-c1', type:'num', q:'A 90 N force pushes a crate 6.0 m in the direction of the force. How much work does it do?', answer:540, unit:'J',
     diag:[{v:15, m:'Multiply: W = Fs.'},{v:96, m:'Multiply, don’t add.'}], explain:'90 × 6.0 = 540 J.',
     gen:()=>{const F=rnd(20,200,0), s=rnd(2,15,0);return {q:`A ${F} N force pushes a crate ${s}.0 m in the direction of the force. How much work does it do?`, answer:F*s, diag:[{v:F/s,m:'Multiply: W = Fs.'},{v:F+s,m:'Multiply, don’t add.'}]};}},
    {id:'U3A1-15-c2', type:'num', stem:graph({xmax:3, ymax:16, xt:[0,2.5], yt:[12], xl:'distance (m)', yl:'force (N)', shade:[{pts:[[0,0],[0,12],[2.5,12],[2.5,0]]}], lines:[{pts:[[0,12],[2.5,12],[2.5,0]]}],
       alt:'Force–distance graph: a constant 12 newton force over 2.5 metres'}),
     q:'Use the graph: how much work is done?', answer:30, unit:'J',
     diag:[{v:15, m:'It is a rectangle, so no ½: 12 × 2.5.'},{v:4.8, m:'Multiply force by distance.'}], explain:'12 × 2.5 = 30 J.'},
    {id:'U3A1-15-c3', type:'num', stem:graph({xmax:0.06, ymax:100, xt:[0,0.05], yt:[80], xl:'distance (m)', yl:'force (N)', lines:[{pts:[[0,0],[0.05,80]]}], guides:[[0.05,0,0.05,80],[0,80,0.05,80]],
       alt:'Force–distance graph: force rising from 0 to 80 newtons over 0.050 metres'}),
     q:'Use the graph: how much work is done?', answer:2, unit:'J',
     diag:[{v:4, m:'Remember the ½ for a triangle.'},{v:1600, m:'Work is the area, not the gradient.'}], explain:'½ × 0.050 × 80 = 2.0 J.'},
    {id:'U3A1-15-c4', type:'tf', q:'If a force acts at right angles to the motion, it does no work.', answer:true, explain:'True: there is no movement in the direction of the force.'},
    {id:'U3A1-15-c5', type:'num', q:'A 75 N force does 450 J of work. How far does the object move in the direction of the force?', answer:6, unit:'m',
     diag:[{v:33750, m:'Rearrange: s = W ÷ F.'},{v:0.1667, m:'s = W ÷ F, not F ÷ W.'}], explain:'450 ÷ 75 = 6.0 m.'}
  ]
},
/* ============================================================ 16 KINETIC AND GRAVITATIONAL ENERGY */
{ id:'U3A1-16', area:'Unit 3 AOS 1 · Energy', title:'Kinetic and gravitational potential energy',
  kk:'Analyse transformations of energy between kinetic energy, gravitational potential energy and energy dissipated to the environment',
  pretrain:[
    {term:'Kinetic energy (E<sub>k</sub>)', def:'Energy of motion: <span class="key">E<sub>k</sub> = ½mv²</span>. Unit: J.'},
    {term:'Gravitational potential energy (E<sub>g</sub>)', def:'Energy due to height: <span class="key">E<sub>g</sub> = mgΔh</span>, where Δh is the change in height.'},
    {term:'Conservation of energy', def:'Energy is never created or destroyed. It <span class="key">changes form</span>.'},
    {term:'Energy dissipated', def:'Energy transferred to the environment as <span class="key">heat, sound and deformation</span>. It is still there, but no longer useful to the object.'}
  ],
  teach:[
    {type:'rule', title:'Kinetic energy', html:`
      <p class="eqn">E<sub>k</sub> = ½mv²</p>
      <p>Because v is squared, <b>doubling the speed makes E<sub>k</sub> four times as big</b>.</p>
      <p>For 1200 kg at 15 m s⁻¹: ${K('0 . 5 × 1 2 0 0 × 1 5 x² =')}</p>`,
      qc:[{id:'U3A1-16-q1', type:'num', q:'What is the kinetic energy of a 1200 kg car moving at 15 m s⁻¹?', answer:135000, unit:'J',
        diag:[{v:9000, m:'Square the speed: E<sub>k</sub> = ½mv².'},{v:270000, m:'Include the ½: E<sub>k</sub> = ½mv².'}], explain:'½ × 1200 × 15² = 1.35 × 10⁵ J.'}]},
    {type:'rule', title:'Gravitational potential energy', html:`
      <p class="eqn">E<sub>g</sub> = mgΔh</p>
      <p>Only the <b>change in height</b> matters. Mass in kg, Δh in m, g = 9.8 N kg⁻¹.</p>`,
      qc:[{id:'U3A1-16-q2', type:'num', q:'A 60 kg hiker climbs 250 m higher. How much gravitational potential energy does she gain?', answer:147000, unit:'J',
        diag:[{v:15000, m:'Multiply by g as well: E<sub>g</sub> = mgΔh.'},{v:73500, m:'There is no ½ in E<sub>g</sub> = mgΔh.'}], explain:'60 × 9.8 × 250 = 1.47 × 10⁵ J.'}]},
    {type:'diagram', title:'Energy bar charts', svg:bars([{t:'at the top', v:{k:0, g:1}}, {t:'halfway', v:{k:0.5, g:0.5}}, {t:'about to land', v:{k:1, g:0}}],
        {alt:'Bar charts for a dropped ball: at the top, all gravitational potential energy; halfway down, half and half; just before landing, all kinetic energy'}),
      caption:'A ball dropped from rest, with no air resistance. E<sub>g</sub> changes into E<sub>k</sub>; the total height of the bars stays the same.',
      qc:[{id:'U3A1-16-q3', type:'mc', diagramOptions:true, wide:true, q:'A ball is dropped from rest. Which bar chart shows it halfway down (no air resistance)?',
        options:[OPT(bars([{t:'halfway down', v:{k:0.5, g:0.5}}], {scale:1.4})), OPT(bars([{t:'halfway down', v:{k:0, g:1}}], {scale:1.4})), OPT(bars([{t:'halfway down', v:{k:1, g:0}}], {scale:1.4})), OPT(bars([{t:'halfway down', v:{k:0.5, g:1}}], {scale:1.4}))], answer:0,
        explain:'Half the E<sub>g</sub> has become E<sub>k</sub>; the total is unchanged.', fb:{1:'It has fallen, so some E<sub>g</sub> has become E<sub>k</sub>.',2:'That is just before landing.',3:'The total has grown — energy can’t be created.'}}]},
    {type:'diagram', title:'When energy is dissipated', svg:hillDiag({alt:'A cyclist coasting from A at the top of a hill down to B at the bottom'}) + bars([{t:'at A', v:{k:0, g:1, d:0}}, {t:'at B', v:{k:0.7, g:0, d:0.3}}], {types:['k','g','d'], alt:'Bar charts for the cyclist: at A, all gravitational potential energy; at B, mostly kinetic energy plus some energy dissipated'}),
      caption:'A cyclist coasts from rest at A down to B. Friction and air resistance dissipate some energy, so she has less E<sub>k</sub> at B than the E<sub>g</sub> she lost.',
      html:`<p class="eqn">E<sub>g</sub> lost = E<sub>k</sub> gained + energy dissipated</p>`,
      qc:[{id:'U3A1-16-q4', type:'num', q:'An 80 kg cyclist coasts from rest down a hill, dropping 10 m in height. At the bottom she is moving at 12 m s⁻¹. How much energy was dissipated?', answer:2080, unit:'J',
        diag:[{v:13600, m:'Subtract: energy dissipated = E<sub>g</sub> lost − E<sub>k</sub> gained.'},{v:5760, m:'That is her E<sub>k</sub>. Subtract it from the E<sub>g</sub> lost (7840 J).'},{v:7840, m:'That is the E<sub>g</sub> lost. Subtract her E<sub>k</sub>.'}],
        explain:'E<sub>g</sub> lost = 80 × 9.8 × 10 = 7840 J; E<sub>k</sub> = ½ × 80 × 12² = 5760 J; dissipated = 2080 J (2.1 × 10³ J).'}]}
  ],
  worked:[
    {title:'Roller coaster', svg:bars([{t:'top', v:{k:0, g:1}}, {t:'bottom', v:{k:1, g:0}}], {alt:'Bar charts for a roller coaster with no friction: all gravitational potential energy at the top becomes kinetic energy at the bottom'}),
     prompt:'A roller-coaster car starts from rest at the top of a 20 m drop. Ignoring friction, how fast is it moving at the bottom?',
     steps:['No energy is dissipated: E<sub>g</sub> lost = E<sub>k</sub> gained.','mgΔh = ½mv². The mass cancels: v² = 2gΔh.','v = √(2 × 9.8 × 20). Keys: '+K('√ 2 × 9 . 8 × 2 0 ) =')],
     answer:'<b>v = 20 m s⁻¹</b> (19.8 m s⁻¹), whatever the car’s mass.'}
  ],
  faded:[
    {title:'Your turn', prompt:'A 0.50 kg ball is thrown straight up at 8.0 m s⁻¹. Ignoring air resistance, how high does it rise?',
     given:['At the top all the E<sub>k</sub> has become E<sub>g</sub>: ½mv² = mgΔh.','The mass cancels: Δh = v² ÷ (2g).'],
     item:{id:'U3A1-16-f1', type:'num', q:'So the height gained is…', answer:3.265, unit:'m',
       diag:[{v:6.531, m:'Remember the 2: Δh = v² ÷ (2g).'},{v:0.4082, m:'Square the speed: Δh = 8.0² ÷ 19.6.'}], explain:'64 ÷ 19.6 = 3.3 m.', hint:'Δh = 8.0² ÷ (2 × 9.8)'}}
  ],
  practice:[
    {id:'U3A1-16-p1', type:'num', q:'What is the kinetic energy of a 70 kg runner moving at 6.0 m s⁻¹?', answer:1260, unit:'J',
     diag:[{v:210, m:'Square the speed.'},{v:2520, m:'Include the ½.'}], explain:'½ × 70 × 6.0² = 1260 J.',
     gen:()=>{const m=rnd(40,100,0), v=rnd(2,10,0);return {q:`What is the kinetic energy of a ${m} kg runner moving at ${v}.0 m s⁻¹?`, answer:0.5*m*v*v, diag:[{v:0.5*m*v,m:'Square the speed.'},{v:m*v*v,m:'Include the ½.'}]};}},
    {id:'U3A1-16-p2', type:'num', q:'A 2.0 kg bag is lifted 1.5 m onto a shelf. How much gravitational potential energy does it gain?', answer:29.4, unit:'J',
     diag:[{v:3, m:'Multiply by g as well: E<sub>g</sub> = mgΔh.'},{v:14.7, m:'There is no ½ in E<sub>g</sub> = mgΔh.'}], explain:'2.0 × 9.8 × 1.5 = 29 J.',
     gen:()=>{const m=rnd(1,10,1), h=rnd(0.5,3,1);return {q:`A ${m} kg bag is lifted ${h} m onto a shelf. How much gravitational potential energy does it gain?`, answer:m*G*h, diag:[{v:m*h,m:'Multiply by g as well.'},{v:0.5*m*G*h,m:'There is no ½ in E<sub>g</sub>.'}]};}},
    {id:'U3A1-16-p3', type:'mc', q:'A car doubles its speed. Its kinetic energy…', options:['is multiplied by 4','is multiplied by 2','is multiplied by 8','does not change'], answer:0, explain:'E<sub>k</sub> depends on v²: 2² = 4.'},
    {id:'U3A1-16-p4', type:'num', q:'A 2.0 kg rock falls from rest through 5.0 m (no air resistance). How fast is it moving just before it lands?', answer:9.899, unit:'m s⁻¹',
     diag:[{v:98, m:'That is v². Take the square root.'},{v:7, m:'Include the 2: v = √(2gΔh).'}], explain:'v = √(2 × 9.8 × 5.0) = 9.9 m s⁻¹.'},
    {id:'U3A1-16-p5', type:'mc', diagramOptions:true, wide:true, q:'A ball is thrown straight up from the ground. Which bar chart shows it at the top of its flight (no air resistance)?',
     options:[OPT(bars([{t:'at the top', v:{k:0, g:1}}], {scale:1.4})), OPT(bars([{t:'at the top', v:{k:1, g:0}}], {scale:1.4})), OPT(bars([{t:'at the top', v:{k:0.5, g:0.5}}], {scale:1.4})), OPT(bars([{t:'at the top', v:{k:0, g:0.5}}], {scale:1.4}))], answer:0,
     explain:'Thrown straight up, it stops at the top: E<sub>k</sub> = 0 and all the energy is E<sub>g</sub>.', fb:{1:'It is momentarily at rest at the top, so E<sub>k</sub> = 0.',2:'Thrown straight up, it stops completely at the top.',3:'Energy can’t disappear: the total must stay the same.'}},
    {id:'U3A1-16-p6', type:'tf', q:'Energy dissipated to the environment has been destroyed.', answer:false, explain:'False: it has been transferred (as heat, sound, deformation), not destroyed.'}
  ],
  check:[
    {id:'U3A1-16-c1', type:'num', q:'What is the kinetic energy of a 0.15 kg ball moving at 20 m s⁻¹?', answer:30, unit:'J',
     diag:[{v:1.5, m:'Square the speed.'},{v:60, m:'Include the ½.'}], explain:'½ × 0.15 × 20² = 30 J.',
     gen:()=>{const m=rnd(0.1,0.6,2), v=rnd(5,30,0);return {q:`What is the kinetic energy of a ${m} kg ball moving at ${v} m s⁻¹?`, answer:0.5*m*v*v, diag:[{v:0.5*m*v,m:'Square the speed.'},{v:m*v*v,m:'Include the ½.'}]};}},
    {id:'U3A1-16-c2', type:'num', q:'A diver drops from rest from a 45 m cliff. Ignoring air resistance, how fast is she moving when she reaches the water?', answer:29.70, unit:'m s⁻¹',
     diag:[{v:882, m:'That is v². Take the square root.'},{v:21, m:'Include the 2: v = √(2gΔh).'}], explain:'√(2 × 9.8 × 45) = 30 m s⁻¹.',
     gen:()=>{const h=rnd(5,60,0);return {q:`A diver drops from rest from a ${h} m cliff. Ignoring air resistance, how fast is she moving when she reaches the water?`, answer:Math.sqrt(2*G*h), diag:[{v:2*G*h,m:'That is v². Take the square root.'},{v:Math.sqrt(G*h),m:'Include the 2.'}]};}},
    {id:'U3A1-16-c3', type:'num', q:'A 50 kg child slides from rest down a slide 4.0 m high. At the bottom she is moving at 6.0 m s⁻¹. How much energy was dissipated?', answer:1060, unit:'J',
     diag:[{v:2860, m:'Subtract: dissipated = E<sub>g</sub> lost − E<sub>k</sub> gained.'},{v:900, m:'That is her E<sub>k</sub>. Subtract it from the E<sub>g</sub> lost (1960 J).'},{v:1960, m:'That is the E<sub>g</sub> lost. Subtract her E<sub>k</sub>.'}],
     explain:'E<sub>g</sub> lost = 1960 J; E<sub>k</sub> = 900 J; dissipated = 1060 J (1.1 × 10³ J).'},
    {id:'U3A1-16-c4', type:'mc', diagramOptions:true, wide:true, q:'A cyclist coasts from rest down a hill; friction and air resistance act. Which bar chart shows her at the bottom?',
     options:[OPT(bars([{t:'at the bottom', v:{k:0.7, g:0, d:0.3}}], {types:['k','g','d'], scale:1.7})), OPT(bars([{t:'at the bottom', v:{k:1, g:0, d:0}}], {types:['k','g','d'], scale:1.7})), OPT(bars([{t:'at the bottom', v:{k:0.7, g:0, d:0}}], {types:['k','g','d'], scale:1.7})), OPT(bars([{t:'at the bottom', v:{k:0.7, g:0.3, d:0}}], {types:['k','g','d'], scale:1.7}))], answer:0,
     explain:'Some E<sub>g</sub> became E<sub>k</sub> and the rest was dissipated; the total is unchanged.', fb:{1:'That ignores friction and air resistance.',2:'The total has shrunk — energy can’t just disappear.',3:'At the bottom she has no height left, so no E<sub>g</sub>.'}},
    {id:'U3A1-16-c5', type:'tf', q:'When a ball falls with no air resistance, the decrease in E<sub>g</sub> equals the increase in E<sub>k</sub>.', answer:true, explain:'True: no energy is dissipated.'}
  ]
},
/* ============================================================ 17 SPRINGS */
{ id:'U3A1-17', area:'Unit 3 AOS 1 · Energy', title:'Springs and elastic potential energy',
  kk:'Analyse elastic potential energy: area under a force–distance graph, including ideal springs obeying Hooke’s law: Es = ½kΔx²',
  pretrain:[
    {term:'Extension (Δx)', def:'How far a spring is stretched (or compressed) <span class="key">from its natural length</span>. Unit: m.'},
    {term:'Spring constant (k)', def:'How stiff a spring is: the force needed per metre of extension. Unit: <span class="key">N m⁻¹</span>.'},
    {term:'Hooke’s law', def:'The force from a spring is proportional to its extension: <span class="key">F = −kΔx</span>. The minus sign means the spring pulls back, against the stretch; its size is kΔx.'},
    {term:'Elastic potential energy (E<sub>s</sub>)', def:'Energy stored in a stretched or compressed spring: <span class="key">E<sub>s</sub> = ½kΔx²</span>.'}
  ],
  teach:[
    {type:'diagram', title:'Extension', svg:springDiag(),
      caption:'Δx is measured from the natural length, not from the wall. To hold the stretch, a force of size kΔx is needed.',
      html:`<p class="eqn">F = kΔx</p><p>Convert extensions in cm to m before you use the formula.</p>`,
      qc:[{id:'U3A1-17-q1', type:'num', q:'A spring with k = 200 N m⁻¹ is stretched by 0.15 m. What size force is needed?', answer:30, unit:'N',
        diag:[{v:1333, m:'Multiply: F = kΔx.'},{v:0.00075, m:'Multiply: F = kΔx.'}], explain:'200 × 0.15 = 30 N.'}]},
    {type:'diagram', title:'Force–extension graph', svg:graph({xmax:0.24, ymax:52, xt:[0,0.2], yt:[40], xl:'extension (m)', yl:'force (N)', shade:[{pts:[[0,0],[0.2,40],[0.2,0]]}], lines:[{pts:[[0,0],[0.2,40]]}], guides:[[0.2,0,0.2,40],[0,40,0.2,40]],
        notes:[{x:0.135, y:7, t:'area = E<tspan dy="4" font-size="9">s</tspan>', c:'teal'}, {x:0.02, y:30, t:'gradient = k', c:'navy', a:'start'}],
        alt:'Force–extension graph for a spring: a straight line through the origin to 40 newtons at 0.20 metres; the gradient is the spring constant and the shaded triangle is the stored energy'}),
      caption:'A spring that obeys Hooke’s law gives a straight line through the origin. Gradient = k; area under the line = energy stored.',
      qc:[{id:'U3A1-17-q2', type:'num', q:'Use the graph: what is the spring constant?', answer:200, unit:'N m⁻¹',
        diag:[{v:4, m:'That is the area (the energy stored). k is the gradient.'},{v:0.005, m:'k = F ÷ Δx, not Δx ÷ F.'}], explain:'k = 40 ÷ 0.20 = 200 N m⁻¹.'}]},
    {type:'rule', title:'Elastic potential energy', html:`
      <p class="eqn">E<sub>s</sub> = ½kΔx²</p>
      <p>This is the area of the triangle under the force–extension graph: ½ × Δx × kΔx.</p>
      <p>Because Δx is squared, <b>doubling the extension stores four times the energy</b>.</p>`,
      qc:[{id:'U3A1-17-q3', type:'num', q:'A spring with k = 500 N m⁻¹ is compressed by 0.040 m. How much energy does it store?', answer:0.4, unit:'J',
        diag:[{v:10, m:'Square the compression: E<sub>s</sub> = ½kΔx².'},{v:0.8, m:'Include the ½.'}], explain:'½ × 500 × 0.040² = 0.40 J.'}]},
    {type:'diagram', title:'A spring launcher', svg:bars([{t:'compressed', v:{s:1, k:0, g:0}}, {t:'leaving', v:{s:0, k:1, g:0}}, {t:'at the top', v:{s:0, k:0, g:1}}], {types:['s','k','g'],
        alt:'Bar charts for a spring launcher firing a ball straight up: compressed, all elastic potential energy; leaving the spring, all kinetic energy; at the top, all gravitational potential energy'}),
      caption:'A spring launcher fires a ball straight up (no friction). E<sub>s</sub> → E<sub>k</sub> → E<sub>g</sub>.',
      qc:[{id:'U3A1-17-q4', type:'num', q:'A spring (k = 400 N m⁻¹) compressed by 0.050 m launches a 0.020 kg ball horizontally. How fast does the ball leave?', answer:7.071, unit:'m s⁻¹',
        diag:[{v:50, m:'That is v². Take the square root.'},{v:5, m:'Include the 2: ½mv² = E<sub>s</sub>, so v = √(2E<sub>s</sub> ÷ m).'}], explain:'E<sub>s</sub> = ½ × 400 × 0.050² = 0.50 J; v = √(2 × 0.50 ÷ 0.020) = 7.1 m s⁻¹.'}]}
  ],
  worked:[
    {title:'Energy stored', prompt:'A spring with k = 250 N m⁻¹ is stretched 8.0 cm from its natural length. How much energy does it store?',
     steps:['Convert: Δx = 8.0 cm = 0.080 m.','E<sub>s</sub> = ½kΔx² = ½ × 250 × 0.080².','Keys: '+K('0 . 5 × 2 5 0 × 0 . 0 8 x² =')],
     answer:'<b>0.80 J</b>. (Using 8.0 instead of 0.080 gives 8000 J — 10 000 times too big.)'}
  ],
  faded:[
    {title:'Your turn', prompt:'A force of 12 N stretches a spring by 0.060 m.',
     given:['k = F ÷ Δx = 12 ÷ 0.060 = 200 N m⁻¹.','E<sub>s</sub> = ½kΔx².'],
     item:{id:'U3A1-17-f1', type:'num', q:'So the energy stored is…', answer:0.36, unit:'J',
       diag:[{v:0.72, m:'Include the ½.'},{v:6, m:'Square the extension: ½ × 200 × 0.060².'}], explain:'½ × 200 × 0.060² = 0.36 J.', hint:'½ × 200 × 0.060²'}}
  ],
  practice:[
    {id:'U3A1-17-p1', type:'num', q:'A spring with k = 80 N m⁻¹ is stretched by 0.25 m. What size force is needed?', answer:20, unit:'N',
     diag:[{v:320, m:'Multiply: F = kΔx.'},{v:2.5, m:'Include the ½ only for energy. Force: F = kΔx.'}], explain:'80 × 0.25 = 20 N.',
     gen:()=>{const k=rnd(50,500,0), x=rnd(0.05,0.4,2);return {q:`A spring with k = ${k} N m⁻¹ is stretched by ${x} m. What size force is needed?`, answer:k*x, diag:[{v:k/x,m:'Multiply: F = kΔx.'},{v:0.5*k*x*x,m:'That is the energy. Force: F = kΔx.'}]};}},
    {id:'U3A1-17-p2', type:'num', q:'A spring with k = 300 N m⁻¹ is compressed by 0.10 m. How much energy does it store?', answer:1.5, unit:'J',
     diag:[{v:15, m:'Square the compression.'},{v:3, m:'Include the ½.'}], explain:'½ × 300 × 0.10² = 1.5 J.',
     gen:()=>{const k=rnd(100,800,0), x=rnd(0.02,0.2,2);return {q:`A spring with k = ${k} N m⁻¹ is compressed by ${x} m. How much energy does it store?`, answer:0.5*k*x*x, diag:[{v:0.5*k*x,m:'Square the compression.'},{v:k*x*x,m:'Include the ½.'}]};}},
    {id:'U3A1-17-p3', type:'mc', q:'A spring is stretched twice as far. The energy it stores…', options:['is multiplied by 4','is multiplied by 2','is halved','does not change'], answer:0, explain:'E<sub>s</sub> depends on Δx²: 2² = 4.'},
    {id:'U3A1-17-p4', type:'num', stem:graph({xmax:0.36, ymax:58, xt:[0,0.3], yt:[45], xl:'extension (m)', yl:'force (N)', lines:[{pts:[[0,0],[0.3,45]]}], guides:[[0.3,0,0.3,45],[0,45,0.3,45]],
       alt:'Force–extension graph: a straight line from the origin to 45 newtons at 0.30 metres'}),
     q:'Use the graph: what is the spring constant?', answer:150, unit:'N m⁻¹',
     diag:[{v:6.75, m:'That is the area (energy). k is the gradient.'},{v:0.006667, m:'k = F ÷ Δx.'}], explain:'45 ÷ 0.30 = 150 N m⁻¹.'},
    {id:'U3A1-17-p5', type:'tf', q:'The area under a force–extension graph equals the spring constant.', answer:false, explain:'False: the area is the energy stored; the gradient is k.'},
    {id:'U3A1-17-p6', type:'num', q:'A spring with k = 300 N m⁻¹ is stretched by 5.0 cm. What size force is needed?', answer:15, unit:'N',
     diag:[{v:60, m:'Multiply: F = kΔx = 300 × 0.050.'},{v:0.375, m:'That is the energy (½kΔx²). Force: F = kΔx.'}], explain:'5.0 cm = 0.050 m; 300 × 0.050 = 15 N.'}
  ],
  check:[
    {id:'U3A1-17-c1', type:'num', q:'A spring with k = 600 N m⁻¹ is stretched by 0.20 m. How much energy does it store?', answer:12, unit:'J',
     diag:[{v:60, m:'Square the extension.'},{v:24, m:'Include the ½.'}], explain:'½ × 600 × 0.20² = 12 J.',
     gen:()=>{const k=rnd(100,800,0), x=rnd(0.05,0.3,2);return {q:`A spring with k = ${k} N m⁻¹ is stretched by ${x} m. How much energy does it store?`, answer:0.5*k*x*x, diag:[{v:0.5*k*x,m:'Square the extension.'},{v:k*x*x,m:'Include the ½.'}]};}},
    {id:'U3A1-17-c2', type:'num', stem:graph({xmax:0.12, ymax:38, xt:[0,0.1], yt:[30], xl:'extension (m)', yl:'force (N)', shade:[{pts:[[0,0],[0.1,30],[0.1,0]]}], lines:[{pts:[[0,0],[0.1,30]]}], guides:[[0.1,0,0.1,30],[0,30,0.1,30]],
       alt:'Force–extension graph: a straight line from the origin to 30 newtons at 0.10 metres, with the triangle under it shaded'}),
     q:'Use the graph: how much energy is stored at 0.10 m?', answer:1.5, unit:'J',
     diag:[{v:3, m:'Remember the ½ for a triangle.'},{v:300, m:'That is the gradient (k). Energy is the area.'}], explain:'½ × 0.10 × 30 = 1.5 J.'},
    {id:'U3A1-17-c3', type:'num', q:'A spring (k = 800 N m⁻¹) compressed by 0.10 m launches a 0.50 kg block across a smooth floor. How fast does the block move?', answer:4, unit:'m s⁻¹',
     diag:[{v:16, m:'That is v². Take the square root.'},{v:2.828, m:'Include the 2: v = √(2E<sub>s</sub> ÷ m).'}], explain:'E<sub>s</sub> = 4.0 J; v = √(2 × 4.0 ÷ 0.50) = 4.0 m s⁻¹.'},
    {id:'U3A1-17-c4', type:'mc', typed:{accept:['The spring constant','spring constant k','k','stiffness']}, q:'What does the gradient of a force–extension graph give?', options:['The spring constant','The energy stored','The work done on it','The extension'], answer:0, explain:'Gradient = F ÷ Δx = k.'},
    {id:'U3A1-17-c5', type:'tf', q:'Hooke’s law says the force from a spring is proportional to its extension.', answer:true, explain:'True: F = −kΔx.'}
  ]
},
/* ============================================================ 18 ELASTIC AND INELASTIC COLLISIONS */
{ id:'U3A1-18', area:'Unit 3 AOS 1 · Energy', title:'Elastic and inelastic collisions',
  kk:'Analyse elastic and inelastic collisions with reference to conservation of kinetic energy, and apply conservation of momentum and energy in one dimension',
  pretrain:[
    {term:'Elastic collision', def:'A collision in which the <span class="key">total kinetic energy is the same</span> before and after.'},
    {term:'Inelastic collision', def:'A collision in which the total kinetic energy <span class="key">decreases</span>; some is dissipated as heat, sound and deformation.'}
  ],
  teach:[
    {type:'rule', title:'Momentum always; kinetic energy sometimes', html:`
      <table class="mini"><tr><th></th><th>Total momentum</th><th>Total E<sub>k</sub></th></tr>
      <tr><td>Elastic</td><td>conserved</td><td>conserved</td></tr>
      <tr><td>Inelastic</td><td>conserved</td><td>decreases (some is dissipated)</td></tr></table>
      <p>Objects that <b>stick together</b> are always in an inelastic collision.</p>
      <p>Total <b>energy</b> is still conserved in every collision; only the <b>kinetic</b> part can decrease.</p>`,
      qc:[{id:'U3A1-18-q1', type:'mc', typed:{accept:['Total momentum only','total momentum','momentum','momentum only']}, q:'In an inelastic collision in an isolated system, what is conserved?', options:['Total momentum only','Total kinetic energy only','Both momentum and kinetic energy','Neither of them'], answer:0,
        explain:'Momentum is always conserved; in an inelastic collision kinetic energy decreases.'}]},
    {type:'diagram', title:'Checking a collision', svg:collide([{t:'Before', b:[{x:0, m:'2.0 kg', v:3, vl:'3.0 m s⁻¹'}, {x:130, m:'1.0 kg', v:0}]}, {t:'After', b:[{x:40, m:'3.0 kg (stuck)', v:2, vl:'2.0 m s⁻¹', r:11}]}],
        {alt:'Before: a 2.0 kg trolley at 3.0 metres per second hits a 1.0 kg trolley at rest. After: stuck together, 3.0 kg, moving at 2.0 metres per second'})
        + bars([{t:'before', v:{k:1, d:0}, n:{k:'9.0 J'}}, {t:'after', v:{k:0.667, d:0.333}, n:{k:'6.0 J', d:'3.0 J'}}], {types:['k','d'], nums:true, alt:'Bar charts: kinetic energy 9.0 J before; after, 6.0 J kinetic and 3.0 J dissipated'}),
      caption:'Momentum: 6.0 before and 6.0 after. Kinetic energy: 9.0 J before, 6.0 J after — so 3.0 J was dissipated.',
      html:`<p><b>Method:</b> ① use momentum to find any unknown velocity; ② total E<sub>k</sub> before and after; ③ equal → elastic, less → inelastic; the difference is the energy dissipated.</p>`,
      qc:[{id:'U3A1-18-q2', type:'num', q:'A 3.0 kg trolley at 2.0 m s⁻¹ hits a 1.0 kg trolley at rest. They stick together and move at 1.5 m s⁻¹. What is the total kinetic energy afterwards?', answer:4.5, unit:'J',
        diag:[{v:9, m:'Include the ½: E<sub>k</sub> = ½mv².'},{v:3, m:'Square the speed: ½ × 4.0 × 1.5².'},{v:6, m:'That is the kinetic energy before. Use the combined 4.0 kg at 1.5 m s⁻¹.'}], explain:'½ × 4.0 × 1.5² = 4.5 J (it was 6.0 J before).'}]},
    {type:'contrast', title:'Elastic or inelastic: correct or not?', exLabel:'Correct', nonLabel:'Misconception',
      examples:[
        {text:'A 1.0 kg trolley at 4.0 m s⁻¹ hits an identical trolley at rest; the first stops and the second moves off at 4.0 m s⁻¹. This is elastic.', why:'E<sub>k</sub> before = 8.0 J; after = 8.0 J.'},
        {text:'Two cars crumple and lock together: an inelastic collision.', why:'Objects that stick together always lose kinetic energy.'}],
      nonexamples:[
        {text:'"In an inelastic collision, momentum is lost."', why:'Momentum is still conserved. Kinetic energy is what decreases.'},
        {text:'"Energy is destroyed in an inelastic collision."', why:'It is dissipated (heat, sound, deformation), not destroyed.'}],
      ask:'Correct physics or a misconception?', askOptions:['✓ Correct','✗ Misconception']},
    {type:'diagram', title:'Bar charts for collisions', svg:pair2(bars([{t:'before', v:{k:1, d:0}}, {t:'after', v:{k:1, d:0}}], {types:['k','d'], alt:'Elastic collision: the same kinetic energy before and after, none dissipated'}), 'Elastic',
        bars([{t:'before', v:{k:1, d:0}}, {t:'after', v:{k:0.6, d:0.4}}], {types:['k','d'], alt:'Inelastic collision: less kinetic energy after, with the rest dissipated'}), 'Inelastic'),
      caption:'In both, the total height of the bars is the same before and after: energy is conserved. Only the inelastic collision dissipates some of the kinetic energy.',
      qc:[{id:'U3A1-18-q3', type:'mc', diagramOptions:true, wide:true, q:'Two trolleys collide and stick together. Which bar chart is correct?',
        options:[OPT(bars([{t:'before', v:{k:1, d:0}}, {t:'after', v:{k:0.6, d:0.4}}], {types:['k','d'], scale:1.4})), OPT(bars([{t:'before', v:{k:1, d:0}}, {t:'after', v:{k:1, d:0}}], {types:['k','d'], scale:1.4})), OPT(bars([{t:'before', v:{k:1, d:0}}, {t:'after', v:{k:0.6, d:0}}], {types:['k','d'], scale:1.4})), OPT(bars([{t:'before', v:{k:0.6, d:0}}, {t:'after', v:{k:1, d:0}}], {types:['k','d'], scale:1.4}))], answer:0,
        explain:'Sticking together is inelastic: some E<sub>k</sub> is dissipated; the total stays the same.', fb:{1:'That is an elastic collision. Objects that stick together always lose E<sub>k</sub>.',2:'The total has shrunk — the missing energy must be shown as dissipated.',3:'Kinetic energy can’t increase in a collision like this.'}}]}
  ],
  worked:[
    {title:'Elastic or not?', svg:collide([{t:'Before', b:[{x:0, m:'0.20 kg', v:3, vl:'3.0 m s⁻¹'}, {x:130, m:'0.40 kg', v:0}]}, {t:'After', b:[{x:0, m:'0.20 kg', v:-1, vl:'1.0 m s⁻¹'}, {x:130, m:'0.40 kg', v:2, vl:'2.0 m s⁻¹'}]}],
       {alt:'Before: a 0.20 kg puck at 3.0 metres per second hits a 0.40 kg puck at rest. After: the 0.20 kg puck moves back at 1.0 metre per second; the 0.40 kg puck moves forwards at 2.0 metres per second'}),
     prompt:'A 0.20 kg puck at 3.0 m s⁻¹ hits a 0.40 kg puck at rest. Afterwards the 0.20 kg puck moves back at 1.0 m s⁻¹ and the 0.40 kg puck moves forwards at 2.0 m s⁻¹. Is the collision elastic?',
     steps:['Momentum check (forwards positive): before 0.20 × 3.0 = 0.60; after 0.20 × (−1.0) + 0.40 × 2.0 = 0.60. ✓','E<sub>k</sub> before = ½ × 0.20 × 3.0² = 0.90 J.','E<sub>k</sub> after = ½ × 0.20 × 1.0² + ½ × 0.40 × 2.0² = 0.10 + 0.80 = 0.90 J.'],
     answer:'Total E<sub>k</sub> is the same (0.90 J), so the collision is <b>elastic</b>.'}
  ],
  faded:[
    {title:'Your turn', prompt:'A 3.0 kg trolley at 2.0 m s⁻¹ hits a 1.0 kg trolley at rest. They stick together and move at 1.5 m s⁻¹.',
     given:['E<sub>k</sub> before = ½ × 3.0 × 2.0² = 6.0 J.','E<sub>k</sub> after = ½ × 4.0 × 1.5² = 4.5 J.'],
     item:{id:'U3A1-18-f1', type:'num', q:'So the energy dissipated is…', answer:1.5, unit:'J',
       diag:[{v:4.5, m:'That is E<sub>k</sub> after. Subtract it from E<sub>k</sub> before.'},{v:10.5, m:'Subtract, don’t add.'}], explain:'6.0 − 4.5 = 1.5 J.', hint:'before − after'}}
  ],
  practice:[
    {id:'U3A1-18-p1', type:'num', q:'A 2.0 kg trolley at 4.0 m s⁻¹ hits a 2.0 kg trolley at rest, and they stick together. How much kinetic energy is dissipated?', answer:8, unit:'J',
     diag:[{v:16, m:'That is the E<sub>k</sub> before. Find the E<sub>k</sub> after (they move off at 2.0 m s⁻¹) and subtract.'},{v:24, m:'Subtract the E<sub>k</sub> after, don’t add it.'}],
     explain:'v after = 8.0 ÷ 4.0 = 2.0 m s⁻¹. E<sub>k</sub>: 16 J before, 8.0 J after → 8.0 J dissipated.',
     gen:()=>{const m1=rnd(1,4,1), u=rnd(2,8,0), m2=rnd(1,4,1);const v=m1*u/(m1+m2), b=0.5*m1*u*u, a=0.5*(m1+m2)*v*v;return {q:`A ${m1} kg trolley at ${u}.0 m s⁻¹ hits a ${m2} kg trolley at rest, and they stick together. How much kinetic energy is dissipated?`, answer:b-a, diag:[{v:b,m:'That is the E<sub>k</sub> before. Subtract the E<sub>k</sub> after.'},{v:b+a,m:'Subtract, don’t add.'}]};}},
    {id:'U3A1-18-p2', type:'mc', q:'Which collision must be inelastic?', options:['Two trolleys collide and stick','Two snooker balls bounce apart','Magnets repel without touching','A ball rebounds at the same speed'], answer:0,
     explain:'Objects that stick together always lose kinetic energy.'},
    {id:'U3A1-18-p3', type:'num', q:'A 2.0 kg ball at 5.0 m s⁻¹ hits a 3.0 kg ball at rest. Afterwards the 2.0 kg ball moves back at 1.0 m s⁻¹ and the 3.0 kg ball moves forwards at 4.0 m s⁻¹. What is the total kinetic energy afterwards?', answer:25, unit:'J',
     diag:[{v:50, m:'Include the ½ for each ball.'},{v:7, m:'Square each speed.'}], explain:'½ × 2.0 × 1.0² + ½ × 3.0 × 4.0² = 1.0 + 24 = 25 J — the same as before, so it is elastic.'},
    {id:'U3A1-18-p4', type:'tf', q:'Momentum is conserved in both elastic and inelastic collisions (in an isolated system).', answer:true, explain:'True: only kinetic energy can differ.'},
    {id:'U3A1-18-p5', type:'mc', stem:bars([{t:'before', v:{k:1, d:0}}, {t:'after', v:{k:0.6, d:0.4}}], {types:['k','d']}), q:'What does this bar chart show about the collision?', options:['It is inelastic: some E<sub>k</sub> was dissipated','It is elastic: no energy was dissipated','Momentum was not conserved in it','Energy was destroyed in the collision'], answer:0,
     explain:'E<sub>k</sub> decreased and the difference was dissipated.'},
    {id:'U3A1-18-p6', type:'num', q:'A 1500 kg car at 20 m s⁻¹ hits a stationary 1000 kg car. They lock together and move at 12 m s⁻¹. How much energy is dissipated?', answer:120000, unit:'J',
     diag:[{v:180000, m:'That is the E<sub>k</sub> after. Subtract it from the E<sub>k</sub> before (3.0 × 10⁵ J).'},{v:300000, m:'That is the E<sub>k</sub> before. Subtract the E<sub>k</sub> after.'}],
     explain:'Before: ½ × 1500 × 20² = 3.0 × 10⁵ J. After: ½ × 2500 × 12² = 1.8 × 10⁵ J. Dissipated: 1.2 × 10⁵ J.'}
  ],
  check:[
    {id:'U3A1-18-c1', type:'num', q:'A 4.0 kg trolley at 3.0 m s⁻¹ hits a 2.0 kg trolley at rest, and they stick together. How much kinetic energy is dissipated?', answer:6, unit:'J',
     diag:[{v:18, m:'That is the E<sub>k</sub> before. Subtract the E<sub>k</sub> after (they move at 2.0 m s⁻¹).'},{v:30, m:'Subtract, don’t add.'}],
     explain:'v = 12 ÷ 6.0 = 2.0 m s⁻¹. E<sub>k</sub>: 18 J before, 12 J after → 6.0 J dissipated.',
     gen:()=>{const m1=rnd(1,4,1), u=rnd(2,8,0), m2=rnd(1,4,1);const v=m1*u/(m1+m2), b=0.5*m1*u*u, a=0.5*(m1+m2)*v*v;return {q:`A ${m1} kg trolley at ${u}.0 m s⁻¹ hits a ${m2} kg trolley at rest, and they stick together. How much kinetic energy is dissipated?`, answer:b-a, diag:[{v:b,m:'That is the E<sub>k</sub> before.'},{v:b+a,m:'Subtract, don’t add.'}]};}},
    {id:'U3A1-18-c2', type:'mc', q:'An elastic collision is one in which…', options:['total kinetic energy is conserved','total momentum is conserved','the objects stick together','no forces act between the objects'], answer:0,
     explain:'Momentum is conserved in every collision; elastic means kinetic energy is conserved too.'},
    {id:'U3A1-18-c3', type:'num', q:'A 0.50 kg ball at 6.0 m s⁻¹ hits a 1.0 kg ball at rest. Afterwards the 0.50 kg ball moves back at 2.0 m s⁻¹ and the 1.0 kg ball moves forwards at 4.0 m s⁻¹. What is the total kinetic energy afterwards?', answer:9, unit:'J',
     diag:[{v:18, m:'Include the ½ for each ball.'},{v:3, m:'Square each speed.'}], explain:'½ × 0.50 × 2.0² + ½ × 1.0 × 4.0² = 1.0 + 8.0 = 9.0 J — the same as before, so it is elastic.'},
    {id:'U3A1-18-c4', type:'tf', q:'In an inelastic collision, the total momentum decreases.', answer:false, explain:'False: momentum is conserved; kinetic energy decreases.'},
    {id:'U3A1-18-c5', type:'mc', diagramOptions:true, wide:true, q:'Which bar chart shows an elastic collision?',
     options:[OPT(bars([{t:'before', v:{k:1, d:0}}, {t:'after', v:{k:1, d:0}}], {types:['k','d'], scale:1.4})), OPT(bars([{t:'before', v:{k:1, d:0}}, {t:'after', v:{k:0.6, d:0.4}}], {types:['k','d'], scale:1.4})), OPT(bars([{t:'before', v:{k:1, d:0}}, {t:'after', v:{k:0.6, d:0}}], {types:['k','d'], scale:1.4})), OPT(bars([{t:'before', v:{k:0.7, d:0}}, {t:'after', v:{k:1, d:0}}], {types:['k','d'], scale:1.4}))], answer:0,
     explain:'Elastic: the same kinetic energy before and after, none dissipated.'}
  ]
}
];
/* Generated numbers can occasionally make a known-error value equal the right answer (for example sin 45° = cos 45°).
 * Drop any such diagnosis so a correct answer is never marked wrong. */
L2.forEach(l => [...l.practice, ...l.check].forEach(it => { if (!it.gen) return; const g0 = it.gen;
  it.gen = () => { const r = g0(); r.diag = (r.diag || []).filter(d => isFinite(d.v) && Math.abs(d.v - r.answer) > 0.03 * Math.abs(r.answer)); return r; }; }));
window.LESSONS.push(...L2);
})();
