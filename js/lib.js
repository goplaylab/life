// Small shared toolbox: rendering, dates, feedback (sound, buzz, confetti, toasts), sheets.
import { h, render, Fragment } from '../vendor/preact.js';
import { useState, useEffect, useRef, useMemo, useLayoutEffect, useErrorBoundary } from '../vendor/hooks.js';
import htm from '../vendor/htm.js';

export const html = htm.bind(h);
export { render, Fragment, useState, useEffect, useRef, useMemo, useLayoutEffect, useErrorBoundary };

// ---------- redraw: any change to data or ui calls bump(), the app redraws once per frame
const subs = new Set();
let queued = false,
  version = 0;
export function bump() {
  version++;
  if (queued) return;
  queued = true;
  queueMicrotask(() => {
    queued = false;
    subs.forEach((f) => f());
  });
}
export function useLive() {
  const [, set] = useState(0),
    drawn = useRef(0);
  drawn.current = version;
  // something may have changed between the first draw and this effect: then draw again
  useEffect(() => {
    const f = () => set((n) => n + 1);
    subs.add(f);
    if (drawn.current !== version) f();
    return () => subs.delete(f);
  }, []);
}

// ---------- ids, text, numbers
export const rid = (n = 10) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
export const cx = (...a) => a.filter(Boolean).join(' ');
export const cut = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);
export const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const shuffle = (a) => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// letters, numbers, dot and underscore only: šč become sc
export const uname = (t) =>
  String(t)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_.]+/g, '_')
    .replace(/_{2,}/g, '_')
    .slice(0, 16);

// ---------- dates. Days are local 'YYYY-MM-DD' keys, times are minutes after midnight
export const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dkey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dfrom = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (k, n) => {
  const d = dfrom(k);
  d.setDate(d.getDate() + n);
  return dkey(d);
};
export const dow = (k) => (dfrom(k).getDay() + 6) % 7;
export const daysBetween = (a, b) => Math.round((dfrom(b) - dfrom(a)) / 864e5);
export const hm = (m) => {
  m = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
};
export const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};
export const atTime = (k, m) => {
  const d = dfrom(k);
  d.setHours(0, m, 0, 0);
  return d.getTime();
};
export const dayName = (k) => {
  const n = daysBetween(dkey(), k);
  return n === 0
    ? 'Today'
    : n === 1
      ? 'Tomorrow'
      : n === -1
        ? 'Yesterday'
        : n > 1 && n < 7
          ? LONG[dow(k)]
          : `${dfrom(k).getDate()} ${MONTH[dfrom(k).getMonth()].slice(0, 3)}`;
};
// "3 min ago", "5 h ago", then the day
export function ago(ts) {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 43200) return `${Math.floor(s / 3600)} h ago`;
  return dayName(dkey(new Date(ts)));
}
export const clock = (ts) => {
  const d = new Date(ts);
  return hm(d.getHours() * 60 + d.getMinutes());
};

// ---------- ui state that is not saved
export const ui = { tab: 'chat', sub: {}, sheets: [], toasts: [], coach: -1, ready: false, booting: true };
export const go = (tab, sub) => {
  ui.tab = tab;
  if (sub !== undefined) ui.sub[tab] = sub;
  ui.sheets = [];
  if (tab !== 'chat') document.getElementById('main')?.scrollTo(0, 0);
  bump();
};
export const openSheet = (view, props = {}) => {
  ui.sheets = [...ui.sheets, { id: rid(6), view, props, back: document.activeElement }];
  bump();
};
export const closeSheet = () => {
  const s = ui.sheets.at(-1);
  ui.sheets = ui.sheets.slice(0, -1);
  bump();
  setTimeout(() => s?.back?.isConnected && s.back.focus?.({ preventScroll: true }), 30);
};
export const closeAll = () => {
  ui.sheets = [];
  bump();
};
export function toast(text, action) {
  const t = { id: rid(6), text, action };
  ui.toasts = [...ui.toasts.slice(-1), t];
  bump();
  setTimeout(
    () => {
      ui.toasts = ui.toasts.filter((x) => x !== t);
      bump();
    },
    action ? 6000 : 3200,
  );
}

// ---------- feedback. feel.* is filled from settings
export const feel = { sound: false, buzz: true, motion: true };
let ac;
export function blip(kind = 'pop') {
  if (feel.buzz) {
    try {
      navigator.vibrate?.(kind === 'win' ? [20, 40, 30] : 12);
    } catch {}
  }
  if (!feel.sound) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    const notes = {
      pop: [[520, 0]],
      ok: [
        [520, 0],
        [780, 0.08],
      ],
      win: [
        [523, 0],
        [659, 0.1],
        [784, 0.2],
        [1047, 0.3],
      ],
      no: [
        [300, 0],
        [220, 0.1],
      ],
    }[kind] || [[520, 0]];
    for (const [f, t] of notes) {
      const o = ac.createOscillator(),
        g = ac.createGain(),
        s = ac.currentTime + t;
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.14, s + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.18);
      o.connect(g).connect(ac.destination);
      o.start(s);
      o.stop(s + 0.2);
    }
  } catch {}
}
export const calm = () => !feel.motion || matchMedia('(prefers-reduced-motion:reduce)').matches;
export function confetti(n = 46) {
  if (calm()) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  box.setAttribute('aria-hidden', 'true');
  const cols = ['#ff5a3c', '#2f55e8', '#38b59b', '#a97bea', '#ff7fa8', '#fffaf0'];
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i');
    e.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % 6]};width:${7 + Math.random() * 7}px;height:${9 + Math.random() * 9}px;border-radius:${i % 3 ? 3 : 9}px;animation-delay:${Math.random() * 0.35}s;animation-duration:${1.5 + Math.random() * 1.2}s;--r:${Math.random() * 720 - 360}deg;--x:${Math.random() * 120 - 60}px`;
    box.append(e);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 3400);
}
// without https the clipboard is closed, so copy the old way there
function copyOld(t) {
  const el = document.createElement('textarea'),
    was = document.activeElement;
  el.value = t;
  el.readOnly = true;
  el.style.cssText = 'position:fixed;top:40%;left:0;opacity:0;font-size:16px';
  document.body.append(el);
  el.select();
  el.setSelectionRange(0, t.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {}
  el.remove();
  was?.focus?.({ preventScroll: true });
  return ok;
}
export async function copyText(t, done = 'Copied') {
  let ok = true;
  try {
    await navigator.clipboard.writeText(t);
  } catch {
    ok = copyOld(t);
  }
  toast(ok ? done : 'Copying is blocked here. Select the text instead.');
  return ok;
}

// the screen stays on while a clock is running
export const useAwake = (on) =>
  useEffect(() => {
    if (!on || !navigator.wakeLock) return;
    let lock, gone, busy;
    const get = async () => {
      if (document.hidden || busy || (lock && !lock.released)) return;
      busy = true;
      lock = await navigator.wakeLock.request('screen').catch(() => null);
      busy = false;
      if (gone) lock?.release();
    };
    get();
    document.addEventListener('visibilitychange', get); // phones drop it when you switch apps
    return () => {
      gone = true;
      lock?.release().catch(() => {});
      document.removeEventListener('visibilitychange', get);
    };
  }, [on]);

// ---------- small pieces used everywhere
export function Sheet({ title, children, tall, onClose = closeSheet }) {
  const ref = useRef(),
    drag = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.focus({ preventScroll: true });
  }, []);
  const key = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
    }
    if (e.key !== 'Tab') return;
    const f = [...ref.current.querySelectorAll('button,input,select,textarea,a[href],[tabindex="0"]')].filter((x) => !x.disabled && x.offsetParent);
    if (!f.length) return;
    if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === ref.current)) {
      e.preventDefault();
      f.at(-1).focus();
    } else if (!e.shiftKey && document.activeElement === f.at(-1)) {
      e.preventDefault();
      f[0].focus();
    }
  };
  // pull the handle down to close
  const down = (e) => {
    drag.current = e.clientY;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const move = (e) => {
    if (drag.current === null) return;
    ref.current.style.transform = `translateY(${Math.max(0, e.clientY - drag.current)}px)`;
  };
  const up = (e) => {
    if (drag.current === null) return;
    const d = e.clientY - drag.current;
    drag.current = null;
    ref.current.style.transform = '';
    if (d > 90) onClose();
  };
  return html`<div class="veil" onClick=${(e) => e.target === e.currentTarget && onClose()}>
    <div class=${cx('sheet', tall && 'tall')} role="dialog" aria-modal="true" aria-label=${title} tabindex="-1" ref=${ref} onKeyDown=${key}>
      <div class="grab" onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}><i></i></div>
      <header class="sheethead"><h2>${title}</h2><button class="ico" aria-label="Close" onClick=${onClose}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
      <div class="sheetbody">${children}</div>
    </div></div>`;
}
export const Seg = ({ value, options, onChange, label }) =>
  html`<div class="seg" role="group" aria-label=${label}>${options.map(([v, t]) => html`<button type="button" key=${v} aria-pressed=${String(v === value)} onClick=${() => onChange(v)}>${t}</button>`)}</div>`;
export const Toggle = ({ on, onChange, title, sub, disabled }) =>
  html`<button type="button" class="setrow" role="switch" aria-checked=${String(!!on)} disabled=${disabled} onClick=${() => {
    blip();
    onChange(!on);
  }}><span><b>${title}</b>${sub && html`<small>${sub}</small>`}</span><i class="sw" aria-hidden="true"></i></button>`;

// ask before anything that can't be undone
export function confirmSheet({ title, text, yes, danger = true, onYes }) {
  openSheet(
    () =>
      html`<${Sheet} title=${title}><p>${text}</p><div class="row"><button class="soft" onClick=${closeSheet}>Cancel</button><button class=${danger ? 'red' : 'go'} onClick=${() => {
        closeSheet();
        onYes();
      }}>${yes}</button></div><//>`,
  );
}
