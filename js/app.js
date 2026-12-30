// The frame: top bar, tabs, sheets, tour, and starting up.
import { html, render, useLive, useEffect, useErrorBoundary, ui, bump, go, openSheet, closeSheet, closeAll, useAwake } from './lib.js';
import { Icon, Avatar, Face, Logo } from './art.js';
import { boot, info } from './store.js';
import {
  my,
  applyPrefs,
  unread,
  myGroups,
  news,
  requestsIn,
  meetContacts,
  waitingHere,
  contacts,
  withKey,
  joiners,
  kinKeys,
  kinIn,
  letIn,
  accept,
  askFriend,
  byName,
  isFriend,
  openGroups,
  storyRings,
} from './model.js';
import { flip } from './kin.js';
import { Find } from './find.js';
import { Intro, Coach, Gate } from './intro.js';
import { Chat } from './chat.js';
import { Plan } from './plan.js';
import { Moments, Viewer, Add } from './moments.js';
import { Friends } from './friends.js';
import { Play, playTitle } from './play.js';
import { running, engine, callFor } from './seek.js';
import { bondNews, celebrate } from './bonds.js';
import { dealNews } from './nearby.js';
import { sharing, beacon, hide, leftOn } from './map.js';
import { Me, Activity, Pause, tooLong } from './settings.js';

const SUB = { map: 'Friends map', meet: 'Meet people', free: 'Free now', web: 'My web', boxes: 'Small world', settings: 'Settings' };
const TABS = [
  ['chat', 'Chat', 'chat', Chat],
  ['plan', 'Plan', 'plan', Plan],
  ['moments', 'Moments', 'camera', Moments],
  ['friends', 'Friends', 'friends', Friends],
  ['play', 'Play', 'play', Play],
];
const back = () => go(ui.tab, null);

// one broken screen must not take the whole app down
function Safe({ children, sheet }) {
  const [err, again] = useErrorBoundary((e) => console.error(e));
  if (!err) return children;
  if (sheet) return html`<div class="toasts"><div class="toast">That didn't work.<button onClick=${closeAll}>Close</button></div></div>`;
  return html`<div class="empty"><${Face} av=${{ c: 0, e: 'sleepy', m: 'oh', t: 'spikes', h: 3 }} size=${120} /><h2>Oops, this screen fell over</h2><p>Your things are safe. Try again, or open another tab.</p><button class="go" onClick=${again}>Try again</button></div>`;
}

// and if the frame itself breaks, say so instead of freezing
function Whole() {
  const [err, again] = useErrorBoundary((e) => console.error(e));
  if (!err) return html`<${App} />`;
  return html`<div class="splash" style="padding:1.500rem;text-align:center"><${Logo} size=${72} /><h2>Life tripped over something</h2><p>Your things are safe.</p><button class="go" onClick=${again}>Try again</button></div>`;
}
function App() {
  useLive();
  const mine =
    my()?.u && !ui.booting
      ? myGroups()
          .filter((g) => !g.demo)
          .map((g) => g.id)
          .sort()
          .join() + info.known
      : '';
  useEffect(() => {
    if (mine) openGroups();
  }, [mine]); // the first one here today takes the crown
  const came = my()?.u && !ui.booting ? waitingHere() : '';
  useEffect(() => {
    if (came) meetContacts();
  }, [came]); // somebody I invited has joined
  const keyed = my()?.u && info.net ? withKey() : '';
  useEffect(() => {
    if (keyed) keyed.split(',').forEach((id) => accept(id));
  }, [keyed]); // with the link from my own phone
  const joined = my()?.u && info.net ? joiners() : '';
  useEffect(() => {
    if (joined) letIn();
  }, [joined]); // with the link to one of my groups
  const kins = my()?.u && info.net ? kinKeys() : '';
  useEffect(() => {
    if (kins) kinIn();
  }, [kins]); // with a link I made for my father, my coach ...
  const hunt = my()?.u && !ui.booting && info.net ? running() : '';
  useEffect(() => {
    if (!hunt) return;
    if (ui.tab !== 'play') go('play', 'hs'); // the page was reloaded in the middle of a game
    return engine(hunt); // hide and seek goes on whatever screen is open
  }, [hunt]);
  useAwake(!!hunt);
  const shown = my()?.u && !ui.booting && info.fire ? sharing() : 0;
  useEffect(() => {
    if (shown) return beacon(); // the friends map: my place, until the time I set
    if (leftOn()) hide();
  }, [shown, info.fire && leftOn()]);
  const by = my()?.u && !ui.booting && info.known ? info.net?.by() : null,
    host = by && byName(by.u),
    look = by && !host && info.fire ? by.u : '';
  useEffect(() => {
    if (look) info.fire.find([look]);
  }, [look]); // whose link was it?
  useEffect(() => {
    if (!host) return;
    // the paste field in friends.js waits for what comes out of this
    ui.asked = host !== info.uid && (by.g || by.r || !isFriend(host)) ? askFriend(host, by.g ? ['g:' + by.g] : [], by.k, flip(by.r)) : 'story';
    info.net.met();
  }, [host]); // I scanned a friend's code
  if (info.gate || (ui.back && !my()?.u)) return html`<${Gate} /><${Toasts} />`;
  if (ui.booting && !info.down) return html`<div class="splash"><${Logo} size=${84} /></div>`;
  // never offer a fresh start to somebody whose profile just hasn't loaded yet
  if (info.down || (!my()?.u && info.mode === 'shared' && !info.known))
    return html`<div class="splash" style="padding:1.500rem;text-align:center"><${Logo} size=${72} /><h2>Can't reach Life right now</h2><p>I keep trying. Check your internet, this page opens by itself.</p></div>`;
  if (!my()?.u || ui.redo) return html`<${Intro} redo=${!!ui.redo && !!my()} key=${ui.redo ? 'redo' : 'new'} /><${Toasts} />`;
  const t = ui.tab,
    sub = ui.sub[t],
    Screen = t === 'me' ? Me : TABS.find((x) => x[0] === t)[3],
    deep = t !== 'chat' && !!sub,
    n = news() + dealNews().length,
    chats = myGroups()
      .filter((g) => g.id !== ui.sub.chat || t !== 'chat')
      .reduce((s, g) => s + (unread(g.id) ? 1 : 0), 0),
    badge = {
      chat: chats,
      friends: requestsIn().length + bondNews(),
      moments: storyRings().rest.filter((r) => r.fresh).length ? '•' : 0,
      play: info.net && callFor() ? 1 : hunt ? '•' : 0,
    };
  const title = t === 'me' ? (sub ? SUB[sub] : 'Me') : t === 'play' ? playTitle() : (deep && SUB[sub]) || TABS.find((x) => x[0] === t)[1];
  return html`<div class="app">
    <header class="top">${(deep || t === 'me') && html`<button class="ico" aria-label="Back" style="margin-left:-.6rem" onClick=${() => (deep ? back() : go('chat'))}><${Icon} n="back" /></button>`}<h1>${title}</h1>${t === 'me' && !sub ? html`<button class="ico" aria-label="Settings" onClick=${() => go('me', 'settings')}><${Icon} n="gear" /></button>` : ''}<button class="ico" aria-label="Find anything" onClick=${() => openSheet(Find)}><${Icon} n="search" /></button><button class="ico" aria-label=${n ? `What's new, ${n} unread` : "What's new"} onClick=${() => openSheet(Activity)}><${Icon} n="bell" />${n > 0 && html`<span class="dot">${n > 9 ? '9+' : n}</span>`}</button><button class="meb" aria-label="My profile" onClick=${() => go('me', null)}><${Avatar} p=${my()} size=${42} /></button></header>
    <main id="main" tabindex="-1" key=${t + (deep ? sub : '')}>${(info.slow || info.lost) && html`<p class="card" role="status" style="margin-bottom:.6rem;padding:.6rem 1rem">${info.lost ? 'Life lost its connection. Reload to try again.' : 'Still connecting. What you see may be a little old.'}</p>`}<${Safe}><${Screen} /><//></main>
    <nav aria-label="Main" class=${ui.coach >= 0 ? 'lift' : ''}>${TABS.map(([k, name, icon]) => html`<button key=${k} data-t=${k} class=${k === 'moments' ? 'mid' : ''} aria-current=${t === k ? 'page' : null} onClick=${() => (k === 'moments' && t === k ? openSheet(Add, {}) : go(k, k === 'chat' ? undefined : null))}><span><${Icon} n=${icon} size=${k === 'moments' ? 30 : 26} /></span>${name}${badge[k] ? html`<span class="dot" aria-label="new">${badge[k] === '•' ? '' : badge[k]}</span>` : ''}</button>`)}</nav></div>
    ${ui.sheets.map((s) => html`<${Safe} key=${s.id} sheet=${true}><${s.view} ...${s.props} /><//>`)}${ui.view && html`<${Safe} sheet=${true}><${Viewer} /><//>`}${ui.coach >= 0 && html`<${Coach} />`}${tooLong() && ui.coach < 0 && html`<${Pause} />`}<${Toasts} />`;
}
const Toasts = () =>
  html`<div class="toasts" role="status" aria-live="polite">${ui.toasts.map((t) => html`<div class="toast" key=${t.id}>${t.text}${t.action && html`<button onClick=${t.action[1]}>${t.action[0]}</button>`}</div>`)}</div>`;

async function start(kept) {
  if (kept?.tab) {
    ui.tab = kept.tab;
    ui.sub = kept.sub || {};
    ui.draft = kept.draft;
    ui.game = kept.game;
  }
  render(html`<${Whole} />`, document.getElementById('app'));
  await boot().catch((e) => console.error(e));
  applyPrefs();
  ui.booting = false;
  bump();
  const daily = () => {
    if (my()?.u) {
      openGroups();
      meetContacts();
      const l = contacts().map((c) => c.u);
      if (info.fire && l.length) info.fire.find(l.slice(-10)); // did somebody I invited join?
    }
  };
  if (info.fire) daily();
  setTimeout(celebrate, 5000);
  setInterval(celebrate, 20000); // a new badge or rank?
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      daily();
      bump();
    }
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || ui.busy || ui.booting) return;
    if (ui.sheets.length) closeSheet();
    else if (ui.view) {
      ui.view = null;
      bump();
    } else if (ui.sub[ui.tab] && ui.tab !== 'chat') back();
  });
}
// the phone's back button closes what is open before it leaves the app (installed version only)
const depth = () => ui.sheets.length + (ui.view ? 1 : 0) + (ui.sub[ui.tab] && ui.tab !== 'chat' ? 1 : 0) + (ui.tab === 'me' ? 1 : 0);
function backButton() {
  let held = false;
  const hold = () => {
    if (depth() && !held) {
      held = true;
      history.pushState({ life: 1 }, '');
    }
  };
  setInterval(hold, 300);
  addEventListener('popstate', () => {
    held = false;
    if (ui.sheets.length) closeSheet();
    else if (ui.view) {
      ui.view = null;
      bump();
    } else if (ui.sub[ui.tab] && ui.tab !== 'chat') back();
    else if (ui.tab === 'me') go('chat');
  });
}

const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ tab: ui.tab, sub: ui.sub, draft: ui.draft, game: ui.game }));
if (hot?.ready) hot.ready(start);
else start(hot?.data).then(() => window.claude || installed());
if (!window.claude) backButton();
// the version from GitHub: works without internet, and with our own server also brings notifications
function installed() {
  if (!('serviceWorker' in navigator) || (location.protocol !== 'https:' && !(info.own && window.isSecureContext))) return;
  navigator.serviceWorker.register('sw.js').catch(() => {});
  const open = ([tab, sub]) => {
    closeAll();
    if (TABS.some((t) => t[0] === tab)) go(tab, sub || undefined);
  };
  navigator.serviceWorker.addEventListener('message', (e) => Array.isArray(e.data?.go) && open(e.data.go)); // somebody tapped one
  const from = /^#go-([a-z]+)(?:-([\w.~]+))?$/.exec(location.hash);
  if (from) {
    history.replaceState(null, '', location.pathname);
    open(from.slice(1));
  }
  if (info.own) import('./notify.js').then((m) => m.refresh());
}
