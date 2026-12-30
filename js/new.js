// "Something new": the bot looks for things a group has never done together. It works on the phone itself and only looks at the group's own plans.
import { html, useState, dkey, list, openSheet, closeAll, closeSheet, go, Sheet, toast, blip, bump } from './lib.js';
import { Icon } from './art.js';
import { D, patch, put } from './store.js';
import { me, G, P, acts, nameOf, plansMine, over, newId, say, pick } from './model.js';
import { topic } from './topics.js';
import { dealsFor } from './nearby.js';
import { pricesFor } from './prices.js';
import { gps, flat } from './seek.js';

const WARM = [4, 5, 6, 7, 8, 9, 10],
  SUMMER = [6, 7, 8, 9],
  WINTER = [12, 1, 2, 3];
// activity: why it's fun, in which months, and which answer in somebody's profile fits
const FUN = {
  padel: ['Easier than tennis, and four can play at once.', 0, 'football'],
  karting: ['Loser buys the drinks.', 0, 'karting'],
  bowling: ['Even the worst player wins one round.', 0, 'games'],
  climbing: ['No rope needed on the low walls, just soft mats.', 0, 'gym'],
  'mini-golf': ['Everybody thinks they are good at it.', WARM, 'games'],
  'escape-rooms': ["One hour, one locked room. You'll see who stays calm.", 0, 'games'],
  'laser-tag': ['Hide and seek with lights.', 0, 'gaming'],
  paintball: ['Two teams, one flag, a lot of paint.', WARM, 'gaming'],
  trampolines: ['Ten minutes and everybody is laughing.', 0, 'gym'],
  'ice-skating': ['Hold on to the one who can do it.', [11, ...WINTER], 'ski'],
  sledding: ['All you need is a hill and something flat.', WINTER, 'ski'],
  'snowball-fights': ['Two teams, two walls of snow.', WINTER, 'ski'],
  skiing: ['One day, one mountain, one hot chocolate.', WINTER, 'ski'],
  curling: ['Sweeping has never been this serious.', WINTER, 'games'],
  'pool-and-billiards': ['Two against two, loser racks the balls.', 0, 'games'],
  darts: ['Start at 301 and see who gets to zero.', 0, 'games'],
  'table-tennis': ['Play around the table, all of you at once.', 0, 'football'],
  badminton: ['Two rackets, one shuttle and any park.', WARM, 'football'],
  'beach-volleyball': ['Falling down is half the fun.', SUMMER, 'football'],
  'ultimate-frisbee': ['One disc and two bags as goals.', WARM, 'football'],
  'disc-golf': ['Golf with a frisbee, mostly for free.', WARM, 'hiking'],
  archery: ['Quiet, until somebody hits the middle.', 0, 'gym'],
  'horse-riding': ['The horse decides more than you think.', WARM, 'animals'],
  'kayaking-and-canoeing': ['Two in a boat shows who is the boss.', SUMMER, 'swimming'],
  paddleboarding: ['The first one to fall in buys ice cream.', SUMMER, 'swimming'],
  'water-parks': ['One day, every slide.', 0, 'swimming'],
  'rope-courses': ['High up in the trees, clipped in all the time.', WARM, 'hiking'],
  vr: ['Look silly together in another world.', 0, 'gaming'],
  'sim-racing': ['A real race, without the crash bill.', 0, 'karting'],
  karaoke: ['Nobody has to be good at it.', 0, 'music'],
  'pub-quizzes': ['Every group has one person who knows it all.', 0, 'games'],
  'board-games': ['Phones in a pile, one box on the table.', 0, 'games'],
  geocaching: ['Real hidden boxes, probably some near you.', 0, 'hiking'],
  stargazing: ['Find a dark spot, bring blankets.', 0, 'hiking'],
  'sunrises-and-sunsets': ['Get up once for it. You will remember that one.', 0, 'hiking'],
  'campfires-and-bbq': ['Somebody brings food, somebody brings stories.', WARM, 'cooking'],
  caves: ['The same temperature all year, and no signal.', 0, 'hiking'],
  castles: ['Climb up, then argue who would have been king.', 0, 'hiking'],
  'theme-parks': ['Ride first, eat later.', WARM, 'games'],
  pottery: ['Everybody goes home with something wonky.', 0, 'art'],
  cooking: ['One dish, everybody gets one job.', 0, 'cooking'],
  'stand-up-comedy': ["Don't sit in the first row. Or do.", 0, 'films'],
  'concerts-and-festivals': ['Pick a band only one of you knows.', 0, 'music'],
  'museums-and-galleries': ['Everybody picks the piece they would steal.', 0, 'art'],
  'zoo-and-wildlife': ['Find the animal that is most like each of you.', 0, 'animals'],
  thrifting: ['Ten euros each. The best outfit wins.', 0, 'art'],
};
const near = (at) => {
  if (!gps.p) return true;
  const f = flat(gps.p, at);
  return Math.hypot(f.x, f.y) < 7e4;
};
// what they did: their activities, plans that are over, and what somebody ticked off
export const never = (id) => {
  const g = G(id),
    did = new Set([...acts(g).map((t) => t.k), ...(g?.d || [])]),
    old = plansMine()
      .filter((p) => p.g === id && over(p))
      .map((p) => p.t.toLowerCase()),
    m = +dkey().slice(5, 7);
  return Object.entries(FUN)
    .map(([k, [line, months, like]]) => ({ ...topic(k), line, months, like }))
    .filter((t) => t.k && !did.has(t.k) && (!t.months || t.months.includes(m)) && !old.some((x) => x.includes(t.n.toLowerCase())))
    .map((t) => {
      const deal = dealsFor(t.k)[0],
        price = pricesFor(t.k).filter((x) => near(x.at))[0],
        fans = g.m.filter((u) => P(u).a?.ints?.includes(t.like));
      return { ...t, deal, price, fans, s: Math.random() * 4 + (deal ? 2 : 0) + (price ? 1.5 : 0) + (fans.length ? 1 : 0) };
    })
    .sort((a, b) => b.s - a.s);
};
const extra = (t) =>
  t.deal
    ? `${t.deal.who}, ${t.deal.city}: ${t.deal.n} (${t.deal.tag})`
    : t.price
      ? `${t.price.n}: ${t.price.from}`
      : t.fans.length
        ? `Could be one for ${list(t.fans.slice(0, 2).map((u) => (u === me() ? 'you' : nameOf(u))))}`
        : '';

export function SomethingNew({ id }) {
  const [all] = useState(() => never(id)),
    [at, setAt] = useState(0),
    [out, setOut] = useState([]),
    left = all.filter((t) => !out.includes(t.k)),
    from = at < left.length ? at : 0,
    l = left.slice(from, from + 3),
    g = G(id);
  if (!g) return null;
  const today = (t) => {
    blip('win');
    pick(id, t.k);
    closeAll();
    go('chat', id);
    import('./chat.js').then((m) => openSheet(m.Today, { id }));
  };
  const later = (t) => {
    closeAll();
    go('plan');
    import('./plan.js').then((m) => openSheet(m.NewPlan, { title: t.n, group: id, where: t.deal?.who || t.price?.n || '' }));
  };
  const vote = () => {
    put('plans', newId(false), {
      by: me(),
      at: Date.now(),
      g: id,
      pin: 'poll',
      t: 'Something new: what do we try?',
      why: '',
      on: null,
      l: [...l.map((t) => `${t.e} ${t.n}`), 'None of these'],
    });
    say(id, '🎲 Something new? Vote on top.', { quiet: 1 });
    blip('win');
    closeAll();
    go('chat', id);
    toast('The group can vote now');
  };
  const did = (t) => {
    blip();
    setOut([...out, t.k]);
    patch('groups', id, { d: [...new Set([...(D.groups.get(id)?.d || []), t.k])].slice(-80) });
    bump();
  };
  return html`<${Sheet} title="🎲 Something new" tall><p>${left.length ? `You haven't planned these on Life yet. ${left.length} ideas for this time of year.` : "You've done it all. Respect."}</p>${l.map(
    (t) =>
      html`<div class="card soft stack tight" key=${t.k}><div class="between"><h3>${t.e} ${t.n}</h3><button class="chip" onClick=${() => did(t)}>We did that</button></div><p>${t.line}</p>${extra(t) && html`<small>${extra(t)}</small>`}<div class="row"><button class="go" onClick=${() => today(t)}>Today</button><button style="background:var(--card)" onClick=${() => later(t)}>Another day</button></div></div>`,
  )}
    ${l.length > 1 && g.m.length > 1 && html`<button class="go withicon" onClick=${vote}><${Icon} n="hand" size=${22} /> Let the group vote</button>`}
    ${
      left.length > 3 &&
      html`<button class="soft" onClick=${() => {
        blip();
        setAt(from + 3 >= left.length ? 0 : from + 3);
        document.querySelector('.sheet:last-of-type')?.scrollTo?.({ top: 0 });
      }}>Show me others</button>`
    }${!left.length && html`<button class="soft" onClick=${closeSheet}>Close</button>`}<//>`;
}
