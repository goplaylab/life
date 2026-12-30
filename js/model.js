// What the data means: friends, groups, missions, the week planner, matching, activity.
import { bump, rid, toast, blip, dkey, addDays, dow, daysBetween, atTime, hm, nowMin, list, LONG, feel, ui, wait } from './lib.js';
import { kin, flip, answers, goodKin, isLove } from './kin.js';
import { D, info, put, patch, del, ask, upload, dropMedia, samplesOn } from './store.js';
import { topic } from './topics.js';
import { VENUES, SPOT, IDEAS, PICKS, match, reply, HANGS, nextDow, PEOPLE } from './data.js';

export const me = () => info.uid;
export const my = () => D.profiles.get(me());
export const isDemo = (id) => String(id || '').includes('demo.');
export const newId = (demo) => (demo ? 'demo.' : '') + rid(12);
const GONE = { n: 'Someone', u: '', av: { c: 9, e: 'dot', m: 'flat', t: 'none' }, gone: true };
export const P = (id) => D.profiles.get(id) || GONE;

// ---------- settings
const DEF = {
  ground: 'sunny',
  look: 'auto',
  big: false,
  motion: true,
  sound: false,
  buzz: true,
  limit: 0,
  samples: true,
  aud: 'friends',
  develop: false,
};
export const pref = (k) => (k === 'samples' ? samplesOn() : (D.me.get('prefs')?.[k] ?? DEF[k]));
export const setPref = (k, v) => {
  const w = patch('me', 'prefs', { [k]: v });
  applyPrefs();
  return w;
};
export function applyPrefs() {
  const r = document.documentElement,
    l = pref('look');
  r.dataset.ground = pref('ground');
  window.lifeLook?.(l === 'auto' ? '' : l, pref('ground'));
  r.classList.toggle('big', pref('big'));
  r.classList.toggle('still', !pref('motion'));
  Object.assign(feel, { sound: pref('sound'), buzz: pref('buzz'), motion: pref('motion') });
}
export const seen = () => D.me.get('seen') || {};
export const markSeen = (part) => patch('me', 'seen', part);
export const blocked = () => Object.keys(D.me.get('blocked') || {}).filter((k) => D.me.get('blocked')[k]);
export const block = (id) => {
  patch('me', 'blocked', { [id]: Date.now() });
  const l = linkOf(id);
  if (l) del('links', l.id);
  toast(`@${P(id).u || 'They'} can't reach you any more`);
};
export const unblock = (id) => patch('me', 'blocked', { [id]: 0 });
export const report = (id, why) => {
  if (!isDemo(id)) patch('reports', me(), { l: { [`${id}~${Date.now()}`]: why } });
  block(id);
};

// ---------- friends
export const linkId = (a, b) => [a, b].sort().join('~');
export const linkOf = (id, who = me()) => {
  const k = linkId(who, id),
    l = D.links.get(k);
  return l && { ...l, id: k };
};
export const isFriend = (id) => !!linkOf(id)?.ok;
export function friendsOf(id = me()) {
  const out = [];
  for (const l of D.links.values())
    if (l.ok && (l.a === id || l.b === id)) {
      const o = l.a === id ? l.b : l.a;
      if (D.profiles.has(o)) out.push(o);
    }
  return out.sort((a, b) => P(a).n.localeCompare(P(b).n));
}
export const mutual = (id) => {
  const mine = new Set(friendsOf());
  return friendsOf(id).filter((x) => mine.has(x));
};
const asked = () =>
  [...D.links]
    .filter(([, l]) => !l.ok && l.by !== me() && (l.a === me() || l.b === me()))
    .map(([id, l]) => ({ ...l, id, from: l.by }))
    .filter((l) => !blocked().includes(l.from) && D.profiles.has(l.from));
// My own setting decides who reaches me. The others stay quiet until I add that person myself, then we are friends at once
const lets = (id) => isDemo(id) || my()?.req === 'all' || (my()?.req === 'fof' && mutual(id).length > 0);
export const requestsIn = () => asked().filter((l) => lets(l.from));
export const quietIn = () => asked().filter((l) => !lets(l.from)).length;
// On Firebase everybody can type a username, so I say who asks, but only if they are in my age group. And never the story they wrote
export const quietWho = () => (info.fire && my()?.req !== 'none' ? asked().filter((l) => !lets(l.from) && !!P(l.from).adult === !!my()?.adult) : []);
export const needsBack = (id) =>
  !isDemo(id) &&
  P(id).req !== 'all' &&
  !(info.fire && P(id).req === 'fof' && !!P(id).adult === !!my()?.adult) &&
  (P(id).req === 'none' || !mutual(id).length);
export const requestsOut = () =>
  [...D.links].filter(([, l]) => !l.ok && l.by === me()).map(([id, l]) => ({ ...l, id, to: l.a === me() ? l.b : l.a }));
// Being put into a group is not a yes: somebody only counts as there once they are friends with someone in it
const inside = (g, id) => g.m.includes(id) && (!!g.demo || g.by === id || g.m.some((u) => u !== id && linkOf(u, id)?.ok));
const mineToo = (g) => (g.dm ? !!g.demo || others(g).every(isFriend) : inside(g, me()));
// friends and people in my groups see names, everyone else only usernames
export const knows = (id) => id === me() || isFriend(id) || [...D.groups.values()].some((g) => !g.dm && inside(g, id) && inside(g, me()));
export const nameOf = (id) => (id === me() ? 'You' : knows(id) ? P(id).n : P(id).u ? '@' + P(id).u : 'Someone');
// how somebody looks to me: strangers only show their drawn face
export const V = (id) => (knows(id) || !P(id).ph ? P(id) : { ...P(id), ph: null });
export const byName = (u) => {
  for (const [id, p] of D.profiles) if (p.u === u && p.u) return id;
  return null;
};

// what they are to me, and what that makes me: "father.son". Both have to say it before it counts
export const setKin = (id, c) => {
  const k = linkId(me(), id);
  patch('links', k, { r: { [me()]: c } });
  if (isDemo(id) && kin(c)) setTimeout(() => patch('links', k, { r: { [id]: flip(c) || answers(c)[0] } }), 1200);
};
// couples only among people of the same age group
export const kinOk = (id, c) => goodKin(c) && !(isLove(c) && !!P(id).adult !== !!my()?.adult);
// "c" is what they are to me, if I said so
export async function askFriend(id, stories, key, c) {
  const say = kinOk(id, c) ? c : '',
    r = await ask1(id, stories, key, say);
  if (say && r !== 'sent' && r !== 'quiet') {
    // right after joining this phone may not have heard of the friendship yet
    (async () => {
      for (let i = 0; i < 100 && !isFriend(id); i++) await wait(200);
      if (isFriend(id)) setKin(id, say);
    })();
  }
  return r;
}
async function ask1(id, stories, key, c) {
  const l = linkOf(id);
  if (l?.ok) {
    const s = [...new Set([...l.s, ...stories])];
    if (s.length !== l.s.length) patch('links', l.id, { s });
    return 'story';
  }
  if (l && l.by !== me()) {
    accept(l.id, stories);
    return 'both';
  }
  // with a key from their invite link nobody has to wait for a yes
  if (key && info.fire && (await info.fire.join(id, stories, key, l))) {
    nowFriends(id);
    return 'both';
  }
  if (l) {
    patch('links', l.id, { s: [...new Set([...l.s, ...stories])], ...(key && { k: key }) });
    if (c) patch('links', l.id, { r: { [me()]: c } });
    return 'sent';
  }
  const [a, b] = [me(), id].sort(),
    x = { a, b, by: me(), ok: false, s: stories, at: Date.now(), ...(key && { k: key }), ...(c && { r: { [me()]: c } }) };
  if (isDemo(id)) {
    put('links', `${a}~${b}`, { ...x, demo: true });
    setTimeout(() => {
      const n = linkOf(id);
      if (n && !n.ok) {
        patch('links', n.id, { ok: true, okAt: Date.now() });
        if (c) patch('links', n.id, { r: { [id]: flip(c) } });
        toast(`${P(id).n} said yes 🎉`);
        blip('win');
      }
    }, 2600);
  } else ask(`${a}~${b}`, x).then((both) => both === true && nowFriends(id));
  return needsBack(id) && !key ? 'quiet' : 'sent';
}
const nowFriends = (id) => {
  blip('win');
  setTimeout(() => toast(`You and ${P(id).n} are friends`), 250); // only now I get to see the name
};
export const accept = (id, more = []) => {
  const l = D.links.get(id),
    from = l.a === me() ? l.b : l.a,
    // they said what I am to them, and I say yes to that too. Or they came with a link I made for exactly that person
    c = flip(l.r?.[from]) || D.me.get('invite')?.r?.[l.k]?.c;
  patch('links', id, { ok: true, okAt: Date.now(), s: [...new Set([...l.s, ...more])], ...(l.k && { k: null }) });
  if (kinOk(from, c)) setKin(from, c);
  nowFriends(from);
};
// On our own server and on Firebase my invite link carries a key that only I hand out. Whoever comes with it is my friend at once
// A link for one person can carry who we are to each other: whoever opens my link for my father is my father
export const inviteLink = (g, c) => {
  if (goodKin(c) && flip(c)) return kinLink(c);
  if (g) patch('me', 'invite', { g: { [g]: Date.now() } }); // whoever comes with it may join this group
  const old = D.me.get('invite');
  if (info.fire) {
    // a key works for a week, so a link that got around doesn't let people in forever
    if (!(old?.k?.length > 15 && Date.now() - old.at < 4 * 864e5)) {
      const k = rid(18);
      info.fire.newKey(k).catch((e) => console.warn('Life:', e?.code));
      patch('me', 'invite', { k, at: Date.now() });
    }
  } else if (!old?.k) patch('me', 'invite', { k: rid(10) });
  return `${info.link}-${my().u}-${D.me.get('invite').k}${g ? '-' + g : ''}`;
};
const kinLink = (c) => {
  let k = D.me.get('invite')?.k;
  if (info.fire) {
    const made = Object.entries(D.me.get('invite')?.r || {}).find(([, x]) => x.c === c && Date.now() - x.at < 4 * 864e5);
    k = made?.[0];
    if (!k) {
      k = rid(18);
      info.fire.newKey(k).catch((e) => console.warn('Life:', e?.code));
      patch('me', 'invite', { r: { [k]: { c, at: Date.now() } } });
    }
  } else if (!k) patch('me', 'invite', { k: (k = rid(10)) });
  return `${info.link}-${my().u}-${k}~${c}`;
};
// people who came with one of those links: I say my half too
const byKin = () => {
  const r = D.me.get('invite')?.r || {};
  return [...D.links].filter(([, l]) => l.ok && r[l.k] && l.by !== me() && (l.a === me() || l.b === me()) && l.r?.[me()] === undefined);
};
export const kinKeys = () =>
  byKin()
    .map(([id]) => id)
    .join();
export const kinIn = () => {
  for (const [, l] of byKin()) {
    const c = D.me.get('invite').r[l.k].c;
    if (kinOk(l.by, c)) setKin(l.by, c);
  }
};
const letInAlready = new Set(); // news from the server can be a moment behind, so nobody gets announced twice
const joining = () =>
  [...D.links]
    .filter(([, l]) => l.ok && l.j && (l.a === me() || l.b === me()))
    .map(([id, l]) => ({ id, l, g: l.j, u: l.a === me() ? l.b : l.a }))
    .filter(
      (x) =>
        D.me.get('invite')?.g?.[x.g] > Date.now() - 8 * 864e5 &&
        G(x.g)?.m.includes(me()) &&
        !G(x.g).m.includes(x.u) &&
        !!P(x.u).u &&
        !letInAlready.has(x.id + x.g),
    );
export const joiners = () =>
  joining()
    .map((x) => x.id)
    .join();
export const letIn = () => {
  for (const { id, l, g, u } of joining()) {
    letInAlready.add(id + g);
    patch('groups', g, { m: [...G(g).m, u] });
    patch('links', id, { s: [...new Set([...l.s, G(g).t])] });
    say(g, `${P(u).n} joined`, { quiet: 1 });
  }
};
export const withKey = () =>
  asked()
    .filter((l) => l.k && l.k === D.me.get('invite')?.k)
    .map((l) => l.id)
    .join();
export const decline = (id) => del('links', id);
export const unfriend = (id) => del('links', linkId(me(), id));
// friends who are not on Life yet, by username
export const contacts = () =>
  Object.entries(D.me.get('contacts')?.l || {})
    .filter(([, c]) => c)
    .map(([u, c]) => ({ u, ...c }));
export const addContact = (u, s) =>
  patch('me', 'contacts', { l: { [u]: { s: [...new Set([...(D.me.get('contacts')?.l?.[u]?.s || []), ...s])], at: Date.now() } } });
export const dropContact = (u) => patch('me', 'contacts', { l: { [u]: 0 } });
export const waitingHere = () =>
  contacts()
    .filter((c) => byName(c.u) && !isDemo(byName(c.u)))
    .map((c) => c.u)
    .join();
export function meetContacts() {
  for (const c of contacts()) {
    const id = byName(c.u);
    if (id && id !== me() && !isDemo(id)) {
      askFriend(id, c.s);
      dropContact(c.u);
    }
  }
}
export const stories = () => {
  const m = new Map();
  const add = (s, x) => m.set(s, [...(m.get(s) || []), x]);
  for (const id of friendsOf()) (linkOf(id).s.length ? linkOf(id).s : ['Friends']).forEach((s) => add(s, { id }));
  for (const r of requestsOut()) (r.s.length ? r.s : ['Friends']).forEach((s) => add(s, { id: r.to, wait: true }));
  for (const c of contacts()) c.s.forEach((s) => add(s, { u: c.u, wait: true }));
  return m;
};

// under 18s and adults never get suggested to each other
const sameAge = (id) => isDemo(id) || !!P(id).adult === !!my()?.adult;
// friends of my friends I am not connected to yet
export function boxes() {
  const mine = new Set([me(), ...friendsOf()]),
    out = new Map(),
    no = blocked();
  for (const f of friendsOf()) for (const x of friendsOf(f)) if (!mine.has(x) && !no.includes(x)) out.set(x, [...(out.get(x) || []), f]);
  return [...out]
    .map(([id, via]) => ({ id, via, open: P(id).box !== false && sameAge(id), found: !!D.me.get('found')?.[id] || !!linkOf(id) }))
    .filter((b) => !isDemo(b.id) || P(b.id).clue || !b.open)
    .sort((a, b) => b.via.length - a.via.length || (a.id < b.id ? -1 : 1))
    .slice(0, 6);
}
export function clues(b) {
  const p = P(b.id);
  if (p.clue)
    return {
      l: [
        ...b.via.filter((v) => p.clue[v.slice(5)]).map((v) => [`Ask ${P(v).n}`, `${P(v).n} says: ${p.clue[v.slice(5)]}`]),
        ['Where do I know them from?', p.met],
      ],
      opt: p.opt,
      right: p.n,
    };
  const l = b.via.slice(0, 2).map((v) => [`Ask ${P(v).n}`, `${P(v).n} knows them from: ${linkOf(b.id, v)?.s.join(', ') || 'somewhere'}.`]);
  if (p.a?.ints?.length) l.push(['What are they into?', `They like ${list(p.a.ints.slice(0, 3))}.`]);
  const others = [...D.profiles]
    .filter(([id, x]) => id !== b.id && id !== me() && x.u && !isFriend(id))
    .map(([, x]) => x.u)
    .slice(0, 2);
  return { l, opt: [p.u, ...others].sort(), right: p.u };
}
export const foundBox = (id) => patch('me', 'found', { [id]: Date.now() });

// ---------- people you'd get on with
export const mayMeet = (id) => {
  const p = P(id),
    m = my();
  return (
    id !== me() &&
    p.meet !== false &&
    p.a?.ints &&
    !isFriend(id) &&
    !blocked().includes(id) &&
    sameAge(id) &&
    (m?.adult !== false || isDemo(id) || mutual(id).length > 0) &&
    !requestsIn().some((r) => r.from === id)
  );
};
export const people = () =>
  [...D.profiles.keys()]
    .filter(mayMeet)
    .map((id) => ({ id, ...match(my()?.a, P(id).a), via: mutual(id) }))
    .sort((a, b) => b.n + b.via.length * 4 - (a.n + a.via.length * 4));
export const hangs = () => {
  if (!samplesOn()) return [];
  const a = my()?.a?.ints || [];
  return HANGS.map((h) => {
    const d = nextDow(h.dow, h.a),
      who = h.who.map((k) => 'demo.' + k),
      fit = who.reduce((s, id) => s + match(my()?.a, P(id).a).n, 0) / 3;
    return { ...h, d, who, fit, mine: a.includes(h.i), pid: `demo.h.${h.id}.${d}` };
  }).sort((x, y) => y.mine - x.mine || y.fit - x.fit);
};
export const joinHang = (h) => {
  put('plans', h.pid, {
    t: h.t,
    g: null,
    m: [me(), ...h.who],
    d: h.d,
    a: h.a,
    b: h.b,
    place: h.place,
    by: h.who[0],
    alt: [],
    demo: true,
    hang: h.id,
    at: Date.now(),
  });
  answer(h.pid, 'in');
  h.who.forEach((w) => patch('rsvps', w, { demo: true, r: { [h.pid]: { s: 'in', at: Date.now() } } }));
};

// ---------- groups and chat
export const myGroups = () =>
  [...D.groups]
    .filter(([, g]) => g.m.includes(me()) && mineToo(g))
    .map(([id, g]) => ({ ...g, id }))
    .filter((g) => !g.dm || lastMsg(g.id))
    .sort((a, b) => (lastMsg(b.id)?.at || b.at) - (lastMsg(a.id)?.at || a.at));
export const G = (id) => D.groups.get(id);
export const others = (g) => (g?.m || []).filter((x) => x !== me());
export const groupName = (g) => (g?.dm ? nameOf(others(g)[0]) : g?.t || 'Group');
// what a group does together: n is the first activity, a the others
export const acts = (g) => [...new Set([g?.n, ...(g?.a || [])])].map(topic).filter(Boolean);
export const asActs = (x) => {
  const l = [].concat(x);
  return { n: l[0] || '', a: l.slice(1) };
};
export function makeGroup(t, ids, c = 0, l = []) {
  const demo = ids.some(isDemo);
  if (demo && ids.some((i) => !isDemo(i))) {
    toast("Sample friends can't join a real group");
    return null;
  }
  const id = newId(demo);
  put('groups', id, { t, m: [me(), ...ids], by: me(), at: Date.now(), c, ...(l.length && asActs(l)), ...(demo && { demo: true }) });
  return id;
}
export function dmWith(id) {
  const g = 'dm~' + linkId(me(), id);
  if (!G(g)) put('groups', g, { dm: true, m: [me(), id], by: me(), at: Date.now(), ...(isDemo(id) && { demo: true }) });
  return g;
}
export function msgs(g) {
  const out = [];
  for (const x of D.msgs.values()) if (x.g === g) for (const m of x.l) out.push({ ...m, u: x.u });
  const no = blocked();
  return out
    .filter((m) => !no.includes(m.u))
    .sort((a, b) => a.at - b.at)
    .slice(-250);
}
export const lastMsg = (g) => msgs(g).at(-1);
export const unread = (g) => {
  const t = seen().g?.[g] || 0;
  return msgs(g).filter((m) => m.u !== me() && m.at > t).length;
};
export function say(g, t, { quiet, ...extra } = {}) {
  // one document per person and day, and a new one after 100 messages, so it never gets too big to save
  let id = `${g}~${me()}~${dkey()}`;
  for (let n = 2; D.msgs.get(id)?.l.length >= 100; n++) id = `${g}~${me()}~${dkey()}~${n}`;
  const demo = isDemo(g),
    old = D.msgs.get(id),
    m = { i: rid(6), t, at: Date.now(), ...extra };
  const w = put('msgs', id, { g, u: me(), d: dkey(), l: [...(old?.l || []), m], ...(demo && { demo: true }) });
  if (demo && !quiet) chime(g, t);
  return w;
}
export const unsay = (g, m) => {
  const id = [...D.msgs].find(([, x]) => x.g === g && x.u === me() && x.l.some((y) => y.i === m.i))?.[0];
  if (id) {
    const x = D.msgs.get(id);
    put('msgs', id, { ...x, l: x.l.filter((y) => y.i !== m.i) });
    dropMedia(x.l.find((y) => y.i === m.i).f); // the photo too, not only the message
  }
};
// Buddy's answers are stored under the person who asked, marked as Buddy
export const buddySays = (g, t, extra = {}) => say(g, t, { b: 1, quiet: 1, ...extra });
const sampleSay = (g, u, t) => {
  const id = `${g}~${u}~${dkey()}`,
    old = D.msgs.get(id);
  put('msgs', id, { g, u, d: dkey(), l: [...(old?.l || []), { i: rid(6), t, at: Date.now() }], demo: true });
};
async function chime(g, t) {
  const o = others(G(g));
  if (!o.length || /^@?buddy\b/i.test(t)) return;
  const u = o[Math.floor(Math.random() * o.length)];
  await wait(900);
  ui.typing = { g, u };
  bump();
  await wait(1100 + Math.random() * 1200);
  ui.typing = null;
  if (D.groups.has(g)) sampleSay(g, u, reply(t));
}

// ---------- today: check-in and what we do
export const st = (id) => {
  const s = D.status.get(id);
  return s?.d === dkey() && knows(id) ? s : null;
};
export const checked = () => (st(me())?.q ?? 0) >= 5;
export function check(k, v) {
  const s = st(me()),
    q = (s?.q ?? 0) + 1;
  if (k === 'm') patch('me', 'mood', { [dkey()]: v });
  put('status', me(), { ...(s || { d: dkey(), at: Date.now() }), ...(k === 'm' ? {} : { [k]: v }), q });
}
export const setBusy = (u) => {
  const s = st(me()) || { d: dkey(), at: Date.now(), q: 0 };
  put('status', me(), { ...s, u });
};
export const redo = () => {
  const s = st(me());
  if (s) put('status', me(), { ...s, q: 0 });
};
export const word = (id) => {
  if (id === 'demo.tilen' && !checked()) return 'no answer';
  const s = st(id);
  if (!s || (id === me() && !s.q && !s.u)) return 'no answer';
  if (s.u && s.u > nowMin()) return 'till ' + (s.u % 60 ? hm(s.u) : s.u / 60);
  return s.e === 0 ? 'tired' : s.e === 2 ? 'ready' : 'free';
};
export const dayOf = (g) => D.days.get(`${g}~${dkey()}`);
export const setDay = (g, part) => {
  const id = `${g}~${dkey()}`,
    old = D.days.get(id);
  return patch('days', id, old ? part : { g, d: dkey(), cap: null, done: {}, ...(isDemo(g) && { demo: true }), ...part });
};
// what a group can pick today: [key, name, emoji or icon]
export const choices = (gid) => (isDemo(gid) ? Object.entries(PICKS).map(([k, [t, i]]) => [k, t, '', i]) : acts(G(gid)).map((t) => [t.k, t.n, t.e]));

const xy = (id) => {
  const s = st(id);
  return s?.xy || SPOT[s?.w] || SPOT.town;
};
export const mins = (p, q) => Math.max(1, Math.round((Math.hypot(p[0] - q[0], p[1] - q[1]) * 10 * 1.3) / 80));
// when can everybody make it? The one person who is much later joins later
function when(ids) {
  const u = ids.map((id) => [id, st(id)?.u || 0]).sort((a, b) => b[1] - a[1]),
    one = u.length > 2 && u[0][1] - u[1][1] >= 90 ? u[0] : null,
    base = Math.max((one ? u[1] : u[0])?.[1] || 0, Math.ceil((nowMin() + 30) / 15) * 15, 900),
    late = one && one[1] > base ? one : null; // by now they may be there from the start
  return { at: base + 15, late: late?.[0] || null, lateAt: late && late[1] + 15 };
}
const tiredCrew = (ids) => ids.filter((id) => st(id)?.e === 0).length >= Math.max(2, ids.length / 2);
export function sampleMission(gid, pick) {
  const ids = G(gid).m,
    bud = Math.min(...ids.map((id) => st(id)?.b ?? 2)),
    tired = tiredCrew(ids),
    can = VENUES.filter((v) => v[4] <= bud);
  let c = can.filter((v) => v[1] === pick);
  if (tired && c.some((v) => v[5])) c = c.filter((v) => v[5]);
  const far = (v) => Math.max(...ids.map((id) => Math.hypot(xy(id)[0] - v[2], xy(id)[1] - v[3]))),
    v = c.sort((a, b) => far(a) - far(b))[0],
    at = [v[2], v[3]];
  const slow = [...ids].sort((a, b) => mins(xy(b), at) - mins(xy(a), at))[0],
    nx = can.filter((x) => x[1] !== pick && (!tired || x[5])).sort((a, b) => mins(at, [a[2], a[3]]) - mins(at, [b[2], b[3]]))[0];
  const w = when(ids),
    walk = mins(at, [nx[2], nx[3]]),
    t2 = w.at + 75 + walk,
    s = [
      [w.at, v[0], `Everyone walks ${mins(xy(slow), at)} min or less`],
      [t2, nx[0], `${walk} min walk, phones in pockets`],
    ];
  if (w.late) s.push([w.lateAt, w.late === me() ? 'You arrive' : `${P(w.late).n} arrives`, 'The game waits']);
  const g = Math.max(t2 + 60, w.late ? w.lateAt + 15 : 0);
  s.push([g, 'GAME', '20 min, one phone'], [g + 20, 'Group photo', 'Opens tomorrow at 9:00'], [g + 35, 'Walk home together', "Text when you're in"]);
  return {
    t: v[0],
    why: `The fairest spot for all ${ids.length}. Longest walk: ${mins(xy(slow), at)} min${slow === me() ? ' (you)' : ` (${P(slow).n})`}.${tired ? ' Half the group is tired, so it stays calm.' : ''}`,
    at: w.at,
    xy: at,
    s: s.sort((a, b) => a[0] - b[0]).map(([h, t, n]) => ({ h, t, n })),
    by: 'rules',
    game: tired ? 'spy' : 'hs',
  };
}
export const spotOf = (id) => xy(id);
export function plainMission(gid, pick) {
  const ids = G(gid).m,
    bud = Math.min(...ids.map((id) => st(id)?.b ?? 2)),
    w = when(ids),
    tired = tiredCrew(ids),
    t = PICKS[pick] ? null : topic(pick),
    opt = t ? [[t.n]] : IDEAS[pick].filter((i) => i[1] <= bud),
    x = opt[(dow(dkey()) + ids.length) % opt.length],
    y = IDEAS[pick === 'do' || (t && t.kind !== 'Food and drinks') ? 'drink' : 'do'].find((i) => i[1] <= bud);
  const s = [
    [w.at, x[0], 'Agree on the exact place in the chat'],
    [w.at + 75, y[0], 'Phones in pockets'],
  ];
  if (w.late) s.push([w.lateAt, w.late === me() ? 'You arrive' : `${P(w.late).n} arrives`, 'The game waits']);
  const g = Math.max(w.at + 135, w.late ? w.lateAt + 15 : 0);
  s.push([g, 'GAME', '20 min, one phone'], [g + 20, 'Group photo', 'Opens tomorrow at 9:00'], [g + 35, 'Home', "Text when you're in"]);
  return {
    t: x[0],
    why: `Fits everyone's time${bud < 2 && !t ? ' and budget' : ''}.${tired ? ' Half the group is tired, so it stays calm.' : ''}`,
    at: w.at,
    s: s.sort((a, b) => a[0] - b[0]).map(([h, t, n]) => ({ h, t, n })),
    by: 'rules',
    game: tired ? 'spy' : 'hunt',
  };
}
export function facts(gid) {
  const ids = G(gid).m,
    w = when(ids);
  return {
    people: ids.length,
    tired: ids.filter((id) => st(id)?.e === 0).length,
    answered: ids.filter((id) => st(id)).length,
    start: hm(w.at),
    lateJoiner: w.late ? hm(w.lateAt) : null,
    budget: ['nothing', 'about 5 euros each', 'about 20 euros each'][Math.min(...ids.map((id) => st(id)?.b ?? 2))],
  };
}
export const pick = (gid, p, quiet) => {
  const plan = isDemo(gid) ? sampleMission(gid, p) : plainMission(gid, p);
  setDay(gid, { pick: p, plan, done: { 0: false } });
  if (quiet) return; // the same plan again, only the times moved
  say(gid, PICKS[p]?.[2] || `${topic(p).e} ${topic(p).n} today!`, { quiet: 1 });
  if (isDemo(gid)) {
    const o = others(G(gid));
    setTimeout(
      () =>
        D.groups.has(gid) &&
        sampleSay(gid, o[Math.floor(Math.random() * o.length)], ['yesss', "I'm there", 'good pick'][Math.floor(Math.random() * 3)]),
      1800,
    );
  }
};

// ---------- plans: one evening or every week
export const members = (p) => (p.g ? G(p.g)?.m : p.m) || [];
const real = (p) => (p.g ? !!G(p.g) && mineToo(G(p.g)) : p.by === me() || isDemo(p.id) || isFriend(p.by));
export const plansMine = () =>
  [...D.plans].map(([id, p]) => ({ ...p, id })).filter((p) => !p.log && !p.pin && members(p).includes(me()) && !p.off && real(p));
export const rsvp = (pid, u) =>
  D.rsvps.get(u)?.r?.[pid]?.s || (u === me() ? D.rsvps.get('demo.me')?.r?.[pid]?.s : null) || (D.plans.get(pid)?.by === u ? 'in' : null);
export const answer = (pid, s) => {
  const demo = isDemo(pid),
    id = demo ? 'demo.me' : me();
  return patch('rsvps', id, { ...(demo && { demo: true }), r: { [pid]: { s, at: Date.now() } } });
};
// what is pinned on top of a chat, see pins.js
export const pinsOf = (g) => {
  const no = blocked();
  return [...D.plans]
    .map(([id, p]) => ({ ...p, id }))
    .filter(
      (p) =>
        p.pin &&
        p.pin !== 'price' &&
        !p.off &&
        (g ? p.g === g : true) &&
        G(p.g)?.m.includes(me()) &&
        G(p.g).m.includes(p.by) &&
        real(p) &&
        !no.includes(p.by),
    )
    .sort((a, b) => b.at - a.at);
};
// what people in my groups paid somewhere, the newest first
export const paidAt = () => {
  const no = blocked();
  return [...D.plans]
    .map(([id, p]) => ({ ...p, id }))
    .filter((p) => p.pin === 'price' && !p.off && G(p.g)?.m.includes(me()) && G(p.g).m.includes(p.by) && real(p) && !no.includes(p.by))
    .sort((a, b) => b.at - a.at);
};
const pinWho = (id, u) => (isDemo(id) && u === me() ? 'demo.me' : u);
export const pinAns = (id, u) => D.rsvps.get(pinWho(id, u))?.r?.[id];
export const answerPin = (id, a) => {
  const was = pinAns(id, me()),
    // whoever wants less keeps their place in the queue
    at = was?.q && a.q && a.q <= was.q ? was.at : Date.now();
  return patch('rsvps', pinWho(id, me()), { ...(isDemo(id) && { demo: true }), r: { [id]: { s: a.q || a.l?.length ? 'in' : 'no', at, ...a } } });
};
export const coming = (p) => members(p).filter((u) => ['in', 'short', 'home'].includes(rsvp(p.id, u)));
export const missing = (p) => members(p).filter((u) => !rsvp(p.id, u));
export const week = () => {
  const t = dkey();
  return Array.from({ length: 7 }, (_, i) => addDays(t, i));
};
export const onDay = (p, d) => (p.rep ? p.rep.includes(dow(d)) && !(p.skip || []).includes(d) : p.d === d);
export const over = (p) => !p.rep && atTime(p.d, p.b) < Date.now();
// days since this group last did something together, null if Life has never seen it happen
export const lastSeen = (p) => {
  if (p.seen !== undefined) return p.seen;
  const l = plansMine()
    .filter((x) => x.id !== p.id && x.g === p.g && !x.rep && over(x) && rsvp(x.id, me()) === 'in')
    .map((x) => daysBetween(x.d, dkey()));
  return l.length ? Math.min(...l) : null;
};

// the evening several groups want at once: who needs me most goes first, the rest get a real day
export function clash() {
  const days = week(),
    open = plansMine().filter((p) => !p.rep && !p.hang && days.includes(p.d) && !over(p)),
    count = {};
  open.forEach((p) => (count[p.d] = (count[p.d] || 0) + 1));
  const d = days.find((x) => count[x] > 1 && open.some((p) => p.d === x && !rsvp(p.id, me())));
  return d ? { d, l: open.filter((p) => p.d === d) } : null;
}
export function sortOut(c, { top, merge, cap }) {
  const days = week(),
    busy = plansMine()
      .filter((p) => !c.l.some((x) => x.id === p.id))
      .flatMap((p) => days.filter((d) => onDay(p, d)).map((d) => ({ d, a: p.a, b: p.b }))),
    nights = new Set();
  let I = c.l.map((p) => ({ ...p, only: missing(p).length === 1 && missing(p)[0] === me(), last: lastSeen(p) }));
  if (merge) {
    const [a, b] = merge.map((x) => I.find((p) => p.id === x));
    if (a && b)
      I = [
        { ...a, with: b, only: a.only || b.only, last: a.last === null && b.last === null ? null : Math.max(a.last ?? 0, b.last ?? 0), alt: a.alt },
        ...I.filter((p) => p !== a && p !== b),
      ];
  }
  const score = (p) => (p.last ?? 30) + (p.only ? 15 : 0) + (top === p.id ? 1000 : 0);
  I.sort((x, y) => score(y) - score(x));
  for (const p of I) {
    p.on = null;
    const order = [c.d, ...days.filter((d) => d !== c.d && d !== dkey() && (p.alt?.length ? p.alt.includes(dow(d)) : true))];
    for (const d of order) {
      if (!nights.has(d) && nights.size >= cap) continue;
      if (busy.some((x) => x.d === d && p.a < x.b + 30 && x.a < p.b + 30) || (d === dkey() && p.a < nowMin())) continue;
      p.on = d;
      nights.add(d);
      busy.push({ d, a: p.a, b: p.b });
      break;
    }
  }
  return I;
}
export const sameFolk = (l) => {
  for (let i = 0; i < l.length; i++)
    for (let j = i + 1; j < l.length; j++) {
      const o = members(l[i]).filter((u) => u !== me() && members(l[j]).includes(u));
      if (o.length && l[i].a < l[j].b && l[j].a < l[i].b)
        return { a: l[j].a > l[i].a ? l[j].id : l[i].id, b: l[j].a > l[i].a ? l[i].id : l[j].id, who: o };
    }
  return null;
};
export const lineFor = (p) =>
  p.on === null ? "Can't this week, but you're first in line next week." : `Can't ${LONG[dow(p.d)]}, but I'm yours ${LONG[dow(p.on)]} at ${hm(p.a)}.`;
export function sendAnswers(I, c) {
  for (const p of I)
    for (const q of [p, p.with].filter(Boolean)) {
      if (p.on === c.d) {
        answer(q.id, 'in');
        if (p.with && q === p.with)
          say(q.g, `Can we merge with ${G(p.g)?.t}? ${p.t} on ${LONG[dow(c.d)]} at ${hm(p.a)}, everyone together.`, { quiet: 1 });
        if (p.with && isDemo(q.id)) patch('plans', q.id, { off: true });
        continue;
      }
      say(q.g, lineFor({ ...q, on: p.on, a: p.a }), { quiet: 1 });
      if (p.on === null) {
        answer(q.id, 'no');
        continue;
      }
      if (isDemo(q.id) || q.by === me()) {
        patch('plans', q.id, { d: p.on });
        answer(q.id, 'in');
        if (isDemo(q.g)) setTimeout(() => sampleSay(q.g, others(G(q.g))[0], `${LONG[dow(p.on)]} works for us`), 1500);
      } else answer(q.id, 'no');
    }
  blip('win');
  toast('Everyone has an answer');
}
export function makePlan(o) {
  const demo = o.g ? isDemo(o.g) : (o.m || []).some(isDemo),
    id = newId(demo);
  put('plans', id, { by: me(), at: Date.now(), alt: [], ...(demo && { demo: true }), ...o });
  answer(id, 'in');
  if (o.g)
    say(
      o.g,
      o.rep
        ? `New routine: ${o.t}, ${list(o.rep.map((d) => LONG[d]))} at ${hm(o.a)}.`
        : `New plan: ${o.t}, ${LONG[dow(o.d)]} at ${hm(o.a)}${o.place ? `, ${o.place}` : ''}. Who's in?`,
      { quiet: 1 },
    );
  if (demo)
    members({ ...o })
      .filter((u) => u !== me())
      .forEach((u, i) =>
        setTimeout(
          () => {
            if (D.plans.has(id)) patch('rsvps', u, { demo: true, r: { [id]: { s: u.endsWith('tilen') ? 'short' : 'in', at: Date.now() } } });
          },
          1500 + i * 700,
        ),
      );
  return id;
}
export const dropPlan = (p) => (isDemo(p.id) ? patch('plans', p.id, { off: true }) : del('plans', p.id));

// ---------- a year together: things friends want to do with each other. In December it is already about next year
export const wishYear = () => new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0);
export function wishes() {
  const y = wishYear(),
    who = (u) => (u === 'demo.me' ? me() : u),
    W = [...D.wishes].filter(([u]) => who(u) === me() || isFriend(u)),
    want = {};
  for (const [u, w] of W) for (const i in w.m || {}) if (w.m[i]) (want[i] ||= {})[who(u)] = w.m[i];
  return W.flatMap(([u, w]) =>
    (w.l || [])
      .filter((x) => x.y === y)
      .map((x) => ({ ...x, u, demo: !!w.demo, want: want[x.i] || {}, all: [...new Set([u, ...Object.keys(want[x.i] || {})])] })),
  ).sort((a, b) => !!a.done - !!b.done || b.all.length - a.all.length || b.at - a.at);
}
export const addWish = (t) => {
  const old = D.wishes.get(me());
  put('wishes', me(), { ...old, l: [...(old?.l || []), { i: rid(8), t, y: wishYear(), at: Date.now() }].slice(-100), m: old?.m || {} });
};
export const meToo = (x) => {
  const id = x.demo ? 'demo.me' : me(),
    on = !x.want[me()];
  patch('wishes', id, { ...(x.demo && { demo: true }), m: { [x.i]: on ? Date.now() : 0 } });
  if (on) blip('ok');
};
export const editWish = (x, part) => {
  const old = D.wishes.get(me());
  put('wishes', me(), { ...old, l: old.l.map((y) => (y.i === x.i ? part && { ...y, ...part } : y)).filter(Boolean) });
};

// guess the fun before, rate it after. Private
export const fun = () => D.me.get('fun')?.l || {};
export const setFun = (pid, part) => patch('me', 'fun', { l: { [pid]: { t: D.plans.get(pid)?.t || '', at: Date.now(), ...part } } });
// ---------- moments
const DAYMS = 864e5;
export const isStoryLive = (m) => m.story && Date.now() - m.at < DAYMS;
const visible = (m) => {
  if (blocked().includes(m.by) || seen().hide?.[m.id]) return false;
  if (m.by === me()) return true;
  if (m.aud === 'me') return false;
  if (m.g) return isDemo(m.id) || (!!G(m.g)?.m.includes(me()) && mineToo(G(m.g)) && G(m.g).m.includes(m.by));
  return isFriend(m.by);
};
// "Only me" moments live in my private part of the store, not next to everyone else's
const all = () =>
  [
    ...[...D.moments].map(([id, m]) => ({ ...m, id })),
    ...[...D.me].filter(([id]) => id.startsWith('m~')).map(([id, m]) => ({ ...m, id: id.slice(2), aud: 'me', priv: true })),
  ]
    .filter(visible)
    .sort((a, b) => b.at - a.at);
export const feed = () => all().filter((m) => !m.story && Date.now() - m.at < 14 * DAYMS);
export const memories = () => all().filter((m) => !m.story && !(m.open > Date.now()));
export const locked = (m) => m.open && m.open > Date.now();
export function storyRings() {
  const by = new Map();
  for (const m of all().filter(isStoryLive)) by.set(m.by, [m, ...(by.get(m.by) || [])]);
  const s = seen().st || {};
  const r = [...by].map(([u, l]) => ({ u, l, fresh: l.some((m) => !s[m.id]) }));
  return {
    mine: r.find((x) => x.u === me()),
    rest: r.filter((x) => x.u !== me()).sort((a, b) => b.fresh - a.fresh || b.l.at(-1).at - a.l.at(-1).at),
  };
}
export const oldStories = () => all().filter((m) => m.story && !isStoryLive(m) && m.by === me());
export const heartsOf = (mid) => {
  const out = [];
  for (const [u, h] of D.hearts) if (h.m?.[mid]) out.push(u === 'demo.me' ? me() : u);
  return [...new Set(out)];
};
export const heart = (mid) => {
  const demo = isDemo(mid),
    id = demo ? 'demo.me' : me(),
    on = !D.hearts.get(id)?.m?.[mid];
  patch('hearts', id, { ...(demo && { demo: true }), m: { [mid]: on ? Date.now() : 0 } });
  if (on) blip('ok');
  return on;
};
export const notesOf = (mid) => {
  const out = [];
  for (const [u, n] of D.notes) for (const x of n.l || []) if (x.m === mid) out.push({ ...x, u: u === 'demo.me' ? me() : u });
  const no = blocked();
  return out.filter((x) => !no.includes(x.u)).sort((a, b) => a.at - b.at);
};
export const comment = (mid, t) => {
  const demo = isDemo(mid),
    id = demo ? 'demo.me' : me(),
    old = D.notes.get(id);
  put('notes', id, { ...(demo && { demo: true }), l: [...(old?.l || []), { i: rid(6), m: mid, t, at: Date.now() }].slice(-400) });
};
export const uncomment = (x) => {
  for (const id of [me(), 'demo.me']) {
    const old = D.notes.get(id);
    if (old?.l?.some((y) => y.i === x.i)) put('notes', id, { ...old, l: old.l.filter((y) => y.i !== x.i) });
  }
};
export async function postMoment(o) {
  const id = newId(false),
    m = { by: me(), at: Date.now(), ...o };
  await (o.aud === 'me' ? put('me', 'm~' + id, m) : put('moments', id, m));
  return id;
}
export function moveMoment(m, part) {
  const { id, priv, ...old } = m,
    n = { ...old, ...part };
  if (isDemo(id)) return patch('moments', id, part);
  priv ? del('me', 'm~' + id) : del('moments', id);
  return n.aud === 'me' ? put('me', 'm~' + id, n) : put('moments', id, n);
}
export async function dropMoment(m) {
  m.priv ? del('me', 'm~' + m.id) : del('moments', m.id);
  if (!isDemo(m.id)) {
    await dropMedia(m.f);
    await dropMedia(m.th);
  }
}
export const hideMoment = (m) => markSeen({ hide: { [m.id]: 1 } });
export const addPhoto = async (blob) => upload(blob);

// ---------- free now
export const setFree = (hours, area, p) => {
  const s = st(me()) || { d: dkey(), at: Date.now(), q: 0 };
  put('status', me(), { ...s, free: hours ? Date.now() + hours * 36e5 : 0, area: area ?? s.area ?? '', p: p || null, fat: Date.now() });
};
export const freeNow = () => [me(), ...friendsOf()].map((u) => ({ u, s: D.status.get(u) })).filter((x) => x.s?.free > Date.now());

// ---------- activity
export function activity() {
  const l = [],
    m = me(),
    mine = all().filter((x) => x.by === m);
  for (const r of requestsIn()) l.push({ k: 'req', at: r.at, u: r.from, r });
  for (const [, x] of D.links) if (x.ok && x.okAt && x.by === m) l.push({ k: 'yes', at: x.okAt, u: x.a === m ? x.b : x.a });
  for (const x of mine) {
    for (const n of notesOf(x.id)) if (n.u !== m) l.push({ k: 'note', at: n.at, u: n.u, t: n.t, m: x });
    for (const u of heartsOf(x.id)) if (u !== m) l.push({ k: 'heart', at: D.hearts.get(u)?.m?.[x.id] || x.at, u, m: x });
  }
  for (const x of all()) if (x.by !== m && x.who?.includes(m)) l.push({ k: 'tag', at: x.at, u: x.by, m: x });
  for (const p of plansMine()) if (p.by !== m && !p.rep && !over(p) && !rsvp(p.id, m)) l.push({ k: 'plan', at: p.at, u: p.by, p });
  for (const p of pinsOf())
    if (p.by !== m) !pinAns(p.id, m) && !p.demo && l.push({ k: 'pin', at: p.at, u: p.by, p });
    else
      for (const u of G(p.g).m) {
        const a = u !== m && pinAns(p.id, u);
        if (a && a.s === 'in') l.push({ k: 'took', at: a.at, u, p });
      }
  for (const x of wishes()) if (x.u === m) for (const u in x.want) if (u !== m) l.push({ k: 'wish', at: x.want[u], u, t: x.t });
  for (const g of myGroups()) for (const x of msgs(g.id)) if (x.nudge === m && x.u !== m) l.push({ k: 'nudge', at: x.at, u: x.u, g: g.id });
  const no = blocked();
  return l
    .filter((x) => !no.includes(x.u))
    .sort((a, b) => b.at - a.at)
    .slice(0, 40);
}
export const news = () => activity().filter((x) => x.at > (seen().act || 0)).length;
export { PEOPLE };
