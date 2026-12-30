// Play: quick games for 2 to 4 (duels.js), hide and seek on the sample city, and three party games that work on one phone.
import { html, useState, useEffect, useRef, useMemo, ui, bump, go, toast, blip, confetti, shuffle, plural, useAwake } from './lib.js';
import { Icon, City, FaceAt, Tile } from './art.js';
import { me, my, myGroups, groupName, nameOf } from './model.js';
import { PLACES, MISSIONS, HUNT, PEOPLE } from './data.js';
import { info } from './store.js';
import { Duels } from './duels.js';
import { Seek, SeekCall, canSeek, canMap, Streets, Thanks, flat, gps, here, follow } from './seek.js';

const NAME = { hs: 'Hide and seek', spy: 'Spy', mission: 'Secret missions', hunt: 'Photo hunt' };
export const playTitle = () => NAME[ui.sub.play] || 'Play';
export function Play() {
  const k = ui.sub.play;
  if (k === 'hs') return canSeek() && !ui.demo ? html`<${Seek} />` : html`<${HideSeek} />`;
  if (k) return html`<${Party} k=${k} key=${k} />`;
  ui.demo = false;
  return html`<div class="stack play">${canSeek() && html`<${SeekCall} />`}<${Duels} /><h2>For the whole group</h2><div class="tiles">${[
    ['hs', 'Hide and seek', canSeek() ? 'For real, with GPS' : canMap() ? 'On your real streets' : 'The city is the board'],
    ['spy', 'Spy', 'One of you has no idea'],
    ['mission', 'Secret missions', "Do it, don't get caught"],
    ['hunt', 'Photo hunt', 'Three in a row wins'],
  ].map(([x, t, s]) => html`<${Tile} key=${x} k=${x} title=${t} sub=${s} onClick=${() => go('play', x)} />`)}</div>
    <div class="card stack tight"><h2>Ready for tonight</h2><p>Spy, secret missions and photo hunt work right now on this one phone, even without signal once the app is open. ${canSeek() ? 'Hide and seek needs all of you outside, each with a phone.' : canMap() ? 'Hide and seek plays on the real streets around you, against sample friends.' : 'Hide and seek shows how the city game plays, against sample friends.'}${info.own && !window.isSecureContext ? ' For the real one with GPS, open Life through an https address.' : ''}</p></div></div>`;
}

// ---------- party games. ui.game keeps a round alive while you look at other tabs
const mm = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
function Clock({ end, onEnd }) {
  const [, tick] = useState(0),
    told = useRef(false);
  useAwake(Date.now() < end);
  useEffect(() => {
    const t = setInterval(() => {
      tick((x) => x + 1);
      if (Date.now() > end && !told.current) {
        told.current = true;
        blip('win');
        try {
          navigator.vibrate?.([200, 80, 200]);
        } catch {}
        onEnd?.();
      }
    }, 500);
    return () => clearInterval(t);
  }, [end]);
  return html`<div class="huge" role="timer">${mm(end - Date.now())}</div>`;
}
const HOW = {
  spy: 'Everyone sees the same place, except the spy. Take turns asking each other questions. Find the spy, before the spy works out the place.',
  mission: 'Everyone gets a secret mission to finish while you hang out. If someone notices, you are caught.',
  hunt: 'Take these photos as a team, with your normal camera. Three in a row before the time runs out wins. Ask before you photograph strangers.',
};
function Party({ k }) {
  const g = ui.game?.k === k ? ui.game : { k, step: 'set' },
    set = (part) => {
      ui.game = { ...g, ...part };
      bump();
    },
    gs = myGroups().filter((x) => !x.dm),
    [names, setNames] = useState(ui.players || ['Player 1', 'Player 2', 'Player 3', 'Player 4']),
    save = (l) => {
      ui.players = l;
      setNames(l);
    };
  const deal = () => {
    blip('ok');
    const n = names.length,
      r = (x) => Math.floor(Math.random() * x);
    set(
      k === 'hunt'
        ? { step: 'play', m: shuffle(HUNT).slice(0, 9), x: [], end: Date.now() + 15 * 6e4, won: false }
        : { step: 'pass', names, i: 0, open: false, spy: r(n), place: r(PLACES.length), first: r(n), m: shuffle(MISSIONS).slice(0, n), x: [], r: {} },
    );
  };
  if (g.step === 'set')
    return html`<div class="stack"><p class="card">${HOW[k]}</p>${
      k !== 'hunt' &&
      html`<div class="card stack tight"><div class="count"><span><b style="font-size:1.150rem">Who's playing?</b></span><button class="soft" aria-label="One less" disabled=${names.length <= 3} onClick=${() => save(names.slice(0, -1))}><${Icon} n="minus" size=${20} /></button><b>${names.length}</b><button class="soft" aria-label="One more" disabled=${names.length >= 10} onClick=${() => save([...names, `Player ${names.length + 1}`])}><${Icon} n="plus" size=${20} /></button></div>
      ${gs.length > 0 && html`<div class="chips">${gs.filter((x) => x.m.length > 2).map((x) => html`<button class="chip" key=${x.id} onClick=${() => save(x.m.slice(0, 10).map((u) => (u === me() ? my().n : nameOf(u))))}>${groupName(x)}</button>`)}</div>`}
      <div class="optgrid">${names.map((n, i) => html`<input class="fld" key=${i} id=${'pl' + i} aria-label=${`Name of player ${i + 1}`} maxlength="14" value=${n} onFocus=${(e) => e.target.select()} onInput=${(e) => save(names.map((x, j) => (j === i ? e.target.value : x)))} />`)}</div></div>`
    }<button class="go" style="min-height:3.500rem;font-size:1.250rem" onClick=${deal}>Start</button></div>`;
  const N = (i) => (g.names[i] || '').trim() || `Player ${i + 1}`;
  if (g.step === 'pass') {
    const spy = g.spy === g.i,
      last = g.i + 1 >= g.names.length;
    return html`<div class="stack"><div class="secret">${!g.open ? html`<b>${N(g.i)}</b><p>Take the phone. Nobody else looks.</p>` : k === 'spy' ? (spy ? html`<b>You're the spy</b><p>Blend in and work out the place.</p>` : html`<p>The place is</p><b>${PLACES[g.place]}</b>`) : html`<p>Your secret mission</p><b style="font-size:1.500rem">${g.m[g.i]}</b>`}</div>
      <button class="go" style="min-height:3.500rem" onClick=${() => {
        blip();
        if (!g.open) return set({ open: true });
        last ? set({ step: 'play', open: false, end: Date.now() + 6 * 6e4 }) : set({ i: g.i + 1, open: false });
      }}>${!g.open ? 'Show me' : last ? 'Hide it and start' : `Hide it and pass to ${N(g.i + 1)}`}</button><small>${g.i + 1} of ${g.names.length}</small></div>`;
  }
  if (k === 'spy' && g.step === 'end')
    return html`<div class="stack"><div class="secret"><p>The spy was</p><b>${N(g.spy)}</b><p>The place was: ${PLACES[g.place]}</p></div><button class="go" onClick=${deal}>Play again</button><button class="soft" onClick=${() => set({ step: 'set' })}>Change players</button></div>`;
  if (k === 'spy')
    return html`<div class="stack"><${Clock} end=${g.end} onEnd=${() => toast("Time's up. Vote now!")} /><p style="text-align:center">${N(g.first)} asks the first question. Vote whenever you're sure.</p><button class="red" onClick=${() => {
      blip('win');
      set({ step: 'end' });
    }}>Reveal the spy</button><div class="card stack tight"><h2>Possible places</h2><small>Tap to cross one out.</small><div class="chips">${PLACES.map((p, i) => html`<button class="chip struck" key=${p} aria-pressed=${String(g.x.includes(i))} onClick=${() => set({ x: g.x.includes(i) ? g.x.filter((y) => y !== i) : [...g.x, i] })}>${p}</button>`)}</div></div></div>`;
  if (k === 'mission') {
    const pts = Object.values(g.r).filter((x) => x === 'done').length,
      all = Object.keys(g.r).length === g.names.length;
    return html`<div class="stack"><p class="card">${all ? `All missions are out. ${pts} of ${g.names.length} got away with it.` : 'Phones away now. Come back when someone finishes a mission or gets caught.'}</p>${g.names.map(
      (_, i) =>
        html`<div class="card stack tight" key=${i}><h2>${N(i)}${g.r[i] ? (g.r[i] === 'done' ? ' did it' : ' got caught') : ''}</h2>${
          g.r[i]
            ? html`<p>${g.m[i]}</p>`
            : html`<div class="row"><button class="go" onClick=${() => {
                blip('win');
                confetti();
                set({ r: { ...g.r, [i]: 'done' } });
              }}>Mission done</button><button class="soft" onClick=${() => {
                blip('no');
                set({ r: { ...g.r, [i]: 'caught' } });
              }}>Caught</button></div>`
        }</div>`,
    )}<button class="soft" onClick=${deal}>New missions</button></div>`;
  }
  const win = (l) =>
      [
        [0, 1, 2],
        [3, 4, 5],
        [6, 7, 8],
        [0, 3, 6],
        [1, 4, 7],
        [2, 5, 8],
        [0, 4, 8],
        [2, 4, 6],
      ].some((w) => w.every((i) => l.includes(i))),
    won = win(g.x);
  return html`<div class="stack"><div class="between"><${Clock} end=${g.end} onEnd=${() => !won && toast("Time's up!")} /><p style="text-align:right;max-width:9rem"><b>${won ? 'Three in a row. You win!' : 'Tap a square when you have the photo.'}</b></p></div><div class="bingo">${g.m.map(
    (m, i) =>
      html`<button key=${m} aria-pressed=${String(g.x.includes(i))} onClick=${() => {
        const x = g.x.includes(i) ? g.x.filter((y) => y !== i) : [...g.x, i];
        blip();
        if (!won && win(x)) {
          confetti();
          blip('win');
        }
        set({ x });
      }}>${m}</button>`,
  )}</div><div class="row"><button class="soft" onClick=${deal}>New board</button><button class="go" onClick=${() => {
    ui.compose = {};
    go('moments');
  }}>Share the best one</button></div></div>`;
}

// ---------- hide and seek: one real second is half a game minute
const RATE = 0.5,
  LEN = 45,
  D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  clock = (m) => mm(m * 6e4);
const spot = (r, min = 0) => {
  const a = Math.random() * 6.283,
    d = min + Math.random() * (r - min);
  return { x: 50 + Math.cos(a) * d, y: 50 + Math.sin(a) * d };
};
const step = (o, t, v, dt) => {
  const d = D(o, t);
  if (d < 0.3) return true;
  const k = Math.min(1, (v * dt) / d);
  o.x += (t.x - o.x) * k;
  o.y += (t.y - o.y) * k;
  return false;
};
const CREW = ['maja', 'luka', 'nik', 'zala'].map((k) => ({ k, p: PEOPLE[k] }));
// the real streets around me, once I said yes, and a hunt on foot that goes on while I look at another tab
const place = { c: null, foot: null };
const said = () => {
  try {
    return localStorage.getItem('life-map') === '1';
  } catch {
    return false;
  }
};
function HideSeek() {
  const [size, setSize] = useState(45),
    [every, setEvery] = useState(5),
    [, paint] = useState(0),
    G0 = useRef(place.foot),
    [real, setReal] = useState(!!place.foot),
    [busy, setBusy] = useState(false),
    svg = useRef(),
    note = useRef(['', 0]),
    g = G0.current,
    say = (t, ms = 2600) => {
      note.current = [t, ms ? performance.now() + ms : Infinity];
    };
  useEffect(() => {
    // the loop lives as long as the screen does and pauses when the page is hidden
    let raf,
      last = performance.now();
    const loop = (now) => {
      const s = G0.current;
      if (s?.real) {
        // a real hunt runs by the clock, also while the phone was locked
        const t = Date.now();
        if (s.on && t - s.last > 400) {
          walked(s);
          for (let d = Math.min(3600, (t - s.last) / 1000); d > 0 && s.on; d--) tick(s, Math.min(1, d));
          s.last = t;
          paint((x) => x + 1);
        }
      } else if (s?.on) {
        tick(s, Math.min(0.05, (now - last) / 1000));
        paint((x) => x + 1);
      }
      last = now;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const hide = () => {
      if (document.hidden && G0.current?.on && !G0.current.real) halt('Paused');
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);
  const walked = (s) => {
    if (!gps.p) return;
    const f = flat(place.c, gps.p);
    s.me = { x: 50 + f.x / 10, y: 50 + f.y / 10 }; // one unit is 10 metres
  };
  const locate = async () => {
    setBusy(true);
    const x = await here();
    setBusy(false);
    if (!x) {
      toast(
        gps.err === 'no'
          ? 'Life may not see your location. Allow it for this page in your phone settings'
          : 'No GPS here. Try it near a window or outside',
      );
      return false;
    }
    place.c = x.p;
    try {
      localStorage.setItem('life-map', '1');
    } catch {}
    paint((n) => n + 1);
    return true;
  };
  useEffect(() => {
    if (canMap() && said() && !place.c) locate();
  }, []);
  useEffect(() => (real && place.c ? follow() : undefined), [real, !!place.c]);
  const halt = (t) => {
    G0.current.on = false;
    say(t, 0);
    paint((x) => x + 1);
  };
  const ping = (s) => {
    for (const h of s.h) if (!h.got) h.seen = { x: h.x, y: h.y, at: s.t };
    s.next = s.t + s.every;
    s.flash = 1;
  };
  const start = async () => {
    if (real && !(await locate())) return; // the border goes around where I stand now
    const R = size,
      s = {
        on: true,
        real,
        last: Date.now(),
        t: 0,
        R0: R,
        R,
        every,
        me: { x: 50, y: 50 },
        to: null,
        h: CREW.map((c) => ({ ...c, ...spot(R - 4, 14), go: spot(R - 4), rest: 0, got: false, seen: null })),
      };
    ping(s);
    G0.current = s;
    place.foot = real ? s : null;
    blip('ok');
    say('Hiders had 10 minutes. Go!');
    paint((x) => x + 1);
  };
  const end = (s, t, won) => {
    s.on = false;
    s.over = t;
    if (won) {
      confetti();
      blip('win');
    } else blip('no');
  };
  const grab = (s, h, by) => {
    h.got = true;
    const n = s.h.filter((x) => !x.got).length;
    blip('win');
    if (!n) return end(s, 'Everyone found!', true);
    say(by ? `${by} found ${h.p.n}!` : `Got ${h.p.n}! Now seeking with you`);
  };
  function tick(s, dt) {
    const v = s.real ? 0.025 : 1; // on foot: samples stroll at about 3 km/h
    s.t += s.real ? dt / 60 : dt * RATE;
    s.R = s.R0 * (1 - (0.5 * s.t) / LEN);
    s.flash = Math.max(0, (s.flash || 0) - dt);
    if (s.t >= LEN) return end(s, 'Time! The hiders win', false);
    if (s.t >= s.next) {
      ping(s);
      say("Ping! That's where they are now");
      blip();
    }
    if (!s.real && s.to && step(s.me, s.to, 11, dt)) s.to = null;
    const c = { x: 50, y: 50 },
      out = D(s.me, c) > s.R;
    if (out && !s.out) {
      say('You left the border. Turn back!');
      blip('no');
    }
    s.out = out;
    for (const h of s.h) {
      if (h.got) {
        const t = s.h.filter((x) => !x.got && x.seen).sort((a, b) => D(h, a.seen) - D(h, b.seen))[0];
        if (t) step(h, t.seen, 5 * v, dt);
        const q = s.h.find((x) => !x.got && D(x, h) < 3);
        if (q) {
          grab(s, q, h.p.n);
          if (!s.on) return;
        }
        continue;
      }
      if (D(h, c) > s.R - 3) {
        step(h, c, 5 * v, dt);
        h.go = spot(s.R * 0.8);
        continue;
      }
      if ((h.rest -= dt) > 0) continue;
      if (step(h, h.go, 3 * v, dt)) {
        h.go = spot(s.R * 0.85);
        h.rest = (2 + Math.random() * 4) / v;
      }
    }
    s.near = s.h.find((h) => !h.got && D(h, s.me) < (s.real ? 4 : 8));
  }
  const walk = (e) => {
    if (!g?.on || g.real) return;
    const b = svg.current.getBoundingClientRect();
    g.to = { x: ((e.clientX - b.left) / b.width) * 100, y: ((e.clientY - b.top) / b.height) * 100 };
  };
  const keys = (e) => {
    const k = { ArrowUp: [0, -9], ArrowDown: [0, 9], ArrowLeft: [-9, 0], ArrowRight: [9, 0] }[e.key];
    if (!k || !g?.on || g.real) return;
    e.preventDefault();
    g.to = { x: Math.min(99, Math.max(1, g.me.x + k[0])), y: Math.min(99, Math.max(1, g.me.y + k[1])) };
  };
  const city = useMemo(() => html`<${City} />`, []); // drawn once, skipped while the game runs
  useAwake(!!g?.on);
  const R = g?.R ?? size,
    over = g?.over,
    run = g && !over,
    near = g?.near,
    [msg, till] = note.current,
    showMsg = run && msg && performance.now() < till;
  return html`<div class="stack">${
    run &&
    html`<div class="hud"><div><b>${clock(LEN - g.t)}</b><small>left</small></div><div><b>${clock(g.next - g.t)}</b><small>to next ping</small></div><div><b>${g.h.filter((h) => !h.got).length}</b><small>hiding</small></div><button class="red mini" onClick=${() => {
      if (g.on) halt(g.real ? 'Paused' : 'Everyone stopped. All phones buzz.');
      else {
        g.on = true;
        g.last = Date.now();
        say('', 1);
        paint((x) => x + 1);
      }
    }}>${g.on ? 'Stop all' : 'Resume'}</button></div>`
  }
    <div class="game"><svg ref=${svg} class="map" viewBox="0 0 100 100" tabindex="0" aria-label=${g?.real ? 'Map of the streets around you' : 'Game map. Tap to walk, or use the arrow keys.'} onPointerDown=${walk} onKeyDown=${keys}>${place.c ? html`<${Streets} c=${place.c} k=${0.1} />` : city}
      <path d=${`M-1-1H101V101H-1zM${50 - R} 50a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0z`} fill="#1d1830" fill-rule="evenodd" opacity=".5" /><circle cx="50" cy="50" r=${R} fill="none" stroke="#ff5a3c" stroke-width="1.200" stroke-dasharray="3 1.600" />
      ${
        !g
          ? html`${CREW.map((c, i) => html`<${FaceAt} p=${c.p} x=${[30, 68, 72, 34][i]} y=${[34, 30, 66, 70][i]} r="4.800" o=".8" />`)}<${FaceAt} p=${my()} x="50" y="50" r="6.500" />`
          : html`${g.h.map((h) => (h.got || over ? html`<${FaceAt} key=${h.k} p=${h.p} x=${h.x} y=${h.y} r="4.200" />` : html`<g key=${h.k}>${g.flash > 0 && html`<circle cx=${h.seen.x} cy=${h.seen.y} r=${4 + (1 - g.flash) * 12} fill="none" stroke="#ff5a3c" stroke-width="1" opacity=${g.flash} />`}<${FaceAt} p=${h.p} x=${h.seen.x} y=${h.seen.y} r="4.200" o=".62" /><text x=${h.seen.x} y=${h.seen.y + 9} font-size="4" text-anchor="middle" fill="var(--ink)" stroke="var(--land)" stroke-width="1.200" paint-order="stroke">${g.t - h.seen.at < 1 ? 'now' : Math.floor(g.t - h.seen.at) + ' min ago'}</text>${h === g.near && html`<${FaceAt} p=${h.p} x=${h.x} y=${h.y} r="4.800" />`}</g>`))}
        ${g.to && html`<path d=${`M${g.me.x} ${g.me.y}L${g.to.x} ${g.to.y}`} stroke="#2f55e8" stroke-width=".9" stroke-dasharray="1.500 1.500" /><circle cx=${g.to.x} cy=${g.to.y} r="1.300" fill="#2f55e8" />`}<circle cx=${g.me.x} cy=${g.me.y} r="8" fill="#2f55e8" opacity=".22" /><${FaceAt} p=${my()} x=${g.me.x} y=${g.me.y} r="4.800" />`
      }</svg>${place.c && html`<${Thanks} />`}
      ${showMsg && html`<div class="over" role="status">${msg}</div>`}${
        run &&
        g.on &&
        near &&
        html`<button class="red catch" onClick=${() => {
          // the button names one person: that one counts, even if they just took a step back
          if (!near.got && g.on) grab(g, near);
          g.near = null;
        }}>Scan ${near.p.n}'s code</button>`
      }</div>
    ${
      !run &&
      html`${over && html`<h2 class="center">${over}</h2>`}${
        canMap() &&
        (place.c
          ? html`<div class="seg" role="group" aria-label="How do you play?">${[
              [false, 'Tap to walk'],
              [true, 'Walk for real'],
            ].map(
              ([x, t]) =>
                html`<button type="button" key=${t} aria-pressed=${String(real === x)} onClick=${() => {
                  setReal(x);
                  G0.current = place.foot = null;
                }}>${t}</button>`,
            )}</div>`
          : html`<button class="go" disabled=${busy} onClick=${locate}>${busy ? 'Finding you' : 'Use the real map around me'}</button><small>The streets come from OpenStreetMap, which sees the area you look at. Life keeps your exact spot on this phone.</small>`)
      }<p>${real ? "You're the seeker, and you really walk. Sample friends hide around you, and you only see where they were at the last ping. Get within 40 metres, then scan their code." : "You're the seeker. Tap the map to walk. You only see where hiders were at the last ping. Get close, then scan their code."}</p>
      <div class="card stack tight"><div><div class="between"><label for="hsize">Border</label><b>${size * 20} m wide</b></div><input id="hsize" type="range" min="26" max="46" value=${size} onInput=${(
        e,
      ) => {
        setSize(+e.target.value);
        G0.current = null;
      }} /></div><div><div class="between"><label for="hping">Ping every</label><b>${plural(every, 'minute')}</b></div><input id="hping" type="range" min="2" max="10" value=${every} onInput=${(e) => setEvery(+e.target.value)} /></div></div>
      <button class="go" style="min-height:3.500rem;font-size:1.250rem" disabled=${busy} onClick=${start}>${busy ? 'Finding you' : over ? 'Play again' : 'Start the hunt'}</button><small>${real ? "45 minutes, on foot only. Samples don't know roads, water or fences: stay on paths, look up from the phone, and never go onto rails or private property. 40 metres is close enough." : 'Sped up here: a 45 minute game takes 90 seconds. For real: on foot only, and no roads, rails or private property as hiding spots.'}</small>`
    }</div>`;
}
