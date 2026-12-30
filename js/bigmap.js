// The real map you can push around: one finger moves it, two fingers zoom, and a tap picks a pin. The streets come from OpenStreetMap.
import { html, useState, useRef } from './lib.js';
import { Icon, FaceAt } from './art.js';
import { Streets, Thanks } from './seek.js';

// ---------- where things are: 0 to 1 across the whole world, like the map tiles. s is how many units (100 is the picture) the whole world would be wide
const WORLD = 40075016,
  mx = (p) => (p[1] + 180) / 360,
  my1 = (p) => (1 - Math.asinh(Math.tan((p[0] * Math.PI) / 180)) / Math.PI) / 2,
  back = (x, y) => [(Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI, x * 360 - 180],
  cos = (p) => Math.cos((p[0] * Math.PI) / 180);
const tidy = (v) => ({ x: Math.min(1, Math.max(0, v.x)), y: Math.min(0.97, Math.max(0.03, v.y)), s: Math.min(6e7, Math.max(100, v.s)) });
export const around = (l) => {
  const X = l.map(mx),
    Y = l.map(my1),
    w = Math.max(...X) - Math.min(...X),
    h = Math.max(...Y) - Math.min(...Y),
    x = (Math.max(...X) + Math.min(...X)) / 2,
    y = (Math.max(...Y) + Math.min(...Y)) / 2;
  return tidy({ x, y, s: Math.min(50 / Math.max(w, h, 1e-9), (WORLD * cos(back(x, y))) / 7) }); // not closer than 700 metres across
};
// nobody knows where I am yet: my part of the world, going by the clock of the phone
export const somewhere = () =>
  /Ljubljana|Zagreb|Belgrade|Sarajevo/.test(Intl.DateTimeFormat().resolvedOptions().timeZone)
    ? around([
        [46.7, 13.3],
        [44.6, 16.4],
      ])
    : around([
        [58, -8],
        [37, 28],
      ]);

// pins: { id, p, face?, name?, acc?, dim?, on?, money? }. home is the view to start with and to come back to
export function LiveMap({ home, view: v, set, pins, label, onPick, children }) {
  const [bad, setBad] = useState(false),
    box = useRef(),
    hands = useRef(new Map()),
    tap = useRef(null),
    view = v || home,
    c = back(view.x, view.y),
    m = view.s / (WORLD * cos(c)), // units per metre here
    px = () => (box.current?.clientWidth || 340) / 100,
    zoom = (f) => set(tidy({ ...view, s: view.s * f }));
  const all = pins
      .map((q) => ({ ...q, x: 50 + (mx(q.p) - view.x) * view.s, y: 50 + (my1(q.p) - view.y) * view.s }))
      .filter((q) => q.x > -8 && q.x < 108 && q.y > -8 && q.y < 108),
    faces = all.filter((q) => q.face),
    dots = all.filter((q) => !q.face).sort((a, b) => !!a.on - !!b.on || a.y - b.y);
  // several faces in the same spot stand in a little circle
  const spots = [];
  for (const q of faces) {
    const g = spots.find((z) => Math.hypot(z[0].x - q.x, z[0].y - q.y) < 7);
    g ? g.push(q) : spots.push([q]);
  }
  for (const g of spots)
    g.forEach((q, i) => {
      const a = (i / g.length) * 6.283 - 1.57,
        r = g.length > 1 ? 4.5 + g.length * 1.1 : 0;
      q.X = q.x + Math.cos(a) * r;
      q.Y = q.y + Math.sin(a) * r;
    });
  const down = (e) => {
    if (e.target.closest('button, a')) return;
    hands.current.set(e.pointerId, [e.clientX, e.clientY]);
    tap.current = hands.current.size === 1 ? [e.clientX, e.clientY] : null;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const move = (e) => {
    const h = hands.current,
      was = h.get(e.pointerId);
    if (!was) return;
    const others = [...h].filter(([k]) => k !== e.pointerId).map(([, p]) => p),
      n = h.size,
      p = [e.clientX, e.clientY];
    if (tap.current) {
      if (Math.hypot(p[0] - tap.current[0], p[1] - tap.current[1]) < 7) return; // a finger always shakes a little
      tap.current = null;
    }
    let s = view.s;
    if (others.length) {
      const d0 = Math.hypot(was[0] - others[0][0], was[1] - others[0][1]),
        d1 = Math.hypot(p[0] - others[0][0], p[1] - others[0][1]);
      if (d0 > 10) s *= d1 / d0;
    }
    set(tidy({ x: view.x - (p[0] - was[0]) / n / px() / view.s, y: view.y - (p[1] - was[1]) / n / px() / view.s, s }));
    h.set(e.pointerId, p);
  };
  const up = (e) => {
    hands.current.delete(e.pointerId);
    if (!tap.current || !onPick || e.type !== 'pointerup') return;
    const r = box.current.getBoundingClientRect(),
      X = (tap.current[0] - r.left) / px(),
      Y = (tap.current[1] - r.top) / px(),
      hit = dots.map((q) => ({ q, d: Math.hypot(q.x - X, q.y - 4 - Y) })).sort((a, b) => a.d - b.d)[0];
    tap.current = null;
    if (hit?.d * px() < 26) onPick(hit.q.id);
  };
  const off = (q) => Math.min(76, Math.max(24, q.x)); // a name stays inside the picture
  return html`<div class="game fmap" ref=${box} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up} onWheel=${(e) => {
    e.preventDefault();
    zoom(e.deltaY < 0 ? 1.25 : 0.8);
  }}><svg class="map" viewBox="0 0 100 100" role="img" aria-label=${label}><${Streets} c=${c} k=${m} onBad=${setBad} />
    ${faces.map((q) => html`<circle key=${'a' + q.id} cx=${q.x} cy=${q.y} r=${Math.min(40, Math.max(q.rough ? 6 : 0, (q.acc || 0) * m))} fill=${q.me ? '#2f55e8' : '#ff5a3c'} opacity=".18" />`)}
    ${dots.map((q) => html`<g key=${q.id} transform=${`translate(${q.x} ${q.y}) scale(${q.on ? 1.35 : 1})`}><path d="M0 0C-1-2.500-3.600-4-3.600-6.400a3.600 3.600 0 0 1 7.200 0C3.600-4 1-2.500 0 0z" fill=${q.on ? '#2f55e8' : q.money ? '#1f9d62' : '#ff5a3c'} stroke="#fffaf0" stroke-width=".8" /><circle cy="-6.300" r="1.300" fill="#fffaf0" /></g>`)}
    ${faces.map((q) => html`<g key=${q.id} style=${q.dim ? 'opacity:.7' : ''}><${FaceAt} p=${q.face} x=${q.X} y=${q.Y} r=${q.r || 5.4} /><text x=${q.X} y=${q.Y + (q.r || 5.4) + 5.1} font-size="4.200" font-weight="700" text-anchor="middle" fill="var(--ink)" stroke="var(--land)" stroke-width="1.300" paint-order="stroke">${q.name}</text></g>`)}
    ${dots.filter((q) => q.on).map((q) => html`<text key="on" x=${off(q)} y=${q.y > 90 ? q.y - 14 : q.y + 5} font-size="4.200" font-weight="700" text-anchor="middle" fill="var(--ink)" stroke="var(--land)" stroke-width="1.300" paint-order="stroke">${q.name}</text>`)}</svg><div class="zoom"><button aria-label="Zoom in" onClick=${() => zoom(1.8)}>+</button><button aria-label="Zoom out" onClick=${() => zoom(1 / 1.8)}>−</button><button aria-label="Show everything" onClick=${() => set(null)}><${Icon} n="compass" size=${22} /></button></div>${bad && html`<p class="over">The streets don't load. Is your internet on?</p>`}${children}<${Thanks} /></div>`;
}
