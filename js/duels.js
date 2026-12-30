// The quick games for one phone, see duel.js. np: how many can play, to: points to win, btn: everybody has one big button, half: how far the field goes from the middle
import { html, useState, blip, shuffle, openSheet, closeSheet, Sheet, Seg, plural } from './lib.js';
import { playDuel, COL, SIDE, INK, CREAM, rnd, pickOne, text, disc, box, guy } from './duel.js';

const TAU = Math.PI * 2,
  hyp = Math.hypot,
  alive = (l) => l.filter((b) => !b.dead);
// the last one standing gets the point
const lastOne = (s, l) => {
  const a = alive(l);
  if (a.length === 1) s.point(a[0].p);
  else if (!a.length) s.tie();
};
// balls that turn around until you press, and then shoot forward
const spinners = (s, R, r) =>
  Array.from({ length: s.n }, (_, p) => {
    const a = s.n === 2 ? [Math.PI / 2, -Math.PI / 2][p] : s.n === 3 ? [Math.PI / 2, -2.4, -0.74][p] : [2.36, 0.785, -0.785, -2.36][p];
    return { p, x: 50 + Math.cos(a) * R, y: s.H / 2 + Math.sin(a) * R, vx: 0, vy: 0, a: a + Math.PI, dir: 1, r };
  });
const spin = (b, dt, slow) => {
  if (hyp(b.vx, b.vy) < 25) b.a += b.dir * 3 * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const f = Math.exp(-slow * dt);
  b.vx *= f;
  b.vy *= f;
};
const dash = (b, v) => {
  if (!b || b.dead) return;
  b.vx += Math.cos(b.a) * v;
  b.vy += Math.sin(b.a) * v;
  b.dir = -b.dir;
};
const bump = (a, b, ma = 1, mb = 1, e = 1.8) => {
  const d = hyp(b.x - a.x, b.y - a.y) || 0.01,
    o = a.r + b.r - d;
  if (o <= 0) return;
  const nx = (b.x - a.x) / d,
    ny = (b.y - a.y) / d,
    m = ma + mb,
    v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  a.x -= (nx * o * mb) / m;
  a.y -= (ny * o * mb) / m;
  b.x += (nx * o * ma) / m;
  b.y += (ny * o * ma) / m;
  if (v > 0) return;
  const j = (-e * v) / m;
  a.vx -= j * mb * nx;
  a.vy -= j * mb * ny;
  b.vx += j * ma * nx;
  b.vy += j * ma * ny;
};
const pairs = (l, f) => l.forEach((a, i) => l.slice(i + 1).forEach((b) => f(a, b)));
const field = (s, c, h = s.half, col = '#f8e9c4') => box(c, 3, s.H / 2 - h, 94, h * 2, 4, col, INK, 1.1);
// whose turn it is, for the games with a board
const nextTurn = (s) => (s.g.turn = (s.g.turn + 1) % s.n);
const turnBar = (s, c) =>
  s.at(s.g.turn, (w, h) => {
    const y = (s.half + h) / 2;
    box(c, w / 2 - Math.min(20, w * 0.42), y + 7, Math.min(40, w * 0.84), 8, 4, s.col(s.g.turn));
    text(c, 'Your turn', w / 2, y + 11.3, 4.6, CREAM);
  });
const cell = (s, x, y, cols, rows, size) => {
  const i = Math.floor((x - (50 - (cols * size) / 2)) / size),
    j = Math.floor((y - (s.H / 2 - (rows * size) / 2)) / size);
  return i >= 0 && j >= 0 && i < cols && j < rows ? [i, j] : null;
};
const LINES = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];
const inRow = (at, cols, rows, need) => {
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const v = at(i, j);
      if (v === undefined || v === null) continue;
      for (const [dx, dy] of LINES) {
        const l = Array.from({ length: need }, (_, q) => [i + dx * q, j + dy * q]);
        if (l.every(([x, y]) => x >= 0 && y >= 0 && x < cols && y < rows && at(x, y) === v)) return l;
      }
    }
  return null;
};

// ---------- the kart track: two straights and two bends. off is the lane
const KL = 28,
  KR = 22,
  LAP = 4 * KL + TAU * KR,
  LAPS = 5;
const road = (s, u, off) => {
  const cy = s.H / 2,
    r = KR + off,
    x = ((u % LAP) + LAP) % LAP,
    B = Math.PI * KR;
  if (x < 2 * KL) return { x: 50 + r, y: cy + KL - x, a: -Math.PI / 2 };
  if (x < 2 * KL + B) {
    const a = -(x - 2 * KL) / KR;
    return { x: 50 + Math.cos(a) * r, y: cy - KL + Math.sin(a) * r, a: a - Math.PI / 2, bend: true };
  }
  if (x < 4 * KL + B) return { x: 50 - r, y: cy - KL + (x - 2 * KL - B), a: Math.PI / 2 };
  const a = Math.PI - (x - 4 * KL - B) / KR;
  return { x: 50 + Math.cos(a) * r, y: cy + KL + Math.sin(a) * r, a: a - Math.PI / 2, bend: true };
};
const PICS = ['🍕', '⚽', '🎸', '🚲', '🐶', '🍩', '🚀', '🌵', '🎧', '🍉'];

export const DUELS = [
  {
    k: 'karts',
    e: '🏎️',
    n: 'Karts',
    np: [2, 3, 4],
    to: 2,
    btn: 'Gas',
    hint: 'Hold for gas. Let go in the bends!',
    how: `Hold your button for gas. Too fast in a bend and you spin off. ${LAPS} laps.`,
    init(s) {
      s.half = 61;
      s.g.k = Array.from({ length: s.n }, (_, p) => ({ p, u: 0, v: 0, spin: 0, off: (p - (s.n - 1) / 2) * 5 }));
    },
    step(s, dt) {
      for (const q of s.g.k) {
        if (q.spin > 0) {
          q.spin -= dt;
          continue;
        }
        q.v = s.held[q.p] ? Math.min(82, q.v + 48 * dt) : Math.max(0, q.v - 70 * dt);
        q.u += q.v * dt;
        if (q.v > 50 && road(s, q.u, q.off).bend) {
          q.spin = 1.1;
          q.v = 0;
        }
      }
      const f = [...s.g.k].sort((a, b) => b.u - a.u)[0];
      if (f.u >= LAPS * LAP) s.point(f.p);
    },
    draw(s, c) {
      const cy = s.H / 2,
        way = (r) => {
          c.beginPath();
          c.arc(50, cy - KL, r, Math.PI, 0);
          c.arc(50, cy + KL, r, 0, Math.PI);
          c.closePath();
        };
      const w = s.n * 5 + 3;
      way(KR);
      c.strokeStyle = INK;
      c.lineWidth = w + 1.8;
      c.stroke();
      c.strokeStyle = '#6b6480';
      c.lineWidth = w;
      c.stroke();
      c.setLineDash([2, 2]);
      c.strokeStyle = '#fffaf066';
      c.lineWidth = 0.4;
      for (let i = 1; i < s.n; i++) {
        way(KR + (i - s.n / 2) * 5);
        c.stroke();
      }
      c.setLineDash([]);
      for (let i = 0; i < w; i++) {
        c.fillStyle = i % 2 ? INK : CREAM;
        c.fillRect(50 + KR - w / 2 + i, cy + KL - 1, 1, 1);
        c.fillStyle = i % 2 ? CREAM : INK;
        c.fillRect(50 + KR - w / 2 + i, cy + KL, 1, 1);
      }
      for (const q of s.g.k) {
        const r = road(s, q.u, q.off);
        c.save();
        c.translate(r.x, r.y);
        c.rotate(r.a + (q.spin > 0 ? q.spin * 12 : 0));
        for (const [x, y] of [
          [-2.4, -2],
          [1.2, -2],
          [-2.4, 1.2],
          [1.2, 1.2],
        ])
          box(c, x, y, 1.5, 0.9, 0.2, INK);
        box(c, -3, -1.4, 6, 2.8, 1.1, COL[q.p], q.v > 50 ? '#ffd23f' : INK, 0.5);
        disc(c, -0.3, 0, 0.9, CREAM, INK, 0.3);
        c.restore();
      }
    },
    show: (s, p) => `${Math.min(LAPS, Math.floor(s.g.k[p].u / LAP) + 1)}/${LAPS}`,
  },
  {
    k: 'sumo',
    e: '🤼',
    n: 'Push out',
    np: [2, 3, 4],
    to: 3,
    btn: 'Push',
    hint: 'Tap when you look at them',
    how: 'You turn by yourself. Tap to shoot forward and push the others out of the ring.',
    init(s) {
      s.g.b = spinners(s, 26, 6.5);
      s.g.R = 45;
    },
    step(s, dt) {
      const g = s.g;
      g.R = Math.max(16, 45 - Math.max(0, s.t - 6) * 1.1);
      for (const b of alive(g.b)) spin(b, dt, 1.6);
      pairs(alive(g.b), (a, b) => bump(a, b));
      for (const b of alive(g.b)) if (hyp(b.x - 50, b.y - s.H / 2) > g.R + 1) b.dead = true;
      if (alive(g.b).length < 2) lastOne(s, g.b);
    },
    down: (s, p) => dash(s.g.b[p], 95),
    draw(s, c) {
      disc(c, 50, s.H / 2, s.g.R, '#f8e9c4', INK, 1.4);
      disc(c, 50, s.H / 2, s.g.R * 0.5, '#0000', '#1d183033', 0.8);
      for (const b of s.g.b) {
        c.globalAlpha = b.dead ? 0.25 : 1;
        guy(c, b.x, b.y, b.r, COL[b.p], b.a);
        c.globalAlpha = 1;
      }
    },
  },
  {
    k: 'football',
    e: '⚽',
    n: 'Button football',
    np: [2, 4],
    to: 3,
    teams: true,
    btn: 'Kick',
    hint: 'Tap to run at the ball',
    how: 'You turn by yourself. Tap to run forward and hit the ball into the goal on the other side. With four it is two against two.',
    init(s) {
      const g = s.g;
      s.half = Math.min(62, s.H / 2 - 24);
      g.b = Array.from({ length: s.n }, (_, p) => {
        const low = s.teamOf(p) === 0;
        return {
          p,
          x: s.n === 2 ? 50 : [28, 72, 72, 28][p],
          y: s.H / 2 + (low ? 1 : -1) * s.half * 0.55,
          vx: 0,
          vy: 0,
          a: low ? -1.57 : 1.57,
          dir: p % 2 ? 1 : -1,
          r: 6,
        };
      });
      g.o = { x: 50, y: s.H / 2, vx: rnd(-8, 8), vy: 0, r: 3.8 };
    },
    step(s, dt) {
      const { b: l, o } = s.g,
        T = s.H / 2 - s.half,
        B = s.H / 2 + s.half;
      l.forEach((b) => spin(b, dt, 1.8));
      spin(o, dt, 0.7);
      pairs(l, (a, b) => bump(a, b));
      l.forEach((b) => bump(b, o, 1, 0.35));
      for (const b of [...l, o]) {
        const goal = b === o && Math.abs(b.x - 50) < 17 - b.r;
        if (b.x < 3 + b.r) [b.x, b.vx] = [3 + b.r, Math.abs(b.vx) * 0.8];
        if (b.x > 97 - b.r) [b.x, b.vx] = [97 - b.r, -Math.abs(b.vx) * 0.8];
        if (b.y < T + b.r && !goal) [b.y, b.vy] = [T + b.r, Math.abs(b.vy) * 0.8];
        if (b.y > B - b.r && !goal) [b.y, b.vy] = [B - b.r, -Math.abs(b.vy) * 0.8];
      }
      if (o.y < T) s.point(0, 'Goal for Blue!');
      else if (o.y > B) s.point(1, 'Goal for Red!');
    },
    down: (s, p) => dash(s.g.b[p], 85),
    draw(s, c) {
      const cy = s.H / 2,
        h = s.half;
      for (const y of [cy - h - 5, cy + h - 1]) box(c, 33, y, 34, 6, 1.5, CREAM, INK, 1);
      box(c, 3, cy - h, 94, h * 2, 4, '#7cc47f', INK, 1.1);
      c.strokeStyle = '#fffaf0aa';
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(3.6, cy);
      c.lineTo(96.4, cy);
      c.stroke();
      disc(c, 50, cy, 12, '#0000', '#fffaf0aa', 0.8);
      box(c, 33, cy - h - 0.6, 34, 1.4, 0, CREAM);
      box(c, 33, cy + h - 0.8, 34, 1.4, 0, CREAM);
      for (const b of s.g.b) guy(c, b.x, b.y, b.r, s.col(b.p), b.a);
      const o = s.g.o;
      disc(c, o.x, o.y, o.r, CREAM);
      disc(c, o.x, o.y, o.r * 0.4, INK, null);
    },
  },
  {
    k: 'tanks',
    e: '💥',
    n: 'Tanks',
    np: [2, 3, 4],
    to: 3,
    btn: 'Drive',
    hint: 'Tap: shoot. Hold: drive',
    how: 'You turn by yourself. Every tap shoots, and while you hold you drive forward. Hide behind the walls.',
    init(s) {
      const g = s.g,
        cy = s.H / 2;
      g.b = spinners(s, 36, 4.4);
      g.s = [];
      const w = rnd(9, 15),
        x = rnd(16, 26),
        y = rnd(-6, 6);
      g.w = [
        [50 - 7, cy - 7, 14, 14],
        [x, cy + y - w / 2, 5, w],
        [100 - x - 5, cy - y - w / 2, 5, w],
      ];
    },
    down(s, p) {
      const b = s.g.b[p];
      if (b.dead || s.t < (b.next || 0)) return;
      b.next = s.t + 0.55;
      s.g.s.push({ p, x: b.x + Math.cos(b.a) * 6, y: b.y + Math.sin(b.a) * 6, vx: Math.cos(b.a) * 70, vy: Math.sin(b.a) * 70 });
    },
    step(s, dt) {
      const g = s.g,
        T = s.H / 2 - s.half,
        B = s.H / 2 + s.half;
      for (const b of alive(g.b)) {
        if (s.held[b.p]) {
          b.x += Math.cos(b.a) * 25 * dt;
          b.y += Math.sin(b.a) * 25 * dt;
        } else b.a += 2.4 * dt;
        for (const [x, y, w, h] of g.w) {
          const nx = Math.max(x, Math.min(b.x, x + w)),
            ny = Math.max(y, Math.min(b.y, y + h)),
            d = hyp(b.x - nx, b.y - ny);
          if (d < b.r && d > 0) {
            b.x = nx + ((b.x - nx) / d) * b.r;
            b.y = ny + ((b.y - ny) / d) * b.r;
          }
        }
        b.x = Math.min(97 - b.r, Math.max(3 + b.r, b.x));
        b.y = Math.min(B - b.r, Math.max(T + b.r, b.y));
      }
      pairs(alive(g.b), (a, b) => bump({ ...a, vx: 0, vy: 0 }, b));
      g.s = g.s.filter((o) => {
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        if (o.x < 4 || o.x > 96 || o.y < T + 1 || o.y > B - 1 || g.w.some(([x, y, w, h]) => o.x > x && o.x < x + w && o.y > y && o.y < y + h))
          return false;
        const hit = alive(g.b).find((b) => b.p !== o.p && hyp(b.x - o.x, b.y - o.y) < b.r + 1);
        if (hit) hit.dead = true;
        return !hit;
      });
      if (alive(g.b).length < 2) lastOne(s, g.b);
    },
    draw(s, c) {
      field(s, c);
      for (const [x, y, w, h] of s.g.w) box(c, x, y, w, h, 1.5, '#c9a15a', INK, 0.9);
      for (const b of s.g.b) {
        c.save();
        c.globalAlpha = b.dead ? 0.2 : 1;
        c.translate(b.x, b.y);
        c.rotate(b.a);
        box(c, -4.6, -4.6, 9.2, 2.4, 0.8, INK);
        box(c, -4.6, 2.2, 9.2, 2.4, 0.8, INK);
        box(c, -4, -3.2, 8, 6.4, 1.4, COL[b.p], INK, 0.7);
        box(c, 0, -0.9, 7, 1.8, 0.6, CREAM, INK, 0.6);
        disc(c, 0, 0, 2.1, CREAM, INK, 0.6);
        c.restore();
      }
      for (const o of s.g.s) disc(c, o.x, o.y, 1.2, COL[o.p], INK, 0.4);
    },
  },
  {
    k: 'trails',
    e: '🐍',
    n: 'Snakes',
    np: [2, 3, 4],
    to: 3,
    quiet: true,
    hint: 'Hold left or right to turn',
    how: 'Hold the left or the right half of your side to turn. Hit a wall or anybody’s trail, your own too, and you are out.',
    init(s) {
      s.g.b = spinners(s, 34, 1.3).map((b) => ({ ...b, a: b.a + rnd(-0.6, 0.6), l: [[b.x, b.y]], turn: 0, gap: rnd(2, 4) }));
    },
    down(s, p, x, y, [lx]) {
      s.g.b[p].turn = lx < s.seat[p].w / 2 ? -1 : 1;
    },
    step(s, dt) {
      const l = s.g.b;
      for (const b of alive(l)) {
        if (s.held[b.p]) b.a += b.turn * 2.7 * dt;
        b.x += Math.cos(b.a) * 19 * dt;
        b.y += Math.sin(b.a) * 19 * dt;
        b.gap -= dt;
        const e = b.l.at(-1);
        if (b.gap < 0) {
          if (e) b.l.push(null); // a hole to slip through
          if (b.gap < -0.28) b.gap = rnd(2, 4);
        } else if (!e || hyp(e[0] - b.x, e[1] - b.y) > 0.9) b.l.push([b.x, b.y]);
      }
      const dead = alive(l).filter(
        (b) =>
          b.x < 4.3 ||
          b.x > 95.7 ||
          Math.abs(b.y - s.H / 2) > s.half - 1.3 ||
          l.some((o) => {
            const end = o === b ? o.l.length - 7 : o.l.length;
            for (let i = 0; i < end; i++) if (o.l[i] && hyp(o.l[i][0] - b.x, o.l[i][1] - b.y) < 2) return true;
            return false;
          }),
      );
      for (const b of dead) b.dead = true;
      if (alive(l).length < 2) lastOne(s, l);
    },
    draw(s, c) {
      field(s, c, s.half, '#2a2340');
      c.lineCap = c.lineJoin = 'round';
      for (const b of s.g.b) {
        c.strokeStyle = ['#7f9bff', '#ff7b61', '#4fd6b8', '#c9a4ff'][b.p];
        c.globalAlpha = b.dead ? 0.55 : 1;
        c.lineWidth = 2.2;
        c.beginPath();
        let on = false;
        for (const q of b.l) {
          if (!q) on = false;
          else if (on) c.lineTo(...q);
          else {
            c.moveTo(...q);
            c.lineTo(q[0] + 0.01, q[1]);
            on = true;
          }
        }
        c.stroke();
        guy(c, b.x, b.y, 2.2, COL[b.p], b.a);
        c.globalAlpha = 1;
      }
      s.seat.forEach((_, p) =>
        s.at(p, (w, h) => {
          const y = (s.half + h) / 2,
            r = Math.min(9, (h - s.half) / 2 - 2),
            on = s.held[p] && s.g.b[p].turn;
          for (const d of [-1, 1]) {
            const x = w / 2 + d * w * 0.3;
            disc(c, x, y, r, on === d ? INK : COL[p], INK, 0.9);
            c.beginPath();
            c.moveTo(x + d * r * 0.45, y);
            c.lineTo(x - d * r * 0.25, y - r * 0.45);
            c.lineTo(x - d * r * 0.25, y + r * 0.45);
            c.fillStyle = CREAM;
            c.fill();
          }
          text(c, s.score[p], w / 2, y + 0.8, 8, COL[p]);
        }),
      );
    },
  },
  {
    k: 'pong',
    e: '🏓',
    n: 'Ping pong',
    np: [2],
    to: 5,
    quiet: true,
    hint: 'Slide your finger left and right',
    how: 'Slide your finger to move your bat. The ball gets faster every time.',
    init(s) {
      const d = s.won === 0 ? -1 : s.won === 1 ? 1 : pickOne([-1, 1]);
      s.half = s.H / 2 - 14;
      s.g.x = s.g.x || [50, 50];
      s.g.o = { x: 50, y: s.H / 2, vx: rnd(-22, 22), vy: d * 58, r: 2.6 };
    },
    move(s, p, x) {
      s.g.x[p] = Math.min(88, Math.max(12, x));
    },
    step(s, dt) {
      const o = s.g.o;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (o.x < o.r + 1) [o.x, o.vx] = [o.r + 1, Math.abs(o.vx)];
      if (o.x > 99 - o.r) [o.x, o.vx] = [99 - o.r, -Math.abs(o.vx)];
      for (const p of [0, 1]) {
        const d = p ? -1 : 1,
          y = (o.y - s.H / 2) * d,
          dx = o.x - s.g.x[p];
        if (o.vy * d > 0 && y > s.half - 3 && y < s.half + 4 && Math.abs(dx) < 12.5) {
          const v = Math.min(150, hyp(o.vx, o.vy) * 1.06);
          o.vx = v * 0.8 * (dx / 12.5);
          o.vy = -d * Math.sqrt(v * v - o.vx * o.vx);
          blip();
        }
        if (y > s.H / 2 + 3) s.point(1 - p);
      }
    },
    draw(s, c) {
      const cy = s.H / 2;
      c.setLineDash([3, 3]);
      c.strokeStyle = '#1d183055';
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(0, cy);
      c.lineTo(100, cy);
      c.stroke();
      c.setLineDash([]);
      for (const p of [0, 1]) {
        s.at(p, () => text(c, s.score[p], 50, 26, 22, COL[p] + '66'));
        box(c, s.g.x[p] - 11, cy + (p ? -1 : 1) * (s.half + 1.6) - 1.6, 22, 3.2, 1.6, COL[p], INK, 0.8);
      }
      disc(c, s.g.o.x, s.g.o.y, s.g.o.r, CREAM);
    },
  },
  {
    k: 'hockey',
    e: '🥅',
    n: 'Air hockey',
    np: [2],
    to: 5,
    quiet: true,
    hint: 'Drag your round bat',
    how: 'Drag your round bat with a finger and hit the puck into the other goal.',
    init(s) {
      const h = s.H / 2;
      s.half = h - 5;
      s.g.b = [0, 1].map((p) => ({ x: 50, y: h + (p ? -1 : 1) * h * 0.6, vx: 0, vy: 0, r: 7 }));
      s.g.to = s.g.b.map((b) => [b.x, b.y]);
      s.g.o = { x: 50, y: h + (s.won === 0 ? -12 : s.won === 1 ? 12 : 0), vx: 0, vy: 0, r: 4.6 };
    },
    move(s, p, x, y) {
      const d = p ? -1 : 1,
        h = s.H / 2;
      s.g.to[p] = [Math.min(90, Math.max(10, x)), h + d * Math.min(s.half - 7.5, Math.max(4, (y - h) * d))];
    },
    step(s, dt) {
      const { b: l, o, to } = s.g,
        h = s.H / 2;
      l.forEach((b, p) => {
        const dx = to[p][0] - b.x,
          dy = to[p][1] - b.y,
          d = hyp(dx, dy),
          q = d ? Math.min(1, (300 * dt) / d) : 0;
        b.x += dx * q;
        b.y += dy * q;
        b.vx = (dx * q) / dt;
        b.vy = (dy * q) / dt;
        const nx = o.x - b.x,
          ny = o.y - b.y,
          e = hyp(nx, ny) || 0.01;
        if (e < b.r + o.r) {
          const ux = nx / e,
            uy = ny / e,
            v = (o.vx - b.vx) * ux + (o.vy - b.vy) * uy;
          o.x = b.x + ux * (b.r + o.r);
          o.y = b.y + uy * (b.r + o.r);
          if (v < 0) {
            o.vx -= 1.8 * v * ux;
            o.vy -= 1.8 * v * uy;
          }
        }
      });
      const v = hyp(o.vx, o.vy),
        f = Math.exp(-0.35 * dt) * Math.min(1, 165 / (v || 1));
      o.vx *= f;
      o.vy *= f;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      const goal = Math.abs(o.x - 50) < 18 - o.r * 0.5;
      if (o.x < 3 + o.r) [o.x, o.vx] = [3 + o.r, Math.abs(o.vx) * 0.9];
      if (o.x > 97 - o.r) [o.x, o.vx] = [97 - o.r, -Math.abs(o.vx) * 0.9];
      if (!goal && o.y < h - s.half + o.r) [o.y, o.vy] = [h - s.half + o.r, Math.abs(o.vy) * 0.9];
      if (!goal && o.y > h + s.half - o.r) [o.y, o.vy] = [h + s.half - o.r, -Math.abs(o.vy) * 0.9];
      if (o.y < h - s.half - 1) s.point(0, 'Goal for Blue!');
      else if (o.y > h + s.half + 1) s.point(1, 'Goal for Red!');
    },
    draw(s, c) {
      const h = s.H / 2;
      field(s, c, s.half, CREAM);
      c.fillStyle = INK;
      c.fillRect(3, h - 0.4, 94, 0.8);
      disc(c, 50, h, 13, '#0000', INK, 0.8);
      box(c, 32, h - s.half - 1.4, 36, 2.8, 1, COL[1]);
      box(c, 32, h + s.half - 1.4, 36, 2.8, 1, COL[0]);
      for (const p of [0, 1]) s.at(p, () => text(c, s.score[p], 86, 12, 14, COL[p] + '88'));
      disc(c, s.g.o.x, s.g.o.y, s.g.o.r, INK, null);
      s.g.b.forEach((b, p) => {
        disc(c, b.x, b.y, b.r, COL[p]);
        disc(c, b.x, b.y, b.r * 0.45, CREAM, INK, 0.6);
      });
    },
  },
  {
    k: 'jump',
    e: '🌵',
    n: 'Jump',
    np: [2, 3, 4],
    to: 3,
    quiet: true,
    hint: 'Tap to jump',
    how: 'Tap your side to jump over the cactuses. It gets faster. The last one still running wins.',
    init(s) {
      s.g.b = Array.from({ length: s.n }, (_, p) => ({ p, y: 0, v: 0 }));
      s.g.d = 0;
      s.g.o = [];
      for (let d = 95, i = 0; i < 200; i++) {
        s.g.o.push(d);
        d += rnd(44, 80) + i * 0.8;
      }
    },
    down(s, p) {
      const b = s.g.b[p];
      if (!b.dead && b.y <= 0.5) b.v = 80;
    },
    step(s, dt) {
      const g = s.g;
      g.d += (42 + s.t * 1.7) * dt;
      for (const b of alive(g.b)) {
        b.y = Math.max(0, b.y + b.v * dt);
        b.v = b.y > 0 ? b.v - 235 * dt : 0;
        if (g.o.some((o) => Math.abs(o - g.d - 12) < 4.2 && b.y < 6.5)) {
          b.dead = true;
          b.at = g.d;
        }
      }
      if (alive(g.b).length < 2) lastOne(s, g.b);
    },
    draw(s, c) {
      s.seat.forEach((_, p) =>
        s.at(p, (w, h) => {
          const b = s.g.b[p],
            y = h * 0.62,
            d = b.dead ? b.at : s.g.d;
          c.save();
          c.beginPath();
          c.rect(0, 0, w, h);
          c.clip();
          text(c, s.score[p], w / 2, h * 0.22, 14, COL[p] + '88');
          box(c, -2, y, w + 4, h, 0, '#ecd49b', INK, 0.9);
          for (const o of s.g.o) {
            const x = o - d;
            if (x < -6 || x > w + 6) continue;
            c.lineCap = 'round';
            c.strokeStyle = '#2f8f5b';
            c.lineWidth = 2.6;
            c.beginPath();
            c.moveTo(x, y - 0.6);
            c.lineTo(x, y - 7);
            c.moveTo(x - 2.6, y - 5.4);
            c.lineTo(x - 2.6, y - 3.6);
            c.lineTo(x, y - 3);
            c.lineTo(x + 2.6, y - 4.4);
            c.lineTo(x + 2.6, y - 6);
            c.stroke();
          }
          c.globalAlpha = b.dead ? 0.35 : 1;
          guy(c, 12, y - 4.6 - b.y, 4.2, COL[p], 0);
          c.restore();
        }),
      );
    },
  },
  {
    k: 'taps',
    e: '👆',
    n: 'Tap race',
    np: [2, 3, 4],
    to: 2,
    quiet: true,
    hint: 'Tap as fast as you can',
    how: 'Tap your side as fast as you can. Fill it up first and you win.',
    init(s) {
      s.g.c = Array(s.n).fill(0);
    },
    down(s, p) {
      if (++s.g.c[p] >= 40) s.point(p);
    },
    draw(s, c) {
      s.seat.forEach((_, p) =>
        s.at(p, (w, h) => {
          const q = (h * s.g.c[p]) / 40;
          c.fillStyle = COL[p];
          c.fillRect(0, h - q, w, q);
          text(c, s.g.c[p], w / 2, h * 0.52, 20, INK);
          text(c, `${plural(s.score[p], 'win')}`, w / 2, h * 0.7, 5, INK);
        }),
      );
    },
  },
  {
    k: 'fast',
    e: '⚡',
    n: 'Too slow',
    np: [2, 3, 4],
    to: 3,
    quiet: true,
    hint: 'Tap when it says NOW',
    how: 'Wait until it says NOW, then tap first. Tap too early and you are out for that round.',
    init(s) {
      s.g.at = rnd(1.4, 5);
      s.g.out = Array(s.n).fill(false);
    },
    down(s, p) {
      if (s.g.out[p]) return;
      if (s.t >= s.g.at) return s.point(p, `${SIDE[p]}: ${Math.round((s.t - s.g.at) * 1000)} ms`);
      s.g.out[p] = true;
      const l = s.g.out.map((x, i) => (x ? -1 : i)).filter((x) => x >= 0);
      if (l.length === 1) s.point(l[0], 'Too early!');
    },
    draw(s, c) {
      const now = s.phase !== 'count' && s.t >= s.g.at;
      s.seat.forEach((_, p) =>
        s.at(p, (w, h) => {
          c.fillStyle = s.g.out[p] ? '#8f88a0' : now ? '#ffd23f' : COL[p];
          c.fillRect(0, 0, w, h);
          text(c, s.g.out[p] ? 'Too early' : now ? 'NOW!' : 'Wait…', w / 2, h * 0.5, w / 7, now && !s.g.out[p] ? INK : CREAM);
          text(c, s.score[p], w / 2, h * 0.75, 10, now && !s.g.out[p] ? INK : CREAM);
        }),
      );
    },
  },
  {
    k: 'seconds',
    e: '⏱️',
    n: 'Feel the time',
    np: [2, 3, 4],
    to: 3,
    quiet: true,
    hint: 'Count in your head',
    how: 'The clock disappears. Tap when you think the time is up. The closest one wins.',
    init(s) {
      s.g.goal = 4 + Math.floor(Math.random() * 6);
      s.g.r = Array(s.n).fill(null);
    },
    down(s, p) {
      if (s.g.r[p] === null) s.g.r[p] = s.t;
    },
    step(s) {
      const { r, goal } = s.g;
      if (r.some((x) => x === null) && s.t < goal * 2) return;
      const off = r.map((x) => (x === null ? 99 : Math.abs(x - goal))),
        best = Math.min(...off);
      if (best === 99) s.tie();
      else {
        const p = off.indexOf(best);
        s.point(p, `${SIDE[p]}: ${r[p].toFixed(2)} s`);
        s.left = 2.8;
      }
    },
    draw(s, c) {
      s.seat.forEach((_, p) =>
        s.at(p, (w, h) => {
          const r = s.g.r[p],
            end = s.phase === 'round';
          text(c, `Stop at ${s.g.goal} seconds`, w / 2, h * 0.45, w / 13);
          text(c, end && r !== null ? r.toFixed(2) : r !== null ? '✓' : s.t < 1.5 ? s.t.toFixed(1) : '?', w / 2, h * 0.63, w / 5, COL[p]);
          text(c, plural(s.score[p], 'point'), w / 2, h * 0.82, 5);
        }),
      );
    },
  },
  {
    k: 'sums',
    e: '🧮',
    n: 'Quick sums',
    np: [2, 3, 4],
    to: 5,
    quiet: true,
    hint: 'Tap the right answer first',
    how: 'Everybody sees the same sum. The first right answer gets the point. A wrong one and you wait for the next.',
    init(s) {
      const op = pickOne(['+', '−', '×']),
        a = op === '×' ? Math.round(rnd(2, 10)) : Math.round(rnd(8, 50)),
        b = op === '×' ? Math.round(rnd(3, 10)) : Math.round(rnd(3, Math.min(a - 1, 40))),
        r = op === '+' ? a + b : op === '−' ? a - b : a * b,
        no = shuffle([r - 10, r + 10, r - 1, r + 1, r + 2, r - 2].filter((x) => x >= 0)).slice(0, 2);
      Object.assign(s.g, { q: `${a} ${op} ${b}`, r, l: shuffle([r, ...no]), out: Array(s.n).fill(false) });
    },
    down(s, p, x, y, [lx, ly]) {
      const { w, h } = s.seat[p],
        g = s.g;
      if (g.out[p] || ly < h * 0.45 || ly > h * 0.8) return;
      if (g.l[Math.min(2, Math.max(0, Math.floor((lx / w) * 3)))] === g.r) return s.point(p, `${SIDE[p]}: ${g.q} = ${g.r}`);
      g.out[p] = true;
      if (g.out.every(Boolean)) s.tie(`${g.q} = ${g.r}`);
    },
    draw(s, c) {
      s.seat.forEach((_, p) =>
        s.at(p, (w, h) => {
          text(c, s.phase === 'count' ? '' : s.g.q, w / 2, h * 0.36, w / 6);
          s.g.l.forEach((x, i) => {
            const u = w / 3;
            box(c, i * u + 1.5, h * 0.48, u - 3, h * 0.26, 3, s.g.out[p] ? '#b9b3c4' : COL[p], INK, 0.9);
            text(c, s.phase === 'count' ? '?' : x, i * u + u / 2, h * 0.615, u * 0.42, CREAM);
          });
          text(c, plural(s.score[p], 'point'), w / 2, h * 0.86, 5);
        }),
      );
    },
  },
  {
    k: 'xo',
    e: '❌',
    n: 'Three in a row',
    np: [2],
    to: 3,
    hint: 'Three in a row wins',
    how: 'Take turns. Three of yours in a row wins the round.',
    init(s) {
      s.g.b = Array(9).fill(null);
      s.g.turn = s.round % 2;
    },
    down(s, _, x, y) {
      const q = cell(s, x, y, 3, 3, 30),
        g = s.g;
      if (!q || g.b[q[1] * 3 + q[0]] !== null) return;
      g.b[q[1] * 3 + q[0]] = g.turn;
      blip();
      g.line = inRow((i, j) => g.b[j * 3 + i], 3, 3, 3);
      if (g.line) s.point(g.turn);
      else if (g.b.every((v) => v !== null)) s.tie('A draw');
      else nextTurn(s);
    },
    draw(s, c) {
      const y0 = s.H / 2 - 45;
      field(s, c);
      c.strokeStyle = INK;
      c.lineWidth = 1.4;
      c.lineCap = 'round';
      c.beginPath();
      for (const q of [30, 60]) {
        c.moveTo(5 + q, y0 + 4);
        c.lineTo(5 + q, y0 + 86);
        c.moveTo(9, y0 + q);
        c.lineTo(91, y0 + q);
      }
      c.stroke();
      s.g.b.forEach((v, i) => {
        if (v === null) return;
        const x = 20 + (i % 3) * 30,
          y = y0 + 15 + Math.floor(i / 3) * 30,
          on = s.g.line?.some(([a, b]) => b * 3 + a === i);
        c.strokeStyle = COL[v];
        c.lineWidth = on ? 6 : 4;
        c.beginPath();
        if (v) c.arc(x, y, 8.5, 0, 7);
        else {
          c.moveTo(x - 8, y - 8);
          c.lineTo(x + 8, y + 8);
          c.moveTo(x + 8, y - 8);
          c.lineTo(x - 8, y + 8);
        }
        c.stroke();
      });
      if (s.phase === 'go') turnBar(s, c);
    },
  },
  {
    k: 'four',
    e: '🔴',
    n: 'Four in a row',
    np: [2],
    to: 2,
    hint: 'Tap a column to drop',
    how: 'Tap a column to drop your piece. It falls towards Blue. Four in a row wins, slanted ones too.',
    init(s) {
      s.half = 43;
      s.g.b = Array(42).fill(null);
      s.g.turn = s.round % 2;
      s.g.fall = null;
    },
    down(s, _, x, y) {
      const g = s.g,
        q = cell(s, x, y, 7, 6, 13);
      if (!q) return;
      let j = 5;
      while (j >= 0 && g.b[j * 7 + q[0]] !== null) j--;
      if (j < 0) return;
      g.b[j * 7 + q[0]] = g.turn;
      g.fall = { i: j * 7 + q[0], t: s.t };
      blip();
      g.line = inRow((a, b) => g.b[b * 7 + a], 7, 6, 4);
      if (g.line) s.point(g.turn);
      else if (g.b.every((v) => v !== null)) s.tie('A draw');
      else nextTurn(s);
    },
    draw(s, c) {
      const y0 = s.H / 2 - 39;
      box(c, 3, y0 - 3, 94, 84, 4, '#3c3a78', INK, 1.1);
      s.g.b.forEach((v, i) => {
        const x = 4.5 + 6.5 + (i % 7) * 13,
          y = y0 + 6.5 + Math.floor(i / 7) * 13,
          on = s.g.line?.some(([a, b]) => b * 7 + a === i);
        disc(c, x, y, 5.2, '#2a2340', null);
        if (v === null) return;
        const f = s.g.fall,
          d = f?.i === i && s.phase === 'go' ? Math.max(0, 1 - (s.t - f.t) / 0.22) : 0;
        disc(c, x, y - (y - y0) * d * d, 5.2, ['#5b7cff', COL[1]][v], on ? '#ffd23f' : INK, on ? 1.8 : 0.6);
      });
      if (s.phase === 'go') turnBar(s, c);
    },
  },
  {
    k: 'boxes',
    e: '🟦',
    n: 'Dots and boxes',
    np: [2, 3, 4],
    to: 1,
    hint: 'Close a box and go again',
    how: 'Take turns to draw a line between two dots. Close a box and it is yours, and you go again. Most boxes win.',
    init(s) {
      Object.assign(s.g, { e: {}, own: {}, turn: Math.floor(Math.random() * s.n) });
    },
    down(s, _, x, y) {
      const g = s.g,
        U = 20,
        X = (x - 10) / U,
        Y = (y - (s.H / 2 - 40)) / U;
      let best = null;
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 5; j++)
          for (const t of ['h', 'v']) {
            if ((t === 'h' ? i : j) > 3 || g.e[t + i + j] !== undefined) continue;
            const d = hyp(X - i - (t === 'h' ? 0.5 : 0), Y - j - (t === 'v' ? 0.5 : 0));
            if (d < 0.5 && (!best || d < best.d)) best = { d, k: t + i + j };
          }
      if (!best) return;
      g.e[best.k] = g.turn;
      blip();
      let got = 0;
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++)
          if (
            g.own['' + i + j] === undefined &&
            ['h' + i + j, 'h' + i + (j + 1), 'v' + i + j, 'v' + (i + 1) + j].every((k) => g.e[k] !== undefined)
          ) {
            g.own['' + i + j] = g.turn;
            got++;
          }
      if (Object.keys(g.own).length === 16) most(s, Object.values(g.own));
      else if (!got) nextTurn(s);
    },
    draw(s, c) {
      const y0 = s.H / 2 - 40,
        at = (i, j) => [10 + i * 20, y0 + j * 20];
      field(s, c);
      for (const [k, p] of Object.entries(s.g.own)) {
        const [x, y] = at(+k[0], +k[1]);
        box(c, x + 1, y + 1, 18, 18, 2, COL[p] + '88');
        guy(c, x + 10, y + 10, 5, COL[p], s.seat[p].top ? 1.57 : -1.57);
      }
      c.lineCap = 'round';
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 5; j++)
          for (const t of ['h', 'v']) {
            if ((t === 'h' ? i : j) > 3) continue;
            const p = s.g.e[t + i + j],
              [x, y] = at(i, j);
            c.strokeStyle = p === undefined ? '#1d183022' : COL[p];
            c.lineWidth = p === undefined ? 1 : 2.6;
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x + (t === 'h' ? 20 : 0), y + (t === 'v' ? 20 : 0));
            c.stroke();
          }
      for (let i = 0; i < 25; i++) disc(c, ...at(i % 5, Math.floor(i / 5)), 1.9, INK, null);
      if (s.phase === 'go') turnBar(s, c);
    },
    show: (s, p) => Object.values(s.g.own).filter((x) => x === p).length,
  },
  {
    k: 'pairs',
    e: '🃏',
    n: 'Pairs',
    np: [2, 3, 4],
    to: 1,
    hint: 'Find two the same',
    how: 'Take turns to open two cards. Two the same are yours, and you go again. Most pairs win.',
    init(s) {
      Object.assign(s.g, { l: shuffle([...PICS, ...PICS]), open: [], own: {}, turn: Math.floor(Math.random() * s.n), back: 0 });
    },
    down(s, _, x, y) {
      const g = s.g,
        q = cell(s, x, y, 4, 5, 18.4);
      if (!q || g.back > 0) return;
      const i = q[1] * 4 + q[0];
      if (g.own[i] !== undefined || g.open.includes(i)) return;
      g.open.push(i);
      blip();
      if (g.open.length < 2) return;
      if (g.l[g.open[0]] === g.l[g.open[1]]) {
        for (const o of g.open) g.own[o] = g.turn;
        g.open = [];
        if (Object.keys(g.own).length === 20) most(s, Object.values(g.own));
      } else g.back = 1.1;
    },
    step(s, dt) {
      const g = s.g;
      if (g.back > 0 && (g.back -= dt) <= 0) {
        g.open = [];
        nextTurn(s);
      }
    },
    draw(s, c) {
      const up = !s.seat[s.g.turn].top;
      field(s, c);
      s.g.l.forEach((e, i) => {
        const x = 50 - 36.8 + (i % 4) * 18.4 + 9.2,
          y = s.H / 2 - 46 + Math.floor(i / 4) * 18.4 + 9.2,
          p = s.g.own[i],
          open = p !== undefined || s.g.open.includes(i);
        box(c, x - 8, y - 8, 16, 16, 3, open ? CREAM : '#3c3a78', p !== undefined ? COL[p] : INK, p !== undefined ? 1.8 : 0.9);
        if (!open) return text(c, '?', x, y + 0.6, 8, '#ffd23f');
        c.save();
        c.globalAlpha = p !== undefined ? 0.55 : 1;
        c.translate(x, y);
        if (!up) c.rotate(Math.PI);
        text(c, e, 0, 0.8, 10);
        c.restore();
      });
      if (s.phase === 'go') turnBar(s, c);
    },
    show: (s, p) => Object.values(s.g.own).filter((x) => x === p).length / 2,
  },
];
// who has the most? Nobody, when two have the same
function most(s, l) {
  const c = Array.from({ length: s.n }, (_, p) => l.filter((x) => x === p).length),
    m = Math.max(...c);
  c.filter((x) => x === m).length > 1 ? s.tie("It's a draw") : s.point(c.indexOf(m));
}

// ---------- choosing one
let players = 2;
const start = (G, n) => {
  closeSheet();
  playDuel(G, n, { onNext: () => surprise(n, G) });
};
const surprise = (n, not) => start(pickOne(DUELS.filter((x) => x.np.includes(n) && x !== not)), n);
function Setup({ G, n: n0 }) {
  const [n, set] = useState(G.np.includes(n0) ? n0 : G.np[0]);
  return html`<${Sheet} title=${`${G.e} ${G.n}`}><p>${G.how}</p>${
    G.np.length > 1
      ? html`<div class="stack tight"><b>How many players?</b><${Seg} label="How many players?" value=${n} onChange=${(x) => {
          blip();
          set(x);
          players = x;
        }} options=${G.np.map((x) => [x, String(x)])} /></div>`
      : html`<p><b>For 2 players.</b></p>`
  }<p><small>Put the phone flat on the table between you. ${n === 2 ? 'Blue sits at the bottom, Red at the top.' : n === 3 ? 'Blue has the whole bottom, the other two share the top.' : 'Everybody gets a corner.'} ${G.to > 1 ? `First to ${G.to} wins.` : ''}</small></p><button class="go" style="min-height:3.500rem;font-size:1.250rem" onClick=${() => start(G, n)}>Start</button><//>`;
}
export function Duels() {
  const [n, set] = useState(players),
    l = DUELS.filter((x) => x.np.includes(n));
  return html`<div class="stack tight"><h2>On one phone</h2><${Seg} label="How many players?" value=${n} onChange=${(x) => {
    blip();
    players = x;
    set(x);
  }} options=${[2, 3, 4].map((x) => [x, `${x} players`])} /><div class="duels"><button class="tile2 any" onClick=${() => surprise(n)}><span>🎲</span><b>Surprise us</b></button>${l.map((G) => html`<button class="tile2" key=${G.k} onClick=${() => openSheet(Setup, { G, n })}><span>${G.e}</span><b>${G.n}</b></button>`)}</div></div>`;
}
export const openDuel = (k) => openSheet(Setup, { G: DUELS.find((x) => x.k === k), n: players });
