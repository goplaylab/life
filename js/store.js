// Where data lives. Three layers with one interface:
//   shared  - the artifact's own database and uploads: real accounts, live between everyone invited
//   shared too - Firebase, for the version everybody can open with a link (fire.js)
//   local   - this browser only (IndexedDB), used when there is no shared database, e.g. on GitHub Pages
//   samples - the made-up friends. Always local, never written to the shared database
// Screens read D (plain maps) and write with put / patch / del. Nothing else touches storage.
import { bump, rid, toast, wait, dkey, addDays } from './lib.js';
import { seed } from './data.js';
import { clean } from './clean.js';

const COLS = [
  'profiles',
  'links',
  'groups',
  'days',
  'status',
  'msgs',
  'moments',
  'hearts',
  'notes',
  'plans',
  'rsvps',
  'wishes',
  'reports',
  'games',
  'spots',
  'places',
];
const ALL = [...COLS, 'me'];
export const D = Object.fromEntries(ALL.map((c) => [c, new Map()]));
export const info = {
  mode: 'boot',
  uid: '',
  upload: true,
  owner: false,
  saves: true,
  slow: false,
  lost: false,
  ai: null,
  search: false,
  save: null,
  legacy: null,
  own: null, // our own server, when there is one
  fire: null, // or Firebase
  net: null, // whichever of the two
  map: false, // is the friends map open?
  gate: null, // waiting for the invite code
  down: false,
  link: '',
};
const R = Object.fromEntries(ALL.map((c) => [c, {}])),
  S = Object.fromEntries(ALL.map((c) => [c, {}]));
const isSample = (id) => id.includes('demo.');

export const samplesOn = () => R.me.prefs?.samples ?? !info.fire;
const rebuild = (c) => {
  D[c] = new Map([...(samplesOn() ? Object.entries(S[c]) : []), ...Object.entries(R[c])]);
};
const rebuildAll = () => {
  ALL.forEach(rebuild);
  bump();
};

// ---------- this browser
let idb = null;
const mem = { docs: new Map(), blobs: new Map() };
const openDb = () =>
  new Promise((res) => {
    const t = setTimeout(() => res(null), 2500),
      end = (v) => {
        clearTimeout(t);
        res(v);
      };
    try {
      const q = indexedDB.open('life-app', 1);
      q.onupgradeneeded = () => {
        q.result.createObjectStore('docs');
        q.result.createObjectStore('blobs');
      };
      q.onsuccess = () => end(q.result);
      q.onerror = q.onblocked = () => end(null);
    } catch {
      end(null);
    }
  });
const run = (store, mode, f) =>
  new Promise((res) => {
    if (!idb) return res(undefined);
    try {
      const t = idb.transaction(store, mode),
        q = f(t.objectStore(store));
      t.oncomplete = () => res(q?.result);
      t.onerror = t.onabort = () => {
        if (mode === 'readwrite') full(t.error?.name);
        res(undefined);
      };
    } catch {
      res(undefined);
    }
  });
let told = false;
const full = (why) => {
  if (!told) {
    told = true;
    toast(
      why === 'QuotaExceededError'
        ? "This phone's storage is full, so the last change may not be saved."
        : "Your browser didn't save that. In private mode, things are gone when you close it.",
    );
  }
};
const save = (k, v) => {
  mem.docs.set(k, v);
  return run('docs', 'readwrite', (s) => s.put(v, k));
};
const drop = (k) => {
  mem.docs.delete(k);
  return run('docs', 'readwrite', (s) => s.delete(k));
};
async function loadDocs() {
  if (!idb) return [...mem.docs];
  const [k, v] = await Promise.all([run('docs', 'readonly', (s) => s.getAllKeys()), run('docs', 'readonly', (s) => s.getAll())]);
  (k || []).forEach((x, i) => mem.docs.set(x, v[i]));
  return [...mem.docs];
}

// ---------- shared database
let cloud = null,
  files = null,
  unsub = [];
const path = (c, id) => (c === 'me' ? `data/users/${info.uid}/${id}` : `${c}/${id}`);
const queue = new Map(); // one write at a time per document, later ones are merged
const deep = (a, b) => {
  const o = { ...a };
  for (const k in b)
    o[k] =
      b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a?.[k] && typeof a[k] === 'object' && !Array.isArray(a[k])
        ? deep(a[k], b[k])
        : b[k];
  return o;
};
function write(p, op) {
  let q = queue.get(p);
  if (!q) queue.set(p, (q = { busy: false, next: null, who: [] }));
  q.next = op.update ? (q.next?.set ? { set: deep(q.next.set, op.update) } : { update: deep(q.next?.update || {}, op.update) }) : op;
  return new Promise((res, rej) => {
    q.who.push([res, rej]);
    pump(p, q);
  });
}
async function pump(p, q) {
  if (q.busy || !q.next) return;
  q.busy = true;
  const op = q.next,
    who = q.who;
  q.next = null;
  q.who = [];
  const send = () => {
    const d = cloud.doc(p);
    return op.del ? d.delete() : op.set ? d.set(op.set) : d.update(op.update);
  };
  let err = null;
  try {
    await send();
  } catch (e) {
    err = e;
    if (e?.code === 'unavailable') {
      await wait(500 + Math.random() * 900);
      try {
        await send();
        err = null;
      } catch (e2) {
        err = e2;
      }
    }
  }
  who.forEach(([ok, no]) => (err ? no(err) : ok()));
  q.busy = false;
  pump(p, q);
}
const WHY = {
  day_full: "Life's free space for today is used up. It works again tomorrow morning.",
  quota_exceeded: 'Life is full. Delete old moments in Settings to make room.',
  resource_exhausted: 'Too fast for me. Try that again in a second.',
  invalid_argument: "That couldn't be saved. You may only have viewing access.",
};
const failed = (e) => {
  if (e?.code === 'revoked' || e?.code === 'not_granted') info.lost = true;
  toast(WHY[e?.code] || 'No connection, so the last change may not be saved.');
  bump();
};

// what comes in is checked once per version of a document (see clean.js). My private area is mine alone
const known = new WeakMap();
const read = (c, s) => {
  const o = {};
  for (const d of s.docs) {
    if (!known.has(d)) known.set(d, c === 'me' ? d.data() : clean(c, d.id, d.data()));
    if (known.get(d)) o[d.id] = known.get(d);
  }
  return o;
};
// changes of mine that still wait in line are on screen already, so news from the server must not take them back
function onTop(c) {
  const at = c === 'me' ? 'data/users/' + info.uid : c;
  for (const [p, { next: n }] of queue) {
    const i = p.lastIndexOf('/'),
      id = p.slice(i + 1);
    if (!n || p.slice(0, i) !== at) continue;
    R[c] = { ...R[c] };
    if (n.del) delete R[c][id];
    else R[c][id] = n.set || deep(R[c][id], n.update);
  }
}
function listen(c, q) {
  return new Promise((done) => {
    const t = setTimeout(() => {
      info.slow = true;
      bump();
      done(false);
    }, 10000);
    unsub.push(
      q.onSnapshot(
        (s) => {
          R[c] = read(c, s);
          onTop(c);
          rebuild(c);
          if (c === 'me') rebuildAll();
          if (c === 'groups' || c === 'links') scope();
          if (!s.metadata.fromCache) {
            clearTimeout(t);
            info.slow = false;
            if (c === 'profiles') info.known = true;
            done(true);
          }
          bump();
        },
        (e) => {
          clearTimeout(t);
          if (e?.code === 'revoked') info.lost = true;
          done(false);
          bump();
        },
      ),
    );
  });
}
// Chats, check-ins, comments, plans and photos are read through filters: my groups, and people I know.
// What strangers write never reaches this browser.
const live = new Map();
function follow(c, qs) {
  const key = qs.map((q) => q[0]).join('|'),
    old = live.get(c);
  if (old?.key === key) return old.first;
  old?.offs.forEach((f) => f());
  const x = { key, offs: [], parts: {} };
  live.set(c, x);
  const show = () => {
    if (qs.every((q) => x.parts[q[0]])) {
      R[c] = Object.assign({}, ...Object.values(x.parts));
      onTop(c);
      if (c === 'games') scope(); // who shares their place depends on the game
      rebuild(c);
      bump();
    }
  };
  if (!qs.length) show();
  x.first = Promise.all(
    qs.map(
      ([n, q]) =>
        new Promise((done) =>
          x.offs.push(
            q.onSnapshot(
              (s) => {
                x.parts[n] = read(c, s);
                show();
                if (!s.metadata.fromCache) done(true);
              },
              () => {
                x.parts[n] ||= {};
                show();
                done(false);
              },
            ),
          ),
        ),
    ),
  );
  return x.first;
}
const BY = ['status', 'hearts', 'notes', 'rsvps', 'wishes']; // one document per person, found by its author
function scope() {
  const u = info.uid,
    col = (n) => cloud.collection(n),
    pals = new Set([u]),
    g = Object.keys(R.groups).sort();
  for (const l of Object.values(R.links)) if (l.ok && (l.a === u || l.b === u)) pals.add(l.a === u ? l.b : l.a);
  const folk = new Set(pals);
  for (const x of Object.values(R.groups)) x.m.forEach((m) => folk.add(m));
  const cut = (a) => {
      const o = [];
      for (let i = 0; i < a.length && i < 90; i += 30) o.push(a.slice(i, i + 30));
      return o;
    },
    B = cut([...pals].sort()),
    F = cut([...folk].sort()),
    G = cut(g),
    since = addDays(dkey(), -3);
  return Promise.all([
    follow(
      'msgs',
      G.map((x) => ['g' + x, col('msgs').where('g', 'in', x).where('d', '>=', addDays(dkey(), -90))]),
    ),
    follow(
      'days',
      G.map((x) => ['g' + x, col('days').where('g', 'in', x).where('d', '>=', since)]),
    ),
    follow('plans', [...G.map((x) => ['g' + x, col('plans').where('g', 'in', x)]), ['m', col('plans').where('m', 'array-contains', u)]]),
    follow('moments', [
      ...B.map((x) => ['b' + x, col('moments').where('by', 'in', x)]),
      ...G.map((x) => ['g' + x, col('moments').where('g', 'in', x)]),
    ]),
    ...(info.fire ? [follow('places', info.map ? [['m', col('places')]] : [])] : []),
    // hide and seek with GPS
    ...(info.net
      ? [
          follow('games', [['m', col('games').where('m', 'array-contains', u)]]),
          follow(
            'spots',
            Object.keys(R.games)
              .filter((k) => R.games[k].in[u] && !R.games[k].end)
              .slice(-3)
              .map((k) => ['g' + k, col('spots').where('game', '==', k)]),
          ),
        ]
      : []),
    ...BY.map((c) =>
      follow(
        c,
        F.map((x) => ['b' + x, col(c).where('by', 'in', x)]),
      ),
    ),
  ]);
}
// the friends map only listens while somebody looks at it
export const watchMap = (on) => {
  if (info.map === on || !info.fire) return;
  info.map = on;
  scope();
};
async function connect(claude) {
  const [db, user, assets] = await Promise.all(['db', 'user', 'assets'].map((n) => claude.use(n).catch(() => null)));
  if (!db) return false;
  const can = user ? await user.can('data.write') : null,
    edit = user ? await user.canEdit() : false;
  const uid = user ? await user.id() : null;
  if (can === false || !uid) return false; // may look, not write: they get their own copy on this device
  info.owner = user ? await user.isOwner() : false;
  info.sure = can === true || edit;
  cloud = db;
  files = assets;
  info.cloudUid = uid;
  return true;
}
async function goShared() {
  const localUid = info.uid;
  info.uid = info.cloudUid;
  info.mode = 'shared';
  info.upload = !!files;
  const mine = { ...R };
  for (const c of ALL) R[c] = {};
  const col = (n) => cloud.collection(n),
    jobs = [
      listen('profiles', col('profiles')),
      listen('links', col('links')),
      listen('groups', col('groups').where('m', 'array-contains', info.uid)),
      listen('reports', col('reports')),
      listen('me', col('data/users/' + info.uid)),
    ];
  const ok = await Promise.all(jobs);
  await Promise.race([scope(), wait(5000)]);
  if (ok.every(Boolean) && !R.profiles[info.uid] && mine.profiles[localUid]) await adopt(localUid, mine).catch(() => {});
}
// someone started on this device before the shared version was reachable: bring their things along
async function adopt(old, mine) {
  const p = mine.profiles[old];
  if (!p?.u || (await claimName(p.u)) !== 'ok') return;
  let text = JSON.stringify(Object.fromEntries(ALL.map((c) => [c, mine[c]])))
    .split(old)
    .join(info.uid);
  for (const ref of new Set(text.match(/l:[a-z0-9]{12}/g) || [])) {
    const b = await getBlob(ref);
    let to = null;
    if (b && files)
      to = await files.upload(b).then(
        (r) => 'a:' + r.id,
        () => null,
      );
    text = to ? text.split(ref).join(to) : text.split(`"${ref}"`).join('null');
  }
  const all = JSON.parse(text);
  for (const c of ALL) for (const id in all[c]) if (!(c === 'moments' && !all[c][id].f)) put(c, id, all[c][id]);
  for (const c of ALL) for (const id in mine[c]) drop(`L/${c}/${id}`);
  toast('Your profile is now saved in your account');
}

// ---------- start
export async function boot() {
  idb = await openDb();
  info.saves = !!idb;
  const docs = await loadDocs(),
    put0 = (k, v) => {
      const [a, c, ...id] = k.split('/');
      if (a === 'L' && R[c]) R[c][id.join('/')] = v;
    };
  docs.forEach(([k, v]) => put0(k, v));
  info.uid = mem.docs.get('X/uid');
  if (!info.uid) {
    info.uid = 'u' + rid(12);
    save('X/uid', info.uid);
  }
  try {
    info.legacy = JSON.parse(localStorage.getItem('life-web-v1'));
  } catch {}
  let c = window.claude?.use ? window.claude : null;
  if (!c && location.protocol.startsWith('http')) {
    const m = await import('./fire.js').catch(() => null);
    if (m?.onFire()) {
      c =
        info.fire =
        info.net =
          await m.fireStore((x) => {
            info.down = x;
            bump();
          });
      info.down = false;
      info.link = c.link;
      c.onLine = (ok) => {
        if (info.slow === !ok) return;
        info.slow = !ok;
        bump();
      };
    }
  }
  if (!c && location.protocol.startsWith('http')) {
    // the GitHub version can run with its own little server
    c = await import('./server.js')
      .then((m) =>
        m.ownServer(() => {
          info.down = true;
          bump();
        }),
      )
      .catch(() => null);
    info.down = false;
    if (c) {
      info.own = info.net = c;
      c.onLine = (ok) => {
        info.slow = !ok;
        bump();
      };
      if (!c.in)
        await new Promise((go) => {
          info.gate = async (code) => {
            await c.join(code);
            info.gate = null;
            go();
            bump();
          };
          bump();
        });
      c.invite().then(
        (l) => (info.link = l),
        () => {},
      );
    }
  }
  let link = Promise.resolve(false);
  if (c?.use) {
    link = connect(c).catch(() => false);
    c.use('sample').then(
      async (s) => {
        if (!s) return;
        info.ai = s;
        const l = await s.limits().catch(() => null);
        info.search = !!l?.webSearch;
        bump();
      },
      () => {},
    );
    c.use('downloads').then(
      (d) => {
        info.save = d;
        bump();
      },
      () => {},
    );
  }
  info.linked = link;
  const got = await Promise.race([link, wait(7000).then(() => 'slow')]);
  if (got === true) await Promise.race([goShared(), wait(11000)]);
  else {
    info.mode = 'local';
    if (got === 'slow') {
      info.slow = true;
      link.then(async (ok) => {
        info.slow = false;
        if (ok) {
          await goShared();
          loadSamples();
        }
        bump();
      });
    }
  }
  loadSamples();
  let day = dkey();
  setInterval(() => {
    if (dkey() !== day) {
      day = dkey();
      loadSamples();
    }
    bump();
  }, 30000); // clocks and midnight
}
export function loadSamples() {
  const was = mem.docs.get(`S/days/demo.g.usual~${addDays(dkey(), -1)}`)?.cap,
    W = seed(info.uid, was === info.uid ? was : null),
    mineU = R.profiles[info.uid]?.u;
  for (const c of ALL) S[c] = W[c] || {};
  for (const id in S.profiles)
    if (S.profiles[id].u && S.profiles[id].u === mineU) S.profiles[id] = { ...S.profiles[id], u: mineU.slice(0, 13) + '_2' };
  for (const [k, v] of mem.docs) {
    if (!k.startsWith('S/')) continue;
    const [, c, ...id] = k.split('/'),
      i = id.join('/');
    if (!S[c]) continue;
    if (v === null) delete S[c][i];
    else if (c !== 'status' || v.d === dkey()) S[c][i] = v;
  }
  // remember who wore the sample crown today, so tomorrow it moves on
  const d = `demo.g.usual~${dkey()}`;
  if (S.days[d] && !mem.docs.has('S/days/' + d) && R.profiles[info.uid]) save('S/days/' + d, S.days[d]);
  rebuildAll();
}

// ---------- write. Returns a promise that settles when it is stored
function store(c, id, full, op) {
  if (BY.includes(c) && full && !isSample(id) && !full.by) {
    full = { ...full, by: info.uid };
    op = op.set ? { set: full } : { update: { ...op.update, by: info.uid } };
  }
  if (isSample(id) || full?.demo) {
    if (op.del) delete S[c][id];
    else S[c][id] = full;
    rebuild(c);
    bump();
    return save(`S/${c}/${id}`, op.del ? null : full);
  }
  if (op.del) {
    R[c] = { ...R[c] };
    delete R[c][id];
  } else R[c] = { ...R[c], [id]: full };
  if (c === 'me') rebuildAll();
  else rebuild(c);
  if ((c === 'groups' || c === 'links') && cloud && info.mode === 'shared') scope();
  bump();
  if (info.mode !== 'shared') return op.del ? drop(`L/${c}/${id}`) : save(`L/${c}/${id}`, full);
  const w = write(path(c, id), op);
  w.catch(failed);
  return w;
}
const now = (c, id) => (isSample(id) ? S : R)[c][id];
export const put = (c, id, data) => store(c, id, data, { set: data });
export const patch = (c, id, part) => {
  const old = now(c, id),
    full = deep(old || {}, part);
  return store(c, id, full, old ? { update: part } : { set: full });
};
export const del = (c, id) => store(c, id, null, { del: true });
// Asking to be friends. When both ask at the same moment, that's a yes from both
export async function ask(id, l) {
  if (info.mode !== 'shared') return put('links', id, l);
  R.links = { ...R.links, [id]: l };
  rebuild('links');
  bump();
  const d = cloud.doc('links/' + id);
  try {
    for (let i = 0; i < 9; i++) {
      if (i < 8 && !(await d.acquire({ holder: info.uid, ttlMs: 1500 })).acquired) {
        await wait(300 + Math.random() * 400); // the other one is writing right now
        continue;
      }
      const s = await d.get(),
        x = s.exists ? s.data() : null,
        both = !!x?.by && x.by !== info.uid,
        all = [...new Set([...(x?.s || []), ...l.s])];
      try {
        await (both ? d.update({ ok: true, okAt: Date.now(), s: all }) : x?.by ? d.update({ s: all }) : d.set(l));
      } catch (e) {
        if (info.fire && e?.code === 'invalid_argument' && i < 2) continue; // the other one was a moment faster
        throw e;
      }
      return both;
    }
  } catch (e) {
    failed(e);
  }
}

// ---------- usernames: first come, first served, and then yours for good
const NO = ['admin', 'buddy', 'life', 'claude', 'anthropic', 'you', 'someone', 'support', 'demo'];
export const nameRule = (u) =>
  u.length < 3
    ? 'At least 3 characters.'
    : !/^[a-z]/.test(u)
      ? 'Start with a letter.'
      : /[_.]$/.test(u)
        ? 'End with a letter or number.'
        : NO.includes(u)
          ? 'That one is reserved.'
          : '';
export async function nameFree(u) {
  if (Object.entries(R.profiles).some(([id, p]) => p.u === u && id !== info.uid)) return false;
  if (!cloud) return true;
  try {
    const s = await cloud.doc('names/' + u).get();
    return !(s.exists && s.data()?.u && s.data().u !== info.uid);
  } catch {
    return true;
  }
}
export async function claimName(u) {
  if (info.mode !== 'shared') return 'ok';
  const d = cloud.doc('names/' + u);
  try {
    const l = await d.acquire({ holder: info.uid, ttlMs: 8000 });
    if (!l.acquired) return 'taken';
    const s = await d.get();
    if (s.exists && s.data()?.u && s.data().u !== info.uid) return 'taken';
    await d.set({ u: info.uid, at: Date.now() });
    return 'ok';
  } catch (e) {
    return e?.code === 'invalid_argument' ? (info.sure ? 'taken' : 'readonly') : 'error';
  }
}
export const freeName = (u) => {
  if (cloud)
    cloud
      .doc('names/' + u)
      .delete()
      .catch(() => {});
};
// they can look but not write: carry on with a copy on this device
export function fallBack() {
  unsub.forEach((f) => f());
  unsub = [];
  live.forEach((x) => x.offs.forEach((f) => f()));
  live.clear();
  cloud = files = null;
  info.mode = 'local';
  info.upload = true;
  info.uid = mem.docs.get('X/uid');
  for (const c of ALL) R[c] = {};
  loadSamples();
}

// ---------- photos and videos. 'a:id' is an upload, 'l:id' is on this device
const urls = new Map();
// Pictures that didn't load. Screens show a drawn face or a note instead, and try again when the internet is back
const broken = new Set();
export const lost = (ref) => broken.has(ref);
export const markLost = (ref) => {
  if (broken.has(ref)) return;
  broken.add(ref);
  bump();
};
addEventListener('online', () => {
  broken.clear();
  bump();
});
export async function upload(blob, here) {
  if (info.mode === 'shared' && !here) {
    if (!files) throw { code: 'not_granted', message: 'Only people invited as Editor can add photos.' };
    const r = await files.upload(blob);
    if (info.fire) {
      urls.set(r.id, URL.createObjectURL(blob)); // I have it already
      blob.arrayBuffer().then((b) => run('blobs', 'readwrite', (s) => s.put({ t: blob.type, b }, r.id)));
    }
    return 'a:' + r.id;
  }
  if (info.mode === 'local') navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clean up our photos
  const id = rid(12);
  mem.blobs.set(id, blob);
  urls.set(id, URL.createObjectURL(blob));
  // as plain bytes: Safari's private mode refuses to store files as they are
  const b = await blob.arrayBuffer().catch(() => null);
  if (b) await run('blobs', 'readwrite', (s) => s.put({ t: blob.type, b }, id));
  save('X/bytes', { ...mem.docs.get('X/bytes'), [id]: blob.size });
  return 'l:' + id;
}
async function getBlob(ref) {
  const id = ref.slice(2);
  const x = mem.blobs.get(id) || (await run('blobs', 'readonly', (s) => s.get(id)));
  return x?.b ? new Blob([x.b], { type: x.t }) : x || null;
}
// a photo from Firebase is fetched once and then stays on this phone. The oldest ones go after a while
async function fromAfar(id) {
  const x = await getBlob('a:' + id);
  if (x) return x;
  for (let i = 0; i < 4; i++) {
    const b = await info.fire.media(id).catch(() => undefined);
    if (b === null) return null; // deleted
    if (b) {
      const l = [...(mem.docs.get('X/far') || []).filter((y) => y !== id), id];
      b.arrayBuffer().then((y) => run('blobs', 'readwrite', (s) => s.put({ t: b.type, b: y }, id)));
      for (const old of l.splice(0, l.length - 400)) run('blobs', 'readwrite', (s) => s.delete(old));
      save('X/far', l);
      return b;
    }
    await wait(1500 * (i + 1)); // it may still be on its way
  }
  return null;
}
export function mediaSrc(ref) {
  if (typeof ref !== 'string' || broken.has(ref)) return null;
  if (ref.startsWith('a:') && !info.fire) return /^a:[\w-]{6,80}$/.test(ref) ? '/_blob/' + ref.slice(2) : null;
  if (!/^[al]:[\w-]{6,80}$/.test(ref)) return null;
  const id = ref.slice(2);
  if (!urls.has(id)) {
    urls.set(id, null);
    (ref[0] === 'a' ? fromAfar(id) : getBlob(ref)).then((b) => {
      if (b) {
        urls.set(id, URL.createObjectURL(b));
        bump();
      } else markLost(ref);
    });
  }
  return urls.get(id);
}
export async function dropMedia(ref) {
  if (!ref) return;
  if (ref.startsWith('a:')) {
    if (info.fire) run('blobs', 'readwrite', (s) => s.delete(ref.slice(2)));
    return files?.delete(ref.slice(2)).catch(() => {});
  }
  const id = ref.slice(2);
  if (urls.get(id)) URL.revokeObjectURL(urls.get(id));
  urls.delete(id);
  mem.blobs.delete(id);
  const left = { ...mem.docs.get('X/bytes') };
  delete left[id];
  save('X/bytes', left);
  return run('blobs', 'readwrite', (s) => s.delete(id));
}
export async function usage() {
  if (info.mode === 'shared' && files) {
    const { usage: u } = await files.list();
    if (!u) return null;
    return { used: u.bytes, max: u.maxBytes, n: u.files };
  }
  // only our own photos: other pages at the same address keep their things in this browser too
  const e = await navigator.storage?.estimate?.().catch(() => null),
    used = Object.values(mem.docs.get('X/bytes') || {}).reduce((a, b) => a + b, 0);
  return e ? { used, max: used + Math.max(0, e.quota - e.usage) } : null;
}

// ---------- sample crown and real crown: the first person to open a group today
export async function claimCrown(g, members) {
  const t = dkey(),
    id = `${g}~${t}`;
  if (isSample(g) || now('days', id)?.cap) return;
  if (members.length > 1 && now('days', `${g}~${addDays(t, -1)}`)?.cap === info.uid) return; // not twice in a row
  const doc = { g, d: t, cap: info.uid, at: Date.now(), done: {} };
  if (info.mode !== 'shared') return put('days', id, doc);
  try {
    const d = cloud.doc('days/' + id),
      l = await d.acquire({ holder: info.uid, ttlMs: 6000 });
    if (!l.acquired) return;
    const s = await d.get();
    if (s.exists && s.data()?.cap) return;
    await d.set(doc);
  } catch {}
}
// everything about me, for "Download my data"
export const myData = () => {
  const u = info.uid,
    has = (v) => JSON.stringify(v).includes(u);
  return Object.fromEntries(
    ALL.map((c) => [c, Object.fromEntries(Object.entries(R[c]).filter(([id, v]) => c === 'me' || id.includes(u) || has(v)))]),
  );
};
async function wipeMine() {
  const u = info.uid,
    p = R.profiles[u],
    media = [p?.ph];
  // older things that are not on screen
  if (cloud && info.mode === 'shared')
    for (const [c, f, op] of [
      ['msgs', 'u', '=='],
      ['days', 'cap', '=='],
      ['plans', 'by', '=='],
      ['moments', 'by', '=='],
      ['moments', 'who', 'array-contains'],
    ])
      await cloud
        .collection(c)
        .where(f, op, u)
        .get()
        .then(
          (s) => (R[c] = { ...read(c, s), ...R[c] }),
          () => {},
        );
  const A = Object.fromEntries(ALL.map((c) => [c, { ...R[c] }])); // as it is now: with every step I see less
  for (const [id, m] of Object.entries(A.moments))
    if (m.by === u) {
      media.push(m.f, m.th);
      await del('moments', id);
    } else if (m.who?.includes(u)) await patch('moments', id, { who: m.who.filter((x) => x !== u) });
  for (const [id, x] of Object.entries(A.days)) if (x.cap === u) await patch('days', id, { cap: null });
  for (const id in A.me) if (id.startsWith('m~')) media.push(A.me[id].f, A.me[id].th);
  for (const [id, x] of Object.entries(A.msgs))
    if (id.includes(u)) {
      media.push(...(x.l || []).map((m) => m.f));
      await del('msgs', id);
    }
  for (const [id, x] of Object.entries(A.plans)) if (x.by === u) await del('plans', id);
  for (const [id, g] of Object.entries(A.groups))
    if (g.m?.includes(u)) await (g.m.length < 2 || g.dm ? del('groups', id) : patch('groups', id, { m: g.m.filter((x) => x !== u) }));
  for (const id in A.links) if (id.includes(u)) await del('links', id);
  for (const c of [...BY, 'reports', 'profiles']) if (A[c][u]) await del(c, u);
  for (const id in A.me) await del('me', id);
  for (const m of media) await dropMedia(m);
  if (p?.u) freeName(p.u);
}
export async function wipe() {
  const key = R.me.invite?.k;
  info.fire?.leaving();
  if (info.own) await info.own.remove(info.uid);
  else await wipeMine();
  await info.fire?.remove(key);
  for (const k of [...mem.docs.keys()]) if (k !== 'X/uid') drop(k);
  // and every photo on this device, also the ones sent to sample friends
  urls.forEach((u) => u && URL.revokeObjectURL(u));
  urls.clear();
  mem.blobs.clear();
  await run('blobs', 'readwrite', (s) => s.clear());
  try {
    localStorage.setItem('life-web-moved', '1');
  } catch {}
  if (info.fire) return location.reload(); // and start again as somebody new
  loadSamples();
}
