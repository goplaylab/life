// Every drawing in the app: icons, faces, people, the made-up city, sample scenes and intro pictures.
import { html, Fragment } from './lib.js';
import { mediaSrc, markLost, lost } from './store.js';

const INK = '#1d1830',
  CREAM = '#fffaf0';

// ---------- line icons, 24 x 24
const P = {
  chat: 'M4 5h16v11H11l-5 4v-4H4zM8 9.500h8M8 12.500h5',
  plan: 'M4 6h16v14H4zM4 10.500h16M8 3.500v4M16 3.500v4M8 14.500h3',
  camera: 'M8.500 7l1.500-2.500h4L15.500 7H20v12H4V7zM12 16.300a3.400 3.400 0 1 0 0-6.800 3.400 3.400 0 0 0 0 6.800z',
  friends:
    'M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 19.500c0-3.500 2.900-5.500 6.500-5.500s6.500 2 6.500 5.500M16 11.200a3 3 0 1 0-1-5.800M17.500 14.300c2.400.5 4 2.300 4 5.200',
  play: 'M7 8h10a4.500 4.500 0 0 1 4.400 5.400l-.7 3.300a2.300 2.300 0 0 1-4 1L14.500 15h-5l-2.200 2.700a2.300 2.300 0 0 1-4-1l-.7-3.300A4.500 4.500 0 0 1 7 8zM8 10.500v3M6.500 12h3M16 11h.01M18 13h.01',
  bell: 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4',
  gear: 'M12 15.200a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400zM12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M18.400 5.600l-1.800 1.800M7.400 16.600l-1.800 1.800',
  back: 'M14.500 5l-7 7 7 7',
  next: 'M9.500 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  send: 'M4 12l16-7.500L15.500 20l-3.800-5.800zM11.700 14.200L20 4.500',
  heart: 'M12 20s-7.500-4.600-7.500-10A4.300 4.300 0 0 1 12 7.300 4.300 4.300 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z',
  note: 'M4 5h16v11H11l-5 4v-4H4z',
  more: 'M5.500 12h.01M12 12h.01M18.500 12h.01',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  pin: 'M12 21s7-6.500 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12zM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  clock: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 7.500V12l3 2',
  crown: 'M4 18.500h16M4 15.500L3 7l5 3.500L12 5l4 5.500L21 7l-1 8.500z',
  list: 'M9 6.500h11M9 12h11M9 17.500h11M4.500 6.500h.01M4.500 12h.01M4.500 17.500h.01',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L20.500 20.500',
  share: 'M12 15V4M8 7.500L12 3.500l4 4M5 12.500V20h14v-7.500',
  trash: 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13',
  flag: 'M6 21V4h11l-2 4 2 4H6',
  block: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM6 6l12 12',
  eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  image: 'M4 5h16v14H4zM4 16l4.500-4.500 4 4L15 13l5 4.500M15.500 9.200h.01',
  video: 'M3.500 6.500h12v11h-12zM15.500 11l5-3v8l-5-3z',
  story: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 8.500v7M8.500 12h7',
  spark: 'M12 3.500l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 16.500v4M17 18.500h4',
  moon: 'M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400',
  edit: 'M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM14 6.500l3.500 3.500',
  dice: 'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01',
  web: 'M12 8a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM5.500 20a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM18.500 20a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM11 7.500L7 15.500M13 7.500l4 8M8 17.500h8',
  box: 'M4 4h16v16H4zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 16.500h.01',
  add: 'M9.500 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 19.500c0-3.500 2.900-5.500 6.500-5.500s6.500 2 6.500 5.500M18.500 8v6M15.500 11h6',
  shield: 'M12 3l7.500 2.500V11c0 5-3.300 8.300-7.500 10-4.200-1.700-7.500-5-7.500-10V5.500zM9 12l2.200 2.200L15.500 10',
  info: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 11v5M12 8h.01',
  down: 'M12 4v11M8 11.500l4 4 4-4M5 20h14',
  link: 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.700 5.700L12 17',
  repeat: 'M5 11V9.500A3.500 3.500 0 0 1 8.500 6H19M16 3l3 3-3 3M19 13v1.500a3.500 3.500 0 0 1-3.500 3.500H5M8 21l-3-3 3-3',
  sofa: 'M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3M3 11.500a2 2 0 0 1 4 0V14h10v-2.500a2 2 0 0 1 4 0V18H3zM5.500 18v2M18.500 18v2',
  walk: 'M13 5.500h.01M9 21l2-6-2-3 1-4 3 1.500L15 12l3 1M13 15l2.500 6M10 8l-3 2-1 3',
  phone: 'M7 3h10v18H7zM11 18h2',
  hand: 'M8 12V6.500a1.500 1.500 0 0 1 3 0V11M11 11V5a1.500 1.500 0 0 1 3 0v6M14 11V6.500a1.500 1.500 0 0 1 3 0V14c0 4-2 6.500-5.500 6.500S7 18 5.500 15L4 12.500a1.500 1.500 0 0 1 2.600-1.500L8 13',
  smile: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM8.500 14c1.800 2.500 5.200 2.500 7 0M9 9.500h.01M15 9.500h.01',
  ear: 'M7 9.500a5 5 0 0 1 10 0c0 4-4 4.500-4 8a2.500 2.500 0 0 1-5 .5M9.500 9.500a2.500 2.500 0 0 1 5 0c0 1.500-1.500 2-1.500 3',
  compass: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM15.500 8.500l-2 5-5 2 2-5z',
  talk: 'M4 5h16v10H12l-4 4v-4H4zM8 10h.01M12 10h.01M16 10h.01',
  gym: 'M3 10v4M6 7.500v9M18 7.500v9M21 10v4M6 12h12',
  football:
    'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 8l3.800 2.800-1.500 4.400H9.700l-1.500-4.400zM12 8V3.500M15.800 10.800l4.200-1.500M14.300 15.200l2.700 3.700M9.700 15.200L7 18.900M8.200 10.800L4 9.300',
  ski: 'M4 20L19.500 13.500M12 5h.01M8 11l4-2.500 3 2.500-1 4.500M12 8.500L9.500 14M16.500 7l-3 8',
  karting: 'M5 21V4M5 5h14v9H5M9.700 5v9M14.300 5v9M5 9.500h14',
  gaming:
    'M7 8h10a4.500 4.500 0 0 1 4.400 5.400l-.7 3.300a2.300 2.300 0 0 1-4 1L14.500 15h-5l-2.200 2.700a2.300 2.300 0 0 1-4-1l-.7-3.300A4.500 4.500 0 0 1 7 8zM8 10.500v3M6.500 12h3M16 12h.01',
  music: 'M9 17.500V5.500l10-2v12M9 17.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 15.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z',
  cooking: 'M4 11h12v2.500a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 12h5M7 8c0-1.500 1.500-1.500 1.500-3M11.500 8c0-1.500 1.500-1.500 1.500-3',
  building: 'M14.500 6.500a4 4 0 0 0-5.300 5L4 16.700 7.300 20l5.200-5.200a4 4 0 0 0 5-5.300L15 12l-3-3z',
  hiking: 'M2.500 19.500L9 7l4 7 2.500-4 6 9.500z',
  art: 'M12 20.500a8.500 8.500 0 1 1 8.500-8.500c0 3-2.500 3-4 3-2 0-2.500 1.500-1.700 2.800.8 1.400-.6 2.700-2.800 2.700zM8 12h.01M10 8h.01M14.500 8h.01',
  films: 'M4 9.500h16V20H4zM4 9.500L3 6l15.500-3.500L19.500 6zM8 5l2 3.500M13 4l2 3.300',
  games: 'M5 5h14v14H5zM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01',
  dancing: 'M12.500 5h.01M8 9l4-1 4 3 3-2M12 8l-1 6 4 3v4M11 14l-4 2-1 4',
  swimming:
    'M3 17c2 0 2-1.500 4.500-1.500S10 17 12 17s2-1.500 4.500-1.500S19 17 21 17M3 20.500c2 0 2-1.500 4.500-1.500S10 20.500 12 20.500s2-1.500 4.500-1.500 2.500 1.500 4.500 1.500M7 13l5-4-3-3M17 9.500h.01',
  coffee: 'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10.500h1.500a2.500 2.500 0 0 1 0 5H15.500M8.500 6V4M12 6V4',
  animals:
    'M12 12.500c-3 0-5 2.500-5 4.700 0 1.800 1.300 2.500 2.500 2.300 1-.2 1.500-.5 2.500-.5s1.500.3 2.500.5c1.200.2 2.500-.5 2.500-2.300 0-2.200-2-4.700-5-4.700zM5.500 11.500h.01M9 7.500h.01M15 7.500h.01M18.500 11.500h.01',
  chair: 'M7 3v10h10V3M7 13v8M17 13v8M7 8h10',
  text: 'M5 7V5h14v2M12 5v14M9.500 19h5',
  volume: 'M4 9.500h3.500L12 6v12l-4.500-3.500H4zM15.500 9.500a4 4 0 0 1 0 5M18 7a7.500 7.500 0 0 1 0 10',
  buzz: 'M8 5h8v14H8zM4.500 9v6M19.500 9v6',
  paint: 'M4 4h13v6H4zM17 7h3v5h-8v3M10.500 15h3v6h-3z',
  hourglass:
    'M6 3.500h12M6 20.500h12M7.500 3.500c0 5 4.500 5.500 4.500 8.500s-4.500 3.500-4.500 8.500M16.500 3.500c0 5-4.500 5.500-4.500 8.500s4.500 3.500 4.500 8.500',
  table: 'M12 15c5 0 8.500-1.600 8.500-3.500S17 8 12 8s-8.500 1.600-8.500 3.500S7 15 12 15zM6 14.500V20M18 14.500V20',
  home: 'M4 11.500L12 4.500l8 7M6 10v10h12V10',
};
const FAT = new Set(['more', 'dice', 'games', 'talk']);
export const Icon = ({ n, size = 24, fill }) =>
  html`<svg class="icon" width=${size} height=${size} viewBox="0 0 24 24" aria-hidden="true" fill=${fill ? 'currentColor' : 'none'} stroke="currentColor" stroke-width=${FAT.has(n) ? 3 : 2.2} stroke-linecap="round" stroke-linejoin="round"><path d=${P[n] || P.smile} /></svg>`;

// ---------- faces. av = {c: head, e: eyes, m: mouth, t: top, h: hair}
export const HEAD = ['#ff5a3c', '#ff7fa8', '#ff9838', '#38b59b', '#a97bea', '#5b7cff', '#6fc3f2', '#b9d653', '#ffe0a3', '#bd7f52'];
export const HAIR = ['#1d1830', '#6b3d22', '#c9803d', '#f4c84f', '#e8523a', '#ff7fa8', '#4a6cf0', '#fffaf0'];
export const EYES = ['dot', 'happy', 'wink', 'glasses', 'shades', 'sleepy'];
export const MOUTH = ['smile', 'grin', 'smirk', 'oh', 'flat'];
export const TOPS = ['none', 'short', 'spikes', 'curls', 'long', 'bun', 'cap', 'beanie', 'phones', 'helmet'];
const line = (d, w = 5, c = INK) => html`<path d=${d} fill="none" stroke=${c} stroke-width=${w} stroke-linecap="round" stroke-linejoin="round" />`;

const eyes = {
  dot: () =>
    html`<circle cx="-14" cy="-4" r="5.400" fill=${INK} /><circle cx="14" cy="-4" r="5.400" fill=${INK} /><circle cx="-12.300" cy="-6" r="1.700" fill="#fff" /><circle cx="15.700" cy="-6" r="1.700" fill="#fff" />`,
  happy: () => line('M-21 -2q7 -9 14 0M7 -2q7 -9 14 0'),
  wink: () => html`<circle cx="-14" cy="-4" r="5.400" fill=${INK} />${line('M7 -3q7 -7 14 0')}`,
  glasses: () =>
    html`<circle cx="-15" cy="-4" r="11.500" fill="#fff" fill-opacity=".55" stroke=${INK} stroke-width="4" /><circle cx="15" cy="-4" r="11.500" fill="#fff" fill-opacity=".55" stroke=${INK} stroke-width="4" />${line('M-4 -5q4 -3 8 0', 4)}<circle cx="-14" cy="-4" r="4" fill=${INK} /><circle cx="14" cy="-4" r="4" fill=${INK} />`,
  shades: () =>
    html`<path d="M-30 -13h26q2 0 2 3c0 11-6 16-13 16s-15-5-16-16q0-3 1-3zM30 -13h-26q-2 0-2 3c0 11 6 16 13 16s15-5 16-16q0-3-1-3z" fill=${INK} />${line('M-23 -8l5 7M10 -8l5 7', 2.5, '#6a62a0')}`,
  sleepy: () => line('M-21 -5q7 6 14 0M7 -5q7 6 14 0'),
};
const mouth = {
  smile: () => line('M-13 13q13 13 26 0'),
  grin: () => html`<path d="M-17 10h34q-1 19-17 19t-17-19z" fill=${INK} /><path d="M-9 25q9-8 18 0q-4 4-9 4t-9-4z" fill="#ff7f7f" />`,
  smirk: () => line('M-8 17q13 5 21-6'),
  oh: () => html`<ellipse cx="0" cy="17" rx="6.500" ry="8" fill=${INK} />`,
  flat: () => line('M-10 16h20'),
};
// [behind the head, over the head]
const tops = {
  none: () => [null, null],
  short: (c) => [null, html`<path d="M-41 -3C-46 -50 46 -50 41 -3 34 -20 18 -25 -2 -22c-16 2-32 3-39 19z" fill=${c} />`],
  spikes: (c) => [null, html`<path d="M-41 -6L-41 -38 -25 -31 -15 -54 -1 -35 14 -55 22 -33 40 -42 41 -6C28 -24 -26 -24 -41 -6z" fill=${c} />`],
  curls: (c) => [
    null,
    html`<g fill=${c}>${[
      [-37, -12, 11],
      [-33, -28, 13],
      [-18, -40, 14],
      [2, -44, 14],
      [21, -39, 14],
      [35, -26, 12],
      [38, -11, 10],
      [-6, -30, 13],
      [14, -29, 12],
    ].map(([x, y, r]) => html`<circle cx=${x} cy=${y} r=${r} />`)}</g>`,
  ],
  long: (c) => [
    html`<path d="M-48 44C-56 -58 56 -58 48 44q-10 6-18 0l-2-20h-56l-2 20q-8 6-18 0z" fill=${c} />`,
    html`<path d="M-41 2C-46 -50 46 -50 41 2 36 -18 22 -26 6 -27 -4 -16 -26 -14 -41 2z" fill=${c} />`,
  ],
  bun: (c) => [
    html`<circle cx="0" cy="-49" r="15" fill=${c} />`,
    html`<path d="M-41 -3C-46 -50 46 -50 41 -3 30 -24 14 -28 0 -28S-30 -24 -41 -3z" fill=${c} />`,
  ],
  cap: (c) => [
    null,
    html`<path d="M-41 -12C-42 -56 42 -56 41 -12z" fill=${c} /><path d="M6 -14h46q7 0 5 6-3 4-10 4H10z" fill=${c} /><path d="M6 -14h46q7 0 5 6-3 4-10 4H10z" fill="#000" fill-opacity=".22" /><circle cx="0" cy="-45" r="4.500" fill="#fff" fill-opacity=".7" />`,
  ],
  beanie: (c) => [
    html`<circle cx="0" cy="-53" r="11" fill=${CREAM} />`,
    html`<path d="M-42 -14C-44 -60 44 -60 42 -14z" fill=${c} /><rect x="-46" y="-25" width="92" height="17" rx="8.500" fill=${c} /><rect x="-46" y="-25" width="92" height="17" rx="8.500" fill="#fff" fill-opacity=".3" />`,
  ],
  phones: (c) => [
    null,
    html`<path d="M-43 -2C-47 -56 47 -56 43 -2" fill="none" stroke=${c} stroke-width="8" /><rect x="-53" y="-14" width="17" height="28" rx="8" fill=${c} /><rect x="36" y="-14" width="17" height="28" rx="8" fill=${c} />`,
  ],
  helmet: (c) => [
    null,
    html`<path d="M-45 -8C-48 -62 48 -62 45 -8 30 -20 -30 -20 -45 -8z" fill=${c} /><path d="M-45 -8C-48 -62 48 -62 45 -8 30 -20 -30 -20 -45 -8z" fill="#fff" fill-opacity=".12" /><path d="M-9 -47h18l3 25h-24z" fill="#fff" fill-opacity=".75" />`,
  ],
};
export const Head = ({ av = {} }) => {
  const c = HEAD[av.c ?? 0] || HEAD[0],
    [behind, over] = (tops[av.t] || tops.none)(HAIR[av.h ?? 0] || INK);
  return html`${behind}<circle r="40" fill=${c} /><path d="M-6 39.500A40 40 0 0 0 33 -22 44 44 0 0 1 -6 39.500z" fill="#1d1830" fill-opacity=".1" /><circle cx="-25" cy="9" r="6" fill="#fff" fill-opacity=".28" /><circle cx="25" cy="9" r="6" fill="#fff" fill-opacity=".28" />${(mouth[av.m] || mouth.smile)()}${over}${(eyes[av.e] || eyes.dot)()}`;
};
export const Face = ({ av, size = 44 }) =>
  html`<svg class="face" width=${size} height=${size} viewBox="-58 -66 116 116" aria-hidden="true"><${Head} av=${av} /></svg>`;

// a photo by its reference, with a note when it can't be shown
export const Img = ({ f, alt = '', ...p }) => {
  const src = mediaSrc(f);
  return src
    ? html`<img src=${src} alt=${alt} onError=${() => markLost(f)} ...${p} />`
    : html`<span class="gonepic">${lost(f) && html`<${Icon} n="image" size=${30} /><small>Can't load this photo</small>`}</span>`;
};
// round profile picture: their photo, or their face on a tint of its own colour
export function Avatar({ p, size = 44, ring, crown, dim }) {
  const src = p?.ph ? mediaSrc(p.ph) : null,
    c = HEAD[p?.av?.c ?? 0] || HEAD[0];
  return html`<span class=${'ava' + (ring ? ' ring-' + ring : '') + (dim ? ' dim' : '')} style=${`--s:${size}px;--c:${c}`}>
    ${src ? html`<img src=${src} alt="" width=${size} height=${size} onError=${() => markLost(p.ph)} />` : p?.bot ? html`<${BuddyFace} />` : html`<svg viewBox="-54 -62 108 108" aria-hidden="true"><${Head} av=${p?.av} /></svg>`}
    ${crown && html`<svg class="crown" viewBox="0 0 24 18" aria-hidden="true"><path d="M2 16L1 4l6 4 5-7 5 7 6-4-1 12z" fill="#ffd23f" stroke=${INK} stroke-width="2" stroke-linejoin="round" /></svg>`}
  </span>`;
}
export const BuddyFace = () =>
  html`<svg viewBox="-54 -54 108 108" aria-hidden="true"><path d="M0 -30v-14" stroke=${CREAM} stroke-width="6" stroke-linecap="round" /><circle cx="0" cy="-46" r="6" fill="#ff5a3c" /><rect x="-38" y="-30" width="76" height="66" rx="24" fill=${CREAM} /><circle cx="-14" cy="-2" r="7" fill="#2f55e8" /><circle cx="14" cy="-2" r="7" fill="#2f55e8" /><path d="M-13 16q13 11 26 0" fill="none" stroke=${INK} stroke-width="5" stroke-linecap="round" /></svg>`;
export const Faces = ({ ps, size = 28, max = 5 }) =>
  html`<span class="faces">${ps.slice(0, max).map((p, i) => html`<${Avatar} key=${i} p=${p} size=${size} />`)}${ps.length > max && html`<span class="more" style=${`--s:${size}px`}>+${ps.length - max}</span>`}</span>`;

// the same head inside another drawing, r = radius
export const FaceAt = ({ p, av, x, y, r = 10, o = 1, ring = CREAM }) => {
  const src = p?.ph ? mediaSrc(p.ph) : null,
    k = r / 40;
  if (src)
    return html`<g transform=${`translate(${x} ${y})`} opacity=${o}><circle r=${r * 1.12} fill=${ring} /><image href=${src} x=${-r} y=${-r} width=${2 * r} height=${2 * r} preserveAspectRatio="xMidYMid slice" style="clip-path:circle(50%)" onError=${() => markLost(p.ph)} /></g>`;
  return html`<g transform=${`translate(${x} ${y}) scale(${k})`} opacity=${o}>${ring && html`<circle r="45" fill=${ring} />`}<${Head} av=${av || p?.av} /></g>`;
};

// ---------- whole people, hips at 0,0 and feet at 38
const POSE = {
  stand: ['M-8 -2v36M8 -2v36', 'M-17 -36l-9 24M17 -36l9 24'],
  wave: ['M-8 -2v36M8 -2v36', 'M-17 -36l-9 24M17 -36l15 -24'],
  cheer: ['M-8 -2v36M8 -2v36', 'M-17 -36l-15 -24M17 -36l15 -24'],
  jump: ['M-8 -2l-14 14 6 16M8 -2l14 14-6 16', 'M-17 -36l-17 -22M17 -36l17 -22'],
  run: ['M-6 -2l-20 18-12-4M6 -2l14 14-6 20', 'M-15 -36l-16 10 6 14M15 -36l16 8 10-12'],
  walk: ['M-6 -2l-10 34M6 -2l12 34', 'M-16 -36l-12 20M16 -36l12 20'],
  sit: ['M-8 -4h24v26M4 -4h24v26', 'M-15 -34l12 20 16 2M15 -34l10 16 10-4'],
  ski: ['M-6 -2l10 14-10 18M8 -2l10 14-8 18', 'M-16 -34l14 12 14-4M16 -34l14 10 10-8'],
};
export const Person = ({ av, x, y, s = 1, pose = 'stand', shirt = '#2f55e8', legs = INK, flip, cls }) => {
  const [l, a] = POSE[pose] || POSE.stand;
  return html`<g transform=${`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}><g class=${cls}>
    <path d=${l} fill="none" stroke=${legs} stroke-width="11" stroke-linecap="round" stroke-linejoin="round" /><path d=${a} fill="none" stroke=${shirt} stroke-width="10" stroke-linecap="round" stroke-linejoin="round" />
    <rect x="-20" y="-46" width="40" height="50" rx="17" fill=${shirt} /><path d="M6 -46h-3q17 0 17 17v16q0 17-17 17h3q14 0 14-17v-16q0-17-14-17z" fill="#1d1830" fill-opacity=".16" />
    <g transform="translate(0 -71) scale(.66)"><${Head} av=${av} /></g></g></g>`;
};

// ---------- the made-up city, 100 x 100
const blocks = [];
for (let y = 0; y < 8; y++)
  for (let x = 0; x < 8; x++) {
    const k = (x * 7 + y * 5) % 4;
    k ? blocks.push([x * 13 - 1, y * 13 - 1, 10, 10]) : blocks.push([x * 13 - 1, y * 13 - 1, 4.2, 10], [x * 13 + 4.8, y * 13 - 1, 4.2, 10]);
  }
export const City =
  () => html`<rect width="100" height="100" fill="var(--land)" />${blocks.map((b) => html`<rect x=${b[0]} y=${b[1]} width=${b[2]} height=${b[3]} rx="1.400" fill="var(--block)" />`)}
  <path d="M12 62q14-9 23 0t2 20q-14 8-25-1t0-19z" fill="var(--park)" />${[
    [18, 68],
    [27, 66],
    [22, 77],
    [32, 74],
  ].map((p) => html`<circle cx=${p[0]} cy=${p[1]} r="2.700" fill="#3d8a5a" /><circle cx=${p[0] - 0.8} cy=${p[1] - 0.8} r="1.300" fill="#5fae78" />`)}
  <path d="M-3 30C25 26 38 46 56 44S82 62 103 58" fill="none" stroke="var(--water)" stroke-width="7" />${[
    [24, 32, 8],
    [56, 44, 0],
    [82, 55, 20],
  ].map(
    (b) => html`<rect x=${b[0] - 1.5} y=${b[1] - 6} width="3" height="12" fill="var(--land)" transform=${`rotate(${b[2]} ${b[0]} ${b[1]})`} />`,
  )}`;

// ---------- sample "photos", 400 x 400, drawn around the middle so they also fill a tall story
const sky = (id, a, b) =>
  html`<defs><linearGradient id=${id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color=${a} /><stop offset="1" stop-color=${b} /></linearGradient></defs><rect width="400" height="400" fill=${`url(#${id})`} />`;
const bush = (x, y, s, c = '#2e8562', l = '#45a37c') =>
  html`<g transform=${`translate(${x} ${y}) scale(${s})`}><path d="M-60 40C-78 6-46-18-30-8-26-42 26-42 30-8 48-18 78 6 60 40z" fill=${c} /><path d="M-50 20C-54 0-36-10-26-2-20-30 6-34 16-18-6-22-10 0-10 8-24 4-42 6-50 20z" fill=${l} /></g>`;
const SCENE = {
  sunset: (f, i) => html`${sky(i, '#ff9a6b', '#ffd98c')}<circle cx="262" cy="168" r="58" fill="#fff0b8" />
    <path d="M0 226h34v-52h38v30h30v-66h22l8-18 8 18v60h42v-34h34v52h30v-76h44v50h34v-30h40v46h36v60H0z" fill="#e06f66" /><path d="M0 262h50v-40h44v26h52v-50h36v44h60v-28h50v38h48v-46h34v56h26v60H0z" fill="#a84d6b" />
    ${[
      [62, 236],
      [76, 236],
      [62, 250],
      [160, 212],
      [160, 226],
      [306, 262],
      [352, 230],
      [352, 244],
    ].map((w) => html`<rect x=${w[0]} y=${w[1]} width="7" height="8" rx="1.500" fill="#ffe08a" />`)}
    <path d="M0 304q200-40 400 0v96H0z" fill="#5c9c6c" /><path d="M0 330q210-34 400 6v64H0z" fill="#4a8a5f" />
    <${FaceAt} p=${f[0]} x="104" y="306" r="25" /><${FaceAt} p=${f[1]} x="300" y="300" r="25" />${bush(104, 334, 0.86)}${bush(300, 330, 0.92)}<${Person} av=${f[2]?.av} x="202" y="330" s="1.150" pose="run" shirt="#2f55e8" />${bush(28, 372, 0.8, '#276f53', '#3a9470')}${bush(378, 376, 0.9, '#276f53', '#3a9470')}`,
  night: (
    f,
    i,
  ) => html`${sky(i, '#1f1b4d', '#5a4a94')}<circle cx="292" cy="82" r="34" fill="#fff1c4" /><circle cx="280" cy="75" r="34" fill="#2c2660" fill-opacity=".28" />${[
    [40, 60],
    [92, 32],
    [150, 78],
    [206, 40],
    [352, 150],
    [330, 30],
    [66, 130],
    [24, 180],
    [180, 128],
  ].map((s, n) => html`<circle cx=${s[0]} cy=${s[1]} r=${n % 3 ? 2 : 3.2} fill="#fff1c4" />`)}
    <path d="M40 300C110 190 170 172 220 176s120 50 180 124v40H40z" fill="#3a3178" /><path d="M168 180v-46h16v-14h12v14h40v-28l14-18 14 18v74z" fill="#6d5fb0" /><path d="M250 88l14 18v74h-10V104z" fill="#4e438c" />${[
      [182, 152],
      [204, 152],
      [226, 152],
      [246, 122],
      [246, 148],
    ].map((w) => html`<rect x=${w[0]} y=${w[1]} width="8" height="12" rx="4" fill="#ffd76b" />`)}
    <path d="M0 306q200-44 400 0v94H0z" fill="#241f52" /><path d="M150 400q18-60 60-104h26q-10 50 34 104z" fill="#5d4f96" />
    ${[
      [70, 312],
      [338, 316],
    ].map(
      (l) =>
        html`<path d=${`M${l[0]} ${l[1] + 60}v-88`} stroke="#0f0c2e" stroke-width="7" stroke-linecap="round" /><circle cx=${l[0]} cy=${l[1] - 32} r="34" fill="#ffd76b" fill-opacity=".16" /><circle cx=${l[0]} cy=${l[1] - 32} r="12" fill="#ffe39a" />`,
    )}
    <${Person} av=${f[0]?.av} x="150" y="336" s="1.050" pose="walk" shirt="#ff7fa8" /><${Person} av=${f[1]?.av} x="210" y="330" s="1.050" pose="wave" shirt="#ffd23f" /><${Person} av=${f[2]?.av} x="272" y="340" s="1.050" pose="walk" shirt="#38b59b" flip=${true} />`,
  pizza: (
    f,
    i,
  ) => html`${sky(i, '#f9c79f', '#f3a679')}<rect x="120" y="34" width="160" height="104" rx="10" fill="#fffaf0" /><rect x="130" y="44" width="140" height="84" rx="4" fill="#7fc6ee" /><path d="M130 110q34-34 66-10t74-14v42H130z" fill="#6aa87a" /><path d="M200 44v84M130 86h140" stroke="#fffaf0" stroke-width="7" />
    <path d="M30 0v52" stroke="#7a3d2a" stroke-width="5" /><path d="M2 84q28-46 56 0z" fill="#ff5a3c" /><circle cx="30" cy="88" r="9" fill="#ffe39a" /><path d="M370 0v52" stroke="#7a3d2a" stroke-width="5" /><path d="M342 84q28-46 56 0z" fill="#ff5a3c" /><circle cx="370" cy="88" r="9" fill="#ffe39a" />
    <${Person} av=${f[0]?.av} x="74" y="252" s="1.200" pose="cheer" shirt="#2f55e8" /><${Person} av=${f[1]?.av} x="160" y="240" s="1.200" pose="stand" shirt="#fffaf0" /><${Person} av=${f[2]?.av} x="244" y="240" s="1.200" pose="stand" shirt="#a97bea" /><${Person} av=${f[3]?.av} x="328" y="252" s="1.200" pose="cheer" shirt="#38b59b" />
    <path d="M-10 262h420v150H-10z" fill="#a85a34" /><path d="M-10 262h420v18H-10z" fill="#c97a48" /><ellipse cx="200" cy="334" rx="132" ry="50" fill="#1d1830" fill-opacity=".2" /><ellipse cx="200" cy="322" rx="132" ry="50" fill="#e0a04a" /><ellipse cx="200" cy="318" rx="116" ry="41" fill="#e5502f" /><ellipse cx="200" cy="317" rx="110" ry="37" fill="#ffd66b" />
    <path d="M200 317L86 306M200 317l114-12M200 317l-62 32M200 317l66 31M200 317l-8-37" stroke="#d98f33" stroke-width="4" />${[
      [150, 302],
      [232, 300],
      [266, 322],
      [204, 340],
      [140, 328],
      [178, 318],
    ].map((p) => html`<ellipse cx=${p[0]} cy=${p[1]} rx="12" ry="7" fill="#d8402a" />`)}${[
      [190, 298],
      [244, 336],
      [116, 316],
      [168, 342],
    ].map((p) => html`<ellipse cx=${p[0]} cy=${p[1]} rx="6" ry="4" fill="#3f8f55" />`)}`,
  karting: (
    f,
    i,
  ) => html`${sky(i, '#8fd4ff', '#d9f1ff')}<g fill="#fff"><ellipse cx="80" cy="76" rx="44" ry="16" /><ellipse cx="108" cy="64" rx="28" ry="18" /><ellipse cx="320" cy="106" rx="50" ry="15" /></g><path d="M0 200q80-46 170-18t230-14v60H0z" fill="#79b86f" /><path d="M0 218h400v182H0z" fill="#5d6175" /><path d="M0 218h400v14H0z" fill="#f4f1ea" />${[0, 1, 2, 3, 4, 5, 6, 7].map((n) => html`<rect x=${n * 52} y="218" width="26" height="14" fill="#ff5a3c" />`)}
    ${[30, 170, 310].map((x) => html`<rect x=${x} y="368" width="70" height="9" rx="4" fill="#f4f1ea" fill-opacity=".7" />`)}<g transform="translate(330 150)"><path d="M0 90V-34" stroke="#1d1830" stroke-width="7" stroke-linecap="round" /><path d="M4-34h64v46H4z" fill="#fffaf0" />${[
      [4, -34],
      [36, -34],
      [20, -18.7],
      [52, -18.7],
      [4, -3.4],
      [36, -3.4],
    ].map((c) => html`<rect x=${c[0]} y=${c[1]} width="16" height="15.300" fill="#1d1830" />`)}</g>
    <g transform="translate(26 246)">${[0, 1, 2].map((n) => html`<rect x="0" y=${n * -20} width="54" height="19" rx="9" fill=${n % 2 ? '#fffaf0' : '#1d1830'} />`)}</g>
    <g stroke="#fffaf0" stroke-width="7" stroke-linecap="round" opacity=".75"><path d="M18 296h54M2 322h48M26 346h40" /></g>
    <ellipse cx="206" cy="354" rx="126" ry="14" fill="#1d1830" fill-opacity=".25" /><g transform="translate(200 306)"><${Person} av=${{ ...f[0]?.av, t: 'helmet', h: 4 }} x="-14" y="6" s="1.150" pose="sit" shirt="#ffd23f" /><path d="M-112 6h70l16 24h54l22-32h34l28 30v14H-112z" fill="#ff5a3c" /><path d="M-112 30h224v12H-112z" fill="#c63c24" /><path d="M42 -2l-12-26" stroke="#1d1830" stroke-width="7" stroke-linecap="round" /><path d="M20-32l22 10" stroke="#1d1830" stroke-width="9" stroke-linecap="round" /><circle cx="-76" cy="36" r="25" fill="#1d1830" /><circle cx="-76" cy="36" r="10" fill="#d8d4cc" /><circle cx="78" cy="38" r="22" fill="#1d1830" /><circle cx="78" cy="38" r="9" fill="#d8d4cc" /><circle cx="-88" cy="6" r="0" /><rect x="-108" y="-12" width="30" height="20" rx="6" fill="#fffaf0" /><text x="-93" y="4" text-anchor="middle" font-size="16" font-weight="800" fill="#1d1830">7</text></g>`,
  volley: (
    f,
    i,
  ) => html`${sky(i, '#7ed3f7', '#c9f0ff')}<circle cx="90" cy="78" r="36" fill="#fff3b0" /><path d="M0 190h400v60H0z" fill="#2f9bc9" /><path d="M0 206q50-12 100 0t100 0 100 0 100 0v44H0z" fill="#48b3dc" /><path d="M0 240q200-22 400 0v160H0z" fill="#f6dc9c" /><path d="M0 290q200-18 400 8v102H0z" fill="#eecb80" />
    <path d="M56 300V160M344 300V160" stroke="#8a4b2a" stroke-width="10" stroke-linecap="round" /><path d="M56 166h288v58H56z" fill="#fffaf0" fill-opacity=".55" /><g stroke="#1d1830" stroke-width="2" stroke-opacity=".45"><path d="M56 185h288M56 204h288M84 166v58M112 166v58M140 166v58M168 166v58M196 166v58M224 166v58M252 166v58M280 166v58M308 166v58" /></g><path d="M56 166h288" stroke="#ff5a3c" stroke-width="7" />
    <g transform="translate(236 98)"><circle r="24" fill="#fffaf0" /><path d="M-24 0q24-14 48 0M0-24q14 24 0 48M-17-17q30 6 34 34" fill="none" stroke="#2f55e8" stroke-width="4" /></g>
    <${Person} av=${f[0]?.av} x="196" y="238" s="1.250" pose="jump" shirt="#ff5a3c" /><${Person} av=${f[1]?.av} x="92" y="326" s="1.250" pose="cheer" shirt="#2f55e8" /><${Person} av=${f[2]?.av} x="308" y="330" s="1.250" pose="run" shirt="#a97bea" flip=${true} />`,
  snow: (
    f,
    i,
  ) => html`${sky(i, '#6fb7f0', '#dff2ff')}<path d="M-20 250L96 92l70 92 64-70 90 108 40-42 80 90z" fill="#8fb4dd" /><path d="M96 92l70 92-30 8-24-22-20 24-22-14-18 10zM230 114l50 60-26-6-20 18-20-22-18 6z" fill="#fff" /><path d="M0 246q200-60 400 20v134H0z" fill="#f2f9ff" /><path d="M0 330q140-70 400-10v80H0z" fill="#d5e7f7" />
    ${[
      [40, 262, 1],
      [74, 272, 0.8],
      [350, 268, 1.1],
      [318, 262, 0.75],
    ].map(
      (t) =>
        html`<g transform=${`translate(${t[0]} ${t[1]}) scale(${t[2]})`}><path d="M0-62l24 34H12l20 28H-32l20-28H-24z" fill="#2e7d62" /><path d="M0-62l24 34H12l20 28H4z" fill="#22644e" /><rect x="-5" y="0" width="10" height="12" fill="#7a4a2d" /></g>`,
    )}
    <g transform="translate(262 214)"><path d="M-34 0h68v-34h-68z" fill="#a85a34" /><path d="M-44-32L0-66l44 34z" fill="#fff" /><rect x="-10" y="-22" width="20" height="22" rx="3" fill="#ffd76b" /></g>
    <g transform="rotate(12 150 330)"><path d="M88 352h126M96 362h126" stroke="#ff5a3c" stroke-width="6" stroke-linecap="round" /><${Person} av=${{ ...f[0]?.av, t: 'beanie', h: 4 }} x="150" y="318" s="1.250" pose="ski" shirt="#2f55e8" /></g><g transform="rotate(12 286 352)"><path d="M232 378h112" stroke="#38b59b" stroke-width="6" stroke-linecap="round" /><${Person} av=${{ ...f[1]?.av, t: 'helmet', h: 6 }} x="286" y="344" s="1.050" pose="ski" shirt="#ffd23f" /></g>
    ${[
      [50, 40],
      [130, 60],
      [190, 26],
      [260, 56],
      [330, 34],
      [372, 90],
      [24, 120],
      [160, 130],
      [300, 140],
      [84, 190],
      [220, 190],
    ].map((s, n) => html`<circle cx=${s[0]} cy=${s[1]} r=${3 + (n % 3)} fill="#fff" />`)}`,
  lake: (
    f,
    i,
  ) => html`${sky(i, '#ffc7a1', '#ffe9c4')}<path d="M-10 210L80 104l54 60 62-84 86 110 44-46 90 80z" fill="#9a86c4" /><path d="M196 80l86 110h-40l-20-34-24 14z" fill="#7c69aa" /><path d="M0 206h400v194H0z" fill="#4aa3c7" /><path d="M0 206h400v26H0z" fill="#7cc4dc" /><g transform="translate(290 206)"><path d="M-54 6q54-34 108 0z" fill="#4a8a5f" /><path d="M-14-12v-26h30v26z" fill="#fffaf0" /><path d="M-18-36l19-18 19 18z" fill="#e0633f" /><path d="M-14-38v-26l-6 0 8-16 8 16h-4v26z" fill="#fffaf0" /></g>
    <g stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-linecap="round"><path d="M30 262h60M320 280h52M60 372h70M270 366h84" /></g>
    <${Person} av=${f[0]?.av} x="156" y="290" s="1.200" pose="wave" shirt="#ff5a3c" /><${Person} av=${f[1]?.av} x="240" y="290" s="1.200" pose="sit" shirt="#ffd23f" flip=${true} /><path d="M92 286h216q-14 50-54 50H146q-40 0-54-50z" fill="#8a4b2a" /><path d="M92 286h216l-4 12H96z" fill="#b36a3e" /><path d="M282 258l64 72" stroke="#6b3d22" stroke-width="7" stroke-linecap="round" /><path d="M338 318l22 26-14 8-18-26z" fill="#6b3d22" /><path d="M110 346q90 16 180 0" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="5" stroke-linecap="round" />`,
  gig: (
    f,
    i,
  ) => html`${sky(i, '#2a1450', '#7b2d6f')}<path d="M60 0L10 300h110zM340 0l50 300H280z" fill="#ffd23f" fill-opacity=".26" /><path d="M200-10L120 300h160z" fill="#ff7fa8" fill-opacity=".3" /><path d="M130 0L60 300h60zM270 0l70 300h-60z" fill="#6fc3f2" fill-opacity=".2" />
    <rect x="40" y="236" width="320" height="70" fill="#1d1033" /><rect x="40" y="228" width="320" height="12" rx="4" fill="#ff5a3c" />${[
      [62, 150],
      [298, 150],
    ].map(
      (b) =>
        html`<rect x=${b[0]} y=${b[1]} width="42" height="80" rx="6" fill="#0f081f" /><circle cx=${b[0] + 21} cy=${b[1] + 24} r="12" fill="#3b2a5c" /><circle cx=${b[0] + 21} cy=${b[1] + 56} r="15" fill="#3b2a5c" />`,
    )}
    <${Person} av=${f[0]?.av} x="200" y="190" s="1.250" pose="cheer" shirt="#ffd23f" /><g transform="translate(200 176) rotate(-24)"><path d="M10-4h66v8H10z" fill="#c9803d" /><ellipse cx="-4" cy="0" rx="26" ry="19" fill="#ff5a3c" /><circle cx="-2" cy="0" r="7" fill="#1d1033" /></g>
    <path d="M0 336q24-22 48 0 20-26 48 0 24-22 48 0 22-26 48 0 24-22 48 0 22-26 48 0 24-22 48 0 22-26 64 0v64H0z" fill="#120823" />${[
      [30, 330, -8],
      [118, 326, 6],
      [168, 334, -4],
      [252, 328, 8],
      [330, 332, -6],
      [374, 326, 5],
    ].map(
      (a) =>
        html`<g transform=${`translate(${a[0]} ${a[1]}) rotate(${a[2]})`}><path d="M0 40V-24" stroke="#120823" stroke-width="13" stroke-linecap="round" /><circle cy="-30" r="10" fill="#120823" /></g>`,
    )}${[
      [96, 90],
      [160, 60],
      [250, 80],
      [310, 60],
      [130, 130],
      [272, 124],
    ].map((s, n) => html`<circle cx=${s[0]} cy=${s[1]} r=${n % 2 ? 3 : 5} fill="#fff3b0" />`)}`,
};
export const SCENES = Object.keys(SCENE);
let sceneId = 0;
export const Scene = ({ k, who = [], cls }) =>
  html`<svg class=${cls || 'scene'} viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Drawn sample picture">${(SCENE[k] || SCENE.sunset)(who, `sc${k}${(sceneId = (sceneId + 1) % 9999)}`)}</svg>`;

// ---------- intro pictures, 360 x 330
const A = {
  maja: { c: 1, e: 'dot', m: 'grin', t: 'bun', h: 1 },
  luka: { c: 2, e: 'shades', m: 'smile', t: 'short', h: 0 },
  nik: { c: 3, e: 'happy', m: 'grin', t: 'cap', h: 6 },
  zala: { c: 4, e: 'dot', m: 'smile', t: 'long', h: 0 },
  tilen: { c: 0, e: 'sleepy', m: 'flat', t: 'beanie', h: 3 },
};
export const INTRO = {
  hill: () => html`<svg viewBox="0 0 360 330" aria-hidden="true"><circle cx="180" cy="150" r="118" fill="var(--sunny)" class="glow" /><circle cx="180" cy="150" r="86" fill="var(--sunny2)" /><path d="M8 276C60 214 120 202 180 202s120 12 172 74c7 26-8 48-34 48H42c-26 0-41-22-34-48z" fill="#4fa678" /><path d="M7 292c58-26 116-36 173-36s115 10 173 36c0 20-14 32-35 32H42c-21 0-35-12-35-32z" fill="#3f9068" />
    <${Person} av=${A.maja} x="72" y="236" s="1.050" pose="wave" shirt="#2f55e8" cls="bob b1" /><${Person} av=${A.luka} x="126" y="220" s="1.120" pose="cheer" shirt="#fffaf0" cls="bob b2" /><${Person} av=${A.nik} x="186" y="214" s="1.200" pose="jump" shirt="#ff5a3c" cls="hop" /><${Person} av=${A.zala} x="246" y="222" s="1.100" pose="cheer" shirt="#ffd23f" cls="bob b3" /><${Person} av=${A.tilen} x="300" y="240" s="1.050" pose="wave" shirt="#a97bea" cls="bob b1" />
    <g transform="translate(176 300) rotate(-14)"><rect x="-17" y="-30" width="34" height="58" rx="7" fill="#1d1830" /><rect x="-13" y="-24" width="26" height="42" rx="3" fill="#4a3d6b" /><path d="M-6-8h.01M6-8h.01M-5 4q5-4 10 0" stroke="#fffaf0" stroke-width="3" stroke-linecap="round" fill="none" /></g></svg>`,
  table:
    () => html`<svg viewBox="0 0 360 330" aria-hidden="true"><ellipse cx="180" cy="188" rx="112" ry="78" fill="#7a3d22" /><ellipse cx="180" cy="176" rx="112" ry="78" fill="#c97a48" /><ellipse cx="180" cy="172" rx="98" ry="66" fill="#d98a55" />${[
      [118, 146],
      [180, 128],
      [242, 146],
      [118, 200],
      [180, 218],
      [242, 200],
    ].map(
      (p) =>
        html`<ellipse cx=${p[0]} cy=${p[1]} rx="21" ry="16" fill="#fffaf0" /><ellipse cx=${p[0]} cy=${p[1] - 2} rx="13" ry="9" fill="#e5502f" /><ellipse cx=${p[0] - 3} cy=${p[1] - 4} rx="5" ry="3" fill="#ffd66b" />`,
    )}
    ${[
      [A.maja, 56, 116],
      [A.luka, 180, 58],
      [A.nik, 304, 116],
      [A.zala, 56, 236],
      [{ c: 5, e: 'dot', m: 'smile', t: 'short', h: 1 }, 180, 290],
    ].map(
      ([a, x, y]) =>
        html`<rect x=${x - 37} y=${y - 37} width="74" height="74" rx="21" fill="var(--soft)" /><${FaceAt} av=${a} x=${x} y=${y} r="29" ring="" />`,
    )}
    <rect x="267" y="199" width="74" height="74" rx="21" fill="none" stroke="#ff5a3c" stroke-width="5" stroke-dasharray="10 8" /><g class="arrive"><rect x="267" y="199" width="74" height="74" rx="21" fill="var(--soft)" /><${FaceAt} av=${{ ...A.tilen, e: 'happy', m: 'grin' }} x="304" y="236" r="29" ring="" /></g><g class="crownin" transform="translate(180 18)"><path d="M-17 11L-20-9l12 7 8-13 8 13 12-7-3 20z" fill="#ffd23f" stroke="#1d1830" stroke-width="3" stroke-linejoin="round" /></g></svg>`,
  photos:
    () => html`<svg viewBox="0 0 360 330" aria-hidden="true"><rect x="24" y="18" width="312" height="294" rx="46" fill="#2c2660" /><circle cx="284" cy="70" r="24" fill="#fff1c4" />${[
      [64, 60],
      [120, 44],
      [186, 62],
      [234, 38],
      [60, 118],
      [308, 140],
      [50, 250],
      [312, 250],
    ].map((s, n) => html`<circle cx=${s[0]} cy=${s[1]} r=${n % 3 ? 2.2 : 3.4} fill="#fff1c4" />`)}
    <g transform="translate(120 178) rotate(-11)" class="sway"><rect x="-62" y="-70" width="124" height="146" rx="10" fill="#fffaf0" /><svg x="-52" y="-60" width="104" height="104" viewBox="0 0 400 400">${SCENE.sunset([{ av: A.maja }, { av: A.zala }, { av: A.nik }], 'ip1')}</svg></g>
    <g transform="translate(236 196) rotate(9)" class="sway s2"><rect x="-62" y="-70" width="124" height="146" rx="10" fill="#fffaf0" /><rect x="-52" y="-60" width="104" height="104" rx="4" fill="#ffd23f" /><rect x="-24" y="-16" width="48" height="38" rx="9" fill="#1d1830" /><path d="M-14-16v-12a14 14 0 0 1 28 0v12" fill="none" stroke="#1d1830" stroke-width="8" /><circle cy="2" r="5" fill="#ffd23f" /><text y="66" text-anchor="middle" font-size="16" font-weight="800" fill="#1d1830">9:00</text></g></svg>`,
};

// while you answer the questions, your crew grows: one more friend walks in every time
export const Crew = ({ av, n, cls }) => {
  const F = [
    [A.maja, 116, '#2f55e8', 'wave'],
    [A.luka, 234, '#fffaf0', 'stand', 1],
    [A.nik, 58, '#ff5a3c', 'cheer'],
    [A.zala, 284, '#a97bea', 'wave'],
    [{ ...A.tilen, e: 'happy', m: 'smile' }, 331, '#38b59b', 'stand', 1],
  ];
  return html`<svg class=${'crew ' + cls} viewBox="0 0 360 152" aria-hidden="true"><path d="M4 132c50-18 112-28 176-28s126 10 176 28c-4 12-14 20-30 20H34c-16 0-26-8-30-20z" fill="#4fa678" />
    ${F.slice(0, n).map(([a, x, c, p, flip], i) => html`<${Person} key=${x} av=${a} x=${x} y=${104 + Math.abs(x - 176) * 0.05} s=".82" pose=${n > 4 && i < 4 ? 'cheer' : p} shirt=${c} flip=${flip} cls=${i === n - 1 ? 'joins ' + (x > 176 && !flip ? 'r' : '') : ''} />`)}
    <${Person} av=${av} x="176" y="99" s=".95" pose=${['stand', 'stand', 'wave', 'wave', 'cheer', 'jump'][n]} shirt="#1d1830" legs="#4a3d6b" /></svg>`;
};

// tiles for games and friend views, 160 x 104
export const TILE = {
  hs: () =>
    html`<rect width="160" height="104" fill="#7cc4f0" /><path d="M0 74q50-26 90-6t70-10v46H0z" fill="#79bd84" /><circle cx="80" cy="56" r="40" fill="#fffaf0" fill-opacity=".35" stroke="#ff5a3c" stroke-width="4" stroke-dasharray="9 6" /><${FaceAt} av=${A.nik} x="80" y="58" r="19" />${bush(36, 92, 0.4)}${bush(128, 94, 0.36)}`,
  spy: () =>
    html`<rect width="160" height="104" fill="#ff9838" /><${FaceAt} av=${{ c: 4, e: 'shades', m: 'smirk', t: 'none' }} x="80" y="66" r="30" ring="" /><path d="M34 48q46-17 92 0l-4 6q-42-13-84 0z" fill="#1d1830" /><path d="M56 44l5-28q19-8 38 0l5 28q-24-8-48 0z" fill="#3c3a78" /><path d="M57 36q23-8 46 0l1 7q-24-8-48 0z" fill="#ff5a3c" />`,
  mission: () =>
    html`<rect width="160" height="104" fill="#a97bea" /><rect x="34" y="24" width="92" height="60" rx="8" fill="#fffaf0" /><path d="M34 32l46 32 46-32" fill="none" stroke="#1d1830" stroke-width="4" stroke-linejoin="round" /><circle cx="80" cy="64" r="13" fill="#ff5a3c" /><path d="M75 64l4 4 7-8" fill="none" stroke="#fffaf0" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round" />`,
  hunt: () =>
    html`<rect width="160" height="104" fill="#38b59b" /><rect x="36" y="32" width="88" height="54" rx="12" fill="#1d1830" /><rect x="62" y="21" width="36" height="17" rx="6" fill="#1d1830" /><circle cx="80" cy="59" r="21" fill="#fffaf0" /><circle cx="80" cy="59" r="13" fill="#2f55e8" /><circle cx="75" cy="54" r="4" fill="#fffaf0" /><circle cx="112" cy="43" r="4" fill="#ff5a3c" />`,
  meet: () =>
    html`<rect width="160" height="104" fill="#ff7fa8" /><path d="M-4 104q84-46 168 0z" fill="#fffaf0" fill-opacity=".4" /><${FaceAt} av=${{ c: 6, e: 'dot', m: 'grin', t: 'curls', h: 1 }} x="50" y="58" r="24" ring="" /><${FaceAt} av=${{ c: 8, e: 'glasses', m: 'smile', t: 'short', h: 4 }} x="112" y="58" r="24" ring="" /><path d="M80 26l3 7 7 2-7 3-3 7-3-7-7-3 7-2z" fill="#ffd23f" />`,
  free: () =>
    html`<svg x="0" y="0" width="160" height="104" viewBox="0 18 100 65"><${City} /></svg><circle cx="58" cy="44" r="20" fill="#ff5a3c" fill-opacity=".3" /><path d="M58 62c-8-9-13-15-13-22a13 13 0 0 1 26 0c0 7-5 13-13 22z" fill="#ff5a3c" /><circle cx="58" cy="40" r="5" fill="#fffaf0" /><circle cx="116" cy="70" r="13" fill="#2f55e8" fill-opacity=".3" /><circle cx="116" cy="70" r="6" fill="#2f55e8" stroke="#fffaf0" stroke-width="2.500" />`,
  web: () =>
    html`<rect width="160" height="104" fill="#5b7cff" /><path d="M80 52L34 26M80 52l46-24M80 52L40 82M80 52l42 30" stroke="#fffaf0" stroke-width="4" /><${FaceAt} av=${A.maja} x="34" y="28" r="14" /><${FaceAt} av=${A.luka} x="126" y="30" r="14" /><${FaceAt} av=${A.nik} x="40" y="80" r="14" /><${FaceAt} av=${A.zala} x="122" y="80" r="14" /><${FaceAt} av=${{ c: 0, e: 'dot', m: 'smile', t: 'short', h: 1 }} x="80" y="52" r="18" />`,
  small: () =>
    html`<rect width="160" height="104" fill="#1d1830" />${[
      [40, 40, -8, '#ffd23f'],
      [82, 60, 4, '#ff7fa8'],
      [122, 36, 9, '#6fc3f2'],
    ].map(
      (b) =>
        html`<g transform=${`translate(${b[0]} ${b[1]}) rotate(${b[2]})`}><rect x="-19" y="-19" width="38" height="38" rx="10" fill=${b[3]} /><text y="10" text-anchor="middle" font-size="28" font-weight="800" fill="#1d1830">?</text></g>`,
    )}`,
};
export const Tile = ({ k, title, sub, onClick, badge }) =>
  html`<button class="tile" onClick=${onClick}><svg viewBox="0 0 160 104" aria-hidden="true">${TILE[k]()}</svg><b>${title}</b><small>${sub}</small>${badge ? html`<em>${badge}</em>` : null}</button>`;
export const Logo = ({ size = 40 }) =>
  html`<span class="logo" style=${`font-size:${size}px`} role="img" aria-label="Life">l<span class="i" aria-hidden="true">ı<svg viewBox="-50 -50 100 100"><circle r="46" fill="#ff5a3c" /><circle cx="-15" cy="-7" r="7" fill="#1d1830" /><circle cx="15" cy="-7" r="7" fill="#1d1830" /><path d="M-17 12q17 17 34 0" fill="none" stroke="#1d1830" stroke-width="8" stroke-linecap="round" /></svg></span>fe</span>`;
export { Fragment };
