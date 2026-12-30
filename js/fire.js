// The app's side of Firebase, for the version everybody can open with a link. Like server.js it offers what store.js expects:
// a database, the person and uploads. The rules that Google's servers check are in firestore.rules.
//
// Every document that others may see carries "aud", the people who may read it, and only its author can write that list.
// So "may I see this?" is one look at the document, and one query brings everything that is meant for me.
import { rid, wait } from './lib.js';
import { HOSTS, CONFIG } from './firebase-config.js';
import { account } from './account.js';

const TEST = window.lifeTest;
export const onFire = () => HOSTS.includes(location.hostname) || !!TEST;

const keep = (k, v) => {
    try {
      v ? localStorage.setItem(k, v) : localStorage.removeItem(k);
    } catch {}
  },
  kept = (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  };
const DAY = 864e5,
  week = (t = Date.now()) => Math.floor(t / DAY / 7),
  month = (n = 0) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  },
  day = (n) => {
    const d = new Date(Date.now() + n * DAY);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
// a list inside a list is the one thing Firestore can't store
const pack = (v, inside) =>
    Array.isArray(v)
      ? inside
        ? { _l: v.map((x) => pack(x, true)) }
        : v.map((x) => pack(x, true))
      : v && Object.getPrototypeOf(v) === Object.prototype
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, pack(x)]))
        : v,
  unpack = (v) =>
    Array.isArray(v)
      ? v.map(unpack)
      : v && Object.getPrototypeOf(v) === Object.prototype
        ? Array.isArray(v._l)
          ? v._l.map(unpack)
          : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unpack(x)]))
        : v;
const pickOut = (d, keys) => Object.fromEntries(Object.entries(d).filter(([k]) => keys.includes(k))),
  without = (d, keys) => Object.fromEntries(Object.entries(d).filter(([k]) => !keys.includes(k)));
const same = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

// what only friends or people in my groups may see lives in a second document
const SIDE = {
  profiles: { c: 'cards', k: ['n', 'ph', 'bio'], who: 'folk' },
  status: { c: 'frees', k: ['free', 'area', 'p', 'fat'], who: 'pals' },
};
const MINE = ['status', 'hearts', 'notes', 'rsvps', 'wishes']; // one per person
const fail = (e) => {
  const code = { 'permission-denied': 'invalid_argument', 'resource-exhausted': 'day_full', unauthenticated: 'revoked' }[e?.code] || 'unavailable';
  return { code, message: e?.message || '' };
};

export async function fireStore(onDown) {
  let F, auth, db, user;
  for (let n = 0; ; n++) {
    try {
      F ||= await import('../vendor/firebase.js');
      if (!db) {
        const app = F.initializeApp(CONFIG);
        auth = F.initializeAuth(app, { persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence, F.inMemoryPersistence] });
        db = F.initializeFirestore(app, {
          ignoreUndefinedProperties: true,
          localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }),
        });
        if (TEST?.emu) {
          F.connectAuthEmulator(auth, `http://${TEST.emu}:9099`, { disableWarnings: true });
          F.connectFirestoreEmulator(db, TEST.emu, 8080);
        }
      }
      user = await new Promise((ok, no) => {
        const off = F.onAuthStateChanged(
          auth,
          (u) => {
            off();
            ok(u);
          },
          no,
        );
      });
      user ||= (await F.signInAnonymously(auth)).user;
      break;
    } catch (e) {
      console.warn('Life:', e?.code || e);
      if (n) onDown(true);
      await wait(Math.min(20000, 1500 * (n + 1)));
    }
  }
  const me = user.uid;
  // an invite: who handed it out, with a key that makes us friends right away
  const take = (t) => {
    const inv = /#hi-([a-z][a-z0-9_.]{2,15})-([a-z0-9]{10,24})(?:-([a-z0-9]{12}))?(?:~([a-z0-9]+\.[a-z0-9]+))?(?![a-z0-9-])/i.exec(t);
    if (!inv) return null;
    keep('life-by', JSON.stringify({ u: inv[1].toLowerCase(), k: inv[2], ...(inv[3] && { g: inv[3] }), ...(inv[4] && { r: inv[4] }) }));
    return api.by();
  };

  // ---------- live lists. Everybody who asks for the same list shares one line to the server
  const ref = (...p) => F.doc(db, ...p),
    col = (p) => F.collection(db, p),
    forMe = F.where('aud', 'array-contains', me);
  const LISTS = {
    links: () => [F.query(col('links'), F.where('a', '==', me)), F.query(col('links'), F.where('b', '==', me))],
    groups: () => [F.query(col('groups'), F.where('m', 'array-contains', me))],
    games: () => [F.query(col('games'), F.where('m', 'array-contains', me))],
    msgs: () => [
      F.query(
        col('msgs'),
        forMe,
        F.where(
          'wk',
          'in',
          [1, 0, -1, -2, -3].map((x) => week() + x),
        ),
      ),
    ],
    days: () => [F.query(col('days'), forMe, F.where('d', 'in', [1, 0, -1, -2, -3].map(day)))],
    moments: () => [
      F.query(col('moments'), forMe, F.where('mo', 'in', [1, 0, -1, -2].map(month))),
      F.query(col('moments'), F.where('by', '==', me)), // all of mine
    ],
    me: () => [col(`data/users/${me}`)],
  };
  const lists = new Map();
  const list = (c) => {
    if (lists.has(c)) return lists.get(c);
    const L = { c, parts: [], ears: new Set(), off: [], stop: null, docs: new Map(), fresh: false };
    lists.set(c, L);
    L.say = () => {
      L.docs = new Map(L.parts.flatMap((p) => [...p.docs]));
      L.fresh = L.parts.every((p) => p.fresh);
      L.ears.forEach((f) => f());
    };
    (LISTS[c] ? LISTS[c]() : [F.query(col(c), forMe)]).forEach((q, i) => {
      const p = (L.parts[i] = { docs: new Map(), fresh: false, got: false });
      let tries = 0;
      const open = () => {
        L.off[i] = F.onSnapshot(
          q,
          { includeMetadataChanges: true },
          (s) => {
            const ch = s.docChanges();
            for (const x of ch) x.type === 'removed' ? p.docs.delete(x.doc.id) : p.docs.set(x.doc.id, unpack(x.doc.data()));
            const f = !s.metadata.fromCache,
              news = ch.length || f !== p.fresh || !p.got;
            p.fresh ||= f; // once it was up to date, a short break doesn't make it worse
            p.got = true;
            tries = 0;
            api.onLine?.(f || navigator.onLine !== false);
            if (news) L.say();
          },
          (e) => {
            console.warn(`Life can't read ${c}:`, e.code);
            p.fresh = p.got = true;
            L.say();
            if (++tries < 4) setTimeout(() => lists.get(c) === L && open(), 8000 * tries);
          },
        );
      };
      open();
    });
    return L;
  };
  const listen = (c, f) => {
    const L = list(c);
    clearTimeout(L.stop);
    L.ears.add(f);
    return () => {
      L.ears.delete(f);
      if (!L.ears.size)
        L.stop = setTimeout(() => {
          L.off.forEach((x) => x?.());
          if (lists.get(c) === L) lists.delete(c);
        }, 20000);
    };
  };
  const known = (c, id) => lists.get(c)?.docs.get(id);

  // ---------- who is who to me
  let pals = new Set(), // my friends
    folk = new Set(), // and the people in my groups who really belong there
    groups = new Map(), // the ones I really belong to
    leaving = false;
  const pair = (a, b) => [a, b].sort().join('~');
  const linked = () => {
    // my own friendships, and those of my friends, so Life can say "you both know". Friends tell me their friends in "circles"
    const out = new Map(list('links').docs);
    for (const [u, c] of list('circles').docs)
      if (u !== me && pals.has(u)) for (const x of c.f || []) if (x !== me && x !== u && !out.has(pair(u, x))) out.set(pair(u, x), friendship(u, x));
    return out;
  };
  const made = new Map();
  const friendship = (u, x) => {
    const k = pair(u, x),
      [a, b] = k.split('~');
    if (!made.has(k)) made.set(k, { a, b, by: a, ok: true, s: [], at: 1 });
    return made.get(k);
  };
  let late = null;
  function people() {
    pals = new Set();
    for (const l of list('links').docs.values()) if (l.ok) pals.add(l.a === me ? l.b : l.a);
    folk = new Set(pals);
    const L = linked();
    // Anybody could put me into a group. It only counts if a friend of mine is in it who also knows the person that made it,
    // and somebody in it only gets to see me if a friend of mine there knows them
    const vouched = (g, u) => u === me || pals.has(u) || g.m.some((x) => pals.has(x) && L.get(pair(x, u))?.ok);
    groups = new Map(
      [...list('groups').docs].filter(([, g]) =>
        g.dm
          ? g.m.every((u) => u === me || pals.has(u))
          : g.m.length < 2 || vouched(g, g.by) || (!g.m.includes(g.by) && g.m.some((x) => pals.has(x))),
      ),
    );
    for (const g of groups.values()) if (!g.dm) g.m.forEach((u) => u !== me && vouched(g, u) && folk.add(u));
    faces();
    clearTimeout(late);
    late = setTimeout(share, 900);
  }
  const joined = new Map(); // who is in a group that I have just changed myself
  const audience = (who) => [me, ...[...(who === 'pals' ? pals : folk)].sort()].slice(0, 190);
  // who may see one of my documents?
  const forWhom = (c, d) => {
    if (c === 'spots') {
      const g = known('games', d.game),
        seeks = (u) => g.seek?.includes(u) || !!g.got?.[u],
        all = g ? Object.keys(g.in || {}).filter((u) => g.in[u]) : [];
      return [...new Set([me, ...(g && seeks(me) ? all : all.filter(seeks))])]; // hiders only show themselves to seekers
    }
    if (c === 'places') return [me, ...audience('pals').filter((u) => u !== me && (!d.who || d.who.includes(u)))];
    if (MINE.includes(c)) return audience('folk');
    if (d.g) return joined.get(d.g) || known('groups', d.g)?.m || [me];
    return c === 'plans' ? d.m || [me] : audience('pals');
  };
  // Somebody became a friend, left, or joined a group: tell my documents who may see them now
  async function share() {
    if (leaving || !seen.get(me)?.d) return;
    if (!['links', 'groups', 'circles', 'cards'].every((c) => list(c).fresh)) return;
    const put = (c, id, part) => F.setDoc(ref(c, id), part, { merge: true }).catch((e) => console.warn('Life:', c, e.code));
    // yesterday's games
    for (const [id, g] of lists.get('games')?.docs || []) if (g.at < Date.now() - 1.1 * DAY) F.deleteDoc(ref('games', id)).catch(() => {});
    // the rough place of somebody who was free is forgotten when the time is up
    const free = known('frees', me);
    if (free?.p && !(free.free > Date.now())) put('frees', me, { p: null });
    const f = [...pals].sort(),
      own = known('circles', me);
    if (!own || !same(own.f || [], f)) put('circles', me, { f: f.slice(0, 190), aud: audience('pals') });
    for (const c of ['cards', 'frees', ...MINE]) {
      const d = known(c, me),
        aud = audience(c === 'frees' ? 'pals' : 'folk');
      if (d && !same(d.aud || [], aud)) put(c, me, { aud });
    }
    const at = known('places', me);
    if (at && at.aud?.some((u) => u !== me && !pals.has(u))) put('places', me, { aud: at.aud.filter((u) => u === me || pals.has(u)) });
    for (const [c, k] of [
      ['msgs', 'u'],
      ['moments', 'by'],
      ['plans', 'by'],
      ['days', ''],
    ])
      for (const [id, d] of lists.get(c)?.docs || []) {
        if (k && d[k] !== me) continue;
        if (d.g && !known('groups', d.g)?.m.includes(me)) continue;
        if (c === 'plans' && !d.g) continue;
        const aud = forWhom(c, d);
        if (!same(d.aud || [], aud)) put(c, id, { aud });
      }
  }

  // ---------- profiles are fetched one by one, there is no list of everybody
  const seen = new Map(); // id -> { d: undefined (asked), null (nobody) or the profile, off }
  const ears = new Set(); // whoever wants to know about profiles
  let told = 0;
  const tell = () => {
    if (told) return;
    told = setTimeout(() => {
      told = 0;
      ears.forEach((f) => f());
    }, 15);
  };
  const face = (id, live) => {
    const x = seen.get(id);
    if (x && (x.off || !live)) return x.first;
    const y = x || { d: undefined, off: null };
    seen.set(id, y);
    const got = (s) => {
      y.d = s.exists() ? unpack(s.data()) : null;
      tell();
    };
    y.first = live
      ? new Promise((done) => {
          y.off = F.onSnapshot(
            ref('profiles', id),
            { includeMetadataChanges: true },
            (s) => {
              if (!s.exists() && s.metadata.fromCache) return; // not here yet is not "nobody"
              got(s);
              if (!s.metadata.fromCache) y.sure = true;
              done();
            },
            () => done((y.d ??= null)),
          );
        })
      : F.getDoc(ref('profiles', id)).then(got, () => {
          y.d ??= null;
        });
    return y.first;
  };
  function faces() {
    const near = new Set([me, ...folk]);
    for (const l of list('links').docs.values()) near.add(l.a === me ? l.b : l.a);
    for (const g of list('groups').docs.values()) g.m.slice(0, 60).forEach((u) => near.add(u));
    near.forEach((u) => face(u, true));
    // friends of friends: once is enough
    let n = 0;
    for (const [u, c] of list('circles').docs) if (pals.has(u)) for (const x of c.f || []) if (!near.has(x) && n++ < 60) face(x);
    for (const id in known('me', 'blocked') || {}) face(id);
    tell();
  }
  const names = new Map();
  // look people up by username, so the screens can find them
  async function find(l) {
    await Promise.race([
      Promise.all(
        [...new Set(l)].map(async (u) => {
          if (!/^[a-z][a-z0-9_.]{2,15}$/.test(u)) return;
          let id = names.get(u);
          if (!id) {
            const s = await F.getDoc(ref('names', u)).catch(() => null);
            id = s?.exists() ? s.data().u : null;
            if (id) names.set(u, id);
          }
          if (id) await face(id);
        }),
      ),
      wait(8000),
    ]);
    ears.forEach((f) => f());
    await wait(60); // now the screens know them too
  }

  // ---------- the lists as store.js wants them
  const snap = (id, d) => ({ id, exists: d !== null && d !== undefined, data: () => d ?? undefined });
  const shots = new WeakMap(); // the same document stays the same thing, so it isn't checked twice
  const shot = (id, d) => shots.get(d) || (shots.set(d, snap(id, d)), shots.get(d));
  const both = new Map();
  const merged = (c, id, a, b) => {
    const k = c + id,
      x = both.get(k);
    if (x && x.a === a && x.b === b) return x.d;
    const d = { ...(a || {}), ...(b ? pickOut(b, SIDE[c].k) : {}) };
    both.set(k, { a, b, d });
    return d;
  };
  const all = (c) => {
    if (c === 'links') return linked();
    if (c === 'groups') return groups;
    if (c === 'reports') return new Map();
    if (c === 'profiles') {
      const m = new Map();
      for (const [id, x] of seen) if (x.d) m.set(id, merged(c, id, x.d, known('cards', id)));
      return m;
    }
    if (c === 'status') {
      const m = new Map();
      for (const id of new Set([...list(c).docs.keys(), ...list('frees').docs.keys()]))
        m.set(id, merged(c, id, known(c, id), pals.has(id) || id === me ? known('frees', id) : null));
      return m;
    }
    return list(c).docs;
  };
  const NEEDS = {
    links: ['links', 'circles'],
    groups: ['groups', 'links', 'circles'],
    profiles: ['links', 'groups', 'circles', 'cards'],
    status: ['status', 'frees'],
    reports: [],
  };
  const fresh = (c) =>
    (NEEDS[c] || [c]).every((x) => list(x).fresh) &&
    (c !== 'profiles' || (!!seen.get(me)?.sure && [...seen.values()].every((x) => !x.off || x.d !== undefined)));
  const fits = (d, w) =>
    w.every(([f, op, v]) => (op === '==' ? d[f] === v : op === 'in' ? v.includes(d[f]) : op === 'array-contains' ? !!d[f]?.includes(v) : d[f] >= v));
  const place = (p) => (p === `data/users/${me}` ? 'me' : p);
  const query = (p, w = []) => ({
    where: (f, op, v) => query(p, [...w, [f, op, v]]),
    // straight from the server, for things that are too old for the lists
    get: async () => {
      const s = await F.getDocs(F.query(col(p), ...w.map((x) => F.where(...x)))).catch((e) => {
        throw fail(e);
      });
      return { docs: s.docs.map((x) => snap(x.id, unpack(x.data()))), metadata: { fromCache: false } };
    },
    onSnapshot(next) {
      const c = place(p);
      let t = 0,
        on = true;
      const go = () => {
          t ||= setTimeout(() => {
            t = 0;
            if (!on) return;
            const docs = [];
            for (const [id, d] of all(c)) if (fits(d, w)) docs.push(shot(id, d));
            next({ docs, metadata: { fromCache: !fresh(c) } });
          }, 10);
        },
        offs = (NEEDS[c] || [c]).map((x) => listen(x, go));
      if (SIDE[c]) ears.add(go);
      go();
      return () => {
        on = false;
        ears.delete(go);
        offs.forEach((f) => f());
      };
    },
  });
  const doc = (p) => {
    const i = p.lastIndexOf('/'),
      c = place(p.slice(0, i)),
      id = p.slice(i + 1),
      at = c === 'me' ? ref('data', 'users', me, id) : ref(c, id);
    // Without internet it waits on this phone and goes out later, so nobody has to wait for it here
    const sent = (w) =>
      Promise.race([
        w.catch((e) => {
          throw fail(e);
        }),
        wait(navigator.onLine === false ? 300 : 9000),
      ]);
    const save = (d, merge) => {
      const x = pack(without(d, ['aud', 'who0'])),
        now = known(c, id),
        d0 = merge ? { ...now, ...d } : d,
        put = (r, v) => (merge ? F.setDoc(r, v, { merge: true }) : F.setDoc(r, v));
      const side = SIDE[c];
      if (side) {
        const b = F.writeBatch(db),
          s = pickOut(x, side.k),
          old = known(side.c, id);
        b.set(at, { ...without(x, side.k), ...(c === 'status' && { aud: audience('folk') }) }, { merge });
        if (old || Object.values(s).some((v) => v)) if (Object.keys(s).length) b.set(ref(side.c, id), { ...s, aud: audience(side.who) }, { merge });
        return sent(b.commit());
      }
      if (c === 'groups' && d.m) {
        joined.set(id, d.m);
        const w = put(at, x),
          done = () => joined.get(id) === d.m && joined.delete(id);
        w.then(() => setTimeout(done, 3000), done);
        return sent(w);
      }
      if (c === 'me' || c === 'links' || c === 'groups' || c === 'names' || c === 'games') return sent(put(at, x));
      if (c === 'reports') return sent(put(at, { ...x, at: Date.now() }));
      // "I'm not in this photo": the one thing others may change in a moment
      if (c === 'moments' && d0.by !== me) return sent(put(at, x));
      if (c === 'places') delete x.who;
      const more = { aud: forWhom(c, d0) };
      if (c === 'msgs') more.wk = week(Date.parse(d0.d + 'T12:00:00Z') || Date.now());
      if (c === 'moments') more.mo = new Date(d0.at || Date.now()).toISOString().slice(0, 7);
      return sent(
        put(at, { ...x, ...more }).catch(async (e) => {
          // somebody joined or left the group a moment ago, and I didn't know yet
          const g = e?.code === 'permission-denied' && d0.g && (await F.getDoc(ref('groups', d0.g)).catch(() => null)),
            m = g?.exists() && g.data().m;
          if (!m || m.join() === more.aud.join()) throw e;
          return put(at, { ...x, ...more, aud: m });
        }),
      );
    };
    return {
      get: async () => {
        const s = await F.getDoc(at).catch((e) => {
          throw fail(e);
        });
        return snap(id, s.exists() ? unpack(s.data()) : null);
      },
      set: (d) => save(d, false),
      update: (d) => save(d, true),
      delete: () => {
        if (!SIDE[c]) return sent(F.deleteDoc(at));
        const b = F.writeBatch(db);
        b.delete(at);
        b.delete(ref(SIDE[c].c, id));
        if (c === 'profiles') b.delete(ref('circles', id));
        return sent(b.commit());
      },
      acquire: async () => ({ acquired: true }), // the rules decide who was first
    };
  };

  // ---------- photos: small enough to fit into a document. Their long random name is the key to them
  const LIMIT = 700000;
  const files = {
    async upload(blob) {
      if (!/^image\//.test(blob.type)) throw { code: 'too_large', message: "Videos can't go to other phones yet. A photo works." };
      const { shrink } = await import('./media.js');
      let b = blob;
      for (const [max, q] of [
        [1440, 0.78],
        [1200, 0.7],
        [900, 0.6],
        [640, 0.5],
      ]) {
        if (b.size <= (max > 1200 ? 260000 : LIMIT)) break;
        b = (await shrink(blob, max, q)).blob;
      }
      if (b.size > LIMIT) throw { code: 'too_large', message: 'This photo is too big. Try another one.' };
      const id = rid(24),
        w = F.setDoc(ref('media', id), {
          by: me,
          at: Date.now(),
          t: b.type,
          b: F.Bytes.fromUint8Array(new Uint8Array(await b.arrayBuffer())),
        });
      const r = await Promise.race([w.then(() => 1), wait(45000)]).catch((e) => {
        throw e?.code === 'resource-exhausted'
          ? { message: "Life's free space for today is used up. Try again tomorrow." }
          : { message: "That photo couldn't be sent. Try again." };
      });
      if (!r) throw { message: 'Your internet is too slow for a photo right now.' };
      return { id };
    },
    async fetch(id) {
      const s = await F.getDoc(ref('media', id));
      return s.exists() ? new Blob([s.data().b.toUint8Array()], { type: s.data().t }) : null;
    },
    delete: (id) => F.deleteDoc(ref('media', id)),
    list: async () => ({ usage: null }),
  };

  const D0 = { doc, collection: (p) => query(p) },
    person = { id: async () => me, can: async () => true, canEdit: async () => true, isOwner: async () => false };
  const api = {
    uid: me,
    skew: +(kept('life-skew') || 0),
    use: async (n) => ({ db: D0, user: person, assets: files })[n] || null,
    by: () => JSON.parse(kept('life-by') || 'null'),
    met: () => keep('life-by', ''),
    take, // a link that was pasted into the app
    find,
    link: `${location.origin}${location.pathname.replace(/index\.html$/, '')}#hi`,
    // the key in my invite link. Whoever has it becomes my friend without me having to say yes again. It works for a week
    newKey: (k) => F.setDoc(ref('keys', k), { u: me, at: F.serverTimestamp() }),
    dropKey: (k) => F.deleteDoc(ref('keys', k)).catch(() => {}),
    // I came with a friend's link: friends at once, if the key is right
    join: (id, s, k, l) =>
      (l
        ? F.setDoc(ref('links', pair(me, id)), { ok: true, okAt: Date.now(), k, s }, { merge: true })
        : F.setDoc(ref('links', pair(me, id)), { ...friendship(me, id), by: me, s, k, at: Date.now(), okAt: Date.now() })
      ).then(
        () => true,
        () => false,
      ),
    media: files.fetch,
    ...account(F, auth),
    leaving: () => (leaving = true),
    // everything else about me, and then the account itself
    async remove(key) {
      for (const [id, g] of list('groups').docs)
        if (g.m.includes(me))
          await (
            g.dm || g.m.length < 2 ? F.deleteDoc(ref('groups', id)) : F.setDoc(ref('groups', id), { m: g.m.filter((u) => u !== me) }, { merge: true })
          ).catch(() => {});
      const mine = [...(lists.get('games')?.docs || [])].filter(([, g]) => g.by === me).map(([id]) => ['games', id]);
      for (const [c, id] of [...mine, ['circles', me], ['frees', me], ['places', me], ['spots', me], ...(key ? [['keys', key]] : [])])
        await F.deleteDoc(ref(c, id)).catch(() => {});
      await F.deleteUser(auth.currentUser).catch(() => {});
      ['life-by', 'life-skew', 'life-hunt'].forEach((k) => keep(k, ''));
    },
  };

  if (take(location.hash)) history.replaceState(null, '', location.pathname);
  ['links', 'groups', 'circles'].forEach((c) => listen(c, people));
  setInterval(share, 6e4);
  listen('cards', tell);
  listen('me', () => {});
  face(me, true);
  // so that all phones count alike in a game: how far off is this phone's clock?
  (async () => {
    const at = ref('data', 'users', me, 'clock');
    if (Date.now() - (kept('life-skew-at') || 0) < DAY) return;
    const sent = Date.now();
    await F.setDoc(at, { t: F.serverTimestamp() });
    const back = Date.now(),
      x = (await F.getDocFromServer(at)).data().t.toMillis() - (sent + back) / 2;
    if (back - sent > 5000) return; // too slow to tell
    api.skew = Math.abs(x) < 1500 ? 0 : Math.round(x);
    keep('life-skew', String(api.skew));
    keep('life-skew-at', String(Date.now()));
  })().catch(() => {});
  return api;
}
