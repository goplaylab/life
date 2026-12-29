// Notifications without a service in between: the open standard for the web (RFC 8291 and 8292), with nothing but Node.
// The text is locked with a key that only the friend's phone has, so Google, Apple or Mozilla can't read what they pass on.
import crypto from 'node:crypto';

const b64 = (x) => Buffer.from(x).toString('base64url'),
  raw = (x) => Buffer.from(String(x), 'base64url'),
  mix = (key, salt, info, n) => Buffer.from(crypto.hkdfSync('sha256', key, salt, info, n));

// this Life's own signature, made once
export function newKeys() {
  const e = crypto.createECDH('prime256v1');
  e.generateKeys();
  return { pub: e.getPublicKey('base64url'), priv: b64(Buffer.from(e.getPrivateKey('hex').padStart(64, '0'), 'hex')) };
}
// the places that phones and browsers use. Nobody can make this server call any other address
const POST = /^(fcm\.googleapis\.com|([\w-]+\.)?push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)$/;
export const goodSub = (s) => {
  try {
    const u = new URL(s.endpoint);
    return (
      ((u.protocol === 'https:' && !u.port && POST.test(u.hostname)) || (!!process.env.PUSH_TEST && u.origin === process.env.PUSH_TEST)) &&
      s.endpoint.length < 1000 &&
      raw(s.keys.p256dh).length === 65 &&
      raw(s.keys.auth).length === 16
    );
  } catch {
    return false;
  }
};
export function pass(endpoint, keys, contact, now = Date.now()) {
  const pub = raw(keys.pub),
    key = crypto.createPrivateKey({
      format: 'jwk',
      key: { kty: 'EC', crv: 'P-256', x: b64(pub.subarray(1, 33)), y: b64(pub.subarray(33)), d: keys.priv },
    }),
    t =
      b64('{"typ":"JWT","alg":"ES256"}') +
      '.' +
      b64(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: contact }));
  return `vapid t=${t}.${b64(crypto.sign('sha256', Buffer.from(t), { key, dsaEncoding: 'ieee-p1363' }))}, k=${keys.pub}`;
}
export function seal(text, { p256dh, auth }, salt = crypto.randomBytes(16), priv = null) {
  const e = crypto.createECDH('prime256v1');
  priv ? e.setPrivateKey(raw(priv)) : e.generateKeys();
  const mine = e.getPublicKey(),
    theirs = raw(p256dh),
    seed = mix(e.computeSecret(theirs), raw(auth), Buffer.concat([Buffer.from('WebPush: info\0'), theirs, mine]), 32),
    lock = crypto.createCipheriv('aes-128-gcm', mix(seed, salt, 'Content-Encoding: aes128gcm\0', 16), mix(seed, salt, 'Content-Encoding: nonce\0', 12));
  return Buffer.concat([salt, Buffer.from([0, 0, 16, 0, mine.length]), mine, lock.update(text), lock.update(Buffer.from([2])), lock.final(), lock.getAuthTag()]);
}
// true: sent. false: that phone doesn't want any more. null: didn't work this time
export async function send(sub, note, keys, contact) {
  try {
    const r = await fetch(sub.endpoint, {
      method: 'POST',
      headers: {
        Authorization: pass(sub.endpoint, keys, contact),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '43200',
        Urgency: note.now ? 'high' : 'normal',
        Topic: crypto.createHash('sha256').update(note.tag).digest('base64url').slice(0, 32), // a newer one replaces it on the way
      },
      body: seal(JSON.stringify(note), sub.keys),
      signal: AbortSignal.timeout(15000),
    });
    return r.ok ? true : r.status === 404 || r.status === 410 ? false : null;
  } catch {
    return null;
  }
}
