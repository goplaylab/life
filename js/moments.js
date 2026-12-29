// Moments: stories for a day, photos and videos for two weeks, memories for good. It has an end on purpose.
import {
  html,
  useState,
  useEffect,
  useRef,
  cx,
  ago,
  dkey,
  dfrom,
  dow,
  addDays,
  atTime,
  dayName,
  MONTH,
  list,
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
  confetti,
  confirmSheet,
  clamp,
  cut,
} from './lib.js';
import { Icon, Avatar, Faces, Scene, INTRO, Face, Img } from './art.js';
import { info, upload, mediaSrc, patch } from './store.js';
import { hoursTogether } from './bonds.js';
import {
  me,
  my,
  P,
  V,
  G,
  nameOf,
  feed,
  memories,
  storyRings,
  oldStories,
  locked,
  heart,
  heartsOf,
  notesOf,
  comment,
  uncomment,
  postMoment,
  moveMoment,
  dropMoment,
  hideMoment,
  markSeen,
  seen,
  friendsOf,
  myGroups,
  isDemo,
  dmWith,
  say,
  report,
} from './model.js';
import { HUNT } from './data.js';
import { shrink, openVideo, cleanVideo, convert, canConvert, MB, MAXS, MAXV } from './media.js';
import { openPerson } from './friends.js';
import { PickFriends } from './chat.js';

const who = (m) => (m.who || []).map(P);
const Pic = ({ m, thumb }) =>
  m.sc
    ? html`<${Scene} k=${m.sc} who=${who(m)} />`
    : m.k === 'video' && !m.th
      ? null
      : html`<${Img} f=${thumb || m.k === 'video' ? m.th || m.f : m.f} alt=${m.cap || 'Photo'} loading="lazy" />`;

export function Moments() {
  const [tab, setTab] = useState(ui.focus ? 'new' : 'new'),
    rings = storyRings(),
    l = feed(),
    idea = HUNT[Math.floor(dfrom(dkey()) / 864e5) % HUNT.length];
  useEffect(() => {
    if (ui.compose) {
      const c = ui.compose;
      ui.compose = null;
      openSheet(Add, c);
    }
    if (ui.focus) {
      const id = ui.focus;
      ui.focus = null;
      // older ones are only in memories, so open them full screen instead
      setTimeout(() => {
        const el = document.getElementById('m-' + id),
          m = !el && memories().find((x) => x.id === id);
        if (el) el.scrollIntoView({ block: 'start' });
        else if (m) show([m], 0);
      }, 80);
    }
  });
  return html`<div class="stack"><${Seg} label="View" value=${tab} onChange=${setTab} options=${[
    ['new', 'Latest'],
    ['mem', 'Memories'],
  ]} />
    ${
      tab === 'mem'
        ? html`<${Memories} />`
        : html`
    <div class="rail" role="group" aria-label="Stories"><button onClick=${() => (rings.mine ? play([rings.mine, ...rings.rest], 0) : openSheet(Add, { story: true }))}><span class=${rings.mine ? '' : 'plus'}><${Avatar} p=${my()} size=${64} ring=${rings.mine ? 'old' : ''} /></span><span>Your story</span></button>
      ${rings.rest.map((r, i) => html`<button key=${r.u} onClick=${() => play(rings.rest, i)}><${Avatar} p=${V(r.u)} size=${64} ring=${r.fresh ? 'new' : 'old'} /><span>${nameOf(r.u)}</span></button>`)}</div>
    <div class="card stack tight"><h2>What did you do in real life?</h2><div class="row"><button class="go withicon" onClick=${() => openSheet(Add, {})}><${Icon} n="camera" size=${24} /> Share a moment</button></div><small>Photo idea for today: ${idea.toLowerCase()}.</small></div>
    ${l.map((m) => html`<${Post} key=${m.id} m=${m} />`)}
    <div class="endcard"><${INTRO.hill} /><h2>${l.length ? "That's everything" : 'Nothing here yet'}</h2><p>${l.length ? 'No more to scroll. Go make the next one.' : 'Share the first moment, or go make one.'}</p><button class="red" onClick=${() => go('friends', 'free')}>Who's free now?</button></div>`
    }</div>`;
}

function Post({ m }) {
  const p = V(m.by),
    hs = heartsOf(m.id),
    on = hs.includes(me()),
    ns = notesOf(m.id),
    shut = locked(m),
    [burst, setBurst] = useState(0),
    [run, setRun] = useState(false),
    tap = useRef(0),
    vid = m.k === 'video',
    src = vid && !m.sc && mediaSrc(m.f),
    ar = m.w && m.h ? clamp(m.w / m.h, 0.7, 1.78) : 1;
  const love = () => {
      if (!on) heart(m.id);
      setBurst((b) => b + 1);
    },
    press = () => {
      const t = Date.now();
      if (t - tap.current < 320) {
        tap.current = 0;
        return love();
      }
      tap.current = t;
      if (vid && !run) return setRun(true);
      setTimeout(() => {
        if (tap.current === t && !vid) show([m], 0);
      }, 330);
    };
  return html`<article class="post" id=${'m-' + m.id}><header><button class="p" onClick=${() => (m.by === me() ? go('me') : openPerson(m.by))}><${Avatar} p=${p} size=${44} /><span class="n"><b>${nameOf(m.by)}</b><small>${ago(m.at)}${m.g && G(m.g) ? `, ${G(m.g).t}` : m.aud === 'me' ? ', only you' : ''}</small></span></button>${m.demo && html`<span class="tag">sample</span>`}<button class="ico" aria-label="More" onClick=${() => openSheet(PostMenu, { m })}><${Icon} n="more" /></button></header>
    ${
      shut
        ? html`<div class="shut"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/></svg><h2>Opens ${dayName(dkey(new Date(m.open))).toLowerCase()} at 9:00</h2><p>You were there. You'll see it in the morning.</p></div>`
        : html`<button class="media" style=${`--ar:${ar}`} aria-label=${vid ? 'Play video' : `${m.cap || 'Photo'}. Open`} onClick=${press}>${run && src ? html`<video src=${src} poster=${mediaSrc(m.th)} controls autoplay playsinline loop onClick=${(e) => e.stopPropagation()}></video>` : html`<span class=${cx('fillpic', run && m.sc && 'drive')}><${Pic} m=${m} /></span>`}${vid && !run && html`<span class="playb"><svg width="34" height="34" viewBox="0 0 24 24"><path d="M8 5l12 7-12 7z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></span>`}${burst > 0 && html`<span class="burst" key=${burst}><${Icon} n="heart" size=${112} fill=${true} /></span>`}</button>`
    }
    <div class="body">${
      !shut &&
      html`<div class="acts"><button class=${cx('ico', on && 'on')} aria-label=${on ? 'Take back your heart' : 'Love it'} aria-pressed=${String(on)} onClick=${() => {
        if (on) heart(m.id);
        else love();
      }}><${Icon} n="heart" size=${28} fill=${on} /></button><button class="ico" aria-label="Comments" onClick=${() => openSheet(Notes, { m })}><${Icon} n="note" size=${27} /></button>${hs.length > 0 && html`<${Faces} ps=${hs.map(V)} size=${28} max=${6} />`}</div>`
    }
      ${m.cap && !shut && html`<p class="cap">${m.cap}</p>`}${
        (m.who || []).some((u) => u !== m.by) &&
        html`<small>With ${list(
          m.who
            .filter((u) => u !== m.by)
            .map((u) => (u === me() ? 'you' : nameOf(u)))
            .slice(0, 5),
        )}</small>`
      }
      ${ns.length > 0 && !shut && html`<div class="notes">${ns.slice(-2).map((n) => html`<p key=${n.i}><b>${nameOf(n.u)}</b> ${n.t}</p>`)}${ns.length > 2 && html`<button class="chip" style="justify-self:start" onClick=${() => openSheet(Notes, { m })}>See all ${ns.length}</button>`}</div>`}</div></article>`;
}
function PostMenu({ m }) {
  const mine = m.by === me(),
    then = (f) => () => {
      closeAll();
      f();
    };
  return html`<${Sheet} title=${mine ? 'Your moment' : `From ${nameOf(m.by)}`}>${
    mine
      ? html`<button class="soft" onClick=${then(() => {
          moveMoment(m, { aud: m.aud === 'me' ? 'friends' : 'me' });
          toast(m.aud === 'me' ? 'Friends can see it again' : 'Only you see it now');
        })}>${m.aud === 'me' ? 'Show it to friends' : 'Only for me'}</button><button class="red" onClick=${() =>
          confirmSheet({
            title: 'Delete this moment?',
            text: 'The photo or video is gone for everyone, and nobody can bring it back.',
            yes: 'Delete',
            onYes: () => {
              closeAll();
              dropMoment(m);
              toast('Deleted');
            },
          })}>Delete</button>`
      : html`<button class="soft" onClick=${then(() => {
          hideMoment(m);
          toast('Hidden for you');
        })}>Hide this</button>${
          m.who?.includes(me()) &&
          html`<button class="soft" onClick=${then(() => {
            patch('moments', m.id, { who: m.who.filter((u) => u !== me()) });
            toast('Your tag is gone');
          })}>Remove my tag</button>`
        }<button class="soft" onClick=${() =>
          confirmSheet({
            title: 'Report this?',
            text: `You also block ${nameOf(m.by)}. The person who runs this app sees the report.`,
            yes: 'Report and block',
            onYes: () => {
              closeAll();
              report(m.by, 'Moment: ' + cut(m.cap || 'no text', 60));
            },
          })}>Report</button>`
  }<//>`;
}
function Notes({ m }) {
  const ns = notesOf(m.id),
    [t, set] = useState(''),
    send = (e) => {
      e.preventDefault();
      const v = t.trim();
      if (!v) return;
      comment(m.id, v);
      set('');
      blip();
      document.getElementById('cmt')?.focus();
    };
  return html`<${Sheet} title="Comments">${!ns.length && html`<p>No comments yet. Say something nice.</p>`}<div>${ns.map((n) => html`<div class="person" key=${n.i}><${Avatar} p=${V(n.u)} size=${40} /><span><b>${nameOf(n.u)} <small>${ago(n.at)}</small></b><span style="overflow-wrap:anywhere">${n.t}</span></span>${n.u === me() && html`<button class="ico" aria-label="Delete comment" onClick=${() => uncomment(n)}><${Icon} n="trash" size=${20} /></button>`}</div>`)}</div>
    <form style="display:flex;gap:.5rem" onSubmit=${send}><input id="cmt" class="fld" maxlength="240" aria-label="Comment" placeholder="Write a comment" autocomplete="off" value=${t} onInput=${(e) => set(e.target.value)} /><button class="go" style="flex:none" disabled=${!t.trim()}>Send</button></form><//>`;
}

// ---------- adding a photo, a video or a story
export function Add({ story = false, g = '' }) {
  const [f, setF] = useState(null),
    [busy, setBusy] = useState(''),
    [st, setSt] = useState(story);
  const pick = async (e, asStory) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setBusy('Opening…');
    try {
      if ((file.type || '').startsWith('video') || /\.(mp4|mov|webm|m4v)$/i.test(file.name)) {
        if (info.fire) throw { message: "Videos can't go to other phones yet. A photo works." };
        const v = await openVideo(file);
        setF({ k: 'video', file, ...v });
      } else {
        const s = await shrink(file);
        setF({ k: 'photo', file: s.blob, url: URL.createObjectURL(s.blob), w: s.w, h: s.h });
      }
      setSt(asStory);
    } catch (x) {
      toast(x.message || "That file won't open here.");
    }
    setBusy('');
  };
  if (f)
    return html`<${Compose} f=${f} story=${st} g=${g} back=${() => {
      URL.revokeObjectURL(f.url);
      setF(null);
    }} />`;
  const B = (id, i, t, s, acc, str) =>
    html`<label for=${id}><${Icon} n=${i} size=${34} /><b>${t}</b><small>${s}</small><input id=${id} type="file" accept=${acc} onChange=${(e) => pick(e, str)} /></label>`;
  return html`<${Sheet} title="Share a moment">${busy ? html`<p role="status"><b>${busy}</b></p>` : html`<div class="pickers">${B('up-photo', 'image', 'Photo', 'Stays in memories', 'image/*', false)}${!info.fire && B('up-video', 'video', 'Video', 'Up to a minute', 'video/*', false)}${B('up-story', 'story', 'Story', 'Gone after a day', info.fire ? 'image/*' : 'image/*,video/*', true)}</div>`}
    <p><small>${info.upload ? (info.fire ? 'Location and camera details are removed from photos before anyone sees them. Videos come later.' : 'Location and camera details are removed from photos and videos before anyone sees them.') : 'Only people invited as Editor can add photos. Ask whoever invited you.'}</small></p><//>`;
}
function Compose({ f, story, g: g0, back }) {
  const gs = myGroups().filter((g) => !g.dm && !g.demo),
    [cap, setCap] = useState(''),
    [aud, setAud] = useState(g0 && !isDemo(g0) ? g0 : 'friends'),
    [tags, setTags] = useState([]),
    [dev, setDev] = useState(false),
    [ty, setTy] = useState(50),
    [busy, setBusy] = useState(''),
    box = useRef(),
    drag = useRef(false),
    big = f.k === 'video' && (f.file.size > MAXV || f.d > MAXS + 1),
    job = useRef(null),
    pct = useRef(0),
    wants = useRef(false);
  // start on the video while they are still typing
  useEffect(() => {
    if (f.k !== 'video') return;
    job.current = cleanVideo(f.file, (p) => {
      pct.current = p;
      if (wants.current) setBusy(`Getting it ready, ${Math.round(p * 100)}%`);
    }).catch(() => null);
    return () => {
      wants.current = false;
    };
  }, []);
  const post = async () => {
    ui.busy = true;
    try {
      let file = f.file;
      if (f.k === 'video') {
        wants.current = true;
        setBusy(`Getting it ready, ${Math.round(pct.current * 100)}%`);
        file = (await job.current)?.blob;
        wants.current = false;
        if (!file && canConvert()) file = await convert(f.file, (p) => setBusy(`Making it smaller, ${Math.round(p * 100)}%`));
        if (!file) throw { message: "This phone can't get that video ready. Pick a shorter one, or an MP4." };
        if (file.size > 31 * MB) throw { message: 'Still too big. Try a shorter video.' };
      }
      setBusy('Uploading…');
      const ref = await upload(file),
        th = f.k === 'video' && f.poster ? await upload(f.poster).catch(() => null) : null;
      await postMoment({
        k: f.k,
        f: ref,
        ...(th && { th }),
        w: f.w,
        h: f.h,
        who: tags,
        ...(story ? { story: true, tx: cap.trim(), ty } : { cap: cap.trim() }),
        ...(aud === 'me' ? { aud: 'me' } : aud === 'friends' ? { aud: 'friends' } : { g: aud }),
        ...(!story && dev && { open: atTime(addDays(dkey(), 1), 540) }),
      });
      URL.revokeObjectURL(f.url);
      blip('win');
      closeAll();
      go('moments');
      toast(story ? 'Your story is up for 24 hours' : dev ? 'Saved. It opens tomorrow at 9:00' : 'Shared with your friends');
      if (!story) confetti();
    } catch (e) {
      setBusy('');
      toast(e?.message || "That didn't upload. Try again.");
    }
    ui.busy = false;
  };
  const move = (e) => {
    if (!drag.current) return;
    const r = box.current.getBoundingClientRect();
    setTy(clamp(((e.clientY - r.top) / r.height) * 100, 8, 90));
  };
  return html`<${Sheet} title=${story ? 'New story' : f.k === 'video' ? 'New video' : 'New photo'} tall onClose=${busy ? () => {} : closeSheet}>
    <div class=${cx('preview', story && 'tallp')} ref=${box} onPointerMove=${move} onPointerUp=${() => {
      drag.current = false;
    }}>${f.k === 'video' ? html`<video src=${f.url} controls=${!story} autoplay=${story} loop muted=${story} playsinline></video>` : html`<img src=${f.url} alt="Your photo" />`}${
      story &&
      cap.trim() &&
      html`<div class="words" style=${`top:${ty}%`} onPointerDown=${(e) => {
        drag.current = true;
        box.current.setPointerCapture?.(e.pointerId);
      }}><span>${cap.trim()}</span></div>`
    }</div>
    <div><label for="cap1">${story ? 'Text on the picture. Drag it where you want' : 'What happened?'}</label><input id="cap1" class="fld" maxlength=${story ? 60 : 200} placeholder=${story ? 'first run of the day' : 'Four people, one pizza, zero phones'} value=${cap} onInput=${(e) => setCap(e.target.value)} /></div>
    <div class="stack tight"><b>Who sees it?</b><div class="chips">${[['friends', 'All friends'], ...gs.map((g) => [g.id, g.t]), ['me', 'Only me']].map(([v, t]) => html`<button class="chip" key=${v} aria-pressed=${String(aud === v)} onClick=${() => setAud(v)}>${t}</button>`)}</div></div>
    ${friendsOf().length > 0 && html`<div class="stack tight"><b>Who was there?</b><${PickFriends} value=${tags} onChange=${setTags} /></div>`}
    ${!story && f.k === 'photo' && html`<${Toggle} on=${dev} onChange=${setDev} title="Open tomorrow at 9:00" sub="Nobody looks at it tonight, not even you" />`}
    ${big && !busy && html`<p><small>This video is ${Math.round(f.file.size / MB)} MB${f.d ? ` and ${Math.round(f.d)} seconds long` : ''}. Your friends get a smaller copy of up to one minute.</small></p>`}
    ${busy ? html`<button class="go" disabled role="status">${busy}</button>` : html`<div class="row"><button class="soft" onClick=${back}>Pick another</button><button class="go" onClick=${post}>${story ? 'Add to my story' : aud === 'me' ? 'Save for me' : 'Share'}</button></div>`}<//>`;
}

// ---------- full screen: stories run by themselves, photos wait
export const play = (rings, i) => {
  ui.view = {
    rings: rings.map((r) => ({ u: r.u, l: r.l })),
    i,
    k: Math.max(
      0,
      rings[i].l.findIndex((m) => !(seen().st || {})[m.id]),
    ),
  };
  bump();
};
export const show = (l, i) => {
  ui.view = { still: true, rings: [{ u: l[i].by, l }], i: 0, k: i };
  bump();
};
export function Viewer() {
  const v = ui.view,
    ring = v.rings[v.i],
    m = ring?.l[v.k],
    bar = useRef(),
    hold = useRef(false),
    t0 = useRef(0),
    root = useRef(),
    vid = useRef(),
    [reply, setReply] = useState(''),
    [focus, setFocus] = useState(false),
    close = () => {
      ui.view = null;
      bump();
    };
  const step = (d) => {
    let { i, k } = v;
    k += d;
    if (k >= v.rings[i].l.length) {
      i++;
      k = 0;
    }
    if (k < 0) {
      i--;
      k = i >= 0 ? v.rings[i].l.length - 1 : 0;
    }
    if (i < 0) return;
    if (i >= v.rings.length) return close();
    ui.view = { ...v, i, k };
    bump();
  };
  const live = useRef(step);
  live.current = step;
  useEffect(() => {
    root.current?.focus();
    const back = document.activeElement;
    return () => back?.focus?.();
  }, []);
  useEffect(() => {
    if (!m || v.still) return;
    if (!(seen().st || {})[m.id]) markSeen({ st: { [m.id]: 1 } });
    t0.current = 0;
    let last = performance.now(),
      raf,
      end = false;
    const tick = (t) => {
      const dt = t - last;
      last = t;
      if (!hold.current && !document.hidden) {
        const e = vid.current;
        let p;
        if (m.k === 'video' && e && e.duration && isFinite(e.duration)) p = e.currentTime / e.duration;
        else {
          t0.current += dt;
          p = t0.current / (m.k === 'video' ? 15000 : 5500);
        }
        if (bar.current) bar.current.style.width = Math.min(100, p * 100) + '%';
        if (p >= 0.995 && !end) {
          end = true;
          return live.current(1);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [m?.id]);
  useEffect(() => {
    hold.current = focus;
    if (vid.current) focus ? vid.current.pause() : vid.current.play?.().catch(() => {});
  }, [focus]);
  if (!m) {
    close();
    return null;
  }
  const mine = m.by === me(),
    src = !m.sc && mediaSrc(m.f),
    grab = (on) => () => {
      hold.current = on;
      if (vid.current) on ? vid.current.pause() : vid.current.play?.().catch(() => {});
    };
  const send = (e) => {
    e.preventDefault();
    const t = reply.trim();
    if (!t) return;
    say(dmWith(m.by), `About your story: ${t}`);
    setReply('');
    document.activeElement?.blur();
    toast('Sent');
  };
  return html`<div class="viewer" role="dialog" aria-modal="true" aria-label=${`${nameOf(m.by)}'s ${v.still ? 'photo' : 'story'}`} tabindex="-1" ref=${root} onKeyDown=${(
    e,
  ) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      return close();
    }
    if (focus) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  }}>
    <div class=${cx('stage', v.still && 'fit')}>${m.sc ? html`<${Scene} k=${m.sc} who=${who(m)} />` : m.k === 'video' ? html`<video key=${m.id} ref=${vid} src=${src} poster=${mediaSrc(m.th)} autoplay playsinline controls=${v.still}></video>` : html`<${Img} f=${m.f} alt=${m.cap || m.tx || 'Photo'} />`}
      ${!v.still && html`<div class="prog">${ring.l.map((x, i) => html`<i key=${x.id}><b ref=${i === v.k ? bar : null} style=${`width:${i < v.k ? 100 : 0}%`}></b></i>`)}</div>`}
      <header><${Avatar} p=${V(m.by)} size=${40} /><span>${nameOf(m.by)} <small style="color:#fff;opacity:.85">${ago(m.at)}${m.demo ? ', sample' : ''}</small></span>${
        mine &&
        html`<button class="ico" aria-label="Delete" onClick=${() => {
          hold.current = true;
          confirmSheet({
            title: 'Delete this?',
            text: 'It is gone for everyone.',
            yes: 'Delete',
            onYes: () => {
              close();
              dropMoment(m);
            },
          });
        }}><${Icon} n="trash" /></button>`
      }<button class="ico" aria-label="Close" onClick=${close}><${Icon} n="close" /></button></header>
      ${m.story && m.tx && html`<div class="words" style=${`top:${m.ty ?? 50}%`}><span>${m.tx}</span></div>`}
      ${(!v.still || ring.l.length > 1) && html`<button class="tapl" aria-label="Previous" onClick=${() => step(-1)} onPointerDown=${grab(true)} onPointerUp=${grab(false)} onPointerCancel=${grab(false)}></button><button class="tapr" aria-label="Next" onClick=${() => step(1)} onPointerDown=${grab(true)} onPointerUp=${grab(false)} onPointerCancel=${grab(false)}></button>`}
      ${
        v.still &&
        m.k !== 'video' &&
        html`<footer class="capt"><p>${m.cap || ''}</p>${
          !locked(m) &&
          html`<button class="ico" aria-label="Love it" aria-pressed=${String(heartsOf(m.id).includes(me()))} onClick=${() => heart(m.id)} style=${heartsOf(m.id).includes(me()) ? 'color:#ff5a3c' : ''}><${Icon} n="heart" size=${28} fill=${heartsOf(m.id).includes(me())} /></button>`
        }</footer>`
      }
      ${!v.still && !mine && html`<footer><form style="display:flex;gap:.5rem;flex:1" onSubmit=${send}><input id="sreply" class="fld" maxlength="200" aria-label="Reply" placeholder=${`Reply to ${nameOf(m.by)}`} autocomplete="off" value=${reply} onInput=${(e) => setReply(e.target.value)} onFocus=${() => setFocus(true)} onBlur=${() => setFocus(false)} />${reply.trim() && html`<button class="ico" aria-label="Send"><${Icon} n="send" /></button>`}</form><button class="ico" aria-label="Love it" aria-pressed=${String(heartsOf(m.id).includes(me()))} onClick=${() => heart(m.id)} style=${heartsOf(m.id).includes(me()) ? 'color:#ff5a3c' : ''}><${Icon} n="heart" size=${28} fill=${heartsOf(m.id).includes(me())} /></button></footer>`}</div></div>`;
}

// ---------- memories: a month of days that happened
function Memories() {
  const [off, setOff] = useState(0),
    now = new Date(),
    d = new Date(now.getFullYear(), now.getMonth() + off, 1),
    ym = dkey(d).slice(0, 7),
    days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(),
    all = memories(),
    by = {},
    old = oldStories();
  for (const m of all) (by[dkey(new Date(m.at))] ||= []).push(m);
  const month = all.filter((m) => dkey(new Date(m.at)).startsWith(ym)),
    folk = new Set(month.flatMap((m) => [m.by, ...(m.who || [])]).filter((u) => u !== me()));
  return html`<div class="card stats"><div><b>${hoursTogether(ym)}</b><small>hours together ${off ? 'that' : 'this'} month</small></div><div><b>${month.length}</b><small>${month.length === 1 ? 'moment' : 'moments'}</small></div><div><b>${folk.size}</b><small>${folk.size === 1 ? 'person' : 'people'} in them</small></div></div>
    <div class="card stack tight"><div class="between"><button class="ico" aria-label="Month before" onClick=${() => setOff(off - 1)}><${Icon} n="back" /></button><h2>${MONTH[d.getMonth()]} ${d.getFullYear()}</h2><button class="ico" aria-label="Month after" disabled=${off >= 0} onClick=${() => setOff(off + 1)}><${Icon} n="next" /></button></div>
      <div class="cal">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => html`<small key=${'h' + i}>${x}</small>`)}${Array.from({ length: dow(dkey(d)) }, (_, i) => html`<span key=${'e' + i}></span>`)}${Array.from(
        { length: days },
        (_, i) => {
          const k = `${ym}-${String(i + 1).padStart(2, '0')}`,
            l = by[k];
          return l
            ? html`<button class="has" key=${k} aria-label=${`${i + 1}, ${plural(l.length, 'moment')}`} onClick=${() => show(l, 0)}><${Pic} m=${l[0]} thumb=${true} /><b>${i + 1}</b></button>`
            : html`<span key=${k} class=${k === dkey() ? 'now' : ''}>${i + 1}</span>`;
        },
      )}</div></div>
    ${!all.length && html`<div class="empty"><${Face} av=${{ c: 2, e: 'happy', m: 'smile', t: 'short', h: 1 }} size=${110} /><p>Every photo you share lands on its day.</p></div>`}
    ${
      old.length > 0 &&
      html`<div class="card stack tight"><h2>Your old stories</h2><p>Your friends can't see these any more. Keep the good ones.</p>${old.map(
        (m) =>
          html`<div class="person" key=${m.id}><span style="width:3.200rem;height:3.200rem;border-radius:.8rem;overflow:hidden;flex:none;display:block" class="fillpic"><${Pic} m=${m} thumb=${true} /></span><span><b>${m.tx || 'Story'}</b><small>${ago(m.at)}</small></span><button class="soft mini" onClick=${() => {
            moveMoment(m, { story: false, cap: m.tx || '', aud: 'me' });
            toast('Kept in your memories, only for you');
          }}>Keep</button><button class="ico" aria-label="Delete story" onClick=${() => confirmSheet({ title: 'Delete this story?', text: 'It is gone for good.', yes: 'Delete', onYes: () => dropMoment(m) })}><${Icon} n="trash" size=${20} /></button></div>`,
      )}</div>`
    }`;
}
