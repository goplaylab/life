// Hide and seek for real. The border is a circle around the spot where you start, and every few minutes the phones share where they are.
// A browser only tells a page its position over https, so this needs Firebase (fire.js), or our own server (server.mjs) behind a tunnel or on a host.
// Positions go to the players only, one at each ping, and they are deleted when the game ends.
import {
  html,
  useState,
  useEffect,
  useMemo,
  ui,
  bump,
  go,
  toast,
  blip,
  confetti,
  shuffle,
  Sheet,
  openSheet,
  closeSheet,
  confirmSheet,
  Seg,
  cx,
  plural,
  list,
  rid,
  wait,
} from './lib.js';
import { Icon, Avatar, FaceAt } from './art.js';
import { D, info, put, patch, del } from './store.js';
import { countGame } from './bonds.js';
import { me, my, P, V, nameOf, knows, myGroups, groupName, friendsOf, isDemo, say, seen, markSeen } from './model.js';

const MIN = 6e4;
export const now = () => Date.now() + (info.net?.skew || 0); // the server's clock, so all phones count alike
export const canSeek = () => !!info.net && window.isSecureContext && 'geolocation' in navigator;

// ---------- the real streets under a game, from OpenStreetMap. c is the middle of the picture, k how many of its 100 units one metre is
const TILES = 'https://tile.openstreetmap.org';
export const canMap = () => !window.claude && window.isSecureContext && 'geolocation' in navigator; // inside Claude nothing may load from outside
export function Streets({ c, k, onBad }) {
  const cos = Math.cos((c[0] * Math.PI) / 180),
    wide = 100 / k, // metres in the picture
    z = Math.max(2, Math.min(19, Math.round(Math.log2((40075016 * cos * 480) / 256 / wide)))),
    n = 2 ** z,
    s = ((40075016 * cos) / n) * k, // one tile, in units
    X = ((c[1] + 180) / 360) * n,
    Y = ((1 - Math.asinh(Math.tan((c[0] * Math.PI) / 180)) / Math.PI) / 2) * n,
    r = 50 / s;
  return useMemo(() => {
    const l = [];
    for (let y = Math.max(0, Math.floor(Y - r)); y <= Math.min(n - 1, Math.floor(Y + r)); y++)
      for (let x = Math.floor(X - r); x <= Math.floor(X + r); x++) l.push([((x % n) + n) % n, y, x]);
    return html`<rect width="100" height="100" fill="var(--land)" /><g class="tiles">${l.map(
      ([a, y, x]) =>
        html`<image key=${`${z}/${x}/${y}`} href=${`${TILES}/${z}/${a}/${y}.png`} x=${50 + (x - X) * s} y=${50 + (y - Y) * s} width=${s + 0.08} height=${s + 0.08} preserveAspectRatio="none" onLoad=${() => onBad?.(false)} onError=${(
          e,
        ) => {
          e.currentTarget.style.display = 'none';
          onBad?.(true);
        }} />`,
    )}</g>`;
  }, [z, X, Y, s]);
}
export const Thanks = () =>
  html`<a class="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>`;

// ---------- the rules
const from = (g) => g.go + g.hide * MIN, // now the seekers may look
  until = (g) => from(g) + g.len * MIN,
  inIt = (g) => Object.keys(g.in).filter((u) => g.in[u]),
  seeks = (g, u) => g.seek.includes(u) || !!g.got[u], // whoever is found seeks too
  hiding = (g) => inIt(g).filter((u) => !seeks(g, u)),
  edge = (g, t) => (g.go ? g.r * (1 - 0.5 * Math.min(1, Math.max(0, (t - from(g)) / (g.len * MIN)))) : g.r), // it shrinks to half
  step = (g, t) => (g.end ? 'over' : !g.go ? 'wait' : t < from(g) ? 'hide' : 'seek');
// metres east and south of the middle. Exact enough for a city
export const flat = (c, p) => ({ x: (p[1] - c[1]) * 111320 * Math.cos((c[0] * Math.PI) / 180), y: (c[0] - p[0]) * 110574 }),
  apart = (a, b) => {
    const f = flat(a, b);
    return Math.hypot(f.x, f.y);
  };
const WIND = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const way = (a, b) => {
  const f = flat(a, b);
  return WIND[(Math.round(Math.atan2(f.x, -f.y) / (Math.PI / 4)) + 8) % 8];
};
export const metres = (d) => (d < 1000 ? `${Math.max(10, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(1)} km`);
const mm = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const N = (u) => (u === me() ? 'You' : knows(u) ? P(u).n : nameOf(u));

// ---------- which game am I looking at
const games = () =>
  [...D.games]
    .filter(([, g]) => g.m.includes(me()) && now() - g.at < 6 * 60 * MIN && (g.by === me() || knows(g.by)))
    .map(([id, g]) => ({ ...g, id }))
    .sort((a, b) => b.at - a.at);
export const callFor = () => (canSeek() ? games().find((g) => !g.end && g.in[me()] === undefined && (!g.go || now() < from(g))) : null);
// the one I'm in and that isn't over: as long as there is one, engine() runs
export const running = () => (canSeek() ? games().find((g) => !g.end && g.in[me()])?.id || '' : '');
// first the one I'm playing, then one I'm asked to join, then the result of the last one
const current = () => games().find((g) => !g.end && g.in[me()]) || callFor() || games().find((g) => g.end && g.in[me()] && seen().seek !== g.id);

// ---------- my phone during a game, whatever screen is open
export const gps = { p: null, acc: 0, at: 0, err: '' };
const took = (x) => Object.assign(gps, { p: [x.coords.latitude, x.coords.longitude], acc: Math.round(x.coords.accuracy), at: Date.now(), err: '' });
const refused = (e) => (gps.err = e.code === 1 ? 'no' : 'weak');
const BEST = { enableHighAccuracy: true, maximumAge: 4000, timeout: 20000 };
export const here = () =>
  new Promise((ok) =>
    navigator.geolocation.getCurrentPosition(
      (x) => ok(took(x)),
      (e) => ok(refused(e) && null),
      { ...BEST, maximumAge: 10000 },
    ),
  );
// follow me while a screen is open
export const follow = () => {
  const w = navigator.geolocation.watchPosition(took, refused, BEST);
  return () => navigator.geolocation.clearWatch(w);
};
const round = (p) => p.map((x) => +x.toFixed(5));
const finish = (id, why) => patch('games', id, { end: now(), why, c: null }).catch(() => {});
export function engine(id) {
  let sent = -1,
    outSince = 0,
    outSent = 0,
    looking = false,
    late = false;
  const watch = navigator.geolocation.watchPosition(took, refused, BEST);
  const old = () => Date.now() - gps.at; // how old is my last fix
  // somebody who sits still gets no news from the GPS, so ask for the place again when it's needed
  const share = async (out) => {
    if (!gps.p || old() > 15000) await Promise.race([here(), wait(6000)]);
    if (!gps.p || D.games.get(id)?.end !== 0) return;
    late = old() > 30000;
    put('spots', me(), { by: me(), game: id, p: round(gps.p), acc: gps.acc, at: now() - old(), ...(out && { out: true }) }).catch(() => {});
  };
  const tick = () => {
    const g = D.games.get(id),
      t = now();
    if (!g?.go || g.end || !g.in[me()]) return;
    if (t < from(g)) return;
    const s = seeks(g, me());
    if (!looking) {
      looking = true;
      blip('win');
      toast(s ? 'Go! Find them' : `${list(g.seek.filter((u) => u !== me()).map(N))} ${g.seek.length > 1 ? 'are' : 'is'} looking for you now`);
    }
    if (t > until(g)) return finish(id, 'time');
    if (!hiding(g).length) return finish(id, Object.keys(g.got).length ? 'all' : 'stop');
    if (!inIt(g).some((u) => seeks(g, u))) return finish(id, 'stop');
    const n = Math.floor((t - from(g)) / (g.every * MIN)),
      out = !s && !!gps.p && apart(g.c, gps.p) > edge(g, t) + Math.min(gps.acc, 40);
    // after a reload: this ping may be out already
    const s0 = D.spots.get(me());
    if (sent < 0 && s0?.game === id && s0.at >= from(g) + n * g.every * MIN) sent = n;
    if (n !== sent || (late && old() < 10000)) {
      const again = n === sent;
      sent = n;
      share(out);
      if (again) return;
      blip('win');
      toast(s ? 'Ping! Look where they are' : 'Ping! They just saw where you are');
      return;
    }
    if (out) {
      outSince ||= t;
      if (t - outSince < 8000 || t - outSent < 15000) return; // GPS jumps a little, so not at the first sign
      if (!outSent) {
        blip('no');
        toast('You left the border. They see you until you are back');
      }
      outSent = t;
      share(true);
    } else {
      if (outSent) {
        toast('Back inside');
        share(false);
      }
      outSince = outSent = 0;
    }
  };
  const beat = setInterval(tick, 1000);
  return () => {
    clearInterval(beat);
    navigator.geolocation.clearWatch(watch);
    const g = D.games.get(id);
    if (g?.end) countGame(g, id);
    if (D.spots.has(me())) del('spots', me()).catch(() => {});
    // and the last place of somebody whose phone is asleep already
    if (info.fire && g?.end) for (const [u, s] of D.spots) if (u !== me() && s.game === id) del('spots', u).catch(() => {});
    if (g?.end && g.by === me() && g.g) say(g.g, result(g), { quiet: 1 });
  };
}
const result = (g) => {
  const l = hiding(g);
  if (g.why === 'stop') return 'Hide and seek is over.';
  if (l.length) return `Hide and seek: nobody found ${list(l.map((u) => P(u).n))}!`;
  const last = Object.entries(g.got).sort((a, b) => b[1].at - a[1].at)[0];
  return last
    ? `Hide and seek: ${P(last[0]).n} lasted longest, ${plural(Math.max(1, Math.round((last[1].at - from(g)) / MIN)), 'minute')}.`
    : 'Hide and seek is over.';
};

// ---------- friends who are free, around me. They share their place rounded to half a kilometre
export const rough = (p) => {
  const a = 500 / 110574,
    b = 500 / (111320 * Math.cos((p[0] * Math.PI) / 180));
  return [+(Math.round(p[0] / a) * a).toFixed(4), +(Math.round(p[1] / b) * b).toFixed(4)];
};
export const findMe = async () => {
  const x = await here();
  if (!x) toast(gps.err === 'no' ? 'Life may not see your location. Allow it in your browser' : 'No GPS here. Try it outside');
  bump();
  return x && rough(x.p);
};
export const known = () => !!gps.p;
export const howFar = (p) => {
  if (!p || !gps.p) return '';
  const d = apart(gps.p, p);
  return d < 750 ? 'close to you' : `about ${d < 9950 ? (d / 1000).toFixed(1) : Math.round(d / 1000)} km ${way(gps.p, p)}`;
};
export function Around({ l }) {
  const folk = l.map((x) => ({ ...x, f: flat(gps.p, x.p) })).map((x) => ({ ...x, d: Math.hypot(x.f.x, x.f.y) })),
    far = Math.max(...folk.map((x) => x.d)),
    R = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 20000].find((k) => k * 1000 >= far) || 20000,
    k = 40 / (R * 1000);
  return html`<div class="game"><svg class="map" viewBox="0 0 100 100" role="img" aria-label="Free friends around you"><${Streets} c=${gps.p} k=${k} />${[1, 0.5].map((q) => html`<circle key=${q} cx="50" cy="50" r=${40 * q} fill="none" stroke="var(--block)" stroke-width="1.200" /><text x="50" y=${50 - 40 * q + 5} font-size="4" font-weight="700" text-anchor="middle" fill="var(--dim)">${R * q} km</text>`)}<path d="M50 4l2.600 5h-5.200z" fill="var(--dim)" />
    <${FaceAt} p=${my()} x="50" y="50" r="6" />${folk.map((x) => {
      const s = x.d * k < 13 ? 13 / Math.max(1, x.d * k) : 1, // not on top of me
        a = x.d ? Math.atan2(x.f.y, x.f.x) : -1,
        r = x.d * k * s || 13,
        X = 50 + Math.cos(a) * r,
        Y = 50 + Math.sin(a) * r;
      return html`<g key=${x.u}><circle cx=${X} cy=${Y} r="8.500" fill="#ff5a3c" opacity=".28" /><${FaceAt} p=${V(x.u)} x=${X} y=${Y} r="5.400" /><text x=${X} y=${Y + 11} font-size="4.300" font-weight="700" text-anchor="middle" fill="var(--ink)" stroke="var(--land)" stroke-width="1.200" paint-order="stroke">${P(x.u).n}</text></g>`;
    })}</svg><${Thanks} /></div>`;
}

// ---------- screens
function useTick(ms = 1000) {
  const [, f] = useState(0);
  useEffect(() => {
    const t = setInterval(() => f((x) => x + 1), ms);
    return () => clearInterval(t);
  }, []);
}
export function Seek() {
  useTick();
  const g = current(),
    t = now();
  const s = g ? step(g, t) + g.id : '';
  useEffect(() => document.getElementById('main')?.scrollTo(0, 0), [s]);
  if (!g) return html`<${Setup} />`;
  const k = step(g, t);
  return k === 'over'
    ? html`<${Over} g=${g} key=${g.id} />`
    : k === 'wait' || !g.in[me()]
      ? html`<${Lobby} g=${g} />`
      : html`<${Field} g=${g} s=${k} t=${t} />`;
}

const Slide = ({ id, name, text, ...x }) =>
  html`<div><div class="between"><label for=${id}>${name}</label><b>${text}</b></div><input id=${id} type="range" ...${x} /></div>`;
function Setup() {
  const gs = myGroups().filter((g) => !g.dm && !g.demo && g.m.length > 1),
    fs = friendsOf().filter((u) => !isDemo(u)),
    was = ui.seek || {}, // the last game, for "Play again"
    [g, setG] = useState(was.g ?? gs[0]?.id ?? ''),
    folk = (x) => x.m.filter((u) => u !== me() && knows(u)),
    [m, setM] = useState(was.m || (gs[0] ? folk(gs[0]) : fs)),
    [pick, setPick] = useState(''),
    [r, setR] = useState(was.r || 400),
    [every, setEvery] = useState(was.every || 5),
    [hide, setHide] = useState(was.hide || 5),
    [len, setLen] = useState(was.len || 30),
    [busy, setBusy] = useState(false),
    all = [...new Set([...m, ...fs, ...gs.filter((x) => x.id === g).flatMap(folk)])];
  const start = async () => {
    setBusy(true);
    const p = await here();
    setBusy(false);
    if (!p) return toast(gps.err === 'no' ? 'Life may not see your location. Allow it in your browser' : 'No GPS here. Try it outside');
    if (p.acc > 200) return toast(`GPS is only exact to ${p.acc} m here. Step outside and try again`);
    const id = rid(12);
    ui.seek = { g, m, r, every, hide, len };
    put('games', id, {
      by: me(),
      g: g || null,
      m: [me(), ...m],
      at: now(),
      c: round(p.p),
      r,
      every,
      hide,
      len,
      pick,
      in: { [me()]: now() },
      seek: [],
      go: 0,
      got: {},
      end: 0,
    });
    if (g) say(g, `Hide and seek, ${r} m around me! Open Play to join.`, { quiet: 1 });
    blip('ok');
  };
  if (!all.length)
    return html`<div class="stack"><p class="card">For this one you need friends on Life, and all of you outside. Add somebody first, or practise against the computer.</p><button class="go" onClick=${() => {
      ui.demo = true;
      bump();
    }}>Practise</button></div>`;
  return html`<div class="stack"><p class="card">Everybody meets in one place. The border is a circle around you, and it slowly shrinks to half. Seekers see where everyone was at the last ping. Whoever is found seeks too.</p>
    <div class="card stack tight"><h2>Who's playing?</h2>${
      gs.length > 0 &&
      html`<div class="chips">${gs.map(
        (x) =>
          html`<button class="chip" key=${x.id} aria-pressed=${String(g === x.id)} onClick=${() => {
            blip();
            setG(x.id);
            setM(folk(x));
            setPick('');
          }}>${groupName(x)}</button>`,
      )}</div>`
    }
      <div class="chips">${all.map(
        (u) =>
          html`<button class="chip" key=${u} aria-pressed=${String(m.includes(u))} onClick=${() => {
            blip();
            setM(m.includes(u) ? m.filter((x) => x !== u) : [...m, u]);
            if (pick === u) setPick('');
          }}><${Avatar} p=${V(u)} size=${28} />${N(u)}</button>`,
      )}</div>
      <b>Who seeks first?</b><div class="chips">${['', me(), ...m].map(
        (u) =>
          html`<button class="chip" key=${u || 'any'} aria-pressed=${String(pick === u)} onClick=${() => {
            blip();
            setPick(u);
          }}>${u ? N(u) : 'Anyone'}</button>`,
      )}</div></div>
    <div class="card stack tight"><${Slide} id="sr" name="Border" text=${`${metres(r)} around here`} min="100" max="1500" step="50" value=${r} onInput=${(e) => setR(+e.target.value)} />
      <${Slide} id="sp" name="Ping every" text=${plural(every, 'minute')} min="1" max="10" value=${every} onInput=${(e) => setEvery(+e.target.value)} />
      <${Slide} id="sh" name="Time to hide" text=${plural(hide, 'minute')} min="1" max="15" value=${hide} onInput=${(e) => setHide(+e.target.value)} />
      <b>Time to find everyone</b><${Seg} label="Time to find everyone" value=${len} onChange=${setLen} options=${[
        [15, '15 min'],
        [30, '30 min'],
        [45, '45 min'],
        [60, '1 hour'],
      ]} /></div>
    <button class="go" style="min-height:3.500rem;font-size:1.250rem" disabled=${busy || !m.length} onClick=${start}>${busy ? 'Looking for you…' : 'Put the border here'}</button>
    <small>On foot only. Roads, rails and private property are never a hiding spot. Your phone shares your place with the players at each ping, and it's forgotten when the game ends.</small>
    <button class="soft" onClick=${() => {
      ui.demo = true;
      bump();
    }}>Practise against the computer</button></div>`;
}

const Gps = () =>
  html`<p role="status" class=${cx('withicon', gps.err ? 'bad' : gps.p && 'ok')} style="justify-content:flex-start"><${Icon} n="pin" size=${20} />${gps.err === 'no' ? 'Life may not see your location. Allow it in your browser, then come back' : !gps.p ? 'Looking for GPS…' : gps.err ? 'GPS is weak here. Go outside' : `GPS works, exact to ${gps.acc} m`}</p>`;
function Lobby({ g }) {
  const own = g.by === me(),
    am = g.in[me()],
    l = inIt(g);
  const join = async () => {
    blip('ok');
    patch('games', g.id, { in: { [me()]: now() } });
    await here();
  };
  return html`<div class="stack"><h2 class="center">${am ? (own ? 'Who joins?' : `${N(g.by)} starts the game`) : `${N(g.by)} wants to play`}</h2><${Radar} g=${g} t=${now()} />
    ${am && html`<${Gps} />`}
    <p>${`${metres(g.r)} around ${own ? 'you' : N(g.by)}, a ping every ${plural(g.every, 'minute')}, ${plural(g.hide, 'minute')} to hide, ${g.len} to find everyone.`}</p>
    <div class="card">${g.m.map(
      (u) =>
        html`<div class="person" key=${u}><${Avatar} p=${V(u)} size=${44} dim=${!g.in[u]} /><span><b>${N(u)}</b><small>${g.in[u] ? (g.pick === u ? 'in, seeks first' : 'in') : g.in[u] === 0 ? 'not playing' : 'no answer yet'}</small></span>${g.in[u] ? html`<${Icon} n="check" size=${24} />` : ''}</div>`,
    )}</div>
    ${
      !am
        ? html`<button class="go" style="min-height:3.500rem;font-size:1.250rem" onClick=${join}>I'm in</button><button class="soft" onClick=${() => patch('games', g.id, { in: { [me()]: 0 } })}>Not now</button><small>While you play, the others see where you are at each ping. On foot only, and stay off roads, rails and private property.</small>`
        : own
          ? html`<button class="go" style="min-height:3.500rem;font-size:1.250rem" disabled=${l.length < 2} onClick=${() => {
              const first = [...(g.in[g.pick] ? [g.pick] : []), ...shuffle(l.filter((u) => u !== g.pick))];
              patch('games', g.id, { go: now(), seek: first.slice(0, l.length > 6 ? 2 : 1) }); // a big group needs two
              blip('win');
            }}>${l.length < 2 ? 'Waiting for somebody to join' : `Start with ${l.length}`}</button><button class="soft" onClick=${() => finish(g.id, 'stop')}>Cancel the game</button>`
          : html`<button class="soft" onClick=${() => patch('games', g.id, { in: { [me()]: 0 } })}>I'm out</button>`
    }</div>`;
}

// who I get to see: seekers see everybody, hiders only see the seekers
const spots = (g) =>
  [...D.spots].filter(([u, s]) => s.game === g.id && u !== me() && g.in[u] && (seeks(g, me()) || seeks(g, u))).map(([u, s]) => ({ ...s, u }));
const since = (t, at) => (t - at < MIN ? 'now' : `${Math.floor((t - at) / MIN)} min ago`);
function Radar({ g, t }) {
  if (!g.c) return null;
  const k = 43 / g.r,
    R = edge(g, t) * k,
    put1 = (p) => {
      const f = flat(g.c, p),
        d = Math.hypot(f.x, f.y) * k,
        s = d > 45 ? 45 / d : 1; // far outside: at the rim
      return { x: 50 + f.x * k * s, y: 50 + f.y * k * s };
    },
    I = gps.p && put1(gps.p),
    bar = [50, 100, 200, 500].filter((m) => m * k < 30).pop() || 50;
  return html`<div class="game"><svg class="map" viewBox="0 0 100 100" role="img" aria-label="Radar with the border and the last pings">
    <${Streets} c=${g.c} k=${k} />
    <g class="sweep"><path d="M50 50V7A43 43 0 0 1 80.400 19.600z" fill="#2f55e8" opacity=".13" /><path d="M50 50L80.400 19.600" stroke="#2f55e8" stroke-width=".7" opacity=".5" /></g>
    <path d=${`M-1-1H101V101H-1zM${50 - R} 50a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0z`} fill="#1d1830" fill-rule="evenodd" opacity=".5" /><circle cx="50" cy="50" r=${R} fill="none" stroke="#ff5a3c" stroke-width="1.200" stroke-dasharray="3 1.600" />
    <text x="50" y="6.500" font-size="5" font-weight="800" text-anchor="middle" fill="#fffaf0">N</text><path d=${`M4 94v2h${bar * k}v-2`} fill="none" stroke="#fffaf0" stroke-width=".9" /><text x="4" y="92" font-size="4" font-weight="700" fill="#fffaf0">${bar} m</text>
    ${I && html`<circle cx=${I.x} cy=${I.y} r=${Math.min(20, Math.max(4, gps.acc * k))} fill="#2f55e8" opacity=".22" /><${FaceAt} p=${my()} x=${I.x} y=${I.y} r="4.400" />`}
    ${spots(g)
      .sort((a, b) => a.at - b.at)
      .map((s) => {
        const q = put1(s.p);
        return html`<g key=${s.u}>${t - s.at < 4000 && html`<circle class="sonar" cx=${q.x} cy=${q.y} r="8" fill="none" stroke="#ff5a3c" stroke-width="1" />`}<${FaceAt} p=${V(s.u)} x=${q.x} y=${q.y} r="4.400" o=${t - s.at > g.every * MIN + 30000 ? 0.45 : 1} ring=${seeks(g, s.u) ? '#ff5a3c' : undefined} /><text x=${q.x} y=${q.y + 9} font-size="4" font-weight="700" text-anchor="middle" fill="var(--ink)" stroke="var(--land)" stroke-width="1.200" paint-order="stroke">${since(t, s.at)}</text></g>`;
      })}</svg><${Thanks} /></div>`;
}
function Field({ g, s, t }) {
  const sk = seeks(g, me()),
    left = hiding(g),
    next = g.every * MIN - ((t - from(g)) % (g.every * MIN)),
    l = spots(g),
    out = !sk && gps.p && g.c && apart(g.c, gps.p) > edge(g, t) + Math.min(gps.acc, 40),
    hunters = inIt(g).filter((u) => seeks(g, u));
  const found = () => {
    const who = hunters.filter((u) => u !== me()),
      say1 = (by) => {
        closeSheet();
        patch('games', g.id, { got: { [me()]: { at: now(), by } } });
        blip('win');
        toast('Good hiding! Now you seek too');
        if (g.g) say(g.g, `${P(by).n} found me after ${plural(Math.max(1, Math.round((now() - from(g)) / MIN)), 'minute')}.`, { quiet: 1 });
      };
    openSheet(
      () =>
        html`<${Sheet} title="Who found you?">${who.map((u) => html`<button class="person" key=${u} onClick=${() => say1(u)}><${Avatar} p=${V(u)} size=${48} /><span><b>${N(u)}</b></span></button>`)}<button class="soft" onClick=${closeSheet}>Nobody, I'm still hiding</button><//>`,
    );
  };
  return html`<div class="stack">${
    s === 'hide'
      ? html`<div class="card stack tight center"><h2>${sk ? 'You seek' : 'You hide'}</h2><div class="huge" role="timer">${mm(from(g) - t)}</div><p>${sk ? 'Stay here and close your eyes. No peeking!' : `Run! Stay inside the red border. ${list(g.seek.map(N))} ${g.seek.length > 1 ? 'come' : 'comes'} looking when the clock is at zero.`}</p></div>`
      : html`<div class="hud"><div><b>${mm(until(g) - t)}</b><small>left</small></div><div><b>${mm(next)}</b><small>to next ping</small></div><div><b>${left.length}</b><small>hiding</small></div></div>`
  }
    ${out && html`<div class="card redcard" role="alert"><b>You're outside the border.</b> They see you until you're back.</div>`}
    <${Radar} g=${g} t=${t} />
    ${(gps.err || !gps.p) && html`<${Gps} />`}
    ${s === 'seek' && (sk ? html`<p>Found somebody? They tap "I've been found" on their phone.</p>` : html`<button class="red" style="min-height:3.500rem;font-size:1.250rem" onClick=${found}>I've been found</button>`)}
    ${
      l.length > 0 &&
      html`<div class="card"><h2>${sk ? 'Last pings' : "Who's looking"}</h2>${l
        .map((x) => ({ ...x, d: gps.p ? apart(gps.p, x.p) : 0 }))
        .sort((a, b) => a.d - b.d)
        .map(
          (x) =>
            html`<div class="person full" key=${x.u}><${Avatar} p=${V(x.u)} size=${44} /><span><b>${N(x.u)}${sk && seeks(g, x.u) && html` <span class="tag">seeks</span>`}</b><small>${[gps.p && `${metres(x.d)} ${way(gps.p, x.p)}`, since(t, x.at), x.out && 'outside!'].filter(Boolean).join(', ')}</small></span><a class="soft mini btn" target="_blank" rel="noopener noreferrer" href=${`https://www.google.com/maps/search/?api=1&query=${x.p[0]},${x.p[1]}`}>Map</a></div>`,
        )}</div>`
    }
    ${s === 'seek' && !l.length && html`<p>${sk ? 'No pings yet. They show up here as soon as their phones have GPS.' : 'Nobody has pinged yet.'}</p>`}
    <p><small>Keep Life open while you play. A phone that sleeps misses its ping, and the others see how old your spot is.</small></p>
    <button class="soft" onClick=${() =>
      confirmSheet(
        g.by === me()
          ? { title: 'End the game for everyone?', text: 'All phones stop sharing right away.', yes: 'End it', onYes: () => finish(g.id, 'stop') }
          : {
              title: 'Leave the game?',
              text: 'Your phone stops sharing right away.',
              yes: 'Leave',
              onYes: () => patch('games', g.id, { in: { [me()]: 0 } }),
            },
      )}>${g.by === me() ? 'End the game' : 'Leave the game'}</button></div>`;
}
function Over({ g }) {
  const free = g.go ? hiding(g) : [],
    got = Object.entries(g.got).sort((a, b) => b[1].at - a[1].at),
    won = free.length ? free : got.slice(0, 1).map((x) => x[0]),
    real = g.why !== 'stop';
  useEffect(() => {
    if (real && won.includes(me())) {
      confetti();
      blip('win');
    }
  }, []);
  const Row = (u, text) =>
    html`<div class="person full" key=${u}><${Avatar} p=${V(u)} size=${52} crown=${real && won.includes(u)} /><span><b>${N(u)}</b><small>${text}</small></span></div>`;
  return html`<div class="stack"><h2 class="center" style="font-size:1.700rem">${!real ? 'The game is over' : g.why === 'all' ? 'Everyone found!' : 'Time! The hiders win'}</h2>
    ${g.go > 0 && html`<div class="card">${free.map((u) => Row(u, 'never found'))}${got.map(([u, x]) => Row(u, `found by ${x.by === me() ? 'you' : P(x.by).n} after ${plural(Math.max(1, Math.round((x.at - from(g)) / MIN)), 'minute')}`))}${g.seek.map((u) => Row(u, 'the first seeker'))}</div>`}
    <button class="go" onClick=${() => markSeen({ seek: g.id })}>${g.by === me() ? 'Play again' : 'Done'}</button><small class="center">Nobody shares their place any more.</small></div>`;
}

// on the Play page, so nobody misses it
export function SeekCall() {
  useTick(5000);
  const g = current();
  if (!g || g.end) return null;
  const am = g.in[me()];
  return html`<div class="card redcard stack tight"><h2>${am ? 'Hide and seek is on' : `${N(g.by)} wants to play hide and seek`}</h2><button class="go" onClick=${() => {
    ui.demo = false;
    go('play', 'hs');
  }}>${am ? 'Back to the game' : 'Have a look'}</button></div>`;
}
