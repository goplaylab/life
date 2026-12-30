// Quick games for 2 to 4 people around one phone. This file is the table: whose side is whose, fingers, rounds and points. The games are in duels.js.
// Everything is measured in units: the table is 100 wide and s.H high. Players 0 and 1 of a two player game sit at the bottom and at the top.
import { blip, confetti, plural, calm } from './lib.js';

export const COL = ['#2f55e8', '#ff5a3c', '#2a9d84', '#a97bea'],
  SIDE = ['Blue', 'Red', 'Green', 'Purple'],
  INK = '#1d1830',
  CREAM = '#fffaf0';
export const rnd = (a, b) => a + Math.random() * (b - a),
  pickOne = (l) => l[Math.floor(Math.random() * l.length)];

// ---------- drawing
export const text = (c, t, x, y, size, col = INK, w = 800) => {
  c.fillStyle = col;
  c.font = `${w} ${size}px 'Baloo 2', sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(t, x, y);
};
export const disc = (c, x, y, r, col, line = INK, lw = 0.9) => {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, 7);
  c.fillStyle = col;
  c.fill();
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = lw;
    c.stroke();
  }
};
export const box = (c, x, y, w, h, r, col, line, lw = 0.9) => {
  c.beginPath();
  c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h);
  if (col) {
    c.fillStyle = col;
    c.fill();
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = lw;
    c.stroke();
  }
};
// a player: a ball that looks where it goes
export const guy = (c, x, y, r, col, a = -1.57) => {
  disc(c, x, y, r, col);
  for (const d of [-0.55, 0.55]) {
    const ex = x + Math.cos(a + d) * r * 0.55,
      ey = y + Math.sin(a + d) * r * 0.55;
    disc(c, ex, ey, r * 0.3, CREAM, null);
    disc(c, ex + Math.cos(a) * r * 0.1, ey + Math.sin(a) * r * 0.1, r * 0.15, INK, null);
  }
};

// ---------- one match
export function playDuel(G, n, { onDone, onNext } = {}) {
  const el = document.createElement('div');
  el.className = 'duel';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', G.n);
  el.innerHTML = '<div class="table"><canvas></canvas><button class="stop" aria-label="Pause"></button><div class="panel" hidden></div></div>';
  document.body.append(el);
  const cv = el.querySelector('canvas'),
    c = cv.getContext('2d'),
    panel = el.querySelector('.panel'),
    stop = el.querySelector('.stop'),
    s = {
      n,
      G,
      H: 180,
      teams: G.teams ? 2 : n,
      score: Array(G.teams ? 2 : n).fill(0),
      t: 0,
      phase: 'count',
      left: 2.4,
      msg: '',
      round: 0,
      held: Array(n).fill(0),
    };
  el.duel = s;
  let k = 1,
    raf,
    last = 0,
    paused = false,
    gone = false;
  const col = (p) => COL[G.teams ? teamOf(p) : p],
    teamOf = (p) => (n === 2 ? p : p < 2 ? 0 : 1);
  s.col = col;
  s.teamOf = teamOf;
  s.name = (p) => SIDE[p];
  // where everybody sits
  const seats = () => {
    const h = s.H / 2,
      Z = (x, w, top) => ({ x, w, h, top });
    s.seat =
      n === 2
        ? [Z(0, 100), Z(0, 100, true)]
        : n === 3
          ? [Z(0, 100), Z(0, 50, true), Z(50, 50, true)]
          : [Z(0, 50), Z(50, 50), Z(50, 50, true), Z(0, 50, true)];
  };
  const who = (x, y) => {
    const top = y < s.H / 2;
    return s.seat.findIndex((z) => !!z.top === top && x >= z.x && x <= z.x + z.w);
  };
  // the same spot the way that player sees it: x from their left, y from the middle towards them
  s.local = (p, x, y) => {
    const z = s.seat[p];
    return z.top ? [z.x + z.w - x, s.H / 2 - y] : [x - z.x, y - s.H / 2];
  };
  s.at = (p, f) => {
    const z = s.seat[p];
    c.save();
    if (z.top) {
      c.translate(z.x + z.w, s.H / 2);
      c.rotate(Math.PI);
    } else c.translate(z.x, s.H / 2);
    f(z.w, z.h);
    c.restore();
  };
  const fit = () => {
    const r = cv.parentElement.getBoundingClientRect(),
      d = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.round(r.width * d);
    cv.height = Math.round(r.height * d);
    k = r.width / 100;
    s.H = r.height / k;
    c.setTransform(k * d, 0, 0, k * d, 0, 0);
    seats();
  };
  const begin = () => {
    s.t = 0;
    s.g = {};
    s.half = 47;
    s.held.fill(0);
    s.phase = 'count';
    s.left = s.round ? 1.2 : 2.4;
    G.init?.(s);
    stop.style.top = G.quiet ? '' : `${(s.H / 2 + s.half + 1.5) * k}px`; // next to the field, not on it
  };
  const finish = (win) => {
    s.phase = 'over';
    s.winner = win;
    blip('win');
    if (!calm()) confetti();
    const top = Math.max(...s.score),
      tie = win === -1,
      name = tie ? "It's a draw" : `${SIDE[win]} wins!`;
    show(name, `${s.score.length === 2 ? s.score.join(' : ') : tie ? '' : plural(top, 'point')}`, [
      ['Play again', 'go', again],
      onNext && ['Another game', '', () => (close(true), onNext())],
      ['Done', '', () => close()],
    ]);
  };
  s.point = (p, why) => {
    if (s.phase !== 'go') return;
    s.score[p]++;
    s.phase = 'round';
    s.left = 1.5;
    s.msg = why || `${SIDE[p]} ${G.to > 1 ? 'scores' : 'wins'}!`;
    s.msgCol = COL[p];
    s.won = p;
    blip('ok');
  };
  s.tie = (why = 'Nobody wins that one') => {
    if (s.phase !== 'go') return;
    s.phase = 'round';
    s.left = 1.5;
    s.msg = why;
    s.msgCol = INK;
    s.won = -1;
  };
  const step = (dt) => {
    if (s.phase === 'count') {
      if ((s.left -= dt) <= 0) {
        s.phase = 'go';
        s.go = 0.6;
      }
    } else if (s.phase === 'go') {
      s.t += dt;
      s.go -= dt;
      G.step?.(s, dt);
    } else if (s.phase === 'round') {
      G.after?.(s, dt);
      if ((s.left -= dt) > 0) return;
      const w = s.score.findIndex((x) => x >= G.to);
      if (w >= 0) finish(w);
      else if (s.won === -1 && G.to === 1) finish(-1);
      else {
        s.round++;
        begin();
      }
    }
  };
  const draw = () => {
    c.fillStyle = CREAM;
    c.fillRect(0, 0, 100, s.H);
    s.seat.forEach((z, p) => {
      c.globalAlpha = 0.24;
      c.fillStyle = col(p);
      c.fillRect(z.x, z.top ? 0 : s.H / 2, z.w, z.h);
      c.globalAlpha = 1;
    });
    G.draw(s, c);
    s.seat.forEach((z, p) =>
      s.at(p, (w, h) => {
        const y = (s.half + h) / 2,
          r = Math.min(12, (h - s.half) / 2 - 1.5),
          sc = s.score[G.teams ? teamOf(p) : p];
        if (G.btn) {
          const on = s.held[p] > 0;
          disc(c, w / 2, y + (on ? 0.8 : 0), r, col(p), INK, 1);
          text(c, G.btn, w / 2, y - r * 0.2 + (on ? 0.8 : 0), r * 0.5, CREAM);
          text(c, G.show ? G.show(s, p) : sc, w / 2, y + r * 0.42 + (on ? 0.8 : 0), r * 0.62, CREAM);
        } else if (!G.quiet) text(c, G.show ? G.show(s, p) : sc, w / 2, y + 1, Math.min(13, r * 1.2), col(p));
      }),
    );
    if (s.phase === 'count')
      s.seat.forEach((z, p) =>
        s.at(p, (w) => {
          box(c, w / 2 - 22 * (w / 100 + 0.1), 9, 44 * (w / 100 + 0.1), 24, 6, INK);
          text(c, s.round ? 'Ready' : Math.ceil(s.left / 0.8), w / 2, 17, s.round ? 8 : 11, '#ffd23f');
          text(c, G.hint, w / 2, 27.5, Math.min(5, ((w > 50 ? 44 : 24) * 1.85) / G.hint.length), CREAM, 700);
        }),
      );
    if (s.phase === 'round')
      for (const top of [false, true]) {
        c.save();
        c.translate(50, s.H / 2);
        if (top) c.rotate(Math.PI);
        box(c, -36, 6, 72, 14, 5, s.msgCol);
        text(c, s.msg, 0, 13.4, Math.min(7, 110 / s.msg.length), CREAM);
        c.restore();
      }
  };
  const loop = (now) => {
    if (gone) return;
    const dt = Math.min(0.034, (now - last) / 1000 || 0);
    last = now;
    for (let i = window.lifeTest?.speed || 1; i > 0 && !paused && s.phase !== 'over'; i--) step(dt);
    if (gone) return;
    draw();
    raf = requestAnimationFrame(loop);
  };
  // ---------- fingers, as many as there are players. And keys, for a computer
  const fingers = new Map();
  const spot = (e) => {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) / k, (e.clientY - r.top) / k];
  };
  const down = (e) => {
    e.preventDefault();
    if (paused || s.phase === 'over') return;
    const [x, y] = spot(e),
      p = who(x, y);
    if (p < 0) return;
    fingers.set(e.pointerId, p);
    s.held[p]++;
    if (s.phase === 'go') G.down?.(s, p, x, y, s.local(p, x, y));
    G.move?.(s, p, x, y);
  };
  const move = (e) => {
    const p = fingers.get(e.pointerId);
    if (p === undefined) return;
    G.move?.(s, p, ...spot(e));
  };
  const up = (e) => {
    const p = fingers.get(e.pointerId);
    if (p === undefined) return;
    fingers.delete(e.pointerId);
    s.held[p] = Math.max(0, s.held[p] - 1);
    if (s.phase === 'go') G.up?.(s, p);
  };
  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  for (const x of ['pointerup', 'pointercancel']) cv.addEventListener(x, up);
  const no = (e) => e.cancelable && e.preventDefault(); // no zooming, scrolling or magnifying glass
  for (const x of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu']) cv.addEventListener(x, no, { passive: false });
  const KEY = { ' ': [0, 0.75], ArrowLeft: [0, 0.2], ArrowRight: [0, 0.8], a: [1, 0.2], d: [1, 0.8], q: [1, 0.75], p: [2, 0.75], m: [3, 0.75] };
  const key = (e) => {
    if (e.key === 'Escape' && e.type === 'keydown') return paused ? resume() : pause();
    const q = KEY[e.key];
    if (!q || q[0] >= n || panel.contains(document.activeElement)) return;
    e.preventDefault();
    if (e.repeat) return;
    const z = s.seat[q[0]],
      id = 'k' + e.key,
      r = cv.getBoundingClientRect(),
      x = z.top ? z.x + z.w * (1 - q[1]) : z.x + z.w * q[1],
      y = z.top ? 6 : s.H - 6;
    (e.type === 'keydown' ? down : up)({ pointerId: id, clientX: r.left + x * k, clientY: r.top + y * k, preventDefault() {} });
  };
  document.addEventListener('keydown', key);
  document.addEventListener('keyup', key);

  const show = (h, sub, l) => {
    panel.innerHTML = '';
    const add = (t, x, cls) => {
      const q = document.createElement(t);
      q.textContent = x;
      if (cls) q.className = cls;
      panel.append(q);
      return q;
    };
    add('h2', h);
    if (sub) add('p', sub);
    for (const b of l.filter(Boolean)) add('button', b[0], b[1] || 'soft').onclick = b[2];
    panel.hidden = false;
    stop.hidden = true;
    panel.querySelector('button').focus({ preventScroll: true });
  };
  const hide = () => {
    panel.hidden = true;
    stop.hidden = false;
    document.activeElement?.blur?.();
  };
  const pause = () => {
    if (paused || s.phase === 'over' || gone) return;
    paused = true;
    fingers.clear();
    s.held.fill(0);
    show('Paused', G.how, [
      ['Go on', 'go', resume],
      ['Start again', '', again],
      ['Stop playing', '', () => close()],
    ]);
  };
  const resume = () => {
    paused = false;
    hide();
  };
  const again = () => {
    s.score.fill(0);
    s.round = 0;
    paused = false;
    hide();
    begin();
  };
  stop.onclick = pause;
  const away = () => document.hidden && pause(),
    back = () => close();
  document.addEventListener('visibilitychange', away);
  window.addEventListener('popstate', back);
  window.addEventListener('resize', fit);
  let lock;
  navigator.wakeLock
    ?.request('screen')
    .then((x) => (gone ? x.release() : (lock = x)))
    .catch(() => {});
  function close(next) {
    if (gone) return;
    gone = true;
    cancelAnimationFrame(raf);
    lock?.release().catch(() => {});
    document.removeEventListener('keydown', key);
    document.removeEventListener('keyup', key);
    document.removeEventListener('visibilitychange', away);
    window.removeEventListener('popstate', back);
    window.removeEventListener('resize', fit);
    el.remove();
    if (!next) onDone?.();
  }
  fit();
  begin();
  raf = requestAnimationFrame(loop);
  return close;
}
