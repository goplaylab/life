// Friends: requests, meeting people who fit, who is free, my web, small world, profiles of others.
import {
  html,
  useState,
  cx,
  uname,
  list,
  plural,
  hm,
  clock,
  ago,
  dayName,
  ui,
  bump,
  go,
  openSheet,
  closeSheet,
  closeAll,
  Sheet,
  toast,
  blip,
  confetti,
  confirmSheet,
  copyText,
  cut,
  wait,
  Toggle,
} from './lib.js';
import { Icon, Avatar, Faces, Face, FaceAt, City, Tile, Scene, Img } from './art.js';
import { D, info, nameRule, patch, samplesOn } from './store.js';
import {
  me,
  my,
  P,
  nameOf,
  V,
  friendsOf,
  linkOf,
  isFriend,
  isDemo,
  mutual,
  requestsIn,
  requestsOut,
  quietIn,
  quietWho,
  inviteLink,
  needsBack,
  accept,
  decline,
  unfriend,
  askFriend,
  kinOk,
  byName,
  contacts,
  addContact,
  dropContact,
  stories,
  boxes,
  clues,
  foundBox,
  people,
  hangs,
  joinHang,
  rsvp,
  freeNow,
  setFree,
  st,
  dmWith,
  makeGroup,
  block,
  report,
  say,
  memories,
  pref,
  setPref,
  knows,
  locked,
} from './model.js';
import { canSeek, findMe, known, howFar, Around } from './seek.js';
import { INTS, TYPES, match } from './data.js';
import { search } from './topics.js';
import { canShow, FriendsMap, sharing } from './map.js';
import { Bond, BondAsks, bondLine, isFamily } from './bonds.js';
import { kin, myRole, KinPick } from './kin.js';
import { Invite } from './settings.js';
import { TypeBadge } from './intro.js';
import { openChat, NewGroup } from './chat.js';

export const openPerson = (id) => openSheet(Person, { id });
const SENT = { sent: 'Request sent', quiet: 'Sent. They see it when they add you too', both: "You're friends now", story: 'You are friends already' };
const inviteText = (names, s) =>
  `Hey${names.length ? ' ' + list(names) : ''}! I'm @${my().u} on Life, the app that wants you to close it. How we met: ${s}. True? Join me: ${info.link ? inviteLink() : info.mode === 'shared' ? 'I sent you an invite to the app.' : location.href.split('#')[0]}`;

// ---------- first screen
export function Friends() {
  const V0 = { map: canShow() ? FriendsMap : Home, meet: Meet, free: Free, web: Web, boxes: Boxes }[ui.sub.friends] || Home;
  return html`<${V0} />`;
}
// "They say you're their father", on a request
const saysKin = (r) => {
  const c = r.r?.[r.from];
  return kinOk(r.from, c) ? `Says you're their ${kin(c).n.toLowerCase()}${myRole(c) ? `, and they're your ${myRole(c).n.toLowerCase()}` : ''}` : '';
};
function Home() {
  const req = requestsIn(),
    fs = friendsOf(),
    out = requestsOut(),
    con = contacts(),
    [q, setQ] = useState(''),
    hit = fs.filter((id) => (P(id).n + P(id).u).toLowerCase().includes(q.toLowerCase())),
    fams = hit.filter(isFamily),
    rest = hit.filter((id) => !isFamily(id)),
    free = freeNow().filter((x) => x.u !== me()).length;
  return html`<div class="stack">
    ${req.map((r) => html`<div class="card redcard" key=${r.id}><button class="person" onClick=${() => openPerson(r.from)}><${Avatar} p=${V(r.from)} size=${52} /><span><b>${isDemo(r.from) ? P(r.from).n : '@' + P(r.from).u} wants to be friends</b><small>${saysKin(r) || (r.s.length ? `How you met: ${r.s.join(', ')}` : 'No story yet')}</small></span></button><div class="row"><button style="background:var(--card);color:var(--ink)" onClick=${() => decline(r.id)}>Not now</button><button class="go" onClick=${() => accept(r.id)}>Yes, that's true</button></div></div>`)}
    <${BondAsks} />
    ${quietWho().map((r) => html`<div class="card soft stack tight" key=${r.id}><div class="person full"><${Avatar} p=${{ av: P(r.from).av }} size=${52} /><span><b>@${P(r.from).u} asks to be friends</b><small>${saysKin(r) || 'None of your friends know them yet'}</small></span></div><p>Do you know them in real life? If you're not sure, ask them face to face first.</p><div class="row"><button style="background:var(--card)" onClick=${() => decline(r.id)}>I don't know them</button><button class="go" onClick=${() => accept(r.id)}>Yes, I know them</button></div></div>`)}
    ${quietIn() > quietWho().length && html`<div class="card soft stack tight"><h2>Somebody asked to be friends</h2><p>None of your friends know them, so I keep it quiet. If you know who it is, add their username and you're friends right away.</p></div>`}
    ${samplesOn() && fs.some((id) => !isDemo(id)) && !pref('both') && html`<div class="card soft stack tight"><h2>Your real friends are here</h2><p>Hide the sample ones? You can bring them back in Settings.</p><div class="row"><button style="background:var(--card)" onClick=${() => setPref('both', true)}>Keep both</button><button class="go" onClick=${() => setPref('samples', false)}>Hide samples</button></div></div>`}
    <div class="row"><button class="go withicon" onClick=${() => openSheet(AddFriends)}><${Icon} n="add" size=${22} /> Add friends</button><button class="soft withicon" onClick=${() => openSheet(NewGroup)}><${Icon} n="friends" size=${22} /> New group</button></div>
    <div class="card"><h2>${plural(fs.length, 'friend')}</h2>
      ${fs.length > 7 && html`<input class="fld" id="fq" type="search" aria-label="Find a friend" placeholder="Find a friend" value=${q} onInput=${(e) => setQ(e.target.value)} style="margin:.6rem 0" />`}
      ${fams.length > 0 && html`<h3>Family</h3>`}${fams.map((id) => html`<button class="person" key=${id} onClick=${() => openPerson(id)}><${Avatar} p=${V(id)} size=${48} /><span><b>${P(id).n}${P(id).demo ? html` <span class="tag">sample</span>` : ''}</b><small>${bondLine(id) || `@${P(id).u}. ${linkOf(id).s.join(', ') || 'Friends'}`}</small></span><${Icon} n="next" size=${20} /></button>`)}${fams.length > 0 && rest.length > 0 && html`<h3>Friends</h3>`}${rest.map((id) => html`<button class="person" key=${id} onClick=${() => openPerson(id)}><${Avatar} p=${V(id)} size=${48} /><span><b>${P(id).n}${P(id).demo ? html` <span class="tag">sample</span>` : ''}</b><small>${bondLine(id) || `@${P(id).u}. ${linkOf(id).s.join(', ') || 'Friends'}`}</small></span><${Icon} n="next" size=${20} /></button>`)}
      ${!fs.length && html`<p>Nobody yet. Add someone by username, or look at who fits you in Meet people.</p>`}
      ${out.map((r) => html`<div class="person" key=${r.id}><${Avatar} p=${V(r.to)} size=${48} dim=${true} /><span><b>@${P(r.to).u}</b><small>${needsBack(r.to) ? `Tell them to add @${my().u} too` : 'Waiting for a yes'}</small></span><button class="soft mini" onClick=${() => decline(r.id)}>Undo</button></div>`)}
      ${con.map((c) => html`<div class="person" key=${c.u}><${Avatar} p=${{ av: { c: 8, e: 'dot', m: 'flat', t: 'none' } }} size=${48} dim=${true} /><span><b>@${c.u}</b><small>Not on Life yet</small></span><button class="soft mini" onClick=${() => copyText(inviteText([], c.s[0] || 'life'), 'Invite copied')}>Invite</button><button class="ico" aria-label=${`Remove ${c.u}`} onClick=${() => dropContact(c.u)}><${Icon} n="close" size=${20} /></button></div>`)}</div>
    <h2>More with friends</h2>
    <div class="tiles"><${Tile} k="meet" title="Meet people" sub="Picked by your answers" onClick=${() => go('friends', 'meet')} /><${Tile} k="free" title="Free now" sub=${free ? `${plural(free, 'friend')} up for it` : 'Who is up for it?'} badge=${free || null} onClick=${() => go('friends', 'free')} /><${Tile} k="web" title="My web" sub="How you met everyone" onClick=${() => go('friends', 'web')} /><${Tile} k="small" title="Small world" sub="Who knows who?" onClick=${() => go('friends', 'boxes')} /></div>
    ${canShow() && html`<button class="card person full" style="background:var(--card);padding:.75rem 1rem" onClick=${() => go('friends', 'map')}><span class="em"><${Icon} n="pin" size=${34} /></span><span><b>Friends map</b><small>${sharing() ? `You're on it till ${clock(sharing())}` : 'Only if you both want to'}</small></span><${Icon} n="next" size=${20} /></button>`}</div>`;
}

// An invite link that opened somewhere else, like in Safari next to the Life on the Home Screen, works here too
function PasteInvite() {
  const [open, setOpen] = useState(false),
    [st, setSt] = useState('');
  const use = async (t) => {
    const by = info.net.take(t);
    if (!by) return false;
    if (by.u === my().u) {
      info.net.met();
      setSt("That's your own link. Send it to a friend.");
      return true;
    }
    const was = byName(by.u) && isFriend(byName(by.u));
    setSt(`Looking for @${by.u}…`);
    ui.asked = null;
    bump(); // app.js does the rest, as if the link had opened here
    for (let i = 0; i < 40 && !ui.asked; i++) await wait(300);
    const r = await Promise.race([ui.asked, wait(12000)]);
    if (r === 'both' || r === 'story') {
      blip('win');
      closeSheet();
      if (was) toast(`You and ${P(byName(by.u)).n} are friends already`);
    } else if (byName(by.u)) setSt(`This link is too old, so @${by.u} has to say yes first. Or ask them for a new one.`);
    else setSt(`I can't find @${by.u}. Check your internet and try again.`);
    return true;
  };
  const paste = async () => {
    setSt('');
    const t = await navigator.clipboard?.readText?.().catch(() => '');
    if (!t || !(await use(t))) {
      setOpen(true);
      if (t) setSt("What you copied isn't an invite link.");
    }
  };
  return html`<div class="card soft stack tight"><b>Did somebody send you a link?</b>${open && html`<input class="fld" aria-label="Invite link" placeholder="Paste it here" maxlength="400" autocapitalize="none" autocomplete="off" spellcheck="false" onInput=${(e) => use(e.target.value)} />`}${!open && html`<button class="withicon" style="background:var(--card)" onClick=${paste}><${Icon} n="link" size=${22} /> Paste invite link</button>`}${st && html`<p role="status">${st}</p>`}</div>`;
}

// ---------- add by username, with the story of how you met. One story can go to a whole group
// first who it is, then how to reach them
export function AddFriends({ story = '', who = '' }) {
  const [step, setStep] = useState(story || who ? 'name' : 'who'),
    [c, setC] = useState('');
  const next = (x) => {
    setC(x);
    setStep(info.net ? 'how' : 'name');
  };
  if (step === 'name')
    return html`<${ByName} story=${story} who=${who} c=${c} back=${story || who ? null : () => setStep(info.net ? 'how' : 'who')} />`;
  if (step === 'how')
    return html`<${Sheet} title=${c ? `Add your ${kin(c).n.toLowerCase()}` : 'Add a friend'}>${c && html`<div class="card soft person full"><span class="pine">${kin(c).e}</span><span><b>They're your ${kin(c).n.toLowerCase()}, you're their ${myRole(c).n.toLowerCase()}</b><small>You both get your role when they join</small></span></div>`}
      <button class="go bigway" onClick=${() => openSheet(Invite, { c })}><${Icon} n="share" size=${28} /><span><b>Show a code or send a link</b><small>They don't need Life yet. Friends right away</small></span></button>
      <button class="soft bigway" onClick=${() => setStep('name')}><${Icon} n="friends" size=${28} /><span><b>Type their username</b><small>If they already have Life</small></span></button>
      <button class="soft mini" onClick=${() => setStep('who')}>Back</button><//>`;
  return html`<${Sheet} title="Who do you want to add?" tall>${info.net?.take && html`<${PasteInvite} />`}<button class="go withicon" onClick=${() => next('')}><${Icon} n="add" size=${22} /> Just a friend</button><b>Or say who they are to you</b><${KinPick} value=${c} onPick=${next} /><//>`;
}
function ByName({ story, who, c, back }) {
  const [s, setS] = useState(story),
    [w, setW] = useState(who),
    [grp, setGrp] = useState(true),
    [res, setRes] = useState(null),
    [busy, setBusy] = useState(false),
    names = [
      ...new Set(
        w
          .split(/[,;\s]+/)
          .map(uname)
          .filter(Boolean),
      ),
    ],
    one = names.length < 2, // a relation is for one person
    bad = names.find((n) => nameRule(n)),
    known = [...stories().keys()].filter((x) => x !== 'Friends').slice(0, 8);
  const send = async () => {
    const st0 = s.trim() || (c ? kin(c).n : ''),
      r = [];
    if (info.fire) {
      setBusy(true);
      await info.fire.find(names);
      setBusy(false);
    }
    for (const u of names) {
      if (u === my().u) {
        r.push([u, 'me']);
        continue;
      }
      const id = byName(u);
      if (id) r.push([u, await askFriend(id, [st0], '', one ? c : ''), id]);
      else {
        addContact(u, [st0]);
        r.push([u, 'new']);
      }
    }
    const ids = r.filter((x) => x[2]).map((x) => x[2]);
    if (grp && ids.length > 1)
      makeGroup(st0, ids.every(isDemo) ? ids : ids.filter((i) => !isDemo(i)), D.groups.size % 10, [search(st0)[0]?.k || '~' + st0.slice(0, 38)]);
    blip('win');
    setRes(r);
  };
  const WORD = {
      sent: 'request sent',
      story: 'already a friend, story added',
      both: "you're friends now",
      quiet: 'sent. They see it when they add you too',
      new: 'not on Life yet',
      me: "that's you",
    },
    fresh = res?.filter((x) => x[1] === 'new').map((x) => '@' + x[0]) || [];
  if (res)
    return html`<${Sheet} title="Done"><div>${res.map(([u, k]) => html`<div class="person"><${Avatar} p=${byName(u) ? V(byName(u)) : { av: { c: 8, e: 'dot', m: 'flat', t: 'none' } }} size=${44} /><span><b>@${u}</b><small>${WORD[k]}</small></span></div>`)}</div>
    ${fresh.length > 0 && html`<div class="card soft stack tight"><h2>Bring them in</h2><p>${inviteText(fresh, s.trim())}</p><button class="go" onClick=${() => copyText(inviteText(fresh, s.trim()), 'Invite copied')}>Copy the invite</button></div>`}<button class="soft" onClick=${closeSheet}>Close</button><//>`;
  return html`<${Sheet} title=${c ? `Add your ${kin(c).n.toLowerCase()}` : 'Add by username'}>${c && html`<div class="card soft person full"><span class="pine">${kin(c).e}</span><span><b>They're your ${kin(c).n.toLowerCase()}, you're their ${myRole(c).n.toLowerCase()}</b><small>It counts when they say yes</small></span></div>`}${!c && html`<div><label for="astory">How did you meet?</label><input id="astory" class="fld" maxlength="40" placeholder="Ski trip 2027" value=${s} onInput=${(e) => setS(e.target.value)} />${known.length > 0 && html`<div class="chips" style="margin-top:.5rem">${known.map((k) => html`<button class="chip" key=${k} onClick=${() => setS(k)}>${k}</button>`)}</div>`}</div>`}
    <div><label for="awho">${c ? 'Their username' : 'Usernames. For a whole group, use commas'}</label><input id="awho" class="fld" maxlength="300" placeholder="ana_07, tim.k, jure99" autocapitalize="none" spellcheck="false" autocomplete="off" value=${w} onInput=${(e) => setW(e.target.value)} />${bad && html`<p class="bad" role="status">@${bad}: ${nameRule(bad)}</p>`}</div>
    ${names.length > 1 && !c && html`<button class="setrow" role="switch" aria-checked=${String(grp)} onClick=${() => setGrp(!grp)}><span><b>Make a group chat too</b><small>Called "${s.trim() || 'how you met'}"</small></span><i class="sw"></i></button>`}
    <button class="go" disabled=${busy || !(s.trim() || c) || !names.length || !!bad || (c && !one)} onClick=${send}>${busy ? 'Looking…' : names.length > 1 ? `Send ${names.length} requests` : 'Send request'}</button>${back && html`<button class="soft mini" onClick=${back}>Back</button>`}<p><small>They see your username and ${c ? 'who you say they are' : 'the story'}, and have to say yes.</small></p><//>`;
}

// ---------- someone's profile
export function Person({ id }) {
  const p = V(id),
    l = linkOf(id),
    friend = !!l?.ok,
    k = knows(id),
    mu = mutual(id),
    m = match(my()?.a, p.a),
    pics =
      friend || k
        ? memories()
            .filter((x) => x.by === id && !locked(x))
            .slice(0, 6)
        : [],
    asked = l && !l.ok && l.by === me(),
    [more, setMore] = useState(false);
  const title = k ? p.n : '@' + (p.u || 'someone'),
    ask = async () => {
      const r = await askFriend(id, m.both.length ? [`Meet: ${INTS[m.both[0]]}`] : ['Meet people']);
      toast(SENT[r] || SENT.sent);
    };
  if (p.gone) return html`<${Sheet} title="Gone"><p>This person isn't on Life any more.</p><//>`;
  return html`<${Sheet} title=${title}><div class="stack center tight"><${Avatar} p=${p} size=${112} /><p>${k && html`@${p.u} `}${p.demo && html`<span class="tag">sample person</span>`}</p>${p.ty && html`<${TypeBadge} ty=${p.ty} />`}${p.bio && html`<p>${p.bio}</p>`}</div>
    ${friend ? html`<div class="row"><button class="go withicon" onClick=${() => openChat(dmWith(id))}><${Icon} n="chat" size=${22} /> Message</button><button class="soft withicon" onClick=${() => openSheet(Nudge, { id })}><${Icon} n="hand" size=${22} /> We need you</button></div>` : asked ? html`<button class="soft" disabled>Request sent</button>` : l ? html`<button class="go" onClick=${() => accept(l.id)}>Accept friend request</button>` : html`<button class="go withicon" onClick=${ask}><${Icon} n="add" size=${22} /> Add friend</button>`}
    ${friend && html`<${Bond} id=${id} />`}
    <div class="card soft stack tight">${l?.s?.length > 0 && html`<p><b>How you met:</b> ${l.s.join(', ')}</p>`}${p.met && friend && html`<p>${p.met}</p>`}${mu.length > 0 && html`<p><b>You both know:</b> ${list(mu.map((x) => P(x).n))}</p>`}${m.why.slice(0, 3).map((w) => html`<p key=${w}>${w}.</p>`)}</div>
    ${p.a?.ints?.length > 0 && html`<div class="chips">${p.a.ints.map((i) => html`<span class=${cx('chip', m.both.includes(i) && 'mine')} key=${i}><${Icon} n=${i} size=${18} />${INTS[i]}</span>`)}</div>`}
    ${
      pics.length > 0 &&
      html`<div class="grid3">${pics.map(
        (x) =>
          html`<button key=${x.id} aria-label="Open photo" onClick=${() => {
            ui.focus = x.id;
            closeAll();
            go('moments');
          }}>${x.sc ? html`<${Scene} k=${x.sc} who=${x.who.map(P)} />` : html`<${Img} f=${x.th || x.f} />`}</button>`,
      )}</div>`
    }
    ${
      more
        ? html`<div class="stack tight">${
            friend &&
            html`<button class="soft" onClick=${() =>
              confirmSheet({
                title: `Remove ${p.n}?`,
                text: "You won't see each other's moments any more. They don't get a message about it.",
                yes: 'Remove friend',
                onYes: () => {
                  unfriend(id);
                  closeAll();
                },
              })}>Remove friend</button>`
          }<button class="soft" onClick=${() =>
            confirmSheet({
              title: 'Block them?',
              text: "They can't message you or find you, and you won't see them. You can undo this in Settings.",
              yes: 'Block',
              onYes: () => {
                block(id);
                closeAll();
              },
            })}>Block</button><button class="soft" onClick=${() => openSheet(Report, { id })}>Report and block</button></div>`
        : html`<button class="soft mini" onClick=${() => setMore(true)}>More options</button>`
    }<//>`;
}
function Report({ id }) {
  return html`<${Sheet} title="What happened?"><p>You block them, and the person who runs this app sees your report.</p>${[
    'Mean or threatening',
    'Pretends to be someone else',
    'Makes me uncomfortable',
    'Shares things that are not okay',
  ].map(
    (w) =>
      html`<button class="soft" key=${w} onClick=${() => {
        report(id, w);
        closeAll();
      }}>${w}</button>`,
  )}<p><small>In danger right now? Call 112.</small></p><//>`;
}
// a short push from a friend, not from an app
export function Nudge({ id, plan }) {
  const lines = plan
    ? [
        `Your chair is empty. ${plan.t}, ${hm(plan.a)}. Come?`,
        '20 minutes. Then you can go home, promise.',
        'We can pick you up. Say yes.',
        "It's not the same without you.",
      ]
    : ['We need you. What are you doing right now?', '20 minutes outside. Deal?', "It's not the same without you."];
  const [t, set] = useState(lines[0]),
    send = () => {
      // a friend hears it in private. Somebody I only know from the group hears it there
      const g = !isFriend(id) && plan?.g ? plan.g : dmWith(id);
      say(g, t.trim(), { nudge: id, quiet: isDemo(id) ? 1 : 0 });
      blip('ok');
      closeSheet();
      toast(`${nameOf(id)} hears it from you, not from an app`);
      if (isDemo(id) && plan) nudged(id, plan);
    };
  return html`<${Sheet} title=${`Tell ${nameOf(id)}`}><p>One friend asking works better than ten notifications.</p>${lines.map((l) => html`<button class="soft" style="text-align:left" key=${l} aria-pressed=${String(l === t)} onClick=${() => set(l)}>${l}</button>`)}<div><label for="nudge">Or in your own words</label><textarea id="nudge" class="fld" rows="2" maxlength="200" value=${t} onInput=${(e) => set(e.target.value)}></textarea></div><button class="go" disabled=${!t.trim()} onClick=${send}>Send</button><//>`;
}
async function nudged(id, plan) {
  await wait(2600);
  patch('rsvps', id, { demo: true, r: { [plan.id]: { s: 'short', at: Date.now() } } });
  toast(`${P(id).n}: "ok ok, 20 minutes" 🎉`);
  blip('win');
  confetti();
}

// ---------- meet people
function Meet() {
  const [f, setF] = useState(null),
    hs = hangs().slice(0, 5),
    ps = people().filter((x) => !f || P(x.id).a.ints.includes(f)),
    a = my().a.ints,
    off = my().meet === false;
  return html`<div class="stack"><div class="card stack tight"><div class="between"><${TypeBadge} ty=${my().ty} /><button class="soft mini" onClick=${() => {
    ui.redo = true;
    bump();
  }}>Redo my answers</button></div><p>${off ? 'You switched this off, so nobody gets suggested to you or you to them.' : 'Your answers decide who shows up here. Shared interests count most, then free time, then how you are in a group.'}</p>${off && html`<button class="go" onClick=${() => patch('profiles', me(), { meet: true })}>Switch it on</button>`}</div>
    ${
      !off &&
      html`${
        hs.length > 0 &&
        html`<div class="between"><h2>Meet as a group first</h2><span class="tag">samples</span></div><div class="snap">${hs.map((h) => {
          const inn = rsvp(h.pid, me()) === 'in' && D.plans.has(h.pid) && !D.plans.get(h.pid).off;
          return html`<div class="hang" key=${h.id}><div class="between"><${Icon} n=${h.i} size=${32} /><${Faces} ps=${h.who.map(V)} size=${36} /></div><div><h2>${h.t}</h2><p>${dayName(h.d)} at ${hm(h.a)}. ${h.place}.</p><small>${h.mine ? `Because you picked ${INTS[h.i].toLowerCase()}. ` : ''}${plural(h.left, 'spot')} left.</small></div><button class=${inn ? 'soft' : 'red'} style=${inn ? 'color:var(--ink)' : ''} onClick=${() => {
            if (inn) return go('plan');
            joinHang(h);
            blip('win');
            confetti();
            toast("You're in. It's in your week now.");
          }}>${inn ? 'In your week' : "I'm in"}</button></div>`;
        })}</div>`
      }
    <h2>People you'd click with</h2><div class="chips">${a.map((i) => html`<button class="chip" key=${i} aria-pressed=${String(f === i)} onClick=${() => setF(f === i ? null : i)}><${Icon} n=${i} size=${18} />${INTS[i]}</button>`)}</div>
    ${ps.map((x) => html`<${MeetCard} key=${x.id} x=${x} />`)}${!ps.length && html`<div class="empty"><${Face} av=${{ c: 6, e: 'wink', m: 'smile', t: 'cap', h: 4 }} size=${110} /><p>${f ? 'Nobody with that yet. Try another one.' : info.fire ? 'Nobody yet. Friends of your friends show up here, never complete strangers.' : 'Nobody new right now. When more people join, they show up here.'}</p></div>`}`
    }
    <div class="card dark"><h2>First time meeting?</h2><p>Public place, daylight if you can, and bring a friend. Never send your address or money. If it feels wrong, leave and block.</p></div></div>`;
}
function MeetCard({ x }) {
  const p = V(x.id),
    r = 25,
    c = 2 * Math.PI * r,
    l = linkOf(x.id);
  return html`<div class="meet"><button class="hd" onClick=${() => openPerson(x.id)}><${Avatar} p=${p} size=${60} /><span><b style="font-size:1.150rem">@${p.u}</b>${p.demo && html`<span><span class="tag">sample</span></span>`}<small>${TYPES[p.ty]?.n}</small></span><span class="pct" role="img" aria-label=${`${x.n} percent match`}><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r=${r} fill="none" stroke="var(--line)" stroke-width="7" /><circle cx="30" cy="30" r=${r} fill="none" stroke="var(--red)" stroke-width="7" stroke-linecap="round" stroke-dasharray=${`${(c * x.n) / 100} ${c}`} /></svg><b>${x.n}</b></span></button>
    <ul class="why">${x.via.length > 0 && html`<li><${Icon} n="friends" /><span>You both know ${list(x.via.map((v) => P(v).n))}</span></li>`}${x.why.slice(0, x.via.length ? 2 : 3).map((w) => html`<li key=${w}><${Icon} n="check" /><span>${w}</span></li>`)}</ul>
    ${
      l
        ? html`<button class="soft" disabled>Request sent</button>`
        : html`<div class="row"><button class="soft" onClick=${() => openPerson(x.id)}>Look closer</button><button class="go" onClick=${async () => {
            const r = await askFriend(x.id, x.both.length ? [`Meet: ${INTS[x.both[0]]}`] : ['Meet people']);
            toast(SENT[r] || SENT.sent);
          }}>Say hi</button></div>`
    }</div>`;
}

// ---------- free now
const SPOTS = { 'demo.maja': [24, 20], 'demo.nik': [74, 28], 'demo.zala': [32, 72] };
function Free() {
  const l = freeNow(),
    on = l.some((x) => x.u === me()),
    s = st(me()),
    [area, setArea] = useState(s?.area || pref('area') || ''),
    [h, setH] = useState(3),
    [near, setNear] = useState(pref('near')), // my rough place too? Only where the browser can tell
    [busy, setBusy] = useState(false),
    gps = canSeek(),
    city = l.some((x) => isDemo(x.u)),
    real = l.filter((x) => !isDemo(x.u) && x.u !== me());
  const call = () => {
    const ids = l.filter((x) => x.u !== me()).map((x) => x.u);
    if (!ids.length) return;
    const same = ids.every(isDemo) ? ids : ids.filter((i) => !isDemo(i));
    openSheet(NewGroup, { name: 'Right now', ids: same });
  };
  const placed = real.filter((x) => x.s.p),
    around = gps && known() && placed.length > 0;
  return html`<div class="stack"><h2>${l.length ? `${plural(l.length, 'person', 'people')} free right now` : 'Nobody is free right now'}</h2>
    ${
      around
        ? html`<${Around} l=${placed.map((x) => ({ u: x.u, p: x.s.p }))} />`
        : city
          ? html`<svg class="map" viewBox="0 0 100 100" role="img" aria-label="Sample city with the areas of free friends"><${City} />${l.map(
              (x, i) => {
                const [cx0, cy] = SPOTS[x.u] || [68 - (i % 2) * 14, 78 - (i % 3) * 6],
                  t = x.u === me() ? 'You' : P(x.u).n,
                  w = `${t}, ${ago(x.s.fat || x.s.at)}`;
                return html`<g key=${x.u}><circle cx=${cx0} cy=${cy} r="14" fill=${x.u === me() ? '#2f55e8' : '#ff5a3c'} opacity=".3" /><${FaceAt} p=${V(x.u)} x=${cx0} y=${cy - 1.5} r="6" /><rect x=${cx0 - w.length * 1.15 - 2} y=${cy + 7} width=${w.length * 2.3 + 4} height="7" rx="3.500" fill="var(--card)" /><text x=${cx0} y=${cy + 12.2} font-size="4.300" text-anchor="middle" fill="var(--ink)">${w}</text></g>`;
              },
            )}</svg>`
          : html`<svg class="map" viewBox="0 0 100 74" role="img" aria-label="Free friends around you"><rect width="100" height="74" fill="var(--land)" />${[33, 23, 13].map((r) => html`<circle cx="50" cy="37" r=${r} fill="none" stroke="var(--block)" stroke-width="2" />`)}<${FaceAt} p=${my()} x="50" y="37" r="8" o=${on ? 1 : 0.5} />${real.map(
              (x, i) => {
                const a = i * 2.4 - 1,
                  r = 24 + (i % 2) * 6;
                return html`<g key=${x.u}><${FaceAt} p=${V(x.u)} x=${50 + Math.cos(a) * r * 1.25} y=${36 + Math.sin(a) * r * 0.9} r="6" /><text x=${50 + Math.cos(a) * r * 1.25} y=${46 + Math.sin(a) * r * 0.9} font-size="4" text-anchor="middle" fill="var(--ink)">${P(x.u).n}</text></g>`;
              },
            )}</svg>`
    }
    ${
      on
        ? html`<div class="card stack tight"><h2>You're on the map till ${clock(s.free)}</h2><p>Friends see ${s.area ? `"${s.area}"` : 'that you are free'}${s.p ? ' and roughly how far away you are' : ''}, never your exact spot.</p><div class="row"><button class="soft" onClick=${() => {
            setFree(0);
            toast("You're invisible again");
          }}>Go invisible</button><button class="go" disabled=${l.length < 2} onClick=${call}>Call everyone</button></div></div>`
        : html`<form class="card stack tight" onSubmit=${async (e) => {
            e.preventDefault();
            setBusy(true);
            const p = gps && near ? await findMe() : null;
            setBusy(false);
            setFree(h, area.trim(), p);
            blip('win');
          }}><h2>Are you up for something?</h2><label for="farea">Roughly where? An area, not your address</label><input id="farea" class="fld" maxlength="30" placeholder="City centre" value=${area} onInput=${(e) => setArea(e.target.value)} /><div class="seg" role="group" aria-label="For how long">${[1, 3, 6].map((x) => html`<button type="button" aria-pressed=${String(x === h)} onClick=${() => setH(x)}>${plural(x, 'hour')}</button>`)}</div>${
            gps &&
            html`<${Toggle} on=${near} onChange=${(v) => {
              setNear(v);
              setPref('near', v);
            }} title="Show how far away I am" sub="To about half a kilometre, only for friends" />`
          }<button class="go" style="font-size:1.250rem" disabled=${busy}>${busy ? 'Looking for you…' : "I'm free"}</button><small>It switches off by itself. Nobody is told when you go invisible.</small></form>`
    }
    ${gps && !known() && placed.length > 0 && html`<button class="soft withicon" onClick=${findMe}><${Icon} n="pin" size=${22} /> How far away are they?</button>`}
    ${l
      .filter((x) => x.u !== me())
      .map(
        (x) =>
          html`<div class="card person full freerow" key=${x.u}><${Avatar} p=${V(x.u)} size=${46} /><span><b>${P(x.u).n}</b><small>${[x.s.area, howFar(x.s.p)].filter(Boolean).join(', ') || 'Somewhere'}</small><small>till ${clock(x.s.free)}, seen ${ago(x.s.fat || x.s.at)}</small></span><button class="soft mini" onClick=${() => {
            const g = dmWith(x.u);
            say(g, "I'm free too. Where are you?");
            openChat(g);
          }}>I'm coming</button></div>`,
      )}</div>`;
}

// ---------- my web: everyone around the story of how we met
function Web() {
  const map = stories(),
    keys = [...map.keys()],
    [sel, setSel] = useState(null),
    key = (x) => x.id || '@' + x.u,
    home = new Map();
  for (const s of keys)
    for (const x of map.get(s))
      if (!home.has(key(x))) home.set(key(x), { ...x, home: s, all: keys.filter((k) => map.get(k).some((y) => key(y) === key(x))) });
  const ppl = [...home.values()],
    W = (x) => (x.id ? (isFriend(x.id) ? P(x.id).n : '@' + P(x.id).u) : '@' + x.u),
    n = keys.length,
    at = {},
    pos = {};
  keys.forEach((s, i) => {
    const m = ppl.filter((p) => p.home === s),
      a = -1.57 + (i * 6.283) / n,
      fan = Math.max(52, m.length * 12),
      R = n < 2 ? 84 : Math.max(96, ((fan + 20) / Math.sin(Math.PI / Math.max(n, 2))) * 0.78);
    at[s] = [Math.cos(a) * R, Math.sin(a) * R];
    m.forEach((p, j) => {
      const b = a + (m.length < 2 ? 0 : (j / (m.length - 1) - 0.5) * 3.7);
      pos[key(p)] = [at[s][0] + Math.cos(b) * fan, at[s][1] + Math.sin(b) * fan];
    });
  });
  const B = [
    { o: [0, 0], w: 25, h: 25, d: 0, fix: 1 },
    ...keys.map((s) => ({ o: at[s], w: Math.min(16, s.length) * 3.7 + 14, h: 19, d: 0 })),
    ...ppl.map((p) => ({ o: pos[key(p)], w: Math.max(20, Math.min(11, W(p).length) * 3.7 + 3), h: 28, d: 8 })),
  ];
  for (let k = 0; k < 300; k++) {
    let hit = false;
    for (let i = 0; i < B.length; i++)
      for (let j = i + 1; j < B.length; j++) {
        const a = B[i],
          b = B[j],
          dx = b.o[0] - a.o[0],
          dy = b.o[1] + b.d - a.o[1] - a.d,
          X = a.w + b.w - Math.abs(dx),
          Y = a.h + b.h - Math.abs(dy);
        if (X <= 0 || Y <= 0) continue;
        hit = true;
        const q = X < Y ? 0 : 1,
          v = (q ? Y : X) * (a.fix ? 1 : 0.5) + 0.1,
          sg = (q ? dy : dx) < 0 ? -1 : 1;
        b.o[q] += sg * v;
        if (!a.fix) a.o[q] -= sg * v;
      }
    if (!hit) break;
  }
  const x0 = Math.min(...B.map((b) => b.o[0] - b.w)) - 6,
    x1 = Math.max(...B.map((b) => b.o[0] + b.w)) + 6,
    y0 = Math.min(...B.map((b) => b.o[1] + b.d - b.h)) - 6,
    y1 = Math.max(...B.map((b) => b.o[1] + b.d + b.h)) + 6,
    vw = Math.max(x1 - x0, 300);
  const L = (a, b, c, w, dash) =>
      html`<path d=${`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`} stroke=${c} stroke-width=${w} stroke-dasharray=${dash ? '4 5' : ''} />`,
    tap = (v) => ({
      role: 'button',
      tabindex: 0,
      onClick: v,
      onKeyDown: (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          v();
        }
      },
    });
  const grp = sel && map.get(sel),
    ids = grp?.filter((x) => x.id && isFriend(x.id)).map((x) => x.id) || [];
  if (!ppl.length)
    return html`<div class="empty"><${Face} av=${{ c: 3, e: 'happy', m: 'smile', t: 'cap', h: 6 }} size=${120} /><h2>Your web starts with one friend</h2><button class="go" onClick=${() => openSheet(AddFriends)}>Add friends</button></div>`;
  return html`<div class="stack"><h2>${plural(ppl.length, 'person', 'people')}, ${plural(n, 'story', 'stories')}</h2>
    <svg class="web" viewBox=${`${(x0 + x1 - vw) / 2} ${y0} ${vw} ${y1 - y0}`} role="group" aria-label="Your people, grouped by how you met">${keys.map((s) => L([0, 0], at[s], 'var(--blue)', 4))}${ppl.map((p) => p.all.map((s) => L(pos[key(p)], at[s], s === p.home ? 'var(--ink)' : 'var(--red)', s === p.home ? 2 : 3, p.wait)))}<${FaceAt} p=${my()} x="0" y="0" r="22" />
      ${ppl.map((p) => html`<g key=${key(p)} ...${tap(() => p.id && openPerson(p.id))} aria-label=${W(p)}><${FaceAt} p=${p.id ? V(p.id) : { av: { c: 8, e: 'dot', m: 'flat', t: 'none' } }} x=${pos[key(p)][0]} y=${pos[key(p)][1]} r="16" o=${p.wait ? 0.55 : 1} /><text x=${pos[key(p)][0]} y=${pos[key(p)][1] + 30} text-anchor="middle" font-size="12.500" fill="var(--ink)" stroke="var(--bg)" stroke-width="4" paint-order="stroke">${cut(W(p), 11)}</text></g>`)}
      ${keys.map((s) => {
        const t = cut(s, 16),
          w = t.length * 7.4 + 22;
        return html`<g key=${s} ...${tap(() => setSel(sel === s ? null : s))} aria-label=${s} aria-pressed=${String(sel === s)}><rect x=${at[s][0] - w / 2} y=${at[s][1] - 15} width=${w} height="30" rx="11" fill="var(--ink)" stroke=${sel === s ? 'var(--red)' : 'none'} stroke-width="4" /><text x=${at[s][0]} y=${at[s][1] + 4.5} text-anchor="middle" font-size="13" fill="var(--bg)">${t}</text></g>`;
      })}</svg>
    ${
      sel && grp
        ? html`<div class="card stack tight"><h2>${sel}</h2><p>${list(grp.map(W))}</p><div class="row">${
            ids.length > 1 &&
            html`<button class="go" onClick=${() => {
              const g = [...D.groups].find(([, x]) => x.t === sel && x.m.includes(me()));
              g ? openChat(g[0]) : openSheet(NewGroup, { name: sel, ids: ids.every(isDemo) ? ids : ids.filter((i) => !isDemo(i)) });
            }}>Group chat</button>`
          }<button class="soft" onClick=${() => openSheet(AddFriends, { story: sel })}>Add more with this story</button></div></div>`
        : html`<p>Tap a story to add people to it or chat with all of them. A red line means you know someone from two places.</p>`
    }
    <button class="go withicon" onClick=${() => openSheet(AddFriends)}><${Icon} n="add" /> Add friends</button></div>`;
}

// ---------- small world: guess who your friends' friends are
function Boxes() {
  const B = boxes(),
    F = friendsOf()
      .filter((f) => B.some((b) => b.via.includes(f)))
      .slice(0, 7),
    [sel, setSel] = useState(null),
    [seen, setSeen] = useState({}),
    [no, setNo] = useState([]),
    b = B.find((x) => x.id === sel),
    found = B.filter((x) => x.found).length;
  if (!B.length)
    return html`<div class="empty"><${Face} av=${{ c: 4, e: 'glasses', m: 'oh', t: 'bun', h: 0 }} size=${120} /><h2>No boxes yet</h2><p>When your friends add their friends, they show up here as a "?". Then you find out who they are.</p><button class="go" onClick=${() => openSheet(AddFriends)}>Add friends</button></div>`;
  const pt = (i, n, r, o = 0) => {
      const a = -1.57 + o + (i * 6.283) / n;
      return [180 + Math.cos(a) * r * 1.02, 182 + Math.sin(a) * r];
    },
    fp = Object.fromEntries(F.map((f, i) => [f, pt(i, F.length, 88)]));
  // every box sits outside, near the friends who know it
  const bp = {};
  const slots = Array.from({ length: Math.max(B.length, 6) }, (_, i) => pt(i, Math.max(B.length, 6), 152, 0.35)),
    used = new Set();
  for (const x of B) {
    const c = x.via.filter((v) => fp[v]).map((v) => fp[v]),
      m = [c.reduce((s, p) => s + p[0], 0) / (c.length || 1), c.reduce((s, p) => s + p[1], 0) / (c.length || 1)],
      i = slots
        .map((s, j) => [Math.hypot(s[0] - 180 - (m[0] - 180) * 1.7, s[1] - 182 - (m[1] - 182) * 1.7), j])
        .filter((y) => !used.has(y[1]))
        .sort((p, q) => p[0] - q[0])[0][1];
    used.add(i);
    bp[x.id] = slots[i];
  }
  const L = (a, c, on, dash) =>
      html`<path d=${`M${a[0]} ${a[1]}L${c[0]} ${c[1]}`} stroke=${on ? 'var(--red)' : 'var(--ink)'} stroke-width=${on ? 5 : 2.5} opacity=${on ? 1 : 0.4} stroke-dasharray=${dash ? '5 6' : ''} />`,
    open = (id) => {
      blip();
      setNo([]);
      setSel(id);
    };
  const c = b?.open ? clues(b) : null,
    k = seen[sel] || 0,
    right = () => {
      foundBox(sel);
      blip('win');
      confetti();
    };
  const pts = [[180, 182], ...Object.values(fp), ...Object.values(bp)],
    X0 = Math.min(...pts.map((p) => p[0])) - 34,
    X1 = Math.max(...pts.map((p) => p[0])) + 34,
    Y0 = Math.min(...pts.map((p) => p[1])) - 34,
    Y1 = Math.max(...pts.map((p) => p[1])) + 42,
    wide = Math.max(X1 - X0, 300);
  return html`<div class="stack"><h2>${found ? `${found} of ${B.filter((x) => x.open).length} found` : "Who's behind the boxes?"}</h2>
    <svg class="web" viewBox=${`${(X0 + X1 - wide) / 2} ${Y0} ${wide} ${Y1 - Y0}`} role="group" aria-label="You, your friends, and their friends as boxes">${F.map((f) => L([180, 182], fp[f], b?.via.includes(f)))}${F.flatMap(
      (f, i) =>
        F.slice(i + 1)
          .filter((g) => linkOf(g, f)?.ok)
          .map((g) => L(fp[f], fp[g])),
    )}${B.flatMap((x) => x.via.filter((v) => fp[v]).map((v) => L(fp[v], bp[x.id], x.id === sel, !x.found)))}
      <${FaceAt} p=${my()} x="180" y="182" r="24" />${F.map((f) => html`<g key=${f}><${FaceAt} p=${V(f)} x=${fp[f][0]} y=${fp[f][1]} r="18" /><text x=${fp[f][0]} y=${fp[f][1] + 33} text-anchor="middle" font-size="14" fill="var(--ink)" stroke="var(--bg)" stroke-width="4" paint-order="stroke">${P(f).n}</text></g>`)}
      ${B.map(
        (x) =>
          html`<g key=${x.id} role="button" tabindex="0" aria-label=${x.found ? (isDemo(x.id) ? P(x.id).n : '@' + P(x.id).u) : 'Mystery box'} onClick=${() => open(x.id)} onKeyDown=${(
            e,
          ) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              open(x.id);
            }
          }}>${x.found ? html`${x.id === sel && html`<circle cx=${bp[x.id][0]} cy=${bp[x.id][1]} r="27" fill="var(--red)" />`}<${FaceAt} p=${V(x.id)} x=${bp[x.id][0]} y=${bp[x.id][1]} r="20" />` : html`<rect x=${bp[x.id][0] - 25} y=${bp[x.id][1] - 25} width="50" height="50" rx="14" fill=${x.open ? 'var(--ink)' : 'var(--soft)'} stroke=${x.id === sel ? 'var(--red)' : 'none'} stroke-width="5" /><text x=${bp[x.id][0]} y=${bp[x.id][1] + 12} text-anchor="middle" font-size="34" fill=${x.open ? 'var(--bg)' : 'var(--ink)'}>?</text>`}</g>`,
      )}</svg>
    <div class="card stack tight" aria-live="polite">${
      !b
        ? html`<h2>Tap a box</h2><p>Each one is a friend of your friends. Collect clues, then guess who it is.</p>`
        : !b.open
          ? html`<h2>This one stays a ?</h2><p>They don't want to be found, so there are no clues. Nobody sees that you looked.</p>`
          : b.found
            ? html`<div class="person"><${Avatar} p=${V(b.id)} size=${56} /><span><b>${P(b.id).demo ? `It's ${P(b.id).n}!` : `It's @${P(b.id).u}!`}</b><small>You both know ${list(b.via.map((v) => P(v).n))}</small></span></div>${P(b.id).met && html`<p>${P(b.id).met}</p>`}<div class="row"><button class="soft" onClick=${() => openPerson(b.id)}>Profile</button>${
                linkOf(b.id)
                  ? html`<button class="soft" disabled>${isFriend(b.id) ? 'Friends' : 'Request sent'}</button>`
                  : html`<button class="go" onClick=${async () => {
                      toast(SENT[await askFriend(b.id, ['Small world'])] || SENT.sent);
                    }}>Small world! Add</button>`
              }</div>`
            : html`<h2>${list(b.via.map((v) => P(v).n))} ${['', 'knows', 'both know'][b.via.length] || 'all know'} this person</h2>${c.l.slice(0, k).map((x) => html`<p key=${x[1]}>${x[1]}</p>`)}${
                k < c.l.length &&
                html`<button class="go" onClick=${() => {
                  blip();
                  setSeen({ ...seen, [sel]: k + 1 });
                }}>${c.l[k][0]}</button>`
              }${
                k > 0 &&
                html`<div class="row">${c.opt.map(
                  (o) =>
                    html`<button class="soft" key=${o} disabled=${no.includes(o)} onClick=${() => {
                      if (o === c.right) return right();
                      blip('no');
                      setNo([...no, o]);
                    }}>${o}</button>`,
                )}</div>`
              }${no.length > 0 && html`<p role="status">Not ${no.at(-1)}. Get another clue or try again.</p>`}`
    }</div>
    <p><small>Only people who said yes to this in their settings can be guessed.</small></p></div>`;
}
