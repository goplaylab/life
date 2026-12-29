// Buddy: understands simple lines by itself, and asks Claude for the rest when the app runs inside Claude.
import { hm, dkey, LONG, dow, nowMin, bump, ui } from './lib.js';
import { info, patch } from './store.js';
import { G, st, nameOf, msgs, dayOf, facts, say, buddySays, setBusy, setDay, me, checked, pick, crownFor, isDemo, setPref } from './model.js';
import { INTS } from './data.js';
import { my } from './model.js';

const RULES = `You are Buddy, a small friendly helper inside "Life", an app that gets groups of friends off their phones and out together.
Write like a friend in a group chat: short, warm, concrete, at most 60 words, plain text, no headings or lists unless asked. At most one emoji.
Never push someone who is tired, broke or had a bad day; offer an easy version instead. Suggest only things that are legal, safe and fit for teenagers, and meeting new people only in public places.
Say so when you are not sure a place exists or is open. Answer in the language of the last message.`;
const CODE = {
  not_granted: 'I can\'t think here without your okay. I still understand simple things like "busy till 8".',
  rate_limited: 'Too many questions for now. Try again in a while.',
  session_expired: 'Sign in to Claude again, then ask me once more.',
  refused: "I can't help with that one.",
  cancelled: '',
};
export const err = (e) => CODE[e?.code] ?? 'I lost the connection. Ask me again?';

const toMe = (t) => /^\s*@?buddy\b/i.test(t);
// "meeting till 8", "busy until 20:30", "delam do 8h". Only when it is about me: "the shop is open till 8" is not
const ABOUT_ME =
  /\b(i|i'm|im|i've|ive|my|busy|meeting|work|working|shift|class|school|training|practice|sem|imam|delam|trening|sestanek|zaseden\w*)\b/i;
export function readBusy(t) {
  if (!toMe(t) && (!ABOUT_ME.test(t) || /\b(open|opens|closes|odprt\w*)\b/i.test(t))) return null;
  const m = t.match(/\b(till|til|until|do)\s*(\d{1,2})(?::(\d\d))?\s*(o.?clock|ih\b|h\b)?\s*(am\b|pm\b)?\s*([a-zčšž]*)/i);
  if (!m) return null;
  const marked = m[3] || m[4] || m[5];
  // "do 2 games" and "until 5 people come" are not times
  if (!marked && (m[1].toLowerCase() === 'do' || (m[6] && !/^(today|tonight|then|so|but|and|sorry|because|tomorrow|or|if)$/i.test(m[6]))))
    return null;
  let h = +m[2];
  const ap = (m[5] || '').toLowerCase();
  if (h < 12 && ap !== 'am' && (ap === 'pm' || h < 10)) h += 12;
  const u = h * 60 + (+m[3] || 0);
  return u < 1440 ? u : null;
}

// called after every message I send
export async function hear(g, text) {
  const asked = toMe(text),
    u = readBusy(text),
    sample = isDemo(g);
  if (u !== null) {
    setBusy(u);
    const d = dayOf(g),
      again = d?.pick && crownFor(g) === me();
    if (again) pick(g, d.pick, true);
    return buddySays(g, `Got it, you're busy till ${hm(u)}. ${again ? 'I changed the plan so you can join later.' : "I'll plan around it."}`);
  }
  if (!asked && !sample) return;
  if (info.ai && asked) return ask(g, text.replace(/^\s*@?buddy[\s,:]*/i, '').trim() || 'Say hi and offer one idea for today.');
  if (/\b(tired|exhausted|dead)\b/i.test(text)) {
    mood(g, { e: 0 });
    return buddySays(g, "Low energy, noted. I'll keep it calm.");
  }
  if (/\b(broke|no money)\b/i.test(text)) {
    mood(g, { b: 0 });
    return buddySays(g, "No problem, I'll look for something free. Nobody else sees that.");
  }
  if (/\b(plan|today|what.*do)\b/i.test(text) && (asked || /\bplan\b/i.test(text))) {
    if (crownFor(g) && crownFor(g) !== me()) return buddySays(g, `${nameOf(crownFor(g))} wears the crown today. Ask them nicely 👑`);
    return buddySays(
      g,
      checked()
        ? 'Open the bar at the top and pick drink, eat or do something. I plan the rest.'
        : 'Answer my 5 quick questions first, then I can plan.',
    );
  }
  if (asked) return buddySays(g, 'I understand things like "busy till 8", "I\'m tired", "I\'m broke" or "make a plan".');
}
const mood = (g, part) => patch('status', me(), st(me()) ? part : { d: dkey(), q: 0, at: Date.now(), ...part });

const context = (g) => {
  const ids = G(g).m,
    d = dayOf(g);
  return JSON.stringify({
    now: `${LONG[dow(dkey())]} ${dkey()} ${hm(nowMin())}`,
    group: G(g).t || 'two friends',
    people: ids.map((id) => {
      const s = st(id);
      return {
        name: id === me() ? my().n : nameOf(id),
        today: s
          ? `${s.u ? `busy till ${hm(s.u)}` : 'free'}, energy ${['low', 'okay', 'full'][s.e] ?? 'unknown'}${s.area ? `, in ${s.area}` : ''}`
          : 'no answer yet',
      };
    }),
    crown: d?.cap ? nameOf(d.cap) : null,
    planToday: d?.plan ? { title: d.plan.t, start: hm(d.plan.at) } : null,
    likes: (my().a?.ints || []).map((k) => INTS[k]),
    lastMessages: msgs(g)
      .slice(-12)
      .map((m) => `${m.b ? 'Buddy' : m.u === me() ? my().n : nameOf(m.u)}: ${m.t}`),
  });
};
let stop = null;
export const halt = () => stop?.abort();
export async function ask(g, text) {
  stop = new AbortController();
  ui.think = { g, t: '' };
  bump();
  try {
    const { text: a } = await info.ai(
      [
        { role: 'user', content: RULES + '\n\nWhat I know right now:\n' + context(g) },
        { role: 'user', content: text },
      ],
      {
        cache: false,
        signal: stop.signal,
        onText: ({ text: t }) => {
          ui.think = { g, t };
          bump();
        },
      },
    );
    ui.think = null;
    buddySays(g, a.trim().slice(0, 1200), { ai: 1 });
  } catch (e) {
    ui.think = null;
    const m = err(e);
    if (m) buddySays(g, m);
  }
  bump();
}

// a plan with real places. Only the area, the size and the budget leave the app, never names or messages
const cut = (x, n) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const time = (x) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(x || '').trim());
  return m && +m[1] < 30 ? +m[1] * 60 + +m[2] : null;
};
export async function realPlan(g, kind, area, signal, onText) {
  const f = facts(g),
    web = info.search;
  const v = await info.ai.json(
    `Plan tonight for a group of friends in ${area}.
Facts: ${JSON.stringify({ day: `${LONG[dow(dkey())]} ${dkey()}`, now: hm(nowMin()), ...f, theyWantTo: { drink: 'go for drinks (no alcohol suggestions)', eat: 'eat together', do: 'do an activity' }[kind] })}
${web ? 'Search the web for real places there that are open today and fit the budget.' : 'You cannot search, so only name places you are confident exist, and say "check if it is open".'}
Start at ${f.start} or later. ${f.lateJoiner ? `One friend joins at ${f.lateJoiner}, include that as a step.` : ''} ${f.tired ? 'Some are tired, keep it calm.' : ''} Everything must be legal and fine for teenagers, on foot or by public transport.
Reply with only this JSON: {"title": "main place or activity, max 40 characters", "why": "one short sentence", "steps": [{"time": "HH:MM", "what": "place or activity, max 40 characters", "note": "address or tip, max 70 characters", "url": "https link or null"}]}
4 to 6 steps. One step is a 20 minute game together, the second to last is a group photo, the last is getting home.`,
    { cache: false, signal, onText, ...(web && { webSearch: true }) },
  );
  const steps = (Array.isArray(v?.steps) ? v.steps : [])
    .map((s) => ({
      h: time(s?.time),
      t: cut(s?.what, 60),
      n: cut(s?.note, 110),
      ...(/^https:\/\/[^\s"<>]+$/.test(s?.url || '') && { url: s.url.slice(0, 400) }),
    }))
    .filter((s) => s.h !== null && s.t)
    .slice(0, 7);
  if (steps.length < 2) throw { code: 'invalid_json' };
  steps.forEach((s, i) => {
    if (i && s.h < steps[i - 1].h) s.h += 1440;
  });
  const plan = { t: cut(v.title, 60) || steps[0].t, why: cut(v.why, 160), at: steps[0].h, s: steps, by: 'ai', area, game: f.tired ? 'spy' : 'hunt' };
  setPref('area', area);
  setDay(g, { pick: kind, plan, done: { 0: false } });
  say(g, `Buddy planned something in ${area}: ${plan.t} at ${hm(plan.at)}.`, { quiet: 1 });
  return plan;
}
