// Questions, types, matching, game content and the sample world. No code here talks to the screen or the network.
import { dkey, addDays, dow, nowMin, atTime, list, shuffle } from './lib.js';

// ---------- questions. The answers live in profile.a
export const INTS = {
  gym: 'Gym',
  football: 'Football',
  ski: 'Skiing',
  karting: 'Karting',
  gaming: 'Gaming',
  music: 'Music',
  cooking: 'Cooking',
  building: 'Building things',
  hiking: 'Hiking',
  art: 'Art',
  films: 'Films',
  games: 'Board games',
  dancing: 'Dancing',
  swimming: 'Swimming',
  coffee: 'Coffee',
  animals: 'Animals',
};
export const FREE = { after: 'After school or work', late: 'Late evenings', wday: 'Weekend days', wnight: 'Weekend nights', odd: 'Random weekdays' };
export const ASK = [
  {
    k: 'drive',
    q: "It's Friday, 18:00. You're…",
    o: [
      ['go', 'Already outside', 'walk'],
      ['wait', 'Waiting for someone to text', 'phone'],
      ['plan', 'Organising everyone', 'plan'],
      ['sofa', 'On the sofa, comfy', 'sofa'],
    ],
  },
  {
    k: 'ints',
    q: 'What would you really do this week?',
    sub: 'Pick at least 3. This counts the most.',
    min: 3,
    grid: true,
    o: Object.entries(INTS).map(([k, t]) => [k, t, k]),
  },
  {
    k: 'size',
    q: 'Your perfect group is…',
    o: [
      [1, 'One or two people', 'smile'],
      [2, 'Three to five', 'friends'],
      [3, 'The more the better', 'web'],
    ],
  },
  {
    k: 'free',
    q: 'When are you usually free?',
    sub: 'Pick all that fit.',
    min: 1,
    o: [
      ['after', FREE.after, 'clock'],
      ['late', FREE.late, 'moon'],
      ['wday', FREE.wday, 'sun'],
      ['wnight', FREE.wnight, 'spark'],
      ['odd', FREE.odd, 'dice'],
    ],
  },
  {
    k: 'role',
    q: "In a group, you're the one who…",
    o: [
      ['talks', 'talks', 'talk'],
      ['listens', 'listens', 'ear'],
      ['laughs', 'makes everyone laugh', 'smile'],
      ['way', 'knows the way', 'compass'],
    ],
  },
  {
    k: 'soc',
    q: 'New people make you…',
    o: [
      [2, 'excited', 'spark'],
      [1, 'shy at first, then fine', 'hand'],
      [0, 'want a friend next to you', 'friends'],
    ],
  },
  {
    k: 'goal',
    q: 'What do you want more of?',
    sub: 'Pick one or two.',
    min: 1,
    max: 2,
    o: [
      ['friends', 'Time with my friends', 'heart'],
      ['new', 'New friends', 'add'],
      ['things', 'New things to try', 'compass'],
      ['out', 'Reasons to leave the house', 'home'],
    ],
  },
];

export const TYPES = {
  captain: {
    n: 'The Captain',
    i: 'crown',
    c: '#2f55e8',
    t: '#ffffff',
    d: 'Without you, the group chat would still be saying "we should meet sometime".',
    p: ['spark', 'sleeper'],
  },
  spark: {
    n: 'The Spark',
    i: 'spark',
    c: '#ff5a3c',
    t: '#1d1830',
    d: 'You say yes before you know what it is. Things start when you walk in.',
    p: ['captain', 'anchor'],
  },
  joker: {
    n: 'The Joker',
    i: 'smile',
    c: '#ff7fa8',
    t: '#1d1830',
    d: 'Every group photo is blurry, because you made someone laugh.',
    p: ['anchor', 'compass'],
  },
  anchor: {
    n: 'The Anchor',
    i: 'ear',
    c: '#38b59b',
    t: '#1d1830',
    d: 'You notice who went quiet. People tell you the real stuff.',
    p: ['joker', 'spark'],
  },
  compass: {
    n: 'The Compass',
    i: 'compass',
    c: '#a97bea',
    t: '#1d1830',
    d: 'You know the shortcut, the good table and the last bus.',
    p: ['sleeper', 'joker'],
  },
  sleeper: {
    n: 'The Sleeper Hit',
    i: 'sofa',
    c: '#ff9838',
    t: '#1d1830',
    d: "Hard to get off the sofa. Then you're the best part of the night.",
    p: ['captain', 'compass'],
  },
};
export function typeOf(a) {
  const s = { captain: 0, spark: 0, joker: 0, anchor: 0, compass: 0, sleeper: 0 },
    add = (o) => {
      for (const k in o) s[k] += o[k];
    };
  add({ plan: { captain: 3 }, go: { spark: 3 }, wait: { anchor: 1, joker: 1 }, sofa: { sleeper: 3 } }[a.drive] || {});
  add({ talks: { spark: 2 }, listens: { anchor: 3 }, laughs: { joker: 3 }, way: { compass: 3 } }[a.role] || {});
  add({ 2: { spark: 1 }, 1: { anchor: 1 }, 0: { sleeper: 1 } }[a.soc] || {});
  add({ 1: { anchor: 1 }, 3: { joker: 1, spark: 1 } }[a.size] || {});
  for (const g of a.goal || []) add({ friends: { captain: 1, anchor: 1 }, new: { spark: 1 }, things: { compass: 1 }, out: { sleeper: 2 } }[g] || {});
  return Object.keys(s).reduce((b, k) => (s[k] > s[b] ? k : b), 'captain');
}

// ---------- matching: 0 to 100, plus the reasons in plain words
const DRIVE = {
  'plan-wait': 1,
  'plan-sofa': 0.9,
  'go-plan': 0.9,
  'plan-plan': 0.4,
  'go-go': 0.9,
  'go-wait': 0.9,
  'go-sofa': 0.5,
  'wait-wait': 0.3,
  'sofa-wait': 0.2,
  'sofa-sofa': 0.5,
};
const ROLE = {
  'listens-talks': 1,
  'laughs-listens': 1,
  'laughs-talks': 0.8,
  'laughs-way': 0.9,
  'listens-way': 0.9,
  'talks-way': 0.9,
  'talks-talks': 0.4,
  'listens-listens': 0.5,
  'laughs-laughs': 0.8,
  'way-way': 0.4,
};
const pair = (t, a, b) => t[[a, b].sort().join('-')] ?? 0.5;
export function match(a, b) {
  if (!a?.ints || !b?.ints) return { n: 0, why: [], both: [] };
  const both = a.ints.filter((x) => b.ints.includes(x)),
    free = a.free.filter((x) => b.free.includes(x)),
    d = pair(DRIVE, a.drive, b.drive),
    r = pair(ROLE, a.role, b.role);
  const n = Math.round(
      (Math.min(both.length, 3) / 3) * 42 + (Math.min(free.length, 2) / 2) * 20 + (1 - Math.abs(a.size - b.size) / 2) * 12 + d * 16 + r * 10,
    ),
    why = [];
  if (both.length) why.push(`You both picked ${list(both.slice(0, 3).map((k) => INTS[k].toLowerCase()))}`);
  if (free.length)
    why.push(
      `Both free: ${free
        .slice(0, 2)
        .map((k) => FREE[k].toLowerCase())
        .join(', ')}`,
    );
  if (a.drive === 'plan' && b.drive !== 'plan') why.push('You plan, they show up');
  else if (b.drive === 'plan' && a.drive !== 'plan') why.push('They plan, you show up');
  else if (a.drive === 'go' && b.drive === 'go') why.push('You both say yes fast');
  else if (a.drive === 'sofa' && b.drive === 'go') why.push('They get you off the sofa');
  else if (b.drive === 'sofa' && a.drive === 'go') why.push('You get them off the sofa');
  if (r === 1)
    why.push(
      {
        talks: 'You talk, they listen',
        listens: b.role === 'talks' ? 'They talk, you listen' : 'They joke, you get it',
        laughs: 'You joke, they get it',
      }[a.role],
    );
  if (a.size === b.size && why.length < 3)
    why.push(['', 'You both like small groups', 'You both like a group of three to five', 'You both like big groups'][a.size]);
  return { n, why: why.slice(0, 3), both };
}

// ---------- Buddy's five questions a day
export const CHECK = [
  {
    k: 'e',
    q: 'How much energy have you got?',
    o: [
      ['Empty', 0],
      ['Okay', 1],
      ['Full', 2],
    ],
  },
  {
    k: 'u',
    q: 'Busy today?',
    o: [
      ['Free all day', 0],
      ['Till 16:00', 960],
      ['Till 18:00', 1080],
      ['Till 20:00', 1200],
    ],
  },
  {
    k: 'm',
    q: 'How are you feeling?',
    sub: 'Only you see this answer.',
    o: [
      ['Rough', 0],
      ['Normal', 1],
      ['Great', 2],
    ],
  },
  {
    k: 'w',
    q: 'Where will you be?',
    place: true,
    o: [
      ['Home', 'home'],
      ['School or work', 'school'],
      ['In town', 'town'],
    ],
  },
  {
    k: 'b',
    q: 'What can you spend?',
    sub: 'Never shown to the group.',
    o: [
      ['Nothing', 0],
      ['About 5 €', 1],
      ['20 € is fine', 2],
    ],
  },
];
export const SPOT = { home: [78, 80], school: [20, 22], town: [50, 50] };
// name, kind, x, y on the sample city, price 0-2, calm enough for tired people
export const VENUES = [
  ['Lipa café', 'drink', 40, 56, 1, 1],
  ['River bar', 'drink', 64, 34, 2, 1],
  ['Thermos tea in the park', 'drink', 27, 70, 0, 1],
  ['Burger corner', 'eat', 52, 61, 2, 1],
  ['Market snacks', 'eat', 46, 31, 1, 1],
  ['Picnic in the park', 'eat', 27, 72, 0, 1],
  ['Bowling', 'do', 72, 63, 2, 0],
  ['Arcade', 'do', 35, 38, 1, 1],
  ['Hide and seek in the park', 'do', 29, 69, 0, 0],
  ['Board games at the library', 'do', 58, 53, 0, 1],
];
export const PICKS = {
  drink: ['Drink', 'coffee', 'Drinks!'],
  eat: ['Eat', 'cooking', 'Food!'],
  do: ['Do something', 'football', "Let's do something!"],
};
// used when Buddy has no AI: honest, general ideas that work in any town
export const IDEAS = {
  drink: [
    ['Hot chocolate somewhere warm', 1],
    ['Tea from a thermos on a bench with a view', 0],
    ['Try the café nobody has been to', 1],
  ],
  eat: [
    ['Everyone brings one snack, share them all', 0],
    ['Cook one pot of pasta together', 0],
    ['Pizza, split between all of you', 1],
  ],
  do: [
    ['Walk to the highest point nearby', 0],
    ['Football or frisbee until it gets dark', 0],
    ['Bowling, losers buy the drinks', 2],
    ["Board games at someone's place", 0],
  ],
};

// ---------- games
// starters for the year list
export const DREAMS = [
  'Sleep under the stars',
  'Cook dinner for everyone',
  'Take a train somewhere new',
  'Swim in a cold lake',
  'Watch a sunrise together',
  'Build something and race it',
  'A day with no phones',
  'Go to a concert',
  'Teach each other one thing',
  'Climb the highest hill around',
  'Ski till the lifts close',
  'Visit the friend who lives far away',
];

export const PLACES = [
  'Ski lift',
  'Cinema',
  'Airport',
  'Beach',
  'School gym',
  'Night train',
  'Castle',
  'Karting track',
  'Campsite',
  'Wedding',
  'Swimming pool',
  'Supermarket',
  'Burger place',
  'Museum',
  'Boat',
  'Hospital',
  'Zoo',
  'Hair salon',
  'Football stadium',
  'Mountain hut',
  'Library',
  'Police station',
  'Farm',
  'Concert',
];
export const MISSIONS = [
  'Get someone to say "no way"',
  'Make two people high five',
  'Get someone to tell a story from primary school',
  'Swap seats with someone without explaining',
  'Get the whole group to sing one line',
  'Get someone to teach you something',
  'Make someone laugh without talking',
  'Get someone to guess your favourite food',
  'Start a slow clap that others join',
  'Get someone to show you their oldest photo',
  'Get three people to look up at the same time',
  'Hand someone a random object and have them keep it for a minute',
  'Get someone to talk about their first pet',
  'Get two people to argue about pizza toppings',
  'Make someone repeat a sentence three times',
  'Get a compliment without asking for it',
  'Get someone to walk backwards',
  'Have everyone stand in a circle',
];
export const HUNT = [
  'All your shoes in a circle',
  'Something older than all of you together',
  'A shadow that looks like an animal',
  'The whole group mid-jump',
  'Something in the shape of a heart',
  'The highest place you can safely reach',
  'A sign with a spelling mistake',
  'Five things in the same colour',
  'A reflection with everyone in it',
  'The best tree',
  'Your group as a band poster',
  'A number bigger than 1000',
  "Something that shouldn't be there",
  "Everyone's hands making a star",
  'The oldest door you can find',
  'Someone being a statue',
];

// ---------- the sample world. Ids start with "demo." and never reach the shared database
const F = (n, u, av, drive, ints, size, free, role, soc, goal, bio, more = {}) => {
  const a = { drive, ints, size, free, role, soc, goal };
  return { n, u, av, a, ty: typeOf(a), bio, ph: null, meet: true, req: 'all', box: true, adult: true, demo: true, ...more };
};
export const PEOPLE = {
  maja: F(
    'Maja',
    'maja_22',
    { c: 1, e: 'dot', m: 'grin', t: 'bun', h: 1 },
    'plan',
    ['football', 'cooking', 'ski', 'music', 'coffee'],
    2,
    ['after', 'wnight'],
    'talks',
    2,
    ['friends'],
    'Always 2 minutes late.',
  ),
  luka: F(
    'Luka',
    'luka_123',
    { c: 2, e: 'shades', m: 'smile', t: 'short', h: 0 },
    'go',
    ['karting', 'cooking', 'gaming', 'gym'],
    2,
    ['after', 'wday', 'wnight'],
    'laughs',
    2,
    ['things'],
    'Burgers are a personality.',
  ),
  nik: F(
    'Nik',
    'nik.zip',
    { c: 3, e: 'happy', m: 'grin', t: 'cap', h: 6 },
    'go',
    ['karting', 'building', 'gym', 'hiking', 'gaming'],
    2,
    ['after', 'late', 'wday'],
    'way',
    1,
    ['friends', 'things'],
    'If it has wheels, yes.',
  ),
  zala: F(
    'Zala',
    'zala_77',
    { c: 4, e: 'dot', m: 'smile', t: 'long', h: 0 },
    'wait',
    ['swimming', 'art', 'hiking', 'games', 'animals'],
    1,
    ['late', 'wday'],
    'listens',
    1,
    ['friends'],
    'Quiet until there are board games.',
  ),
  tilen: F(
    'Tilen',
    'tilen_off',
    { c: 0, e: 'sleepy', m: 'flat', t: 'beanie', h: 3 },
    'sofa',
    ['gaming', 'films', 'games', 'animals'],
    1,
    ['late', 'wnight'],
    'laughs',
    0,
    ['out'],
    'I might come.',
  ),
  ema: F(
    'Ema',
    'ema_09',
    { c: 6, e: 'wink', m: 'smile', t: 'curls', h: 1 },
    'plan',
    ['football', 'dancing', 'coffee', 'films'],
    3,
    ['after', 'wnight'],
    'talks',
    2,
    ['new'],
    'Snacks in every pocket.',
    {
      clue: { maja: 'She blocks every ball at volleyball.', luka: "She's in my class and always has snacks." },
      met: 'You sat next to her on the school trip bus.',
      opt: ['Ema', 'Lara', 'Neža'],
    },
  ),
  jan: F(
    'Jan',
    'jan.fixes',
    { c: 7, e: 'glasses', m: 'smirk', t: 'spikes', h: 2 },
    'go',
    ['building', 'music', 'karting', 'gym'],
    2,
    ['late', 'wday'],
    'laughs',
    1,
    ['things'],
    'Bikes, drums, bad jokes.',
    {
      clue: { luka: 'He fixes bikes in his garage.', nik: "We play in the same band. He's the loud one." },
      met: 'He once fixed your chain and wanted no money.',
      opt: ['Rok', 'Jan', 'Matic'],
    },
  ),
  sara: F(
    'Sara',
    'sara_e4',
    { c: 8, e: 'happy', m: 'smile', t: 'short', h: 4 },
    'wait',
    ['games', 'hiking', 'animals', 'swimming'],
    2,
    ['wday', 'odd'],
    'listens',
    1,
    ['friends', 'things'],
    'Tiny and very fast.',
    {
      clue: { zala: "She's my cousin. Tiny and very fast.", tilen: 'She beat me at chess in 12 moves.' },
      met: 'You raced her at a birthday when you were 8.',
      opt: ['Tina', 'Eva', 'Sara'],
    },
  ),
  anon: F(
    'Someone',
    '',
    { c: 9, e: 'dot', m: 'flat', t: 'none', h: 0 },
    'wait',
    ['films', 'coffee', 'art'],
    1,
    ['odd'],
    'listens',
    0,
    ['friends'],
    '',
    { box: false, meet: false },
  ),
  rok: F(
    'Rok',
    'rok_on',
    { c: 9, e: 'dot', m: 'grin', t: 'phones', h: 4 },
    'go',
    ['karting', 'music', 'gym', 'gaming', 'building'],
    3,
    ['late', 'wnight'],
    'talks',
    2,
    ['new', 'things'],
    'Playlist ready, engine running.',
  ),
  neza: F(
    'Neža',
    'neza.k',
    { c: 5, e: 'glasses', m: 'smile', t: 'bun', h: 2 },
    'plan',
    ['games', 'coffee', 'art', 'films', 'cooking'],
    2,
    ['after', 'wday'],
    'listens',
    1,
    ['new'],
    'I bring the board games.',
  ),
  lara: F(
    'Lara',
    'lara_up',
    { c: 6, e: 'dot', m: 'grin', t: 'helmet', h: 5 },
    'go',
    ['ski', 'hiking', 'swimming', 'dancing', 'football'],
    3,
    ['wday', 'wnight', 'odd'],
    'talks',
    2,
    ['things'],
    'If there is snow, I am gone.',
  ),
  matic: F(
    'Matic',
    'matic11',
    { c: 7, e: 'happy', m: 'smirk', t: 'cap', h: 4 },
    'plan',
    ['football', 'gym', 'ski', 'gaming'],
    3,
    ['after', 'wday'],
    'way',
    1,
    ['friends', 'new'],
    'We need one more for football.',
  ),
  eva: F(
    'Eva',
    'eva.moon',
    { c: 1, e: 'wink', m: 'oh', t: 'curls', h: 0 },
    'wait',
    ['art', 'music', 'hiking', 'films', 'animals'],
    1,
    ['late', 'odd'],
    'listens',
    0,
    ['new', 'out'],
    'Night walks over parties.',
  ),
  bor: F(
    'Bor',
    'bor_dice',
    { c: 3, e: 'shades', m: 'flat', t: 'spikes', h: 3 },
    'sofa',
    ['games', 'gaming', 'cooking', 'films'],
    2,
    ['late', 'wnight'],
    'laughs',
    1,
    ['out', 'friends'],
    'Serious face, terrible jokes.',
  ),
};
export const HANGS = [
  { id: 'kart', t: 'Karting for beginners', i: 'karting', who: ['rok', 'lara', 'jan'], dow: 5, a: 960, b: 1080, place: 'Karting hall', left: 2 },
  {
    id: 'games',
    t: 'Board games, loser makes tea',
    i: 'games',
    who: ['neza', 'bor', 'sara'],
    dow: 6,
    a: 900,
    b: 1080,
    place: 'City library',
    left: 2,
  },
  { id: 'five', t: 'Five-a-side football', i: 'football', who: ['matic', 'ema', 'lara'], dow: 3, a: 1140, b: 1230, place: 'School pitch', left: 3 },
  {
    id: 'walk',
    t: 'Night walk up to the castle',
    i: 'hiking',
    who: ['eva', 'sara', 'zala'],
    dow: 4,
    a: 1260,
    b: 1380,
    place: 'Meet at the fountain',
    left: 3,
  },
  {
    id: 'cook',
    t: 'Cook something none of you can cook',
    i: 'cooking',
    who: ['neza', 'bor', 'luka'],
    dow: 6,
    a: 1080,
    b: 1260,
    place: 'Community kitchen',
    left: 1,
  },
  { id: 'gym', t: 'First gym session, no judging', i: 'gym', who: ['matic', 'rok', 'nik'], dow: 0, a: 1080, b: 1170, place: 'City gym', left: 2 },
  { id: 'boat', t: 'Build a cardboard boat', i: 'building', who: ['jan', 'rok', 'nik'], dow: 5, a: 660, b: 900, place: 'Makerspace', left: 2 },
  { id: 'jam', t: 'Jam session, any level', i: 'music', who: ['jan', 'eva', 'rok'], dow: 5, a: 1140, b: 1290, place: 'Youth centre', left: 2 },
  { id: 'swim', t: 'Swim, then hot chocolate', i: 'swimming', who: ['lara', 'zala', 'sara'], dow: 6, a: 600, b: 720, place: 'City pool', left: 2 },
  { id: 'film', t: 'Film night, everyone votes', i: 'films', who: ['bor', 'ema', 'eva'], dow: 4, a: 1200, b: 1350, place: 'Youth centre', left: 3 },
];
const id = (k) => 'demo.' + k;
export const nextDow = (d, minEnd = 0) => {
  const t = dkey(),
    n = (d - dow(t) + 7) % 7;
  return addDays(t, n === 0 && nowMin() > minEnd ? 7 : n);
};

export function seed(me, was) {
  const W = {
      profiles: {},
      links: {},
      groups: {},
      days: {},
      status: {},
      msgs: {},
      moments: {},
      hearts: {},
      notes: {},
      plans: {},
      rsvps: {},
      wishes: {},
    },
    t = dkey(),
    now = Date.now(),
    min = 6e4,
    H = 36e5;
  for (const k in PEOPLE) W.profiles[id(k)] = { ...PEOPLE[k], at: now - 40 * 24 * H };
  const link = (a, b, s, ok = true, by = a, at = now - 30 * 24 * H) => {
    const [x, y] = [a, b].sort();
    W.links[`${x}~${y}`] = { a: x, b: y, by, ok, s, at, demo: true };
  };
  link(me, id('maja'), ['School trip', 'Volleyball']);
  link(me, id('luka'), ['School trip']);
  link(me, id('nik'), ['Karting crew', 'School trip']);
  link(me, id('zala'), ['Volleyball']);
  link(me, id('tilen'), ['Volleyball']);
  link(id('jan'), me, ['He fixed your bike chain'], false, id('jan'), now - 50 * min);
  for (const [a, b, s] of [
    ['maja', 'zala', 'Volleyball'],
    ['luka', 'nik', 'Karting crew'],
    ['nik', 'tilen', 'Primary school'],
    ['maja', 'luka', 'School trip'],
    ['maja', 'ema', 'Volleyball'],
    ['luka', 'ema', 'Same class'],
    ['luka', 'jan', 'Bike garage'],
    ['nik', 'jan', 'The band'],
    ['zala', 'sara', 'Cousins'],
    ['tilen', 'sara', 'Chess club'],
    ['tilen', 'anon', 'Chess club'],
    ['nik', 'anon', 'The band'],
    ['rok', 'nik', 'Karting crew'],
    ['neza', 'zala', 'Library'],
    ['lara', 'maja', 'Ski club'],
    ['bor', 'tilen', 'Online'],
    ['matic', 'luka', 'Gym'],
    ['eva', 'zala', 'Art class'],
  ])
    link(id(a), id(b), [s]);
  const grp = (k, n, who, c) => {
    W.groups[id('g.' + k)] = { t: n, m: [me, ...who.map(id)], by: id(who[0]), at: now - 30 * 24 * H, c, demo: true };
  };
  grp('usual', 'The usual', ['maja', 'luka', 'nik', 'zala', 'tilen'], 0);
  grp('volley', 'Volleyball', ['maja', 'zala', 'tilen'], 4);
  grp('kart', 'Karting crew', ['nik', 'luka'], 3);
  const st = (k, o) => {
    W.status[id(k)] = { d: t, demo: true, at: now - 90 * min, ...o };
  };
  st('maja', { e: 2, u: 0, w: 'pin', xy: [24, 20], b: 2, free: now + 3 * H, area: 'Old town', fat: now - 1 * min });
  st('luka', { e: 1, u: 960, w: 'pin', xy: [82, 22], b: 2 });
  st('nik', { e: 2, u: 1020, w: 'pin', xy: [74, 40], b: 1, free: now + 2 * H, area: 'Riverside', fat: now - 5 * min });
  st('zala', { e: 0, u: 0, w: 'pin', xy: [32, 84], b: 2, free: now + 4 * H, area: 'Park', fat: now - 2 * min });
  st('tilen', { e: 0, u: 0, w: 'pin', xy: [88, 72], b: 2 });
  const say = (g, k, when, text) => {
    const mk = id('g.' + g) + '~' + id(k) + '~seed';
    (W.msgs[mk] ||= { g: id('g.' + g), u: id(k), d: 'seed', l: [], demo: true }).l.push({
      i: 's' + g + k + W.msgs[mk].l.length,
      t: text,
      at: now - when * min,
    });
  };
  say('usual', 'tilen', 26 * 60, "I'm not coming, too tired");
  say('usual', 'nik', 26 * 60 - 3, '20 minutes. We pick you up.');
  say('usual', 'tilen', 22 * 60, 'ok that was actually good');
  say('usual', 'maja', 38, 'noo I was 2 minutes late');
  say('usual', 'luka', 36, 'captain pls pick food');
  say('volley', 'zala', 200, 'We need a fourth for Friday');
  say('volley', 'maja', 190, 'Everyone said yes except one 👀');
  say('kart', 'luka', 400, 'New track record or I walk home');
  say('kart', 'nik', 395, 'enjoy the walk');
  // three groups, one evening
  const fri = nextDow(4, 960),
    wk = fri,
    plan = (k, o) => {
      W.plans[id(`p.${k}.${wk}`)] = { ...o, d: fri, demo: true, at: now - 5 * H };
    };
  plan('usual', { t: "Burgers at Luka's", g: id('g.usual'), a: 1140, b: 1320, place: "Luka's place", by: id('luka'), alt: [2, 1, 6], seen: 9 });
  plan('volley', { t: 'Bowling', g: id('g.volley'), a: 1200, b: 1380, place: 'Bowling hall', by: id('zala'), alt: [5, 6], seen: 24 });
  plan('kart', { t: 'Racing', g: id('g.kart'), a: 1020, b: 1110, place: 'Karting track', by: id('nik'), alt: [6, 5], seen: 5 });
  W.plans[id('p.gym')] = {
    t: 'Gym',
    g: null,
    m: [me, id('nik')],
    rep: [0, 3],
    a: 1080,
    b: 1170,
    place: 'City gym',
    by: me,
    demo: true,
    at: now - 20 * 24 * H,
  };
  const rs = (k, o) => {
    W.rsvps[id(k)] = { demo: true, r: Object.fromEntries(Object.entries(o).map(([p, s]) => [id(`p.${p}.${wk}`), { s, at: now - 3 * H }])) };
  };
  rs('maja', { usual: 'in', volley: 'in' });
  rs('luka', { usual: 'in', kart: 'in' });
  rs('nik', { usual: 'in', kart: 'in' });
  rs('zala', { usual: 'in', volley: 'in' });
  rs('tilen', { volley: 'short' });
  W.plans[id('p.oranges')] = {
    pin: 'box',
    t: 'Oranges',
    g: id('g.usual'),
    n: 10,
    unit: 'kg',
    eur: 1.6,
    why: "Maja's aunt drives them here. Pick up at Maja's.",
    by: id('maja'),
    x: [],
    demo: true,
    at: now - 6 * H,
  };
  for (const [k, q] of [
    ['maja', 3],
    ['zala', 3],
  ])
    W.rsvps[id(k)].r[id('p.oranges')] = { s: 'in', q, at: now - 5 * H };
  const mo = (k, by, h, o) => {
    W.moments[id('m.' + k)] = { by: id(by), at: now - h * H, k: 'photo', demo: true, ...o, who: (o.who || []).map(id) };
  };
  mo('bush', 'zala', 17, {
    sc: 'sunset',
    g: id('g.usual'),
    cap: 'Nik hid behind a bush for 40 minutes. We had already gone for pizza.',
    who: ['maja', 'nik', 'luka'],
  });
  mo('dev', 'maja', 3, { sc: 'gig', g: id('g.usual'), cap: 'Group photo', who: ['maja', 'luka', 'nik', 'zala'], open: atTime(addDays(t, 1), 540) });
  mo('pizza', 'luka', 41, { sc: 'pizza', g: id('g.usual'), cap: 'Four people, one pizza, zero phones.', who: ['luka', 'maja', 'zala', 'nik'] });
  mo('lap', 'nik', 66, { sc: 'karting', k: 'video', g: id('g.kart'), cap: 'Personal best: 41.8 seconds.', who: ['nik'] });
  mo('walk', 'maja', 92, {
    sc: 'night',
    g: id('g.volley'),
    cap: 'Tilen came for 20 minutes and stayed for three hours.',
    who: ['maja', 'zala', 'tilen'],
  });
  mo('lake', 'tilen', 140, { sc: 'lake', g: id('g.usual'), cap: 'ok fine, outside is good', who: ['tilen', 'nik'] });
  mo('s1', 'maja', 2, { sc: 'snow', story: true, tx: 'first run of the day', ty: 18, who: ['maja', 'luka'] });
  mo('s2', 'maja', 1.5, { sc: 'volley', story: true, tx: 'from this to snow in 6 months', ty: 74, who: ['maja', 'zala', 'nik'] });
  mo('s3', 'nik', 5, { sc: 'karting', story: true, tx: 'worth getting up for', ty: 16, who: ['nik'] });
  mo('s4', 'luka', 8, { sc: 'gig', story: true, tx: 'front row!!', ty: 20, who: ['luka'] });
  const M = (k) => id('m.' + k);
  for (const [k, a] of Object.entries({
    maja: ['bush', 'pizza', 'lake'],
    nik: ['bush', 'walk'],
    luka: ['bush', 'lake', 'walk'],
    zala: ['pizza', 'lake'],
    tilen: ['walk'],
  }))
    W.hearts[id(k)] = { demo: true, m: Object.fromEntries(a.map((x) => [M(x), 1])) };
  const nt = (k, a) => {
    W.notes[id(k)] = { demo: true, l: a.map(([m, h, x], i) => ({ i: k + i, m: M(m), t: x, at: now - h * H })) };
  };
  nt('nik', [
    ['bush', 16, 'I was winning'],
    ['lake', 138, 'told you'],
  ]);
  nt('tilen', [['walk', 90, 'it was 2 hours 40']]);
  nt('maja', [['pizza', 40, 'two slices each, I counted']]);
  // things for this year, or next year if it is already December
  const y = new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0),
    wi = (k, h, x, m) => {
      W.wishes[id(k)] = {
        demo: true,
        l: [{ i: 'demo.w.' + k, t: x, y, at: now - h * H }],
        m: Object.fromEntries(m.map((o) => ['demo.w.' + o, now - 2 * H])),
      };
    };
  wi('nik', 30, 'Sleep on top of a mountain', ['maja', 'zala']);
  wi('maja', 28, 'Swim in the lake before school', ['nik', 'luka']);
  wi('luka', 26, 'A kart race where the loser cooks', ['nik', 'maja']);
  wi('zala', 20, 'Take the first train, no matter where', ['nik', 'maja', 'luka']);
  wi('tilen', 4, 'Be the first one there, once', []);
  // crowns: you, unless you wore it yesterday
  const crown = (g, k, h) => {
    W.days[`${id('g.' + g)}~${t}`] = { g: id('g.' + g), d: t, cap: k === me ? me : id(k), at: now - h * H, demo: true, done: {} };
  };
  crown('usual', was === me ? 'zala' : me, 0);
  crown('volley', 'maja', 2);
  crown('kart', 'nik', 1);
  return W;
}
// what sample friends answer in their chat
export function reply(text) {
  const t = text.toLowerCase(),
    any = (a) => a[Math.floor(Math.random() * a.length)];
  if (/burger|pizza|food|eat|hungry|kebab|burek/.test(t)) return any(['yes. food. now.', 'I can be there in 10', 'only if we share fries']);
  if (/tired|dead|exhausted|sleep/.test(t))
    return any(['20 minutes, then you can go home', 'we come to you then', 'ok but tomorrow you have no excuse']);
  if (/hi\b|hey|hello|yo\b|sup|živjo|ej/.test(t)) return any(['heyy', 'yo', 'finally someone writes']);
  if (/\?/.test(t)) return any(["I'm in", 'when?', 'yes, if Tilen comes', 'sure, who else?']);
  if (/haha|lol|xd|😂/.test(t)) return any(['😂', 'stop', 'never forgetting that']);
  return any(['ok nice', 'deal', "let's do it", 'tell the others', 'true']);
}
export { shuffle };
