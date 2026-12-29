// Photos and videos: shrink, strip hidden data such as GPS, crop, make a poster, convert what can't be uploaded.
import { html, useState, useRef, useEffect, clamp } from './lib.js';

export const MB = 1048576,
  MAXV = 30 * MB,
  MAXS = 60;
const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
};
const toBlob = (c, q = 0.86) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('empty'))), 'image/jpeg', q));

export async function openImage(file) {
  const url = URL.createObjectURL(file),
    img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw { message: "This photo won't open here. Try a JPG, a PNG or a screenshot of it." };
  }
  return { img, url, w: img.naturalWidth, h: img.naturalHeight };
}
// drawing it again drops the location and camera details stored in the file
export async function shrink(file, max = 1600, q) {
  const { img, url, w, h } = await openImage(file),
    k = Math.min(1, max / Math.max(w, h)),
    c = canvas(w * k, h * k),
    g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return { blob: await toBlob(c, q), w: c.width, h: c.height };
}
export function openVideo(blob) {
  return new Promise((ok, no) => {
    const v = document.createElement('video'),
      url = URL.createObjectURL(blob);
    let done = false,
      late;
    const end = (x) => {
        if (done) return;
        done = true;
        clearTimeout(quit);
        clearTimeout(late);
        const out = { url, w: v.videoWidth, h: v.videoHeight, d: isFinite(v.duration) ? v.duration : 0, poster: x };
        v.pause();
        v.remove();
        if (x === undefined) no({ message: "This video won't open here. Try an MP4." });
        else ok(out);
      },
      quit = setTimeout(() => end(), 15000);
    const grab = async () => {
      if (done || !v.videoWidth) return;
      const k = Math.min(1, 900 / Math.max(v.videoWidth, v.videoHeight)),
        c = canvas(v.videoWidth * k, v.videoHeight * k),
        g = c.getContext('2d');
      g.drawImage(v, 0, 0, c.width, c.height);
      if (g.getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3]) end(await toBlob(c, 0.8).catch(() => null));
    };
    Object.assign(v, { muted: true, playsInline: true, preload: 'auto' });
    v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none';
    v.onloadedmetadata = () => {
      // iPhones load no picture before a video has played, so play it for a moment, silently
      v.play()
        .then(() => v.pause())
        .catch(() => {})
        .then(() => {
          v.currentTime = Math.min(0.3, isFinite(v.duration) ? v.duration / 3 : 0.1);
        });
      late = setTimeout(() => end(null), 5000); // no picture in 5 seconds: go on without one
    };
    v.onseeked = () => setTimeout(grab, 120);
    v.onerror = () => end();
    document.body.append(v);
    v.src = url;
    v.load();
  });
}
// A clean MP4 of up to a minute, without the location and camera details phones hide in videos.
// The tool for it is big, so it only loads when somebody picks a video. null: this browser can't do it
export const cleanVideo = (file, onP) => import('../vendor/video.js').then((m) => m.tidy(file, { sec: MAXS, max: MAXV, onP }));
export const canConvert = () => typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
// the second way, for older browsers: play the video once and record that
export async function convert(file, onP, from = 0) {
  const kind = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(
    (t) => MediaRecorder.isTypeSupported(t),
  );
  const v = document.createElement('video'),
    url = URL.createObjectURL(file),
    AC = window.AudioContext || window.webkitAudioContext,
    ac = AC ? new AC() : null;
  v.playsInline = true;
  v.src = url;
  await new Promise((ok, no) => {
    v.onloadeddata = ok;
    v.onerror = () => no({ message: "This video won't open here." });
  });
  if (from) {
    v.currentTime = from;
    await new Promise((r) => {
      v.onseeked = r;
    });
  }
  const k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight)),
    c = canvas(Math.floor((v.videoWidth * k) / 2) * 2, Math.floor((v.videoHeight * k) / 2) * 2),
    g = c.getContext('2d'),
    stream = c.captureStream(30);
  if (ac) {
    try {
      const d = ac.createMediaStreamDestination();
      ac.createMediaElementSource(v).connect(d);
      await ac.resume();
      d.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    } catch {
      v.muted = true;
    }
  } else v.muted = true;
  const rec = new MediaRecorder(stream, { mimeType: kind, videoBitsPerSecond: 2.6e6 }),
    parts = [];
  rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
  const len = Math.min(MAXS, (isFinite(v.duration) ? v.duration : MAXS) - from);
  let on = true;
  const draw = () => {
    if (!on) return;
    g.drawImage(v, 0, 0, c.width, c.height);
    onP?.(clamp((v.currentTime - from) / len, 0, 1));
    if (v.ended || v.currentTime - from >= len) return stop();
    requestAnimationFrame(draw);
  };
  let done;
  const end = new Promise((r) => {
      done = r;
    }),
    stop = () => {
      on = false;
      v.pause();
      rec.state !== 'inactive' && rec.stop();
    };
  rec.onstop = () => done();
  v.onended = stop;
  rec.start(400);
  await v.play().catch(async () => {
    v.muted = true;
    await v.play();
  });
  draw();
  await end;
  ac?.close().catch(() => {});
  URL.revokeObjectURL(url);
  stream.getTracks().forEach((t) => t.stop());
  return new Blob(parts, { type: kind.split(';')[0] });
}

// round crop for the profile picture: drag to move, slider to zoom
export function Cropper({ src, onDone, onCancel }) {
  const box = useRef(),
    [s, set] = useState({ x: 0, y: 0, z: 1 }),
    drag = useRef(null),
    [busy, setBusy] = useState(false);
  const size = () => box.current?.clientWidth || 260,
    base = () => size() / Math.min(src.w, src.h);
  const keep = (n) => {
    const k = base() * n.z,
      mx = Math.max(0, (src.w * k - size()) / 2),
      my = Math.max(0, (src.h * k - size()) / 2);
    return { z: n.z, x: clamp(n.x, -mx, mx), y: clamp(n.y, -my, my) };
  };
  useEffect(() => {
    set(keep({ x: 0, y: 0, z: 1 }));
    return () => URL.revokeObjectURL(src.url);
  }, []);
  const k = base() * s.z;
  const done = async () => {
    setBusy(true);
    const c = canvas(512, 512),
      f = 512 / size(),
      g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 512, 512);
    g.drawImage(src.img, 256 + (s.x - (src.w * k) / 2) * f, 256 + (s.y - (src.h * k) / 2) * f, src.w * k * f, src.h * k * f);
    try {
      await onDone(await toBlob(c, 0.88));
    } finally {
      setBusy(false);
    }
  };
  return html`<div class="stack center"><div class="crop" ref=${box} onPointerDown=${(e) => {
    drag.current = [e.clientX - s.x, e.clientY - s.y];
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }} onPointerMove=${(e) => drag.current && set(keep({ ...s, x: e.clientX - drag.current[0], y: e.clientY - drag.current[1] }))} onPointerUp=${() => {
    drag.current = null;
  }}>
      <img src=${src.url} alt="Your photo" draggable="false" width=${src.w} height=${src.h} style=${`transform:translate(${s.x - (src.w * k) / 2}px,${s.y - (src.h * k) / 2}px) scale(${k})`} /></div>
    <label for="zoom">Drag to move, slide to zoom</label><input id="zoom" type="range" min="1" max="4" step=".02" value=${s.z} onInput=${(e) => set(keep({ ...s, z: +e.target.value }))} />
    <div class="row" style="width:100%"><button class="soft" onClick=${onCancel}>Cancel</button><button class="go" disabled=${busy} onClick=${done}>${busy ? 'Saving…' : 'Use this photo'}</button></div></div>`;
}
