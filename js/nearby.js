// What a group is about, and what that means around you: offers, real places, and a nudge when you haven't met for a while.
import {
  html,
  useState,
  useEffect,
  useRef,
  dkey,
  daysBetween,
  dayName,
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
import { D, info, patch, put, del } from './store.js';
import { nameOf, newId, paidAt, me, my, G, myGroups, isDemo, say, plansMine, over, rsvp, seen, markSeen, inviteLink } from './model.js';
import { TOPICS, KINDS, topic, search } from './topics.js';
import { DEALS, FRESH } from './deals.js';
import { pricesFor } from './prices.js';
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
    if (g.n && !g.demo)
      for (const d of dealsFor(g.n)) {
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
async function places(t, p) {
  const c = rough(p),
    k = t.k + c;
  if (cache.has(k)) return cache.get(k);
  for (const km of [12, 40]) {
    const q = `[out:json][timeout:20];(${t.o
      .map((o) => {
        const [a, b] = [o.slice(0, o.lastIndexOf('=')), o.slice(o.lastIndexOf('=') + 1)];
        return `nwr["name"]["${a}"~"(^|;)${b}(;|$)"](around:${km * 1000},${c});`;
      })
      .join('')});out center 80;`;
    const r = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: new URLSearchParams({ data: q }),
      signal: AbortSignal.timeout?.(25000),
    });
    if (!r.ok) throw 0;
    const seenN = new Set(),
      l = (await r.json()).elements
        .map((e) => ({
          n: e.tags.name,
          p: [e.lat ?? e.center?.lat, e.lon ?? e.center?.lon],
          web: e.tags.website || e.tags['contact:website'],
          city: e.tags['addr:city'] || '',
          fee: e.tags.fee === 'no' ? 'Free' : /\d/.test(e.tags.charge || '') ? cut(e.tags.charge, 24) : '',
          st: e.tags['addr:street'] ? `${e.tags['addr:street']} ${e.tags['addr:housenumber'] || ''}`.trim() : e.tags['addr:city'],
        }))
        .filter((x) => x.p[0] && !seenN.has(x.n) && seenN.add(x.n))
        .map((x) => ({ ...x, d: dist(p, x.p) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 12);
    if (l.length > 2 || km === 40) {
      cache.set(k, l);
      return l;
    }
  }
}
// the map's places with the prices we know, and places we know that the map forgot
const withPrices = (l, t, p) => {
  const known = pricesFor(t.k).map((x) => ({ x, d: dist(p, x.at) })),
    out = l.map((o) => ({ ...o, pr: known.find(({ x }) => x.m.test(o.n) && dist(o.p, x.at) < 3000)?.x })),
    rest = known
      .filter(({ x, d }) => d < 45000 && !out.some((o) => o.pr === x))
      .map(({ x, d }) => ({ n: x.n, d, mine: true, pr: x, q: x.n + (x.n.includes('WOOP') ? ' Ljubljana' : '') }));
  return [...out, ...rest].sort((a, b) => a.d - b.d).slice(0, 16);
};
// everybody's own prices. This works in any town, because it only needs one of you to have been there
const same = (o, p) => p.t.toLowerCase() === o.n.slice(0, 40).trim().toLowerCase() && dist(o.p || o.pr.at, p.p) < 2000;
const paid = (o) => paidAt().filter((p) => same(o, p));
// near home the word for "price" is a different one
const words = ([a, o]) => (a > 42.3 && a < 46.9 && o > 13.3 && o < 19.5 ? 'cijena cena' : 'price');
function Paid({ o, id, plan }) {
  const [c, setC] = useState(''),
    [w, setW] = useState(''),
    l = paid(o),
    at = o.p || o.pr.at;
  const save = () => {
    put('plans', newId(false), { by: me(), at: Date.now(), g: id, pin: 'price', t: o.n.slice(0, 40).trim(), p: at, cost: c.trim(), why: w.trim() });
    blip('win');
    setC('');
    setW('');
    toast('Saved. Your group sees it too');
  };
  return html`<${Sheet} title=${o.n}>${l.length > 0 && html`<div class="prices">${l.slice(0, 12).map((x) => html`<div key=${x.id}><span>${x.why || 'Price'}<small>${nameOf(x.by)}, ${dayName(dkey(new Date(x.at)))}</small></span><b>${x.cost}</b>${x.by === me() && html`<button class="ico" aria-label=${`Remove ${x.cost}`} onClick=${() => del('plans', x.id)}><${Icon} n="close" size=${20} /></button>`}</div>`)}</div>`}
    <a class="soft btn withicon" style="display:flex;min-height:3rem" target="_blank" rel="noopener noreferrer" href=${`https://www.google.com/search?q=${encodeURIComponent(`${o.n} ${o.city || ''} ${words(at)}`.replace(/\s+/g, ' '))}`}><${Icon} n="search" size=${22} /> Look up the price</a>
    <div class="card soft stack tight"><b>${l.length ? 'Add another price' : 'Know what it costs? Tell your group'}</b><div class="row two"><div><label for="pcost">Price</label><input id="pcost" class="fld" maxlength="16" placeholder="€7" value=${c} onInput=${(e) => setC(e.target.value)} /></div><div><label for="pwhat">For what?</label><input id="pwhat" class="fld" maxlength="40" placeholder="Student ticket" value=${w} onInput=${(e) => setW(e.target.value)} /></div></div><button class="go" disabled=${!/\d|free|gratis|brezpla|bespla/i.test(c)} onClick=${save}>Save the price</button></div>
    ${o.pr && html`<button class="soft" onClick=${() => openSheet(Price, { x: o.pr, plan, o, id })}>All prices from their page</button>`}<button class="soft" onClick=${() => plan(o.n)}>Plan it</button><//>`;
}
const Price = ({ x, plan, o, id }) =>
  html`<${Sheet} title=${x.n}><div class="prices">${x.l.map(([a, b]) => html`<div key=${a}><span>${a}</span><b>${b}</b></div>`)}</div>${x.note && html`<p>${x.note}</p>`}<button class="go" onClick=${() => plan(x.n)}>Plan it</button><button class="soft" onClick=${() => openSheet(Paid, { o, id, plan })}>Different now? Add the new price</button><small><a href=${x.url} target="_blank" rel="noopener noreferrer">Where this is from</a>, last checked ${+x.seen.slice(8)}. ${+x.seen.slice(5, 7)}. Prices can change, so look before you go.</small><//>`;
function Places({ t, plan, id }) {
  const [l, set] = useState(null),
    [st, setSt] = useState('');
  const find = async () => {
    setSt('Looking for you…');
    const p = await here();
    if (!p) {
      setSt('');
      return toast(
        gps.err === 'no' ? 'Your phone said no. Allow location for this page in its settings' : 'No GPS here. Try it near a window or outside',
      );
    }
    setSt('Looking around…');
    try {
      set(withPrices(await places(t, p.p), t, p.p));
    } catch {
      const own = withPrices([], t, p.p);
      if (own.length) set(own);
      toast(own.length ? 'The map is busy, so these are only the places I know' : 'The map is busy right now. Try again in a minute');
    }
    setSt('');
  };
  if (!t.o.length || !canMap()) return null;
  if (!l)
    return html`<button class="soft withicon" disabled=${!!st} onClick=${find}><${Icon} n="pin" size=${22} /> ${st || 'Find places near me'}</button>`;
  return html`<h3>Near you</h3>${!l.length && html`<p>Nothing on the map within 40 km.</p>`}${l.map(
    (x) =>
      html`<div class="placecard" key=${x.n + x.d}><div class="between"><span><b>${x.n}</b><small>${[x.mine ? `about ${Math.max(1, Math.round(x.d / 1000))} km` : metres(x.d), x.st].filter(Boolean).join(', ')}</small></span>${paid(x)[0] && !(x.pr && paid(x)[0].at < Date.parse(x.pr.seen)) ? html`<button class="deal" aria-label=${`Prices for ${x.n}`} onClick=${() => openSheet(Paid, { o: x, id, plan })}>${paid(x)[0].cost}</button>` : x.pr ? html`<button class="deal" aria-label=${`Prices for ${x.n}`} onClick=${() => openSheet(Price, { x: x.pr, plan, o: x, id })}>${x.pr.from}</button>` : x.fee ? html`<button class="deal" aria-label=${`Prices for ${x.n}`} onClick=${() => openSheet(Paid, { o: x, id, plan })}>${x.fee}</button>` : html`<button class="soft mini" onClick=${() => openSheet(Paid, { o: x, id, plan })}>Price?</button>`}</div><div class="row"><button class="soft mini" onClick=${() => plan(x.n)}>Plan it</button>${x.pr && html`<button class="soft mini" onClick=${() => openSheet(Price, { x: x.pr, plan, o: x, id })}>Prices</button>`}<a class="soft mini btn" target="_blank" rel="noopener noreferrer" href=${/^https?:\/\//.test(x.web || '') ? x.web : `https://www.google.com/maps/search/?api=1&query=${x.q ? encodeURIComponent(x.q) : `${x.p[0]},${x.p[1]}`}`}>${/^https?:\/\//.test(x.web || '') ? 'Site' : 'Map'}</a></div></div>`,
  )}<small>Places from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>. Tap a price to see all of them, or "Price?" to look it up and add it. Check if they're open before you go.</small>`;
}
export function TopicSheet({ id }) {
  const g = G(id),
    t = topic(g?.n);
  if (!t) return html`<${PickTopic} id=${id} />`;
  const l = dealsFor(t.k),
    plan = (place) => {
      closeAll();
      go('plan');
      import('./plan.js').then((m) => openSheet(m.NewPlan, { title: t.n, group: id, where: place }));
    };
  return html`<${Sheet} title=${`${t.e} ${t.n}`} tall>${l.map(
    (d) =>
      html`<div class="card soft stack tight" key=${d.id}><div class="between"><span class="deal">${d.tag}</span><small>${[d.city, onDay(d)].filter(Boolean).join(', ')}</small></div><h3>${d.n}</h3><p><b>${d.who}.</b> ${d.more}</p><div class="row"><button class="go" onClick=${() => plan(d.who)}>Plan it</button><button style="background:var(--card)" onClick=${() => {
        say(id, `${t.e} ${d.tag} at ${d.who}: ${d.n}. ${d.url}`);
        blip('ok');
        closeAll();
        toast('The group knows');
      }}>Tell the group</button></div><small><a href=${d.url} target="_blank" rel="noopener noreferrer">Their page</a>, last checked ${+d.seen.slice(8)}. ${+d.seen.slice(5, 7)}. Prices can change, so look before you go.</small></div>`,
  )}
    ${!l.length && html`<p>No offers for this right now.</p>`}
    <${Places} t=${t} plan=${plan} id=${id} />
    <button class="soft" onClick=${() => openSheet(PickTopic, { id })}>Change what this group is about</button><//>`;
}
// the line on top of a group's chat
export function TopicBar({ g }) {
  const t = topic(g.n);
  if (g.demo) return null;
  if (!t)
    return html`<button class="topicbar" onClick=${() => openSheet(PickTopic, { id: g.id })}><span>✨</span><b>What's this group about?</b><${Icon} n="next" size=${18} /></button>`;
  const d = dealsFor(t.k)[0],
    n = lastMet(g);
  return html`<button class="topicbar" onClick=${() => openSheet(TopicSheet, { id: g.id })}><span>${t.e}</span><b>${t.n}</b><small>${n > 13 ? `${plural(n, 'day')} since you met` : d ? `${d.tag} at ${d.who}` : t.o.length ? 'Places near you' : ''}</small><${Icon} n="next" size=${18} /></button>`;
}

// ---------- choosing what a group is about
export function TopicField({ value, onChange }) {
  const [q, setQ] = useState(''),
    [kind, setKind] = useState(''),
    t = topic(value),
    l = q.trim() ? search(q) : kind ? TOPICS.filter((x) => x.kind === kind) : [],
    pick = (k) => {
      blip();
      onChange(k);
      setQ('');
      setKind('');
    },
    own = q.trim().length > 2 && !l.some((x) => x.n.toLowerCase() === q.trim().toLowerCase());
  if (t)
    return html`<div><b>What's it about?</b><div class="chips" style="margin-top:.4rem"><button class="chip" aria-pressed="true" onClick=${() => onChange('')} aria-label=${`${t.n}, tap to change`}>${t.e} ${t.n} <${Icon} n="close" size=${16} /></button></div></div>`;
  return html`<div class="stack tight"><label for="gtopic">What's it about? ${TOPICS.length} things to choose from</label><input id="gtopic" class="fld" type="search" autocomplete="off" maxlength="30" placeholder="karting, films, gym…" value=${q} onInput=${(
    e,
  ) => {
    setQ(e.target.value);
    setKind('');
  }} />
    ${!q.trim() && html`<div class="chips scrollx">${KINDS.map((k) => html`<button class="chip" key=${k} aria-pressed=${String(kind === k)} onClick=${() => setKind(kind === k ? '' : k)}>${k}</button>`)}</div>`}
    ${(l.length > 0 || own) && html`<div class="chips topics">${l.map((x) => html`<button class="chip" key=${x.k} onClick=${() => pick(x.k)}>${x.e} ${x.n}</button>`)}${own && html`<button class="chip" onClick=${() => pick('~' + q.trim())}>✨ ${q.trim()}</button>`}</div>`}</div>`;
}
function PickTopic({ id }) {
  const [k, set] = useState('');
  return html`<${Sheet} title="What's this group about?" tall><${TopicField} value=${k} onChange=${set} /><button class="go" disabled=${!k} onClick=${() => {
    patch('groups', id, { n: k });
    closeSheet();
    blip('win');
  }}>That's us</button><p><small>Then Life shows you places and offers that fit.</small></p><//>`;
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
