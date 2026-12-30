#!/usr/bin/env node
// Life's own little server. Nothing to install, just Node 18 or newer:   node server.mjs
//
// It serves the app, keeps everybody's things in the folder "life-data" next to this one, and decides who may see and change what.
// The app asks for data in the same way as it does on Claude, see js/server.js.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { qr } from './vendor/qr.js';
import { newKeys, goodSub, send } from './push.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// next to the app and not inside it, so nobody uploads their friends' photos to GitHub by accident
function dataFolder() {
  const beside = path.join(HERE, '..', 'life-data');
  if (process.env.DATA) return path.resolve(process.env.DATA);
  try {
    fs.mkdirSync(beside, { recursive: true });
    fs.accessSync(beside, fs.constants.W_OK);
    return beside;
  } catch {
    return path.join(HERE, 'data'); // some hosts only let the app write in its own folder
  }
}
const DATA = dataFolder(),
  PORT = Number(process.env.PORT) || 3000,
  MB = 1048576,
  MAX_FILE = 32 * MB,
  MAX_ALL = (Number(process.env.MAX_GB) || 5) * 1024 * MB,
  MAX_DOC = 256 * 1024;

// ---------- storage: one JSON file, and one file per photo or video
fs.mkdirSync(path.join(DATA, 'files'), { recursive: true });
fs.mkdirSync(path.join(DATA, 'backups'), { recursive: true });
const FILE = path.join(DATA, 'life.json');
// two windows with the same data would overwrite each other
const LOCK = path.join(DATA, 'running');
const alive = () => {
  try {
    if (Date.now() - fs.statSync(LOCK).mtimeMs > 75000) return false;
    process.kill(Number(fs.readFileSync(LOCK, 'utf8')), 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};
if (alive()) {
  console.error('\n  Life is already running in another window. If you just closed that one, wait a minute and start again.\n');
  process.exit(1);
}
fs.writeFileSync(LOCK, String(process.pid));
setInterval(() => fs.promises.utimes(LOCK, new Date(), new Date()).catch(() => {}), 30000).unref();
process.on('exit', () => fs.rmSync(LOCK, { force: true }));
const S = { code: '', owner: '', users: {}, files: {}, docs: {} };
if (fs.existsSync(FILE))
  try {
    Object.assign(S, JSON.parse(fs.readFileSync(FILE, 'utf8')));
  } catch (e) {
    console.error(`${FILE} can't be read (${e.message}).\nCopy the newest file from ${path.join(DATA, 'backups')} over it and start again.`);
    process.exit(1);
  }
const word = (n) => Array.from(crypto.randomBytes(n), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
S.code ||= word(8);
S.push ||= { ...newKeys(), site: '' }; // for notifications, see push.mjs

const cols = new Map(); // collection -> Map(id -> document)
const split = (p) => {
  const i = p.lastIndexOf('/');
  return [p.slice(0, i), p.slice(i + 1)];
};
const col = (c) => cols.get(c) || cols.set(c, new Map()).get(c);
for (const p in S.docs) {
  const [c, id] = split(p);
  col(c).set(id, S.docs[p]);
}
const get = (p) => {
  const [c, id] = split(p);
  return cols.get(c)?.get(id) ?? null;
};
let timer = null;
function save(now) {
  if (timer && !now) return; // already on its way
  clearTimeout(timer);
  const write = () => {
    timer = null;
    S.docs = {};
    for (const [c, m] of cols) if (c !== 'spots') for (const [id, d] of m) S.docs[c + '/' + id] = d; // places are never written to the disk
    try {
      fs.writeFileSync(FILE + '.new', JSON.stringify(S));
      fs.renameSync(FILE + '.new', FILE); // never half a file, even if the power goes
    } catch (e) {
      console.error(`Could not save: ${e.message}`); // disk full, or a virus scanner holds the file: try again soon
      timer = setTimeout(write, 2000);
    }
  };
  if (now) write();
  else timer = setTimeout(write, 300);
}
const unfile = (id) => {
  delete S.files[id];
  try {
    fs.rmSync(path.join(DATA, 'files', id), { force: true });
  } catch {} // Windows holds on to a file while somebody watches it. Tonight's clean-up gets it
};
// once a day: a copy of everything but the photos, and out with files that nothing points to any more
function tidy() {
  try {
    const dir = path.join(DATA, 'backups');
    if (fs.existsSync(FILE)) fs.copyFileSync(FILE, path.join(dir, `life-${new Date().toISOString().slice(0, 10)}.json`));
    for (const f of fs.readdirSync(dir).sort().slice(0, -7)) fs.unlinkSync(path.join(dir, f)); // a week is enough
    const all = JSON.stringify([...cols.values()].map((m) => [...m.values()])),
      day = Date.now() - 864e5;
    for (const id in S.files) if (S.files[id].at < day && !all.includes(id)) unfile(id);
    for (const f of fs.readdirSync(path.join(DATA, 'files')))
      if (!S.files[f] && fs.statSync(path.join(DATA, 'files', f)).mtimeMs < day) fs.rmSync(path.join(DATA, 'files', f), { force: true });
  } catch (e) {
    console.error(`Tidying up didn't work: ${e.message}`);
  }
}
tidy();
setInterval(tidy, 864e5).unref();
// the rough place of somebody who was free is forgotten when the time is up
setInterval(() => {
  for (const [id, { p, ...s }] of [...col('status')])
    if (p && !(s.free > Date.now())) {
      col('status').set(id, s);
      save();
      changed('status');
    }
}, 6e4).unref();
// yesterday's games
setInterval(() => {
  for (const [id, g] of [...col('games')]) if (Date.now() - g.at > 864e5) col('games').delete(id);
}, 36e5).unref();

// ---------- who may see what
// Who knows whom is asked thousands of times, so the answers are kept until a friendship or a group changes
let answers = new Map();
const once = (k, f) => {
  if (!answers.has(k)) answers.set(k, f());
  return answers.get(k);
};
const friends = (a, b) => col('links').get([a, b].sort().join('~'))?.ok === true;
// Being put into a group is not a yes: you count once you are friends with somebody in it, or made it
const inside = (g, u) => !!g?.m?.includes(u) && (g.by === u || g.m.some((x) => x !== u && friends(x, u)));
const seesGroup = (id, u) =>
  once(`${id} ${u}`, () => {
    const g = col('groups').get(id);
    return !!g?.m?.includes(u) && (g.dm ? g.m.every((x) => x === u || friends(x, u)) || g.by === u : inside(g, u));
  });
const knows = (a, b) =>
  a === b ||
  once(`${a} + ${b}`, () => {
    if (friends(a, b)) return true;
    for (const g of col('groups').values()) if (!g.dm && inside(g, a) && inside(g, b)) return true;
    return false;
  });
const PERSONAL = new Set(['status', 'hearts', 'notes', 'rsvps', 'wishes']);
function mayRead(me, c, id, d) {
  if (c === `data/users/${me}`) return true;
  if (PERSONAL.has(c)) return id === me || knows(me, id);
  switch (c) {
    case 'profiles':
    case 'names':
      return true;
    case 'links': // mine, and those of my friends, for "you both know"
      return d.a === me || d.b === me || friends(me, d.a) || friends(me, d.b);
    case 'groups':
      return seesGroup(id, me);
    case 'days':
      return seesGroup(d.g, me);
    case 'msgs':
      return d.u === me || seesGroup(d.g, me);
    case 'plans':
      if (d.by === me) return true;
      return d.g ? seesGroup(d.g, me) : !!d.m?.includes(me) && friends(d.by, me);
    case 'moments':
      return d.by === me || (d.g ? seesGroup(d.g, me) && !!col('groups').get(d.g).m.includes(d.by) : friends(me, d.by));
    case 'reports':
      return id === me || me === S.owner;
    case 'games': // hide and seek
      return d.by === me || (!!d.m?.includes(me) && knows(me, d.by));
    case 'spots': {
      // where a phone was at the last ping: seekers see everybody, hiders only see the seekers
      const g = col('games').get(d.game);
      return id === me || (!!g && !g.end && !!g.in?.[me] && !!g.in?.[id] && (seeks(g, me) || seeks(g, id)));
    }
  }
  return false;
}
const seeks = (g, u) => !!g.seek?.includes(u) || !!g.got?.[u];
// strangers get a username and a drawn face, never the name or the photo
const outside = new WeakMap();
const view = (me, c, id, d) => {
  // where somebody is when they're free is for friends, not for everyone in a group with them
  if (c === 'links' && d.r && d.a !== me && d.b !== me) {
    const { r, ...rest } = d; // who is whose brother is between the two of them
    return rest;
  }
  if (c === 'status' ? id === me || friends(me, id) : c !== 'profiles' || knows(me, id)) return d;
  if (!outside.has(d)) {
    const { n, ph, p, free, ...rest } = d;
    outside.set(d, rest);
  }
  return outside.get(d);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const NAME = /^[a-z][a-z0-9_.]{2,15}$/;
// old: what is there now, neu: what should be there, null to delete
function mayWrite(me, c, id, old, neu) {
  if (c === `data/users/${me}`) return true;
  if (PERSONAL.has(c)) return id === me;
  switch (c) {
    case 'reports':
      return id === me || (me === S.owner && !!old);
    case 'spots':
      return id === me && (!neu || (neu.by === me && !!col('games').get(neu.game)?.in?.[me] && !col('games').get(neu.game).end));
    case 'games': {
      if (!old) return !!neu && neu.by === me && !!neu.m?.includes(me) && neu.m.every((u) => knows(me, u)) && (!neu.g || seesGroup(neu.g, me));
      if (old.by === me) return !neu || (neu.by === me && same(neu.m, old.m));
      if (!neu || !mayRead(me, c, id, old)) return false;
      // the others: join, leave, "I've been found", and the end
      const rest = ({ in: a, got: b, end, why, c: d, ...x }) => x,
        only = (a = {}, b = {}) => Object.keys({ ...a, ...b }).every((k) => k === me || same(a[k], b[k]));
      return same(rest(old), rest(neu)) && only(old.in, neu.in) && only(old.got, neu.got) && (same(old.c, neu.c) || !!neu.end);
    }
    case 'names':
      if (!neu) return old?.u === me;
      return NAME.test(id) && neu.u === me && (!old || old.u === me) && [undefined, id].includes(col('profiles').get(me)?.u);
    case 'profiles':
      if (id !== me) return false;
      if (!neu) return true;
      return NAME.test(neu.u) && col('names').get(neu.u)?.u === me && (!old?.u || old.u === neu.u); // yours for good
    case 'links': {
      const [a, b] = id.split('~');
      if (a === b || (me !== a && me !== b) || [a, b].sort().join('~') !== id) return false;
      if (!neu) return true;
      if (neu.a !== a || neu.b !== b || !col('profiles').has(a) || !col('profiles').has(b)) return false;
      if (!old) return neu.by === me && neu.ok !== true;
      if (!same(old.r?.[me === a ? b : a], neu.r?.[me === a ? b : a])) return false; // who I am to them is theirs to say
      return neu.by === old.by && (neu.ok === old.ok || (neu.ok === true && old.by !== me)); // only the other one can say yes
    }
    case 'groups':
      if (!old) return !!neu && neu.by === me && !!neu.m?.includes(me);
      if (!old.m?.includes(me)) return false;
      return neu ? neu.by === old.by : !!old.dm || old.m.length < 2 || old.by === me;
    case 'days': {
      const g = neu?.g || old?.g;
      if (!seesGroup(g, me) || !id.startsWith(g + '~')) return false;
      const was = old?.cap || null,
        now = neu?.cap || null;
      return was === now || (!was && now === me) || (was === me && !now); // the first one up keeps the crown
    }
    case 'msgs': {
      const d = neu || old;
      return d?.u === me && id.startsWith(`${d.g}~${me}~`) && (!neu || seesGroup(d.g, me));
    }
    case 'plans':
      if (old) return old.by === me && (!neu || (neu.by === me && (!neu.g || seesGroup(neu.g, me))));
      return !!neu && neu.by === me && (neu.g ? seesGroup(neu.g, me) : !!neu.m?.includes(me));
    case 'moments':
      if (!old) return !!neu && neu.by === me && (!neu.g || seesGroup(neu.g, me));
      if (old.by === me) return !neu || (neu.by === me && (!neu.g || seesGroup(neu.g, me)));
      if (!neu) return me === S.owner;
      return (
        mayRead(me, c, id, old) &&
        same({ ...old, who: 0 }, { ...neu, who: 0 }) &&
        same(
          neu.who,
          (old.who || []).filter((u) => u !== me),
        )
      ); // take my tag out
  }
  return false;
}

// ---------- reading and writing
const PATH = /^[\w.~:@+-]{1,200}(\/[\w.~:@+-]{1,200}){0,7}$/;
const merge = (a, b) => {
  const o = { ...a };
  for (const k of Object.keys(b)) {
    if (k === '__proto__') continue;
    const x = b[k],
      y = o[k];
    o[k] = x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) && !Array.isArray(y) ? merge(y, x) : x;
  }
  return o;
};
const no = (code, message = '') => Object.assign(new Error(message), { code, mine: true });
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
// The app checks everything it gets, see js/clean.js. The server only insists on the fields it works with itself
const names = (x) => Array.isArray(x) && x.length <= 200 && x.every((y) => typeof y === 'string'),
  text = (x) => x === null || x === undefined || typeof x === 'string';
const SHAPE = {
  groups: (d) => names(d.m),
  games: (d) => names(d.m) && names(d.seek) && isObj(d.in) && isObj(d.got),
  plans: (d) => d.m === undefined || names(d.m),
  moments: (d) => d.who === undefined || names(d.who),
};
const TEXT = {
  names: ['u'],
  links: ['by'],
  groups: ['by'],
  msgs: ['g', 'u'],
  days: ['g', 'cap'],
  plans: ['g', 'by'],
  moments: ['g', 'by'],
  games: ['g', 'by'],
  spots: ['game', 'by'],
};
const sound = (c, d) => (TEXT[c] || []).every((k) => text(d[k])) && (!SHAPE[c] || SHAPE[c](d));
const filters = (w) => (Array.isArray(w) ? w.filter((x) => Array.isArray(x) && typeof x[0] === 'string').slice(0, 10) : []);
function find(me, c, w = []) {
  const out = [];
  for (const [id, d] of cols.get(c) || []) {
    const hit = w.every(([f, op, v]) =>
      op === '=='
        ? d[f] === v
        : op === 'in'
          ? Array.isArray(v) && v.includes(d[f])
          : op === 'array-contains'
            ? Array.isArray(d[f]) && d[f].includes(v)
            : op === '>='
              ? typeof d[f] === typeof v && !isObj(v) && !Array.isArray(v) && d[f] >= v
              : false,
    );
    if (hit && mayRead(me, c, id, d)) out.push([id, view(me, c, id, d)]);
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
const locks = new Map();
let rev = 0; // counts the changes, so a phone knows when it has caught up with its own
function act(me, { op, p, d, w, holder, ttl }) {
  holder = typeof holder === 'string' ? holder.slice(0, 100) : '';
  if (typeof p !== 'string' || !PATH.test(p)) throw no('invalid_argument', 'Bad path');
  if (op === 'query') return { docs: find(me, p, filters(w)) };
  const [c, id] = split(p),
    old = get(p);
  if (op === 'get') return { d: old && mayRead(me, c, id, old) ? view(me, c, id, old) : null };
  if (op === 'lock') {
    // only for the three things that people may grab at the same moment
    const mine = c === 'names' ? NAME.test(id) : c === 'links' ? id.split('~').includes(me) : c === 'days' && seesGroup(id.split('~')[0], me);
    if (!mine) throw no('invalid_argument');
    const l = locks.get(p),
      t = Date.now();
    if (l && l.until > t && l.holder !== me + holder) return { acquired: false };
    if (locks.size > 500) for (const [k, x] of locks) if (x.until < t) locks.delete(k);
    locks.set(p, { holder: me + holder, until: t + Math.min(1e4, Math.max(1000, typeof ttl === 'number' ? ttl : 5000)) });
    return { acquired: true };
  }
  if (op === 'del') {
    if (!old) return { rev };
    if (!mayWrite(me, c, id, old, null)) throw no('invalid_argument', 'Not yours to delete');
    col(c).delete(id);
  } else if (op === 'set' || op === 'update') {
    if (!isObj(d) || (op === 'update' && !old)) throw no('invalid_argument', 'Nothing to save');
    const neu = op === 'set' ? d : merge(old, d);
    if (JSON.stringify(neu).length > MAX_DOC) throw no('quota_exceeded', 'Too long');
    if (!sound(c, neu) || !mayWrite(me, c, id, old, neu)) throw no('invalid_argument', 'Not yours to change');
    if (c === 'games' && neu.end) {
      // the game is over: where everybody was is gone too
      neu.c = null;
      for (const [u, x] of [...col('spots')]) if (x.game === id) col('spots').delete(u);
      changed('spots');
    }
    if (c === 'names') for (const [k, x] of [...col('names')]) if (x.u === me && k !== id) col('names').delete(k); // one name each
    col(c).set(id, neu);
    setImmediate(() => tell(me, c, id, old, neu));
  } else throw no('invalid_argument');
  if (locks.get(p)?.holder.startsWith(me)) locks.delete(p); // done, the next one may go
  save();
  changed(c);
  return { rev };
}

// ---------- notifications, for phones that asked for them. Few on purpose: only when a person wants something from you
const lastTold = new Map();
const nameFor = (u, id) => {
  const p = col('profiles').get(id);
  return (knows(u, id) && p?.n) || (p?.u ? '@' + p.u : 'Somebody');
};
const short = (t, n = 140) => (String(t || '').length > n ? String(t).slice(0, n - 1) + '…' : String(t || ''));
// is Life open in front of them right now? Then they see it anyway
const looking = (u) =>
  [...clients.values()].some((k) => k.me === u && !k.away) || [...asking.values()].some((k) => k.me === u && !k.away && Date.now() - k.at < 20000);
async function notify(u, note, me) {
  const l = S.users[u]?.push;
  if (!l?.length || u === me || looking(u) || get(`data/users/${u}/blocked`)?.[me]) return;
  const k = u + note.tag;
  if (!note.now && Date.now() - (lastTold.get(k) || 0) < 20000) return; // a lively chat buzzes once, not ten times
  if (lastTold.size > 5000) lastTold.clear();
  lastTold.set(k, Date.now());
  for (const s of [...l])
    if ((await send(s, note, S.push, S.push.site || 'https://example.com')) === false && S.users[u]) {
      S.users[u].push = S.users[u].push.filter((x) => x.endpoint !== s.endpoint);
      save();
    }
}
function tell(me, c, id, old, neu) {
  if (c === 'msgs') {
    const g = col('groups').get(neu.g),
      had = new Set((Array.isArray(old?.l) ? old.l : []).map((m) => m?.i)),
      m = (Array.isArray(neu.l) ? neu.l : []).filter((x) => isObj(x) && !had.has(x.i) && !x.b).pop();
    if (!g || !m) return;
    for (const u of g.m) {
      if (u === me || !seesGroup(neu.g, u)) continue;
      const all = get(`data/users/${u}/prefs`)?.chats === true,
        text = m.f ? 'sent a photo' : short(m.t),
        by = nameFor(u, me);
      if (m.nudge === u) notify(u, { title: `${by} says: we need you`, body: short(m.t), tag: 'nudge', now: true, go: ['chat', neu.g] }, me);
      else if (g.dm || (all && !/^(New plan: |Hide and seek, )/.test(m.t)))
        // those two have a notification of their own
        notify(u, { title: g.dm ? by : short(g.t, 40), body: g.dm ? text : `${by}: ${text}`, tag: 'g' + neu.g, go: ['chat', neu.g] }, me);
    }
  } else if (c === 'links') {
    const other = neu.a === me ? neu.b : neu.a;
    if (!old && !neu.ok) {
      // the same rule as in the app: strangers stay quiet, unless you allow them
      const req = col('profiles').get(other)?.req,
        both = [...col('profiles').keys()].some((x) => friends(x, me) && friends(x, other));
      if (req === 'all' || (req !== 'none' && both))
        notify(
          other,
          { title: `${nameFor(other, me)} wants to be friends`, body: short(neu.s?.[0] || 'Do you know them?'), tag: 'friends', go: ['friends'] },
          me,
        );
    } else if (neu.ok && !old?.ok)
      notify(
        other,
        { title: `You and ${nameFor(other, me)} are friends`, body: 'Do something together this week?', tag: 'friends', go: ['friends'] },
        me,
      );
  } else if (c === 'plans' && !old && neu.pin !== 'price') {
    for (const u of neu.g ? col('groups').get(neu.g)?.m || [] : neu.m || [])
      if (mayRead(u, c, id, neu))
        notify(
          u,
          neu.pin
            ? {
                title: `${nameFor(u, me)} pinned ${short(neu.t, 40)}`,
                body: 'Have a look on top of the chat.',
                tag: 'pin',
                now: true,
                go: ['chat', neu.g],
              }
            : { title: `${nameFor(u, me)}: ${short(neu.t, 40)}?`, body: 'Say if you are in.', tag: 'plan', now: true, go: ['plan'] },
          me,
        );
  } else if (c === 'games' && !old) {
    for (const u of neu.m)
      if (mayRead(u, c, id, neu))
        notify(
          u,
          { title: `${nameFor(u, me)} wants to play hide and seek`, body: 'Open Life to join.', tag: 'game', now: true, go: ['play', 'hs'] },
          me,
        );
  } else if (c === 'notes') {
    const had = new Set((Array.isArray(old?.l) ? old.l : []).map((n) => n?.i));
    for (const n of (Array.isArray(neu.l) ? neu.l : []).filter((x) => isObj(x) && !had.has(x.i)).slice(-3)) {
      const m = col('moments').get(n.m);
      if (m && mayRead(me, 'moments', n.m, m))
        notify(m.by, { title: `${nameFor(m.by, me)} commented`, body: short(n.t), tag: 'moments', go: ['moments'] }, me);
    }
  }
}

// everything about one person goes
function erase(u) {
  if (S.users[u]) delete S.users[u].push;
  const groups = col('groups'),
    gone = new Set();
  for (const [id, g] of [...groups]) {
    if (!g.m?.includes(u)) continue;
    const m = g.m.filter((x) => x !== u);
    if (g.dm || !m.length || (g.by === u && m.length === 1)) groups.delete(id) && gone.add(id);
    else groups.set(id, { ...g, m });
  }
  for (const [c, all] of cols)
    for (const [id, d] of [...all]) {
      const mine =
        c === 'data/users/' + u ||
        ((PERSONAL.has(c) || ['profiles', 'reports', 'spots'].includes(c)) && id === u) ||
        (c === 'names' && d.u === u) ||
        (c === 'links' && (d.a === u || d.b === u)) ||
        (c === 'msgs' && d.u === u) ||
        (['moments', 'plans', 'games'].includes(c) && d.by === u) ||
        (c !== 'groups' && gone.has(d.g));
      if (mine) all.delete(id);
      else if (c === 'moments' && d.who?.includes(u)) all.set(id, { ...d, who: d.who.filter((x) => x !== u) });
      else if (c === 'days' && d.cap === u) all.set(id, { ...d, cap: null });
    }
  for (const [id, f] of Object.entries(S.files)) if (f.by === u) unfile(id);
}

// ---------- live: every open app hears about changes it may see
const clients = new Map();
const hangUp = (id) => {
  const k = clients.get(id);
  clients.delete(id);
  k?.res.end();
};
const asking = new Map(); // phones that ask every few seconds
const dirty = new Set();
let flushing = null;
function changed(c) {
  rev++;
  if (c === 'links' || c === 'groups') answers = new Map();
  dirty.add(c);
  flushing ||= setTimeout(() => {
    const all = ['links', 'groups', 'profiles', 'games'].some((c) => dirty.has(c)); // these also change who may see what
    for (const k of clients.values())
      try {
        for (const s of k.subs.values()) if (all || dirty.has(s.p)) push(k, s);
        k.res.write(`data: {"rev":${rev}}\n\n`);
      } catch (e) {
        console.error(e); // one phone's trouble is not everybody's
      }
    dirty.clear();
    flushing = null;
  }, 15);
}
// what is new for this phone since the last time: everything once, then only the differences
function news(me, s) {
  const old = s.has,
    now = new Map(find(me, s.p, s.w)),
    docs = [...now].filter(([id, d]) => old?.get(id) !== d),
    gone = old ? [...old.keys()].filter((id) => !now.has(id)) : [];
  s.has = now;
  return !old || docs.length || gone.length ? { i: s.i, all: !old, docs, gone } : null;
}
function push(k, s) {
  const x = news(k.me, s);
  if (x) k.res.write(`data: ${JSON.stringify(x)}\n\n`);
}
const question = (s) => typeof s?.p === 'string' && PATH.test(s.p) && { i: s.i, p: s.p, w: filters(s.w), has: null };
setInterval(() => clients.forEach((k) => k.res.write(': still here\n\n')), 25000).unref();

// ---------- people: a secret cookie per phone. The server only keeps its fingerprint
const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');
const phones = new Map(Object.entries(S.users).flatMap(([u, x]) => x.t.map((h) => [h, u])));
const who = (req) => {
  const t = /(?:^|;\s*)life=([\w-]{40,})/.exec(req.headers.cookie || '')?.[1];
  return (t && phones.get(hash(t))) || null;
};
const https = (req) => req.headers['x-forwarded-proto'] === 'https';
function letIn(req, res, u) {
  const t = crypto.randomBytes(32).toString('base64url');
  (S.users[u] ||= { at: Date.now(), t: [] }).t.push(hash(t));
  S.users[u].t = S.users[u].t.slice(-10);
  phones.set(hash(t), u);
  S.owner ||= u; // the first one in runs the place
  save();
  res.setHeader('Set-Cookie', `life=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${https(req) ? '; Secure' : ''}`);
}
const pairs = new Map(); // short codes for a second phone, ten minutes each
const pairFor = (u) => {
  for (const [c, p] of pairs) if (p.until < Date.now()) pairs.delete(c);
  const c = String(crypto.randomInt(1e7, 1e8));
  pairs.set(c, { u, until: Date.now() + 6e5 });
  return c;
};
const tries = new Map(); // wrong codes per address
let misses = 0; // and from everywhere together
setInterval(() => (misses = 0), 6e5).unref();
const guess = (req) => {
  // behind a tunnel every visitor comes from this computer, so go by what the tunnel says
  const from = String(req.socket.remoteAddress),
    ip = /^(::1|(::ffff:)?127\.)/.test(from)
      ? String(req.headers['x-forwarded-for'] || from)
          .split(',')
          .pop()
          .trim()
      : from,
    t = tries.get(ip);
  if (t && t.until > Date.now() && t.n >= 10) throw no('rate_limited', 'Too many wrong codes. Wait ten minutes.');
  if (tries.size > 2000) tries.clear();
  return () => {
    if (++misses > 100) pairs.clear(); // somebody is guessing from many addresses
    tries.set(ip, { n: t && t.until > Date.now() ? t.n + 1 : 1, until: Date.now() + 6e5 });
  };
};

// ---------- photos and videos
const KIND = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8,
  'image/png': (b) => b.toString('latin1', 1, 4) === 'PNG',
  'image/gif': (b) => b.toString('latin1', 0, 3) === 'GIF',
  'image/webp': (b) => b.toString('latin1', 8, 12) === 'WEBP',
  'video/mp4': (b) => b.toString('latin1', 4, 8) === 'ftyp',
  'video/webm': (b) => b.readUInt32BE(0) === 0x1a45dfa3,
};
const used = () => Object.values(S.files).reduce((s, f) => s + f.size, 0);
const body = (req, max) =>
  new Promise((ok, bad) => {
    const parts = [];
    let n = 0;
    req.on('data', (b) => {
      n += b.length;
      if (n > max) {
        bad(no('too_large', 'That file is too big.'));
        req.destroy();
      } else parts.push(b);
    });
    req.on('end', () => ok(Buffer.concat(parts)));
    req.on('error', bad);
  });
function sendFile(req, res, file, type, cache) {
  const size = fs.statSync(file).size,
    r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  res.setHeader('Content-Type', type);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', cache);
  let from = 0,
    to = size - 1;
  if (r && (r[1] || r[2])) {
    // iPhones ask for videos in pieces
    from = r[1] ? +r[1] : Math.max(0, size - +r[2]);
    to = r[1] && r[2] ? Math.min(+r[2], size - 1) : size - 1;
    if (from > to || from >= size) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` });
      return res.end();
    }
    res.statusCode = 206;
    res.setHeader('Content-Range', `bytes ${from}-${to}/${size}`);
  }
  res.setHeader('Content-Length', to - from + 1);
  if (req.method === 'HEAD' || !size) return res.end();
  fs.createReadStream(file, { start: from, end: to })
    .on('error', () => res.destroy())
    .pipe(res);
}

// ---------- the app itself
const TYPES = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json',
  webmanifest: 'application/manifest+json',
  woff2: 'font/woff2',
  png: 'image/png',
  svg: 'image/svg+xml',
  txt: 'text/plain; charset=utf-8',
};
const OPEN = /^(index\.html|sw\.js|manifest\.webmanifest|(css|js|vendor|fonts|icons|docs|licences)\/[\w.-]+)$/;
// only the app's own scripts may run, plus the one inside index.html
const inline = [...fs.readFileSync(path.join(HERE, 'index.html'), 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map((m) => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`)
  .join(' ');
const CSP = `default-src 'self'; script-src 'self' ${inline}; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://tile.openstreetmap.org; media-src 'self' blob:; connect-src 'self' blob: https://overpass-api.de; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`;

const small = (req) => /\bgzip\b/.test(req?.headers['accept-encoding'] || '');
const json = (res, x, status = 200, req = null) => {
  let b = JSON.stringify(x);
  if (b.length > 2000 && small(req)) {
    b = zlib.gzipSync(b);
    res.setHeader('Content-Encoding', 'gzip');
  }
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(b);
};
// the app's own files, squeezed once and then kept
const squeezed = new Map();
function sendApp(req, res, f) {
  const file = path.join(HERE, f),
    end = f.split('.').pop(),
    { size, mtimeMs } = fs.statSync(file),
    tag = `"${size.toString(36)}-${Math.round(mtimeMs).toString(36)}"`;
  if (f === 'index.html') res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('ETag', tag);
  res.setHeader('Vary', 'Accept-Encoding');
  if (req.headers['if-none-match'] === tag) {
    res.writeHead(304, { 'Cache-Control': 'no-cache' });
    return res.end();
  }
  if (!small(req) || !['html', 'js', 'css', 'svg', 'txt', 'webmanifest'].includes(end))
    return sendFile(req, res, file, TYPES[end] || 'application/octet-stream', 'no-cache');
  if (squeezed.get(f)?.tag !== tag) squeezed.set(f, { tag, b: zlib.gzipSync(fs.readFileSync(file)) });
  const { b } = squeezed.get(f);
  res.writeHead(200, { 'Content-Type': TYPES[end], 'Content-Encoding': 'gzip', 'Content-Length': b.length, 'Cache-Control': 'no-cache' });
  res.end(req.method === 'HEAD' ? undefined : b);
}
async function api(req, res, url) {
  const me = who(req),
    at = url.pathname;
  if (at === '/api/hello') return json(res, { life: 1, me, owner: !!me && me === S.owner, t: Date.now() });
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.headers['x-life'] !== '1') throw no('invalid_argument'); // other websites can't send this
  if (at === '/api/join' && req.method === 'POST') {
    const wrong = guess(req),
      { code } = JSON.parse(await body(req, 1000)) || {},
      c = String(code || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, ''),
      p = pairs.get(c);
    let u = me;
    if (p && p.until > Date.now()) {
      // somebody who came in as new by mistake: that empty account isn't needed
      if (me && me !== p.u && me !== S.owner && !col('profiles').has(me)) delete S.users[me];
      u = p.u;
      pairs.delete(c);
    } else if (c !== S.code) {
      wrong();
      throw no('invalid_argument', "That code doesn't work.");
    } else u ||= 'u' + word(14);
    letIn(req, res, u);
    return json(res, { me: u, owner: u === S.owner });
  }
  if (!me) throw no('not_granted', 'Join first.');
  if (at === '/api/db' && req.method === 'POST') return json(res, act(me, JSON.parse(await body(req, MAX_DOC * 2)) || {}));
  if (at === '/api/invite') return json(res, { code: S.code, links: addresses().map((a) => `${a}/#join-${S.code}`) });
  if (at === '/api/pair' && req.method === 'POST') {
    // for my own second phone, or the owner lets somebody back in
    const { u = me } = JSON.parse(await body(req, 1000)) || {};
    if (u !== me && (me !== S.owner || !S.users[u])) throw no('invalid_argument');
    return json(res, { code: pairFor(u) });
  }
  if (at === '/api/remove' && req.method === 'POST') {
    // "Delete everything" for yourself. The owner can also put somebody else out, then the old invite code stops working too
    const { u } = JSON.parse(await body(req, 1000)) || {};
    if (u !== me) {
      if (me !== S.owner || !S.users[u]) throw no('invalid_argument');
      for (const h of S.users[u].t) phones.delete(h);
      delete S.users[u];
      for (const [id, k] of [...clients]) if (k.me === u) hangUp(id);
      S.code = word(8);
    }
    erase(u);
    save();
    changed('links');
    return json(res, { rev, ...(me === S.owner && { code: S.code }) });
  }
  if (at === '/api/live') {
    const k = { me, res, subs: new Map() },
      id = url.searchParams.get('c') || word(12);
    hangUp(id);
    const mine = [...clients].filter(([, x]) => x.me === me);
    if (mine.length > 11) hangUp(mine[0][0]); // a dozen open windows is plenty
    clients.set(id, k);
    res.on('error', () => {});
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no', Connection: 'keep-alive' });
    res.write('retry: 1500\n\nevent: ready\ndata: 1\n\n');
    return res.on('close', () => clients.get(id) === k && clients.delete(id));
  }
  if (at === '/api/sub' && req.method === 'POST') {
    const { c, add, drop } = JSON.parse(await body(req, MAX_DOC)) || {},
      k = clients.get(c);
    if (!k || k.me !== me) throw no('unavailable', 'Not connected');
    if (Array.isArray(drop)) drop.forEach((i) => k.subs.delete(i));
    for (const s of (Array.isArray(add) ? add : []).slice(0, 100)) {
      const x = k.subs.size < 100 && question(s);
      if (!x) continue;
      k.subs.set(x.i, x);
      push(k, x);
    }
    return json(res, {});
  }
  if (at === '/api/poll' && req.method === 'POST') {
    // for tunnels that hold the live line back: the app asks every few seconds and gets what is new
    const { c, n, q, away } = JSON.parse(await body(req, MAX_DOC)) || {},
      t = Date.now();
    for (const [id, k] of asking) if (t - k.at > 12e4 || asking.size > 1000) asking.delete(id);
    let k = asking.get(c);
    if (!k || k.me !== me || k.n !== n) asking.set(c, (k = { me, n: 0, subs: new Map() })); // an answer got lost: everything again
    const was = k.subs;
    k.subs = new Map();
    for (const s of (Array.isArray(q) ? q : []).slice(0, 100)) {
      const x = question(s);
      if (x) k.subs.set(x.i, was.get(x.i) || x);
    }
    k.at = t;
    k.away = !!away;
    k.n++;
    return json(res, { rev, n: k.n, r: [...k.subs.values()].map((s) => news(me, s)).filter(Boolean) }, 200, req);
  }
  if (at === '/api/away' && req.method === 'POST') {
    // the app went to the background, or came back
    const { c, away } = JSON.parse(await body(req, 1000)) || {};
    for (const k of [clients.get(c), asking.get(c)]) if (k?.me === me) k.away = !!away;
    return json(res, {});
  }
  if (at === '/api/push') {
    if (req.method !== 'POST') return json(res, { key: S.push.pub });
    const { sub, off } = JSON.parse(await body(req, 4000)) || {},
      x = S.users[me],
      rest = (x.push || []).filter((s) => s.endpoint !== (sub?.endpoint || off));
    if (sub && !goodSub(sub)) throw no('invalid_argument', "This browser's notifications don't work with Life.");
    x.push = sub ? [...rest, { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }].slice(-5) : rest;
    if (https(req) && req.headers.host)
      S.push.site = 'https://' + String(req.headers['x-forwarded-host'] || req.headers.host).replace(/[^\w.:-]/g, '');
    save();
    return json(res, {});
  }
  if (at === '/api/files') return json(res, { usage: { files: Object.keys(S.files).length, bytes: used(), maxFiles: 1e5, maxBytes: MAX_ALL } });
  throw no('not_found');
}
async function files(req, res, url) {
  const me = who(req);
  if (!me) throw no('not_granted');
  if (req.method === 'POST') {
    if (req.headers['x-life'] !== '1') throw no('invalid_argument');
    const type = String(req.headers['content-type'] || ''),
      size = Number(req.headers['content-length'] || 0);
    if (!KIND[type]) throw no('unsupported_type', 'Only photos and videos.');
    if (size > MAX_FILE) throw no('too_large', 'That file is too big.');
    if (used() + size > MAX_ALL) throw no('quota_or_state', 'Life is full. Delete old moments first.');
    const b = await body(req, MAX_FILE);
    if (b.length < 12 || !KIND[type](b)) throw no('unsupported_type', 'Only photos and videos.');
    const id = crypto.randomBytes(16).toString('hex');
    await fs.promises.writeFile(path.join(DATA, 'files', id), b);
    S.files[id] = { type, size: b.length, by: me, at: Date.now() };
    save();
    return json(res, { id, url: '/_blob/' + id, sizeBytes: b.length, contentType: type });
  }
  const id = url.pathname.slice(7),
    f = /^[0-9a-f]{32}$/.test(id) && S.files[id];
  if (!f) throw no('not_found');
  if (req.method === 'DELETE') {
    if (req.headers['x-life'] !== '1' || (f.by !== me && me !== S.owner)) throw no('invalid_argument');
    unfile(id);
    save();
    return json(res, { deleted: true });
  }
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  sendFile(req, res, path.join(DATA, 'files', id), f.type, 'private, max-age=31536000, immutable');
}

const STATUS = { not_granted: 401, not_found: 404, rate_limited: 429, too_large: 413, unavailable: 503 };
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin'); // the map wants to know which site asks, never which page
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (url.pathname === '/_blob' || url.pathname.startsWith('/_blob/')) return await files(req, res, url);
    const f = decodeURIComponent(url.pathname).slice(1) || 'index.html';
    if (!OPEN.test(f) || f.includes('..') || !fs.existsSync(path.join(HERE, f))) throw no('not_found');
    sendApp(req, res, f);
  } catch (e) {
    if (e instanceof SyntaxError || e instanceof URIError) e = no('invalid_argument');
    if (!e.mine) console.error(e);
    if (res.headersSent) return res.destroy();
    json(
      res,
      e.mine ? { code: e.code, message: e.message } : { code: 'unavailable', message: 'Something broke on the server.' },
      e.mine ? STATUS[e.code] || 400 : 500,
    );
  }
});

// a mistake somewhere must not throw everybody out
process.on('uncaughtException', (e) => console.error(e));

// ---------- start
function addresses() {
  // the real network first, the ones of virtual machines and the like last
  const odd = /virtual|vmware|vbox|vethernet|docker|wsl|hyper|tailscale|^(br-|veth|tun|utun|zt)/i,
    ip = Object.entries(os.networkInterfaces())
      .flatMap(([name, l]) => (l || []).map((x) => ({ ...x, late: odd.test(name) * 2 + !x.address.startsWith('192.168.') })))
      .filter((x) => x.family === 'IPv4' && !x.internal)
      .sort((x, y) => x.late - y.late)
      .map((x) => x.address);
  return [...new Set(ip.length ? ip : ['localhost'])].map((a) => `http://${a}:${server.address().port}`);
}
server.on('error', (e) => {
  console.error(
    e.code === 'EADDRINUSE'
      ? `\n  Another program uses port ${PORT}. Start Life on a different one:\n    Windows:  set PORT=${PORT + 1} && node server.mjs\n    Mac:      PORT=${PORT + 1} node server.mjs\n`
      : e,
  );
  process.exit(1);
});
// scan it instead of typing the address
function picture(text) {
  const m = qr(text),
    n = m.length,
    on = (x, y) => !!m[y]?.[x];
  let out = '';
  for (let y = -2; y < n + 2; y += 2) {
    let row = '';
    for (let x = -2; x < n + 2; x++) row += on(x, y) ? (on(x, y + 1) ? '█' : '▀') : on(x, y + 1) ? '▄' : ' ';
    out += `    \x1b[30;107m${row}\x1b[0m\n`;
  }
  return out;
}
server.listen(PORT, () => {
  save(true);
  console.log(`
  Life is running.

  Open this on your phone, on the same Wi-Fi:
${addresses()
  .map((a) => `    ${a}/#join-${S.code}`)
  .join('\n')}

${process.stdout.isTTY ? picture(`${addresses()[0]}/#join-${S.code}`) + '\n' : ''}  ${S.owner ? `${Object.keys(S.users).length} so far. Is it asking you, the owner, for a code? For the next ten minutes, ${pairFor(S.owner).replace(/(....)$/, ' $1')} lets you back in.` : 'The first person to open it is the owner, so make that you.'}
  Everything is kept in ${DATA}
  Stop with Ctrl+C.
`);
});
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP'])
  // the last one: somebody closed the window
  process.on(s, () => {
    save(true);
    process.exit(0);
  });
