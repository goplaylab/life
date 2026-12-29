// Who we are to each other, ranks and badges. Everything here grows from time together in real life. Chatting counts for nothing.
import {
  html,
  useState,
  dkey,
  addDays,
  dow,
  dayName,
  nowMin,
  plural,
  list,
  rid,
  openSheet,
  closeSheet,
  Sheet,
  Seg,
  toast,
  blip,
  confetti,
  cx,
  ui,
  atTime,
} from './lib.js';
import { Icon, Avatar } from './art.js';
import { D, patch, put, samplesOn } from './store.js';
import {
  me,
  my,
  P,
  V,
  nameOf,
  friendsOf,
  isFriend,
  isDemo,
  linkOf,
  plansMine,
  members,
  rsvp,
  over,
  answer,
  memories,
  blocked,
  wishes,
} from './model.js';

// ---------- family and the rest: what the other person is to me
const KIN = {
  brother: ['Brother', 'sib'],
  sister: ['Sister', 'sib'],
  father: ['Father', 'par'],
  mother: ['Mother', 'par'],
  son: ['Son', 'kid'],
  daughter: ['Daughter', 'kid'],
  grandpa: ['Grandpa', 'gpar'],
  grandma: ['Grandma', 'gpar'],
  grandson: ['Grandson', 'gkid'],
  granddaughter: ['Granddaughter', 'gkid'],
  uncle: ['Uncle', 'unc'],
  aunt: ['Aunt', 'unc'],
  nephew: ['Nephew', 'nep'],
  niece: ['Niece', 'nep'],
  cousin: ['Cousin', 'cou'],
  best: ['Best friend', 'best'],
  class: ['Classmate', 'class'],
  team: ['Teammate', 'team'],
  next: ['Neighbour', 'next'],
};
export const KINS = Object.keys(KIN);
const BACK = {
    sib: 'sib',
    par: 'kid',
    kid: 'par',
    gpar: 'gkid',
    gkid: 'gpar',
    unc: 'nep',
    nep: 'unc',
    cou: 'cou',
    best: 'best',
    class: 'class',
    team: 'team',
    next: 'next',
  },
  FAMILY = ['sib', 'par', 'kid', 'gpar', 'gkid', 'unc', 'nep', 'cou'];
const fit = (a, b) => !!KIN[a] && !!KIN[b] && BACK[KIN[a][1]] === KIN[b][1],
  answers = (k) => KINS.filter((x) => fit(k, x));
// both have to say it. Until then it's only a question
export const kinOf = (id) => {
  const r = linkOf(id)?.r || {};
  return fit(r[me()], r[id]) ? KIN[r[me()]][0] : '';
};
const isFamily = (id) => !!kinOf(id) && FAMILY.includes(KIN[linkOf(id).r[me()]][1]);
const setKin = (id, k) => {
  patch('links', linkOf(id).id, { r: { [me()]: k } });
  if (isDemo(id) && k) setTimeout(() => patch('links', linkOf(id).id, { r: { [id]: answers(k)[0] } }), 1200);
};
// somebody says who I am to them, and I haven't answered
const kinAsks = () =>
  friendsOf()
    .map((id) => ({ id, k: linkOf(id).r?.[id], mine: linkOf(id).r?.[me()] }))
    .filter((x) => KIN[x.k] && !fit(x.k, x.mine) && x.mine !== 'no~' + x.k);

// ---------- time together: evenings we were both at, and time one of us wrote down and the other agreed to
const THERE = ['in', 'short', 'home'];
export const logs = () =>
  [...D.plans].map(([id, p]) => ({ ...p, id })).filter((p) => p.log && members(p).includes(me()) && (p.by === me() || isFriend(p.by)));
const past = () => [...plansMine().filter((p) => !p.rep), ...logs()].filter((p) => over(p) && THERE.includes(rsvp(p.id, me())));
const span = (p, ...who) => {
  const a = atTime(p.d, p.a),
    b = atTime(p.d, p.b);
  return [a, who.some((u) => rsvp(p.id, u) === 'short') ? Math.min(b, a + 12e5) : b]; // "20 minutes" is 20 minutes
};
// the same evening twice counts once
const hours = (l) => {
  let sum = 0,
    end = 0;
  for (const [a, b] of l.sort((x, y) => x[0] - y[0])) {
    sum += Math.max(0, b - Math.max(a, end));
    end = Math.max(end, b);
  }
  return sum / 36e5;
};
const SAMPLE = { 'demo.maja': 68, 'demo.luka': 31, 'demo.nik': 14, 'demo.zala': 6, 'demo.tilen': 1.5 };
const metWith = (id) => past().filter((p) => members(p).includes(id) && THERE.includes(rsvp(p.id, id)));
export const hoursWith = (id) => hours(metWith(id).map((p) => span(p, me(), id))) + (SAMPLE[id] || 0);
const metAnyone = () => past().filter((p) => members(p).some((u) => u !== me() && THERE.includes(rsvp(p.id, u))));
const hoursAll = (month) =>
  hours(
    metAnyone()
      .filter((p) => !month || p.d.startsWith(month))
      .map((p) => span(p, me())),
  );

export const hoursTogether = (m = dkey().slice(0, 7)) => Math.round(hoursAll(m)) + (samplesOn() && m === dkey().slice(0, 7) ? 31 : 0);

// ---------- ranks
const WITH = [
  [0, 'New friends', 'smile', '#9ad5ff'],
  [3, 'Buddies', 'hand', '#a4e6ba'],
  [10, 'Good friends', 'talk', '#ffd23f'],
  [25, 'Partners in crime', 'compass', '#ff9838'],
  [60, 'Best friends', 'heart', '#ff7fa8'],
  [120, 'Blood brothers', 'shield', '#ff5a3c'],
  [300, 'Legends', 'crown', '#a97bea'],
];
const SELF = [
  [0, 'Couch potato', 'sofa', '#ffe0a3'],
  [3, 'Fresh air', 'sun', '#9ad5ff'],
  [15, 'Regular', 'walk', '#a4e6ba'],
  [40, 'Adventurer', 'compass', '#ff9838'],
  [100, 'Never home', 'pin', '#ff7fa8'],
  [250, 'Really living', 'spark', '#ff5a3c'],
  [500, 'Legend of life', 'crown', '#a97bea'],
];
const rank = (l, h) => {
  const i = l.findLastIndex ? l.findLastIndex((r) => h >= r[0]) : l.filter((r) => h >= r[0]).length - 1,
    [from, name, icon, c] = l[i],
    next = l[i + 1];
  return { i, h, name, icon, c, next: next?.[1], left: next ? next[0] - h : 0, part: next ? (h - from) / (next[0] - from) : 1 };
};
export const rankWith = (id) => rank(WITH, hoursWith(id));
const myRank = () => rank(SELF, hoursAll());
const H = (h) => (h && h < 1 ? plural(Math.max(1, Math.round(h * 60)), 'minute') : plural(h < 10 ? Math.floor(h * 2) / 2 : Math.floor(h), 'hour'));
const Hup = (h) => (h < 1 ? plural(Math.max(1, Math.ceil(h * 60)), 'minute') : plural(Math.ceil(h), 'hour'));

// ---------- badges
const weeks = (l) => {
  // the longest row of weeks with a meeting in each
  const w = [...new Set(l.map((p) => Math.round(new Date(addDays(p.d, -dow(p.d)) + 'T12:00:00Z') / 6048e5)))].sort((a, b) => a - b);
  let best = 0,
    row = 0;
  w.forEach((x, i) => {
    row = i && x === w[i - 1] + 1 ? row + 1 : 1;
    best = Math.max(best, row);
  });
  return best;
};
const got = (n, of) => [Math.min(n, of), of];
const late = (l) => l.filter((p) => p.b >= 1380).length;
const early = (l) => l.filter((p) => p.a < 540).length;
// [key, name, how to get it, icon, colour, how far]
const badgesWith = (id) => {
  const l = metWith(id),
    pics = memories().filter((m) => (m.by === id && m.who?.includes(me())) || (m.by === me() && m.who?.includes(id))).length,
    days = (Date.now() - (linkOf(id)?.okAt || Date.now())) / 864e5,
    ints = my()?.a?.ints?.filter((i) => P(id).a?.ints?.includes(i)).length || 0,
    hs = D.me.get('bonds')?.hs?.[id] || 0;
  return [
    ['first', 'It begins', 'Meet for the first time', 'flag', '#9ad5ff', got(l.length, 1)],
    ['five', 'High five', 'Meet 5 times', 'hand', '#a4e6ba', got(l.length, 5)],
    ['twenty', 'Inseparable', 'Meet 20 times', 'link', '#ff7fa8', got(l.length, 20)],
    ['row', 'On a roll', 'Meet 3 weeks in a row', 'repeat', '#ff9838', got(weeks(l), 3)],
    ['pic', 'Say cheese', 'Be in a photo together', 'camera', '#ffd23f', got(pics, 1)],
    ['album', 'Full album', '10 photos together', 'image', '#a97bea', got(pics, 10)],
    ['night', 'Night owls', 'Still out at 23:00', 'moon', '#8f9bff', got(late(l), 1)],
    ['dawn', 'Early birds', 'Meet before 9 in the morning', 'sun', '#ffd23f', got(early(l), 1)],
    ['seek', 'Ready or not', 'Finish a game of hide and seek', 'eye', '#38b59b', got(hs, 1)],
    ['same', 'Two of a kind', '3 interests in common', 'spark', '#ff7fa8', got(ints, 3)],
    ['kin', 'Family', 'Be family, and both say so', 'home', '#ff5a3c', got(isFamily(id) ? 1 : 0, 1)],
    ['days', '100 days', 'Friends on Life for 100 days', 'clock', '#6fc3f2', got(Math.floor(days), 100)],
  ];
};
const badgesMine = () => {
  const real = friendsOf().filter((u) => !isDemo(u)),
    l = metAnyone(),
    pics = memories().filter((m) => m.by === me()).length,
    plans = l.filter((p) => p.by === me() && !p.log).length,
    met = new Set(l.flatMap((p) => members(p).filter((u) => u !== me() && THERE.includes(rsvp(p.id, u))))).size,
    crew = Math.max(0, ...l.map((p) => members(p).filter((u) => THERE.includes(rsvp(p.id, u))).length)),
    hs = D.me.get('bonds')?.games || 0;
  return [
    ['one', 'Not alone', 'Make your first friend', 'friends', '#9ad5ff', got(real.length, 1)],
    ['ten', 'Popular', 'Have 10 friends', 'web', '#a97bea', got(real.length, 10)],
    ['out', 'Out the door', 'Your first time out', 'walk', '#a4e6ba', got(l.length, 1)],
    ['out25', 'Always out', 'Go out 25 times', 'compass', '#ff9838', got(l.length, 25)],
    ['row', 'Habit', 'Meet somebody 4 weeks in a row', 'repeat', '#ffd23f', got(weeks(l), 4)],
    ['lead', 'The planner', 'Make 5 plans that really happen', 'plan', '#ff7fa8', got(plans, 5)],
    ['crew', 'Full table', 'Get 5 people together', 'crown', '#ff5a3c', got(crew, 5)],
    ['mix', 'Many circles', 'Meet 10 different friends', 'add', '#38b59b', got(met, 10)],
    ['pic', 'Proof', 'Share your first moment', 'camera', '#ffd23f', got(pics, 1)],
    ['pic25', 'Photographer', 'Share 25 moments', 'image', '#8f9bff', got(pics, 25)],
    ['seek', 'Hide and seeker', 'Play 5 games of hide and seek', 'eye', '#38b59b', got(hs, 5)],
    [
      'wish',
      'Dream it, do it',
      'Tick off a wish for the year',
      'spark',
      '#ff7fa8',
      got(wishes().filter((x) => x.done && x.all.includes(me())).length, 1),
    ],
    ['kin', 'Family matters', 'Have family on Life', 'home', '#ff5a3c', got(real.filter(isFamily).length, 1)],
    ['top', 'Blood brothers', 'Reach that rank with somebody', 'shield', '#ff5a3c', got(Math.max(0, ...real.map((u) => rankWith(u).i)), 5)],
  ];
};
const has = (b) => b[5][0] >= b[5][1];
// hide and seek games are deleted after a day, so each phone counts its own
export const countGame = (g, id) => {
  const b = D.me.get('bonds') || {};
  if (g.why === 'stop' || !g.go || b.last === id) return;
  const hs = {};
  for (const u in g.in) if (g.in[u] && u !== me()) hs[u] = (b.hs?.[u] || 0) + 1;
  patch('me', 'bonds', { hs, games: (b.games || 0) + 1, last: id });
};

// ---------- something new? Say it once, and only for real friends
export function celebrate() {
  if (!my()?.u || document.hidden || ui.booting) return;
  const s = D.me.get('bonds') || {},
    now = {},
    news = [];
  for (const b of badgesMine()) if (has(b)) now['b~' + b[0]] = 1;
  const r = myRank();
  if (r.i) now['r~me'] = r.i;
  for (const u of friendsOf().filter((x) => !isDemo(x))) {
    const w = rankWith(u);
    if (w.i) now['r~' + u] = w.i;
  }
  for (const k in now) if ((s.seen?.[k] || 0) < now[k]) news.push(k);
  if (!news.length) return;
  patch('me', 'bonds', { seen: now });
  const up = news.find((k) => k.startsWith('r~') && k !== 'r~me'),
    bs = news.filter((k) => k.startsWith('b~'));
  if (up) toast(`You and ${P(up.slice(2)).n} are now: ${WITH[now[up]][1]}!`);
  else if (news.includes('r~me')) toast(`New rank: ${r.name}!`);
  else toast(bs.length > 1 ? `${bs.length} new badges on your profile` : `New badge: ${badgesMine().find((b) => 'b~' + b[0] === bs[0])[1]}`);
  blip('win');
  confetti();
}

// ---------- screens
const Medal = ({ b, onClick }) =>
  html`<button class=${cx('medal', !has(b) && 'off')} onClick=${onClick} aria-label=${`${b[1]}, ${has(b) ? 'earned' : b[2]}`}><span style=${has(b) ? `background:${b[4]}` : ''}><${Icon} n=${has(b) ? b[3] : 'lock'} size=${28} /></span><small>${b[1]}</small></button>`;
function Badges({ title, get }) {
  const l = get(),
    [x, set] = useState(null),
    b = l.find((y) => y[0] === x);
  return html`<${Sheet} title=${title} tall><p>${l.filter(has).length} of ${l.length} so far. You only get them by doing things together.</p>
    <div class="medals">${[...l]
      .sort((p, q) => has(q) - has(p))
      .map(
        (y) =>
          html`<${Medal} key=${y[0]} b=${y} onClick=${() => {
            blip();
            set(y[0]);
          }} />`,
      )}</div>
    ${b && html`<div class="card soft" role="status"><h3>${b[1]}</h3><p>${b[2]}${has(b) ? '. Done!' : b[5][1] > 1 ? `. ${b[5][0]} of ${b[5][1]}` : ''}</p></div>`}<//>`;
}
const Bar = ({ r }) =>
  html`<div class="meter" role="img" aria-label=${`${Math.round(r.part * 100)} percent to the next rank`}><i style=${`width:${Math.max(3, r.part * 100)}%;background:${r.c}`}></i></div>`;
const RankHead = ({ r, sub }) =>
  html`<div class="person full"><span class="rank" style=${`background:${r.c}`}><${Icon} n=${r.icon} size=${32} /></span><span><b style="font-size:1.250rem">${r.name}</b><small>${sub}</small></span></div>`;
function Ranks({ l, r, title }) {
  return html`<${Sheet} title=${title}><p>Only time in real life counts: evenings you both went to, and time you both agreed on. Chatting doesn't.</p>${l.map(([h, n, icon, c], i) => html`<div key=${n} class="person full" style=${i > r.i ? 'opacity:.55' : ''}><span class="rank" style=${`background:${c}`}><${Icon} n=${icon} size=${28} /></span><span><b>${n}</b><small>${h ? `from ${plural(h, 'hour')}` : 'where everybody starts'}</small></span>${i === r.i && html`<span class="tag">you are here</span>`}</div>`)}<//>`;
}
// on a friend's profile
export function Bond({ id }) {
  const r = rankWith(id),
    kin = kinOf(id),
    k0 = linkOf(id)?.r?.[me()],
    wait = KIN[k0] && !kin,
    l = badgesWith(id),
    n = l.filter(has).length;
  return html`<div class="card soft stack tight"><button class="plain" aria-label="All ranks" onClick=${() => openSheet(Ranks, { l: WITH, r, title: 'Ranks for two' })}><${RankHead} r=${r} sub=${r.h ? `${H(r.h)} together${isDemo(id) ? ', made up' : ''}` : 'No time together yet'} /></button><${Bar} r=${r} />${r.next && html`<small>${Hup(r.left)} more and you're ${r.next}</small>`}
    <div class="row"><button class="go" onClick=${() => openSheet(Together, { ids: [id] })}>We were together</button><button style="background:var(--card)" onClick=${() => openSheet(Kin, { id })}>${kin || (wait ? `${KIN[k0][0]}?` : 'Who are they to you?')}</button></div>${wait && html`<small>${P(id).n} has to say yes to that.</small>`}
    <button class="setrow" onClick=${() => openSheet(Badges, { title: `You and ${P(id).n}`, get: () => badgesWith(id) })}><span><b>${plural(n, 'badge')} together</b><small>${
      n
        ? list(
            l
              .filter(has)
              .slice(0, 3)
              .map((b) => b[1]),
          )
        : 'See what you can get'
    }</small></span><${Icon} n="next" size=${20} /></button></div>`;
}
function Kin({ id }) {
  const mine = linkOf(id)?.r?.[me()],
    say = (k) => {
      setKin(id, k);
      blip('ok');
      closeSheet();
      if (k) toast(kinOf(id) ? `${P(id).n} is your ${KIN[k][0].toLowerCase()}` : `${P(id).n} gets asked if that's true`);
    },
    part = (t, ks) =>
      html`<b>${t}</b><div class="chips">${ks.map((k) => html`<button class="chip" key=${k} aria-pressed=${String(mine === k)} onClick=${() => say(k)}>${KIN[k][0]}</button>`)}</div>`;
  return html`<${Sheet} title=${`${P(id).n} is my…`}>${part(
    'Family',
    KINS.filter((k) => FAMILY.includes(KIN[k][1])),
  )}${part(
    'Not family, but still',
    KINS.filter((k) => !FAMILY.includes(KIN[k][1])),
  )}${KIN[mine] && html`<button class="soft" onClick=${() => say('')}>None of these</button>`}<p><small>Only the two of you see this, and it counts when you both say so.</small></p><//>`;
}
// "we were together": one writes it down, the others say if it's true
export function Together({ ids = [] }) {
  const fs = friendsOf().filter((u) => (ids[0] ? isDemo(u) === isDemo(ids[0]) : !isDemo(u))),
    [m, setM] = useState(ids),
    [h, setH] = useState(2),
    [d, setD] = useState(0);
  const save = () => {
    const day = addDays(dkey(), d),
      end = d ? 1200 : Math.max(5, nowMin() - 1),
      a = Math.max(0, end - h * 60),
      demo = m.some(isDemo),
      id = (demo ? 'demo.' : '') + rid(12);
    put('plans', id, {
      t: 'Together',
      log: true,
      g: null,
      m: [me(), ...m],
      d: day,
      a,
      b: end,
      by: me(),
      alt: [],
      at: Date.now(),
      ...(demo && { demo: true }),
    });
    answer(id, 'in');
    if (demo) m.forEach((u) => patch('rsvps', u, { demo: true, r: { [id]: { s: 'in', at: Date.now() } } }));
    blip('win');
    closeSheet();
    toast(demo ? 'Written down' : `It counts as soon as ${m.length > 1 ? 'they say' : P(m[0]).n + ' says'} yes`);
  };
  return html`<${Sheet} title="We were together"><b>With who?</b><div class="chips">${fs.map(
    (u) =>
      html`<button class="chip" key=${u} aria-pressed=${String(m.includes(u))} onClick=${() => {
        blip();
        setM(m.includes(u) ? m.filter((x) => x !== u) : [...m, u]);
      }}><${Avatar} p=${V(u)} size=${28} />${P(u).n}</button>`,
  )}</div>
    <b>When?</b><${Seg} label="When" value=${d} onChange=${setD} options=${[
      [0, 'Today'],
      [-1, 'Yesterday'],
    ]} /><b>For how long?</b><${Seg} label="For how long" value=${h} onChange=${setH} options=${[1, 2, 4, 8].map((x) => [x, plural(x, 'hour')])} />
    <button class="go" disabled=${!m.length} onClick=${save}>Write it down</button><p><small>It counts for everybody who agrees.</small></p><//>`;
}
const pending = () => {
  const no = blocked();
  return logs().filter((p) => p.by !== me() && !rsvp(p.id, me()) && !no.includes(p.by) && Date.now() - p.at < 14 * 864e5);
};
export const bondNews = () => pending().length + kinAsks().length;
// questions from friends, on top of the Friends tab
export function BondAsks() {
  return html`${pending().map(
    (p) =>
      html`<div class="card soft stack tight" key=${p.id}><div class="person full"><${Avatar} p=${V(p.by)} size=${48} /><span><b>${P(p.by).n}: we were together</b><small>${dayName(p.d)}, ${plural(Math.max(1, Math.round((p.b - p.a) / 60)), 'hour')}${p.m.length > 2 ? `, with ${list(p.m.filter((u) => u !== me() && u !== p.by).map(nameOf))}` : ''}</small></span></div><div class="row"><button style="background:var(--card)" onClick=${() => answer(p.id, 'no')}>Not true</button><button class="go" onClick=${() => {
        answer(p.id, 'in');
        blip('win');
        toast('Counted!');
      }}>Yes, we were</button></div></div>`,
  )}${kinAsks().map(
    ({ id, k }) =>
      html`<div class="card soft stack tight" key=${'k' + id}><div class="person full"><${Avatar} p=${V(id)} size=${48} /><span><b>${P(id).n} says you're their ${KIN[k][0].toLowerCase()}</b><small>What are they to you?</small></span></div><div class="row">${answers(
        k,
      ).map(
        (x) =>
          html`<button class="go" key=${x} onClick=${() => {
            setKin(id, x);
            blip('win');
          }}>${KIN[x][0]}</button>`,
      )}<button style="background:var(--card)" onClick=${() => setKin(id, 'no~' + k)}>Not true</button></div></div>`,
  )}`;
}
// one line for lists: "Brother, Blood brothers"
export const bondLine = (id) => [kinOf(id), rankWith(id).i > 0 && rankWith(id).name].filter(Boolean).join(', ');
// on my own profile
export function MyRank() {
  const r = myRank(),
    l = badgesMine(),
    top = friendsOf()
      .map((u) => ({ u, r: rankWith(u) }))
      .filter((x) => x.r.h > 0)
      .sort((a, b) => b.r.h - a.r.h)
      .slice(0, 5);
  return html`<div class="card stack tight"><button class="plain" aria-label="All ranks" onClick=${() => openSheet(Ranks, { l: SELF, r, title: 'Your ranks' })}><${RankHead} r=${r} sub=${r.h ? `${H(r.h)} with friends in real life` : 'Meet somebody and this starts to grow'} /></button><${Bar} r=${r} />${r.next && html`<small>${Hup(r.left)} more and you're: ${r.next}</small>`}
      ${friendsOf().length > 0 && html`<button class="soft" onClick=${() => openSheet(Together)}>We were together</button>`}</div>
    <div class="card stack tight"><div class="between"><h2>Badges</h2><button class="soft mini" onClick=${() => openSheet(Badges, { title: 'Your badges', get: badgesMine })}>All ${l.length}</button></div><div class="medals four">${[
      ...l,
    ]
      .sort((a, b) => has(b) - has(a) || b[5][0] / b[5][1] - a[5][0] / a[5][1])
      .slice(0, 4)
      .map((b) => html`<${Medal} key=${b[0]} b=${b} onClick=${() => openSheet(Badges, { title: 'Your badges', get: badgesMine })} />`)}</div></div>
    ${top.length > 0 && html`<div class="card"><h2>Most time together</h2>${top.map(({ u, r: x }) => html`<button class="person" key=${u} onClick=${() => import('./friends.js').then((f) => f.openPerson(u))}><${Avatar} p=${V(u)} size=${44} /><span><b>${P(u).n}</b><small>${[kinOf(u), x.name].filter(Boolean).join(', ')}</small></span><b>${H(x.h)}</b></button>`)}</div>`}`;
}
