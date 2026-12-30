// What people can be to each other. Every relation has two sides: if he's my father, I'm his son or daughter.
// Written down as "father.son": first what they are to me, then what I am to them.
import { html, useState, blip, cx } from './lib.js';
import { Icon } from './art.js';

// a line is: code|name|picture|other words to find it. Lines that belong together share a letter after "=", and "a>b" says who faces whom
const T = `#Family
father|Father|👨|dad daddy papa oče ati tata=par>kid
mother|Mother|👩|mom mum mama mati mami=par>kid
son|Son|👦|boy child sin=kid>par
daughter|Daughter|👧|girl child hči hčerka=kid>par
brother|Brother|👦|bro brat=sib
sister|Sister|👧|sis sestra=sib
twinbro|Twin brother|👯|dvojček=twin
twinsis|Twin sister|👯|dvojčica=twin
grandpa|Grandpa|👴|grandfather dedek dedi=gpar>gkid
grandma|Grandma|👵|grandmother babica babi=gpar>gkid
grandson|Grandson|👦|vnuk=gkid>gpar
granddaughter|Granddaughter|👧|vnukinja=gkid>gpar
ggpa|Great-grandpa|👴|pradedek=ggpar>ggkid
ggma|Great-grandma|👵|prababica=ggpar>ggkid
ggson|Great-grandson|👦|pravnuk=ggkid>ggpar
ggdau|Great-granddaughter|👧|pravnukinja=ggkid>ggpar
uncle|Uncle|👨|stric=unc>nep
aunt|Aunt|👩|teta=unc>nep
nephew|Nephew|👦|nečak=nep>unc
niece|Niece|👧|nečakinja=nep>unc
cousin|Cousin|🧑|bratranec sestrična=cou
cousin2|Second cousin|🧑|mali bratranec sestrična=cou2
relative|Relative|🌳|family sorodnik=rel
famfriend|Family friend|🏡|družinski prijatelj=famf
#Couple
husband|Husband|💍|spouse married mož=mar
wife|Wife|💍|spouse married žena=mar
fiance|Fiancé|💍|engaged zaročenec=fia
fiancee|Fiancée|💍|engaged zaročenka=fia
boyfriend|Boyfriend|❤️|fant=lov
girlfriend|Girlfriend|❤️|punca=lov
partner|Partner|❤️|partnerka=lov
#More family
stepfather|Stepfather|👨|stepdad očim=spar>skid
stepmother|Stepmother|👩|stepmom mačeha=spar>skid
stepson|Stepson|👦|pastorek=skid>spar
stepdaughter|Stepdaughter|👧|pastorka=skid>spar
stepbrother|Stepbrother|👦|=ssib
stepsister|Stepsister|👧|=ssib
halfbrother|Half-brother|👦|polbrat=hsib
halfsister|Half-sister|👧|polsestra=hsib
fatherlaw|Father-in-law|👨|tast=lpar>lkid
motherlaw|Mother-in-law|👩|tašča=lpar>lkid
sonlaw|Son-in-law|👨|zet=lkid>lpar
daughterlaw|Daughter-in-law|👩|snaha=lkid>lpar
brotherlaw|Brother-in-law|👨|svak=lsib
sisterlaw|Sister-in-law|👩|svakinja=lsib
godfather|Godfather|🕊️|boter=god>gch
godmother|Godmother|🕊️|botra=god>gch
godson|Godson|🕊️|krščenec=gch>god
goddaughter|Goddaughter|🕊️|krščenka=gch>god
#Friends
best|Best friend|⭐|bestie bff najboljši prijatelj=best
close|Close friend|💛|good friend=close
childhood|Childhood friend|🧸|kindergarten prijatelj iz otroštva=child
oldfriend|Old friend|🕰️|=old
online|Online friend|💻|internet=online
fof|Friend of a friend|🔗|=fof
crew|Same crew|😎|gang squad ekipa=crew
hometown|From the same town|🏘️|village hometown vas mesto=home
penpal|Pen pal|✉️|letters=pen
travel|Travel buddy|✈️|trip holiday potovanje=travel
party|Party friend|🎉|night out žur=party
coffee|Coffee friend|☕|kava=coffee
#School
class|Classmate|🎒|sošolec sošolka=class
school|Schoolmate|🏫|same school=school
desk|Deskmate|✏️|sits next to me sosed=desk
study|Study buddy|📚|learning učenje=study
lab|Project partner|🔧|lab school project=lab
exchange|Exchange friend|🌍|erasmus izmenjava=exch
uni|From uni|🎓|student faculty fakulteta=uni
teacher|Teacher|👩‍🏫|učitelj profesor=tea>stu
student|Student|🧑‍🎓|pupil učenec dijak=stu>tea
tutor|Tutor|📝|inštruktor=tut>tte
tutee|I tutor them|📝|instrukcije=tte>tut
#Work
colleague|Colleague|💼|coworker sodelavec=col
boss|Boss|👔|manager šef=bos>emp
employee|Works for me|🧰|employee zaposleni=emp>bos
cofounder|Co-founder|🚀|startup business partner soustanovitelj=cof
bizpartner|Business partner|🤝|poslovni partner=biz
mentor|Mentor|🧭|=men>mte
mentee|Mentee|🌱|apprentice intern vajenec=mte>men
seller|Seller|🍊|shop farmer prodajalec=sel>buy
customer|Customer|🛒|buyer client kupec stranka=buy>sel
#Sport
team|Teammate|🏅|soigralec=team
coach|Coach|📣|trainer trener=coa>pla
player|I coach them|🏃|player athlete igralec=pla>coa
training|Training partner|💪|trening=train
gym|Gym buddy|🏋️|fitnes=gym
football|Football buddy|⚽|soccer nogomet=foot
basket|Basketball buddy|🏀|košarka=bask
volley|Volleyball buddy|🏐|odbojka=voll
running|Running buddy|👟|tek=run
cycling|Cycling buddy|🚴|bike kolo=cyc
hiking|Hiking buddy|🥾|mountains hribi=hike
climbing|Climbing buddy|🧗|bouldering plezanje=climb
skiing|Ski buddy|⛷️|snowboard smučanje=ski
swimming|Swimming buddy|🏊|plavanje=swim
tennis|Tennis partner|🎾|padel badminton tenis=ten
martial|Sparring partner|🥋|boxing judo karate boks=mart
skating|Skate buddy|🛹|skateboard scooter rolka=skate
dance|Dance partner|💃|ples=dance
fishing|Fishing buddy|🎣|ribolov=fish
karting|Karting buddy|🏎️|racing cars=kart
rival|Rival|🔥|opponent competition tekmec=riv
#Fun
gaming|Gaming buddy|🎮|playstation xbox pc igrice=game
band|Bandmate|🎸|music skupina=band
choir|Sings with me|🎤|choir zbor=choir
maker|Builds things with me|🛠️|maker 3d printing robots projekt=maker
films|Film buddy|🎬|cinema series kino=film
books|Book friend|📖|reading knjige=book
boardgames|Board game friend|🎲|cards chess šah=board
cooking|Cooking buddy|🍳|food kuhanje=cook
concert|Concert buddy|🎫|festival koncert=conc
carfriend|Car friend|🚗|tuning motorbike motor avto=car
photo|Photo buddy|📷|camera fotografija=photo
pets|Pet friend|🐾|dog walk cat pes=pet
#Around me
next|Neighbour|🏠|neighbor sosed soseda=next
flat|Flatmate|🔑|roommate cimer cimra=flat
landlord|Landlord|🏢|najemodajalec=lan>ren
tenant|Tenant|🏢|rents from me najemnik=ren>lan
sitter|Babysitter|🍼|varuška=sit>sat
sitted|I babysit them|🍼|varujem=sat>sit
volunteer|Volunteer with me|🙌|prostovoljec=vol
scout|Scout friend|⛺|tabornik skavt=scout
firefighter|Fire brigade|🚒|gasilec=fire`;
export const KIN = {},
  GROUPS = [];
let g = '';
for (const line of T.split('\n')) {
  if (line[0] === '#') GROUPS.push((g = line.slice(1)));
  else {
    const i = line.lastIndexOf('='),
      [k, n, e, w] = line.slice(0, i).split('|'),
      [t, back = t] = line.slice(i + 1).split('>');
    KIN[k] = { k, n, e, t, back, g, w: `${n} ${w}`.toLowerCase() };
  }
}
export const KINS = Object.keys(KIN);
const FAMILY = ['Family', 'Couple', 'More family'],
  HERS =
    'mother daughter sister twinsis grandma granddaughter ggma ggdau aunt niece wife fiancee girlfriend stepmother stepdaughter stepsister halfsister motherlaw daughterlaw sisterlaw godmother goddaughter'.split(
      ' ',
    ),
  LOVE = ['mar', 'fia', 'lov'];
const first = (c) => String(c || '').split('.')[0],
  second = (c) => String(c || '').split('.')[1];
export const kin = (c) => KIN[first(c)];
export const myRole = (c) => KIN[second(c)];
// what somebody can be back: a father has a son or a daughter
export const answers = (c) => (kin(c) ? KINS.filter((x) => KIN[x].t === kin(c).back) : []);
export const fit = (a, b) => !!kin(a) && !!kin(b) && kin(a).back === kin(b).t;
export const goodKin = (c) => !!kin(c) && (!second(c) || fit(c, second(c)));
// the same thing as they see it
export const flip = (c) => (myRole(c) && fit(c, second(c)) ? `${second(c)}.${first(c)}` : '');
export const isLove = (c) => LOVE.includes(kin(c)?.t);
export const isFamilyKin = (c) => FAMILY.includes(kin(c)?.g);
export const kinLabel = (c) => (kin(c) ? `${kin(c).e} ${kin(c).n}` : '');

const search = (q) => {
  const w = q.toLowerCase().trim().split(/\s+/);
  return KINS.map((k) => KIN[k])
    .map((x) => [w.every((y) => x.w.split(/[\s-]+/).some((z) => z.startsWith(y))) ? (x.n.toLowerCase().startsWith(w[0]) ? 2 : 1) : 0, x])
    .filter((x) => x[0])
    .sort((a, b) => b[0] - a[0])
    .map((x) => x[1].k);
};
// pick what they are to me, and if it isn't clear, what that makes me
export function KinPick({ value, onPick, skip }) {
  const [q, setQ] = useState(''),
    [grp, setGrp] = useState(kin(value)?.g || GROUPS[0]),
    [half, setHalf] = useState(''),
    l = q.trim() ? search(q) : KINS.filter((k) => KIN[k].g === grp && !(skip && isLove(k)));
  const tap = (k) => {
    blip();
    const a = answers(k);
    if (a.length === 1) return onPick(`${k}.${a[0]}`);
    setHalf(k);
  };
  if (half) {
    const x = KIN[half],
      she = HERS.includes(half);
    return html`<div class="stack tight"><div class="between"><b>${x.e} ${x.n}</b><button class="soft mini" onClick=${() => setHalf('')}>Change</button></div><b>And you are ${x.t === 'lov' || !['par', 'gpar', 'ggpar', 'unc', 'spar', 'lpar', 'god'].includes(x.t) ? 'their' : she ? 'her' : 'his'}…</b><div class="chips">${answers(half).map((a) => html`<button class="chip big" key=${a} onClick=${() => onPick(`${half}.${a}`)}>${KIN[a].e} ${KIN[a].n}</button>`)}</div></div>`;
  }
  return html`<div class="stack tight"><div class="searchf"><${Icon} n="search" size=${22} /><input class="fld" id="kinq" type="search" autocomplete="off" maxlength="30" aria-label=${`Search ${KINS.length} relations`} placeholder=${`Search ${KINS.length}: dad, coach, cousin…`} value=${q} onInput=${(e) => setQ(e.target.value)} /></div>
    ${!q.trim() && html`<div class="chips scrollx" role="group" aria-label="Kind">${GROUPS.map((x) => html`<button class="chip" key=${x} aria-pressed=${String(x === grp)} onClick=${() => setGrp(x)}>${x}</button>`)}</div>`}
    <div class="chips kins">${l.map((k) => html`<button class=${cx('chip')} key=${k} aria-pressed=${String(first(value) === k)} onClick=${() => tap(k)}>${KIN[k].e} ${KIN[k].n}</button>`)}</div>${!l.length && html`<p>Nothing like that. Try another word, or pick "Just a friend".</p>`}</div>`;
}
