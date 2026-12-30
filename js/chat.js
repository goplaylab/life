// Chat: groups, the crown, Buddy's check-in, today's mission.
import {
  html,
  useState,
  useEffect,
  useRef,
  useLayoutEffect,
  cx,
  hm,
  clock,
  dkey,
  addDays,
  dayName,
  nowMin,
  list,
  plural,
  ui,
  bump,
  openSheet,
  closeSheet,
  closeAll,
  Sheet,
  toast,
  blip,
  confetti,
  confirmSheet,
  go,
  cut,
  copyText,
} from './lib.js';
import { Icon, Avatar, Faces, Face, City, FaceAt, BuddyFace, Img } from './art.js';
import { D, info, upload, patch } from './store.js';
import {
  me,
  P,
  V,
  G,
  nameOf,
  myGroups,
  others,
  groupName,
  msgs,
  unread,
  say,
  unsay,
  markSeen,
  st,
  checked,
  check,
  redo,
  word,
  dayOf,
  crownFor,
  setDay,
  pick,
  spotOf,
  friendsOf,
  makeGroup,
  isDemo,
  pref,
  setPref,
  heart,
  heartsOf,
} from './model.js';
import { CHECK, PICKS } from './data.js';
import { hear, realPlan, err, halt } from './buddy.js';
import { shrink } from './media.js';
import { openPerson, AddFriends } from './friends.js';
import { show } from './moments.js';
import { TopicBar, TopicField, GroupInvite, canInvite, topic } from './nearby.js';
import { Qr } from './settings.js';
import { Pins, PinButton } from './pins.js';

const bottom = () => {
  const m = document.getElementById('main');
  if (m) m.scrollTop = m.scrollHeight;
};
export const openChat = (id) => {
  closeAll();
  go('chat', id);
};

export function Chat() {
  const gs = myGroups(),
    g = gs.find((x) => x.id === ui.sub.chat) || (G(ui.sub.chat)?.m?.includes(me()) ? { ...G(ui.sub.chat), id: ui.sub.chat } : gs[0]);
  if (!g) {
    const fs = friendsOf(),
      n = fs.length;
    return html`<div class="empty">${n ? html`<${Faces} ps=${fs.map(V)} size=${84} max=${4} /><h2>Start your first chat</h2><p>${n < 4 ? list(fs.map((f) => P(f).n)) : `${n} friends`} ${n > 1 ? 'are' : 'is'} here. Make a group, and Buddy helps you pick when and where.</p><button class="go" onClick=${() => openSheet(NewGroup, { ids: n < 9 ? fs : [] })}>Make a group</button>` : html`<${Face} av=${{ c: 6, e: 'happy', m: 'smile', t: 'curls', h: 1 }} size=${120} /><h2>No group yet</h2><p>Add a few friends, then start a chat for all of you.</p>`}<button class=${n ? 'soft' : 'go'} onClick=${() => openSheet(AddFriends)}>Add friends</button>${!pref('samples') && !n && html`<button class="soft" onClick=${() => setPref('samples', true)}>Show sample friends</button>`}</div>`;
  }
  return html`<${Room} key=${g.id} g=${g} gs=${gs} />`;
}
// every chat with the last thing somebody said, the newest on top
export function AllChats() {
  const l = myGroups()
    .map((g) => ({ g, m: msgs(g.id).at(-1) }))
    .sort((a, b) => (b.m?.at || b.g.at) - (a.m?.at || a.g.at));
  return html`<${Sheet} title="All chats" tall><button class="go withicon" onClick=${() => {
    closeSheet();
    openSheet(NewGroup);
  }}><${Icon} n="plus" size=${22} /> New group</button><div>${l.map(({ g, m }) => html`<button class="person" key=${g.id} onClick=${() => openChat(g.id)}><${Faces} ps=${others(g).map(V)} size=${40} max=${2} /><span><b>${topic(g.n) ? topic(g.n).e + ' ' : ''}${groupName(g)}</b><small>${m ? cut(`${m.b ? 'Buddy' : nameOf(m.u)}: ${m.t || 'Photo'}`, 44) : 'Nothing yet'}</small></span>${unread(g.id) ? html`<i class="un" title="New messages"></i>` : ''}</button>`)}</div><//>`;
}
function Room({ g, gs }) {
  const l = msgs(g.id),
    n = l.length,
    think = ui.think?.g === g.id ? ui.think : null,
    typing = ui.typing?.g === g.id ? ui.typing.u : null,
    s = st(me()),
    box = useRef();
  useLayoutEffect(() => {
    bottom();
    const t = setTimeout(bottom, 60);
    return () => clearTimeout(t);
  }, [g.id, n, typing, think?.t, s?.q, dayOf(g.id)?.pick]);
  useEffect(() => {
    if (unread(g.id)) markSeen({ g: { [g.id]: Date.now() } });
  }, [g.id, n]);
  const pills = gs.some((x) => x.id === g.id) ? gs : [g, ...gs];
  return html`<div class="chat"><div class="chathead">
    <div class="pills" role="group" aria-label="Your groups">${gs.length > 1 && html`<button class="pill all" aria-label="All chats" onClick=${() => openSheet(AllChats)}><${Icon} n="list" size=${20} />All</button>`}${pills.map(
      (x) =>
        html`<button class="pill" key=${x.id} aria-pressed=${String(x.id === g.id)} onClick=${() => {
          ui.sub.chat = x.id;
          bump();
        }}><${Faces} ps=${others(x).map(V)} size=${30} max=${3} /><span>${topic(x.n) ? topic(x.n).e + ' ' : ''}${cut(groupName(x), 18)}</span>${x.id !== g.id && unread(x.id) ? html`<i class="un" title="New messages"></i>` : ''}</button>`,
    )}<button class="pill add" aria-label="New group" onClick=${() => openSheet(NewGroup)}><${Icon} n="plus" size=${22} /></button></div>
    ${!g.dm && html`<${TodayBar} g=${g} />`}<div class="pinline">${!g.dm && html`<${TopicBar} g=${g} />`}<${Pins} g=${g} /><${PinButton} g=${g} /></div></div>
    <div class="log" role="log" aria-label=${`Chat with ${groupName(g)}`} ref=${box}>
      ${g.demo && !g.dm && html`<p class="sep">Sample friends. They answer by themselves.</p>`}${!n && !g.demo && html`<p class="sep">Say something. Or plan something.</p>`}
      ${l.map((m, i) => html`<${Bubble} key=${m.i} m=${m} last=${l[i - 1]} next=${l[i + 1]} g=${g} />`)}
      ${typing && html`<div class="msg"><${Avatar} p=${V(typing)} size=${30} /><div class="bub dots" aria-label=${`${nameOf(typing)} is typing`}><i></i><i></i><i></i></div></div>`}
      ${think && html`<div class="msg bot"><${Avatar} p=${{ bot: 1, av: { c: 5 } }} size=${30} /><div class="bub">${think.t || html`<span class="dots" aria-label="Buddy is thinking"><i></i><i></i><i></i></span>`}${html`<div><button class="chip" style="margin-top:.4rem;color:var(--ink)" onClick=${halt}>Stop</button></div>`}</div></div>`}
      ${!g.dm && html`<${BuddyCard} g=${g} />`}
    </div><${Say} g=${g} /></div>`;
}
function Bubble({ m, last, next, g }) {
  const mine = m.u === me() && !m.b,
    day = dkey(new Date(m.at)),
    first = !last || last.u !== m.u || !!last.b !== !!m.b || m.at - last.at > 6e5,
    end = !next || next.u !== m.u || !!next.b !== !!m.b || next.at - m.at > 6e5;
  const key = heartKey(g, m),
    loves = heartsOf(key).length,
    text = m.t || 'Photo';
  const inner = html`${first && !mine && !g.dm && html`<b>${m.b ? 'Buddy' : nameOf(m.u)}</b>`}${m.f && html`<${Img} f=${m.f} alt="Photo in the chat" onLoad=${bottom} />`}${m.t}<time>${clock(m.at)}</time>${loves > 0 && html`<span class="hb" aria-label=${`Loved by ${loves}`}><${Icon} n="heart" size=${13} />${loves > 1 && loves}</span>`}`;
  return html`${(!last || dkey(new Date(last.at)) !== day) && html`<p class="sep">${dayName(day)}</p>`}<div class=${cx('msg', mine && 'me', m.b && 'bot', loves && 'loved')}>
    ${!mine && (end ? (m.b ? html`<${Avatar} p=${{ bot: 1, av: { c: 5 } }} size=${30} />` : html`<button style="padding:0;min-height:0;background:none;border-radius:50%" aria-label=${`Open ${nameOf(m.u)}`} onClick=${() => openPerson(m.u)}><${Avatar} p=${V(m.u)} size=${30} /></button>`) : html`<span class="gap"></span>`)}
    <button class="bub" aria-label=${`${m.b ? 'Buddy' : nameOf(m.u)}: ${text}. Tap for more`} onClick=${(e) => (e.target.closest?.('img') ? photo(m, key) : openSheet(Message, { m, g, k: key }))}>${inner}</button></div>`;
}
const heartKey = (g, m) => (g.demo ? 'demo.' : '') + 'c~' + m.i;
const photo = (m, key) => show([{ id: key, by: m.u, at: m.at, k: 'photo', f: m.f, who: [], cap: m.t }], 0);
// one message up close: love it, copy it, delete it
function Message({ m, g, k }) {
  const l = heartsOf(k),
    on = l.includes(me());
  return html`<${Sheet} title=${m.b ? 'Buddy' : m.u === me() ? 'You' : nameOf(m.u)}>${
    m.f &&
    html`<button class="msgpic" aria-label="Open the photo" onClick=${() => {
      closeSheet();
      photo(m, k);
    }}><${Img} f=${m.f} alt="Photo in the chat" /></button>`
  }${m.t && html`<p class="msgtext">${cut(m.t, 600)}</p>`}
    ${l.length > 0 && html`<p class="withicon" style="justify-content:flex-start"><${Icon} n="heart" size=${18} /> ${list(l.map(nameOf))}</p>`}
    <div class="row"><button class=${on ? 'soft withicon' : 'go withicon'} aria-pressed=${String(on)} onClick=${() => {
      heart(k);
      closeSheet();
    }}><${Icon} n="heart" size=${22} /> ${on ? 'Take it back' : 'Love it'}</button>${
      m.t &&
      html`<button class="soft" onClick=${() => {
        copyText(m.t);
        closeSheet();
      }}>Copy</button>`
    }</div>${
      m.u === me() &&
      html`<button class="soft" onClick=${() => {
        closeSheet();
        confirmSheet({ title: 'Delete this message?', text: 'It disappears for everyone in the chat.', yes: 'Delete', onYes: () => unsay(g.id, m) });
      }}>Delete for everyone</button>`
    }<//>`;
}
function Say({ g }) {
  const [t, set] = useState(ui.draft?.[g.id] || ''),
    ref = useRef(),
    file = useRef(),
    [busy, setBusy] = useState(false);
  const put = (v) => {
      set(v);
      (ui.draft ||= {})[g.id] = v;
    },
    fit = () => {
      const e = ref.current;
      e.style.height = 'auto';
      e.style.height = Math.min(e.scrollHeight + 4, 130) + 'px';
    };
  const send = () => {
    const v = t.trim();
    if (!v) return;
    put('');
    blip();
    say(g.id, v);
    hear(g.id, v);
    requestAnimationFrame(() => {
      fit();
      ref.current?.focus();
    });
  };
  return html`<form class="say" onSubmit=${(e) => {
    e.preventDefault();
    send();
  }}>
    <button type="button" class="ico" aria-label="Send a photo" disabled=${busy} onClick=${() => file.current.click()}><${Icon} n="image" size=${26} /></button><input ref=${file} type="file" accept="image/*" hidden aria-label="Choose a photo" onChange=${async (
      e,
    ) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      setBusy(true);
      try {
        const s = await shrink(f, 1280);
        say(g.id, '', { f: await upload(s.blob, isDemo(g.id)) });
      } catch (x) {
        toast(x.message || "That photo couldn't be sent.");
      }
      setBusy(false);
    }} />
    <textarea ref=${ref} class="fld" id=${'say-' + g.id.slice(-8)} rows="1" maxlength="800" aria-label="Message" placeholder=${busy ? 'Sending the photo…' : info.ai && !g.dm ? 'Message, or ask @buddy' : 'Message'} value=${t} onInput=${(
      e,
    ) => {
      put(e.target.value);
      fit();
    }} onKeyDown=${(e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) {
        e.preventDefault();
        send();
      }
    }}></textarea>
    ${
      t.trim() || g.dm
        ? html`<button class="ico go" aria-label="Send" disabled=${!t.trim()}><${Icon} n="send" size=${24} /></button>`
        : html`<button type="button" class="ico" aria-label="Ask Buddy" onClick=${() => {
            put('@buddy ');
            ref.current.focus();
          }}><span style="width:2.200rem;height:2.200rem"><${BuddyFace} /></span></button>`
    }</form>`;
}

// ---------- Buddy: five taps, then the captain picks
function BuddyCard({ g }) {
  const s = st(me()),
    q = s?.q ?? 0,
    d = dayOf(g.id),
    [area, setArea] = useState('');
  if (q < 5) {
    const c = CHECK[q],
      tap = (v) => {
        blip();
        check(c.k, v);
        if (q === 4) blip('ok');
      };
    return html`<div class="buddy"><header><${Avatar} p=${{ bot: 1, av: { c: 5 } }} size=${38} /><b>${c.q}</b><span class="steps" aria-label=${`Question ${q + 1} of 5`}>${CHECK.map((_, i) => html`<i class=${i <= q ? 'on' : ''}></i>`)}</span></header>${c.sub && html`<small>${c.sub}</small>`}
      <div class=${cx('opts', c.o.length === 3 && 'n3')}>${c.o.map(([t, v]) => html`<button key=${c.k + v} onClick=${() => tap(v)}>${t}</button>`)}</div>
      ${
        c.place &&
        !g.demo &&
        html`<form class="row" onSubmit=${(e) => {
          e.preventDefault();
          const a = area.trim();
          if (a) {
            blip();
            check('w', 'town');
            patch('status', me(), { area: a });
          }
        }}><input class="fld" id="area" style="flex:1;border-color:var(--bg)" maxlength="30" aria-label="Or type your area" placeholder="Or type your area" value=${area} onInput=${(e) => setArea(e.target.value)} /></form>`
      }</div>`;
  }
  if (!d?.pick && crownFor(g.id) === me() && nowMin() >= 21 * 60 + 30 && !ui.late)
    return html`<div class="buddy"><header><${Avatar} p=${{ bot: 1, av: { c: 5 } }} size=${38} /><b>It's late. Sleeping is living too.</b></header><small>Whoever opens Life first tomorrow gets a fresh crown.</small><button style="background:var(--bg);color:var(--ink)" onClick=${() => {
      ui.late = true;
      bump();
    }}>We're still awake, plan something</button></div>`;
  if (!d?.pick && crownFor(g.id) === me())
    return html`<div class="buddy"><header><${Avatar} p=${{ bot: 1, av: { c: 5 } }} size=${38} /><b>Your call, captain. What are we doing?</b></header><div class="opts n3">${Object.entries(PICKS).map(([k, [t, i]]) => html`<button class="withicon" key=${k} onClick=${() => choose(g, k)}><${Icon} n=${i} size=${22} />${t}</button>`)}</div></div>`;
  return null;
}
const choose = (g, k) => {
  blip('win');
  pick(g.id, k);
  if (!isDemo(g.id) && info.ai) return openSheet(Today, { id: g.id, ask: true });
  setTimeout(() => openSheet(Today, { id: g.id }), 350);
};

function TodayBar({ g }) {
  const d = dayOf(g.id),
    c = crownFor(g.id),
    p = d?.plan,
    done = p ? p.s.filter((_, i) => d.done?.[i]).length : 0,
    ans = g.m.filter((id) => word(id) !== 'no answer').length;
  const [t, sub] = p
    ? [p.t, `Today at ${hm(p.at)}. ${done ? `${done} of ${p.s.length} done` : 'Tap for the plan'}`]
    : c === me()
      ? ["You're captain today", `You opened Life first, at ${clock(d.at)}. ${checked() ? 'Pick what you do.' : 'Check in, then pick.'}`]
      : c
        ? [`${nameOf(c)} is captain today`, `${ans} of ${g.m.length} checked in`]
        : [
            'No captain yet',
            g.m.length < 2
              ? 'Add someone to this group.'
              : D.days.get(`${g.id}~${addDays(dkey(), -1)}`)?.cap === me()
                ? 'You wore the crown yesterday, so the next one up gets it.'
                : 'The first one up gets the crown.',
          ];
  return html`<button class="today" onClick=${() => openSheet(Today, { id: g.id })}><${Avatar} p=${V(c || g.m[0])} size=${42} crown=${!!c} /><span><b>${t}</b><small>${sub}</small></span><${Icon} n="next" /></button>`;
}

// ---------- the whole day of one group
export function Today({ id, ask }) {
  const [real, setReal] = useState(!!ask),
    g = { ...G(id), id },
    d = dayOf(id),
    c = crownFor(id),
    p = d?.plan,
    mine = c === me();
  if (!g.m) return null;
  const GAME = { hs: 'City hide and seek', spy: 'Spy', mission: 'Secret missions', hunt: 'Photo hunt' },
    order = ['spy', 'mission', 'hunt', 'hs'];
  const swap = () => {
    blip();
    setDay(id, { plan: { game: order[(order.indexOf(p.game) + 1) % 4] } });
  };
  const toggle = (i) => {
    const on = !d.done?.[i];
    blip(on ? 'ok' : 'pop');
    setDay(id, { done: { [i]: on } });
    if (on && p.s.every((_, j) => j === i || d.done?.[j])) {
      confetti();
      blip('win');
      toast('Mission complete. That was a real day.');
    }
  };
  return html`<${Sheet} title=${g.t || 'Today'} tall>
    <div class="who">${g.m.map((u) => html`<button key=${u} onClick=${() => (u === me() ? null : openPerson(u))}><${Avatar} p=${V(u)} size=${52} crown=${u === c} dim=${word(u) === 'no answer'} /><b>${nameOf(u)}</b><small>${word(u)}</small></button>`)}</div>
    ${
      p && !real
        ? html`${p.xy && isDemo(id) && html`<svg class="map" viewBox="0 14 100 72" role="img" aria-label=${`Everyone's walk to ${p.t}`}><${City} />${g.m.map((u) => html`<path d=${`M${spotOf(u)[0]} ${spotOf(u)[1]}L${p.xy[0]} ${p.xy[1]}`} stroke="#ff5a3c" stroke-width="1.200" stroke-dasharray="2.500 1.600" stroke-linecap="round" />`)}<circle cx=${p.xy[0]} cy=${p.xy[1]} r="6.500" fill="#ff5a3c" stroke="#fffaf0" stroke-width="1.600" /><circle cx=${p.xy[0]} cy=${p.xy[1]} r="2" fill="#fffaf0" />${g.m.map((u) => html`<${FaceAt} key=${u} p=${V(u)} x=${Math.min(93, Math.max(7, spotOf(u)[0]))} y=${Math.min(79, Math.max(23, spotOf(u)[1]))} r="4.600" />`)}</svg>`}
      <div><h2>${p.t}, ${hm(p.at)}</h2><p>${p.why}</p></div>
      <ul class="tl">${p.s.map((x, i) => html`<li key=${i}><b>${hm(x.h)}</b><span class="rail2"><button aria-pressed=${String(!!d.done?.[i])} aria-label=${`Done: ${x.t}`} onClick=${() => toggle(i)}>${d.done?.[i] && html`<${Icon} n="check" size=${16} />`}</button>${i < p.s.length - 1 && html`<i></i>`}</span><span class="what"><b class=${d.done?.[i] ? 'done' : ''}>${x.t === 'GAME' ? GAME[p.game] : x.t}</b><small>${x.n}${x.url && html` <a href=${x.url} target="_blank" rel="noopener noreferrer">open link</a>`}</small></span></li>`)}</ul>
      <div class="row"><button class="go" onClick=${() => {
        closeAll();
        go('play', p.game);
      }}>Open the game</button><button class="soft" onClick=${swap}>Swap the game</button></div>
      ${p.by === 'ai' && html`<small>Planned by Buddy with ${info.search ? 'a web search' : 'what it knows'}. Check opening hours before you go.</small>`}`
        : null
    }
    ${!p && !real && html`<div class="card soft"><h2>${mine ? 'You wear the crown' : c ? `${nameOf(c)} decides today` : 'Nobody wears the crown'}</h2><p>${mine ? 'You were the first to open Life today, so you pick what everyone does. Tomorrow it has to be someone else.' : 'The first person to open Life each day picks what the group does. Never the same person twice in a row.'}</p></div>`}
    ${
      mine &&
      checked() &&
      !real &&
      html`<div class="stack tight"><b>${p ? 'Changed your mind, captain?' : 'What are we doing?'}</b><div class="row">${Object.entries(PICKS).map(
        ([k, [t]]) =>
          html`<button class="soft" key=${k} aria-pressed=${String(d?.pick === k)} onClick=${() => {
            blip();
            pick(id, k);
          }}>${t}</button>`,
      )}</div></div>`
    }
    ${mine && checked() && info.ai && !isDemo(id) && (real ? html`<${Real} id=${id} kind=${d?.pick || 'eat'} done=${() => setReal(false)} />` : html`<button class="soft withicon" onClick=${() => setReal(true)}><${Icon} n="spark" /> Let Buddy find real places</button>`)}
    ${
      !checked() &&
      html`<button class="go" onClick=${() => {
        closeAll();
        go('chat', id);
      }}>Check in first, 5 taps</button>`
    }
    <div class="row">${
      checked() &&
      html`<button class="soft mini" onClick=${() => {
        redo();
        closeAll();
        go('chat', id);
      }}>Redo my check-in</button>`
    }<button class="soft mini" onClick=${() => openSheet(GroupInfo, { id })}>Group settings</button></div><//>`;
}
function Real({ id, kind, done }) {
  const first =
      G(id)
        .m.map((u) => st(u)?.area)
        .find(Boolean) ||
      pref('area') ||
      '',
    [a, set] = useState(first),
    [k, setK] = useState(kind),
    [busy, setBusy] = useState(''),
    ctl = useRef();
  useEffect(() => () => ctl.current?.abort(), []);
  const run = async () => {
    const area = a.trim();
    if (!area) return;
    ctl.current = new AbortController();
    setBusy(info.search ? 'Searching for places that are open…' : 'Thinking…');
    try {
      await realPlan(id, k, area, ctl.current.signal, () => setBusy('Writing your plan…'));
      blip('win');
      done();
    } catch (e) {
      const m = e?.code === 'invalid_json' ? 'Buddy got confused. Try again.' : err(e);
      if (m) toast(m);
    }
    setBusy('');
  };
  return html`<div class="card soft stack tight"><h2>Where are you all?</h2><p>Buddy ${info.search ? 'searches the web' : 'suggests places'} for your area, your times and your budget. Names and messages stay out of the search.</p><input class="fld" id="realarea" maxlength="60" placeholder="For example: Ljubljana centre" value=${a} onInput=${(e) => set(e.target.value)} disabled=${!!busy} aria-label="Your area" />
    <div class="seg">${Object.entries(PICKS).map(([x, [t]]) => html`<button aria-pressed=${String(x === k)} onClick=${() => setK(x)}>${t}</button>`)}</div>
    ${busy ? html`<p role="status"><b>${busy}</b> This can take a minute.</p><button class="soft" onClick=${() => ctl.current?.abort()} style="background:var(--card)">Stop</button>` : html`<div class="row"><button style="background:var(--card)" onClick=${done}>Not now</button><button class="go" disabled=${!a.trim()} onClick=${run}>Find real places</button></div>`}</div>`;
}

// ---------- groups
export function PickFriends({ value, onChange, demoOnly }) {
  const fs = friendsOf().filter((id) => demoOnly === undefined || isDemo(id) === demoOnly);
  if (!fs.length) return html`<p>No friends to add yet.</p>`;
  return html`<div class="chips">${fs.map(
    (id) =>
      html`<button class="chip" key=${id} aria-pressed=${String(value.includes(id))} onClick=${() => {
        blip();
        onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
      }}><${Avatar} p=${V(id)} size=${28} />${P(id).n}</button>`,
  )}</div>`;
}
export function NewGroup({ name = '', ids = [] }) {
  const [t, set] = useState(name),
    [m, setM] = useState(ids),
    [n, setN] = useState(''),
    link = !!info.net && !m.some(isDemo),
    call = t.trim() || (n ? cut(`${topic(n).n} crew`, 28) : ''),
    c = D.groups.size % 10;
  return html`<${Sheet} title="New group" tall><${TopicField} value=${n} onChange=${setN} /><div><label for="gname">What's it called?</label><input id="gname" class="fld" maxlength="28" placeholder=${n ? call : 'Ski crew'} value=${t} onInput=${(e) => set(e.target.value)} /></div><div class="stack tight"><b>Who's in?</b><${PickFriends} value=${m} onChange=${setM} /></div>
    <button class="go" disabled=${!call || (!m.length && !link)} onClick=${() => {
      const id = makeGroup(call, m, c, n);
      if (id) {
        blip('win');
        openChat(id);
        toast(`${call} is ready`);
        if (link) openSheet(GroupInvite, { id, Qr, copy: copyText });
      }
    }}>Create group</button><button class="soft withicon" onClick=${() => openSheet(AddFriends)}><${Icon} n="add" /> Add someone new</button><//>`;
}
function GroupInfo({ id }) {
  const g = G(id),
    [add, setAdd] = useState([]),
    [t, set] = useState(g?.t || '');
  if (!g) return null;
  const rest = friendsOf().filter((f) => !g.m.includes(f) && isDemo(f) === isDemo(id)),
    save = (part) => patch('groups', id, part);
  return html`<${Sheet} title="Group settings"><div><label for="grename">Name</label><div class="row"><input id="grename" class="fld" style="flex:3 1 9rem" maxlength="28" value=${t} onInput=${(e) => set(e.target.value)} /><button class="soft" style="flex:1" disabled=${!t.trim() || t.trim() === g.t} onClick=${() => {
    save({ t: t.trim() });
    toast('Renamed');
  }}>Save</button></div></div>
    ${!g.dm && html`<${TopicField} value=${g.n} onChange=${(n) => save({ n })} />`}
    ${canInvite(id) && html`<button class="go withicon" onClick=${() => openSheet(GroupInvite, { id, Qr, copy: copyText })}><${Icon} n="share" size=${22} /> Invite people with a link</button>`}
    <div>${g.m.map((u) => html`<button class="person" key=${u} onClick=${() => u !== me() && openPerson(u)}><${Avatar} p=${V(u)} size=${44} /><span><b>${nameOf(u)}</b><small>${P(u).u ? '@' + P(u).u : ''}</small></span></button>`)}</div>
    ${
      rest.length > 0 &&
      html`<div class="stack tight"><b>Add friends</b><div class="chips">${rest.map((f) => html`<button class="chip" key=${f} aria-pressed=${String(add.includes(f))} onClick=${() => setAdd(add.includes(f) ? add.filter((x) => x !== f) : [...add, f])}><${Avatar} p=${V(f)} size=${28} />${P(f).n}</button>`)}</div><button class="go" disabled=${!add.length} onClick=${() => {
        save({ m: [...g.m, ...add] });
        say(id, `${list(add.map((f) => P(f).n))} joined`, { quiet: 1 });
        closeSheet();
      }}>Add ${add.length ? plural(add.length, 'friend') : ''}</button></div>`
    }
    <button class="soft" onClick=${() =>
      confirmSheet({
        title: 'Leave this group?',
        text: 'You stop getting its messages and plans.',
        yes: 'Leave',
        onYes: () => {
          save({ m: g.m.filter((x) => x !== me()) });
          closeAll();
          ui.sub.chat = null;
          bump();
        },
      })}>Leave group</button><//>`;
}
