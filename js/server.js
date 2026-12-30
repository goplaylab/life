// The app's side of server.mjs, the little server that comes with the GitHub version.
// It offers the same three things as Claude does, a database, the person and uploads, so store.js needs to know nothing about it.
import { rid, wait } from './lib.js';

const keep = (k, v) => {
  try {
    v ? localStorage.setItem(k, v) : localStorage.removeItem(k);
  } catch {}
};
const kept = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const KEY = 'life-own'; // this address has a server, so never mistake "no internet" for "no server"

const call = async (url, body, more = {}) => {
  let r;
  try {
    r = await fetch(url, {
      method: 'POST',
      headers: { 'x-life': '1', 'content-type': 'application/json', ...more.headers },
      body: more.raw ?? JSON.stringify(body || {}),
      ...(more.method && { method: more.method }),
    });
  } catch {
    throw { code: 'unavailable', message: 'No connection to the server.' };
  }
  const x = await r.json().catch(() => ({}));
  if (!r.ok) throw { code: x.code || 'unavailable', message: x.message || 'No connection to the server.' };
  return x;
};

const hello = async () => {
  const stop = new AbortController(),
    t = setTimeout(() => stop.abort(), 5000);
  const x = await fetch('api/hello', { cache: 'no-store', signal: stop.signal })
    .then((r) => (r.ok && /json/.test(r.headers.get('content-type')) ? r.json() : { no: r.status === 404 }))
    .catch(() => ({}));
  clearTimeout(t);
  return x;
};

// Is there such a server behind this page? On GitHub Pages there isn't, and everything stays on the phone
export async function ownServer(onDown) {
  let hi;
  const known = kept(KEY);
  let asked;
  for (;;) {
    asked = Date.now();
    hi = await hello();
    if (hi.life) break;
    if (hi.no || !known) return null;
    onDown();
    await wait(3000);
  }
  keep(KEY, '1');
  const me = { id: hi.me, owner: hi.owner };
  // an invite: the code that opens the door, and who handed it out, with a key that makes us friends right away
  const inv = /^#join-([a-z0-9]+)(?:-([a-z][a-z0-9_.]{2,15})-([a-z0-9]{10})(?:-([a-z0-9]{12}))?)?(?:~([a-z0-9]+\.[a-z0-9]+))?$/i.exec(location.hash);
  if (inv?.[2]) keep('life-by', JSON.stringify({ u: inv[2], k: inv[3], ...(inv[4] && { g: inv[4] }), ...(inv[5] && { r: inv[5] }) }));
  if (me.id && inv) history.replaceState(null, '', location.pathname); // already in

  // ---------- live queries: one open line for all of them.
  // Until that line works I ask every few seconds instead. Some tunnels hold it back, so there it stays that way
  const cid = rid(16),
    subs = new Map(),
    pend = new Map(); // my own changes that this phone hasn't heard back about yet
  let line = null,
    live = false,
    ready = false,
    late = null,
    heard = 0; // how many of the server's changes have reached this phone
  const send = (add, drop = []) => ready && call('api/sub', { c: cid, add, drop }).catch(() => {});
  const wire = (s) => ({ i: s.i, p: s.p, w: s.w });
  function open() {
    line = new EventSource('api/live?c=' + cid);
    line.addEventListener('ready', () => {
      ready = live = true;
      heard = 0;
      clearTimeout(late);
      late = null;
      api.onLine?.(true);
      send([...subs.values()].map(wire));
      if (away) tellAway();
    });
    line.onmessage = (e) => {
      const x = JSON.parse(e.data);
      x.rev ? caughtUp(x.rev) : got(x);
    };
    line.onerror = () => {
      ready = false;
      if (live) late ||= setTimeout(() => api.onLine?.(false), 4000);
      if (line.readyState !== 2) return; // it dials again by itself, except after a refusal
      if (live) setTimeout(open, 3000);
      stillIn();
    };
    setTimeout(() => live || line.close(), 6000);
  }
  // Is somebody looking at Life here? If not, my phone may buzz: in the background, or untouched for three minutes
  let away = document.hidden,
    idle = null;
  const tellAway = () =>
    fetch('api/away', {
      method: 'POST',
      keepalive: true,
      headers: { 'x-life': '1', 'content-type': 'application/json' },
      body: JSON.stringify({ c: cid, away }),
    }).catch(() => {});
  const look = (x) => {
    if (x === away) return;
    away = x;
    if (subs.size) tellAway();
  };
  const touch = () => {
    clearTimeout(idle);
    idle = setTimeout(() => look(true), 18e4);
    look(document.hidden);
  };
  ['visibilitychange', 'pointerdown', 'keydown'].forEach((e) => document.addEventListener(e, touch, { passive: true }));
  touch();
  // was I put out while the app was open?
  const stillIn = async () => {
    const x = await hello();
    if (x.life && !x.me) location.reload();
  };
  // everything once, then only what is new
  function got({ i, all, docs, gone }) {
    const s = subs.get(i);
    if (!s) return;
    if (all || !s.docs) s.docs = new Map();
    for (const [id, d] of docs) s.docs.set(id, snap(id, d));
    for (const id of gone) s.docs.delete(id);
    tell(s);
  }
  let busy = false,
    again = false,
    next = null,
    bad = 0,
    count = 0;
  async function ask() {
    clearTimeout(next);
    if (busy) return void (again = true);
    busy = true;
    await wait(20); // several new questions go out together
    again = false;
    try {
      const x = await call('api/poll', { c: cid, n: count, away, q: [...subs.values()].map(wire) });
      count = x.n;
      bad = 0;
      x.r.forEach((m) => (!live || !subs.get(m.i)?.docs) && got(m));
      if (!live) {
        api.onLine?.(true);
        caughtUp(x.rev);
      }
    } catch (e) {
      if (e.code === 'not_granted') stillIn();
      else if (++bad > 1 && !live) api.onLine?.(false);
    }
    busy = false;
    if (live) return;
    if (again) ask();
    else next = setTimeout(ask, document.hidden ? 15000 : 2500);
  }
  document.addEventListener('visibilitychange', () => !document.hidden && !live && subs.size && ask());
  const fits = (d, w) =>
    w.every(([f, op, v]) => (op === '==' ? d[f] === v : op === 'in' ? v.includes(d[f]) : op === 'array-contains' ? !!d[f]?.includes(v) : d[f] >= v));
  const snap = (id, d) => ({ id, exists: d !== null && d !== undefined, data: () => d ?? undefined, metadata: { fromCache: false } });
  function tell(s) {
    const all = new Map(s.docs);
    for (const [p, { change }] of pend) {
      const i = p.lastIndexOf('/');
      if (p.slice(0, i) !== s.p) continue;
      const id = p.slice(i + 1),
        d = change(all.get(id)?.data() || null);
      d && fits(d, s.w) ? all.set(id, snap(id, d)) : all.delete(id);
    }
    s.next({ docs: [...all.values()].sort((a, b) => (a.id < b.id ? -1 : 1)), metadata: { fromCache: false } });
  }
  // Show my change now. The note goes once this phone has heard about it from the server, so nothing flickers back in between
  const forget = (p, note) => {
    if (pend.get(p) !== note) return;
    pend.delete(p);
    const c = p.slice(0, p.lastIndexOf('/'));
    for (const s of subs.values()) if (s.p === c && s.docs) tell(s);
  };
  function caughtUp(rev) {
    heard = rev;
    for (const [p, n] of pend) if (n.rev && n.rev <= rev) forget(p, n);
  }
  async function write(p, op, change) {
    const note = { change, rev: 0 };
    pend.set(p, note);
    try {
      const { rev } = await call('api/db', op);
      note.rev = rev || 1;
      if (!live) ask();
      if (heard >= note.rev) forget(p, note);
      else setTimeout(() => forget(p, note), 6000);
    } catch (e) {
      forget(p, note);
      throw e;
    }
  }
  const mix = (a, b) => {
    const o = { ...a };
    for (const k in b)
      o[k] =
        b[k] && a?.[k] && typeof b[k] === 'object' && typeof a[k] === 'object' && !Array.isArray(b[k]) && !Array.isArray(a[k])
          ? mix(a[k], b[k])
          : b[k];
    return o;
  };

  const doc = (p) => ({
    id: p.slice(p.lastIndexOf('/') + 1),
    path: p,
    get: async () => snap(p.slice(p.lastIndexOf('/') + 1), (await call('api/db', { op: 'get', p })).d),
    set: (d) => write(p, { op: 'set', p, d }, () => d),
    update: (d) => write(p, { op: 'update', p, d }, (old) => old && mix(old, d)),
    delete: () => write(p, { op: 'del', p }, () => null),
    acquire: ({ holder, ttlMs }) => call('api/db', { op: 'lock', p, holder, ttl: ttlMs }),
  });
  const query = (p, w = []) => ({
    path: p,
    where: (f, op, v) => query(p, [...w, [f, op, v]]),
    doc: (id = rid(16)) => doc(`${p}/${id}`),
    get: async () => ({ docs: (await call('api/db', { op: 'query', p, w })).docs.map(([id, d]) => snap(id, d)), metadata: { fromCache: false } }),
    onSnapshot(next) {
      if (!line) open();
      const s = { i: rid(10), p, w, next, docs: null };
      subs.set(s.i, s);
      live ? send([wire(s)]) : ask();
      return () => {
        subs.delete(s.i);
        send([], [s.i]);
      };
    },
  });

  const db = { doc, collection: (p) => query(p) },
    user = { id: async () => me.id, can: async () => true, canEdit: async () => true, isOwner: async () => me.owner },
    assets = {
      upload: (blob) => call('_blob', null, { raw: blob, headers: { 'content-type': (blob.type || '').split(';')[0] } }),
      delete: (id) => call('_blob/' + id, null, { method: 'DELETE' }),
      list: async () => (await fetch('api/files')).json(),
    };
  const api = {
    own: true,
    in: !!me.id,
    skew: hi.t ? Math.round(hi.t - (asked + Date.now()) / 2) : 0, // how far off this phone's clock is
    code: inv?.[1] || '',
    by: () => JSON.parse(kept('life-by') || 'null'),
    met: () => keep('life-by', ''),
    use: async (n) => ({ db, user, assets })[n] || null,
    // the code from an invite, or from my other phone
    async join(code) {
      const r = await call('api/join', { code });
      me.id = r.me;
      me.owner = r.owner;
      return r;
    },
    invite: async () => {
      const x = await (await fetch('api/invite')).json(),
        home = /^(localhost|127\.|\[::1\])/.test(location.hostname);
      return home ? x.links[0] : `${location.origin}/#join-${x.code}`;
    },
    // a short code for a second phone: mine, or for somebody who lost their login if I'm the owner
    pair: async (u) => (await call('api/pair', { u })).code,
    pushKey: async () => (await (await fetch('api/push')).json()).key,
    push: (x) => call('api/push', x),
    // somebody else, if I'm the owner, or everything about me
    async remove(u) {
      const x = await call('api/remove', { u });
      if (!live) ask();
      for (let i = 0; i < 40 && heard < x.rev; i++) await wait(100);
      return x;
    },
  };
  return api;
}
