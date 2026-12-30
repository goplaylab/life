// "Where is …?" One search for everything in Life: screens, friends, chats.
import { html, useState, go, openSheet, closeSheet, closeAll, Sheet } from './lib.js';
import { Icon, Avatar, Faces } from './art.js';
import { info } from './store.js';
import { P, V, friendsOf, myGroups, groupName, others } from './model.js';
import { openChat, NewGroup, AllChats } from './chat.js';
import { openPerson, AddFriends } from './friends.js';
import { NewPlan } from './plan.js';
import { Add } from './moments.js';
import { NewPin } from './pins.js';
import { Together, bondLine } from './bonds.js';
import { Invite, EditMe, Activity } from './settings.js';
import { canShow } from './map.js';
import { DUELS, openDuel } from './duels.js';
import { TopicSheet } from './nearby.js';
import { ui } from './lib.js';

const sheet = (v, props) => () => {
    closeSheet();
    openSheet(v, props);
  },
  to = (tab, sub) => () => {
    closeAll();
    go(tab, sub);
  };
const pin = () => {
  const gs = myGroups(),
    g = gs.find((x) => x.id === ui.sub.chat) || gs[0];
  closeAll();
  if (!g) return openSheet(NewGroup);
  go('chat', g.id);
  openSheet(NewPin, { g: g.id });
};
const prices = () => {
  const gs = myGroups().filter((g) => !g.demo && !g.dm),
    g = gs.find((x) => x.id === ui.sub.chat && x.n) || gs.find((x) => x.n) || gs[0];
  closeAll();
  if (!g) return openSheet(NewGroup);
  go('chat', g.id);
  openSheet(TopicSheet, { id: g.id });
};
const places = () => [
  [
    'Friends',
    [
      ['add', 'Add a friend', 'Dad, coach, best friend…', 'family relation username new brother', sheet(AddFriends)],
      ['share', 'Invite with a code or link', '', 'qr send whatsapp', sheet(Invite)],
      canShow() && ['pin', 'Friends map', 'See where they are, if you both want to', 'location gps where', to('friends', 'map')],
      ['clock', 'Free now', 'Who is up for it?', 'bored available', to('friends', 'free')],
      ['smile', 'Meet people', 'Picked by your answers', 'new find match', to('friends', 'meet')],
      ['web', 'My web', 'How you met everyone', 'network story', to('friends', 'web')],
      ['box', 'Small world', 'Who knows who?', 'boxes guess', to('friends', 'boxes')],
      friendsOf().length && ['heart', 'We were together', 'Time that counts for your rank', 'hours rank badge', sheet(Together)],
    ],
  ],
  [
    'Chat',
    [
      ['chat', 'All chats', '', 'messages groups', sheet(AllChats)],
      ['friends', 'New group', '', 'create topic karting', sheet(NewGroup)],
      ['note', 'Pin on top of a chat', 'Shared order, vote, who brings what', 'widget oranges poll countdown naročilo', pin],
    ],
  ],
  [
    'Do something',
    [
      ['plan', 'New plan', '', 'event evening calendar', sheet(NewPlan)],
      myGroups().some((g) => !g.demo && !g.dm) && [
        'search',
        'Prices and menus',
        'What things cost near you',
        'chatgpt drinks tickets cost menu cene',
        prices,
      ],
      ['repeat', 'New routine', 'The same every week', 'weekly gym', sheet(NewPlan, { weekly: true })],
      ['plan', 'My week', '', 'calendar plans year wishes', to('plan', null)],
      ...DUELS.map((x) => [
        'play',
        x.n,
        `Game for ${x.np.length > 1 ? `${x.np[0]} to ${x.np.at(-1)}` : 2} on one phone`,
        'game duel two player ' + x.k,
        () => (go('play'), openDuel(x.k)),
      ]),
      ['hand', 'Hide and seek', '', 'game gps', to('play', 'hs')],
      ['eye', 'Spy', '', 'game party', to('play', 'spy')],
      ['lock', 'Secret missions', '', 'game party', to('play', 'mission')],
      ['camera', 'Photo hunt', '', 'game bingo', to('play', 'hunt')],
      ['image', 'Share a photo or story', '', 'moment camera video upload', sheet(Add, {})],
      ['image', 'Moments', 'Photos of your friends, memories', 'feed stories', to('moments', null)],
    ],
  ],
  [
    'Me',
    [
      ['crown', 'My rank and badges', '', 'achievements hours profile', to('me', null)],
      ['edit', 'Edit my profile', 'Name, photo, face', 'picture bio avatar', sheet(EditMe)],
      ['bell', "What's new", '', 'notifications activity', sheet(Activity)],
      [
        'gear',
        'Settings',
        info.fire ? 'Look, sound, password, privacy' : 'Look, sound, privacy',
        'dark night colour delete block login sample',
        to('me', 'settings'),
      ],
    ],
  ],
];
const flat = (t) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
export function Find() {
  const [q, set] = useState(''),
    w = flat(q).trim().split(/\s+/).filter(Boolean),
    hit = (t) => {
      const l = flat(t).split(/[^\p{L}\p{N}]+/u);
      return w.every((x) => l.some((y) => y.startsWith(x)));
    },
    all = places().map(([t, l]) => [t, l.filter(Boolean).filter((x) => !w.length || hit(`${x[1]} ${x[2]} ${x[3]}`))]),
    fs = w.length ? friendsOf().filter((u) => hit(`${P(u).n} ${P(u).u} ${bondLine(u)}`)) : [],
    gs = w.length ? myGroups().filter((g) => hit(groupName(g))) : [],
    none = w.length > 0 && !fs.length && !gs.length && all.every((x) => !x[1].length);
  return html`<${Sheet} title="What are you looking for?" tall><div class="searchf"><${Icon} n="search" size=${22} /><input class="fld" id="findq" type="search" autocomplete="off" maxlength="40" aria-label="Search Life" placeholder="A friend, a game, a setting…" value=${q} onInput=${(e) => set(e.target.value)} /></div>
    ${fs.length + gs.length > 0 && html`<div>${fs.map((u) => html`<button class="person" key=${u} onClick=${() => openPerson(u)}><${Avatar} p=${V(u)} size=${44} /><span><b>${P(u).n}</b><small>${bondLine(u) || '@' + P(u).u}</small></span></button>`)}${gs.map((g) => html`<button class="person" key=${g.id} onClick=${() => openChat(g.id)}><${Faces} ps=${others(g).map(V)} size=${36} max=${2} /><span><b>${groupName(g)}</b><small>Chat</small></span></button>`)}</div>`}
    ${all.map(([t, l]) => l.length > 0 && html`<div key=${t}><h3>${t}</h3>${l.map(([i, n, sub, , f]) => html`<button class="person" key=${n} onClick=${f}><span class="em2"><${Icon} n=${i} size=${24} /></span><span><b>${n}</b>${sub && html`<small>${sub}</small>`}</span><${Icon} n="next" size=${20} /></button>`)}</div>`)}
    ${none && html`<p>I can't find that. Try another word.</p>`}<//>`;
}
