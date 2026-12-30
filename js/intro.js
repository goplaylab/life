// First start: three pictures, who you are, a username for good, a face, seven questions, your type.
import { html, useState, useEffect, useRef, cx, uname, bump, ui, toast, blip, confetti, shuffle, go, wait, copyText } from './lib.js';
import { Icon, Face, Avatar, Head, HEAD, HAIR, EYES, MOUTH, TOPS, INTRO, Crew, Logo } from './art.js';
import { D, info, put, patch, upload, dropMedia, nameRule, nameFree, claimName, freeName, fallBack, loadSamples } from './store.js';
import { ASK, TYPES, typeOf, match } from './data.js';
import { my, me, P, addContact, makePlan, openGroups, isDemo, byName, askFriend } from './model.js';
import { kin, flip } from './kin.js';
import { openImage, Cropper } from './media.js';

const KEY = 'life-intro';
const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};
const keep = ({ crop, ...d }) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {}
};
const any = (a) => a[Math.floor(Math.random() * a.length)];
export const randomFace = () => ({
  c: Math.floor(Math.random() * HEAD.length),
  e: any(EYES),
  m: any(MOUTH),
  t: any(TOPS),
  h: Math.floor(Math.random() * HAIR.length),
});
// everyone starts with a different, friendly face
const startFace = () => ({ ...randomFace(), e: any(['dot', 'happy', 'wink']), m: any(['smile', 'grin']) });
export const nameIdeas = (n) => {
  const b =
      uname(n)
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 9) || 'life',
    r = () => 10 + Math.floor(Math.random() * 989);
  return shuffle([`${b}_${r()}`, `${b}.goes`, `not_${b}`, `${b}_out`, `${b}${r()}`, `just.${b}`, `${b}_irl`, `${b}.offline`])
    .map(uname)
    .filter((x) => !nameRule(x));
};

// ---------- pieces that settings reuse
export function FaceMaker({ av, onChange }) {
  const [part, set] = useState('c'),
    tabs = [
      ['c', 'Colour'],
      ['t', 'Top'],
      ['h', 'Hair'],
      ['e', 'Eyes'],
      ['m', 'Mouth'],
    ];
  const opts = { c: HEAD.map((_, i) => i), t: TOPS, h: HAIR.map((_, i) => i), e: EYES, m: MOUTH }[part];
  return html`<div class="stack"><div class="facebox"><${Face} av=${av} size=${200} /></div>
    <div class="seg" role="group" aria-label="Part of the face">${tabs.map(([k, t]) => html`<button aria-pressed=${String(k === part)} onClick=${() => set(k)}>${t}</button>`)}</div>
    <div class="parts" role="group" aria-label="Options">${opts.map(
      (o, i) =>
        html`<button key=${part + o} aria-pressed=${String(av[part] === o)} aria-label=${`${tabs.find((t) => t[0] === part)[1]} ${i + 1}`} onClick=${() => {
          blip();
          onChange({ ...av, [part]: o, ...(part === 'h' && av.t === 'none' ? { t: 'short' } : {}) });
        }}>${part === 'c' ? html`<span class="sw2" style=${`background:${HEAD[o]}`}></span>` : part === 'h' ? html`<span class="sw2" style=${`background:${HAIR[o]};box-shadow:inset 0 0 0 2px rgba(29,24,48,.2)`}></span>` : html`<${Face} av=${{ ...av, [part]: o }} size=${58} />`}</button>`,
    )}</div></div>`;
}
export function PhotoPick({ onPick, children, cls = 'soft wide withicon' }) {
  const ref = useRef(),
    [busy, set] = useState(false);
  return html`<button class=${cls} disabled=${busy} onClick=${() => ref.current.click()}>${children}</button><input ref=${ref} type="file" accept="image/*" hidden aria-label="Choose a photo" onChange=${async (
    e,
  ) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    set(true);
    try {
      onPick(await openImage(f));
    } catch (x) {
      toast(x.message);
    }
    set(false);
  }} />`;
}
export function Question({ q, value, onChange }) {
  const many = !!q.min,
    v = many ? value || [] : value;
  const tap = (o) => {
    blip();
    if (!many) return onChange(o);
    if (v.includes(o)) return onChange(v.filter((x) => x !== o));
    onChange(q.max && v.length >= q.max ? [...v.slice(1), o] : [...v, o]);
  };
  return html`<h1>${q.q}</h1>${q.sub && html`<p class="lead">${q.sub}</p>`}<div class=${q.grid ? 'optgrid' : 'stack tight'} style="gap:.6rem" role="group" aria-label=${q.q}>${q.o.map(([o, t, i]) => html`<button class="opt" key=${o} aria-pressed=${String(many ? v.includes(o) : v === o)} onClick=${() => tap(o)}><span><${Icon} n=${i} /></span>${t}</button>`)}</div>`;
}
export const TypeBadge = ({ ty }) => {
  const t = TYPES[ty] || TYPES.spark;
  return html`<span class="type" style=${`background:${t.c};color:${t.t}`}><${Icon} n=${t.i} size=${20} />${t.n}</span>`;
};

function ToHome() {
  const [done, set] = useState(false),
    b = info.fire.by();
  return done
    ? html`<p class="center" role="status"><b>Copied.</b> Now open Life from your Home Screen, then tap Friends, Add friends and Paste invite link.</p>`
    : html`<button class="soft" onClick=${async () => set(await copyText(`${info.fire.link}-${b.u}-${b.k}${b.g ? '-' + b.g : ''}${b.r ? '~' + b.r : ''}`, 'Invite copied'))}>Life is on my Home Screen</button>`;
}

// ---------- the flow
const FULL = ['hello', 'table', 'photos', 'name', 'user', 'face', ...ASK.map((q) => 'q:' + q.k), 'type', 'rules'];
export function Intro({ redo }) {
  const steps = redo ? [...ASK.map((q) => 'q:' + q.k), 'type'] : FULL,
    start = redo ? { i: 0, a: { ...my()?.a } } : { i: 0, n: '', u: '', av: startFace(), a: {}, ...load() };
  const [d, set] = useState(start),
    [busy, setBusy] = useState(false),
    box = useRef(),
    i = Math.min(d.i, steps.length - 1),
    s = steps[i],
    q = s.startsWith('q:') && ASK.find((x) => 'q:' + x.k === s);
  const up = (part) =>
    set((o) => {
      const n = { ...o, ...part };
      if (!redo) keep(n);
      return n;
    });
  const next = () => {
      blip();
      up({ i: Math.min(i + 1, steps.length - 1) });
    },
    back = () => (i ? up({ i: i - 1 }) : redo && end());
  const end = () => {
    ui.redo = false;
    bump();
  };
  useEffect(() => {
    box.current?.scrollTo(0, 0);
    box.current?.querySelector('h1')?.focus?.();
  }, [i]);
  useEffect(() => {
    if (s === 'type') {
      blip('win');
      confetti();
    }
  }, [s]);

  // username: check while typing, claim it on Continue
  const [ok, setOk] = useState('');
  const idea = useRef(null);
  useEffect(() => {
    if (s !== 'user') return;
    if (!d.u) {
      const old = info.legacy?.me;
      const u = old && old !== 'you_123' && !nameRule(uname(old)) ? uname(old) : nameIdeas(d.n)[0];
      up({ u });
    }
  }, [s]);
  useEffect(() => {
    if (s !== 'user' || !d.u) return;
    const bad = nameRule(d.u);
    if (bad) return setOk(bad);
    if (d.mine === d.u) return setOk('ok');
    setOk('…');
    let live = true;
    const t = setTimeout(async () => {
      const f = await nameFree(d.u);
      if (live) setOk(f ? 'ok' : 'Taken. Try another one.');
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [d.u, s]);
  const claim = async () => {
    setBusy(true);
    if (info.slow) await Promise.race([info.linked, wait(9000)]);
    const r = await claimName(d.u);
    setBusy(false);
    if (r === 'taken') return setOk('Just taken. Try another one.');
    if (r === 'error') return toast('No connection right now. Try again.');
    if (r === 'readonly') {
      fallBack();
      toast('You have your own copy on this device.');
    }
    if (d.mine && d.mine !== d.u) freeName(d.mine); // the one I picked first is free again
    up({ mine: d.u, i: i + 1 });
    blip('ok');
  };
  const finish = async () => {
    setBusy(true);
    const a = { size: 2, free: [], ints: [], goal: [], ...d.a };
    if (redo) {
      await patch('profiles', me(), { a, ty: typeOf(a) }).catch(() => {});
      setBusy(false);
      toast('Your answers are updated');
      return end();
    }
    const p = {
      u: d.u,
      n: d.n.trim(),
      av: d.av,
      ph: d.ph || null,
      a,
      ty: typeOf(a),
      bio: '',
      adult: !!d.adult,
      meet: d.meet ?? !!d.adult,
      box: d.box ?? true,
      req: d.req || (d.adult ? 'all' : 'fof'),
      at: Date.now(),
    };
    const by = info.net?.by();
    info.net?.met();
    try {
      await put('profiles', me(), p);
    } catch (e) {
      if (e?.code === 'invalid_argument') {
        fallBack();
        await put('profiles', me(), p);
      }
    }
    loadSamples(); // they know me now, and tomorrow the crown moves on
    moveOld();
    if (crowd && inv && inv !== d.u && !nameRule(inv)) {
      await info.fire?.find([inv]);
      const id = byName(inv);
      id
        ? askFriend(id, ['Life invite', ...(by?.u === inv && by.g ? ['g:' + by.g] : [])], by?.u === inv ? by.k : '', by?.u === inv ? flip(by.r) : '')
        : addContact(inv, ['Life invite']);
    }
    try {
      localStorage.removeItem(KEY);
    } catch {}
    openGroups();
    setBusy(false);
    ui.coach = 0;
    go('chat');
    confetti();
    blip('win');
  };
  // somebody real is already here, so most likely one of them sent the invite
  const crowd = !!info.fire || (info.mode === 'shared' && [...D.profiles.keys()].some((id) => !isDemo(id) && id !== me())),
    inv = d.inv ?? info.net?.by()?.u ?? '';
  useEffect(() => {
    if (s !== 'rules' || !info.fire || nameRule(inv)) return;
    const t = setTimeout(() => info.fire.find([inv]).then(bump), 400);
    return () => clearTimeout(t);
  }, [inv, s]);
  const ty = typeOf(d.a),
    T = TYPES[ty],
    fits =
      s === 'type'
        ? [...D.profiles]
            .filter(([id, p]) => p.a?.ints && id !== me() && p.meet !== false)
            .map(([id, p]) => ({ id, ...match({ size: 2, free: [], ints: [], ...d.a }, p.a) }))
            .sort((x, y) => y.n - x.n)
            .slice(0, 3)
        : [];
  const ready = q
    ? q.min
      ? (d.a[q.k] || []).length >= q.min
      : d.a[q.k] !== undefined
    : s === 'name'
      ? d.n.trim().length > 1 && d.adult !== undefined
      : s === 'user'
        ? ok === 'ok'
        : !d.crop;
  const pct = s === 'hello' ? 0 : Math.round(((i + 1) / steps.length) * 100),
    later = q && !redo && !ready;

  const body = () => {
    if (s === 'hello')
      return html`${INTRO.hill()}<${Logo} size=${72} /><p class="lead"><b>The app that wants you to close it.</b><br />Find your people, pick something, go outside.</p>`;
    if (s === 'table')
      return html`${INTRO.table()}<h1>One picks. Everyone shows up.</h1><p class="lead">The first friend awake wears the crown and decides what you do. If one chair stays empty, that friend hears it from all of you.</p>`;
    if (s === 'photos')
      return html`${INTRO.photos()}<h1>Live it now, look at it tomorrow</h1><p class="lead">Share photos, stories and videos with friends only. There's no endless feed, and group photos can wait until the morning.</p>`;
    if (s === 'name')
      return html`<h1>What do your friends call you?</h1><div><label for="nm" class="lead">Your name. Only friends see it.</label><input id="nm" class="fld" maxlength="24" autocomplete="given-name" value=${d.n} onInput=${(e) => up({ n: e.target.value })} onKeyDown=${(e) => e.key === 'Enter' && ready && next()} placeholder="Your first name" /></div>
      <p class="lead"><b>How old are you?</b> Under 18s and adults are never matched with each other.</p><div class="stack tight" style="gap:.6rem">${[
        [false, 'Under 18', 'shield'],
        [true, '18 or older', 'check'],
      ].map(
        ([v, t, ic]) =>
          html`<button class="opt" aria-pressed=${String(d.adult === v)} onClick=${() => {
            blip();
            up({ adult: v });
          }}><span><${Icon} n=${ic} /></span>${t}</button>`,
      )}</div>`;
    if (s === 'user')
      return html`<h1>Pick your username</h1><p class="lead">Strangers see this instead of your name, so leave your full name out. <b>It's yours for good, you can't change it later.</b></p>
      <div><label for="un" class="lead">Username</label><input id="un" class="fld" style="font-size:1.500rem;font-weight:700" maxlength="16" autocomplete="off" autocapitalize="none" spellcheck="false" value=${d.u} onInput=${(e) => up({ u: uname(e.target.value) })} onKeyDown=${(e) => e.key === 'Enter' && ready && !busy && claim()} aria-describedby="uok" /><p id="uok" role="status" class=${ok === 'ok' ? 'ok withicon' : 'bad'} style="min-height:1.500rem;margin-top:.4rem">${ok === 'ok' ? html`<${Icon} n="check" size=${20} /> @${d.u} is free` : ok === '…' ? 'Checking…' : ok}</p></div>
      <div class="chips">${(idea.current ||= nameIdeas(d.n).slice(0, 4)).map((x) => html`<button class="chip" onClick=${() => up({ u: x })}>${x}</button>`)}<button class="chip" aria-label="More ideas" onClick=${() => {
        idea.current = nameIdeas(d.n).slice(0, 4);
        up({});
      }}><${Icon} n="dice" size=${20} /></button></div>`;
    if (s === 'face')
      return d.crop
        ? html`<h1>Your photo</h1><${Cropper} src=${d.crop} onCancel=${() => set((o) => ({ ...o, crop: null }))} onDone=${async (b) => {
            try {
              const ref = await upload(b);
              dropMedia(d.ph);
              set((o) => {
                const n = { ...o, ph: ref, crop: null };
                keep(n);
                return n;
              });
            } catch (e) {
              toast(e.message || "That photo couldn't be saved.");
              set((o) => ({ ...o, crop: null }));
            }
          }} />`
        : html`<h1>${d.ph ? 'Looking good' : 'Make your face'}</h1>${
            d.ph
              ? html`<div class="stack center"><${Avatar} p=${d} size=${190} /><p class="lead">Your friends see this photo. Strangers see your drawn face.</p><button class="soft wide" onClick=${() => {
                  dropMedia(d.ph);
                  up({ ph: null });
                }}>Use a drawn face instead</button></div>`
              : html`<${FaceMaker} av=${d.av} onChange=${(av) => up({ av })} /><div class="row"><button class="soft withicon" onClick=${() => {
                  blip();
                  up({ av: randomFace() });
                }}><${Icon} n="dice" /> Surprise me</button><${PhotoPick} cls="soft withicon" onPick=${(c) => set((o) => ({ ...o, crop: c }))}><${Icon} n="camera" /> Use a photo<//></div>`
          }`;
    if (q)
      return html`<${Question} q=${q} value=${d.a[q.k]} onChange=${(v) => {
        up({ a: { ...d.a, [q.k]: v } });
        if (!q.min)
          setTimeout(
            () =>
              set((o) => {
                const n = { ...o, i: Math.min(i + 1, steps.length - 1) };
                if (!redo) keep(n);
                return n;
              }),
            260,
          );
      }} />${!q.grid && html`<${Crew} av=${d.av || my()?.av} n=${Math.min(5, Math.max(0, ASK.indexOf(q) - 1))} cls=${'k' + (q.o.length + (q.sub ? 1 : 0))} />`}`;
    if (s === 'type')
      return html`<div class="badge" style=${`background:${T.c};color:${T.t}`}><span class="em"><${Icon} n=${T.i} /></span><p><b>${d.n || my()?.n ? `${(d.n || my()?.n).trim()}, you're` : "You're"}</b></p><h1>${T.n}</h1><p class="lead">${T.d}</p></div>
      <div class="card stack tight"><h2>You'd click with</h2><p>${TYPES[T.p[0]].n} and ${TYPES[T.p[1]].n}</p>${fits.map((f) => html`<div class="person" key=${f.id}><${Avatar} p=${{ av: P(f.id).av }} size=${48} /><span><b>@${P(f.id).u}${P(f.id).demo ? html` <span class="tag">sample</span>` : ''}</b><small>${f.why[0]}</small></span><b>${f.n}%</b></div>`)}</div>`;
    if (s === 'rules')
      return html`<h1>Who can find you?</h1><p class="lead">You can change this any time in Settings.</p><div class="card">
      ${[
        [
          'meet',
          'Suggest me to people like me',
          d.adult
            ? info.fire
              ? 'Friends of friends see your username and drawn face'
              : 'They see your username and drawn face'
            : 'Only friends of your friends, under 18 too',
          d.meet ?? !!d.adult,
        ],
        ['box', 'Be a "?" in small world', 'Friends of friends can guess who you are', d.box ?? true],
      ].map(
        ([k, t, sub, v]) =>
          html`<button class="setrow" role="switch" aria-checked=${String(v)} onClick=${() => up({ [k]: !v })}><span><b>${t}</b><small>${sub}</small></span><i class="sw"></i></button>`,
      )}</div>
      <div class="stack tight"><b>Who can send friend requests?</b><div class="seg">${[...(d.adult ? [['all', 'Everyone']] : []), ['fof', 'Friends of friends'], ['none', 'Nobody']].map(([v, t]) => html`<button aria-pressed=${String((d.req || (d.adult ? 'all' : 'fof')) === v)} onClick=${() => up({ req: v })}>${t}</button>`)}</div></div>
      ${kin(info.net?.by()?.r) && info.net.by().u === inv && html`<div class="card soft person full"><span class="pine">${kin(info.net.by().r).e}</span><span><b>You're @${inv}'s ${kin(info.net.by().r).n.toLowerCase()}</b><small>That's what the link says. You can change it later.</small></span></div>`}
      ${crowd && html`<div><label for="inv" class="lead">Did a friend invite you? Type their username or paste their link</label><input id="inv" class="fld" maxlength="300" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="You can leave this empty" value=${inv} onInput=${(e) => up({ inv: info.net?.take?.(e.target.value)?.u || uname(e.target.value) })} />${inv && html`<p role="status" class=${byName(inv) ? 'ok withicon' : ''} style="margin-top:.4rem">${byName(inv) ? html`<${Icon} n="check" size=${20} /> I tell @${inv} that you're here` : 'Nobody with that username yet'}</p>`}</div>`}
      <p class="lead"><b>One promise:</b> meet new people in a public place, bring a friend the first time, and never share your address.</p>`;
  };
  return html`<div class="intro">${s === 'hello' ? html`<div class="bar1"></div>` : html`<div class="bar1"><button class="ico" aria-label="Back" onClick=${back}><${Icon} n="back" /></button><div class="prog1" role="progressbar" aria-valuenow=${pct} aria-valuemin="0" aria-valuemax="100" aria-label="Progress"><i style=${`width:${pct}%`}></i></div>${redo ? html`<button class="ico" aria-label="Close" onClick=${end}><${Icon} n="close" /></button>` : html`<span style="width:.5rem"></span>`}</div>`}
    <div class=${cx('mid1', ['hello', 'table', 'photos'].includes(s) && 'pic', q && !q.grid && 'crewed')} ref=${box} key=${s}>${body()}</div>
    <div class="foot">${s === 'rules' || (redo && s === 'type') ? html`<button class="go" disabled=${busy} onClick=${finish}>${busy ? 'Saving…' : redo ? 'Save my answers' : "I'm in"}</button>` : s === 'user' ? html`<button class="go" disabled=${!ready || busy} onClick=${claim}>${busy ? 'Saving your spot…' : 'This is me'}</button>` : q && !q.min && !ready ? html`<p class="center"><small>${later ? 'Tap the one that fits best' : ''}</small></p>` : html`<button class="go" disabled=${!ready} onClick=${next}>${s === 'hello' ? "Let's go" : q?.min && !ready ? (q.min > 1 ? `Pick ${q.min - (d.a[q.k] || []).length} more` : 'Pick at least one') : 'Continue'}</button>`}${
      s === 'hello' &&
      info.net &&
      html`<button class="soft" onClick=${() => {
        ui.back = true;
        bump();
      }}>I have a profile already</button>`
    }${
      // on an iPhone every link opens in Safari, and Safari knows nothing about the Life on the Home Screen
      s === 'hello' && info.fire && navigator.standalone === false && info.fire.by() && html`<${ToHome} />`
    }</div></div>`;
}
// a private Life on somebody's own server: you need the code from the invite, or from your other phone
export function Gate() {
  const back = !info.gate, // somebody who has a profile, on a new phone
    link = back ? '' : info.own?.code,
    [c, set] = useState(link),
    [busy, setBusy] = useState(false),
    [bad, setBad] = useState('');
  const join = async (code) => {
    setBusy(true);
    setBad('');
    try {
      await (info.gate || info.own.join)(code.trim());
      history.replaceState(null, '', location.pathname);
      if (back) location.reload();
    } catch (e) {
      setBad(e?.message || "That didn't work. Try again.");
      setBusy(false);
    }
  };
  useEffect(() => {
    if (link) join(link);
  }, []);
  if (info.fire) return html`<${Login} />`;
  return html`<form class="intro" onSubmit=${(e) => {
    e.preventDefault();
    if (c.trim() && !busy) join(c);
  }}><div class="bar1"></div><div class="mid1 pic gate">${INTRO.hill()}<h1>${back ? 'Welcome back' : 'This Life belongs to a group of friends'}</h1>
    <div style="width:100%;text-align:left"><label for="code" class="lead">${back ? 'Your login code' : 'The code from your invite'}</label><input id="code" class="fld" style="font-size:1.500rem;font-weight:700" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="20" value=${c} onInput=${(e) => set(e.target.value)} />${bad && html`<p class="bad" role="status" style="margin-top:.4rem">${bad}</p>`}</div>
    <p><small>${back ? 'On your other phone, open Settings and tap "Use Life on another phone". No other phone? The owner of this Life can make you a code in their Settings.' : 'Already on Life with another phone? There, open Settings and tap "Use Life on another phone".'}</small></p></div>
    <div class="foot"><button class="go" disabled=${busy || !c.trim()}>${busy ? 'Opening the door…' : 'Let me in'}</button>${
      back &&
      html`<button type="button" class="soft" onClick=${() => {
        ui.back = false;
        bump();
      }}>I'm new here</button>`
    }</div></form>`;
}
// on Firebase: my username and the password I set on my first phone
function Login() {
  const [u, setU] = useState(''),
    [pw, setPw] = useState(''),
    [busy, setBusy] = useState(false),
    [bad, setBad] = useState('');
  return html`<form class="intro" onSubmit=${async (e) => {
    e.preventDefault();
    if (busy || !u || !pw) return;
    setBusy(true);
    setBad('');
    try {
      await info.fire.login(u, pw);
      location.reload();
    } catch (x) {
      setBad(x?.message || "That didn't work. Try again.");
      setBusy(false);
    }
  }}><div class="bar1"></div><div class="mid1 pic gate">${INTRO.hill()}<h1>Welcome back</h1>
    <div style="width:100%;text-align:left"><label for="lu" class="lead">Username</label><input id="lu" class="fld" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="16" value=${u} onInput=${(e) => setU(uname(e.target.value))} /><label for="lp" class="lead" style="display:block;margin-top:.8rem">Password</label><input id="lp" class="fld" type="password" autocomplete="current-password" maxlength="100" value=${pw} onInput=${(e) => setPw(e.target.value)} />${bad && html`<p class="bad" role="status" style="margin-top:.4rem">${bad}</p>`}</div>
    <p><small>No password yet? On your other phone, open Settings in Life and tap "Set a password".</small></p></div>
    <div class="foot"><button class="go" disabled=${busy || !u || !pw}>${busy ? 'Opening the door…' : 'Let me in'}</button><button type="button" class="soft" onClick=${() => {
      ui.back = false;
      bump();
    }}>I'm new here</button></div></form>`;
}
// people and routines saved in the first prototype come along
function moveOld() {
  try {
    const w = info.legacy;
    if (!w?.p || localStorage.getItem('life-web-moved')) return;
    localStorage.setItem('life-web-moved', '1');
    for (const p of w.p)
      if (!p.d && !/^(maja|luka|nik|zala|tilen)/.test(p.n.toLowerCase())) {
        const u = uname(p.n);
        if (u && !nameRule(u)) addContact(u, p.g.map((i) => w.g.find((g) => g.id === i)?.t).filter(Boolean));
      }
    for (const r of w.r || [])
      if (!(r.t === 'Gym' && r.w === 'Nik')) makePlan({ t: r.t, m: [me()], g: null, rep: r.d, a: r.h, b: r.h + 90, place: r.w ? `with ${r.w}` : '' });
  } catch {}
}

// ---------- the short tour after the intro
export const TOUR = [
  ['chat', 'Chat', 'Your groups live here. Tap All to see every chat, and the pin to put a vote or a shared order on top.'],
  ['plan', 'Plan', 'Your week, your routines, help when three groups want the same Friday, and a list of things to do together this year.'],
  ['moments', 'Moments', 'Photos, stories and videos from real life. Friends only, and it has an end. Tap the camera again to add one.'],
  ['friends', 'Friends', "Add your people here and say who they are to you: dad, coach, best friend. Can't find something? Tap the search on top."],
  ['play', 'Play', 'City games and party games for when everyone is there.'],
];
export function Coach() {
  const i = ui.coach,
    t = TOUR[i],
    [y, sy] = useState(0);
  useEffect(() => {
    const b = document.querySelector(`nav [data-t=${t[0]}]`);
    sy(b ? b.getBoundingClientRect().top : 0);
    go(t[0]);
  }, [i]);
  const next = () => {
    blip();
    if (i + 1 < TOUR.length) ui.coach = i + 1;
    else {
      ui.coach = -1;
      go('chat');
    }
    bump();
  };
  return html`<div class="coach" role="dialog" aria-modal="true" aria-label="Tour"><div><div class="tip" style=${`--at:${10 + i * 20};--y:${y}`}><div class="between"><h2>${t[1]}</h2><small>${i + 1} of ${TOUR.length}</small></div><p>${t[2]}</p><div class="row"><button class="soft" onClick=${() => {
    ui.coach = -1;
    go('chat');
  }}>Skip</button><button class="go" onClick=${next}>${i + 1 < TOUR.length ? 'Next' : 'Start living'}</button></div></div></div></div>`;
}
export { Head };
