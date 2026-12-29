// Small things pinned on top of a chat: an order you share, a vote, who brings what, a countdown, a note.
// They are kept next to the plans (with "pin" in them), and the answers next to everybody's yes and no to plans.
// On a phone set to Slovenian these speak Slovenian.
import {
  html,
  useState,
  useRef,
  useLayoutEffect,
  dkey,
  dfrom,
  daysBetween,
  openSheet,
  closeSheet,
  closeAll,
  Sheet,
  rid,
  toast,
  blip,
  confetti,
  confirmSheet,
  copyText,
  cut,
  cx,
} from './lib.js';
import { Icon, Avatar, Faces } from './art.js';
import { D, patch, put } from './store.js';
import { me, V, G, nameOf, say, isDemo, newId, members, pinsOf, pinAns, answerPin, dropPlan } from './model.js';

const SL = /^sl/i.test(navigator.languages?.[0] || navigator.language || ''),
  L = (en, sl) => (SL ? sl : en),
  LANG = SL ? 'sl' : 'en-GB';
const num = (n) => n.toLocaleString(LANG, { maximumFractionDigits: 2, useGrouping: false }),
  round = (n) => Math.round(n * 100) / 100,
  read = (t) => {
    const n = round(parseFloat(String(t).replace(',', '.')));
    return Number.isFinite(n) && n > 0 ? Math.min(n, 99999) : 0;
  },
  money = (n) => n.toLocaleString(LANG, { style: 'currency', currency: 'EUR' }),
  date = (d) => dfrom(d).toLocaleDateString(LANG, { weekday: 'short', day: 'numeric', month: 'short' });
const UNIT = { kg: 'kg', l: 'l', pc: L('pcs', 'kos'), box: L('boxes', 'zab.') },
  much = (n, u) => `${num(n)} ${UNIT[u] || UNIT.pc}`;
const until = (d) => {
  const n = daysBetween(dkey(), d);
  return n < 0 ? L('Over', 'Mimo') : n === 0 ? L('Today', 'Danes') : n === 1 ? L('Tomorrow', 'Jutri') : L(`In ${n} days`, `Čez ${n} dni`);
};

const KINDS = {
  box: {
    e: '📦',
    n: L('Share an order', 'Skupno naročilo'),
    sub: L('10 kg of oranges, everybody takes some', '10 kg pomaranč, vsak vzame nekaj'),
    what: L('What is it?', 'Kaj prodajaš ali naročaš?'),
    eg: L('Oranges', 'Pomaranče'),
  },
  poll: {
    e: '🗳️',
    n: L('Vote', 'Glasovanje'),
    sub: L('Friday or Saturday?', 'Petek ali sobota?'),
    what: L('What do you want to know?', 'Kaj te zanima?'),
    eg: L('When do we go?', 'Kdaj gremo?'),
  },
  bring: {
    e: '🧺',
    n: L('Who brings what', 'Kdo kaj prinese'),
    sub: L('Chips, drinks, a speaker', 'Čips, pijača, zvočnik'),
    what: L('What is it for?', 'Za kaj gre?'),
    eg: L('Picnic', 'Piknik'),
  },
  count: {
    e: '⏳',
    n: L('Countdown', 'Odštevanje'),
    sub: L('5 days until the trip', 'Še 5 dni do izleta'),
    what: L('Until what?', 'Do česa?'),
    eg: L('Ski trip', 'Smučanje'),
  },
  note: {
    e: '📌',
    n: L('Note', 'Obvestilo'),
    sub: L('An address, a time, a door code', 'Naslov, ura, kaj ne smemo pozabiti'),
    what: L('Title', 'Naslov'),
    eg: L('Where we meet', 'Kje se dobimo'),
  },
};
const FOOD = [
  ['🍊', /orang|pomaran|mandarin|klementin/],
  ['🍎', /apple|jabol/],
  ['🍋', /lemon|limon/],
  ['🍌', /banan/],
  ['🍓', /strawb|jagod/],
  ['🍒', /cherr|češnj|višnj/],
  ['🍇', /grape|grozd/],
  ['🍐', /\bpears?\b|hrušk/],
  ['🍑', /peach|breskv|marelic|apricot/],
  ['🥔', /potato|krompir/],
  ['🍅', /tomato|paradižnik/],
  ['🧅', /onion|čebul/],
  ['🥕', /carrot|koren/],
  ['🥬', /cabbage|zelj|solat|lettuce/],
  ['🍯', /honey|(^|\s)med(\s|$)/],
  ['🥚', /\beggs?\b|jajc/],
  ['🫒', /olive|oljčn|oljk/],
  ['🌾', /flour|(^|\s)mok[ae]/],
  ['🧀', /chees|(^|\s)sir(\s|$)/],
  ['🥩', /\bmeat|\bmes[oa]/],
  ['🐟', /\bfish|(^|\s)rib[ae]/],
  ['🍞', /bread|kruh/],
  ['🍷', /wine|vin[oa](\s|$)/],
  ['🥛', /milk|mlek/],
  ['🪵', /wood|(^|\s)drv/],
  ['🎟️', /ticket|vstopnic|kart[ae]\b/],
];
const emoji = (p) => (p.pin === 'box' && FOOD.find(([, r]) => r.test(p.t.toLowerCase()))?.[0]) || KINDS[p.pin].e;

// ---------- who takes how much. First come, first served
function order(p) {
  const l = members(p)
    .map((u) => ({ u, q: pinAns(p.id, u)?.q || 0, at: pinAns(p.id, u)?.at || 0 }))
    .concat((p.x || []).map((x) => ({ i: x.i, n: x.n, q: x.q, at: x.at })))
    .filter((x) => x.q > 0)
    .sort((a, b) => a.at - b.at);
  let left = p.n;
  for (const x of l) {
    x.ok = Math.min(x.q, left);
    left = round(left - x.ok);
  }
  return { l, left, got: round(p.n - left), full: left <= 0 };
}
const closed = (p) => !!p.on && p.on < dkey();
const votes = (p, i) => members(p).filter((u) => pinAns(p.id, u)?.l?.includes(i));

// one line that says how it stands
function state(p) {
  if (p.pin === 'box') {
    const o = order(p);
    return [
      o.full ? L('All taken', 'Vse oddano') : L(`${much(o.left, p.unit)} left of ${num(p.n)}`, `Še ${much(o.left, p.unit)} od ${num(p.n)}`),
      o.got / p.n,
    ];
  }
  if (p.pin === 'poll') {
    const n = p.l.map((_, i) => votes(p, i).length),
      top = Math.max(...n),
      who = members(p).filter((u) => pinAns(p.id, u)?.l?.length).length;
    return [top ? cut(p.l[n.indexOf(top)], 22) : L('Tap to vote', 'Glasuj'), who / Math.max(1, members(p).length)];
  }
  if (p.pin === 'bring') {
    const n = p.l.filter((_, i) => votes(p, i).length).length;
    return [n === p.l.length ? L('All covered', 'Vse imamo') : L(`${n} of ${p.l.length} covered`, `${n} od ${p.l.length} imamo`), n / p.l.length];
  }
  if (p.pin === 'count') return [until(p.on)];
  return [cut(p.why.replace(/\s+/g, ' '), 30)];
}

export function Pins({ g }) {
  const l = pinsOf(g.id),
    row = useRef(),
    first = l[0]?.id;
  // something new is always the first thing you see
  useLayoutEffect(() => {
    if (row.current) row.current.scrollLeft = 0;
  }, [first]);
  if (!l.length) return null;
  return html`<div ref=${row} class=${cx('pins', l.length === 1 && 'one')} role="group" aria-label=${L('Pinned', 'Pripeto')} lang=${SL ? 'sl' : 'en'}>${l.map(
    (p) => {
      const [t, part] = state(p);
      return html`<button class="pin" key=${p.id} onClick=${() => openSheet(Pin, { id: p.id })}><span class="e" aria-hidden="true">${emoji(p)}</span><span><b>${p.t}</b><small>${t}</small>${part !== undefined && html`<i class="meter"><i style=${`width:${Math.min(100, part * 100)}%`}></i></i>`}</span></button>`;
    },
  )}</div>`;
}
export const PinButton = ({ g }) =>
  html`<button class="pinadd" aria-label=${L('Pin something on top', 'Pripni na vrh')} onClick=${() => openSheet(NewPin, { g: g.id })}>📌<${Icon} n="plus" size=${16} /></button>`;

// ---------- making one
export function NewPin({ g }) {
  return html`<${Sheet} title=${L('Pin on top of the chat', 'Pripni na vrh klepeta')}><div class="stack tight" lang=${SL ? 'sl' : 'en'}>${Object.entries(
    KINDS,
  ).map(
    ([k, x]) =>
      html`<button class="card soft person full" key=${k} onClick=${() => {
        closeSheet();
        openSheet(PinForm, { g, pin: k });
      }}><span class="pine" aria-hidden="true">${x.e}</span><span><b>${x.n}</b><small>${x.sub}</small></span></button>`,
  )}</div><//>`;
}
function PinForm({ g, pin, id }) {
  const old = id ? D.plans.get(id) : null,
    k = KINDS[pin],
    had = old?.l?.length || 0,
    [t, setT] = useState(old?.t || ''),
    [n, setN] = useState(old?.n ? num(old.n) : ''),
    [unit, setUnit] = useState(old?.unit || 'kg'),
    [eur, setEur] = useState(old?.eur ? num(old.eur) : ''),
    [on, setOn] = useState(old?.on || ''),
    [why, setWhy] = useState(old?.why || ''),
    [l, setL] = useState(old?.l ? [...old.l, ''] : ['', '', '']),
    opts = l.map((x) => x.trim()),
    full = opts.filter(Boolean),
    has = pin === 'poll' || pin === 'bring',
    // answers point at a line by its number, so lines that were there stay where they are
    ok =
      t.trim() &&
      (pin !== 'box' || read(n)) &&
      (!has || (full.length >= (pin === 'poll' ? 2 : 1) && opts.slice(0, had).every(Boolean))) &&
      (pin !== 'count' || on) &&
      (pin !== 'note' || why.trim());
  const type = (i, v) => {
    const x = l.map((y, j) => (j === i ? v : y));
    if (x.at(-1).trim() && x.length < 12) x.push('');
    setL(x);
  };
  const save = () => {
    const part = {
      t: t.trim(),
      why: why.trim(),
      on: on || null,
      ...(pin === 'box' && { n: read(n), unit, eur: read(eur) }),
      ...(has && { l: full }),
    };
    if (id) patch('plans', id, part);
    else {
      const demo = isDemo(g),
        pid = newId(demo);
      put('plans', pid, { by: me(), at: Date.now(), g, pin, ...part, ...(demo && { demo: true }) });
      const p = { ...part, pin };
      say(
        g,
        `${emoji(p)} ${p.t}${
          pin === 'box'
            ? L(`, ${much(p.n, unit)}. Who wants some?`, `, ${much(p.n, unit)}. Kdo bi kaj?`)
            : pin === 'poll'
              ? L(' Vote on top.', ' Glasuj zgoraj.')
              : pin === 'bring'
                ? L(': who brings what?', ': kdo kaj prinese?')
                : pin === 'count'
                  ? `: ${date(on)}`
                  : ''
        }`,
        { quiet: 1 },
      );
      if (demo && pin === 'box') play(pid, g);
    }
    blip('win');
    closeSheet();
    toast(id ? L('Changed', 'Spremenjeno') : L('Pinned on top', 'Pripeto na vrh'));
  };
  return html`<${Sheet} title=${`${k.e} ${k.n}`} tall><div class="stack" lang=${SL ? 'sl' : 'en'}>
    <div><label for="pint">${k.what}</label><input id="pint" class="fld" maxlength="40" placeholder=${k.eg} value=${t} onInput=${(e) => setT(e.target.value)} /></div>
    ${
      pin === 'box' &&
      html`<div class="row"><div style="flex:1 1 7rem"><label for="pinn">${L('How much is there?', 'Koliko je tega?')}</label><input id="pinn" class="fld" inputmode="decimal" maxlength="8" placeholder="10" value=${n} onInput=${(e) => setN(e.target.value)} /></div><div style="flex:1 1 7rem"><label for="pinu">${L('Of what?', 'Enota')}</label><select id="pinu" class="fld" value=${unit} onChange=${(e) => setUnit(e.target.value)}>${Object.entries(
        { kg: 'kg', l: L('litres', 'litri'), pc: L('pieces', 'kosi'), box: L('boxes', 'zaboji') },
      ).map(([v, x]) => html`<option value=${v} selected=${v === unit}>${x}</option>`)}</select></div></div>
      <div class="row"><div style="flex:1 1 7rem"><label for="pine">${L(`Euros per ${UNIT1[unit]}, or empty`, `Cena v € za ${UNIT1[unit]}, lahko prazno`)}</label><input id="pine" class="fld" inputmode="decimal" maxlength="8" placeholder=${num(1.5)} value=${eur} onInput=${(e) => setEur(e.target.value)} /></div><div style="flex:1 1 7rem"><label for="pind">${L('Order until, or empty', 'Naroči do, lahko prazno')}</label><input id="pind" class="fld" type="date" min=${dkey()} value=${on} onInput=${(e) => setOn(e.target.value)} /></div></div>`
    }
    ${has && html`<div class="stack tight"><b>${pin === 'poll' ? L('Answers to pick from', 'Možni odgovori') : L('What do we need?', 'Kaj potrebujemo?')}</b>${l.map((x, i) => html`<input class="fld" key=${i} maxlength="40" aria-label=${`${i + 1}`} placeholder=${i < 2 ? (pin === 'poll' ? [L('Friday', 'Petek'), L('Saturday', 'Sobota')] : [L('Chips', 'Čips'), L('Drinks', 'Pijača')])[i] : L('One more', 'Še kaj')} value=${x} onInput=${(e) => type(i, e.target.value)} />`)}</div>`}
    ${pin === 'count' && html`<div><label for="pind">${L('Which day?', 'Kateri dan?')}</label><input id="pind" class="fld" type="date" min=${dkey()} value=${on} onInput=${(e) => setOn(e.target.value)} /></div>`}
    ${(pin === 'box' || pin === 'note') && html`<div><label for="pinw">${pin === 'note' ? L('What should everybody know?', 'Kaj naj vsi vedo?') : L('Where and when do they get it? Or empty', 'Kje in kdaj je prevzem? Lahko prazno')}</label><textarea id="pinw" class="fld" rows="2" maxlength="300" value=${why} onInput=${(e) => setWhy(e.target.value)}></textarea></div>`}
    <button class="go" disabled=${!ok} onClick=${save}>${id ? L('Save', 'Shrani') : L('Pin it', 'Pripni')}</button></div><//>`;
}
const UNIT1 = { kg: 'kg', l: L('litre', 'liter'), pc: L('piece', 'kos'), box: L('box', 'zaboj') };
// sample friends take something too
const play = (id, g) =>
  G(g)
    .m.filter((u) => u !== me())
    .slice(0, 2)
    .forEach((u, i) =>
      setTimeout(
        () => {
          const p = D.plans.get(id);
          if (!p || p.off) return;
          const q = Math.min(order({ ...p, id }).left, Math.max(1, Math.round(p.n * 0.3)));
          if (q > 0) patch('rsvps', u, { demo: true, r: { [id]: { s: 'in', q, at: Date.now() } } });
        },
        1500 + i * 1200,
      ),
    );

// ---------- one of them, opened
function Pin({ id }) {
  const p = pinsOf().find((x) => x.id === id);
  if (!p) return html`<${Sheet} title=${L('Pinned', 'Pripeto')}><p>${L("This isn't pinned any more.", 'To ni več pripeto.')}</p><//>`;
  const mine = p.by === me() || (isDemo(id) && p.by === 'demo.me'),
    View = { box: Box, poll: Lines, bring: Lines }[p.pin];
  return html`<${Sheet} title=${`${emoji(p)} ${p.t}`} tall><div class="stack" lang=${SL ? 'sl' : 'en'}>
    ${p.pin === 'count' && html`<div class="card soft"><h2>${until(p.on)}</h2><p>${date(p.on)}</p></div>`}
    ${p.pin === 'note' && html`<p class="msgtext">${p.why}</p>`}
    ${View && html`<${View} p=${p} mine=${mine} />`}
    <small>${L('Pinned by', 'Pripel/a:')} ${mine ? L('you', 'ti') : nameOf(p.by)}</small>
    ${
      mine &&
      html`<div class="row"><button class="soft" onClick=${() => openSheet(PinForm, { g: p.g, pin: p.pin, id })}>${L('Change', 'Spremeni')}</button><button class="soft" onClick=${() =>
        confirmSheet({
          title: L('Take it down?', 'Odstranim?'),
          text: L('It disappears for everybody in the chat, with all the answers.', 'Izgine za vse v klepetu, skupaj z odgovori.'),
          yes: L('Take it down', 'Odstrani'),
          onYes: () => {
            dropPlan(p);
            closeAll();
          },
        })}>${L('Take it down', 'Odstrani')}</button></div>`
    }</div><//>`;
}

function Box({ p, mine }) {
  const o = order(p),
    had = pinAns(p.id, me())?.q || 0,
    max = round(o.left + (o.l.find((x) => x.u === me())?.ok || 0)),
    [v, set] = useState(num(had || Math.min(1, max))),
    [n, setN] = useState(''),
    [q, setQ] = useState(''),
    want = read(v),
    shut = closed(p),
    price = (x) => (p.eur ? `, ${money(x * p.eur)}` : '');
  const full = (add) => {
    if (o.full || round(o.left - add) > 0) return blip('ok');
    blip('win');
    confetti();
    say(p.g, `${emoji(p)} ${p.t}: ${L(`all ${much(p.n, p.unit)} are taken!`, `vse je oddano (${much(p.n, p.unit)})!`)}`, { quiet: 1 });
  };
  const enough = (x, m) =>
    x <= m || (toast(m > 0 ? L(`Only ${much(m, p.unit)} left`, `Na voljo je še ${much(m, p.unit)}`) : L('All taken', 'Vse oddano')), false);
  const take = (x) => {
    if (!enough(x, max)) return;
    answerPin(p.id, { q: x });
    full(x - had);
    toast(x ? L(`You take ${much(x, p.unit)}`, `Vzameš ${much(x, p.unit)}`) : L('Taken off the list', 'Odjavljeno'));
  };
  const add = () => {
    const x = read(q);
    if (!enough(x, o.left)) return;
    patch('plans', p.id, { x: [...(p.x || []), { i: rid(6), n: n.trim(), q: x, at: Date.now() }] });
    full(x);
    setN('');
    setQ('');
  };
  const key = (x) => x.u || '~' + x.i,
    name = (x) => x.n || (x.u === me() ? L('You', 'Ti') : nameOf(x.u));
  const drop = (i) => patch('plans', p.id, { x: p.x.filter((x) => x.i !== i) });
  const step = (d) => set(num(Math.max(0, Math.min(max, round((read(v) || 0) + d)))));
  return html`<div class="card soft stack tight"><div class="between"><h2>${much(o.got, p.unit)} <small>${L('of', 'od')} ${num(p.n)}</small></h2><b>${o.full ? L('All taken', 'Vse oddano') : L(`${much(o.left, p.unit)} left`, `Še ${much(o.left, p.unit)}`)}</b></div><div class="meter" role="img" aria-label=${L(`${num(o.got)} of ${num(p.n)} taken`, `${num(o.got)} od ${num(p.n)} oddano`)}><i style=${`width:${Math.min(100, (o.got / p.n) * 100)}%`}></i></div>${p.eur > 0 && html`<p>${money(p.eur)} ${L('per', 'na')} ${UNIT1[p.unit]}</p>`}${p.on && html`<p>${shut ? L('Closed since', 'Zaprto od') : L('Order until', 'Naroči do')} ${date(p.on)}</p>`}${p.why && html`<p class="msgtext">${p.why}</p>`}</div>
    ${
      !shut &&
      (max > 0 || had > 0) &&
      html`<div class="stack tight"><label for="pinq">${had ? L('You take', 'Ti vzameš') : L('How much do you want?', 'Koliko bi ti?')}</label><div class="stepper"><button class="soft" aria-label=${L('Less', 'Manj')} onClick=${() => step(-1)}>−</button><input id="pinq" class="fld" inputmode="decimal" maxlength="8" value=${v} onInput=${(e) => set(e.target.value)} /><b>${UNIT[p.unit]}</b><button class="soft" aria-label=${L('More', 'Več')} onClick=${() => step(1)}>+</button></div>
      <button class="go" disabled=${!want || want === had} onClick=${() => take(want)}>${L("I'll take", 'Vzamem')} ${want ? much(want, p.unit) + price(want) : ''}</button>${had > 0 && html`<button class="soft" onClick=${() => take(0)}>${L('Nothing for me after all', 'Ne bom nič, odjavi me')}</button>`}</div>`
    }
    <div>${!o.l.length && html`<p>${L('Nobody yet. Be the first.', 'Še nihče. Bodi prvi.')}</p>`}${o.l.map((x) => html`<div class="person full pinrow" key=${key(x)}>${x.u ? html`<${Avatar} p=${V(x.u)} size=${44} />` : html`<span class="pinp" aria-hidden="true">${x.n.slice(0, 1).toUpperCase()}</span>`}<span><b>${name(x)}</b><small>${much(x.q, p.unit)}${price(x.q)}${x.ok < x.q ? L(`. ${much(round(x.q - x.ok), p.unit)} too late`, `. ${much(round(x.q - x.ok), p.unit)} prepozno`) : ''}</small></span>${mine ? html`<button class="chip" aria-pressed=${String(!!p.paid?.[key(x)])} onClick=${() => patch('plans', p.id, { paid: { [key(x)]: !p.paid?.[key(x)] } })}>${L('Paid', 'Plačano')}</button>` : p.paid?.[key(x)] && html`<small>${L('Paid', 'Plačano')}</small>`}${mine && x.n && html`<button class="ico" aria-label=${`${L('Remove', 'Odstrani')} ${x.n}`} onClick=${() => drop(x.i)}><${Icon} n="close" size=${20} /></button>`}</div>`)}</div>
    ${
      mine &&
      html`${!o.full && html`<div class="card soft stack tight"><b>${L("Somebody who doesn't have Life", 'Nekdo, ki nima Life')}</b><div class="row"><input class="fld" style="flex:2 1 7rem" maxlength="24" aria-label=${L('Name', 'Ime')} placeholder=${L('Name', 'Ime')} value=${n} onInput=${(e) => setN(e.target.value)} /><input class="fld" style="flex:1 1 4rem" inputmode="decimal" maxlength="8" aria-label=${UNIT[p.unit]} placeholder=${UNIT[p.unit]} value=${q} onInput=${(e) => setQ(e.target.value)} /></div><button style="background:var(--card)" disabled=${!n.trim() || !read(q)} onClick=${add}>${L('Add', 'Dodaj')}</button></div>`}${
        o.l.length > 0 &&
        html`<button class="soft" onClick=${() => copyText([`${p.t}, ${much(o.got, p.unit)}`, ...o.l.map((x) => `${x.n || nameOf(x.u)}: ${much(x.ok, p.unit)}${price(x.ok)}`)].join('\n'), L('List copied', 'Seznam kopiran'))}>${L('Copy the list', 'Kopiraj seznam')}</button>`
      }`
    }`;
}
// a vote, or who brings what: tap the lines that are yours
function Lines({ p }) {
  const l = pinAns(p.id, me())?.l || [],
    all = Math.max(1, members(p).length);
  return html`<p>${p.pin === 'poll' ? L('Tap everything that works for you.', 'Tapni vse, kar ti ustreza.') : L('Tap what you bring.', 'Tapni, kar prineseš.')}</p><div class="stack tight">${p.l.map(
    (t, i) => {
      const w = votes(p, i);
      return html`<button class="line" key=${i} aria-pressed=${String(l.includes(i))} onClick=${() => {
        blip();
        answerPin(p.id, { l: l.includes(i) ? l.filter((x) => x !== i) : [...l, i] });
      }}>${p.pin === 'poll' && html`<i style=${`width:${(w.length / all) * 100}%`}></i>`}<span><b>${t}</b>${w.length > 0 && html`<small>${w.map((u) => (u === me() ? L('You', 'Ti') : nameOf(u))).join(', ')}</small>`}</span>${w.length > 0 && html`<${Faces} ps=${w.map(V)} size=${30} max=${3} />`}</button>`;
    },
  )}</div>`;
}
export const openPin = (id) => openSheet(Pin, { id });
export const pinLine = (p) => `${emoji(p)} ${p.t}`;
