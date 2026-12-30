// What things cost, anywhere. One of you asks ChatGPT (or any other AI) with a prompt from here, pastes the answer back,
// and the whole group has the price list, with how old it is and how far you can trust it.
import { html, useState, dkey, daysBetween, plural, openSheet, closeSheet, Sheet, toast, blip, cut, copyText, cx } from './lib.js';
import { Icon } from './art.js';
import { put, del } from './store.js';
import { pref, setPref, me, G, nameOf, newId, paidAt, pinAns, answerPin, members } from './model.js';
import { flat } from './seek.js';
import { priceNamed } from './prices.js';

const DAYMS = 864e5,
  dist = (a, b) => {
    const f = flat(a, b);
    return Math.hypot(f.x, f.y);
  },
  title = (n) => n.slice(0, 40).trim(),
  spot = (o) => o.p || o.pr.at;
export const same = (o, p) => p.t.toLowerCase() === title(o.n).toLowerCase() && dist(spot(o), p.p) < 2000;
export const paid = (o) => paidAt().filter((p) => same(o, p));
const PRICE = /\d|\bfree\b|gratis|brezpla|bespla|kostenlos/i;
const amount = (c) => {
  const m = /\d+(?:[.,]\d{1,2})?/.exec(c.replace(/(\d)[ .](?=\d{3}\b)/g, '$1'));
  return m ? parseFloat(m[0].replace(',', '.')) : 0;
};
const sign = (c) => /€|EUR/i.exec(c)?.[0].replace(/EUR/i, '€') || /[$£¥₺₽]|CHF|HUF|Ft|Kč|zł|kn|RSD|KM|kr/i.exec(c)?.[0] || '';
const show = (n, s) => (s && s.length < 2 ? `${s}${n.toFixed(2)}` : `${n.toFixed(2)} ${s}`.trim());

// ---------- how far can you trust it? Time makes prices worse, somebody saying "still right" makes them fresh again
export function trust({ at, sure = true, no = 0 }) {
  const d = Math.max(0, daysBetween(dkey(new Date(at)), dkey())),
    ago = d < 1 ? 'checked today' : d < 60 ? `checked ${plural(d, 'day')} ago` : `checked ${plural(Math.round(d / 30), 'month')} ago`;
  const [k, t] = no
    ? ['bad', 'Somebody says it changed']
    : !sure
      ? ['mid', 'Not sure, ask before you order']
      : d <= 30
        ? ['good', 'You can trust it']
        : d <= 120
          ? ['good', 'Probably still right']
          : d <= 240
            ? ['mid', 'Might have changed']
            : ['bad', 'Too old, check again'];
  return { k, t, ago };
}
const votes = (p) => {
  const a = (G(p.g)?.m || []).map((u) => ({ u, a: pinAns(p.id, u) })).filter((x) => x.a?.at > p.at),
    yes = a.filter((x) => x.a.s === 'in'),
    at = Math.max(p.at, ...yes.map((x) => x.a.at));
  return { yes, at, no: a.filter((x) => x.a.s === 'no' && x.a.at > at).length };
};
export const trustOf = (p) => trust({ ...votes(p), sure: p.sure !== false });
export const Badge = ({ x }) => html`<p class=${cx('trust', x.k)}><i aria-hidden="true"></i><span><b>${x.t}</b> <small>${x.ago}</small></span></p>`;
const rows = (p) => (p.l?.length ? p.l : [{ n: p.why || 'Price', c: p.cost }]);

// ---------- the prompt
const FORM = (n) => `Answer only in this form, inside one code block, with nothing before or after it:

PLACE: ${n}
SOURCE: the link where you found it
SURE: yes or no
name of the thing | price
name of the thing | price`;
const RULES = `Rules:
- Start with the thing most people pay for.
- One line for each thing. Put the size in the name, like "Cola 0.33 l".
- Always write the currency, like €3.50.
- SURE is yes only if the prices are from the place's own page, its shop or booking page, or a menu that is clearly recent.
- Look at the place's own website, its price list page or file (cjenik, cenik, price list, also PDF and CSV), its booking page, then Facebook, Instagram and Google Maps.
- The name may be written a little differently, or the words may be in another order.
- Older or unsure prices are fine, but then write SURE: no. Never make a price up.
- Only if there is really nothing, write the PLACE line alone.
- At most 60 lines for each place.`;
const crowd = (n) =>
  n > 1 ? `We are ${n} people. If there is a cheaper ticket or deal for a group, a family, students or a certain day, add it as a line too.\n` : '';
const where = (o) =>
  [o.n, o.st, o.city].filter((x, i, a) => x && a.indexOf(x) === i).join(', ') +
  ` (near ${spot(o)
    .map((x) => x.toFixed(3))
    .join(', ')})`;
export const askOne = (o, n, topic) =>
  `Search the web for what things cost right now at this place: ${where(o)}.\nIt's for: ${topic}. I want the normal prices, like tickets, entry, hire, and food and drinks if they have them.\n${crowd(n)}\n${FORM(title(o.n))}\n\n${RULES}`;
export const askPhoto = (o) =>
  `I'm sending you a photo of a menu or a price list from "${title(o.n)}". Read it and write down every single thing with its price. Don't search the web and don't change the names.\n\n${FORM(title(o.n)).replace('the link where you found it', 'photo')}\n\n${RULES.replace(/- SURE is yes.*\n/, '- SURE is yes if you can read the photo well.\n')}`;
export const askAll = (l, n, topic) =>
  `Search the web for what things cost right now at these places. It's for: ${topic}.\n${l.map((o, i) => `${i + 1}. ${where(o)}`).join('\n')}\n${crowd(n)}\nDo one after the other. ${FORM('number and name from my list')}\n\nThen the same again for the next place.\n\n${RULES}`;

const askAgain = `You found no prices. Please look again, and open the pages this time, don't only read the search results:
1. The place's own website and its price list. In Croatia it's called "cjenik", in Slovenia "cenik", and it can be a PDF or CSV file.
2. Its booking page.
3. Facebook, Instagram, Google Maps and local news.
The name may be written differently, or the words may be in another order. Older prices are fine, but then write SURE: no. Never make a price up.
Answer in the same form as before.`;

// ---------- reading the answer. People paste all sorts of things, so it takes tables, lists and code blocks too
export function parse(text, places) {
  const out = [];
  let cur = null;
  const open = (t) => {
    const n = /^\s*(\d{1,2})\s*[.):-]/.exec(t),
      k = t
        .replace(/^\s*\d{1,2}\s*[.):-]\s*/, '')
        .toLowerCase()
        .trim(),
      hit =
        (places.length === 1 && places[0]) ||
        places.find((o) => title(o.n).toLowerCase() === k) ||
        places.find((o) => k.length > 3 && (k.includes(title(o.n).toLowerCase()) || title(o.n).toLowerCase().includes(k))) ||
        (n && places[n[1] - 1]);
    cur = hit ? out.find((x) => x.o === hit) || { o: hit, l: [], url: '', sure: true } : { o: null, l: [] };
    if (hit && !out.includes(cur)) out.push(cur);
  };
  const tidy = String(text)
    .slice(0, 40000)
    .replace(/:contentReference\[[^\]]*\](\{[^}]*\})?|【[^】]*】|[\uE000-\uF8FF]/g, '')
    .replace(/\*\*|__|`/g, '');
  for (const raw of tidy.split(/\r?\n/)) {
    const line = raw.replace(/^[\s>#]+/, '').trim(),
      key = /^[-*•\s]*(place|source|sure)\s*[:：]\s*(.*)$/i.exec(line);
    if (!line || /^[-|:\s=]+$/.test(line)) continue;
    if (key) {
      const k = key[1].toLowerCase(),
        v = key[2].trim();
      if (k === 'place') open(v);
      else if (cur && k === 'source') cur.url = /https:\/\/[^\s"<>)\]]+/.exec(v)?.[0].slice(0, 380) || (/photo|slika/i.test(v) ? 'photo' : '');
      else if (cur && k === 'sure') cur.sure = !/^no\b|^ne\b/i.test(v);
      continue;
    }
    let n = '',
      c = '';
    if (line.includes('|')) {
      const a = line
        .split('|')
        .map((x) => x.trim())
        .filter(Boolean);
      if (a.length > 1) [n, c] = [a.slice(0, -1).join(', '), a.at(-1)];
    } else {
      const m =
        /^(.{2,}?)\s*(?:[:–—\t]|\s-\s|\.{2,}|\s{2,})\s*((?:from |od )?(?:[€$£]|EUR|CHF)?\s?\d[\d.,]*\s?(?:€|EUR|\$|£|CHF|kn|Ft|Kč|zł|RSD|KM|kr)?)$/i.exec(
          line,
        );
      if (m && sign(m[2])) [n, c] = [m[1], m[2]];
    }
    n = n.replace(/^[-*•]\s+|^\d{1,2}[.)]\s+/, '').trim();
    if (!n || !PRICE.test(c) || c.length > 40) continue;
    if (!cur) places.length === 1 && open(places[0].n);
    if (cur?.o && cur.l.length < 80) cur.l.push({ n: cut(n, 60), c: c.slice(0, 20).trim() });
  }
  return out.filter((x) => x.l.length);
}
// on the button: the main thing, or that there is a whole menu
const tag = (l, via) => (l.length > 1 && via === 'photo' ? 'Menu' : l.length > 1 ? `${l[0].c.slice(0, 11)} ...` : l[0].c.slice(0, 16));
const save = (o, g, k, { l, url, sure, via }) =>
  put('plans', newId(false), {
    by: me(),
    at: Date.now(),
    g,
    pin: 'price',
    k,
    t: title(o.n),
    p: spot(o),
    cost: tag(l, via),
    why: l.length > 1 ? plural(l.length, 'price') : l[0].n.slice(0, 40),
    l,
    sure: sure !== false,
    via,
    ...(url && url !== 'photo' && { url }),
  });

// ---------- ask, paste, look, save
export function AskAI({ places, id, k, topic }) {
  const one = places.length === 1,
    [n, setN] = useState(Math.min(12, Math.max(1, members({ g: id }).length))),
    [open, setOpen] = useState(false),
    [got, setGot] = useState(null),
    [bad, setBad] = useState(''),
    [none, setNone] = useState(false),
    prompt = one ? askOne(places[0], n, topic) : askAll(places, n, topic);
  const read = (t) => {
    const l = parse(t, places);
    if (l.length) {
      setGot(l);
      setBad('');
      blip('ok');
      return true;
    }
    const empty = /^\W*place\s*:/im.test(t) && !/SOURCE: the link/i.test(t);
    setNone(empty);
    if (empty) setBad('');
    else if (t.trim().length > 12)
      setBad(
        /PLACE: .*\n?SOURCE: the link/i.test(t)
          ? "That's the question, not the answer. Copy what ChatGPT wrote back."
          : "I can't find any prices in that. Copy the whole answer, from PLACE to the last price.",
      );
    return false;
  };
  const paste = async () => {
    const t = await navigator.clipboard?.readText?.().catch(() => '');
    if (!t || !read(t)) setOpen(true);
  };
  if (got) {
    const total = got.reduce((s, x) => s + x.l.length, 0);
    return html`<${Sheet} title=${`Found ${plural(total, 'price')}`} tall><p>Have a quick look. AI can make mistakes, so take out what looks wrong.</p>${got.map(
      (x) =>
        html`<div key=${x.o.n}><h3>${x.o.n}</h3>${!x.sure && html`<${Badge} x=${trust({ at: Date.now(), sure: false })} />`}<div class="prices">${x.l.map((r, i) => html`<div key=${i + r.n}><span>${r.n}</span><b>${r.c}</b><button class="ico" aria-label=${`Take out ${r.n}`} onClick=${() => setGot(got.map((y) => (y === x ? { ...x, l: x.l.filter((z) => z !== r) } : y)).filter((y) => y.l.length))}><${Icon} n="close" size=${18} /></button></div>`)}</div></div>`,
    )}<button class="go" disabled=${!total} onClick=${() => {
      got.forEach((x) => save(x.o, id, k, { ...x, via: x.url === 'photo' ? 'photo' : 'web' }));
      blip('win');
      closeSheet();
      toast('Saved. Your group sees it too');
    }}>Save ${plural(total, 'price')}</button><button class="soft" onClick=${() => setGot(null)}>Back</button><//>`;
  }
  const url = `https://chatgpt.com/?hints=search&q=${encodeURIComponent(prompt)}`;
  return html`<${Sheet} title=${one ? `Ask about ${cut(places[0].n, 24)}` : `Ask about ${places.length} places`} tall>
    <div class="between"><b>How many of you?</b><div class="stepper small"><button class="soft" aria-label="Fewer" disabled=${n < 2} onClick=${() => setN(n - 1)}>−</button><b>${n}</b><button class="soft" aria-label="More" disabled=${n > 29} onClick=${() => setN(n + 1)}>+</button></div></div>
    <div class="step"><i>1</i><span><b>Ask ChatGPT</b><small>I copy the question for you. If it isn't there yet, paste it.</small></span></div>
    <a class="go btn withicon bigbtn" target="_blank" rel="noopener noreferrer" href=${url} onClick=${() => copyText(prompt, 'Question copied')}><${Icon} n="search" size=${22} /> Search the prices</a>
    ${one && html`<a class="soft btn withicon bigbtn" target="_blank" rel="noopener noreferrer" href="https://chatgpt.com/" onClick=${() => copyText(askPhoto(places[0]), 'Question copied. Paste it with your photo')}><${Icon} n="camera" size=${22} /> I have a photo of the menu</a>`}
    <div class="step"><i>2</i><span><b>Copy the answer</b><small>The copy button is on the grey box or under the answer.</small></span></div>
    <div class="step"><i>3</i><span><b>Paste it here</b><small>Then you see all the prices before anything is saved.</small></span></div>
    ${open ? html`<textarea class="fld" rows="5" aria-label="The answer" placeholder="Paste the answer here" onInput=${(e) => read(e.target.value)}></textarea>` : html`<button class="go withicon" onClick=${paste}><${Icon} n="link" size=${22} /> Paste the answer</button>`}${none && html`<div class="card soft stack tight" role="status"><b>ChatGPT found no prices this time</b><p>That happens when they are hidden on a booking page. Copy this, paste it in the same chat, and it looks harder.</p><button class="go" onClick=${() => copyText(askAgain, 'Copied. Paste it in the same chat')}>Copy "look again"</button><small>Still nothing? Call them, or take a photo of the price list when you're there.</small></div>`}${bad && html`<p class="bad" role="status">${bad}</p>`}
    <button class="soft mini" onClick=${() => copyText(prompt, 'Question copied')}>Only copy the question</button><p><small>Any other AI that can search the web works too.</small></p><//>`;
}

// ---------- one place: its price list, and what it costs for all of you
function List({ p }) {
  const l = rows(p),
    [q, setQ] = useState(''),
    [n, setN] = useState({}),
    mine = pinAns(p.id, me()),
    v = votes(p),
    hit = l.map((x, i) => ({ ...x, i })).filter((x) => x.n.toLowerCase().includes(q.trim().toLowerCase())),
    sum = l.reduce((s, x, i) => s + amount(x.c) * (n[i] || 0), 0),
    count = Object.values(n).reduce((s, x) => s + x, 0);
  const say = (ok) => {
    blip(ok ? 'ok' : 'no');
    answerPin(p.id, { q: ok ? 1 : 0, l: [], at: Date.now() });
    toast(ok ? 'Thanks. Fresh again' : 'Thanks. I warn the others');
  };
  return html`<div class="stack tight"><${Badge} x=${trustOf(p)} />
    ${l.length > 8 && html`<div class="searchf"><${Icon} n="search" size=${22} /><input class="fld" type="search" autocomplete="off" aria-label="Search the price list" placeholder="Cola, coffee, ticket…" value=${q} onInput=${(e) => setQ(e.target.value)} /></div>`}
    <div class="prices tap">${hit.map(
      (x) =>
        html`<button key=${x.i} aria-label=${`${x.n}, ${x.c}. Add one`} onClick=${() => {
          blip();
          setN({ ...n, [x.i]: (n[x.i] || 0) + 1 });
        }}>${n[x.i] ? html`<i>${n[x.i]}×</i>` : ''}<span>${x.n}</span><b>${x.c}</b></button>`,
    )}</div>${!hit.length && html`<p>Not on the list.</p>`}
    ${count > 0 ? html`<div class="card dark between total"><span><b>${show(sum, sign(l.find((x) => sign(x.c))?.c || ''))}</b><small>for ${plural(count, 'thing')}</small></span><button class="soft mini" style="color:var(--card);background:none" onClick=${() => setN({})}>Clear</button></div>` : l.length > 1 && html`<small>Tap things to see what it costs together.</small>`}
    <small>${p.via === 'photo' ? 'From a photo of the menu' : p.via === 'web' ? 'Found with AI' : 'Added'}, by ${nameOf(p.by) === 'You' ? 'you' : nameOf(p.by)}${p.url ? html`. <a href=${p.url} target="_blank" rel="noopener noreferrer">${cut(new URL(p.url).hostname.replace(/^www\./, ''), 30)}</a>` : ''}${v.yes.length ? `. ${v.yes.map((x) => nameOf(x.u)).join(', ')} said it's still right` : ''}</small>
    <div class="row">${p.by === me() ? html`<button class="soft mini" onClick=${() => del('plans', p.id)}>Remove</button>` : ''}<button class="soft mini" aria-pressed=${String(mine?.s === 'no' && mine.at > p.at)} onClick=${() => say(false)}>It changed</button><button class="soft mini" aria-pressed=${String(mine?.s === 'in' && mine.at > p.at)} onClick=${() => say(true)}>Still right</button></div></div>`;
}
export function Paid({ o, id, plan, k, topic }) {
  const [c, setC] = useState(''),
    [w, setW] = useState(''),
    [more, setMore] = useState(false),
    l = paid(o);
  return html`<${Sheet} title=${o.n} tall>${l[0] && html`<${List} key=${l[0].id} p=${l[0]} />`}
    <button class=${cx(l[0] ? 'soft' : 'go', 'withicon')} onClick=${() => openSheet(AskAI, { places: [o], id, k, topic })}><${Icon} n="spark" size=${22} /> ${l[0] ? 'Get the newest prices' : 'Get the prices with ChatGPT'}</button>
    ${l.length > 1 && (more ? l.slice(1, 6).map((p) => html`<div class="card soft" key=${p.id}><${List} p=${p} /></div>`) : html`<button class="soft" onClick=${() => setMore(true)}>${plural(l.length - 1, 'older list', 'older ones')}</button>`)}
    <div class="card soft stack tight"><b>Or type one yourself</b><div class="row two"><div><label for="pcost">Price</label><input id="pcost" class="fld" maxlength="16" placeholder="€7" value=${c} onInput=${(e) => setC(e.target.value)} /></div><div><label for="pwhat">For what?</label><input id="pwhat" class="fld" maxlength="40" placeholder="Student ticket" value=${w} onInput=${(e) => setW(e.target.value)} /></div></div><button class="go" disabled=${!PRICE.test(c)} onClick=${() => {
      // one more line goes on top of my own list from today, anything else starts a new one
      const old = l[0]?.by === me() && Date.now() - l[0].at < DAYMS ? l[0] : null,
        x = { n: w.trim() || 'Price', c: c.trim() };
      save(o, id, k, {
        l: [x, ...(old ? rows(old).filter((y) => y.n !== x.n) : [])].slice(0, 80),
        url: old?.url,
        sure: old?.sure,
        via: old?.via || 'me',
      });
      if (old) del('plans', old.id);
      blip('win');
      setC('');
      setW('');
      toast('Saved. Your group sees it too');
    }}>Save the price</button></div>
    ${o.pr && html`<button class="soft" onClick=${() => openSheet(Price, { x: o.pr, plan, o, id, k, topic })}>All prices from their page</button>`}<button class="soft" onClick=${() => plan(o.n)}>Plan it</button><//>`;
}
// a price list that came with Life
export const Price = ({ x, plan, o, id, k, topic }) =>
  html`<${Sheet} title=${x.n}><${Badge} x=${trust({ at: Date.parse(x.seen + 'T12:00') })} /><div class="prices">${x.l.map(([a, b]) => html`<div key=${a}><span>${a}</span><b>${b}</b></div>`)}</div>${x.note && html`<p>${x.note}</p>`}<button class="go" onClick=${() => plan(x.n)}>Plan it</button>${x.book && html`<a class="soft btn withicon bigbtn" target="_blank" rel="noopener noreferrer" href=${x.book}>See free times</a>`}<button class="soft" onClick=${() => openSheet(Paid, { o, id, plan, k, topic })}>Get newer prices</button><small><a href=${x.url} target="_blank" rel="noopener noreferrer">Where this is from</a></small><//>`;
// a place that the map doesn't know
export function NewPlace({ at, id, k, topic, plan }) {
  const [n, set] = useState(''),
    [c, setC] = useState(pref('town') || '');
  return html`<${Sheet} title="Which place?"><div><label for="nplace">What's it called? Best like on Google Maps</label><input id="nplace" class="fld" maxlength="40" placeholder="Name of the place" value=${n} onInput=${(e) => set(e.target.value)} /></div><div><label for="ntown">Which town?</label><input id="ntown" class="fld" maxlength="40" placeholder="Town" value=${c} onInput=${(e) => setC(e.target.value)} /></div><p><small>I put it where you are now, to about half a kilometre.</small></p><button class="go" disabled=${n.trim().length < 2 || c.trim().length < 2} onClick=${() => {
    const o = { n: n.trim(), p: at, city: c.trim() },
      pr = priceNamed(o.n, k);
    if (c.trim() !== pref('town')) setPref('town', c.trim());
    closeSheet();
    // maybe I know that one already
    if (pr && dist(at, pr.at) < 60000) openSheet(Price, { x: pr, o: { n: pr.n, pr }, id, k, topic, plan });
    else openSheet(Paid, { o, id, k, topic, plan });
  }}>Next</button><//>`;
}
