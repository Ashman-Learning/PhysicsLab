/* Physics Lab — lesson content (v0.2.0)
 * Unit 3 AOS 1: Newton's laws and circular motion (9 lessons). More lessons will be appended.
 * ------------------------------------------------------------------------------------------
 * NEVER change or reuse an item id. Bump CONTENT_VERSION here and CACHE in sw.js on every update.
 * Item types: mc · tf · text · num
 *   num: {type:'num', q, answer, unit, tol?, sf?, diag:[{v, m}], gen?: () => ({q, answer, diag})}
 *   mc:  options[answer] is correct; fb:{index:'feedback'}; diagramOptions:true when options are diagrams;
 *        stem: a diagram shown above the question.
 *   text: accept:[...]; mc:[3 wrong options] gives a multiple-choice version.
 * Principle 17 (stripped-down diagrams): objects are dots; forces are arrows drawn FROM the dot;
 *   labels sit beyond the arrow tip (or just above a horizontal arrow); velocity is a dashed grey arrow
 *   and is never a force; a net force, when shown, is teal and drawn separately.
 * Every drawing sizes itself to include its labels, so labels can't run into the card text.
 * g = 9.8 N kg⁻¹ (study design).
 */
window.CONTENT_VERSION = '0.2.0';
const G = 9.8;
const rad = d => d * Math.PI / 180;
const rnd = (a, b, dp = 0) => { const f = Math.pow(10, dp); return Math.round((a + Math.random() * (b - a)) * f) / f; };
const K = s => s.split(' ').map(k => /^[0-9.]+$/.test(k) ? `<kbd class="n">${k}</kbd>` : `<kbd>${k}</kbd>`).join(' ');
const NAVY = '#16324f', TEAL = '#1f7a8c', GREY = '#8a94a3', MUTE = '#5b6675';
const DEFS = `<defs>
 <marker id="ah" markerUnits="userSpaceOnUse" markerWidth="14" markerHeight="14" refX="12" refY="7" orient="auto"><path d="M0,1 L14,7 L0,13 z" fill="${NAVY}"/></marker>
 <marker id="ahs" markerUnits="userSpaceOnUse" markerWidth="14" markerHeight="14" refX="12" refY="7" orient="auto-start-reverse"><path d="M0,1 L14,7 L0,13 z" fill="${NAVY}"/></marker>
 <marker id="aht" markerUnits="userSpaceOnUse" markerWidth="14" markerHeight="14" refX="12" refY="7" orient="auto"><path d="M0,1 L14,7 L0,13 z" fill="${TEAL}"/></marker>
 <marker id="ahv" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" refX="10" refY="6" orient="auto"><path d="M0,1 L12,6 L0,11 z" fill="${GREY}"/></marker></defs>`;
/* italic force label with subscript: 'F_g' → F with subscript g */
/* 'F_N cos θ' → F, subscript N, then ' cos θ' back on the line */
const LABRE = /^([^_]+)_(\S+)(.*)$/;
function labW(l, s) { const m = String(l).match(LABRE); return m ? m[1].length * s * 0.62 + m[2].length * s * 0.44 + m[3].length * s * 0.5 + 2 : String(l).length * s * 0.58; }
function labT(l, x, y, s, col) {
  const m = String(l).match(LABRE), d = Math.round(s * 0.28);
  const body = m ? `${m[1]}<tspan dy="${d}" font-size="${Math.round(s * 0.7)}">${m[2]}</tspan>${m[3] ? `<tspan dy="${-d}">${m[3]}</tspan>` : ''}` : l;
  return `<text class="lab" x="${x.toFixed(1)}" y="${(y + s * 0.35).toFixed(1)}" text-anchor="middle" font-size="${s}" font-style="italic" font-weight="700" fill="${col || NAVY}" font-family="Georgia,'Times New Roman',serif">${body}</text>`;
}
/* A drawing surface that tracks its own bounding box. */
function canvas() {
  const els = [], bb = [Infinity, Infinity, -Infinity, -Infinity];
  const grow = (x0, y0, x1, y1) => { bb[0] = Math.min(bb[0], x0); bb[1] = Math.min(bb[1], y0); bb[2] = Math.max(bb[2], x1); bb[3] = Math.max(bb[3], y1); };
  const f = n => (+n).toFixed(1);
  const C = {
    raw(s, box) { els.push(s); if (box) grow(...box); return C; },
    line(x1, y1, x2, y2, attrs) { els.push(`<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" ${attrs || `stroke="${GREY}" stroke-width="2"`}/>`);
      grow(Math.min(x1, x2) - 4, Math.min(y1, y2) - 4, Math.max(x1, x2) + 4, Math.max(y1, y2) + 4); return C; },
    text(x, y, t, o) { o = o || {}; const s = o.size || 13, w = o.w || String(t).replace(/<[^>]+>/g, '').length * s * 0.56, a = o.anchor || 'middle';
      const x0 = a === 'middle' ? x - w / 2 : a === 'end' ? x - w : x;
      els.push(`<text x="${f(x)}" y="${f(y)}" text-anchor="${a}" font-size="${s}" fill="${o.fill || MUTE}" ${o.extra || ''}>${t}</text>`);
      grow(x0 - 1, y - s * 0.9, x0 + w + 1, y + s * 0.3); return C; },
    label(l, cx, cy, s, col) { const w = labW(l, s), h = s * 1.05; els.push(labT(l, cx, cy, s, col)); grow(cx - w / 2 - 2, cy - h / 2 - 2, cx + w / 2 + 2, cy + h / 2 + 2); return C; },
    dot(x, y, r) { r = r || 8; els.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="#1b2430"/>`); grow(x - r, y - r, x + r, y + r); return C; },
    /* arrow from point (x,y) at angle a (0 = right, 90 = up), length L.
       o: {l, c:'teal'|'grey', dash, start (gap from point), in, both, size, dx, dy, slope (angle of a slope line to keep labels off)} */
    arrow(x, y, a, L, o) {
      o = o || {}; const t = rad(a), ux = Math.cos(t), uy = -Math.sin(t), st = o.start == null ? 10 : o.start;
      const col = o.c === 'teal' ? TEAL : o.c === 'grey' ? GREY : NAVY, mk = o.c === 'teal' ? 'aht' : o.c === 'grey' ? 'ahv' : 'ah';
      const near = [x + st * ux, y + st * uy], far = [x + (st + L) * ux, y + (st + L) * uy];
      const dash = o.dash || o.c === 'grey' ? ' stroke-dasharray="6 4"' : '', sw = o.c === 'grey' ? 2.5 : 3.5;
      if (o.in) C.line(far[0], far[1], near[0], near[1], `stroke="${col}" stroke-width="${sw}"${dash} marker-end="url(#${mk})"`);
      else C.line(near[0], near[1], far[0], far[1], `stroke="${col}" stroke-width="${sw}"${dash} marker-end="url(#${mk})"${o.both ? ' marker-start="url(#ahs)"' : ''}`);
      if (o.l) {
        const s = o.size || (o.c === 'grey' ? 16 : 19), w = labW(o.l, s), h = s * 1.05; let cx, cy;
        const side = o.side != null ? o.side : (o.slope == null && Math.abs(uy) < 0.2 && !o.in && String(o.l).length > 3);
        if (side) { const sx = Math.sign(ux) || 1; cx = far[0] - sx * w / 2; const minC = x + sx * (w / 2 + 14);
          if (sx * (cx - minC) < 0) cx = minC; cy = far[1] - h * 0.85 - 8; }
        else { const d = 6 + Math.abs(ux) * w / 2 + Math.abs(uy) * h / 2; cx = far[0] + d * ux; cy = far[1] + d * uy; }
        if (o.slope != null) { const sa = rad(o.slope), along = Math.abs(ux * Math.cos(sa) + uy * Math.sin(sa));
          if (along > 0.95) { cx += 15 * Math.sin(sa); cy -= 15 * Math.cos(sa); } }
        C.label(o.l, cx + (o.dx || 0), cy + (o.dy || 0), s, col);
      }
      return C;
    },
    bbox() { return bb.slice(); },
    svg(alt, scale) { const pad = 6, x0 = bb[0] - pad, y0 = bb[1] - pad, W = bb[2] - bb[0] + 2 * pad, H = bb[3] - bb[1] + 2 * pad;
      return `<svg class="diagram" viewBox="${f(x0)} ${f(y0)} ${f(W)} ${f(H)}" style="width:${Math.round(W * (scale || 0.95))}px;max-width:100%" role="img" aria-label="${alt}">${DEFS}${els.join('')}</svg>`; }
  };
  return C;
}
const ARROW = n => 16 + 62 * (n == null ? 1 : n);
/* fbd(forces, opts) — a dot with force arrows.
 * forces: [{l:'F_g', a: angle°, n: relative size, c, dash, in, both, dx, dy}]
 * opts: {slope: θ (surface descending to the right), surface: true, string: angle°, centre: angle° to the centre of a circle,
 *        v: {a, at:[x,y]}, alt, scale} */
function fbd(forces, o) {
  o = o || {}; const C = canvas();
  if (o.slope != null) {
    const t = rad(o.slope), u = [Math.cos(t), Math.sin(t)], n = [Math.sin(t), -Math.cos(t)];
    const p = [-11 * n[0], -11 * n[1]], A = [p[0] - 105 * u[0], p[1] - 105 * u[1]], B = [p[0] + 105 * u[0], p[1] + 105 * u[1]];
    C.line(A[0], A[1], B[0], B[1], `stroke="${GREY}" stroke-width="3"`);
    C.line(B[0] - 95, B[1], B[0], B[1], `stroke="${GREY}" stroke-width="1.5" stroke-dasharray="5 4"`);
    const r = 34, a2 = [B[0] - r * u[0], B[1] - r * u[1]];
    C.raw(`<path d="M ${(B[0] - r).toFixed(1)} ${B[1].toFixed(1)} A ${r} ${r} 0 0 1 ${a2[0].toFixed(1)} ${a2[1].toFixed(1)}" fill="none" stroke="${GREY}" stroke-width="1.5"/>`);
    const h = t / 2; C.text(B[0] - 50 * Math.cos(h), B[1] - 50 * Math.sin(h) + 5, 'θ', {size: 15, extra: 'font-style="italic" font-family="Georgia,serif"', w: 9});
  }
  if (o.surface) C.line(-80, 11, 80, 11, `stroke="${GREY}" stroke-width="3"`);
  if (o.string != null) { const t = rad(o.string); C.line(10 * Math.cos(t), -10 * Math.sin(t), 125 * Math.cos(t), -125 * Math.sin(t), `stroke="${GREY}" stroke-width="1.5" stroke-dasharray="2 4"`); }
  if (o.centre != null) {
    const t = rad(o.centre), ux = Math.cos(t), uy = -Math.sin(t);
    // if a force points the same way as the centre, start the dashed line beyond that force's label
    let reach = 14;
    forces.forEach(fc => { const d = Math.abs(((fc.a - o.centre) % 360 + 540) % 360 - 180); const off = Math.hypot(fc.ox || 0, fc.oy || 0);
      if (d < 20 && off < 30) reach = Math.max(reach, 10 + (fc.len || ARROW(fc.n)) + labW(fc.l, 19) * Math.abs(ux) + 19 * Math.abs(uy) + 16); });
    const R = Math.max(o.centreR || 118, reach + 26);
    C.line(reach * ux, reach * uy, (R - 6) * ux, (R - 6) * uy, `stroke="#b6bec8" stroke-width="1.5" stroke-dasharray="3 4"`);
    C.raw(`<circle cx="${(R * ux).toFixed(1)}" cy="${(R * uy).toFixed(1)}" r="5" fill="#fff" stroke="${MUTE}" stroke-width="2"/>`, [R * ux - 6, R * uy - 6, R * ux + 6, R * uy + 6]);
    const tx = R * ux + (Math.abs(ux) > 0.5 ? 0 : 0), ty = R * uy + (Math.abs(uy) > 0.5 ? (uy > 0 ? 22 : -12) : 22);
    C.text(tx, ty, 'centre', {size: 12});
  }
  forces.forEach(fc => C.arrow(fc.ox || 0, fc.oy || 0, fc.a, fc.len || ARROW(fc.n), {l: fc.l, c: fc.c, dash: fc.dash, in: fc.in, both: fc.both, dx: fc.dx, dy: fc.dy, slope: o.slope, side: fc.side}));
  if (o.v) { const at = o.v.at || [58, -58], t = rad(o.v.a), ux = Math.cos(t), uy = -Math.sin(t);
    C.arrow(at[0] - 22 * ux, at[1] - 22 * uy, o.v.a, 44, {l: 'v', c: 'grey', start: 0}); }
  if (o.box) C.raw('', o.box);
  C.dot(0, 0);
  return C.svg(o.alt || ('Free-body diagram: a dot with forces ' + forces.map(fc => fc.l.replace('_', '')).join(', ')), o.scale);
}
/* the net force on its own (teal, drawn apart from the free-body diagram) */
const netOnly = (a, n, l) => fbd([{l: l || 'F_net', a, n: n || 0.5, c: 'teal'}], {alt: 'The net force, drawn separately as a teal arrow'});
const OPT = svg => svg.replace(/style="width:(\d+)px/, (m, w) => `style="width:${Math.round(w * 0.74)}px`);
const pair2 = (a, ca, b, cb) => `<div class="pair2"><div>${a}<div class="cap">${ca}</div></div><div>${b}<div class="cap">${cb}</div></div></div>`;
/* ---------- scenes: plain outlines of the situation (the "picture" side) ---------- */
const sv = (w, h, alt, body, y0) => `<svg class="diagram scene" viewBox="0 ${y0 || 0} ${w} ${h - (y0 || 0)}" style="width:${w}px;max-width:100%" role="img" aria-label="${alt}">${DEFS}${body}</svg>`;
const txt = (x, y, s, t, extra) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${s}" fill="${NAVY}" ${extra || ''}>${t}</text>`;
const vArrow = (x1, y1, x2, y2, lx, ly) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${GREY}" stroke-width="2.5" stroke-dasharray="5 4" marker-end="url(#ahv)"/>${txt(lx, ly, 16, 'v', `font-style="italic" fill="${GREY}" font-family="Georgia,serif"`)}`;
const sceneTable = () => sv(200, 130, 'A book resting on a table',
  `<rect x="70" y="58" width="60" height="20" rx="3" fill="#e8eef6" stroke="${NAVY}" stroke-width="2"/>${txt(100, 73, 13, 'book')}
   <rect x="25" y="78" width="150" height="8" fill="#c9b79c" stroke="#8a7457"/><line x1="40" y1="86" x2="40" y2="122" stroke="#8a7457" stroke-width="5"/><line x1="160" y1="86" x2="160" y2="122" stroke="#8a7457" stroke-width="5"/>`, 44);
const sceneString = () => sv(200, 140, 'A ball hanging at rest from a string',
  `<line x1="50" y1="14" x2="150" y2="14" stroke="${GREY}" stroke-width="5"/><line x1="100" y1="14" x2="100" y2="92" stroke="${NAVY}" stroke-width="2"/>
   <circle cx="100" cy="108" r="16" fill="#e8eef6" stroke="${NAVY}" stroke-width="2"/>${txt(100, 134, 13, 'ball')}`);
const sceneCar = (vlab) => sv(220, 120, 'A car on a flat road',
  `<line x1="8" y1="104" x2="212" y2="104" stroke="${GREY}" stroke-width="3"/>
   <path d="M60 94 L60 72 L85 72 L100 56 L140 56 L155 72 L170 72 L170 94 Z" fill="#e8eef6" stroke="${NAVY}" stroke-width="2"/>${txt(115, 86, 13, 'car')}
   <circle cx="84" cy="96" r="8" fill="#fff" stroke="${NAVY}" stroke-width="2"/><circle cx="148" cy="96" r="8" fill="#fff" stroke="${NAVY}" stroke-width="2"/>
   ${vArrow(92, 32, 140, 32, 150, 37)}${vlab ? txt(115, 18, 12, vlab, `fill="${MUTE}"`) : ''}`);
const sceneSkydiver = () => sv(200, 160, 'A skydiver falling, arms and legs spread',
  `<circle cx="80" cy="50" r="10" fill="#e8eef6" stroke="${NAVY}" stroke-width="2"/><line x1="80" y1="60" x2="80" y2="100" stroke="${NAVY}" stroke-width="3"/>
   <line x1="80" y1="70" x2="52" y2="58" stroke="${NAVY}" stroke-width="3"/><line x1="80" y1="70" x2="108" y2="58" stroke="${NAVY}" stroke-width="3"/>
   <line x1="80" y1="100" x2="62" y2="126" stroke="${NAVY}" stroke-width="3"/><line x1="80" y1="100" x2="98" y2="126" stroke="${NAVY}" stroke-width="3"/>
   ${vArrow(150, 52, 150, 112, 166, 88)}${txt(80, 150, 13, 'skydiver')}`, 30);
const sceneLift = (dir) => sv(200, 180, `A person standing in a lift ${dir === 'const' ? 'moving at constant velocity' : 'accelerating ' + dir}`,
  `<rect x="45" y="22" width="90" height="140" fill="#f4f6f9" stroke="${NAVY}" stroke-width="2.5"/><line x1="90" y1="4" x2="90" y2="22" stroke="${GREY}" stroke-width="3"/>
   <circle cx="90" cy="70" r="9" fill="#e8eef6" stroke="${NAVY}" stroke-width="2"/><line x1="90" y1="79" x2="90" y2="120" stroke="${NAVY}" stroke-width="3"/>
   <line x1="90" y1="90" x2="76" y2="108" stroke="${NAVY}" stroke-width="3"/><line x1="90" y1="90" x2="104" y2="108" stroke="${NAVY}" stroke-width="3"/>
   <line x1="90" y1="120" x2="80" y2="160" stroke="${NAVY}" stroke-width="3"/><line x1="90" y1="120" x2="100" y2="160" stroke="${NAVY}" stroke-width="3"/>
   ${dir === 'const' ? vArrow(165, 130, 165, 62, 180, 100) :
     `<line x1="165" y1="${dir === 'up' ? 130 : 62}" x2="165" y2="${dir === 'up' ? 62 : 130}" stroke="${TEAL}" stroke-width="3" marker-end="url(#aht)"/>${txt(182, 100, 15, 'a', `font-style="italic" font-weight="700" fill="${TEAL}" font-family="Georgia,serif"`)}`}`);
const scenePull = () => sv(230, 130, 'A box pulled along a rough floor by a rope at 30 degrees above the horizontal',
  `<line x1="8" y1="110" x2="222" y2="110" stroke="${GREY}" stroke-width="3"/>
   <rect x="40" y="70" width="60" height="40" rx="3" fill="#e8eef6" stroke="${NAVY}" stroke-width="2"/>${txt(70, 95, 13, 'box')}
   <line x1="100" y1="80" x2="177" y2="36" stroke="${NAVY}" stroke-width="2"/><circle cx="182" cy="33" r="6" fill="#e8eef6" stroke="${NAVY}" stroke-width="2"/>
   <path d="M 135 80 A 35 35 0 0 0 130.5 62.5" fill="none" stroke="${GREY}" stroke-width="1.5"/><line x1="100" y1="80" x2="150" y2="80" stroke="${GREY}" stroke-width="1.5" stroke-dasharray="4 3"/>
   ${txt(150, 72, 13, '30°', `fill="${MUTE}"`)}${vArrow(40, 50, 90, 50, 102, 55)}`);
const sceneThrow = () => sv(200, 170, 'A ball moving upwards just after it has left the hand',
  `<line x1="10" y1="160" x2="190" y2="160" stroke="${GREY}" stroke-width="3"/><line x1="90" y1="150" x2="90" y2="72" stroke="#b6bec8" stroke-width="2" stroke-dasharray="2 5"/>
   <circle cx="90" cy="56" r="13" fill="#e8eef6" stroke="${NAVY}" stroke-width="2"/>${vArrow(130, 80, 130, 26, 146, 40)}${txt(148, 154, 12, 'hand let go here', `fill="${MUTE}"`)}`);
function sceneSlope(label, theta, note) {
  const t = rad(theta), ux = Math.cos(t), uy = Math.sin(t), A = [20, 22], B = [20 + 200 * ux, 22 + 200 * uy];
  const mid = [A[0] + 90 * ux, A[1] + 90 * uy], n = [Math.sin(t), -Math.cos(t)], c = [mid[0] + 16 * n[0], mid[1] + 16 * n[1]];
  const H = Math.round(B[1] + (note ? 30 : 10));
  return sv(Math.round(B[0] + 10), H, `A ${label} on a slope of ${theta} degrees`,
    `<polygon points="${A[0]},${A[1]} ${B[0].toFixed(1)},${B[1].toFixed(1)} ${A[0]},${B[1].toFixed(1)}" fill="#f0f3f7" stroke="${GREY}" stroke-width="2"/>
     <rect x="${(c[0] - 26).toFixed(1)}" y="${(c[1] - 14).toFixed(1)}" width="52" height="28" rx="4" fill="#e8eef6" stroke="${NAVY}" stroke-width="2" transform="rotate(${theta} ${c[0].toFixed(1)} ${c[1].toFixed(1)})"/>
     ${txt(c[0].toFixed(1), (c[1] + 4).toFixed(1), 11, label, `transform="rotate(${theta} ${c[0].toFixed(1)} ${c[1].toFixed(1)})"`)}
     ${txt((B[0] - 52).toFixed(1), (B[1] - 6).toFixed(1), 14, theta + '°', `fill="${MUTE}"`)}
     ${note ? `<text x="${(B[0]).toFixed(1)}" y="${(B[1] + 22).toFixed(1)}" text-anchor="end" font-size="12" fill="${MUTE}">${note}</text>` : ''}`);
}
/* Connected bodies: dots joined by a rope, each with its external forces (P17). */
function chain(bodies, o) {
  o = o || {}; const C = canvas(), gap = o.gap || 150;
  bodies.forEach((b, i) => { const x = i * gap;
    if (i > 0) C.line(x - gap + 10, 0, x - 10, 0, `stroke="${GREY}" stroke-width="2"`);
    (b.f || []).forEach(fc => C.arrow(x, 0, fc.a, fc.len || ARROW(fc.n), {l: fc.l, c: fc.c, side: fc.side, dx: fc.dx, dy: fc.dy, start: fc.start, size: fc.size || o.size}));
    C.dot(x, 0); C.text(x, 30, b.name, {size: 13, fill: NAVY});
  });
  if (o.system) { const [i0, i1] = o.system, b = C.bbox(), all = i0 === 0 && i1 === bodies.length - 1;
    const x0 = all ? b[0] - 8 : i0 * gap - 36, x1 = all ? b[2] + 8 : i1 * gap + 36, y0 = b[1] - 8, y1 = 40;
    C.raw(`<rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${(x1 - x0).toFixed(1)}" height="${(y1 - y0).toFixed(1)}" rx="12" fill="none" stroke="${TEAL}" stroke-width="2" stroke-dasharray="7 5"/>`, [x0 - 2, y0 - 2, x1 + 2, y1 + 2]);
    C.text((x0 + x1) / 2, 58, o.sysLabel || 'system', {size: 12, fill: TEAL, extra: 'font-weight="700"'}); }
  return C.svg(o.alt || 'Connected bodies drawn as dots joined by a rope', o.scale);
}
/* Two objects pushing on each other: a Newton's third-law pair. */
function thirdLaw(o) {
  o = o || {}; const A = o.a || 'A', B = o.b || 'B', C = canvas();
  C.raw(`<rect x="-110" y="-26" width="100" height="52" rx="5" fill="#e8eef6" stroke="${NAVY}" stroke-width="2"/>`, [-112, -28, -8, 28]);
  C.raw(`<rect x="10" y="-26" width="100" height="52" rx="5" fill="#e8eef6" stroke="${NAVY}" stroke-width="2"/>`, [8, -28, 112, 28]);
  C.text(-60, 5, A, {size: 15, fill: NAVY, extra: 'font-weight="700"'}); C.text(60, 5, B, {size: 15, fill: NAVY, extra: 'font-weight="700"'});
  C.line(-20, 46, -96, 46, `stroke="${NAVY}" stroke-width="3.5" marker-end="url(#ah)"`);
  C.line(20, 46, 96, 46, `stroke="${NAVY}" stroke-width="3.5" marker-end="url(#ah)"`);
  const lab = (x, a, b) => `<text x="${x}" y="74" text-anchor="middle" font-size="17" font-style="italic" font-weight="700" fill="${NAVY}" font-family="Georgia,'Times New Roman',serif">F<tspan dy="5" font-size="12">on ${a} by ${b}</tspan></text>`;
  C.raw(lab(-58, A, B), [-100, 58, -16, 82]); C.raw(lab(58, B, A), [16, 58, 100, 82]);
  C.text(0, 104, 'equal size · opposite directions · different objects', {size: 12});
  return C.svg(`Two blocks ${A} and ${B} pushing on each other: the force on ${A} by ${B} points left, under ${A}; the force on ${B} by ${A} points right, under ${B}; equal in size`);
}
/* Slope with the components of Fg shown as teal dashed arrows (θ = slope angle). */
function slopeComponents(theta) {
  return fbd([{l: 'F_g', a: 270, n: 1.2}, {l: 'mg sin θ', a: -theta, n: 0.55, c: 'teal', dash: true, side: false}, {l: 'mg cos θ', a: 270 - theta, n: 0.95, c: 'teal', dash: true, dx: -10}],
    {slope: theta, alt: 'Force due to gravity resolved into mg sin theta down the slope and mg cos theta into the slope, shown as dashed teal components'});
}
/* Top view of an object moving in a horizontal circle. */
function topView(label, o) {
  o = o || {}; const C = canvas(), R = 90;
  C.raw(`<circle cx="0" cy="0" r="${R}" fill="none" stroke="#b6bec8" stroke-width="2" stroke-dasharray="5 5"/>`, [-R - 2, -R - 2, R + 2, R + 2]);
  C.raw(`<circle cx="0" cy="0" r="4" fill="${MUTE}"/>`); C.text(0, 20, 'centre', {size: 12});
  const ps = `stroke="${TEAL}" stroke-width="2.5" stroke-dasharray="7 5"`;
  if (o.snap) { const d = o.snap === true ? 'tangent' : o.snap;
    if (d === 'tangent') C.line(R, -10, R, -R - 30, ps);
    if (d === 'out') C.line(R + 10, 0, R + 100, 0, ps);
    if (d === 'in') C.line(R - 10, 0, 12, 0, ps);
    if (d === 'curve') C.raw(`<path d="M ${R} -10 Q ${R + 10} ${-R} ${R + 80} ${-R - 30}" fill="none" ${ps}/>`, [R - 2, -R - 32, R + 82, 0]);
    if (o.snapText) C.text(R + 4, -R - 40, 'path after the string breaks', {size: 12, fill: TEAL, anchor: 'end'}); }
  else { C.arrow(R, 0, 90, 46, {l: 'v', c: 'grey', start: 12});
    const fd = o.fdir == null ? 180 : o.fdir;
    if (!o.noForce) C.arrow(R, 0, fd, 44, {l: o.force || 'F_net', c: 'teal', side: false, dy: fd === 180 ? -22 : 0, dx: fd === 180 ? 6 : 0, start: 11}); }
  if (o.stringLine) C.line(4, 0, R - 9, 0, `stroke="${NAVY}" stroke-width="1.5"`);
  if (o.fixed) C.raw('', [-R - 6, -R - 36, R + 104, R + 30]);
  C.dot(R, 0); C.text(0, R + 26, label + ' (top view)', {size: 13});
  return C.svg(o.alt || `Top view of ${label} moving in a horizontal circle`);
}
/* Conical pendulum seen from the side. */
const sceneConical = () => sv(240, 190, 'A ball on a string moving in a horizontal circle below the point where the string is tied',
  `<line x1="70" y1="12" x2="170" y2="12" stroke="${GREY}" stroke-width="5"/><line x1="120" y1="12" x2="186" y2="130" stroke="${NAVY}" stroke-width="2"/>
   <ellipse cx="120" cy="130" rx="66" ry="18" fill="none" stroke="#b6bec8" stroke-width="2" stroke-dasharray="5 5"/><line x1="120" y1="12" x2="120" y2="130" stroke="#b6bec8" stroke-width="1.5" stroke-dasharray="2 4"/>
   <circle cx="120" cy="130" r="3" fill="${MUTE}"/><circle cx="186" cy="130" r="11" fill="#e8eef6" stroke="${NAVY}" stroke-width="2"/>${txt(120, 176, 13, 'ball moves in a horizontal circle', `fill="${MUTE}"`)}`);
/* Vertical circle: top and bottom positions. */
function vertCircle() {
  const C = canvas(), R = 95;
  C.raw(`<circle cx="0" cy="0" r="${R}" fill="none" stroke="#b6bec8" stroke-width="2" stroke-dasharray="5 5"/>`, [-R - 2, -R - 2, R + 2, R + 2]);
  C.raw(`<circle cx="0" cy="0" r="5" fill="#fff" stroke="${MUTE}" stroke-width="2"/>`); C.text(12, 5, 'centre', {size: 12, anchor: 'start'});
  C.arrow(-5, -R, 270, 34, {l: 'T', start: 6, dx: -10}); C.arrow(5, -R, 270, 26, {l: 'F_g', start: 6, dx: 12});
  C.dot(0, -R); C.text(0, -R - 18, 'TOP: centre below', {size: 13, fill: NAVY, extra: 'font-weight="700"'});
  C.arrow(0, R, 90, 44, {l: 'T', start: 10}); C.arrow(0, R, 270, 26, {l: 'F_g', start: 10});
  C.dot(0, R); C.text(-30, R + 6, 'BOTTOM:', {size: 13, fill: NAVY, anchor: 'end', extra: 'font-weight="700"'}); C.text(-30, R + 22, 'centre above', {size: 13, fill: NAVY, anchor: 'end', extra: 'font-weight="700"'});
  return C.svg('Ball on a string in a vertical circle. At the top, tension and the force due to gravity both point down, towards the centre. At the bottom, tension points up towards the centre and the force due to gravity points down.');
}
const sceneHump = () => sv(240, 120, 'A car going over the top of a hump in the road',
  `<path d="M 10 105 Q 120 15 230 105" fill="#f0f3f7" stroke="${GREY}" stroke-width="3"/>
   <path d="M95 58 L95 44 L110 44 L118 34 L140 34 L148 44 L156 44 L156 58 Z" fill="#e8eef6" stroke="${NAVY}" stroke-width="2"/>
   <circle cx="108" cy="60" r="6" fill="#fff" stroke="${NAVY}" stroke-width="2"/><circle cx="144" cy="60" r="6" fill="#fff" stroke="${NAVY}" stroke-width="2"/>
   ${vArrow(102, 18, 150, 18, 160, 23)}`);
/* fixed drawing boxes so every option in a set is drawn at the same scale */
const BX1 = [-150, -120, 90, 130], BX2 = [-130, -130, 175, 120], BX3 = [-60, -110, 60, 175];
/* ---------- free-body diagrams used across lessons ---------- */
const FB = {
  book:      () => fbd([{l:'F_N',a:90},{l:'F_g',a:270}], {alt:'Book at rest: normal force up and force due to gravity down, equal length'}),
  ball:      () => fbd([{l:'T',a:90},{l:'F_g',a:270}], {alt:'Hanging ball: tension up and force due to gravity down, equal length'}),
  carConst:  () => fbd([{l:'F_N',a:90,n:0.85},{l:'F_g',a:270,n:0.85},{l:'F_drive',a:0,n:0.7},{l:'F_resist',a:180,n:0.7}], {alt:'Car at constant velocity: normal force equals gravity, driving force equals resistance'}),
  carAcc:    () => fbd([{l:'F_N',a:90,n:0.85},{l:'F_g',a:270,n:0.85},{l:'F_drive',a:0,n:0.95},{l:'F_resist',a:180,n:0.45}], {alt:'Car speeding up: driving force longer than resistance'}),
  carSlow:   () => fbd([{l:'F_N',a:90,n:0.85},{l:'F_g',a:270,n:0.85},{l:'F_drive',a:0,n:0.45},{l:'F_resist',a:180,n:0.95}], {alt:'Car slowing down: resistance longer than driving force'}),
  coast:     () => fbd([{l:'F_N',a:90,n:0.85},{l:'F_g',a:270,n:0.85},{l:'F_resist',a:180,n:0.6}], {alt:'Car coasting with the engine off: only resistance acts horizontally, backwards'}),
  push:      () => fbd([{l:'F_N',a:90,n:0.85},{l:'F_g',a:270,n:0.85},{l:'F_push',a:0,n:0.7},{l:'F_f',a:180,n:0.7}], {alt:'Box pushed at constant speed: push equals friction'}),
  pull:      () => fbd([{l:'T',a:30,n:1.0},{l:'F_N',a:90,n:0.55},{l:'F_g',a:270,n:1},{l:'F_f',a:180,n:0.85}], {alt:'Box pulled by a rope at 30 degrees: tension along the rope, normal force smaller than gravity, friction backwards'}),
  skyEarly:  () => fbd([{l:'F_air',a:90,n:0.35},{l:'F_g',a:270,n:1}], {alt:'Skydiver just after jumping: small air resistance up, larger gravity down'}),
  skyTerm:   () => fbd([{l:'F_air',a:90,n:1},{l:'F_g',a:270,n:1}], {alt:'Skydiver at terminal velocity: air resistance equals gravity'}),
  skyChute:  () => fbd([{l:'F_air',a:90,n:1.5},{l:'F_g',a:270,n:1}], {alt:'Skydiver just after the parachute opens: air resistance larger than gravity'}),
  liftUp:    () => fbd([{l:'F_N',a:90,n:1.3},{l:'F_g',a:270,n:1}], {alt:'Person in a lift accelerating up: normal force longer than gravity'}),
  liftDown:  () => fbd([{l:'F_N',a:90,n:0.7},{l:'F_g',a:270,n:1}], {alt:'Person in a lift accelerating down: normal force shorter than gravity'}),
  thrown:    () => fbd([{l:'F_g',a:270,n:1}], {v:{a:90, at:[50, -40]}, alt:'Ball after release: only gravity, down; velocity shown separately as a dashed grey arrow, up'}),
  slopeRest: () => fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:65,n:0.9},{l:'F_f',a:155,n:0.45}], {slope:25, alt:'Box on a slope: gravity straight down, normal force perpendicular to the slope, friction up the slope'}),
  slopeSmooth:()=> fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:65,n:0.9}], {slope:25, alt:'Trolley on a frictionless slope: gravity straight down and normal force perpendicular to the slope only'}),
  skier:     () => fbd([{l:'T',a:0,n:1.0},{l:'F_resist',a:180,n:0.6}], {alt:'Water skier, horizontal forces only: tension forwards longer than resistance backwards'})
};
const WR = {
  extraNet:  () => fbd([{l:'F_N',a:90,n:0.85},{l:'F_g',a:270,n:0.85},{l:'F_drive',a:0,n:0.95},{l:'F_resist',a:180,n:0.45},{l:'F_net',a:0,n:0.6,oy:52,side:true}], {alt:'Error: an extra net force arrow added'}),
  inward:    () => fbd([{l:'F_N',a:90,in:true},{l:'F_g',a:270,in:true}], {alt:'Error: arrows point into the dot'}),
  motion:    () => fbd([{l:'F_N',a:90,n:0.85},{l:'F_g',a:270,n:0.85},{l:'F_motion',a:0,n:0.9}], {alt:'Error: a force of motion drawn in the direction of travel'}),
  vForce:    () => fbd([{l:'F_g',a:270,n:1},{l:'v',a:90,n:0.8}], {alt:'Error: velocity drawn as a force'}),
  twoHead:   () => fbd([{l:'F_N',a:90,both:true},{l:'F_g',a:270}], {alt:'Error: an arrow with heads at both ends'}),
  bookShort: () => fbd([{l:'F_N',a:90,n:0.5},{l:'F_g',a:270,n:1}], {alt:'Error: unequal arrows for an object at rest'}),
  gOnly:     (n) => fbd([{l:'F_g',a:270,n:n||1}], {alt:'Only the force due to gravity, down'}),
  throwUp:   () => fbd([{l:'F_throw',a:90,n:0.8},{l:'F_g',a:270,n:1}], {alt:'Error: an upward force of the throw after the ball has left the hand'}),
  slopeGperp:() => fbd([{l:'F_g',a:245,n:1},{l:'F_N',a:65,n:0.9},{l:'F_f',a:155,n:0.45}], {slope:25, alt:'Error: gravity drawn perpendicular into the slope'}),
  slopeNup:  () => fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:90,n:0.9},{l:'F_f',a:155,n:0.45}], {slope:25, alt:'Error: normal force drawn straight up on a slope'}),
  slopeExtra:() => fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:65,n:0.9},{l:'F_f',a:155,n:0.45},{l:'F_down',a:-25,n:0.5}], {slope:25, alt:'Error: an extra down-slope force'}),
  slopeFdown:() => fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:65,n:0.9},{l:'F_f',a:-25,n:0.45}], {slope:25, alt:'Error: friction drawn down the slope'}),
  pullTflat: () => fbd([{l:'T',a:0,n:1.0},{l:'F_N',a:90,n:1},{l:'F_g',a:270,n:1},{l:'F_f',a:180,n:0.85}], {alt:'Error: tension drawn horizontal when the rope is at 30 degrees'}),
  pullNoF:   () => fbd([{l:'T',a:30,n:1.0},{l:'F_N',a:90,n:0.55},{l:'F_g',a:270,n:1}], {alt:'Error: friction missing'}),
  pullFfwd:  () => fbd([{l:'T',a:30,n:1.0},{l:'F_N',a:90,n:0.55},{l:'F_g',a:270,n:1},{l:'F_f',a:0,n:0.85,dy:20}], {alt:'Error: friction drawn forwards'})
};
window.LESSONS = [
/* ============================================================ 1 TOOLKIT */
{ id:'U3A1-01', area:'Unit 3 AOS 1 · Toolkit', title:'Units, powers of ten and your calculator',
  kk:'Key science skills: units, significant figures and calculator use (needed for every calculation in this area of study)',
  pretrain:[
    {term:'SI unit', def:'The standard unit used in physics formulas: <span class="key">kg</span> for mass, <span class="key">m</span> for distance, <span class="key">s</span> for time, <span class="key">N</span> for force. Convert to SI <span class="key">before</span> you substitute.'},
    {term:'Scientific notation', def:'Writing a number as <span class="key">a × 10ⁿ</span>, where a is between 1 and 10. For example, 0.0039 = 3.9 × 10⁻³.'},
    {term:'Significant figures', def:'The digits in a number that carry meaning. Answers in VCE Physics usually have <span class="key">2 or 3</span> significant figures.'},
    {term:'Degree mode', def:'The calculator setting for angles measured in degrees. Shown as <span class="key">D</span> on the screen. Physics questions use degrees.'}
  ],
  teach:[
    {type:'rule', title:'Convert to SI units first', html:`
      <table class="mini"><tr><th>Given in…</th><th>Multiply by…</th><th>Example</th></tr>
      <tr><td>grams (g)</td><td>10⁻³ → kg</td><td>4.0 g = 4.0 × 10⁻³ kg</td></tr>
      <tr><td>kilometres (km)</td><td>10³ → m</td><td>1.2 km = 1.2 × 10³ m</td></tr>
      <tr><td>centimetres (cm)</td><td>10⁻² → m</td><td>5.0 cm = 5.0 × 10⁻² m</td></tr>
      <tr><td>milliseconds (ms)</td><td>10⁻³ → s</td><td>240 ms = 0.240 s</td></tr>
      <tr><td>kilonewtons (kN)</td><td>10³ → N</td><td>40 kN = 4.0 × 10⁴ N</td></tr></table>
      <p><b>Prefixes</b> (on your formula sheet): μ micro = 10⁻⁶ · m milli = 10⁻³ · k kilo = 10³ · M mega = 10⁶ · G giga = 10⁹. They work the same on any unit: kA, μs, GV.</p>
      <p>The 2023, 2024 and 2025 exam reports all name unit conversion as a common error — especially <b>g → kg</b> and <b>km → m</b>.</p>`,
      qc:[{id:'U3A1-01-q1', type:'num', q:'A ball has a mass of 4.0 g. What is its mass in kilograms?', answer:4.0e-3, unit:'kg',
           diag:[{v:4000, m:'You multiplied by 1000. Grams to kilograms means dividing by 1000 (× 10⁻³).'},{v:0.04, m:'One power of ten out: 4.0 g = 0.0040 kg.'},{v:0.4, m:'Two powers of ten out: 4.0 g = 0.0040 kg.'}],
           explain:'4.0 g × 10⁻³ = 4.0 × 10⁻³ kg (0.0040 kg).'}]},
    {type:'rule', title:'Entering powers of ten', html:`
      <p>Use the <kbd>×10ˣ</kbd> key. It already means "× 10 to the power of", so don't type "× 10" as well.</p>
      <p>To enter <b>6.67 × 10⁻¹¹</b>: ${K('6 . 6 7 ×10ˣ (−) 1 1')}</p>
      <p>Use <kbd>(−)</kbd> for a negative number or exponent, not the subtraction key <kbd>−</kbd>.</p>`,
      qc:[{id:'U3A1-01-q2', type:'mc', q:'Which key sequence enters 3.0 × 10⁸?', options:[K('3 . 0 ×10ˣ 8'), K('3 . 0 × 1 0 ×10ˣ 8'), K('3 . 0 × 1 0 8'), K('3 . 0 ×10ˣ − 8')], answer:0,
           explain:'The ×10ˣ key already supplies the "× 10".', fb:{1:'This gives 3.0 × 10⁹ — ten times too big, because "× 10" is entered twice.',2:'This calculates 3.0 × 108.',3:'The − key is subtraction. A negative exponent needs (−), and this exponent is positive anyway.'}}]},
    {type:'watch', title:'Check degree mode before any trig', html:`
      <p>Look for <b>D</b> on the screen. Test it: ${K('sin 3 0 ) =')} should give <b>0.5</b>.</p>
      <p>If you get <b>−0.988</b>, your calculator is in <b>radians</b>. Fix it with ${K('2nd MODE')} (SET UP) then <kbd class="n">1</kbd> for degrees.</p>`,
      qc:[{id:'U3A1-01-q3', type:'num', trig:true, q:'Use the calculator (🧮) to find sin 30°.', answer:0.5, unit:'',
           diag:[{v:-0.988, m:'That is sin 30 in radians. Switch to degree mode: 2nd MODE (SET UP), then 1.'},{v:0.866, m:'That is cos 30°. Check you pressed sin.'}],
           explain:'sin 30° = 0.5. If this didn\'t come up, check for the D indicator.'}]},
    {type:'rule', title:'Significant figures — the VCAA rules', html:`
      <table class="mini"><tr><th>Number</th><th>Sig. figs</th><th>Rule</th></tr>
      <tr><td>42.3</td><td>3</td><td>Non-zero digits count.</td></tr>
      <tr><td>4.302</td><td>4</td><td>Zeros between non-zero digits count.</td></tr>
      <tr><td>0.0043</td><td>2</td><td>Leading zeros don't count.</td></tr>
      <tr><td>42.00</td><td>4</td><td>Trailing zeros after a decimal point count.</td></tr>
      <tr><td>4.320 × 10⁻⁶</td><td>4</td><td>Every digit in scientific notation counts.</td></tr>
      <tr><td>400</td><td>3</td><td>VCE rule: a whole number has as many sig. figs as digits.</td></tr></table>`,
      qc:[{id:'U3A1-01-q4', type:'text', q:'How many significant figures does 0.0043 have?', accept:['2','two'], mc:['4','5','3'], explain:'Leading zeros don\'t count: 4 and 3 → 2.'}]}
  ],
  worked:[
    {title:'Convert, then calculate', prompt:'A force of 2.4 kN acts for 240 ms. Calculate force × time in N s.',
     steps:['Convert both to SI: 2.4 kN = 2.4 × 10³ N; 240 ms = 0.240 s.','Key sequence: '+K('2 . 4 ×10ˣ 3 × 0 . 2 4 =')+'.','Calculator shows 576. Round to 2 significant figures to match the data: 5.8 × 10² N s.'],
     answer:'<b>5.8 × 10² N s</b> (576 N s).'}
  ],
  faded:[
    {title:'Your turn', prompt:'A track has a radius of 1.2 km. You need the radius in metres for a calculation.',
     given:['km → m: multiply by 10³.'],
     item:{id:'U3A1-01-f1', type:'num', q:'So what is 1.2 km in metres?', answer:1200, unit:'m', diag:[{v:1.2e-3, m:'You divided. Kilometres to metres means multiplying by 1000.'},{v:120, m:'One power of ten out. 1 km = 1000 m.'}],
       explain:'1.2 × 10³ m = 1200 m. In 2024, many students lost marks for not converting this radius.', hint:'1 km = 1000 m.'}}
  ],
  practice:[
    {id:'U3A1-01-p1', type:'num', q:'Convert 5.0 cm to metres.', answer:0.05, unit:'m', diag:[{v:500, m:'You multiplied. cm → m means × 10⁻².'},{v:0.5, m:'One power of ten out: 5.0 cm = 0.050 m.'}], explain:'5.0 × 10⁻² m.',
     gen:()=>{const c=rnd(2,90,0);return {q:`Convert ${c} cm to metres.`, answer:c/100, diag:[{v:c*100,m:'cm → m means × 10⁻².'},{v:c/10,m:'One power of ten out.'}]};}},
    {id:'U3A1-01-p2', type:'num', q:'Convert 30.0 kA to amperes.', answer:3.0e4, unit:'A', diag:[{v:0.03, m:'k means × 10³, so multiply.'},{v:3000, m:'One power of ten out: 30.0 × 10³ = 3.00 × 10⁴.'}], explain:'30.0 × 10³ A = 3.00 × 10⁴ A.'},
    {id:'U3A1-01-p3', type:'num', q:'Convert 60.0 μs to seconds.', answer:6.0e-5, unit:'s', diag:[{v:6.0e-2, m:'μ (micro) is 10⁻⁶, not 10⁻³.'},{v:6.0e7, m:'You multiplied by 10⁶. Micro means × 10⁻⁶.'}], explain:'60.0 × 10⁻⁶ s = 6.00 × 10⁻⁵ s.'},
    {id:'U3A1-01-p4', type:'mc', q:'Which key sequence enters 1.6 × 10⁻¹⁹?', options:[K('1 . 6 ×10ˣ (−) 1 9'), K('1 . 6 ×10ˣ − 1 9'), K('1 . 6 × 1 0 ×10ˣ (−) 1 9'), K('(−) 1 . 6 ×10ˣ 1 9')], answer:0, explain:'Use ×10ˣ, then (−) for the negative exponent.', fb:{1:'− is subtraction, so the calculator can\'t read this as an exponent.',2:'"× 10" entered twice makes it ten times too big.',3:'This makes the whole number negative, not the exponent.'}},
    {id:'U3A1-01-p5', type:'text', q:'Under the VCE rules, how many significant figures does 400 have?', accept:['3','three'], mc:['1','2','4'], explain:'Whole numbers: as many sig. figs as digits → 3.'},
    {id:'U3A1-01-p6', type:'tf', q:'If sin 30 gives −0.988, the calculator is in radian mode.', answer:true, explain:'True. In degree mode sin 30° = 0.5.'},
    {id:'U3A1-01-p7', type:'text', q:'How many significant figures does 4.320 × 10⁻⁶ have?', accept:['4','four'], mc:['3','6','2'], explain:'All digits in scientific notation count → 4.'}
  ],
  check:[
    {id:'U3A1-01-c1', type:'num', q:'Convert 850 g to kilograms.', answer:0.85, unit:'kg', diag:[{v:850000, m:'g → kg means × 10⁻³.'},{v:8.5, m:'Two powers of ten out.'}], explain:'0.850 kg.',
     gen:()=>{const g=rnd(120,950,0);return {q:`Convert ${g} g to kilograms.`, answer:g/1000, diag:[{v:g*1000,m:'g → kg means × 10⁻³.'},{v:g/100,m:'One power of ten out.'}]};}},
    {id:'U3A1-01-c2', type:'num', q:'Convert 1.20 GV to volts.', answer:1.2e9, unit:'V', diag:[{v:1.2e6, m:'G (giga) is 10⁹; M (mega) is 10⁶.'},{v:1.2e-9, m:'Giga means multiply by 10⁹.'}], explain:'1.20 × 10⁹ V.'},
    {id:'U3A1-01-c3', type:'mc', q:'You press sin 30 and get −0.988. What should you do?', options:['Switch to degree mode','Switch to radian mode','Press AC and try again','Put (−) before the 30'], answer:0, explain:'−0.988 is sin of 30 radians.'},
    {id:'U3A1-01-c4', type:'text', q:'How many significant figures does 0.40 have?', accept:['2','two'], mc:['1','3','4'], explain:'The leading zero doesn\'t count; the trailing zero after the decimal point does → 2.'},
    {id:'U3A1-01-c5', type:'num', q:'Calculate 2.4 kN × 0.50 s, in N s.', answer:1200, unit:'N s', diag:[{v:1.2, m:'Convert kN to N first: 2.4 kN = 2400 N.'},{v:12000, m:'One power of ten out.'}], explain:'2400 × 0.50 = 1.2 × 10³ N s.'}
  ]
},
/* ============================================================ 2 FBD RULES */
{ id:'U3A1-02', area:'Unit 3 AOS 1 · Newton’s laws', title:'Free-body diagrams: the rules',
  kk:'Newton’s laws: representing the forces acting on a body (study design terminology: Fg, FN, F on A by B)',
  pretrain:[
    {term:'Force', def:'A push or pull <span class="key">on</span> an object <span class="key">by</span> another object. A vector: it has size and direction. Unit: newton (N).'},
    {term:'Free-body diagram', def:'A diagram showing the object as a <span class="key">dot</span>, with every force acting <span class="key">on</span> it drawn as an arrow <span class="key">from</span> the dot.'},
    {term:'Force due to gravity (Fg)', def:'The force on an object by Earth: <span class="key">Fg = mg</span>, always <span class="key">straight down</span>. g = 9.8 N kg⁻¹.'},
    {term:'Normal force (FN)', def:'The push from a surface, <span class="key">perpendicular</span> (at 90°) to the surface, away from it.'},
    {term:'Tension (T)', def:'The pull of a string or rope, <span class="key">along</span> the string, away from the object.'},
    {term:'Net force (Fnet)', def:'The <span class="key">sum</span> of all the forces on an object. It is a result, not an extra force.'}
  ],
  teach:[
    {type:'rule', title:'Forces act ON an object, BY another object', html:`
      <p>VCE Physics writes a force as <b>F<sub>on A by B</sub></b>. The force due to gravity on a ball is F<sub>on ball by Earth</sub>.</p>
      <p>Use the study design's names: <b>force due to gravity, F<sub>g</sub></b> (not "weight") and <b>normal force, F<sub>N</sub></b> (not "reaction force").</p>`,
      qc:[{id:'U3A1-02-q1', type:'mc', q:'A ball rests on the ground. Which describes the normal force?', options:['F<sub>on ball by ground</sub>','F<sub>on ground by ball</sub>','F<sub>on ball by Earth</sub>','The ball’s reaction force'], answer:0,
        explain:'The ground pushes up on the ball: on the ball, by the ground.', fb:{2:'That is the force due to gravity.',3:'Use "normal force", not "reaction force".'}}]},
    {type:'diagram', title:'The rules for drawing', svg:FB.book(),
      caption:'Dot = the object. Each arrow starts at the dot, is labelled, and its length shows the size of the force.',
      html:`<table class="mini"><tr><th>Force</th><th>Direction</th></tr><tr><td>F<sub>g</sub></td><td>Straight down — always</td></tr><tr><td>F<sub>N</sub></td><td>Perpendicular to the surface</td></tr><tr><td>Friction, air resistance</td><td>Against the motion</td></tr><tr><td>T</td><td>Along the string, away from the object</td></tr></table>`,
      qc:[{id:'U3A1-02-q2', type:'mc', q:'Where does each force arrow on a free-body diagram start?', options:['At the dot','At its tip, pointing into the dot','Anywhere near the dot','Where the force comes from'], answer:0, explain:'Arrows start at the dot and point away from it.'}]},
    {type:'convert', title:'Picture → diagram: a book on a table', from:sceneTable(), fromCap:'The situation', to:FB.book(), toCap:'Free-body diagram',
      html:`<p>What pulls from a distance? Earth → F<sub>g</sub>. What touches the book? The table → F<sub>N</sub>. At rest, so the arrows are <b>equal</b>.</p>`,
      qc:[{id:'U3A1-02-q3', type:'mc', diagramOptions:true, q:'Which is the free-body diagram for the book?',
        options:[OPT(FB.book()), OPT(WR.gOnly()), OPT(WR.bookShort()), OPT(WR.inward())], answer:0,
        explain:'Two equal forces: F<sub>N</sub> up, F<sub>g</sub> down.', fb:{1:'The table also pushes up on the book.',2:'At rest, the forces balance, so the arrows must be equal.',3:'Arrows start at the dot and point away from it.'}}]},
    {type:'convert', title:'Picture → diagram: a hanging ball', from:sceneString(), fromCap:'The situation', to:FB.ball(), toCap:'Free-body diagram',
      html:`<p>Nothing pushes the ball from below, so there is <b>no normal force</b>. The string pulls up (T); Earth pulls down (F<sub>g</sub>).</p>`,
      qc:[{id:'U3A1-02-q4', type:'mc', q:'Which two forces act on the hanging ball?', options:['Tension and F<sub>g</sub>','Normal force and F<sub>g</sub>','Tension only','Tension and F<sub>N</sub>'], answer:0, explain:'Only the string and Earth act on it.'}]},
    {type:'contrast', grid:true, title:'Correct diagrams and common errors', exLabel:'Correct', nonLabel:'Error',
      rule:'Each arrow is one real force acting <b>on</b> the object, drawn <b>from</b> the dot.',
      examples:[
        {text:FB.carConst(), why:'Car at constant velocity: four forces, balanced.'},
        {text:FB.ball(), why:'Hanging ball: tension and F<sub>g</sub>, equal.'}],
      nonexamples:[
        {text:WR.extraNet(), why:'F<sub>net</sub> is the <i>sum</i> of the forces, not another force (the most common error in 2023 and 2025).'},
        {text:WR.inward(), why:'Arrows must start at the dot.'},
        {text:WR.motion(), why:'Motion needs no force. There is no "force of motion".'},
        {text:WR.twoHead(), why:'One head per arrow (noted in the 2023 report).'}],
      ask:'Correct, or an error?', askOptions:['✓ Correct','✗ Error']},
    {type:'convert', title:'Picture → diagram: a car at constant speed', from:sceneCar('constant velocity'), fromCap:'Constant velocity', to:FB.carConst(), toCap:'Balanced: equal pairs',
      html:`<p>Horizontally: driving force forwards, resistance backwards. Constant velocity → <b>equal</b>. The velocity (dashed grey in the picture) is not a force and does not go on the diagram.</p>`,
      qc:[{id:'U3A1-02-q5', type:'mc', diagramOptions:true, q:'A car travels at constant velocity. Which free-body diagram is correct?',
        options:[OPT(FB.carConst()), OPT(FB.carAcc()), OPT(WR.motion()), OPT(WR.extraNet())], answer:0,
        explain:'Constant velocity → balanced forces: F<sub>drive</sub> = F<sub>resist</sub>.', fb:{1:'Unequal horizontal forces would mean the car is speeding up.',2:'There is no "force of motion".',3:'Don\'t add F<sub>net</sub> — and at constant velocity it is zero.'}}]},
    {type:'rule', title:'Calculating the force due to gravity', html:`<p class="eqn">F<sub>g</sub> = mg, with g = 9.8 N kg⁻¹</p><p>Mass in <b>kg</b>. For 65 kg: ${K('6 5 × 9 . 8 =')} → 637 N.</p>`,
      qc:[{id:'U3A1-02-q6', type:'num', q:'Calculate F<sub>g</sub> on a 75 kg person.', answer:735, unit:'N', diag:[{v:75, m:'That is the mass. Multiply by g = 9.8.'},{v:7.653, m:'F<sub>g</sub> = mg, not m/g.'}], explain:'75 × 9.8 = 735 N.'}]}
  ],
  worked:[
    {title:'A box pushed across a rough floor', svg:FB.push(), prompt:'A box is pushed to the right across a rough floor at constant speed. Draw its free-body diagram.',
     steps:['Replace the box with a dot.','From a distance: Earth → F<sub>g</sub>, down.','Touching it: the floor (F<sub>N</sub> up, friction F<sub>f</sub> backwards) and the person (F<sub>push</sub> forwards).','Constant speed → balanced: F<sub>push</sub> = F<sub>f</sub> and F<sub>N</sub> = F<sub>g</sub>.'],
     answer:'The diagram above: <b>four forces in two equal pairs</b>.'}
  ],
  faded:[
    {title:'Your turn', prompt:'Calculate the force due to gravity on a 4.0 g ball.',
     given:['Convert: 4.0 g = 4.0 × 10⁻³ kg.','Use F<sub>g</sub> = mg.'],
     item:{id:'U3A1-02-f1', type:'num', q:'So F<sub>g</sub> = ?', answer:0.0392, unit:'N', diag:[{v:39.2, m:'You used 4.0 kg. Convert grams to kilograms first.'},{v:4.08e-4, m:'You divided by g. F<sub>g</sub> = mg.'}],
       explain:'4.0 × 10⁻³ × 9.8 = 3.9 × 10⁻² N. (2023 exam: many students converted 4 g incorrectly.)', hint:'4.0 × 10⁻³ × 9.8'}}
  ],
  practice:[
    {id:'U3A1-02-p1', type:'mc', diagramOptions:true, q:'A box is pushed along a rough floor at constant speed. Which diagram is correct?',
     options:[OPT(FB.push()), OPT(fbd([{l:'F_N',a:90,n:0.85},{l:'F_g',a:270,n:0.85},{l:'F_push',a:0,n:0.7}])), OPT(fbd([{l:'F_N',a:90,n:0.85},{l:'F_g',a:270,n:0.85},{l:'F_push',a:0,n:1.1},{l:'F_f',a:180,n:0.4}])), OPT(fbd([{l:'F_g',a:270,n:0.85},{l:'F_push',a:0,n:0.7},{l:'F_f',a:180,n:0.7}]))],
     answer:0, explain:'Four forces, balanced.', fb:{1:'A rough floor means friction.',2:'Constant speed: push and friction are equal.',3:'The floor pushes up too.'}},
    {id:'U3A1-02-p2', type:'mc', diagramOptions:true, q:'A ball hangs at rest from a string. Which diagram is correct?',
     options:[OPT(FB.ball()), OPT(fbd([{l:'T',a:90,n:1.4},{l:'F_g',a:270,n:0.6}])), OPT(WR.gOnly()), OPT(fbd([{l:'F_N',a:90},{l:'F_g',a:270}]))], answer:0, explain:'T up, F<sub>g</sub> down, equal.', fb:{1:'At rest: equal arrows.',2:'The string pulls up.',3:'No surface pushes on it: the upward force is tension.'}},
    {id:'U3A1-02-p3', type:'mc', stem:WR.extraNet(), q:'What is wrong with this diagram of a car that is speeding up?', options:['F<sub>net</sub> is drawn as an extra force','Friction is missing','The arrows point into the dot','F<sub>g</sub> should be longer'], answer:0, explain:'The net force is the sum, not another force.'},
    {id:'U3A1-02-p4', type:'num', q:'A 56 g ball is held still. Calculate F<sub>g</sub> on it.', answer:0.5488, unit:'N', diag:[{v:548.8, m:'Convert 56 g to 0.056 kg first.'},{v:0.005714, m:'F<sub>g</sub> = mg, not m/g.'}], explain:'0.056 × 9.8 = 0.55 N.'},
    {id:'U3A1-02-p5', type:'mc', q:'Which name does the VCE study design use for the force on an object by Earth?', options:['Force due to gravity, F<sub>g</sub>','Weight, W','Gravity force, F<sub>e</sub>','Reaction force, R'], answer:0, explain:'F<sub>g</sub>; the study design avoids "weight".'},
    {id:'U3A1-02-p6', type:'num', q:'Calculate F<sub>g</sub> on a 1200 kg car.', answer:11760, unit:'N', diag:[{v:122.4, m:'You divided by g. F<sub>g</sub> = mg.'},{v:1200, m:'That is the mass. Multiply by 9.8.'}], explain:'1200 × 9.8 = 1.18 × 10⁴ N.',
     gen:()=>{const m=rnd(800,2000,0);return {q:`Calculate F<sub>g</sub> on a ${m} kg car.`, answer:m*G, diag:[{v:m/G,m:'F<sub>g</sub> = mg, not m/g.'},{v:m,m:'Multiply the mass by 9.8.'}]};}},
    {id:'U3A1-02-p7', type:'tf', q:'Tension acts along the string, pulling the object towards the string.', answer:true, explain:'True: tension pulls along the string.'}
  ],
  check:[
    {id:'U3A1-02-c1', type:'mc', q:'Which is <b>not</b> a force that belongs on a free-body diagram?', options:['Net force','Normal force','Friction','Tension'], answer:0, explain:'Net force is the sum, not an extra force.'},
    {id:'U3A1-02-c2', type:'num', q:'Calculate F<sub>g</sub> on a 65 kg person.', answer:637, unit:'N', diag:[{v:6.633, m:'F<sub>g</sub> = mg, not m/g.'},{v:65, m:'Multiply the mass by 9.8.'}], explain:'65 × 9.8 = 637 N.',
     gen:()=>{const m=rnd(45,95,0);return {q:`Calculate F<sub>g</sub> on a ${m} kg person.`, answer:m*G, diag:[{v:m/G,m:'F<sub>g</sub> = mg.'},{v:m,m:'Multiply by 9.8.'}]};}},
    {id:'U3A1-02-c3', type:'mc', diagramOptions:true, q:'A cup sits still on a bench. Which free-body diagram is correct?',
     options:[OPT(FB.book()), OPT(WR.twoHead()), OPT(WR.inward()), OPT(WR.bookShort())], answer:0, explain:'Two equal forces drawn from the dot, one head each.'},
    {id:'U3A1-02-c4', type:'text', q:'What is the VCE name for the contact force that acts perpendicular to a surface? (two words)', accept:['normal force','normal'], mc:['Reaction force','Contact force','Support force'], explain:'Normal force, F<sub>N</sub>.'},
    {id:'U3A1-02-c5', type:'mc', stem:WR.motion(), q:'A student draws this for a car moving to the right at constant speed. What is wrong?', options:['There is no "force of motion"','F<sub>g</sub> is missing','The arrows should point into the dot','F<sub>N</sub> should be longer'], answer:0, explain:'Motion needs no force; the driving force and resistance are missing.'}
  ]
},
/* ============================================================ 3 FBD IN MOTION */
{ id:'U3A1-03', area:'Unit 3 AOS 1 · Newton’s laws', title:'Free-body diagrams in motion',
  kk:'Newton’s laws: representing forces on bodies that are speeding up, slowing down, falling or on a slope',
  pretrain:[
    {term:'Balanced forces', def:'Forces that add to <span class="key">zero</span>. Balanced arrows are drawn <span class="key">equal</span> in length.'},
    {term:'Unbalanced forces', def:'Forces that add to a non-zero <span class="key">net force</span>. The longer arrow shows the direction of the net force.'},
    {term:'Air resistance (Fair)', def:'The push of the air on a moving object, <span class="key">against</span> its motion. It grows as the object goes faster.'}
  ],
  teach:[
    {type:'diagram', title:'Speeding up: unequal arrows', svg:pair2(FB.carAcc(), 'Free-body diagram', netOnly(0, 0.5), 'Net force — a result, drawn apart'),
      caption:'When the car speeds up, F<sub>drive</sub> is longer than F<sub>resist</sub>. Their sum, F<sub>net</sub>, points forwards. If you show F<sub>net</sub>, draw it apart from the diagram (teal here), never as an extra force on it.',
      qc:[{id:'U3A1-03-q1', type:'mc', diagramOptions:true, q:'Which diagram shows a car that is speeding up?',
        options:[OPT(FB.carAcc()), OPT(FB.carConst()), OPT(FB.carSlow()), OPT(WR.motion())], answer:0,
        explain:'Driving force bigger than resistance → net force forwards.', fb:{1:'Equal arrows mean constant velocity.',2:'Resistance bigger than driving force means it is slowing down.',3:'There is no "force of motion".'}}]},
    {type:'convert', title:'Picture → diagram: a box pulled by a rope at an angle', from:scenePull(), fromCap:'Rope at 30°, constant speed', to:FB.pull(), toCap:'Free-body diagram',
      html:`<p>T points <b>along the rope</b>, at 30°. Friction acts backwards. The rope lifts a little, so F<sub>N</sub> is <b>smaller</b> than F<sub>g</sub>.</p>`,
      qc:[{id:'U3A1-03-q2', type:'mc', diagramOptions:true, q:'Which diagram correctly shows the box pulled at 30°?',
        options:[OPT(FB.pull()), OPT(WR.pullTflat()), OPT(WR.pullNoF()), OPT(WR.pullFfwd())], answer:0,
        explain:'T along the rope, friction backwards, F<sub>N</sub> smaller than F<sub>g</sub>.', fb:{1:'Tension acts along the rope, which is at 30°.',2:'The floor is rough, so friction acts against the motion.',3:'Friction acts against the motion, not with it.'}}]},
    {type:'diagram', title:'The skydiver: two stages', svg:sceneSkydiver() + pair2(FB.skyEarly(), 'Just after jumping: speeding up', FB.skyTerm(), 'Terminal velocity: constant'),
      caption:'Air resistance grows as she speeds up, until it equals F<sub>g</sub>. F<sub>g</sub> stays the same throughout.',
      qc:[{id:'U3A1-03-q3', type:'mc', diagramOptions:true, q:'A skydiver has reached a constant (terminal) speed. Which diagram is correct?',
        options:[OPT(FB.skyTerm()), OPT(FB.skyEarly()), OPT(FB.skyChute()), OPT(WR.gOnly())], answer:0,
        explain:'Constant velocity → F<sub>air</sub> = F<sub>g</sub>.', fb:{1:'That is just after jumping, while she is still speeding up.',2:'That is just after the parachute opens: she slows down.',3:'Air resistance acts on her too.'}}]},
    {type:'convert', title:'Picture → diagram: a lift accelerating upwards', from:sceneLift('up'), fromCap:'Lift accelerating upwards', to:FB.liftUp(), toCap:'F<sub>N</sub> longer than F<sub>g</sub>',
      html:`<p>The floor must push <b>harder</b> than gravity pulls for the person to accelerate upwards. The acceleration arrow (teal) belongs to the picture, not the free-body diagram.</p>`,
      qc:[{id:'U3A1-03-q4', type:'mc', diagramOptions:true, q:'A lift is accelerating <b>downwards</b>. Which diagram shows the forces on the person inside?',
        options:[OPT(FB.liftDown()), OPT(FB.liftUp()), OPT(FB.book()), OPT(WR.gOnly())], answer:0,
        explain:'Accelerating down → net force down → F<sub>N</sub> smaller than F<sub>g</sub>.', fb:{1:'That is for accelerating upwards.',2:'Equal arrows mean constant velocity (or at rest).',3:'The floor still pushes up on the person.'}}]},
    {type:'convert', title:'Picture → diagram: a box on a slope', from:sceneSlope('box', 25), fromCap:'Box at rest on a 25° slope', to:FB.slopeRest(), toCap:'Free-body diagram',
      html:`<p>F<sub>g</sub> still points <b>straight down</b>. F<sub>N</sub> is perpendicular to the <b>slope</b>. Friction acts <b>up the slope</b>, stopping it sliding. The slope line shows the surface's direction.</p>`,
      qc:[{id:'U3A1-03-q5', type:'mc', diagramOptions:true, q:'Which diagram correctly shows the box at rest on the slope?',
        options:[OPT(FB.slopeRest()), OPT(WR.slopeGperp()), OPT(WR.slopeNup()), OPT(WR.slopeExtra())], answer:0,
        explain:'F<sub>g</sub> straight down, F<sub>N</sub> perpendicular to the slope, friction up the slope.', fb:{1:'F<sub>g</sub> always points straight down.',2:'F<sub>N</sub> is perpendicular to the surface, not straight up.',3:'There is no extra down-slope force — that pull is part of F<sub>g</sub>.'}}]},
    {type:'watch', title:'Velocity is not a force', html:`
      <p>A ball thrown upwards keeps moving up after it leaves the hand, but <b>nothing pushes it up</b>. Only F<sub>g</sub> acts (ignoring air resistance).</p>
      ${pair2(sceneThrow(), 'Moving up after release', FB.thrown(), 'Only F<sub>g</sub>; v is shown dashed, apart')}`,
      qc:[{id:'U3A1-03-q6', type:'mc', diagramOptions:true, q:'Which diagram shows the forces on the ball while it is still rising?',
        options:[OPT(WR.gOnly()), OPT(WR.throwUp()), OPT(WR.vForce()), OPT(fbd([{l:'F_throw',a:90,n:1}]))], answer:0,
        explain:'After release, only F<sub>g</sub> acts.', fb:{1:'The throw only acts while the ball is in the hand.',2:'Velocity is not a force.',3:'Gravity acts the whole time.'}}]}
  ],
  worked:[
    {title:'Skydiver just after the parachute opens', svg:FB.skyChute(), prompt:'A skydiver opens her parachute while falling fast. Draw her free-body diagram just after it opens.',
     steps:['Replace her with a dot.','Earth pulls down: F<sub>g</sub>, the same size as before.','Air pushes up: F<sub>air</sub>, now much bigger because of the parachute.','She is still moving down, but slowing → net force up → F<sub>air</sub> longer than F<sub>g</sub>.'],
     answer:'The diagram above: <b>F<sub>air</sub> up, longer than F<sub>g</sub> down</b>.'}
  ],
  faded:[
    {title:'Your turn', svg:sceneSlope('crate', 25), prompt:'A crate slides down a 25° ramp at <b>constant speed</b>.',
     given:['F<sub>g</sub> straight down; F<sub>N</sub> perpendicular to the ramp.','Sliding down, so friction acts up the ramp. Constant speed → the forces balance.'],
     item:{id:'U3A1-03-f1', type:'mc', diagramOptions:true, q:'So which diagram is correct?', options:[OPT(FB.slopeRest()), OPT(WR.slopeExtra()), OPT(WR.slopeNup()), OPT(WR.slopeFdown())], answer:0,
       explain:'Same diagram as at rest: balanced forces, whether still or at constant speed.', hint:'Constant speed means the same forces as at rest.', fb:{1:'No extra down-slope force.',2:'F<sub>N</sub> is perpendicular to the ramp.',3:'Friction acts against the motion: up the ramp.'}}}
  ],
  practice:[
    {id:'U3A1-03-p1', type:'mc', stem:FB.liftUp(), q:'This is the free-body diagram of a person in a lift. What is the lift doing?', options:['Accelerating upwards','Moving at constant velocity','Accelerating downwards','Standing still at a floor'], answer:0, explain:'F<sub>N</sub> > F<sub>g</sub> → net force up → accelerating up.'},
    {id:'U3A1-03-p2', type:'mc', stem:FB.skyEarly(), q:'This is the free-body diagram of a skydiver. What is she doing?', options:['Speeding up','Falling at terminal velocity','Slowing down'], answer:0, explain:'F<sub>g</sub> > F<sub>air</sub> → net force down → speeding up.'},
    {id:'U3A1-03-p3', type:'mc', stem:FB.carSlow(), q:'What is this car doing?', options:['Slowing down','Speeding up','Moving at constant velocity'], answer:0, explain:'Resistance is bigger than the driving force → net force backwards.'},
    {id:'U3A1-03-p4', type:'tf', q:'On a slope, F<sub>g</sub> is drawn perpendicular to the slope.', answer:false, explain:'False: F<sub>g</sub> is always straight down.'},
    {id:'U3A1-03-p5', type:'mc', diagramOptions:true, q:'A trolley rolls down a <b>frictionless</b> ramp. Which diagram is correct?',
     options:[OPT(FB.slopeSmooth()), OPT(FB.slopeRest()), OPT(WR.slopeNup()), OPT(fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:65,n:0.9},{l:'F_down',a:-25,n:0.6}],{slope:25}))], answer:0,
     explain:'No friction: only F<sub>g</sub> and F<sub>N</sub>.', fb:{1:'The ramp is frictionless.',2:'F<sub>N</sub> is perpendicular to the ramp.',3:'No extra down-slope force.'}},
    {id:'U3A1-03-p6', type:'tf', q:'As a skydiver speeds up, the air resistance on her increases.', answer:true, explain:'True: until it equals F<sub>g</sub> at terminal velocity.'},
    {id:'U3A1-03-p7', type:'mc', diagramOptions:true, q:'A car coasts with its engine off and slows down on a flat road. Which diagram is correct?',
     options:[OPT(FB.coast()), OPT(WR.motion()), OPT(FB.carConst()), OPT(fbd([{l:'F_N',a:90,n:0.85},{l:'F_g',a:270,n:0.85},{l:'F_resist',a:0,n:0.6,dy:0}]))], answer:0,
     explain:'Only resistance acts horizontally, backwards.', fb:{1:'There is no "force of motion".',2:'The engine is off, so no driving force.',3:'Resistance acts against the motion.'}}
  ],
  check:[
    {id:'U3A1-03-c1', type:'mc', stem:FB.liftDown(), q:'This is the free-body diagram of a person in a lift. Which way is the lift accelerating?', options:['Downwards','Upwards','Not accelerating'], answer:0, explain:'F<sub>N</sub> < F<sub>g</sub> → net force down.'},
    {id:'U3A1-03-c2', type:'mc', diagramOptions:true, q:'A ball has just been kicked and is moving to the right through the air. Ignoring air resistance, which diagram is correct?',
     options:[OPT(WR.gOnly()), OPT(fbd([{l:'F_g',a:270,n:1},{l:'F_kick',a:0,n:0.8}])), OPT(fbd([{l:'F_kick',a:0,n:0.8}])), OPT(fbd([{l:'F_g',a:270,n:1},{l:'v',a:0,n:0.8}]))], answer:0, explain:'Only F<sub>g</sub> acts once the ball has left the foot.'},
    {id:'U3A1-03-c3', type:'mc', diagramOptions:true, q:'A skydiver\'s parachute has just opened. Which diagram is correct?',
     options:[OPT(FB.skyChute()), OPT(FB.skyTerm()), OPT(FB.skyEarly()), OPT(fbd([{l:'F_air',a:90,n:1.5}]))], answer:0, explain:'She is slowing down, so F<sub>air</sub> > F<sub>g</sub>.'},
    {id:'U3A1-03-c4', type:'tf', q:'A box sliding down a slope at constant speed has the same free-body diagram as the box at rest on it.', answer:true, explain:'True: in both cases the forces balance.'},
    {id:'U3A1-03-c5', type:'mc', q:'A box is pulled by a rope angled upwards. Compared with F<sub>g</sub>, the normal force is…', options:['smaller','larger','equal','zero'], answer:0, explain:'The rope lifts a little, so the floor needs to push less.'}
  ]
},
/* ============================================================ 4 NEWTON 1 & 2 */
{ id:'U3A1-04', area:'Unit 3 AOS 1 · Newton’s laws', title:'Newton’s first and second laws',
  kk:'Investigate and apply Newton’s three laws of motion in situations where two or more coplanar forces act along a straight line',
  pretrain:[
    {term:'Newton’s first law', def:'If the net force on an object is <span class="key">zero</span>, its velocity stays <span class="key">constant</span> (it stays at rest, or keeps moving in a straight line at constant speed).'},
    {term:'Newton’s second law', def:'<span class="key">ΣF = ma</span>. The acceleration is in the <span class="key">same direction</span> as the net force.'},
    {term:'ΣF', def:'Another way of writing the net force: the vector <span class="key">sum</span> of all the forces.'}
  ],
  teach:[
    {type:'convert', title:'First law: zero net force ⇔ constant velocity', from:sceneLift('const'), fromCap:'Lift moving up at constant speed', to:fbd([{l:'F_N',a:90},{l:'F_g',a:270}],{alt:'Person in a lift at constant velocity: normal force equals gravity'}), toCap:'F<sub>N</sub> = F<sub>g</sub>',
      html:`<p>Constant velocity includes <b>at rest</b>. If an object moves in a straight line at constant speed, the forces on it are <b>balanced</b> — they have not disappeared. A person in a lift moving <i>up at constant speed</i> has exactly the same diagram as if the lift were still.</p>`,
      qc:[{id:'U3A1-04-q1', type:'num', q:'Jo (75 kg) stands in a lift moving upwards at a constant 2.0 m s⁻¹. What is the normal force on Jo by the lift floor?', answer:735, unit:'N', src:'Based on 2024 Sec A Q1',
           diag:[{v:0, m:'The lift still pushes up on Jo; the forces are balanced, not absent.'},{v:885, m:'Constant velocity means zero acceleration, so no extra force is needed.'},{v:150, m:'The speed doesn\'t enter it. Constant velocity → F<sub>N</sub> = F<sub>g</sub> = mg.'}],
           explain:'Constant velocity → ΣF = 0 → F<sub>N</sub> = mg = 75 × 9.8 = 735 N. (Only 54% chose this in 2024.)'}]},
    {type:'diagram', title:'Second law: ΣF = ma', svg:fbd([{l:'2400 N',a:0,n:1.0},{l:'900 N',a:180,n:0.4}],{alt:'Car, horizontal forces only: 2400 newtons forwards and 900 newtons backwards'}),
      caption:'Horizontal forces on a 1200 kg car. Vertical forces balance, so they are left out.',
      html:`<p>1. Draw the free-body diagram. 2. Choose a positive direction (usually the direction of acceleration). 3. Add the forces with signs: ΣF = 2400 − 900. 4. Use ΣF = ma.</p>`,
      qc:[{id:'U3A1-04-q2', type:'num', q:'Use the diagram: calculate the acceleration of the 1200 kg car.', answer:1.25, unit:'m s⁻²',
           diag:[{v:2.0, m:'You ignored the resistance. Use the net force: 2400 − 900.'},{v:2.75, m:'Resistance acts against the motion — subtract it.'}],
           explain:'ΣF = 2400 − 900 = 1500 N; a = 1500 ÷ 1200 = 1.25 m s⁻².'}]},
    {type:'diagram', title:'Why all objects fall with the same acceleration', svg:pair2(fbd([{l:'F_g',a:270,n:1.2}],{alt:'80 kilogram diver: a longer gravity arrow'}), '80 kg diver: F<sub>g</sub> = 784 N', fbd([{l:'F_g',a:270,n:0.9}],{alt:'60 kilogram diver: a shorter gravity arrow'}), '60 kg diver: F<sub>g</sub> = 588 N'),
      caption:'With no air resistance, the only force is F<sub>g</sub> = mg, so a = mg ÷ m = <b>g</b>. The heavier diver has a bigger force but also more mass to accelerate — they cancel.',
      qc:[{id:'U3A1-04-q3', type:'mc', q:'The two divers step off the board together (ignore air resistance). Why do they reach the water together?', src:'Based on 2023 Sec A Q8',
           options:['Same downward acceleration','Same downward force','Bigger force on the heavier diver','Smaller net force on the lighter diver'], answer:0,
           explain:'a = g for both. The forces are different (784 N and 588 N).', fb:{1:'The diagram shows different forces: 784 N and 588 N.'}}]},
    {type:'contrast', title:'First and second law: correct or not?', exLabel:'Correct', nonLabel:'Misconception',
      examples:[
        {text:'A hockey puck slides at constant velocity on frictionless ice with no horizontal force on it.', why:'First law.'},
        {text:'A car speeding up has a forward net force.', why:'Acceleration is in the direction of the net force.'}],
      nonexamples:[
        {text:'"A moving object needs a force to keep it moving."', why:'Only if something (like friction) slows it. With ΣF = 0 it keeps moving.'},
        {text:'"An object at constant velocity has no forces on it."', why:'It can have several forces — they just add to zero.'},
        {text:'"A ball thrown upwards has an upward force on it while it rises."', why:'After release, only F<sub>g</sub> acts (ignoring air), so the net force is down.'}],
      ask:'Correct physics or a misconception?', askOptions:['✓ Correct','✗ Misconception']}
  ],
  worked:[
    {title:'Water skier', svg:fbd([{l:'T',a:0,n:1.1},{l:'500 N',a:180,n:0.6}],{alt:'Water skier, horizontal forces: tension forwards, 500 newtons of resistance backwards'}),
     prompt:'A 65 kg water skier accelerates at 4.0 m s⁻² while the total resistance on her is 500 N. Find the tension in the tow rope.',
     steps:['Positive = forwards (direction of acceleration).','ΣF = T − 500.','ΣF = ma → T − 500 = 65 × 4.0 = 260.','T = 260 + 500. Keys: '+K('6 5 × 4 + 5 0 0 =')],
     answer:'<b>T = 760 N</b>. (Based on 2025 Sec A Q1: 240 N and 260 N were tempting errors.)'}
  ],
  faded:[
    {title:'Your turn', svg:fbd([{l:'F_drive',a:0,n:1.1},{l:'600 N',a:180,n:0.4}],{alt:'Car, horizontal forces: driving force forwards, 600 newtons of resistance backwards'}),
     prompt:'A 1500 kg car accelerates at 2.0 m s⁻². The total resistance is 600 N.',
     given:['Positive = forwards. ΣF = F<sub>drive</sub> − 600.','ΣF = ma = 1500 × 2.0 = 3000 N.'],
     item:{id:'U3A1-04-f1', type:'num', q:'So the driving force is…', answer:3600, unit:'N', diag:[{v:3000, m:'That is the net force. The driving force must also overcome the 600 N resistance.'},{v:2400, m:'Add the resistance: F<sub>drive</sub> = ma + 600.'}],
       explain:'F<sub>drive</sub> = 3000 + 600 = 3600 N.', hint:'F<sub>drive</sub> − 600 = 3000'}}
  ],
  practice:[
    {id:'U3A1-04-p1', type:'num', q:'A net force of 300 N acts on a 60 kg cyclist and bike. Calculate the acceleration.', answer:5, unit:'m s⁻²', diag:[{v:18000, m:'a = ΣF ÷ m, not ΣF × m.'},{v:0.2, m:'You divided m by ΣF. a = ΣF ÷ m.'}], explain:'300 ÷ 60 = 5.0 m s⁻².',
     gen:()=>{const m=rnd(50,90,0), F=rnd(100,400,0);return {q:`A net force of ${F} N acts on a ${m} kg cyclist and bike. Calculate the acceleration.`, answer:F/m, diag:[{v:F*m,m:'a = ΣF ÷ m.'},{v:m/F,m:'a = ΣF ÷ m.'}]};}},
    {id:'U3A1-04-p2', type:'tf', q:'An object moving at constant velocity has zero net force on it.', answer:true, explain:'True: Newton’s first law.'},
    {id:'U3A1-04-p3', type:'num', stem:fbd([{l:'12 N',a:0,n:1.0},{l:'4.0 N',a:180,n:0.4}],{alt:'Trolley, horizontal forces: 12 newtons forwards, 4.0 newtons of friction backwards'}), q:'The diagram shows the horizontal forces on a 2.0 kg trolley. Calculate its acceleration.', answer:4, unit:'m s⁻²', diag:[{v:6, m:'Subtract friction first: ΣF = 12 − 4.0 = 8.0 N.'},{v:8, m:'Divide the net force by the mass.'}], explain:'(12 − 4.0) ÷ 2.0 = 4.0 m s⁻².'},
    {id:'U3A1-04-p4', type:'mc', q:'A ball is thrown straight up. Ignoring air resistance, what is the net force on it while it is rising?', options:['F<sub>g</sub>, downwards','Upwards, from the throw','Zero at all times','Upwards, then zero at the top'], answer:0, explain:'After release only F<sub>g</sub> acts.', fb:{1:'The throw only pushes while the ball is in the hand.',2:'Its velocity changes, so the net force isn\'t zero.'}},
    {id:'U3A1-04-p5', type:'num', stem:FB.liftUp(), q:'A 75 kg person stands in a lift accelerating upwards at 1.2 m s⁻². Calculate the normal force on them.', answer:825, unit:'N', diag:[{v:735, m:'That is for constant velocity. The lift is accelerating, so F<sub>N</sub> > F<sub>g</sub>.'},{v:645, m:'Upward acceleration needs F<sub>N</sub> bigger than F<sub>g</sub>: F<sub>N</sub> = mg + ma.'}], explain:'F<sub>N</sub> − mg = ma → F<sub>N</sub> = 75(9.8 + 1.2) = 825 N.'},
    {id:'U3A1-04-p6', type:'mc', diagramOptions:true, q:'A car travels at a steady 100 km h⁻¹ on a straight road. Which diagram shows its horizontal forces?',
     options:[OPT(fbd([{l:'F_drive',a:0,n:0.8},{l:'F_resist',a:180,n:0.8}])), OPT(fbd([{l:'F_drive',a:0,n:1.1},{l:'F_resist',a:180,n:0.5}])), OPT(fbd([{l:'F_drive',a:0,n:0.8}])), OPT(fbd([{l:'F_drive',a:0,n:0.5},{l:'F_resist',a:180,n:1.1}]))], answer:0,
     explain:'Constant velocity → driving force equals resistance.', fb:{1:'That car would be speeding up.',2:'There is always some resistance.',3:'That car would be slowing down.'}}
  ],
  check:[
    {id:'U3A1-04-c1', type:'num', q:'Calculate the acceleration of a 900 kg car when the net force on it is 2700 N.', answer:3, unit:'m s⁻²', diag:[{v:2.43e6, m:'a = ΣF ÷ m.'},{v:0.333, m:'a = ΣF ÷ m, not m ÷ ΣF.'}], explain:'2700 ÷ 900 = 3.0 m s⁻².',
     gen:()=>{const m=rnd(700,1600,0), F=rnd(1000,4000,0);return {q:`Calculate the acceleration of a ${m} kg car when the net force on it is ${F} N.`, answer:F/m, diag:[{v:F*m,m:'a = ΣF ÷ m.'},{v:m/F,m:'a = ΣF ÷ m.'}]};}},
    {id:'U3A1-04-c2', type:'num', q:'A 70 kg water skier accelerates at 2.0 m s⁻² against 300 N of resistance. Calculate the tension in the rope.', answer:440, unit:'N', diag:[{v:140, m:'That is the net force. Add the resistance the rope must also overcome.'},{v:160, m:'Add the resistance: T = ma + 300.'}], explain:'T − 300 = 70 × 2.0 → T = 440 N.'},
    {id:'U3A1-04-c3', type:'mc', q:'A lift moves downwards at constant speed with a 60 kg person in it. The normal force on the person is…', options:['equal to F<sub>g</sub>','less than F<sub>g</sub>','greater than F<sub>g</sub>','zero'], answer:0, explain:'Constant velocity in either direction → balanced forces.'},
    {id:'U3A1-04-c4', type:'tf', q:'With no air resistance, a heavier falling object has a greater acceleration.', answer:false, explain:'False: a = g for all objects.'},
    {id:'U3A1-04-c5', type:'mc', q:'The acceleration of an object is always in the direction of…', options:['the net force','its velocity','the largest single force','its motion'], answer:0, explain:'ΣF = ma: a points the same way as ΣF.'}
  ]
},
/* ============================================================ 5 CONNECTED BODIES + N3 */
{ id:'U3A1-05', area:'Unit 3 AOS 1 · Newton’s laws', title:'Connected bodies and Newton’s third law',
  kk:'Apply Newton’s three laws, including Fon A by B = −Fon B by A, to two or more connected bodies',
  pretrain:[
    {term:'System', def:'Two or more objects treated as <span class="key">one object</span>, with their masses added.'},
    {term:'Internal force', def:'A force between two objects <span class="key">inside</span> the system (such as the rope between them). Internal forces cancel when you treat the whole system.'},
    {term:'Newton’s third law', def:'<span class="key">F<sub>on A by B</sub> = −F<sub>on B by A</sub></span>. The two forces are equal in size, opposite in direction, and act on <span class="key">different</span> objects.'}
  ],
  teach:[
    {type:'diagram', title:'Step 1 — treat the whole system', svg:chain([{name:'2.0 kg'},{name:'3.0 kg', f:[{l:'10 N',a:0,n:0.9}]}],{system:[0,1], alt:'Two trolleys of 2.0 and 3.0 kilograms joined by a string, with 10 newtons pulling the front one; a dashed box around both marks the system'}),
      caption:'Two trolleys joined by a string, pulled by 10 N on a frictionless track. The dashed box is the system. The string is inside it, so its forces cancel.',
      html:`<p class="eqn">a = (external forces, with signs) ÷ (total mass)</p><p>Include <b>every</b> external force on the objects in the box — such as friction on each one — and only the masses inside the box.</p>`,
      qc:[{id:'U3A1-05-q1', type:'num', q:'Use the diagram: calculate the acceleration of the two trolleys.', answer:2, unit:'m s⁻²',
           diag:[{v:5, m:'Use the total mass of the system: 2.0 + 3.0 = 5.0 kg.'},{v:3.333, m:'Use the total mass of the system: 2.0 + 3.0 = 5.0 kg.'}], explain:'a = 10 ÷ 5.0 = 2.0 m s⁻².'}]},
    {type:'diagram', title:'Step 2 — isolate one object to find an internal force', svg:chain([{name:'2.0 kg', f:[{l:'T',a:0,n:0.6}]}],{alt:'The 2.0 kilogram trolley on its own, with the string tension T pulling it forwards'}),
      caption:'The rear trolley on its own. The string is now an external force on it.',
      html:`<p>Use ΣF = ma for <b>that object only</b>, with its own mass. Choose the object with the <b>fewest</b> forces — usually the one at the back.</p>`,
      qc:[{id:'U3A1-05-q2', type:'num', q:'The trolleys accelerate at 2.0 m s⁻². Find the tension T in the string.', answer:4, unit:'N',
           diag:[{v:10, m:'The string only accelerates the 2.0 kg trolley: T = 2.0 × 2.0.'},{v:6, m:'That is the net force on the 3.0 kg trolley. Isolate the 2.0 kg trolley: T = ma.'}], explain:'T = 2.0 × 2.0 = 4.0 N.'}]},
    {type:'diagram', title:'Newton’s third law: forces come in pairs', svg:thirdLaw({a:'A', b:'B'}),
      caption:'Block A pushes on block B; B pushes back on A.',
      html:`<p>A third-law pair: ① equal in size ② opposite in direction ③ act on <b>different objects</b> ④ the <b>same type</b> of force. Because they act on different objects, third-law pairs <b>never</b> appear on the same free-body diagram.</p>`,
      qc:[{id:'U3A1-05-q3', type:'mc', q:'Earth pulls down on a falling apple with F<sub>on apple by Earth</sub>. What is the third-law partner?', options:['F<sub>on Earth by apple</sub>, upwards','F<sub>N on apple</sub>, upwards','Air resistance on the apple, upwards','There is none while the apple falls'], answer:0, explain:'Same type (gravitational), on the other object, opposite direction.'}]},
    {type:'contrast', title:'Third-law pair or not?', exLabel:'Third-law pair', nonLabel:'Not a third-law pair',
      examples:[
        {text:'F<sub>on book by table</sub> (up) and F<sub>on table by book</sub> (down).', why:'Different objects, same type (contact), equal and opposite.'},
        {text:'F<sub>on tug by rope</sub> and F<sub>on rope by tug</sub>.'}],
      nonexamples:[
        {text:FB.book(), why:'F<sub>g</sub> and F<sub>N</sub> on the same book: both act on the book, and they are different types. They are equal only because the book isn\'t accelerating.'},
        {text:'Driving force and air resistance on a car at constant speed.', why:'Both act on the car. Equal by the first law, not the third.'}],
      ask:'Is this a third-law pair?', askOptions:['✓ Third-law pair','✗ Not a pair']}
  ],
  worked:[
    {title:'Tug boat towing two boats', svg:chain([{name:'Boat 3', f:[{l:'1.4×10⁴ N',a:180,n:0.35,size:15}]},{name:'Boat 2', f:[{l:'1.2×10⁴ N',a:180,n:0.3,size:15},{l:'T_1',a:0,n:0.9}]}],{gap:200,system:[0,1],alt:'Boats 2 and 3 as dots joined by Rope 2; Rope 1 tension pulls Boat 2 forwards; resistances of 1.2 times ten to the four and 1.4 times ten to the four newtons act backwards'}),
     prompt:'A tug pulls Boat 2 (5.0 × 10⁵ kg) with Rope 1 (tension T₁ = 9.2 × 10⁴ N). Boat 2 pulls Boat 3 (6.0 × 10⁵ kg) with Rope 2. Find a, then the tension in Rope 2.',
     steps:['System = Boats 2 and 3 (not the tug). External forces: T₁ forwards; 1.2 × 10⁴ and 1.4 × 10⁴ backwards.','a = (9.2 × 10⁴ − 1.2 × 10⁴ − 1.4 × 10⁴) ÷ (5.0 × 10⁵ + 6.0 × 10⁵) = 6.6 × 10⁴ ÷ 1.1 × 10⁶ = 0.060 m s⁻².','Isolate Boat 3: forces are T₂ forwards and 1.4 × 10⁴ backwards.','T₂ − 1.4 × 10⁴ = 6.0 × 10⁵ × 0.060 → T₂ = 3.6 × 10⁴ + 1.4 × 10⁴.'],
     answer:'a = <b>6.0 × 10⁻² m s⁻²</b>; T₂ = <b>5.0 × 10⁴ N</b>. (Based on 2024 Sec B Q1. Common errors: leaving out the resistances, including the tug’s mass, and subtracting the resistance instead of adding it.)'}
  ],
  faded:[
    {title:'Your turn', svg:chain([{name:'trailer', f:[{l:'200 N',a:180,n:0.35,size:15}]},{name:'car', f:[{l:'3000 N',a:0,n:1.0,size:15},{l:'400 N',a:180,n:0.35,size:15}]}],{system:[0,1],alt:'A car towing a trailer, both inside the system box; 3000 newtons forwards on the car, resistances of 400 newtons on the car and 200 newtons on the trailer'}),
     prompt:'A 1500 kg car tows a 500 kg trailer. The car’s driving force is 3000 N. Resistance: 400 N on the car and 200 N on the trailer.',
     given:['System = car + trailer = 2000 kg.','ΣF = 3000 − 400 − 200 = 2400 N.'],
     item:{id:'U3A1-05-f1', type:'num', q:'So the acceleration is…', answer:1.2, unit:'m s⁻²', diag:[{v:1.5, m:'Subtract both resistances: 3000 − 400 − 200.'},{v:1.6, m:'Use the total mass, 2000 kg.'},{v:4.8, m:'Divide by the total mass (2000 kg), not the trailer’s mass.'}],
       explain:'2400 ÷ 2000 = 1.2 m s⁻².', hint:'a = ΣF ÷ total mass'}}
  ],
  practice:[
    {id:'U3A1-05-p1', type:'num', stem:chain([{name:'trailer', f:[{l:'200 N',a:180,n:0.35,size:15},{l:'T',a:0,n:0.7}]}],{alt:'The trailer on its own: tow bar tension T forwards, 200 newtons resistance backwards'}), q:'In the car and trailer above (a = 1.2 m s⁻²), find the tension in the tow bar pulling the 500 kg trailer.', answer:800, unit:'N', diag:[{v:600, m:'That is ma. The tow bar must also overcome the trailer’s 200 N resistance.'},{v:400, m:'Add the resistance, don’t subtract: T − 200 = 500 × 1.2.'}], explain:'T − 200 = 600 → T = 800 N.'},
    {id:'U3A1-05-p2', type:'tf', q:'A third-law pair of forces can both appear on the same free-body diagram.', answer:false, explain:'False: they act on different objects.'},
    {id:'U3A1-05-p3', type:'mc', q:'A book rests on a table. Which pair is a Newton’s third-law pair?', options:['F<sub>on book by table</sub> and F<sub>on table by book</sub>','F<sub>g</sub> on the book and F<sub>N</sub> on the book','F<sub>N</sub> on the book and F<sub>g</sub> on the table','F<sub>g</sub> on the book and F<sub>g</sub> on the table'], answer:0, explain:'Same type, different objects.', fb:{1:'Both act on the book, and they are different types.'}},
    {id:'U3A1-05-p4', type:'num', q:'Three joined carriages with a total mass of 3.0 × 10⁴ kg are pulled with a net external force of 4.5 × 10³ N. Calculate their acceleration.', answer:0.15, unit:'m s⁻²', diag:[{v:0.45, m:'Divide by the total mass, 3.0 × 10⁴ kg.'},{v:6.667, m:'a = ΣF ÷ m.'}], explain:'4.5 × 10³ ÷ 3.0 × 10⁴ = 0.15 m s⁻².',
     gen:()=>{const m=rnd(2,5,1), F=rnd(3,9,1);return {q:`Joined carriages with a total mass of ${m} × 10⁴ kg are pulled with a net external force of ${F} × 10³ N. Calculate their acceleration.`, answer:F*1e3/(m*1e4), diag:[{v:F/m,m:'Watch the powers of ten.'},{v:m*1e4/(F*1e3),m:'a = ΣF ÷ m.'}]};}},
    {id:'U3A1-05-p5', type:'mc', stem:chain([{name:'A'},{name:'B', f:[{l:'F',a:0,n:0.8}]}],{system:[0,1],alt:'Objects A and B joined by a rope inside a system box'}), q:'When you treat A and B as one system, what happens to the forces from the rope between them?', options:['They cancel — they are internal','They add to the pulling force F','They double the friction','They act on the system twice'], answer:0, explain:'Internal forces cancel in pairs.'},
    {id:'U3A1-05-p6', type:'mc', q:'A truck and a small car collide. During the collision, the force on the car by the truck is…', options:['equal in size to the force on the truck by the car','larger than the force on the truck by the car','smaller than the force on the truck by the car','zero, because the car stops'], answer:0, explain:'Newton’s third law: equal and opposite, whatever the masses.'}
  ],
  check:[
    {id:'U3A1-05-c1', type:'num', q:'Blocks of 4.0 kg and 6.0 kg are joined and pushed along a frictionless surface by 20 N. Calculate their acceleration.', answer:2, unit:'m s⁻²', diag:[{v:5, m:'Use the total mass, 10 kg.'},{v:3.333, m:'Use the total mass, 10 kg.'}], explain:'20 ÷ 10 = 2.0 m s⁻².',
     gen:()=>{const a=rnd(2,6,0), b=rnd(3,8,0), F=rnd(12,40,0);return {q:`Blocks of ${a}.0 kg and ${b}.0 kg are joined and pushed along a frictionless surface by ${F} N. Calculate their acceleration.`, answer:F/(a+b), diag:[{v:F/a,m:'Use the total mass.'},{v:F/b,m:'Use the total mass.'}]};}},
    {id:'U3A1-05-c2', type:'num', q:'A tug pulls two barges, A (2.0 × 10⁵ kg) then B (3.0 × 10⁵ kg). The system accelerates at 0.10 m s⁻². Barge B has 1.0 × 10⁴ N of resistance. Find the tension in the rope pulling B.', answer:4.0e4, unit:'N', diag:[{v:3.0e4, m:'That is ma. Add the resistance on B.'},{v:2.0e4, m:'Add the resistance, don’t subtract it.'}], explain:'T − 1.0 × 10⁴ = 3.0 × 10⁵ × 0.10 → T = 4.0 × 10⁴ N.'},
    {id:'U3A1-05-c3', type:'mc', q:'Which is true of a Newton’s third-law pair?', options:['They act on different objects','They act on the same object','They are different types of force','They only exist when objects accelerate'], answer:0, explain:'Different objects, same type, equal and opposite.'},
    {id:'U3A1-05-c4', type:'tf', q:'F<sub>g</sub> and F<sub>N</sub> on a book resting on a table form a Newton’s third-law pair.', answer:false, explain:'False: both act on the book.'},
    {id:'U3A1-05-c5', type:'mc', q:'Finding the acceleration of a tug-and-barges system, a student includes the tug’s mass even though the given force is the rope tension on the first barge. The result is…', options:['too small','too large','correct','zero'], answer:0, explain:'Extra mass in the denominator makes a too small (a common 2024 error).'}
  ]
},
/* ============================================================ 6 INCLINED PLANES */
{ id:'U3A1-06', area:'Unit 3 AOS 1 · Newton’s laws', title:'Forces on a slope',
  kk:'Apply Newton’s laws where coplanar forces act in two dimensions: objects on inclined planes',
  pretrain:[
    {term:'Inclined plane', def:'A flat surface tilted at an angle <span class="key">θ</span> to the horizontal — a slope or ramp.'},
    {term:'Component', def:'The part of a force that acts along a chosen direction. On a slope we use two directions: <span class="key">parallel</span> to the slope and <span class="key">perpendicular</span> to it.'}
  ],
  teach:[
    {type:'convert', title:'From picture to free-body diagram on a slope', from:sceneSlope('skateboarder',20,'rolling down at constant speed'), fromCap:'The situation',
      to:fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:70,n:0.85},{l:'F_f',a:160,n:0.45}],{slope:20,alt:'Skateboarder on a slope: gravity straight down, normal force perpendicular to the slope, friction up the slope'}), toCap:'The free-body diagram',
      html:`<p>Three forces: F<sub>g</sub> <b>straight down</b> (not perpendicular to the slope), F<sub>N</sub> <b>perpendicular to the slope</b>, and friction <b>up the slope</b> (against the motion).</p>`,
      qc:[{id:'U3A1-06-q1', type:'mc', q:'On a slope, in which direction does F<sub>g</sub> act?', options:['Straight down','Perpendicular to the slope','Down the slope','Up the slope'], answer:0, explain:'Gravity always acts straight down. Only its <i>components</i> line up with the slope.', fb:{1:'That is the direction of the normal force (reversed).'}}]},
    {type:'diagram', title:'Split F<sub>g</sub> into two components', svg:slopeComponents(25),
      caption:'The dashed teal arrows are the two components of F<sub>g</sub>. They replace F<sub>g</sub> in a calculation; they are not extra forces.',
      html:`<table class="mini"><tr><th>Component of F<sub>g</sub></th><th>Size</th><th>Balanced by…</th></tr>
      <tr><td>Parallel to the slope (down it)</td><td><b>mg sin θ</b></td><td>friction, if speed is constant</td></tr>
      <tr><td>Perpendicular to the slope (into it)</td><td><b>mg cos θ</b></td><td>the normal force: F<sub>N</sub> = mg cos θ</td></tr></table>
      <p><b>Check:</b> on a flat surface (θ = 0°), sin 0° = 0, so nothing pulls the object along. That's why the along-slope component uses <b>sin</b>.</p>`,
      qc:[{id:'U3A1-06-q2', type:'num', trig:true, q:'A 10 kg box sits on a 30° slope. Calculate the component of F<sub>g</sub> down the slope.', answer:49, unit:'N',
           diag:[{v:84.87, m:'You used cos. The component <i>along</i> the slope is mg sin θ.'},{v:98, m:'That is all of F<sub>g</sub>. Only mg sin θ acts along the slope.'},{v:56.58, m:'You used tan. The along-slope component is mg sin θ.'},{v:-96.83, m:'Your calculator is in radians. Switch to degrees.'}],
           explain:'10 × 9.8 × sin 30° = 49 N.'}]},
    {type:'diagram', title:'Constant speed or accelerating?', svg:pair2(fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:65,n:0.9},{l:'F_f',a:155,n:0.45}],{slope:25,alt:'Constant speed down a rough slope: friction up the slope balances mg sin theta'}), 'Constant speed: F<sub>f</sub> = mg sin θ', FB.slopeSmooth(), 'No friction: a = g sin θ'),
      caption:'<b>Constant speed</b> down the slope → ΣF = 0 along the slope → <b>friction = mg sin θ</b>. <b>Accelerating</b> → ma = mg sin θ − friction. With no friction, a = g sin θ.',
      qc:[{id:'U3A1-06-q3', type:'num', trig:true, q:'A trolley rolls down a frictionless 20° ramp. Calculate its acceleration.', answer:3.352, unit:'m s⁻²',
           diag:[{v:9.209, m:'You used cos. Along the slope it is g sin θ.'},{v:9.8, m:'Only the along-slope component of gravity accelerates it: a = g sin θ.'}], explain:'a = 9.8 × sin 20° = 3.4 m s⁻².'}]},
    {type:'watch', title:'What the examiners saw', html:`
      ${pair2(WR.slopeExtra(), '✗ An extra down-slope force', FB.slopeRest(), '✓ Three forces only')}
      <p>① <b>An extra force down the slope</b> — the most common error in 2023 Q8a and 2025 Q3a. The down-slope pull is a component of F<sub>g</sub>; don't draw it as well.</p>
      <p>② <b>The wrong trig function</b> — mg tan θ or mg cos θ instead of mg sin θ (2023 Q8b, 2025 Q3b).</p>
      <p>③ Getting stuck when a = 0. Constant velocity means ΣF = 0: just balance the forces.</p>`,
      qc:[{id:'U3A1-06-q4', type:'tf', q:'On a free-body diagram for a box sliding down a slope, you should draw F<sub>g</sub> and also a separate force down the slope.', answer:false, explain:'False: the down-slope pull is a component of F<sub>g</sub>, not an extra force.'}]}
  ],
  worked:[
    {title:'Skateboarder at constant speed', svg:sceneSlope('skateboarder',5), prompt:'A skateboarder and board (65 kg in total) roll down a 5° slope at a constant 3.0 m s⁻¹. Calculate the total friction force.',
     steps:['Constant speed → ΣF = 0 along the slope. (The speed, 3.0 m s⁻¹, is not needed.)','Friction balances the along-slope component: F<sub>f</sub> = mg sin θ.','F<sub>f</sub> = 65 × 9.8 × sin 5°. Keys: '+K('6 5 × 9 . 8 × sin 5 ) =')],
     answer:'<b>F<sub>f</sub> = 56 N</b> up the slope. (Based on 2023 Sec B Q8b.)'}
  ],
  faded:[
    {title:'Your turn', svg:sceneSlope('snowboarder',15), prompt:'A snowboarder (72.0 kg in total) slides down a 15.0° slope at constant speed. Find the total resistive force.',
     given:['Constant speed → resistive forces = mg sin θ.','= 72.0 × 9.8 × sin 15.0°.'],
     item:{id:'U3A1-06-f1', type:'num', trig:true, q:'So the total resistive force is…', answer:182.6, unit:'N', diag:[{v:681.6, m:'You used cos. Along the slope, use sin.'},{v:458.8, m:'Your calculator is in radians. Switch to degrees.'},{v:705.6, m:'That is all of F<sub>g</sub>. Use the component along the slope.'}],
       explain:'72.0 × 9.8 × sin 15.0° = 183 N. (Based on 2025 Sec B Q3b; about a quarter of students used tan, which gives 189 N.)', hint:'sin, not tan'}}
  ],
  practice:[
    {id:'U3A1-06-p1', type:'num', trig:true, q:'Calculate the normal force on a 10 kg box resting on a 30° slope.', answer:84.87, unit:'N', diag:[{v:49, m:'That is mg sin θ, the along-slope component. F<sub>N</sub> balances mg cos θ.'},{v:98, m:'On a slope F<sub>N</sub> is less than mg: F<sub>N</sub> = mg cos θ.'}], explain:'10 × 9.8 × cos 30° = 85 N.'},
    {id:'U3A1-06-p2', type:'num', trig:true, q:'A 50 kg crate slides down a 25° ramp at constant speed. Calculate the friction force.', answer:207.1, unit:'N', diag:[{v:444.1, m:'Use sin for the along-slope component.'},{v:228.5, m:'Use sin, not tan.'}], explain:'50 × 9.8 × sin 25° = 2.1 × 10² N.',
     gen:()=>{const m=rnd(20,90,0), t=rnd(10,35,0);return {q:`A ${m} kg crate slides down a ${t}° ramp at constant speed. Calculate the friction force.`, answer:m*G*Math.sin(rad(t)), diag:[{v:m*G*Math.cos(rad(t)),m:'Use sin for the along-slope component.'},{v:m*G*Math.tan(rad(t)),m:'Use sin, not tan.'}]};}},
    {id:'U3A1-06-p3', type:'mc', stem:slopeComponents(25), q:'Which expression gives the component of F<sub>g</sub> along the slope?', options:['mg sin θ','mg cos θ','mg tan θ','mg'], answer:0, explain:'At θ = 0 it must be zero → sin.'},
    {id:'U3A1-06-p4', type:'mc', diagramOptions:true, q:'A block slides down a rough slope at constant speed. Which free-body diagram is correct?',
     options:[OPT(FB.slopeRest()), OPT(WR.slopeExtra()), OPT(WR.slopeGperp()), OPT(WR.slopeNup())],
     answer:0, explain:'F<sub>g</sub> straight down, F<sub>N</sub> perpendicular to the slope, friction up the slope.', fb:{1:'No extra down-slope force — it is part of F<sub>g</sub>.',2:'F<sub>g</sub> must point straight down.',3:'F<sub>N</sub> must be perpendicular to the slope, not straight up.'}},
    {id:'U3A1-06-p5', type:'tf', q:'On a slope, the normal force is smaller than F<sub>g</sub>.', answer:true, explain:'True: F<sub>N</sub> = mg cos θ, and cos θ < 1.'},
    {id:'U3A1-06-p6', type:'num', trig:true, q:'A trolley rolls down a frictionless 12° track. Calculate its acceleration.', answer:2.0375, unit:'m s⁻²', diag:[{v:9.586, m:'Use sin: a = g sin θ.'},{v:9.8, m:'Only the along-slope component accelerates it.'}], explain:'9.8 × sin 12° = 2.0 m s⁻².',
     gen:()=>{const t=rnd(8,40,0);return {q:`A trolley rolls down a frictionless ${t}° track. Calculate its acceleration.`, answer:G*Math.sin(rad(t)), diag:[{v:G*Math.cos(rad(t)),m:'Use sin: a = g sin θ.'},{v:G,m:'Only the along-slope component accelerates it.'}]};}}
  ],
  check:[
    {id:'U3A1-06-c1', type:'num', trig:true, q:'An 80 kg sled slides down a 20° hill at constant speed. Calculate the total resistive force.', answer:268.1, unit:'N', diag:[{v:736.7, m:'Use sin for the along-slope component.'},{v:285.4, m:'Use sin, not tan.'}], explain:'80 × 9.8 × sin 20° = 2.7 × 10² N.',
     gen:()=>{const m=rnd(40,100,0), t=rnd(10,30,0);return {q:`A ${m} kg sled slides down a ${t}° hill at constant speed. Calculate the total resistive force.`, answer:m*G*Math.sin(rad(t)), diag:[{v:m*G*Math.cos(rad(t)),m:'Use sin.'},{v:m*G*Math.tan(rad(t)),m:'Use sin, not tan.'}]};}},
    {id:'U3A1-06-c2', type:'num', trig:true, q:'A 40 kg box slides down a 30° slope with 100 N of friction. Calculate its acceleration.', answer:2.4, unit:'m s⁻²', diag:[{v:4.9, m:'Subtract friction: ma = mg sin θ − F<sub>f</sub>.'},{v:5.987, m:'Use sin, not cos, for the along-slope component.'}], explain:'(40 × 9.8 × sin 30° − 100) ÷ 40 = (196 − 100) ÷ 40 = 2.4 m s⁻².'},
    {id:'U3A1-06-c3', type:'mc', q:'A box is at rest on a slope. Which force balances mg cos θ?', options:['The normal force','Friction','The component mg sin θ','No force — it is unbalanced'], answer:0, explain:'Perpendicular to the slope: F<sub>N</sub> = mg cos θ.'},
    {id:'U3A1-06-c4', type:'tf', q:'For an object sliding down a slope at constant speed, friction equals mg sin θ.', answer:true, explain:'True: ΣF = 0 along the slope.'},
    {id:'U3A1-06-c5', type:'mc', stem:WR.slopeExtra(), q:'A student draws this for a sliding block. What is wrong?', options:['The down-slope force is part of F<sub>g</sub>','Friction should not be drawn','F<sub>N</sub> should point straight up','Nothing — all four are needed'], answer:0, explain:'The down-slope pull is mg sin θ, a component of F<sub>g</sub> — drawing it again double-counts.'}
  ]
},
/* ============================================================ 7 UNIFORM CIRCULAR MOTION */
{ id:'U3A1-07', area:'Unit 3 AOS 1 · Circular motion', title:'Uniform circular motion',
  kk:'Investigate and analyse the uniform circular motion of an object moving in a horizontal plane: Fnet = mv²/r, including a vehicle on a circular road and an object on the end of a string',
  pretrain:[
    {term:'Uniform circular motion', def:'Moving in a circle at <span class="key">constant speed</span>. The velocity still changes, because its <span class="key">direction</span> changes.'},
    {term:'Centripetal acceleration', def:'The acceleration of an object in uniform circular motion. It points <span class="key">towards the centre</span>: a = v²/r.'},
    {term:'Period (T)', def:'The time for one full revolution. Speed v = <span class="key">2πr/T</span>.'}
  ],
  teach:[
    {type:'diagram', title:'Which way does it accelerate?', svg:topView('car on a flat circular track'), caption:'Velocity (dashed grey) points along the circle. The net force and the acceleration point to the centre. The net force is teal because it is a result, not an extra force.',
      qc:[{id:'U3A1-07-q1', type:'mc', q:'An object moves in a horizontal circle at constant speed. In which direction is its acceleration?', options:['Towards the centre','Along its direction of motion','Away from the centre','None — its speed is constant'], answer:0, explain:'The direction of the velocity keeps changing, and the change points to the centre.', fb:{3:'Velocity is a vector. Its direction changes, so it is accelerating.'}}]},
    {type:'rule', title:'The net force points to the centre', html:`
      <p class="eqn">F<sub>net</sub> = mv² / r</p>
      <p>This net force must be supplied by a <b>real</b> force:</p>
      <table class="mini"><tr><th>Situation</th><th>Force towards the centre</th></tr>
      <tr><td>Car on a flat circular road</td><td>Sideways friction from the road on the tyres</td></tr>
      <tr><td>Object whirled on a string (horizontal table)</td><td>Tension in the string</td></tr>
      <tr><td>Ball on a string swinging in a horizontal circle (conical pendulum)</td><td>The horizontal component of the tension</td></tr></table>
      <p>"Centripetal force" is a <b>name for the net force</b>, not an extra force. Never add it to a free-body diagram.</p>`,
      qc:[{id:'U3A1-07-q2', type:'num', q:'An 800 kg car rounds a flat curve of radius 240 m at 30 m s⁻¹. Calculate the sideways friction force needed.', answer:3000, unit:'N', src:'Based on 2025 Sec B Q4a',
           diag:[{v:100, m:'You forgot to square v: F = mv²/r.'},{v:172800000, m:'Divide by r, don\'t multiply: F = mv²/r.'}], explain:'800 × 30² ÷ 240 = 3.0 × 10³ N, towards the centre.'}]},
    {type:'convert', title:'Picture → diagram: a conical pendulum', from:sceneConical(), fromCap:'Side view', to:fbd([{l:'T',a:119,n:1.15},{l:'F_g',a:270,n:0.95}],{centre:180,centreR:105,alt:'Conical pendulum: tension along the string, up and towards the centre; gravity straight down; only two forces'}), toCap:'Only two forces',
      html:`<p>Only <b>two</b> forces act: tension along the string and F<sub>g</sub>. Their sum points horizontally to the centre. The vertical part of T balances F<sub>g</sub>; the horizontal part provides mv²/r.</p>`,
      qc:[{id:'U3A1-07-q3', type:'mc', diagramOptions:true, wide:true, q:'Which diagram shows the force(s) on the ball in the conical pendulum?', src:'Based on 2024 Sec A Q3',
        options:[OPT(fbd([{l:'T',a:119,n:1.15},{l:'F_g',a:270,n:0.95}],{centre:180,centreR:105,box:BX1})), OPT(fbd([{l:'F_net',a:180,n:0.8,c:'teal'}],{centre:180,centreR:105,box:BX1})), OPT(fbd([{l:'T',a:119,n:1.15},{l:'F_g',a:270,n:0.95},{l:'F_c',a:180,n:0.6}],{centre:180,centreR:105,box:BX1})), OPT(fbd([{l:'T',a:119,n:1.15},{l:'F_g',a:270,n:0.95},{l:'F_out',a:0,n:0.6}],{centre:180,centreR:105,box:BX1}))],
        answer:0, explain:'Only tension and F<sub>g</sub>. (Only 51% chose this in 2024.)', fb:{1:'The net force is a result. Show the real forces.',2:'The centripetal force is not an extra force.',3:'There is no outward force on the ball.'}}]},
    {type:'rule', title:'Speed from the period', html:`
      <p>In one period the object travels one circumference, 2πr:</p><p class="eqn">v = 2πr / T</p>
      <p>Keys for r = 2.0 m, T = 1.5 s: ${K('2 × 2nd ×10ˣ × 2 ÷ 1 . 5 =')} (π is 2nd ×10ˣ).</p>`,
      qc:[{id:'U3A1-07-q4', type:'num', q:'A ball on a string moves in a circle of radius 2.0 m with a period of 1.5 s. Calculate its speed.', answer:8.378, unit:'m s⁻¹',
           diag:[{v:4.189, m:'One revolution is 2πr, not πr.'},{v:18.85, m:'Divide by T: v = 2πr ÷ T.'},{v:1.333, m:'Distance is the circumference, 2πr — not r.'}], explain:'2π × 2.0 ÷ 1.5 = 8.4 m s⁻¹.'}]},
    {type:'contrast', title:'Circular motion: correct or misconception?', exLabel:'Correct', nonLabel:'Misconception',
      examples:[
        {text:topView('ball on a string',{snap:'tangent', snapText:true, alt:'Top view: when the string breaks, the ball moves off along the tangent'}), why:'If the string breaks, the ball flies off along the tangent: with no net force, it keeps its velocity (first law).'},
        {text:'A car on a flat curve needs sideways friction to turn.', why:'Friction provides the net force towards the centre.'}],
      nonexamples:[
        {text:'"A centrifugal force pushes the object outwards."', why:'No such force acts on the object. The net force points inwards.'},
        {text:'"At constant speed in a circle, the net force is zero."', why:'Its direction is changing, so it accelerates; ΣF = mv²/r.'},
        {text:'A free-body diagram with tension, F<sub>g</sub> and an extra "centripetal force".', why:'The centripetal force <i>is</i> the net of tension and F<sub>g</sub>.'}],
      ask:'Correct physics or a misconception?', askOptions:['✓ Correct','✗ Misconception']}
  ],
  worked:[
    {title:'Car on a flat road', svg:topView('car',{force:'F_f'}), prompt:'A 1000 kg car travels at 15 m s⁻¹ around a flat curve of radius 50 m. What force keeps it on the curve, and how big is it?',
     steps:['Which real force points to the centre? Sideways friction from the road on the tyres.','F<sub>net</sub> = mv²/r = 1000 × 15² ÷ 50.','Keys: '+K('1 0 0 0 × 1 5 x² ÷ 5 0 =')],
     answer:'Friction, <b>4.5 × 10³ N</b> towards the centre.'}
  ],
  faded:[
    {title:'Your turn', svg:topView('puck',{force:'T', stringLine:true}), prompt:'A 0.20 kg puck on a string moves in a horizontal circle of radius 0.50 m on frictionless ice at 3.0 m s⁻¹.',
     given:['Tension supplies the net force: T = mv²/r.','= 0.20 × 3.0² ÷ 0.50.'],
     item:{id:'U3A1-07-f1', type:'num', q:'So the tension is…', answer:3.6, unit:'N', diag:[{v:1.2, m:'Square the speed: v² = 9.0.'},{v:0.9, m:'Divide by r, don\'t multiply.'}], explain:'0.20 × 9.0 ÷ 0.50 = 3.6 N.', hint:'Square the 3.0 first.'}}
  ],
  practice:[
    {id:'U3A1-07-p1', type:'num', q:'A 1200 kg car rounds a flat curve of radius 60 m at 12 m s⁻¹. Calculate the sideways friction force.', answer:2880, unit:'N', diag:[{v:240, m:'Square v.'},{v:10368000, m:'Divide by r.'}], explain:'1200 × 144 ÷ 60 = 2.9 × 10³ N.',
     gen:()=>{const m=rnd(800,1800,0), v=rnd(8,25,0), r=rnd(30,150,0);return {q:`A ${m} kg car rounds a flat curve of radius ${r} m at ${v} m s⁻¹. Calculate the sideways friction force.`, answer:m*v*v/r, diag:[{v:m*v/r,m:'Square v.'},{v:m*v*v*r,m:'Divide by r.'}]};}},
    {id:'U3A1-07-p2', type:'mc', diagramOptions:true, wide:true, q:'A car travels anticlockwise around a flat circular track at constant speed (top view). Which diagram shows the net force on it correctly?',
     options:[OPT(topView('car',{fixed:true})), OPT(topView('car',{fdir:0,fixed:true})), OPT(topView('car',{fdir:270,fixed:true})), OPT(topView('car',{noForce:true,fixed:true}))],
     answer:0, explain:'The net force points towards the centre.', fb:{1:'Outwards is the "centrifugal" misconception.',2:'A force against the motion would slow it down; its speed is constant.',3:'It is accelerating (changing direction), so there is a net force.'}},
    {id:'U3A1-07-p3', type:'num', q:'Calculate the centripetal acceleration of a cyclist moving at 12 m s⁻¹ around a circle of radius 30 m.', answer:4.8, unit:'m s⁻²', diag:[{v:0.4, m:'Square v: a = v²/r.'},{v:2.5, m:'a = v²/r, not r/v.'}], explain:'144 ÷ 30 = 4.8 m s⁻².'},
    {id:'U3A1-07-p4', type:'tf', q:'An object in uniform circular motion has a constant velocity.', answer:false, explain:'False: constant speed, changing direction, so changing velocity.'},
    {id:'U3A1-07-p5', type:'mc', q:'What supplies the centripetal force on a car going around a flat curve?', options:['Sideways friction on the tyres','The engine’s driving force','The normal force','A centrifugal force'], answer:0, explain:'On a flat road, friction is the only horizontal force towards the centre.'},
    {id:'U3A1-07-p6', type:'num', q:'A child on a merry-go-round is 3.0 m from the centre and goes round once every 6.0 s. Calculate the child’s speed.', answer:3.1416, unit:'m s⁻¹', diag:[{v:1.5708, m:'Use the full circumference, 2πr.'},{v:0.5, m:'Use the circumference 2πr as the distance.'}], explain:'2π × 3.0 ÷ 6.0 = 3.1 m s⁻¹.'}
  ],
  check:[
    {id:'U3A1-07-c1', type:'num', q:'A 900 kg car rounds a flat curve of radius 45 m at 15 m s⁻¹. Calculate the sideways friction force.', answer:4500, unit:'N', diag:[{v:300, m:'Square v.'},{v:9112500, m:'Divide by r.'}], explain:'900 × 225 ÷ 45 = 4.5 × 10³ N.',
     gen:()=>{const m=rnd(700,1500,0), v=rnd(10,22,0), r=rnd(30,120,0);return {q:`A ${m} kg car rounds a flat curve of radius ${r} m at ${v} m s⁻¹. Calculate the sideways friction force.`, answer:m*v*v/r, diag:[{v:m*v/r,m:'Square v.'},{v:m*v*v*r,m:'Divide by r.'}]};}},
    {id:'U3A1-07-c2', type:'num', q:'The maximum sideways friction on a 1200 kg car is 6000 N. What is the fastest it can take a flat curve of radius 60 m?', answer:17.32, unit:'m s⁻¹', diag:[{v:300, m:'That is v². Take the square root.'},{v:0.0833, m:'Rearrange: v² = Fr/m.'}], explain:'v = √(6000 × 60 ÷ 1200) = √300 = 17 m s⁻¹.'},
    {id:'U3A1-07-c3', type:'mc', q:'A ball on a string moves in a horizontal circle. How many forces act on it (ignoring air resistance)?', options:['Two: tension and F<sub>g</sub>','Three: tension, F<sub>g</sub> and centripetal force','One: the centripetal force','Three: tension, F<sub>g</sub> and centrifugal force'], answer:0, explain:'Only two real forces.'},
    {id:'U3A1-07-c4', type:'mc', diagramOptions:true, wide:true, q:'The string on a whirled ball snaps at the moment shown (top view). Which dashed path does the ball take?',
     options:[OPT(topView('ball',{snap:'tangent',fixed:true})), OPT(topView('ball',{snap:'out',fixed:true})), OPT(topView('ball',{snap:'in',fixed:true})), OPT(topView('ball',{snap:'curve',fixed:true}))],
     answer:0, explain:'No net force → constant velocity along the tangent.', fb:{1:'Nothing pushes it outwards.',2:'With the string gone, nothing pulls it inwards.',3:'With no net force it moves in a straight line, not a curve.'}},
    {id:'U3A1-07-c5', type:'tf', q:'"Centripetal force" is another name for the net force on an object in circular motion.', answer:true, explain:'True: it is not an extra force.'}
  ]
},
/* ============================================================ 8 BANKED TRACKS */
{ id:'U3A1-08', area:'Unit 3 AOS 1 · Circular motion', title:'Banked tracks',
  kk:'Investigate and analyse uniform circular motion in a horizontal plane: a vehicle moving around a banked track',
  pretrain:[
    {term:'Banked track', def:'A curved road or track whose surface is <span class="key">tilted towards the centre</span> of the curve.'},
    {term:'Design speed', def:'The speed at which a vehicle can take a banked curve with <span class="key">no sideways friction</span>.'}
  ],
  teach:[
    {type:'convert', title:'Picture → diagram (view from behind the car)', from:sceneSlope('car',25,'centre of the turn is this way →'), fromCap:'The situation',
      to:fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:65,n:1.1}],{slope:25,centre:0,alt:'Car on a banked track at the design speed: gravity straight down, normal force perpendicular to the banked surface, leaning towards the centre'}), toCap:'At the design speed',
      html:`<p>At the design speed there are only <b>two forces</b>: F<sub>g</sub> straight down and F<sub>N</sub> perpendicular to the banked surface. Because the surface is tilted, F<sub>N</sub> leans <b>towards the centre</b>.</p>`,
      qc:[{id:'U3A1-08-q1', type:'mc', q:'At the design speed, what provides the centripetal force on a car on a banked track?', options:['The horizontal component of F<sub>N</sub>','Sideways friction from the road','All of F<sub>N</sub>, which points to the centre','The vertical component of F<sub>N</sub>'], answer:0, src:'Based on 2024 Sec B Q2b',
           explain:'F<sub>N</sub> is tilted; its horizontal component points to the centre.', fb:{2:'F<sub>N</sub> is tilted — it does not point at the centre. Only its horizontal component does (the 2024 report flagged this error).',1:'At the design speed there is no sideways friction.'}}]},
    {type:'diagram', title:'Deriving the banking equation', svg:fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:65,n:1.25},{l:'F_N sin θ',a:0,n:0.45,c:'teal',dash:true,side:false},{l:'F_N cos θ',a:90,n:1.0,c:'teal',dash:true,dx:-34}],{slope:25,centre:0,centreR:140,alt:'Normal force on a banked car split into F N sin theta, horizontal towards the centre, and F N cos theta, vertical'}),
      caption:'The dashed teal arrows are the components of F<sub>N</sub>.',
      html:`<p>Vertical (no vertical acceleration): <b>F<sub>N</sub> cos θ = mg</b></p>
      <p>Horizontal (towards the centre): <b>F<sub>N</sub> sin θ = mv²/r</b></p>
      <p>Divide the second by the first:</p><p class="eqn">tan θ = v² / (rg)</p>
      <p>Mass cancels, so the design speed is the same for any vehicle.</p>`,
      qc:[{id:'U3A1-08-q2', type:'num', trig:true, q:'Find the banking angle for a curve of radius 50 m with a design speed of 14 m s⁻¹.', answer:21.8, unit:'°',
           diag:[{v:23.58, m:'You used sin⁻¹. The equation is tan θ = v²/(rg).'},{v:1.637, m:'Square the speed: v² = 196.'},{v:0.3805, m:'Your calculator is in radians. Switch to degrees.'}], explain:'tan θ = 196 ÷ (50 × 9.8) = 0.40 → θ = 22°.'}]},
    {type:'watch', title:'What the examiners saw', html:`
      ${pair2(fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:0,n:1.1}],{slope:25,centre:0,box:BX2,alt:'Error: normal force drawn pointing straight at the centre'}), '✗ F<sub>N</sub> pointing at the centre', fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:65,n:1.1}],{slope:25,centre:0,box:BX2}), '✓ F<sub>N</sub> perpendicular to the track')}
      <p>① Saying "F<sub>N</sub> points to the centre" — it doesn't; only its horizontal component does (2024 Q2b).</p>
      <p>② Not converting the radius from <b>km to m</b> (2024 Q2a).</p>
      <p>③ Using <b>sin or cos</b> instead of tan (2024 Q2a, 2025 Q4b).</p>
      <p>④ Forgetting to square v. In 2023 Sec A Q9, one wrong option came from exactly this error.</p>`,
      qc:[{id:'U3A1-08-q3', type:'tf', q:'On a banked track at the design speed, the normal force points directly at the centre of the curve.', answer:false, explain:'False: it is perpendicular to the track surface. Only its horizontal component points to the centre.'}]}
  ],
  worked:[
    {title:'Velodrome angle', prompt:'A velodrome curve has radius 25 m. Cyclists ride it at 11 m s⁻¹ with no sideways friction. Find the banking angle.',
     steps:['No sideways friction → design speed → tan θ = v²/(rg).','tan θ = 11² ÷ (25 × 9.8) = 121 ÷ 245 = 0.494.','θ = tan⁻¹(0.494). Keys: '+K('2nd tan 1 1 x² ÷ ( 2 5 × 9 . 8 ) ) =')],
     answer:'<b>θ = 26°</b>. (Based on 2023 Sec A Q9.)'},
    {title:'Speed for a given angle', prompt:'A test track has radius 1.2 km and is banked at 33°. Find the speed with no sideways friction.',
     steps:['Convert: r = 1.2 × 10³ m.','Rearrange tan θ = v²/(rg): v = √(rg tan θ).','v = √(1200 × 9.8 × tan 33°). Keys: '+K('√ 1 2 0 0 × 9 . 8 × tan 3 3 ) ) =')],
     answer:'<b>v = 87 m s⁻¹</b>. (Based on 2024 Sec B Q2a; using 1.2 instead of 1200 gives 2.8 m s⁻¹.)'}
  ],
  faded:[
    {title:'Your turn', prompt:'A racing track curve has radius 240 m. The design speed is 30 m s⁻¹.',
     given:['tan θ = v²/(rg) = 30² ÷ (240 × 9.8).','= 900 ÷ 2352 = 0.383.'],
     item:{id:'U3A1-08-f1', type:'num', trig:true, q:'So the banking angle θ is…', answer:20.94, unit:'°', diag:[{v:22.5, m:'You used sin⁻¹. Use tan⁻¹.'},{v:0.7308, m:'Square the speed.'},{v:0.3655, m:'Your calculator is in radians. Switch to degrees.'}],
       explain:'tan⁻¹(0.383) = 21°. (Based on 2025 Sec B Q4b.)', hint:'2nd tan gives tan⁻¹.'}}
  ],
  practice:[
    {id:'U3A1-08-p1', type:'num', trig:true, q:'Find the banking angle for a curve of radius 120 m with a design speed of 20 m s⁻¹.', answer:18.79, unit:'°', diag:[{v:19.89, m:'Use tan⁻¹, not sin⁻¹.'},{v:0.9743, m:'Square the speed.'}], explain:'tan⁻¹(400 ÷ 1176) = 19°.',
     gen:()=>{const r=rnd(60,400,0), v=rnd(12,35,0);const x=v*v/(r*G);return {q:`Find the banking angle for a curve of radius ${r} m with a design speed of ${v} m s⁻¹.`, answer:Math.atan(x)*180/Math.PI, diag:[{v:x<1?Math.asin(x)*180/Math.PI:999,m:'Use tan⁻¹, not sin⁻¹.'},{v:Math.atan(v/(r*G))*180/Math.PI,m:'Square the speed.'}]};}},
    {id:'U3A1-08-p2', type:'num', trig:true, q:'A curve of radius 80 m is banked at 15°. Calculate the design speed.', answer:14.49, unit:'m s⁻¹', diag:[{v:27.52, m:'Use tan θ, not cos θ.'},{v:210.1, m:'That is v². Take the square root.'}], explain:'√(80 × 9.8 × tan 15°) = 14 m s⁻¹.'},
    {id:'U3A1-08-p3', type:'mc', q:'Two cars, one twice the mass of the other, take the same banked curve at its design speed. Which needs the larger banking angle?', options:['Neither — mass cancels','The heavier car','The lighter car','It depends on their engines'], answer:0, explain:'tan θ = v²/(rg) has no mass in it.'},
    {id:'U3A1-08-p4', type:'mc', q:'A car takes a banked curve faster than the design speed. What extra force is needed?', options:['Sideways friction down the bank (towards the centre)','Sideways friction up the bank (away from the centre)','A bigger F<sub>g</sub>','None'], answer:0, explain:'Too fast → more centripetal force needed → friction acts down the slope, towards the centre.'},
    {id:'U3A1-08-p5', type:'tf', q:'At the design speed, the vertical component of the normal force balances F<sub>g</sub>.', answer:true, explain:'True: F<sub>N</sub> cos θ = mg.'},
    {id:'U3A1-08-p6', type:'num', trig:true, q:'A track of radius 0.60 km is banked at 30°. Calculate the design speed.', answer:58.27, unit:'m s⁻¹', diag:[{v:1.843, m:'Convert 0.60 km to 600 m.'},{v:54.22, m:'Use tan θ, not sin θ.'}], explain:'√(600 × 9.8 × tan 30°) = 58 m s⁻¹.'},
    {id:'U3A1-08-p7', type:'mc', diagramOptions:true, wide:true, q:'Which free-body diagram shows a car on a banked track at the design speed (centre to the right)?',
     options:[OPT(fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:65,n:1.1}],{slope:25,centre:0,box:BX2})), OPT(fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:90,n:1.1}],{slope:25,centre:0,box:BX2})), OPT(fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:0,n:1.1}],{slope:25,centre:0,box:BX2})), OPT(fbd([{l:'F_g',a:270,n:1},{l:'F_N',a:65,n:1.1},{l:'F_c',a:0,n:0.5,side:false}],{slope:25,centre:0,box:BX2}))],
     answer:0, explain:'Two forces: F<sub>g</sub> down, F<sub>N</sub> perpendicular to the track.', fb:{1:'F<sub>N</sub> is perpendicular to the track, not straight up.',2:'F<sub>N</sub> doesn\'t point at the centre; only its horizontal component does.',3:'The centripetal force is not an extra force.'}}
  ],
  check:[
    {id:'U3A1-08-c1', type:'num', trig:true, q:'Find the banking angle for a curve of radius 200 m and a design speed of 25 m s⁻¹.', answer:17.69, unit:'°', diag:[{v:18.6, m:'Use tan⁻¹, not sin⁻¹.'},{v:0.7308, m:'Square the speed.'}], explain:'tan⁻¹(625 ÷ 1960) = 18°.',
     gen:()=>{const r=rnd(80,350,0), v=rnd(14,32,0);const x=v*v/(r*G);return {q:`Find the banking angle for a curve of radius ${r} m and a design speed of ${v} m s⁻¹.`, answer:Math.atan(x)*180/Math.PI, diag:[{v:x<1?Math.asin(x)*180/Math.PI:999,m:'Use tan⁻¹, not sin⁻¹.'},{v:Math.atan(v/(r*G))*180/Math.PI,m:'Square the speed.'}]};}},
    {id:'U3A1-08-c2', type:'num', trig:true, q:'A track of radius 1.5 km is banked at 20°. Calculate the design speed.', answer:73.15, unit:'m s⁻¹', diag:[{v:2.313, m:'Convert 1.5 km to 1500 m.'},{v:117.5, m:'Use tan θ, not cos θ.'}], explain:'√(1500 × 9.8 × tan 20°) = 73 m s⁻¹.'},
    {id:'U3A1-08-c3', type:'mc', q:'Which equation gives the banking angle at the design speed?', options:['tan θ = v²/(rg)','sin θ = v²/(rg)','cos θ = v²/(rg)','tan θ = v/(rg)'], answer:0, explain:'From F<sub>N</sub> sin θ = mv²/r and F<sub>N</sub> cos θ = mg.'},
    {id:'U3A1-08-c4', type:'mc', q:'Which force points directly towards the centre of the curve for a car at the design speed?', options:['No single force — only a part of F<sub>N</sub>','F<sub>N</sub>','Sideways friction','F<sub>g</sub>'], answer:0, explain:'Only the horizontal component of F<sub>N</sub> points to the centre.'},
    {id:'U3A1-08-c5', type:'tf', q:'The design speed of a banked curve depends on the mass of the vehicle.', answer:false, explain:'False: mass cancels.'}
  ]
},
/* ============================================================ 9 VERTICAL CIRCLES */
{ id:'U3A1-09', area:'Unit 3 AOS 1 · Circular motion', title:'Vertical circles: top and bottom',
  kk:'Investigate and apply theoretically Newton’s second law to circular motion in a vertical plane (forces at the highest and lowest positions only)',
  pretrain:[
    {term:'Vertical circle', def:'Circular motion in an up-and-down plane, such as a ball whirled on a string or a roller-coaster loop. We only analyse the <span class="key">top</span> and the <span class="key">bottom</span>.'},
    {term:'Towards the centre', def:'At the top of the circle, the centre is <span class="key">below</span> the object. At the bottom, the centre is <span class="key">above</span> it.'}
  ],
  teach:[
    {type:'diagram', title:'The two positions', svg:vertCircle(), caption:'Take "towards the centre" as positive. At the top both forces point to the centre; at the bottom only tension does.',
      qc:[{id:'U3A1-09-q1', type:'mc', q:'A ball on a string moves in a vertical circle. Which way does it accelerate at the top and at the bottom?', src:'Based on 2025 Sec A Q2', options:['Down at the top; up at the bottom','Down at both','Up at both','Up at the top; down at the bottom'], answer:0, explain:'Acceleration always points to the centre: down at the top, up at the bottom.'}]},
    {type:'rule', title:'The two equations', html:`
      <p><b>Top</b> (centre below; both forces point down): <span class="eqn" style="display:block">T + mg = mv²/r</span></p>
      <p><b>Bottom</b> (centre above; tension up, gravity down): <span class="eqn" style="display:block">T − mg = mv²/r</span></p>
      <p>So the string tension is always <b>largest at the bottom</b>.</p>`,
      qc:[{id:'U3A1-09-q2', type:'mc', q:'Where is the tension in the string greatest?', options:['At the bottom','At the top','The same everywhere','Halfway up'], answer:0, explain:'At the bottom T = mg + mv²/r.'}]},
    {type:'convert', title:'Picture → diagram: a car over a hump', from:sceneHump(), fromCap:'Over the top of a hump', to:fbd([{l:'F_N',a:90,n:0.55},{l:'F_g',a:270,n:1}],{centre:270,centreR:150,alt:'Car at the top of a hump: normal force up, shorter than gravity down; centre of the circle below'}), toCap:'F<sub>N</sub> shorter than F<sub>g</sub>',
      html:`<p>The car is at the top of a circle, so the centre is <b>below</b>. The net force must point down: <b>F<sub>g</sub> − F<sub>N</sub> = mv²/r</b>. The faster it goes, the smaller F<sub>N</sub> becomes.</p>`,
      qc:[{id:'U3A1-09-q3', type:'num', q:'A 1000 kg car goes over the top of a hump of radius 20 m at 10 m s⁻¹. Calculate the normal force on the car.', answer:4800, unit:'N', diag:[{v:14800, m:'At the top the centre is below: F<sub>g</sub> − F<sub>N</sub> = mv²/r.'},{v:9800, m:'That is F<sub>g</sub>. The car is accelerating towards the centre, so F<sub>N</sub> is less.'}], explain:'F<sub>N</sub> = 9800 − 1000 × 100 ÷ 20 = 4.8 × 10³ N.'}]},
    {type:'diagram', title:'The minimum speed at the top', svg:fbd([{l:'F_g',a:270,n:1}],{centre:270,centreR:150,alt:'Ball at the top of a vertical circle at minimum speed: only gravity, pointing down towards the centre; the string is slack'}),
      caption:'At the minimum speed the string goes slack (T = 0). Gravity alone supplies the centripetal force.',
      html:`<p class="eqn">mg = mv²/r → v = √(gr)</p>`,
      qc:[{id:'U3A1-09-q4', type:'num', q:'A ball moves in a vertical circle of radius 0.80 m. What is its minimum speed at the top?', answer:2.8, unit:'m s⁻¹', diag:[{v:7.84, m:'That is v². Take the square root.'},{v:12.25, m:'v = √(gr), not g/r.'}], explain:'√(9.8 × 0.80) = 2.8 m s⁻¹.'}]}
  ],
  worked:[
    {title:'At the bottom', svg:fbd([{l:'T',a:90,n:1.3},{l:'F_g',a:270,n:0.5}],{centre:90,centreR:150,alt:'Ball at the bottom: tension up, longer than gravity down; centre above'}), prompt:'A 0.50 kg ball moves in a vertical circle of radius 0.80 m. At the bottom its speed is 4.0 m s⁻¹. Find the tension.',
     steps:['Bottom: centre is above. Tension up (towards the centre), F<sub>g</sub> down.','T − mg = mv²/r.','T = 0.50 × 9.8 + 0.50 × 4.0² ÷ 0.80 = 4.9 + 10.'],
     answer:'<b>T = 14.9 N ≈ 15 N</b>.'}
  ],
  faded:[
    {title:'Your turn', svg:fbd([{l:'T',a:270,n:0.5,ox:-5,dx:-10},{l:'F_g',a:270,n:0.5,ox:5,dx:12}],{centre:270,centreR:130,alt:'Ball at the top: tension and gravity both down towards the centre'}), prompt:'The same ball (0.50 kg, r = 0.80 m) passes the top at 4.0 m s⁻¹.',
     given:['Top: centre is below. Tension and F<sub>g</sub> both point down.','T + mg = mv²/r → T = 10 − 4.9.'],
     item:{id:'U3A1-09-f1', type:'num', q:'So the tension at the top is…', answer:5.1, unit:'N', diag:[{v:14.9, m:'At the top, F<sub>g</sub> helps the tension. Subtract mg.'},{v:10, m:'That is mv²/r. Subtract mg.'}], explain:'10 − 4.9 = 5.1 N.', hint:'mv²/r = 10 N'}}
  ],
  practice:[
    {id:'U3A1-09-p1', type:'num', q:'A 0.30 kg ball moves in a vertical circle of radius 0.60 m. At the bottom its speed is 5.0 m s⁻¹. Find the tension.', answer:15.44, unit:'N', diag:[{v:9.56, m:'At the bottom, add mg: T = mg + mv²/r.'},{v:12.5, m:'Add mg as well.'}], explain:'0.30 × 9.8 + 0.30 × 25 ÷ 0.60 = 2.94 + 12.5 = 15 N.',
     gen:()=>{const m=rnd(0.2,0.8,2), r=rnd(0.4,1.2,2), v=rnd(3,7,1);const c=m*v*v/r;return {q:`A ${m} kg ball moves in a vertical circle of radius ${r} m. At the bottom its speed is ${v} m s⁻¹. Find the tension.`, answer:c+m*G, diag:[{v:c-m*G,m:'At the bottom, add mg.'},{v:c,m:'Add mg as well.'}]};}},
    {id:'U3A1-09-p2', type:'mc', diagramOptions:true, q:'A ball on a string is at the <b>top</b> of a vertical circle, moving fast. Which diagram shows the forces on it?',
     options:[OPT(fbd([{l:'T',a:270,n:0.5,ox:-5,dx:-10},{l:'F_g',a:270,n:0.5,ox:5,dx:12}],{centre:270,centreR:130,box:BX3})), OPT(fbd([{l:'T',a:90,n:0.8},{l:'F_g',a:270,n:0.5}],{centre:270,centreR:130,box:BX3})), OPT(fbd([{l:'F_g',a:270,n:0.5,ox:-5,dx:-12},{l:'F_c',a:270,n:0.5,ox:5,dx:12}],{centre:270,centreR:130,box:BX3})), OPT(fbd([{l:'T',a:270,n:0.5,ox:-5,dx:-10},{l:'F_g',a:270,n:0.5,ox:5,dx:12},{l:'F_out',a:90,n:0.6}],{centre:270,centreR:130,box:BX3}))],
     answer:0, explain:'At the top, the string pulls towards the centre (down), and so does gravity.', fb:{1:'A string can only pull towards its other end — the centre, which is below.',2:'The centripetal force is not an extra force; tension is missing.',3:'There is no outward force.'}},
    {id:'U3A1-09-p3', type:'tf', q:'At the top of a vertical circle, the ball’s acceleration is downwards.', answer:true, explain:'True: towards the centre, which is below.'},
    {id:'U3A1-09-p4', type:'mc', q:'At the minimum speed at the top of a vertical circle, which force provides the centripetal force?', options:['F<sub>g</sub> alone','Tension alone','Tension and F<sub>g</sub> equally','Neither — the net force is zero'], answer:0, explain:'T = 0, so mg = mv²/r.'},
    {id:'U3A1-09-p5', type:'num', q:'Calculate the minimum speed at the top of a roller-coaster loop of radius 10 m.', answer:9.9, unit:'m s⁻¹', diag:[{v:98, m:'Take the square root: v = √(gr).'},{v:0.98, m:'v = √(gr), not g/r.'}], explain:'√(9.8 × 10) = 9.9 m s⁻¹.'},
    {id:'U3A1-09-p6', type:'mc', q:'Which equation applies at the bottom of a vertical circle on a string?', options:['T − mg = mv²/r','T + mg = mv²/r','mg − T = mv²/r','T = mv²/r'], answer:0, explain:'Tension (up) towards the centre, gravity away.'}
  ],
  check:[
    {id:'U3A1-09-c1', type:'num', q:'A 0.40 kg ball moves in a vertical circle of radius 0.50 m. At the top its speed is 3.0 m s⁻¹. Find the tension.', answer:3.28, unit:'N', diag:[{v:11.12, m:'At the top, gravity helps: T = mv²/r − mg.'},{v:7.2, m:'Subtract mg.'}], explain:'0.40 × 9 ÷ 0.50 − 3.92 = 7.2 − 3.92 = 3.3 N.',
     gen:()=>{const m=rnd(0.2,0.6,2), r=rnd(0.4,1.0,2), v=rnd(3.5,6,1);const c=m*v*v/r;return {q:`A ${m} kg ball moves in a vertical circle of radius ${r} m. At the top its speed is ${v} m s⁻¹. Find the tension.`, answer:c-m*G, diag:[{v:c+m*G,m:'At the top, subtract mg.'},{v:c,m:'Subtract mg.'}]};}},
    {id:'U3A1-09-c2', type:'num', q:'Calculate the minimum speed at the top of a vertical circle of radius 1.6 m.', answer:3.96, unit:'m s⁻¹', diag:[{v:15.68, m:'Take the square root.'},{v:6.125, m:'v = √(gr).'}], explain:'√(9.8 × 1.6) = 4.0 m s⁻¹.'},
    {id:'U3A1-09-c3', type:'mc', q:'Compared with the top of a vertical circle, the tension at the bottom (same speed) is…', options:['larger by 2mg','the same','smaller by 2mg','larger by mg'], answer:0, explain:'Bottom: mg + mv²/r. Top: mv²/r − mg. Difference: 2mg.'},
    {id:'U3A1-09-c4', type:'mc', stem:fbd([{l:'F_N',a:90,n:0.55},{l:'F_g',a:270,n:1}],{centre:270,centreR:150}), q:'This is a car at the top of a hump. Why is F<sub>N</sub> shorter than F<sub>g</sub>?', options:['The net force must point down, to the centre','The car is slowing down','The road is weaker at the top','Gravity is stronger at the top'], answer:0, explain:'F<sub>g</sub> − F<sub>N</sub> = mv²/r.'},
    {id:'U3A1-09-c5', type:'tf', q:'At the bottom of a vertical circle the acceleration points upwards.', answer:true, explain:'True: towards the centre.'}
  ]
}
];
