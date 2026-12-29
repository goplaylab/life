// Plan: my week, three groups on one evening, routines, one plan with its empty chairs.
import {
  html,
  useState,
  cx,
  hm,
  dkey,
  addDays,
  dow,
  dayName,
  atTime,
  nowMin,
  DAY,
  LONG,
  list,
  plural,
  ui,
  go,
  openSheet,
  closeSheet,
  closeAll,
  Sheet,
  Toggle,
  toast,
  blip,
  confetti,
  confirmSheet,
  cut,
  shuffle,
} from './lib.js';
import { Icon, Avatar, Face, Faces, FaceAt } from './art.js';
import { D, patch } from './store.js';
import {
  me,
  P,
  V,
  G,
  nameOf,
  plansMine,
  members,
  rsvp,
  answer,
  coming,
  missing,
  week,
  onDay,
  over,
  clash,
  sortOut,
  sameFolk,
  lineFor,
  sendAnswers,
  makePlan,
  dropPlan,
  fun,
  setFun,
  myGroups,
  groupName,
  dayOf,
  isDemo,
  others,
  wishes,
  wishYear,
  addWish,
  meToo,
  editWish,
} from './model.js';
import { samplesOn } from './store.js';
import { INTS, DREAMS } from './data.js';
import { openChat, PickFriends, Today } from './chat.js';
import { Nudge, openPerson } from './friends.js';

export const openPlan = (id) => openSheet(PlanSheet, { id });
export function Plan() {
  const days = week(),
    ps = plansMine(),
    c = clash(),
    one = ps.filter((p) => !p.rep && !over(p) && days.includes(p.d)).find((p) => missing(p).length === 1),
    who = one && missing(one)[0],
    g = fun(),
    rated = Object.values(g)
      .filter((x) => x.g && x.r)
      .slice(-5);
  const late = ps.filter(
    (p) => !p.rep && over(p) && atTime(p.d, p.b) > Date.now() - 3 * 864e5 && ['in', 'short'].includes(rsvp(p.id, me())) && !g[p.id]?.r,
  )[0];
  return html`<div class="stack">
    ${late && html`<${Rate} p=${late} />`}
    ${c && html`<${Clash} c=${c} />`}
    ${one && !(c && who === me()) && html`<button class=${cx('card', who === me() && 'redcard')} style="display:block;text-align:left" onClick=${() => openPlan(one.id)}><h2>${who === me() ? 'Only you are missing' : `Only ${nameOf(who)} is missing`}</h2><p>${one.t}, ${dayName(one.d).replace(/^To/, 'to')} at ${hm(one.a)}</p><${Table} p=${one} /></button>`}
    <div class="card"><div class="between"><h2>My week</h2><button class="soft mini withicon" onClick=${() => openSheet(NewPlan)}><${Icon} n="plus" size=${20} /> Plan</button></div>
      ${days.map((d, i) => {
        const l = ps.filter((p) => onDay(p, d)).map((p) => ({ p, a: p.a, k: 'plan' })),
          m = i
            ? []
            : myGroups()
                .filter((x) => dayOf(x.id)?.plan)
                .map((x) => ({ x, plan: dayOf(x.id).plan, a: dayOf(x.id).plan.at, k: 'mission' }));
        const all = [...l, ...m].sort((x, y) => x.a - y.a);
        return html`<div class="day" key=${d}><b>${i ? DAY[dow(d)] : 'Today'}<small>${+d.slice(8)}.${+d.slice(5, 7)}.</small></b><div class="items">${all.map((e) => (e.k === 'mission' ? html`<button class="ev mis" key=${e.x.id} onClick=${() => openSheet(Today, { id: e.x.id })}><time>${hm(e.a)}</time><span>${e.plan.t}</span><${Faces} ps=${others(e.x).map(V)} size=${24} max=${3} /></button>` : html`<${Ev} key=${e.p.id} p=${e.p} />`))}${!all.length && html`<span class="free0">Free</span>`}</div></div>`;
      })}</div>
    <div class="row"><button class="soft withicon" onClick=${() => openSheet(NewPlan)}><${Icon} n="plan" size=${22} /> New plan</button><button class="soft withicon" onClick=${() => openSheet(NewPlan, { weekly: true })}><${Icon} n="repeat" size=${22} /> New routine</button></div>
    <${Year} />
    ${
      rated.length > 0
        ? html`<div class="card stack tight"><h2>${rated.reduce((s, x) => s + x.r - x.g, 0) > 0 ? 'You guess too low' : 'Guess and reality'}</h2><p>Only you see this. Blue is how fun you thought it would be, red is how fun it was.</p><${FunBars} l=${rated.map((x) => [x.t, x.g, x.r])} /></div>`
        : samplesOn() &&
          html`<div class="card stack tight"><h2>Tilen always guesses too low</h2><p>Blue is how fun he thought it would be, red is how fun it was. Rate your own plans and your chart shows up here.</p><${FunBars} l=${[
            ['Night walk', 3, 7],
            ['Bowling', 4, 8],
            ['Hide and seek', 4, 9],
          ]} /></div>`
    }
  </div>`;
}
const FunBars = ({ l }) =>
  html`<div class="bars">${l.map(([n, g, r]) => html`<div class="bar" key=${n}><span>${n}</span><i style=${`width:${g * 10}%`}>${g}</i><i class="r" style=${`width:${r * 10}%`}>${r}</i></div>`)}</div>`;
function Ev({ p }) {
  const r = rsvp(p.id, me()),
    hot = r === 'in' || r === 'short' || r === 'home',
    ps = members(p).filter((u) => u !== me());
  return html`<button class=${cx('ev', !p.rep && hot && 'hot', !p.rep && !r && 'wait')} onClick=${() => openPlan(p.id)}><time>${hm(p.a)}</time><span>${p.t}${r === 'no' ? ' (not going)' : ''}</span>${p.rep && html`<${Icon} n="repeat" size=${18} />`}${ps.length > 0 && html`<${Faces} ps=${ps.map(V)} size=${24} max=${3} />`}</button>`;
}

// ---------- something to look forward to: what friends want to do together this year
function Year() {
  const l = wishes(),
    y = String(wishYear()),
    [all, setAll] = useState(false),
    did = l.filter((x) => x.done).length;
  return html`<div class="card stack tight"><div class="between"><h2 class="yr" aria-label=${`${y}, together`}>${[...y].map((n) => (n === '0' ? html`<${Face} av=${{ c: 0, e: 'dot', m: 'smile', t: 'none' }} size=${54} />` : n))}<span>together</span></h2><button class="soft mini withicon" onClick=${() => openSheet(NewWish)}><${Icon} n="plus" size=${20} /> Idea</button></div>
    <p>${l.length ? `${did ? `${did} of ${l.length} done. ` : ''}Tap the ones you want too.` : 'What do you want to do with your people? Start the list, your friends see it.'}</p>
    <div>${l.slice(0, all ? 99 : 5).map((x) => {
      const mine = x.u === me(),
        on = !!x.want[me()];
      return html`<div class=${cx('person wish', x.done && 'did')} key=${x.i}><button onClick=${() => openSheet(Wish, { i: x.i })}><span><b>${x.t}</b><small>${x.done ? 'You did it' : `${mine ? 'Your idea' : `${nameOf(x.u)}'s idea`}${x.all.length > 1 ? `, ${plural(x.all.length, 'person', 'people')} want it` : ''}`}</small></span></button>${
        x.done
          ? html`<${Icon} n="check" />`
          : mine
            ? html`<${Faces} ps=${x.all.map(V)} size=${30} max=${3} />`
            : html`<button class=${on ? 'go mini' : 'soft mini'} aria-pressed=${String(on)} onClick=${() => {
                meToo(x);
                if (!on) confetti(18);
              }}>Me too</button>`
      }</div>`;
    })}</div>
    ${l.length > 5 && !all && html`<button class="soft mini" onClick=${() => setAll(true)}>Show all ${l.length}</button>`}</div>`;
}
function Wish({ i }) {
  const x = wishes().find((w) => w.i === i);
  if (!x) return null;
  const mine = x.u === me(),
    on = !!x.want[me()],
    folk = x.all.filter((u) => u !== me());
  return html`<${Sheet} title=${x.t}><p>${mine ? 'Your idea' : `${nameOf(x.u)}'s idea`} for ${x.y}. ${folk.length ? `${list(x.all.map((u) => (u === me() ? 'you' : nameOf(u))))} ${x.all.length > 1 ? 'want' : 'wants'} to do it.` : 'Nobody said "me too" yet, so tell them about it.'}</p>
    <div class="who">${x.all.map((u) => html`<button key=${u} onClick=${() => u !== me() && openPerson(u)}><${Avatar} p=${V(u)} size=${52} /><b>${nameOf(u)}</b></button>`)}</div>
    ${!mine && html`<button class=${on ? 'soft' : 'go'} aria-pressed=${String(on)} onClick=${() => meToo(x)}>${on ? "I don't want it any more" : 'Me too'}</button>`}
    ${(mine || on) && !x.done && html`<button class="go withicon" onClick=${() => openSheet(NewPlan, { title: cut(x.t, 40), who: folk })}><${Icon} n="plan" size=${22} /> Pick a day for it</button>`}
    ${
      mine &&
      html`<div class="row"><button class="soft" onClick=${() => {
        editWish(x, { done: x.done ? 0 : Date.now() });
        if (x.done) return;
        closeAll();
        confetti();
        blip('win');
        toast('You really did it!', [
          'Add a photo',
          () => {
            ui.compose = {};
            go('moments');
          },
        ]);
      }}>${x.done ? 'Not done yet' : 'We did it'}</button><button class="soft" onClick=${() => {
        editWish(x, null);
        closeSheet();
      }}>Remove</button></div>`
    }<//>`;
}
function NewWish() {
  const [t, set] = useState(''),
    [ideas] = useState(() => shuffle(DREAMS).slice(0, 5)),
    save = (e) => {
      e?.preventDefault();
      if (!t.trim()) return;
      addWish(t.trim());
      blip('win');
      closeSheet();
      toast("It's on the list");
    };
  return html`<${Sheet} title=${`${wishYear()}, together`}><form class="stack" onSubmit=${save}><div><label for="wi">What do you want to do with your friends?</label><input id="wi" class="fld" maxlength="60" placeholder="Sleep under the stars" autocomplete="off" value=${t} onInput=${(e) => set(e.target.value)} /><div class="chips" style="margin-top:.6rem">${ideas.map((k) => html`<button type="button" class="chip" key=${k} onClick=${() => set(k)}>${k}</button>`)}</div></div><button class="go" disabled=${!t.trim()}>Put it on the list</button><p><small>All your friends see it and can say "me too".</small></p></form><//>`;
}

// ---------- several groups, one evening
function Clash({ c }) {
  const same = sameFolk(c.l),
    [top, setTop] = useState(null),
    [merge, setMerge] = useState(false),
    [cap, setCap] = useState(Math.min(3, c.l.length)),
    I = sortOut(c, { top, merge: merge && same ? [same.a, same.b] : null, cap }),
    out = I.filter((p) => p.on === null).length,
    day = LONG[dow(c.d)];
  return html`<div class="card stack tight"><h2>${plural(c.l.length, 'group')} want ${dayName(c.d) === 'Today' ? 'today' : day}. ${out ? `${out} waits till next week.` : 'Everyone gets a night.'}</h2>
    ${I.map(
      (p, i) =>
        html`<div class="sorted" key=${p.id}><div class="between"><b>${p.with ? `${G(p.g)?.t} + ${G(p.with.g)?.t}` : p.g ? groupName(G(p.g)) : p.t}</b><span class="tag">${p.on === null ? 'next week' : `${DAY[dow(p.on)]} ${hm(p.a)}`}</span></div><small>${p.t}. ${top === p.id ? 'You put them first.' : p.with ? `${list(same.who.map((u) => nameOf(u)))} ${same.who.length > 1 ? 'are' : 'is'} in both, so it's one big night.` : p.only ? `${p.last === null ? 'Your first plan here' : `${plural(p.last, 'day')} since you met`}, and only you are missing.` : p.last === null ? 'Your first plan here.' : `You met ${plural(p.last, 'day')} ago.`}${p.on !== c.d ? ` They read: "${lineFor(p)}"` : ''}</small>${
          i > 0 &&
          top !== p.id &&
          html`<div><button class="soft mini" onClick=${() => {
            blip();
            setTop(p.id);
          }}>Put them first</button></div>`
        }</div>`,
    )}
    ${
      same &&
      html`<button class="soft" aria-pressed=${String(merge)} onClick=${() => {
        blip();
        setMerge(!merge);
        setTop(null);
      }}>${merge ? 'Split the groups again' : `Merge ${G(D.plans.get(same.b)?.g)?.t} and ${G(D.plans.get(same.a)?.g)?.t}`}</button>`
    }
    <div><div class="between"><label for="cap">Nights out I can handle</label><b>${cap}</b></div><input id="cap" type="range" min="1" max="5" value=${cap} onInput=${(e) => setCap(+e.target.value)} /></div>
    <button class="go" onClick=${() => sendAnswers(I, c)}>Send these answers</button></div>`;
}

// ---------- the table: one chair per person, empty ones are dashed
export function Table({ p, size = 18 }) {
  const m = members(p).slice(0, 10),
    n = m.length,
    C = m.map((u, i) => {
      const a = -1.57 + (i * 6.283) / n;
      return [160 + Math.cos(a) * 118, 122 + Math.sin(a) * 84];
    });
  return html`<svg class="tableart" viewBox="0 -10 320 272" role="img" aria-label=${`${coming(p).length} of ${n} are coming`}>${m.map((u, i) => {
    const s = rsvp(p.id, u),
      [x, y] = C[i];
    return s && s !== 'no'
      ? html`<rect x=${x - 27} y=${y - 27} width="54" height="54" rx="15" fill="var(--soft)" />`
      : html`<rect x=${x - 25} y=${y - 25} width="50" height="50" rx="14" fill="none" stroke=${s === 'no' ? 'var(--line)' : 'var(--miss, var(--red))'} stroke-width="4" stroke-dasharray="8 7" />`;
  })}
    <ellipse cx="160" cy="130" rx="86" ry="52" fill="#7a3d22" /><ellipse cx="160" cy="122" rx="86" ry="52" fill="#c97a48" /><ellipse cx="160" cy="119" rx="75" ry="43" fill="#d98a55" />${C.map(
      ([x, y]) => {
        const px = 160 + (x - 160) * 0.46,
          py = 119 + (y - 122) * 0.34;
        return html`<ellipse cx=${px} cy=${py} rx="13" ry="10" fill="#fffaf0" /><ellipse cx=${px} cy=${py - 1} rx="8" ry="5.500" fill="#e5502f" />`;
      },
    )}
    ${m.map((u, i) => {
      const s = rsvp(p.id, u),
        [x, y] = C[i];
      return html`${s && s !== 'no' && html`<${FaceAt} p=${V(u)} x=${x} y=${y} r=${size} ring="" />`}<text x=${x} y=${y + (y < 60 ? -31 : 41)} text-anchor="middle" font-size="14" fill="currentColor">${nameOf(u)}</text>`;
    })}</svg>`;
}
export function PlanSheet({ id }) {
  const p0 = D.plans.get(id),
    [as, setAs] = useState(null);
  if (!p0) return null;
  const p = { ...p0, id },
    r = rsvp(id, me()),
    mis = missing(p).filter((u) => u !== me()),
    mine = p.by === me(),
    past = over(p),
    f = fun()[id],
    g = p.g && G(p.g),
    only = mis.length === 1 && !p.rep ? mis[0] : null;
  if (as)
    return html`<${Sheet} title=${`What ${P(as).n} sees`} tall><${Invite} p=${p} who=${as} onPick=${(s) => {
      patch('rsvps', as, { demo: true, r: { [id]: { s, at: Date.now() } } });
      setAs(null);
      if (s !== 'no') {
        confetti();
        blip('win');
      }
    }} /><button class="soft" onClick=${() => setAs(null)}>Back to your phone</button><//>`;
  return html`<${Sheet} title=${p.t} tall><p>${p.rep ? `Every ${list(p.rep.map((d) => LONG[d]))}` : dayName(p.d)}, ${hm(p.a)} to ${hm(p.b)}${p.place ? `. ${p.place}` : ''}${g ? `. ${groupName(g)}` : ''}.</p>
    <${Table} p=${p} />
    ${
      !p.rep &&
      !past &&
      html`<${Invite} p=${p} who=${me()} r=${r} onPick=${(s) => {
        answer(id, s);
        blip(s === 'no' ? 'pop' : 'win');
        if (s !== 'no') {
          if (!missing(p).length) confetti();
          toast({ in: "You're in", short: '20 minutes. See you there', home: 'They know they can come to you' }[s]);
        } else toast('Okay. No streak lost, no hard feelings.');
      }} />`
    }
    ${past && ['in', 'short', 'home'].includes(r) && html`<${Rate} p=${p} flat=${true} />`}
    ${only && !past && html`<div class="card redcard stack tight"><h2>Only ${nameOf(only)} is missing</h2><p>Tell ${nameOf(only)} yourselves. It works better than a notification.</p><div class="row"><button style="background:var(--card);color:var(--ink)" onClick=${() => openSheet(Nudge, { id: only, plan: p })}>Say "we need you"</button>${isDemo(only) && html`<button class="line" onClick=${() => setAs(only)}>See ${nameOf(only)}'s phone</button>`}</div></div>`}
    ${!only && mis.length > 0 && !p.rep && !past && html`<div class="stack tight"><b>No answer yet</b><div class="chips">${mis.map((u) => html`<button class="chip" key=${u} onClick=${() => openSheet(Nudge, { id: u, plan: p })}><${Avatar} p=${V(u)} size=${28} />${nameOf(u)}</button>`)}</div></div>`}
    ${
      members(p).some((u) => u !== me() && ['short', 'home'].includes(rsvp(id, u))) &&
      html`<div>${members(p)
        .filter((u) => u !== me() && ['short', 'home'].includes(rsvp(id, u)))
        .map(
          (u) => html`<p key=${u}><b>${nameOf(u)}:</b> ${rsvp(id, u) === 'short' ? 'coming for 20 minutes' : 'would love it if you came over'}</p>`,
        )}</div>`
    }
    <div class="row">${g && html`<button class="soft" onClick=${() => openChat(p.g)}>Open chat</button>`}${
      mine
        ? html`<button class="soft" onClick=${() =>
            confirmSheet({
              title: p.rep ? 'End this routine?' : 'Cancel this plan?',
              text: p.rep ? 'It disappears from every week.' : 'It disappears for everyone.',
              yes: p.rep ? 'End routine' : 'Cancel plan',
              onYes: () => {
                dropPlan(p);
                closeAll();
              },
            })}>${p.rep ? 'End routine' : 'Cancel plan'}</button>`
        : p.hang &&
          html`<button class="soft" onClick=${() => {
            dropPlan(p);
            closeAll();
          }}>Leave plan</button>`
    }</div>${f?.g && !past && html`<small>Your guess: ${f.g} out of 10. After the plan you rate how it really was.</small>`}<//>`;
}
function Invite({ p, who, r, onPick }) {
  const self = who === me(),
    alone = missing(p).length === 1 && missing(p)[0] === who,
    [g, setG] = useState(self ? fun()[p.id]?.g || 6 : 4),
    pickIt = (s) => {
      if (self && s !== 'no') setFun(p.id, { g });
      onPick(s);
    };
  return html`<div class=${cx('card stack tight', 'soft')}><h2>${alone ? (self ? 'Only you are missing' : "You're the only one missing") : r ? `Your answer: ${{ in: "I'm in", short: '20 minutes', home: 'come to me', no: 'not today' }[r]}` : 'Are you coming?'}</h2>
    <label for=${'guess' + who.slice(-4)}>How fun will it be? Your guess: ${g} out of 10</label><input type="range" id=${'guess' + who.slice(-4)} min="1" max="10" value=${g} onInput=${(e) => setG(+e.target.value)} />
    <div class="row"><button class="go" aria-pressed=${String(r === 'in')} onClick=${() => pickIt('in')}>I'm in</button><button style="background:var(--card)" aria-pressed=${String(r === 'short')} onClick=${() => pickIt('short')}>For 20 minutes</button></div><div class="row"><button style="background:var(--card)" onClick=${() => pickIt('home')}>Come to me instead</button><button style="background:var(--card)" onClick=${() => pickIt('no')}>Not today</button></div></div>`;
}
function Rate({ p, flat }) {
  const old = fun()[p.id],
    [r, set] = useState(old?.r || 7),
    done = () => {
      setFun(p.id, { r, g: old?.g || 5 });
      blip('win');
      toast(old?.g && r > old.g ? `You guessed ${old.g}, it was ${r}. Remember that next time.` : 'Saved, only for you');
    };
  return html`<div class=${cx('card stack tight', flat ? 'soft' : 'redcard')}><h2>How was ${p.t}?</h2>${old?.g && html`<p>You guessed ${old.g} out of 10.</p>`}<label for="rate">It was a ${r} out of 10</label><input id="rate" type="range" min="1" max="10" value=${r} onInput=${(e) => set(+e.target.value)} /><div class="row"><button class="go" onClick=${done}>Save</button><button style="background:var(--card);color:var(--ink)" onClick=${() => {
    done();
    closeAll();
    ui.compose = { g: p.g };
    go('moments');
  }}>Save and add a photo</button></div></div>`;
}

// ---------- new plan or routine
export function NewPlan({ weekly = false, title = '', who = null, group = '', where = '' }) {
  const gs = myGroups().filter((g) => !g.dm),
    days = week(),
    [t, setT] = useState(title),
    [w, setW] = useState(weekly),
    [g, setG] = useState(who ? '' : group || gs[0]?.id || ''),
    [m, setM] = useState(who || []),
    [d, setD] = useState(days[Math.min(1, days.length - 1)]),
    [rep, setRep] = useState([]),
    [a, setA] = useState('18:00'),
    [len, setLen] = useState(120),
    [place, setPlace] = useState(where);
  const ids = g ? G(g)?.m || [] : [me(), ...m],
    ideas = [...new Set(ids.flatMap((u) => P(u).a?.ints || []))]
      .map((k) => [k, ids.filter((u) => P(u).a?.ints?.includes(k)).length])
      .sort((x, y) => y[1] - x[1])
      .slice(0, 5),
    [hh, mm] = a.split(':').map(Number),
    ok = t.trim() && (g || m.length || w) && (w ? rep.length : d) && a;
  const save = () => {
    const A = hh * 60 + mm;
    if (!w && d === dkey() && A < nowMin()) return toast('That time is already over');
    const id = makePlan({
      t: t.trim(),
      g: g || null,
      ...(!g && { m: [me(), ...m] }),
      ...(w ? { rep: [...rep].sort() } : { d }),
      a: A,
      b: A + len,
      place: place.trim(),
    });
    blip('win');
    closeSheet();
    toast(w ? 'Locked in, every week' : 'Plan sent');
    if (!w) setTimeout(() => openPlan(id), 200);
  };
  return html`<${Sheet} title=${w ? 'New routine' : 'New plan'} tall><div><label for="pt">What?</label><input id="pt" class="fld" maxlength="40" placeholder=${w ? 'Gym' : 'Bowling'} value=${t} onInput=${(e) => setT(e.target.value)} />${ideas.length > 0 && html`<div class="chips" style="margin-top:.5rem">${ideas.map(([k, n]) => html`<button class="chip" key=${k} onClick=${() => setT(INTS[k])}><${Icon} n=${k} size=${18} />${INTS[k]}${n > 1 ? ` (${n} like it)` : ''}</button>`)}</div>`}</div>
    <div class="stack tight"><b>Who with?</b><div class="chips">${gs.map(
      (x) =>
        html`<button class="chip" key=${x.id} aria-pressed=${String(g === x.id)} onClick=${() => {
          setG(x.id);
          setM([]);
        }}><${Faces} ps=${others(x).map(V)} size=${24} max=${3} />${x.t}</button>`,
    )}<button class="chip" aria-pressed=${String(!g)} onClick=${() => setG('')}>Pick friends</button></div>${
      !g &&
      html`<${PickFriends} value=${m} onChange=${(v) => {
        const demo = v.some(isDemo);
        if (demo && v.some((i) => !isDemo(i))) return toast("Sample friends can't join real plans");
        setM(v);
      }} />`
    }</div>
    <${Toggle} on=${w} onChange=${setW} title="Every week" sub="A routine keeps its place in your week" />
    <div class="stack tight"><b>${w ? 'Which days?' : 'Which day?'}</b><div class="chips">${w ? DAY.map((n, i) => html`<button class="chip" key=${n} aria-pressed=${String(rep.includes(i))} onClick=${() => setRep(rep.includes(i) ? rep.filter((x) => x !== i) : [...rep, i])}>${n}</button>`) : [...days, ...(days.includes(d) ? [] : [d])].map((x) => html`<button class="chip" key=${x} aria-pressed=${String(d === x)} onClick=${() => setD(x)}>${dayName(x)}</button>`)}</div>${!w && html`<div><label for="pd">Or a later date</label><input id="pd" class="fld" type="date" min=${dkey()} max=${addDays(dkey(), 365)} value=${d} onInput=${(e) => e.target.value && setD(e.target.value)} /></div>`}</div>
    <div class="row"><div style="flex:1 1 8rem"><label for="pa">What time?</label><input id="pa" class="fld" type="time" value=${a} onInput=${(e) => setA(e.target.value)} /></div><div style="flex:1 1 8rem"><label for="pl">How long?</label><select id="pl" class="fld" value=${len} onChange=${(e) => setLen(+e.target.value)}>${[
      [60, '1 hour'],
      [90, '1.5 hours'],
      [120, '2 hours'],
      [180, '3 hours'],
      [300, '5 hours'],
    ].map(([v, n]) => html`<option value=${v} selected=${v === len}>${n}</option>`)}</select></div></div>
    <div><label for="pp">Where? You can leave this empty</label><input id="pp" class="fld" maxlength="60" placeholder="Bowling hall" value=${place} onInput=${(e) => setPlace(e.target.value)} /></div>
    <button class="go" disabled=${!ok} onClick=${save}>${w ? 'Lock it in' : 'Ask who is in'}</button><//>`;
}
