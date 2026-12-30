// The friends map. Nobody is on it by default: each person shows themselves, picks who may see it and for how long.
// The browser asks too. When the time is up, or with one tap, the place is deleted.
import { html, useState, useEffect, toast, blip, openSheet, clock, ago, plural, list, Seg, Toggle, bump } from './lib.js';
import { Icon, Avatar } from './art.js';
import { D, info, put, patch, del, watchMap } from './store.js';
import { me, my, P, V, friendsOf, isFriend, isDemo, blocked, dmWith } from './model.js';
import { LiveMap, around, somewhere } from './bigmap.js';
import { gps, here, flat, rough, metres, way, now } from './seek.js';
import { openChat } from './chat.js';
import { AddFriends } from './friends.js';

const MIN = 6e4;
export const canShow = () => !!info.fire && window.isSecureContext && 'geolocation' in navigator;
const share = () => D.me.get('share') || {};
// until when am I on the map? 0: I'm not
export const sharing = () => (share().until > Date.now() ? share().until : 0);
export const leftOn = () => share().until > 0 && !sharing();
export const hide = () => {
  del('places', me()).catch(() => {});
  return patch('me', 'share', { until: 0 });
};
const dist = (a, b) => {
  const f = flat(a, b);
  return Math.hypot(f.x, f.y);
};

// my phone while I'm on the map, whatever screen is open. It only sends when I moved, or every three minutes to say "still here"
export function beacon() {
  let last = null,
    at = 0;
  const send = () => {
    const s = share();
    if (!gps.p || !sharing() || Date.now() - gps.at > 5 * MIN) return;
    const p = s.rough ? rough(gps.p) : gps.p.map((x) => +x.toFixed(5)),
      far = last ? dist(last, p) : Infinity,
      t = Date.now() - at;
    if (last && (t < 20000 || (far < Math.max(25, gps.acc / 2) && t < 3 * MIN))) return;
    last = p;
    at = Date.now();
    put('places', me(), {
      p,
      acc: s.rough ? 500 : gps.acc,
      at: now() - (Date.now() - gps.at),
      until: s.until,
      who: s.who || null,
      ...(s.rough && { rough: true }),
    }).catch(() => {});
  };
  const took = (x) => {
    Object.assign(gps, { p: [x.coords.latitude, x.coords.longitude], acc: Math.round(x.coords.accuracy), at: Date.now(), err: '' });
    send();
  };
  const watch = navigator.geolocation.watchPosition(took, (e) => (gps.err = e.code === 1 ? 'no' : 'weak'), {
      enableHighAccuracy: true,
      maximumAge: 10000,
      timeout: 30000,
    }),
    beat = setInterval(async () => {
      if (document.hidden) return;
      if (Date.now() - gps.at > 2 * MIN) await here(); // somebody who sits still gets no news from the GPS
      send();
    }, 20000);
  send();
  return () => {
    clearInterval(beat);
    navigator.geolocation.clearWatch(watch);
  };
}

const places = () => {
  const no = blocked();
  return [...D.places]
    .filter(([u, x]) => u !== me() && isFriend(u) && !no.includes(u) && x.until > Date.now())
    .map(([u, x]) => ({ ...x, u }))
    .sort((a, b) => b.at - a.at);
};
const when = (x) => (now() - x.at < 2 * MIN ? 'now' : ago(x.at));

export function FriendsMap() {
  const [, tick] = useState(0),
    [v, set] = useState(null),
    [busy, setBusy] = useState(false),
    l = places(),
    on = sharing(),
    mine = gps.p && (on || Date.now() - gps.at < 30 * MIN) ? gps.p : null;
  const find = async () => {
    setBusy(true);
    const p = await here(); // the browser may ask. Only this phone knows the answer
    setBusy(false);
    if (p) set(null);
    return p;
  };
  useEffect(() => {
    watchMap(true);
    // allowed before? Then show me right away
    navigator.permissions
      ?.query({ name: 'geolocation' })
      .then((x) => x.state === 'granted' && find())
      .catch(() => {});
    const t = setInterval(() => tick((x) => x + 1), 15000);
    // friends' places whose time is up go away for good
    const out = setTimeout(() => {
      for (const [u, x] of D.places) if (u !== me() && x.until < now() - MIN) del('places', u).catch(() => {});
    }, 6000);
    return () => {
      clearInterval(t);
      clearTimeout(out);
      watchMap(false);
    };
  }, []);
  const all = [...(mine ? [mine] : []), ...l.map((x) => x.p)],
    pins = [
      ...l.map((x) => ({ id: x.u, p: x.p, face: V(x.u), name: `${P(x.u).n}, ${when(x)}`, acc: x.acc, rough: x.rough, dim: now() - x.at > 10 * MIN })),
      ...(mine ? [{ id: me(), p: mine, face: my(), name: 'You', acc: gps.acc, me: true }] : []),
    ];
  return html`<div class="stack"><${LiveMap} home=${all.length ? around(all) : somewhere()} view=${v} set=${set} pins=${pins} label=${all.length ? `Map with ${[mine && 'you', ...l.map((x) => P(x.u).n)].filter(Boolean).join(', ')}` : 'Map'}>${
    !mine &&
    html`<button class="go withicon whereami" disabled=${busy} onClick=${async () => {
      if (!(await find()))
        toast(gps.err === 'no' ? 'Your phone said no. Allow location for this page in its settings' : 'No GPS here. Try it near a window or outside');
    }}><${Icon} n="pin" size=${20} /> ${busy ? 'Looking for you…' : 'Where am I?'}</button>`
  }<//>${mine && !on && html`<small>Only you see yourself on this map.</small>`}
    ${on ? html`<${OnMap} until=${on} />` : html`<${GoOn} />`}
    ${l.map(
      (x) =>
        html`<div class="card person full freerow" key=${x.u}><button style="background:none;padding:0;min-height:0" aria-label=${`Show ${P(x.u).n} on the map`} onClick=${() => {
          set(around([x.p]));
          document.getElementById('main')?.scrollTo({ top: 0, behavior: 'smooth' });
        }}><${Avatar} p=${V(x.u)} size=${46} /></button><span><b>${P(x.u).n}</b><small>${[when(x) === 'now' ? 'here now' : `here ${when(x)}`, mine && dist(mine, x.p) > 30 && `${metres(dist(mine, x.p))} ${way(mine, x.p)}`, x.rough && 'roughly'].filter(Boolean).join(', ')}</small><small>on the map till ${clock(x.until)}</small></span><button class="soft mini" onClick=${() => openChat(dmWith(x.u))}>Message</button><a class="soft mini btn" target="_blank" rel="noopener noreferrer" href=${`https://www.google.com/maps/search/?api=1&query=${x.p[0]},${x.p[1]}`}>Go</a></div>`,
    )}
    ${!l.length && html`<p class="card">${friendsOf().some((u) => !isDemo(u)) ? 'None of your friends are on the map right now. They show up here when they switch it on too.' : html`You need friends on Life first. <button class="soft mini" onClick=${() => openSheet(AddFriends)}>Add friends</button>`}</p>`}</div>`;
}
const midnight = () => new Date().setHours(23, 59, 59, 0);
function GoOn() {
  const fs = friendsOf().filter((u) => !isDemo(u)),
    was = share(),
    [h, setH] = useState(1),
    [some, setSome] = useState(was.who?.filter((u) => fs.includes(u)) || null),
    [soft, setSoft] = useState(!!was.rough),
    [busy, setBusy] = useState(false),
    n = some ? some.length : fs.length;
  if (!fs.length) return null;
  const go = async () => {
    setBusy(true);
    const p = await here(); // here the browser asks
    setBusy(false);
    if (!p) {
      bump();
      return toast(
        gps.err === 'no' ? 'Your phone said no. Allow location for this page in its settings' : 'No GPS here. Try it near a window or outside',
      );
    }
    const until = h ? Date.now() + h * 60 * MIN : Math.max(midnight(), Date.now() + 10 * MIN);
    await patch('me', 'share', { until, who: some, rough: soft }).catch(() => {});
    blip('win');
    toast(`${plural(n, 'friend')} can see you till ${clock(until)}`);
  };
  return html`<div class="card stack tight"><h2>Nobody can see you</h2><p>Want your friends to see where you are? You choose who and for how long, then it stops by itself.</p>
    <b>For how long?</b><${Seg} label="For how long" value=${h} onChange=${setH} options=${[
      [1, '1 hour'],
      [4, '4 hours'],
      [0, 'Till midnight'],
    ]} />
    <b>Who can see you?</b><div class="chips"><button class="chip" aria-pressed=${String(!some)} onClick=${() => {
      blip();
      setSome(some ? null : []);
    }}>All friends</button>${fs.map(
      (u) =>
        html`<button class="chip" key=${u} aria-pressed=${String(!some || some.includes(u))} onClick=${() => {
          blip();
          setSome(!some ? [u] : some.includes(u) ? some.filter((x) => x !== u) : [...some, u]);
        }}><${Avatar} p=${V(u)} size=${28} />${P(u).n}</button>`,
    )}</div>
    <${Toggle} on=${soft} onChange=${setSoft} title="Only roughly" sub="Rounded to about half a kilometre" />
    <button class="go" style="min-height:3.500rem;font-size:1.200rem" disabled=${busy || !n} onClick=${go}>${busy ? 'Looking for you…' : `Show me to ${plural(n, 'friend')}`}</button><small>Your phone asks you too. It only works while Life is open. When you close it, they see how old your spot is.</small></div>`;
}
function OnMap({ until }) {
  const s = share(),
    fs = friendsOf().filter((u) => !isDemo(u) && (!s.who || s.who.includes(u)));
  return html`<div class="card dark stack tight"><h2>You're on the map till ${clock(until)}</h2><p>${fs.length ? `${list(fs.slice(0, 5).map((u) => P(u).n))}${fs.length > 5 ? ` and ${fs.length - 5} more` : ''} can see ${s.rough ? 'roughly where' : 'exactly where'} you are.` : 'None of your friends can see you.'}${gps.err === 'no' ? ' But your phone blocks the location right now.' : ''}</p><button class="red" onClick=${() => {
    hide();
    blip('ok');
    toast('Gone. Nobody sees where you are');
  }}>Hide me</button></div>`;
}
