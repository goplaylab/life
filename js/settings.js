// My profile, settings, activity, invites and the daily limit.
import {
  html,
  useState,
  useEffect,
  useRef,
  ago,
  dkey,
  plural,
  ui,
  bump,
  go,
  openSheet,
  closeSheet,
  closeAll,
  Sheet,
  Seg,
  Toggle,
  toast,
  blip,
  confirmSheet,
  copyText,
} from './lib.js';
import { Icon, Avatar, INTRO, Logo, Img } from './art.js';
import { D, info, patch, upload, dropMedia, usage, myData, wipe } from './store.js';
import { obstacle, isOn, turnOn, turnOff } from './notify.js';
import { Password } from './login.js';
import {
  me,
  my,
  P,
  V,
  nameOf,
  pref,
  setPref,
  friendsOf,
  memories,
  blocked,
  unblock,
  activity,
  markSeen,
  accept,
  inviteLink,
  decline,
  isDemo,
  knows,
} from './model.js';
import { INTS } from './data.js';
import { FaceMaker, PhotoPick, TypeBadge, randomFace } from './intro.js';
import { Cropper, MB } from './media.js';
import { openPerson, AddFriends } from './friends.js';
import { openChat } from './chat.js';
import { openPlan } from './plan.js';
import { show } from './moments.js';
import { MyRank, hoursTogether } from './bonds.js';
import { DealNews } from './nearby.js';
import { openPin, pinLine } from './pins.js';
import { kin, myRole } from './kin.js';

export const VERSION = '1.0';
const saveMe = (part) => patch('profiles', me(), part);

export function Me() {
  if (ui.sub.me === 'settings') return html`<${Settings} />`;
  const p = my(),
    pics = memories().filter((m) => m.by === me()),
    n = friendsOf().length;
  return html`<div class="stack"><div class="stack center tight"><button style="background:none;padding:0;border-radius:50%;min-height:0" aria-label="Edit my picture" onClick=${() => openSheet(EditMe)}><${Avatar} p=${p} size=${132} /></button><h1>${p.n}</h1><button class="chip" onClick=${() => copyText('@' + p.u, 'Username copied')} aria-label=${`Copy username ${p.u}`}><${Icon} n="lock" size=${18} />@${p.u}</button><${TypeBadge} ty=${p.ty} />${p.bio && html`<p>${p.bio}</p>`}</div>
    ${info.fire && html`<${Password} short />`}
    <div class="row"><button class="go withicon" onClick=${() => openSheet(EditMe)}><${Icon} n="edit" size=${22} /> Edit profile</button><button class="soft withicon" onClick=${() => go('me', 'settings')}><${Icon} n="gear" size=${22} /> Settings</button></div>
    <div class="card stats"><div><b>${n}</b><small>${n === 1 ? 'friend' : 'friends'}</small></div><div><b>${hoursTogether()}</b><small>hours together this month</small></div><div><b>${pics.length}</b><small>${pics.length === 1 ? 'moment' : 'moments'} shared</small></div></div>
    <${MyRank} />
    <div class="card stack tight"><div class="between"><h2>What I'm into</h2><button class="soft mini" onClick=${() => {
      ui.redo = true;
      bump();
    }}>Change</button></div><div class="chips">${(p.a?.ints || []).map((i) => html`<span class="chip" key=${i}><${Icon} n=${i} size=${18} />${INTS[i]}</span>`)}</div></div>
    ${
      pics.length > 0
        ? html`<div class="card stack tight"><h2>My moments</h2><div class="grid3">${pics.slice(0, 12).map((m, i) => html`<button key=${m.id} aria-label=${m.cap || 'Open'} onClick=${() => show(pics, i)}><${Img} f=${m.th || m.f} loading="lazy" /></button>`)}</div></div>`
        : html`<button class="card" style="text-align:left" onClick=${() => {
            ui.compose = {};
            go('moments');
          }}><h2>No moments yet</h2><p style="font-weight:500">Your first photo shows up here.</p></button>`
    }
    <div class="card dark stack tight"><h2>Life is better with your people in it</h2><p>${info.mode === 'shared' ? 'Invite them and you share one app: real chat, plans, photos and stories.' : 'Share the link with them. Each phone keeps its own things for now.'}</p><button class="red" onClick=${() => openSheet(Invite)}>Invite friends</button></div></div>`;
}
export function EditMe() {
  const p = my(),
    [n, setN] = useState(p.n),
    [bio, setBio] = useState(p.bio || ''),
    [av, setAv] = useState(p.av),
    [ph, setPh] = useState(p.ph),
    [crop, setCrop] = useState(null),
    [busy, setBusy] = useState(false),
    last = useRef(ph),
    unused = (x) => x && x !== my()?.ph && dropMedia(x);
  last.current = ph;
  useEffect(() => () => unused(last.current), []); // closed without saving
  if (crop)
    return html`<${Sheet} title="Your photo" tall><${Cropper} src=${crop} onCancel=${() => setCrop(null)} onDone=${async (b) => {
      try {
        const ref = await upload(b);
        unused(ph);
        setPh(ref);
        setCrop(null);
      } catch (e) {
        toast(e.message || "That photo couldn't be saved.");
        setCrop(null);
      }
    }} /><//>`;
  const save = async () => {
    setBusy(true);
    const old = p.ph;
    const ok = await saveMe({ n: n.trim(), bio: bio.trim(), av, ph: ph || null }).then(
      () => true,
      () => false,
    );
    if (ok && old && old !== ph) dropMedia(old);
    blip('ok');
    closeSheet();
    toast('Saved');
  };
  return html`<${Sheet} title="Edit profile" tall>${
    ph
      ? html`<div class="stack center tight"><${Avatar} p=${{ av, ph }} size=${150} /><div class="row" style="width:100%"><${PhotoPick} cls="soft withicon" onPick=${setCrop}><${Icon} n="camera" size=${22} /> New photo<//><button class="soft" onClick=${() => {
          unused(ph);
          setPh(null);
        }}>Remove photo</button></div></div>`
      : html`<${FaceMaker} av=${av} onChange=${setAv} /><div class="row"><button class="soft withicon" onClick=${() => {
          blip();
          setAv(randomFace());
        }}><${Icon} n="dice" size=${22} /> Surprise me</button><${PhotoPick} cls="soft withicon" onPick=${setCrop}><${Icon} n="camera" size=${22} /> Use a photo<//></div>`
  }
    <div><label for="en">Name</label><input id="en" class="fld" maxlength="24" value=${n} onInput=${(e) => setN(e.target.value)} /></div><div><label for="eb">One line about you</label><input id="eb" class="fld" maxlength="60" placeholder="If it has wheels, yes." value=${bio} onInput=${(e) => setBio(e.target.value)} /></div>
    <div><b class="withicon"><${Icon} n="lock" size=${18} /> @${p.u}</b><p><small>Your username is yours for good and never changes. That way friends always find you, and nobody can pretend to be you.</small></p></div><button class="go" disabled=${busy || n.trim().length < 2} onClick=${save}>${busy ? 'Saving…' : 'Save'}</button><//>`;
}

// ---------- settings. Every switch here does something
const GROUND = [
  ['sunny', '#ffd23f', 'Sunny'],
  ['sky', '#9ad5ff', 'Sky'],
  ['peach', '#ffbd9c', 'Peach'],
  ['mint', '#a4e6ba', 'Mint'],
  ['lilac', '#d5c0ff', 'Lilac'],
];
function Settings() {
  const p = my(),
    bl = blocked(),
    rep = info.owner ? [...D.reports].flatMap(([u, r]) => Object.entries(r.l || {}).map(([k, why]) => ({ u, k, why }))).filter((r) => r.why) : [];
  return html`<div class="stack">
    <div class="card stack tight"><h2>Look</h2><div class="grounds" role="group" aria-label="Colour">${GROUND.map(
      ([k, c, t]) =>
        html`<button key=${k} style=${`background:${c}`} aria-label=${t} title=${t} aria-pressed=${String(pref('ground') === k)} onClick=${() => {
          blip();
          setPref('ground', k);
        }}>${pref('ground') === k && html`<${Icon} n="check" size=${26} />`}</button>`,
    )}</div>
      <${Seg} label="Theme" value=${pref('look')} onChange=${(v) => setPref('look', v)} options=${[
        ['auto', 'Auto'],
        ['light', 'Day'],
        ['dark', 'Night'],
      ]} />
      <${Toggle} on=${pref('big')} onChange=${(v) => setPref('big', v)} title="Bigger text" /><${Toggle} on=${pref('motion')} onChange=${(v) => setPref('motion', v)} title="Animations" sub="Confetti, bouncing friends, sliding cards" /></div>
    ${info.own && html`<${Notify} />`}
    ${info.fire && html`<${Password} />`}
    <div class="card"><h2>Sound and touch</h2><${Toggle} on=${pref('sound')} onChange=${(v) => {
      setPref('sound', v);
      if (v) setTimeout(() => blip('win'), 50);
    }} title="Sounds" /><${Toggle} on=${pref('buzz')} onChange=${(v) => setPref('buzz', v)} title="Vibration" sub="Works on Android phones" /></div>
    <div class="card stack tight"><h2>My time in here</h2><p>Today: ${plural(Math.round(used() / 60), 'minute')}. Set a limit and Life tells you to go outside.</p><${Seg} label="Daily limit" value=${pref('limit')} onChange=${(v) => setPref('limit', v)} options=${[
      [0, 'Off'],
      [10, '10 min'],
      [20, '20 min'],
      [30, '30 min'],
    ]} /></div>
    <div class="card stack tight"><h2>Who can find me</h2><b>Friend requests from</b><${Seg} label="Friend requests" value=${p.req} onChange=${(v) => saveMe({ req: v })} options=${[...(p.adult ? [['all', 'Everyone']] : []), ['fof', 'Friends of friends'], ['none', 'Nobody']]} /><div><${Toggle} on=${p.meet !== false} onChange=${(v) => saveMe({ meet: v })} title="Suggest me in Meet people" sub=${p.adult ? (info.fire ? 'Only to friends of your friends' : 'Strangers see your username, drawn face and interests') : 'Only to under 18s who share a friend with you'} /><${Toggle} on=${p.box !== false} onChange=${(v) => saveMe({ box: v })} title='Be guessable in small world' sub='Off means you stay a "?" and give no clues' /></div>
      <button class="soft withicon" onClick=${() => openSheet(WhoSees)}><${Icon} n="eye" size=${22} /> Who can see what?</button></div>
    <div class="card"><h2>Sample friends</h2><${Toggle} on=${pref('samples')} onChange=${(v) => {
      setPref('samples', v);
      ui.sub.chat = null;
      toast(v ? 'Maja, Luka, Nik, Zala and Tilen are back' : 'Only real people now');
    }} title="Show sample friends" sub="Made-up people to try things with. Switch them off when your real friends are here" /></div>
    ${
      bl.length > 0 &&
      html`<div class="card"><h2>Blocked</h2>${bl.map(
        (id) =>
          html`<div class="person" key=${id}><${Avatar} p=${{ av: P(id).av }} size=${42} /><span><b>@${P(id).u || 'gone'}</b></span><button class="soft mini" onClick=${() => {
            unblock(id);
            toast('Unblocked');
          }}>Unblock</button></div>`,
      )}</div>`
    }
    <${MyData} />
    ${
      info.owner &&
      info.mode === 'shared' &&
      html`<div class="card stack tight"><h2>For you as the owner</h2><p>${rep.length ? `${plural(rep.length, 'report')} from people using Life:` : 'No reports. When someone reports a person, you see it here.'}</p>${rep
        .slice(-10)
        .map(
          (r) =>
            html`<div class="between" key=${r.u + r.k}><p><b>@${P(r.k.split('~')[0]).u || 'gone'}</b>: ${r.why}</p><button class="soft mini" onClick=${() => patch('reports', r.u, { l: { [r.k]: 0 } })}>Done</button>${
              info.own &&
              D.profiles.has(r.k.split('~')[0]) &&
              html`<button class="soft mini" onClick=${() => putOut(r.k.split('~')[0])}>Remove</button>`
            }</div>`,
        )}${rep.length > 0 && !info.own && html`<p><small>To remove somebody from Life, take them out in the share menu.</small></p>`}${info.own && html`<button class="soft" onClick=${() => openSheet(Everyone)}>Everyone on this Life</button>`}</div>`
    }
    <div class="card stack tight center"><${Logo} size=${44} /><p>Version ${VERSION}. The app that wants you to close it.</p><p><small>Built with Preact, htm, Mediabunny and the font Baloo 2.</small></p><button class="soft mini" onClick=${() => {
      ui.coach = 0;
      bump();
    }}>Show me around again</button></div></div>`;
}
// only on our own server: there the phone can be told when somebody needs you
const STOP = {
  http: 'They need the https address of your Life.',
  apple: 'On an iPhone, put Life on your Home Screen first: tap Share, then "Add to Home Screen". Open it from there and come back here.',
  old: "This browser can't show them.",
  no: "You blocked them for Life. Allow them in your browser's settings, then come back.",
};
function Notify() {
  const [on, set] = useState(false),
    [busy, setBusy] = useState(false),
    no = obstacle();
  useEffect(() => {
    let here = true;
    isOn().then((x) => here && set(x));
    return () => {
      here = false;
    };
  }, []);
  return html`<div class="card"><h2>Notifications</h2>${
    no
      ? html`<p>${STOP[no]}</p>`
      : html`<${Toggle} on=${on} disabled=${busy} title="When a friend needs me" sub="Nudges, plans, games, private messages, friend requests and comments" onChange=${async (
          v,
        ) => {
          setBusy(true);
          const ok = await (v ? turnOn() : turnOff().then(() => false)).catch((e) => toast(e?.message || "That didn't work. Try again."));
          set(ok === true);
          setBusy(false);
          if (ok) toast('You hear from Life when somebody needs you');
          bump();
        }} />${on && html`<${Toggle} on=${pref('chats')} title="Every group message too" sub="That can be a lot" onChange=${(v) => setPref('chats', v)} />`}`
  }</div>`;
}
const home = () => (info.link || location.origin).split('/#')[0]; // the address that other phones can reach
const Pair = ({ code }) =>
  html`<${Qr} text=${`${home()}/#join-${code}`} /><p style="font-size:2rem;font-weight:800;letter-spacing:.08em;text-align:center">${code.slice(0, 4)} ${code.slice(4)}</p>`;
const putOut = (id) =>
  confirmSheet({
    title: `Remove @${P(id).u}?`,
    text: 'Their profile, messages and photos are deleted, and they can only come back with a new invite.',
    yes: 'Remove',
    onYes: async () => {
      await info.own.remove(id).then(
        () => toast(`Gone. There's a new invite code now`),
        (e) => toast(e.message),
      );
      info.link = await info.own.invite().catch(() => info.link);
      bump();
    },
  });
// for whoever runs our own server: put people out, or let somebody back in who has a new phone
function Everyone() {
  const [x, set] = useState(null),
    l = [...D.profiles.keys()].filter((id) => id !== me() && !isDemo(id));
  if (x)
    return html`<${Sheet} title=${`@${P(x.id).u}`}>${
      x.code
        ? html`<p>Only @${P(x.id).u} should scan this, with the new phone. It works for ten minutes.</p><${Pair} code=${x.code} />`
        : html`<button class="go" onClick=${() =>
            info.own.pair(x.id).then(
              (code) => set({ ...x, code }),
              (e) => toast(e.message),
            )}>Make a login code</button><small>For a new phone, or when Life asks for a code again.</small><button class="soft" onClick=${() => putOut(x.id)}>Remove from this Life</button>`
    }<//>`;
  return html`<${Sheet} title="Everyone on this Life">${!l.length && html`<p>Only you so far. Invite somebody!</p>`}${l.map(
    (id) =>
      html`<button class="person" key=${id} onClick=${() => set({ id })}><${Avatar} p=${V(id)} size=${46} /><span><b>@${P(id).u}</b>${knows(id) && html`<small>${P(id).n}</small>`}</span><${Icon} n="next" size=${20} /></button>`,
  )}<//>`;
}
function MyData() {
  const [u, set] = useState(null),
    [pair, setPair] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let on = true;
    usage()
      .then((x) => on && set(x))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, []);
  const size = (b) => (b > 1024 * MB ? `${(b / 1024 / MB).toFixed(1)} GB` : `${(b / MB).toFixed(1)} MB`),
    save = async () => {
      const data = JSON.stringify(myData(), null, 2);
      try {
        if (info.save) await info.save.save({ filename: `life-${my().u}.json`, data });
        else {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
          a.download = `life-${my().u}.json`;
          a.click();
        }
      } catch {
        await copyText(data, 'Copied your data instead');
      }
    };
  return html`<div class="card stack tight"><h2>My data</h2><p>${info.mode === 'shared' ? (info.fire ? 'Saved online, so your friends get it. Photos you have seen stay on this phone too.' : 'Saved in the app, so you see the same Life on every device you sign in on.') : info.saves ? 'Saved on this device only.' : "This browser doesn't let Life save, so everything is gone when you close it."}</p>${u && html`<div><div class="meter" role="img" aria-label=${`${size(u.used)} of ${size(u.max)} used`}><i style=${`width:${Math.max(1.5, Math.min(100, (u.used / u.max) * 100))}%`}></i></div><small>${size(u.used)} of ${size(u.max)} used${info.mode === 'shared' ? ' by everyone together' : ''}</small></div>`}
    ${info.own && (pair ? html`<div class="card soft stack tight"><p>Scan this with the other phone. Or open <b>${home().replace(/^https?:\/\//, '')}</b> there and type the code. It works for ten minutes.</p><${Pair} code=${pair} /></div>` : html`<button class="soft" onClick=${() => info.own.pair().then(setPair, (e) => toast(e.message))}>Use Life on another phone</button>`)}
    <div class="row"><button class="soft withicon" onClick=${save}><${Icon} n="down" size=${22} /> Download</button><button class="soft" disabled=${busy} onClick=${() =>
      confirmSheet({
        title: 'Delete everything?',
        text: `Your profile, @${my().u}, your messages, plans, photos and videos are deleted ${info.mode === 'shared' ? 'for everyone' : 'from this device'}. This can't be undone.`,
        yes: 'Delete my Life',
        onYes: async () => {
          setBusy(true);
          const ok = await wipe().then(
            () => true,
            () => false,
          );
          setBusy(false);
          if (!ok) return toast('Not everything could be deleted. Try again when you have internet.');
          ui.sub = {};
          ui.tab = 'chat';
          bump();
        },
      })}>${busy ? 'Deleting…' : 'Delete everything'}</button></div></div>`;
}
function WhoSees() {
  const R = [
    ['Strangers', 'Your username, drawn face, type and interests. Never your name, photo or moments.'],
    ['Friends of friends', 'The same, plus that you share a friend. In small world they can guess who you are, if you allow it.'],
    ['Friends', 'Your name, photo, stories, moments, and the area you type when you tap "I\'m free".'],
    ['Your group', 'When you are busy and how much energy you have. Buddy never tells them how you feel or what you can spend.'],
    ...(info.fire
      ? [['Friends map', 'Your place, only the friends you pick, and only until the time you set. Hide yourself any time with one tap.']]
      : []),
    ['Only you', 'Your mood, your fun ratings, moments you keep for yourself, your blocked list.'],
    ...(info.net ? [['Players in hide and seek', 'Where you are at each ping, only while the game runs. Then it is forgotten.']] : []),
  ];
  return html`<${Sheet} title="Who can see what?">${R.map(([t, d]) => html`<div key=${t}><h3>${t}</h3><p>${d}</p></div>`)}<div class="card soft"><p>${info.fire ? 'Everything is kept on Firebase, a service by Google, in the EU. Its rules only hand out what is meant for you. Whoever runs this Life could open the database, so keep real secrets out of it.' : info.own ? 'Everything is kept on the computer that runs this Life. Whoever owns it could open its files. Everyone else only gets what is meant for them.' : info.mode === 'shared' ? 'Only you can change your profile, check-in, comments and answers. Still, this is an early version: everyone invited as Editor could technically dig up shared chats, budgets and uploads behind the scenes. Invite people you trust, and keep secrets out of it.' : 'Right now everything stays in this browser.'}</p></div><//>`;
}
// a code to scan is quicker than an address to type
export function Qr({ text }) {
  const [m, set] = useState(null);
  useEffect(() => {
    let on = true;
    import('../vendor/qr.js').then(
      (x) => on && set(x.qr(text)),
      () => {},
    );
    return () => {
      on = false;
    };
  }, [text]);
  if (!m) return null;
  const n = m.length + 8,
    d = m.map((r, y) => r.map((on, x) => (on ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')).join('');
  return html`<svg class="qr" viewBox=${`0 0 ${n} ${n}`} role="img" aria-label="QR code with the link" shape-rendering="crispEdges"><path d=${`M0 0h${n}v${n}H0z`} fill="#fff" /><path d=${d} fill="#1b1730" /></svg>`;
}
export function Invite({ c = '' }) {
  const p = my(),
    text = `Join me on Life, the app that wants you to close it. My username is @${p.u}.`,
    [mine, set] = useState(() => info.net && inviteLink('', c)),
    link = mine || (info.mode === 'shared' ? '' : location.href.split('#')[0]);
  useEffect(() => {
    // the owner may have changed the code since I opened the app
    info.own?.invite().then(
      (l) => {
        info.link = l;
        set(inviteLink('', c));
      },
      () => {},
    );
  }, []);
  return html`<${Sheet} title=${c ? `Invite your ${kin(c).n.toLowerCase()}` : 'Invite friends'}>${c && html`<div class="card soft person full"><span class="pine">${kin(c).e}</span><span><b>Only for your ${kin(c).n.toLowerCase()}</b><small>Whoever opens it is your ${kin(c).n.toLowerCase()}, and you're their ${myRole(c).n.toLowerCase()}</small></span></div>`}${
    info.fire
      ? html`<p>Sitting next to each other? They scan this with their camera and you're friends right away. Or send them the link.</p><${Qr} text=${link} />`
      : info.own
        ? html`<p>Sitting next to each other? They scan this. If your Life runs at home without a tunnel, they need to be on your Wi-Fi.</p><${Qr} text=${link} />`
        : info.mode === 'shared'
          ? html`<ul class="why">${[
              [
                'share',
                "Open Life in a browser, tap Share, and invite your friend's email as Editor. The Claude phone app can't share yet, and only Editors can chat and add photos.",
              ],
              ['smile', 'They open the invite with a free Claude account, 18 or older, and make their own profile.'],
              ['add', 'You add each other by username, with the story of how you met.'],
            ].map(
              ([i, t], k) => html`<li key=${k} style="padding:.3rem 0"><${Icon} n=${i} /><span>${t}</span></li>`,
            )}</ul><claude-share hidden><button class="go wide">Open sharing</button></claude-share><p><small>Up to 50 people. Editors could also change the app itself, so invite people you trust.</small></p>`
          : html`<p>Send them the link. They make their own profile on their phone. Chat and photos between phones need the shared version of the app.</p>`
  }
    <div class="card soft stack tight"><p style="overflow-wrap:anywhere">${text}${info.net ? ' ' + link : ''}</p><button class="go" onClick=${() => copyText(`${text} ${link}`.trim(), 'Invite copied')}>Copy the ${info.net ? 'invite' : 'text'}</button>${link && navigator.share && html`<button style="background:var(--card)" onClick=${() => navigator.share({ text, url: link }).catch(() => {})}>Send it</button>`}${info.fire && html`<small>Whoever opens it becomes your friend, so only give it to people you know. It works for about a week.</small>`}${info.own && html`<small>The code in the link opens the door, so only give it to friends.</small>`}</div>${!c && html`<button class="soft withicon" onClick=${() => openSheet(AddFriends)}><${Icon} n="add" size=${22} /> Add dad, a coach, a classmate…</button>`}<//>`;
}

// ---------- the bell
export function Activity() {
  const [l] = useState(activity),
    old = useState(() => D.me.get('seen')?.act || 0)[0];
  useEffect(() => {
    if (l.length) markSeen({ act: Date.now() });
  }, []);
  const T = {
    req: (x) => `wants to be friends${x.r.s.length ? `: ${x.r.s.join(', ')}` : ''}`,
    yes: () => "said yes, you're friends",
    note: (x) => `commented: "${x.t}"`,
    heart: () => 'loves your moment',
    tag: (x) => `was with you${x.m.cap ? `: "${x.m.cap}"` : ''}`,
    plan: (x) => `asks: ${x.p.t}?`,
    pin: (x) => `pinned ${pinLine(x.p)}`,
    took: (x) => `is in on ${pinLine(x.p)}`,
    wish: (x) => `wants it too: ${x.t}`,
    nudge: () => 'says: we need you',
  };
  const tap = (x) => {
    if (x.k === 'plan') return openPlan(x.p.id);
    if (x.k === 'pin' || x.k === 'took') return openPin(x.p.id);
    if (x.k === 'nudge') return openChat(x.g);
    if (x.k === 'wish') {
      closeAll();
      return go('plan');
    }
    if (x.m) {
      ui.focus = x.m.id;
      closeAll();
      return go('moments');
    }
    openPerson(x.u);
  };
  return html`<${Sheet} title="What's new"><${DealNews} />${!l.length && html`<p>All quiet. That's a good sign, go outside.</p>`}<div style="padding-left:.35rem">${l.map((x, i) => html`<div key=${i} style=${x.at > old ? '' : 'opacity:.75'}><button class="person" onClick=${() => tap(x)}><${Avatar} p=${V(x.u)} size=${46} ring=${x.at > old ? 'new' : ''} /><span style="padding-left:.2rem"><b>${isDemo(x.u) && !knows(x.u) ? P(x.u).n : nameOf(x.u)}</b><span style="font-weight:500;overflow-wrap:anywhere">${T[x.k](x)}</span><small>${ago(x.at)}</small></span></button>${x.k === 'req' && D.links.get(x.r.id) && !D.links.get(x.r.id).ok && html`<div class="row" style="padding-bottom:.6rem"><button class="soft mini" onClick=${() => decline(x.r.id)}>Not now</button><button class="go mini" onClick=${() => accept(x.r.id)}>Accept</button></div>`}</div>`)}</div>${
    info.own &&
    !obstacle() &&
    Notification.permission === 'default' &&
    html`<button class="soft" onClick=${() => {
      closeAll();
      go('me', 'settings');
    }}>Get these as notifications</button>`
  }<//>`;
}

// ---------- daily limit: counts only while the app is on screen
const KEY = 'life-use',
  read = () => {
    try {
      const x = JSON.parse(localStorage.getItem(KEY));
      return x?.d === dkey() ? x : { d: dkey(), s: 0, more: 0 };
    } catch {
      return { d: dkey(), s: 0, more: 0 };
    }
  };
let use = read();
export const used = () => (use.d === dkey() ? use.s : 0);
const keep = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(use));
  } catch {}
};
setInterval(() => {
  if (document.hidden || !my()) return;
  if (use.d !== dkey()) use = { d: dkey(), s: 0, more: 0 };
  const was = tooLong();
  use.s += 5;
  keep();
  if (!was && tooLong()) bump();
}, 5000);
export const tooLong = () => {
  const l = pref('limit');
  return l > 0 && used() >= l * 60 + (use.more || 0) * 60;
};
export const Pause = () =>
  html`<div class="pause" role="dialog" aria-modal="true" aria-label="Time to go outside"><${INTRO.hill} /><h1>That was ${plural(Math.round(used() / 60), 'minute')}. Go live.</h1><p>You set this limit yourself, and you were right.</p><button class="go wide" onClick=${() => {
    toast('Close me. I mean it.');
  }}>Okay, I'm out</button><button class="soft" onClick=${() => {
    use.more = (use.more || 0) + 5;
    keep();
    bump();
  }}>5 more minutes</button></div>`;
