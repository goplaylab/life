// Everyone invited can write to the shared database, so nothing that comes out of it is taken on trust.
// Every document is rebuilt here from the fields Life knows, before any screen sees it.
// Broken ones are repaired, hopeless ones are dropped (null).
import { ASK, TYPES, SPOT } from './data.js';
import { EYES, MOUTH, TOPS } from './art.js';

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''),
  num = (v, lo, hi, or = 0) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or),
  int = (v, lo, hi, or) => Math.round(num(v, lo, hi, or)),
  one = (v, of, or = null) => (of.includes(v) ? v : or),
  obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}),
  arr = (v, n, f) => (Array.isArray(v) ? v.slice(-n).map(f).filter(Boolean) : []),
  id = (v) => (typeof v === 'string' && /^[\w.~:@+-]{1,150}$/.test(v) && !v.includes('demo.') ? v : ''), // sample ids never come from outside
  ids = (v) => [...new Set(arr(v, 100, id))],
  day = (v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : null),
  media = (v) => (typeof v === 'string' && /^a:[\w-]{6,80}$/.test(v) ? v : null),
  url = (v) => (typeof v === 'string' && /^https:\/\/[^\s"<>]{3,390}$/.test(v) ? v : null),
  time = (v) => (Number.isFinite(v) && v > 0 && v < Date.now() + 864e5 ? v : 0), // a clock can be wrong, but not by a year
  mins = (v, or = 1080) => int(v, 0, 2880, or),
  place = (v) => (Array.isArray(v) && Math.abs(v[0]) <= 90 && Math.abs(v[1]) <= 180 ? [v[0], v[1]] : null),
  map = (v, n, f) => {
    const o = {};
    for (const [k, x] of Object.entries(obj(v)).slice(-n)) {
      const y = id(k) ? f(x) : null;
      if (y !== null) o[k] = y;
    }
    return o;
  },
  keys = (k) => ASK.find((a) => a.k === k).o.map((o) => o[0]);
const A = { drive: keys('drive'), ints: keys('ints'), free: keys('free'), role: keys('role'), goal: keys('goal') };
const some = (v, of) => of.filter((k) => Array.isArray(v) && v.includes(k));

const SHAPE = {
  profiles(v) {
    const a = obj(v.a),
      av = obj(v.av),
      u = str(v.u, 20);
    return {
      u: /^[a-z][a-z0-9_.]{2,19}$/.test(u) ? u : '',
      n: str(v.n, 24).trim() || (u ? '@' + u : 'Someone'),
      av: { c: int(av.c, 0, 9), e: one(av.e, EYES, 'dot'), m: one(av.m, MOUTH, 'smile'), t: one(av.t, TOPS, 'none'), h: int(av.h, 0, 7) },
      ph: media(v.ph),
      a: {
        drive: one(a.drive, A.drive, 'wait'),
        ints: some(a.ints, A.ints),
        size: int(a.size, 1, 3, 2),
        free: some(a.free, A.free),
        role: one(a.role, A.role, 'listens'),
        soc: int(a.soc, 0, 2, 1),
        goal: some(a.goal, A.goal),
      },
      ty: one(v.ty, Object.keys(TYPES), 'anchor'),
      bio: str(v.bio, 60),
      adult: v.adult === true,
      meet: v.meet !== false,
      box: v.box !== false,
      req: one(v.req, ['all', 'fof', 'none'], 'fof'),
      at: time(v.at),
    };
  },
  links(v, k) {
    const a = id(v.a),
      b = id(v.b);
    if (!a || !b || a === b || [a, b].sort().join('~') !== k || (v.by !== a && v.by !== b)) return null;
    const join = Array.isArray(v.s) && v.s.find((x) => /^g:[a-z0-9]{6,20}$/.test(x));
    return {
      a,
      b,
      by: v.by,
      ok: v.ok === true,
      s: arr(v.s, 12, (x) => !/^g:/.test(x) && str(x, 60).trim()),
      ...(join && { j: join.slice(2) }), // came with the invite to this group
      at: time(v.at),
      ...(v.okAt && { okAt: time(v.okAt) }),
      ...(v.k && { k: str(v.k, 24) }),
      ...(v.r && { r: map(v.r, 2, (x) => (/^[a-z0-9.~]{0,40}$/.test(x) ? x : null)) }), // brother, father, teammate ...
    };
  },
  groups(v) {
    const m = ids(v.m);
    if (!m.length || (v.dm && m.length !== 2)) return null;
    return {
      t: str(v.t, 28).trim() || (v.dm ? '' : 'Group'),
      m,
      by: id(v.by),
      at: time(v.at),
      c: int(v.c, 0, 9),
      ...(v.n && !v.dm && { n: str(v.n, 40) }), // what they do together, see topics.js
      ...(v.d && !v.dm && { d: arr(v.d, 80, (x) => str(x, 40)) }), // what they already did, for "Something new"
      ...(v.a && !v.dm && { a: arr(v.a, 11, (x) => str(x, 40)) }),
      ...(v.dm === true && { dm: true }),
    };
  },
  days(v, k) {
    const g = id(v.g),
      d = day(v.d),
      p = obj(v.plan),
      s = arr(p.s, 12, (x) => {
        const t = str(obj(x).t, 60),
          link = url(obj(x).url);
        return t && { h: mins(x.h), t, n: str(x.n, 110), ...(link && { url: link }) };
      });
    if (!g || !d || k !== `${g}~${d}`) return null;
    return {
      g,
      d,
      at: time(v.at),
      pick: str(v.pick, 40),
      done: map(v.done, 20, (x) => x === true),
      ...(s.length && {
        plan: {
          t: str(p.t, 60) || s[0].t,
          why: str(p.why, 200),
          at: mins(p.at, s[0].h),
          s,
          by: one(p.by, ['ai', 'rules'], 'rules'),
          area: str(p.area, 60),
          game: one(p.game, ['spy', 'mission', 'hunt', 'hs'], 'spy'),
        },
      }),
    };
  },
  status(v) {
    return {
      d: day(v.d),
      at: time(v.at),
      q: int(v.q, 0, 5),
      ...(Number.isFinite(v.u) && { u: mins(v.u) }),
      ...(Number.isFinite(v.e) && { e: int(v.e, 0, 2) }),
      ...(Number.isFinite(v.b) && { b: int(v.b, 0, 2) }),
      ...(v.w && { w: one(v.w, Object.keys(SPOT), 'town') }),
      area: str(v.area, 30),
      free: num(v.free, 0, Date.now() + 864e5),
      ...(place(v.p) && { p: place(v.p) }),
      fat: time(v.fat),
    };
  },
  msgs(v, k) {
    const g = id(v.g),
      u = id(v.u);
    if (!g || !u || !k.startsWith(`${g}~${u}~`)) return null;
    return {
      g,
      u,
      d: day(v.d),
      l: arr(v.l, 400, (m) => {
        const o = obj(m),
          f = media(o.f),
          t = str(o.t, 1300);
        return (
          (t || f) && {
            i: str(o.i, 40),
            t,
            at: time(o.at),
            ...(f && { f }),
            ...(o.b && { b: 1 }),
            ...(o.ai && { ai: 1 }),
            ...(id(o.nudge) && { nudge: o.nudge }),
          }
        );
      }),
    };
  },
  moments(v) {
    const by = id(v.by),
      f = media(v.f),
      th = media(v.th),
      g = id(v.g);
    if (!by || !f) return null;
    return {
      by,
      at: time(v.at),
      k: v.k === 'video' ? 'video' : 'photo',
      f,
      ...(th && { th }),
      w: int(v.w, 1, 20000, 4),
      h: int(v.h, 1, 20000, 5),
      who: ids(v.who),
      ...(v.story === true ? { story: true, tx: str(v.tx, 60), ty: num(v.ty, 5, 95, 50) } : { cap: str(v.cap, 200) }),
      ...(g ? { g } : { aud: v.aud === 'me' ? 'me' : 'friends' }),
      ...(Number.isFinite(v.open) && { open: num(v.open, 0, Date.now() + 2 * 864e5) }),
    };
  },
  hearts: (v) => ({ m: map(v.m, 9000, (x) => (Number.isFinite(x) ? x : null)) }),
  notes: (v) => ({
    l: arr(v.l, 400, (n) => {
      const o = obj(n),
        t = str(o.t, 240),
        m = id(o.m);
      return t && m && { i: str(o.i, 40), m, t, at: time(o.at) };
    }),
  }),
  rsvps: (v) => ({
    r: map(v.r, 4000, (x) => {
      const s = one(obj(x).s, ['in', 'short', 'home', 'no']);
      return (
        s && {
          s,
          at: time(x.at),
          ...(x.q > 0 && { q: num(x.q, 0, 99999) }),
          ...(Array.isArray(x.l) && { l: [...new Set(x.l.filter((i) => Number.isInteger(i) && i >= 0 && i < 12))] }),
        }
      );
    }),
  }),
  plans(v) {
    const g = id(v.g),
      m = ids(v.m),
      rep = [0, 1, 2, 3, 4, 5, 6].filter((d) => Array.isArray(v.rep) && v.rep.includes(d)),
      d = day(v.d),
      a = mins(v.a),
      t = str(v.t, 40).trim();
    if (!t || !id(v.by) || !(g || m.length)) return null;
    // something pinned on top of a chat
    // what somebody in a group paid at a place
    if (v.pin === 'price') {
      const p = place(v.p),
        cost = str(v.cost, 16).trim();
      if (!g || !p || !cost) return null;
      return {
        t,
        g,
        pin: 'price',
        by: v.by,
        at: time(v.at),
        p,
        cost,
        why: str(v.why, 40).trim(),
        k: str(v.k, 40),
        sure: v.sure !== false,
        via: one(v.via, ['web', 'photo', 'me'], 'me'),
        ...(url(v.url) && { url: v.url }),
        l: arr(v.l, 80, (x) => {
          const n = str(obj(x).n, 60).trim(),
            c = str(obj(x).c, 20).trim();
          return n && c && { n, c };
        }),
      };
    }
    if (v.pin) {
      const pin = one(v.pin, ['box', 'poll', 'bring', 'count', 'note']),
        l = arr(v.l, 12, (x) => str(x, 40).trim()),
        n = num(v.n, 0, 99999);
      if (!g || !pin || (pin === 'box' && !n) || (pin === 'count' && !day(v.on)) || (['poll', 'bring'].includes(pin) && !l.length)) return null;
      return {
        t,
        g,
        pin,
        by: v.by,
        at: time(v.at),
        why: str(v.why, 300),
        ...(day(v.on) && { on: v.on }),
        ...(l.length && { l }),
        ...(pin === 'box' && {
          n,
          unit: one(v.unit, ['kg', 'l', 'pc', 'box'], 'pc'),
          eur: num(v.eur, 0, 99999),
          // people without Life, written down by whoever made it
          x: arr(v.x, 60, (x) => {
            const o = obj(x),
              name = str(o.n, 24).trim(),
              q = num(o.q, 0, 99999);
            return name && q && id(o.i) && { i: o.i, n: name, q, at: time(o.at) };
          }),
          paid: map(v.paid, 200, (x) => x === true),
        }),
      };
    }
    if (!(d || rep.length)) return null;
    return {
      t,
      g: g || null,
      ...(!g && { m }),
      ...(rep.length ? { rep, skip: arr(v.skip, 200, day) } : { d }),
      a,
      b: Math.max(a + 5, mins(v.b, a + 90)),
      place: str(v.place, 60),
      by: v.by,
      alt: arr(v.alt, 7, (x) => (x >= 0 && x <= 6 ? x + 1 : 0)).map((x) => x - 1),
      at: time(v.at),
      ...(v.log === true && { log: true }),
    };
  },
  // hide and seek: [latitude, longitude]
  games(v) {
    const m = ids(v.m),
      at = time(v.at),
      c = place(v.c),
      end = time(v.end);
    if (!m.length || !at || !id(v.by) || (!c && !end)) return null;
    return {
      by: v.by,
      g: id(v.g) || null,
      m,
      at,
      c,
      r: int(v.r, 50, 5000, 400),
      every: int(v.every, 1, 30, 5),
      hide: int(v.hide, 1, 30, 5),
      len: int(v.len, 5, 240, 30),
      pick: id(v.pick),
      in: map(v.in, 100, (x) => (Number.isFinite(x) ? time(x) : null)),
      seek: ids(v.seek),
      go: time(v.go),
      got: map(v.got, 100, (x) => ({ at: time(obj(x).at), by: id(obj(x).by) })),
      end,
      why: one(v.why, ['all', 'time', 'stop'], 'stop'),
    };
  },
  spots(v) {
    const p = place(v.p),
      game = id(v.game);
    return p && game ? { game, p, acc: int(v.acc, 0, 5000, 50), at: time(v.at), ...(v.out === true && { out: true }) } : null;
  },
  // the friends map
  places(v) {
    const p = place(v.p);
    return p
      ? { p, acc: int(v.acc, 0, 20000, 50), at: time(v.at), until: num(v.until, 0, Date.now() + 2 * 864e5), ...(v.rough === true && { rough: true }) }
      : null;
  },
  wishes: (v) => ({
    l: arr(v.l, 100, (x) => {
      const o = obj(x),
        t = str(o.t, 60).trim();
      return t && id(o.i) && { i: o.i, t, y: int(o.y, 2000, 3000), at: time(o.at), ...(o.done && { done: time(o.done) }) };
    }),
    m: map(v.m, 2000, (x) => (Number.isFinite(x) ? x : null)),
  }),
  reports: (v) => ({ l: map(v.l, 500, (x) => str(x, 200) || null) }),
};
// one document per person: whoever's name is on it, it belongs to the person whose id it carries
const OWN = ['status', 'hearts', 'notes', 'rsvps', 'wishes'];
export function clean(c, k, v) {
  if (!SHAPE[c]) return v;
  if (!id(k)) return null;
  try {
    const o = SHAPE[c](obj(v), k);
    return o && OWN.includes(c) ? { by: k, ...o } : o;
  } catch {
    return null;
  }
}
