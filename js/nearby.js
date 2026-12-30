// What a group is about, and what that means around you: offers, real places, and a nudge when you haven't met for a while.
import {
  html,
  useState,
  useEffect,
  useRef,
  dkey,
  daysBetween,
  dow,
  addDays,
  plural,
  openSheet,
  closeSheet,
  closeAll,
  go,
  Sheet,
  toast,
  blip,
  cut,
  DAY,
  LONG,
} from './lib.js';
import { Icon } from './art.js';
import { D, info, patch } from './store.js';
import { pref, setPref, paidAt, acts, asActs, me, my, G, myGroups, isDemo, say, plansMine, over, rsvp, seen, markSeen, inviteLink } from './model.js';
import { TOPICS, KINDS, topic, search } from './topics.js';
import { DEALS, FRESH } from './deals.js';
import { pricesFor } from './prices.js';
import { same, paid, trust, trustOf, Paid, Price, AskAI, NewPlace } from './menu.js';
import { LiveMap, around } from './bigmap.js';
import { gps, here, rough, metres, flat, canMap } from './seek.js';

const dist = (a, b) => {
  const f = flat(a, b);
  return Math.hypot(f.x, f.y);
};
// ---------- offers
const good = (d) => {
  const t = dkey();
  return (
    daysBetween(d.seen, t) <= FRESH &&
    (!d.until || d.until >= t) &&
    (!d.months || d.months.includes(+t.slice(5, 7))) &&
    (!gps.p || dist(gps.p, d.at) < 7e4)
  );
};
export const dealsFor = (k) => DEALS.filter((d) => d.t.includes(k) && good(d));
const onDay = (d) =>
  d.days
    ? d.days.includes(dow(dkey()))
      ? 'today'
      : d.days.length === 1
        ? `every ${LONG[d.days[0]]}`
        : `${DAY[d.days[0]]} to ${DAY[d.days.at(-1)]}`
    : '';
const lastMet = (g) => {
  const l = plansMine()
    .filter((p) => p.g === g.id && !p.rep && over(p) && ['in', 'short', 'home'].includes(rsvp(p.id, me())))
    .map((p) => daysBetween(p.d, dkey()));
  return l.length ? Math.min(...l) : daysBetween(dkey(new Date(g.at)), dkey());
};
// one reminder per offer. One that only works on some days comes back the evening before, at most once a week
export const dealNews = () => {
  const was = seen().deal || {},
    out = [],
    tomorrow = addDays(dkey(), 1);
  for (const g of myGroups())
    if (!g.demo)
      for (const d of acts(g).flatMap((t) => dealsFor(t.k))) {
        const soon = d.days && (d.days.includes(dow(tomorrow)) || d.days.includes(dow(dkey()))),
          key = d.id;
        if (d.days && !soon) continue;
        if (was[key] && (!d.days || Date.now() - was[key] < 6 * 864e5)) continue;
        if (!out.some((x) => x.d === d)) out.push({ d, g });
      }
  return out.slice(0, 3);
};
export function DealNews() {
  const [l] = useState(dealNews);
  useEffect(() => {
    if (l.length) markSeen({ deal: Object.fromEntries(l.map((x) => [x.d.id, Date.now()])) });
  }, []);
  if (!l.length) return null;
  return html`<div class="stack tight">${l.map(({ d, g }) => html`<button class="card soft person full" key=${d.id} onClick=${() => openSheet(TopicSheet, { id: g.id })}><span class="deal">${d.tag}</span><span><b>For ${cut(g.t, 20)}: ${d.n}</b><small>${[d.who, d.city, onDay(d)].filter(Boolean).join(', ')}</small></span></button>`)}</div>`;
}

// ---------- real places from OpenStreetMap. It only gets my rough area
const cache = new Map();
const STEPS = [1, 3, 5, 10, 25, 50], // how far, in km
  MANY = 60;
// Goes out step by step, so in a big city the nearest ones come first and the map doesn't have to send thousands
async function places(t, p, far) {
  if (!t.o.length) return [];
  const c = rough(p),
    k = t.k + c,
    had = cache.get(k),
    near = (l) => l.map((x) => ({ ...x, d: dist(p, x.p) })).filter((x) => x.d <= far * 1000);
  if (had && (had.km >= far || had.l.length >= MANY)) return near(had.l);
  for (const km of STEPS.filter((x) => (x === far || [3, 10].includes(x)) && x <= far && x > (had?.km || 0))) {
    // the server only gets my rough area, so look a little further than asked
    const q = `[out:json][timeout:20];(${t.o
      .map((o) => {
        const [a, b] = [o.slice(0, o.lastIndexOf('=')), o.slice(o.lastIndexOf('=') + 1)];
        return `nwr["name"]["${a}"~"(^|;)${b}(;|$)"](around:${km * 1000 + 400},${c});`;
      })
      .join('')});out center 400;`;
    const r = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: new URLSearchParams({ data: q }),
      signal: AbortSignal.timeout?.(25000),
    });
    if (!r.ok) throw 0;
    const l = [];
    for (const x of (await r.json()).elements
      .map((e) => ({
        n: e.tags.name,
        p: [e.lat ?? e.center?.lat, e.lon ?? e.center?.lon],
        web: e.tags.website || e.tags['contact:website'],
        city: e.tags['addr:city'] || '',
        fee: e.tags.fee === 'no' ? 'Free' : /\d/.test(e.tags.charge || '') ? cut(e.tags.charge, 24) : '',
        st: e.tags['addr:street'] ? `${e.tags['addr:street']} ${e.tags['addr:housenumber'] || ''}`.trim() : e.tags['addr:city'],
      }))
      .filter((x) => x.p[0])
      .map((x) => ({ ...x, d: dist(p, x.p) }))
      .sort((a, b) => a.d - b.d))
      if (!l.some((y) => y.n === x.n && dist(x.p, y.p) < 500)) l.push(x); // the building and its door are one place
    cache.set(k, { km, l });
    if (l.length >= MANY) break;
  }
  return near(cache.get(k).l);
}
// the map's places with the prices we know, and places we know that the map forgot
const withPrices = (l, t, p, far) => {
  const known = pricesFor(t.k).map((x) => ({ x, d: dist(p, x.at) })),
    out = l.map((o) => ({ ...o, pr: known.find(({ x }) => x.m.test(o.n) && dist(o.p, x.at) < 3000)?.x })),
    rest = known
      .filter(({ x, d }) => d <= far * 1000 && !out.some((o) => o.pr === x))
      .map(({ x, d }) => ({ n: x.n, d, mine: true, p: x.pin && x.at, pr: x, q: x.n + (x.n.includes('WOOP') ? ' Ljubljana' : '') }));
  // and the ones we added ourselves
  for (const x of paidAt())
    if (x.k === t.k && dist(p, x.p) <= far * 1000 && ![...out, ...rest].some((o) => same(o, x)))
      rest.push({ n: x.t, p: x.p, vague: true, d: dist(p, x.p), mine: true, q: x.t }); // only roughly there, so no pin
  return [...out, ...rest].sort((a, b) => a.d - b.d);
};
// the tag: the newest thing that is known, and a dot for how far you can trust it
const Tag = ({ x, ...more }) => {
  const f = paid(x)[0],
    pr = x.pr && !(f && f.at > Date.parse(x.pr.seen)) ? x.pr : null,
    s = pr ? trust({ at: Date.parse(pr.seen + 'T12:00') }) : f ? trustOf(f) : null;
  if (!pr && !f && !x.fee) return html`<button class="soft mini" onClick=${() => openSheet(Paid, { o: x, ...more })}>Price?</button>`;
  return html`<button class="deal" aria-label=${`Prices for ${x.n}${s ? '. ' + s.t : ''}`} onClick=${() => (pr ? openSheet(Price, { x: pr, o: x, ...more }) : openSheet(Paid, { o: x, ...more }))}>${s && html`<i class=${'dot3 ' + s.k}></i>`}${pr ? pr.from : f ? f.cost : x.fee}</button>`;
};
const nice = (t) => (t.own ? t.k.slice(1) : t.n);
function Places({ t, plan, id }) {
  const [l0, set] = useState(null),
    [st, setSt] = useState(''),
    [max, setMax] = useState(12),
    [v, setV] = useState(null), // where the map looks
    [sel, setSel] = useState(''), // the pin I tapped
    run = useRef(0),
    far = STEPS.includes(pref('km')) ? pref('km') : 10,
    // a place I added myself shows up without looking again
    l =
      l0 &&
      [...l0, ...withPrices([], t, gps.p || [0, 0], far).filter((x) => x.mine && !l0.some((y) => y.n === x.n || (x.pr && y.pr === x.pr)))]
        .filter((x) => x.d <= far * 1000)
        .sort((a, b) => a.d - b.d);
  const look = async (p, km) => {
    const no = ++run.current; // tapped another distance meanwhile? Then only the last one counts
    setSt('Looking around…');
    let own;
    try {
      own = withPrices(await places(t, p, km), t, p, km);
    } catch {
      if (no === run.current) toast('The map is busy right now. Try again in a minute');
      own = [...(l0 || []), ...withPrices([], t, p, km).filter((x) => !l0?.some((y) => y.n === x.n))];
      if (!l0 && !own.length) own = null;
    }
    if (no !== run.current) return;
    set(own);
    setV(null);
    setSel('');
    setMax(12);
    setSt('');
  };
  const find = async () => {
    setSt('Looking for you…');
    const p = await here();
    if (p) return look(p.p, far);
    setSt('');
    toast(gps.err === 'no' ? 'Your phone said no. Allow location for this page in its settings' : 'No GPS here. Try it near a window or outside');
  };
  const wider = STEPS.find((x) => x > far),
    go2 = (km) => {
      blip();
      setPref('km', km);
      if (l0) look(gps.p, km);
    },
    pick = html`<div class="stack tight"><b>How far?</b><div class="seg km" role="group" aria-label="How far?">${STEPS.map((x) => html`<button key=${x} aria-pressed=${String(x === far)} onClick=${() => go2(x)}>${x}<small> km</small></button>`)}</div></div>`;
  const more = { id, plan, k: t.k, topic: nice(t) };
  if (!canMap()) return null;
  if (!l)
    return html`${pick}<button class="go withicon" disabled=${!!st} onClick=${find}><${Icon} n="pin" size=${22} /> ${st || 'Find places near me'}</button>`;
  const key = (x) => x.n + Math.round(x.d),
    card = (x) =>
      html`<div class="placecard" key=${key(x)}><div class="between"><span><b>${x.n}</b><small>${[x.vague || !x.p ? `about ${Math.max(1, Math.round(x.d / 1000))} km` : metres(x.d), x.st].filter(Boolean).join(', ')}</small></span><${Tag} x=${x} ...${more} /></div><div class="row"><button class="soft mini" onClick=${() => plan(x.n)}>Plan it</button>${x.pr && html`<button class="soft mini" onClick=${() => openSheet(Price, { x: x.pr, o: x, ...more })}>Prices</button>`}<a class="soft mini btn" target="_blank" rel="noopener noreferrer" href=${/^https?:\/\//.test(x.web || '') ? x.web : `https://www.google.com/maps/search/?api=1&query=${x.q ? encodeURIComponent(x.q) : `${x.p[0]},${x.p[1]}`}`}>${/^https?:\/\//.test(x.web || '') ? 'Site' : 'Map'}</a></div></div>`,
    pins = l.filter((x) => x.p && !x.vague),
    one = pins.find((x) => key(x) === sel),
    map = html`<${LiveMap} home=${around([gps.p, ...pins.slice(0, 15).map((x) => x.p)])} view=${v} set=${setV} label=${`Map with ${plural(pins.length, 'place')} around you`} pins=${[...pins.map((x) => ({ id: key(x), p: x.p, name: cut(x.n, 24), on: x === one, money: !!(x.pr || x.fee || paid(x).length) })), { id: 'me', p: gps.p, face: my(), name: 'You', r: 4.4, me: true }]} onPick=${(
      k,
    ) => {
      blip();
      setSel(k === sel ? '' : k);
    }} />${one ? card(one) : pins.length > 0 && html`<small>Tap a pin. Green ones have a price.</small>`}`;
  const todo = l.filter((x) => !paid(x).length && !x.pr).slice(0, 8);
  return html`${pick}<div class="between"><h3>Near you</h3><small role="status">${st || (l.length ? (l.length >= MANY && l.at(-1).d < far * 800 ? `The ${l.length} nearest` : `${plural(l.length, 'place')} within ${far} km`) : '')}</small></div>${map}${todo.length > 1 && html`<button class="go withicon" onClick=${() => openSheet(AskAI, { places: todo, ...more })}><${Icon} n="spark" size=${22} /> Get prices for ${todo.length} places</button>`}${!l.length && !st && html`<p>Nothing on the map within ${far} km.</p>${wider && html`<button class="go" onClick=${() => go2(wider)}>Look within ${wider} km</button>`}`}${l.slice(0, max).map(card)}${l.length > max && html`<button class="soft" onClick=${() => setMax(max + 20)}>Show more, ${l.length - max} left</button>`}<button class="soft" onClick=${() => openSheet(NewPlace, { at: rough(gps.p), ...more })}>Another place, or a menu</button><small>Places from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>. Tap a price to see all of them and how old they are. Check if they're open before you go.</small>`;
}
export function TopicSheet({ id, k: k0 }) {
  const g = G(id),
    all = acts(g),
    [k, set] = useState(k0 || ''),
    t = all.find((x) => x.k === k) || all[0];
  if (!t) return html`<${PickActs} id=${id} />`;
  const l = dealsFor(t.k),
    plan = (place) => {
      closeAll();
      go('plan');
      import('./plan.js').then((m) => openSheet(m.NewPlan, { title: t.n, group: id, where: place }));
    };
  return html`<${Sheet} title=${`${t.e} ${t.n}`} tall><div class="chips" role="group" aria-label="Activities">${all.length > 1 && all.map((x) => html`<button class="chip" key=${x.k} aria-pressed=${String(x === t)} onClick=${() => set(x.k)}>${x.e} ${x.n}</button>`)}<button class="chip" onClick=${() => openSheet(PickActs, { id })}><${Icon} n="plus" size=${16} /> Activity</button></div>${l.map(
    (d) =>
      html`<div class="card soft stack tight" key=${d.id}><div class="between"><span class="deal">${d.tag}</span><small>${[d.city, onDay(d)].filter(Boolean).join(', ')}</small></div><h3>${d.n}</h3><p><b>${d.who}.</b> ${d.more}</p><div class="row"><button class="go" onClick=${() => plan(d.who)}>Plan it</button><button style="background:var(--card)" onClick=${() => {
        say(id, `${t.e} ${d.tag} at ${d.who}: ${d.n}. ${d.url}`);
        blip('ok');
        closeAll();
        toast('The group knows');
      }}>Tell the group</button></div><small><a href=${d.url} target="_blank" rel="noopener noreferrer">Their page</a>, last checked ${+d.seen.slice(8)}. ${+d.seen.slice(5, 7)}. Prices can change, so look before you go.</small></div>`,
  )}
    ${!l.length && t.o.length > 0 && html`<p>No offers for this right now.</p>`}<button class="go withicon" onClick=${() => plan('')}><${Icon} n="plan" size=${22} /> Plan ${t.n}</button>
    <${Places} key=${t.k} t=${t} plan=${plan} id=${id} />
    <button class="soft" onClick=${() => import('./new.js').then((m) => openSheet(m.SomethingNew, { id }))}>🎲 Something new, never done before</button><button class="soft" onClick=${() => openSheet(PickActs, { id })}>Add or change activities</button><//>`;
}
// the line on top of a group's chat
export function TopicBar({ g }) {
  const all = acts(g),
    t = all[0];
  if (g.demo) return null;
  if (!t)
    return html`<button class="topicbar" onClick=${() => openSheet(PickActs, { id: g.id })}><span>✨</span><b>What do you do together?</b><${Icon} n="next" size=${18} /></button>`;
  const d = all.flatMap((x) => dealsFor(x.k))[0],
    n = lastMet(g),
    open = () => openSheet(TopicSheet, { id: g.id });
  if (all.length > 1)
    return html`<button class="topicbar" onClick=${open}><span>${all
      .slice(0, 3)
      .map((x) => x.e)
      .join('')}</span><b>${all.map((x) => x.n).join(', ')}</b><${Icon} n="next" size=${18} /></button>`;
  return html`<button class="topicbar" onClick=${open}><span>${t.e}</span><b>${t.n}</b><small>${n > 13 ? `${plural(n, 'day')} since you met` : d ? `${d.tag} at ${d.who}` : t.o.length ? 'Places near you' : ''}</small><${Icon} n="next" size=${18} /></button>`;
}

// ---------- choosing what a group does together: one thing, like karting, or everything friends do
const EASY = ['drinks', 'eating-out', 'coffee', 'cinema', 'football', 'karting', 'bowling', 'video-games', 'hiking', 'swimming'].filter((k) =>
    topic(k),
  ),
  MOST = 12;
export function ActsField({ value, onChange }) {
  const [q, setQ] = useState(''),
    [kind, setKind] = useState(''),
    has = value.map(topic).filter(Boolean),
    w = q.trim(),
    l = (w ? search(w) : kind ? TOPICS.filter((x) => x.kind === kind) : EASY.map(topic)).filter((x) => !value.includes(x.k)),
    own = w.length > 2 && ![...l, ...has].some((x) => x.n.toLowerCase().startsWith(w.toLowerCase())),
    add = (k) => {
      if (value.length >= MOST) return toast(`${MOST} is enough. Take one away first`);
      blip();
      onChange([...value, k]);
      setQ('');
    };
  return html`<div class="stack tight"><label for="gtopic">What do you do together?</label>
    ${has.length > 0 && html`<div class="chips">${has.map((x) => html`<button class="chip" key=${x.k} aria-pressed="true" aria-label=${`Take ${x.n} away`} onClick=${() => onChange(value.filter((k) => k !== x.k))}>${x.e} ${x.n} <${Icon} n="close" size=${16} /></button>`)}</div>`}
    <input id="gtopic" class="fld" type="search" autocomplete="off" maxlength="30" placeholder=${has.length ? 'Add another one' : 'karting, drinks, eating…'} value=${q} onInput=${(e) => setQ(e.target.value)} onKeyDown=${(
      e,
    ) => {
      if (e.key !== 'Enter' || !w) return;
      e.preventDefault();
      if (l[0]) add(l[0].k);
      else if (own) add('~' + w);
    }} />
    ${
      !has.length &&
      !w &&
      html`<button class="soft" onClick=${() => {
        blip();
        onChange(['eating-out', 'drinks', 'cinema', 'just-hanging-out']);
      }}>👥 Normal friends: food, drinks, cinema</button>`
    }
    ${(l.length > 0 || own) && html`<div class="chips topics">${l.map((x) => html`<button class="chip" key=${x.k} onClick=${() => add(x.k)}>${x.e} ${x.n}</button>`)}${own && html`<button class="chip" onClick=${() => add('~' + w)}>✨ Add "${w}"</button>`}</div>`}
    ${!w && html`<div class="chips scrollx" role="group" aria-label="All ${TOPICS.length} activities">${KINDS.map((k) => html`<button class="chip" key=${k} aria-pressed=${String(kind === k)} onClick=${() => setKind(kind === k ? '' : k)}>${k}</button>`)}</div>`}</div>`;
}
export function PickActs({ id }) {
  const [l, set] = useState(acts(G(id)).map((t) => t.k));
  return html`<${Sheet} title="Activities" tall><${ActsField} value=${l} onChange=${set} /><button class="go" disabled=${!l.length} onClick=${() => {
    patch('groups', id, asActs(l));
    closeSheet();
    blip('win');
  }}>${l.length ? 'Save' : 'Pick at least one'}</button><p><small>Everybody in the group can change these. Life shows you places and offers that fit.</small></p><//>`;
}
export { topic };

// ---------- bring people in: one link for the group chat
export function GroupInvite({ id, Qr, copy }) {
  const g = G(id),
    link = useRef(null);
  link.current ||= inviteLink(id);
  const text = `Join "${g.t}" on Life, the app that wants you to close it. I'm @${my().u}.`;
  return html`<${Sheet} title=${`Invite to ${g.t}`}><p>They scan this or open the link. You're friends right away, and they land in this group.</p><${Qr} text=${link.current} /><div class="card soft stack tight"><p style="overflow-wrap:anywhere">${text} ${link.current}</p><div class="row"><button class="go" onClick=${() => copy(`${text} ${link.current}`, 'Invite copied')}>Copy</button>${navigator.share && html`<button style="background:var(--card)" onClick=${() => navigator.share({ text, url: link.current }).catch(() => {})}>Send</button>`}</div><small>Only give it to people you know. It works for about a week, and somebody joins as soon as your Life is open.</small></div><button class="soft" onClick=${closeSheet}>Done</button><//>`;
}
export const canInvite = (g) => !!info.net && !isDemo(g) && D.groups.has(g);
