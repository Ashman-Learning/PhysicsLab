# Physics Lab — v0.3.0

A daily VCE Physics Units 3&4 app built on the Lab Learning Architecture (17 principles).

**Current content:** Unit 3, Area of Study 1 (18 lessons)
- `lessons.js` — lessons 1–9: units and calculator; free-body diagrams; Newton's laws; connected bodies;
  slopes; uniform circular motion; banked tracks; vertical circles.
- `lessons2.js` — lessons 10–18: constant acceleration and velocity–time graphs; projectiles (horizontal and
  angled launch, air resistance); momentum and impulse; conservation of momentum; work; kinetic and
  gravitational potential energy; springs; elastic and inelastic collisions.

**Files**
- `index.html`, `app.js` — the app (rarely changes)
- `lessons.js`, `lessons2.js` — lesson content and diagrams. `lessons2.js` loads after `lessons.js` and adds to it.
- `sw.js`, `manifest.json`, `icon-*.png` — offline use and home-screen install
- `audit.js` (lessons 1–9) and `audit2.js` (lessons 10–18) — build checks. Run `node audit2.js`: a quick check after
  every card, unique ids, Principle 16 (answer-length clue), and taught-before-tested.

**Adding lessons:** add a new file (for example `lessons3.js`) that pushes to `window.LESSONS`, wrapped in one
function as `lessons2.js` is; add its `<script>` line to `index.html` before `app.js`; add it to `FILES` in `sw.js`;
bump `CONTENT_VERSION` and `CACHE`. Never change or reuse an item id.

**Teacher checks before students use it**
- Physics accuracy of every lesson, diagram and answer (g = 9.8 N kg⁻¹).
- Calculator key positions and behaviour against a real Abacus SX-II MATRIXn.
