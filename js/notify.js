// Notifications, on our own server only: the browser gives this phone an address, and the server writes to it (push.mjs).
import { info } from './store.js';

const apple = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
// what stands in the way? '' means nothing
export const obstacle = () =>
  !window.isSecureContext
    ? 'http'
    : !('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)
      ? apple
        ? 'apple'
        : 'old'
      : Notification.permission === 'denied'
        ? 'no'
        : '';
const mine = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const same = (a, b) => !!a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i]);

export const isOn = async () => !obstacle() && Notification.permission === 'granted' && !!(await mine());
export async function turnOn() {
  if ((await Notification.requestPermission()) !== 'granted') return false;
  const { pushManager: p } = await navigator.serviceWorker.ready,
    key = bytes(await info.own.pushKey());
  let s = await p.getSubscription();
  if (s && !same(s.options?.applicationServerKey, key)) {
    await s.unsubscribe(); // from an older server
    s = null;
  }
  s ||= await p.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await info.own.push({ sub: s.toJSON() });
  return true;
}
export async function turnOff() {
  const s = await mine();
  if (!s) return;
  await info.own.push({ off: s.endpoint });
  await s.unsubscribe();
}
// addresses change now and then, so tell the server again at every start
export const refresh = () =>
  isOn()
    .then((on) => on && turnOn())
    .catch(() => {});
