// Turns a phone video into a clean, small MP4, right on the phone. Built with Mediabunny (MPL 2.0).
//  - location, date and camera details stay behind, because only the picture and the sound are copied over
//  - a video that already fits is copied without re-encoding, which takes a moment
//  - a bigger one is encoded again with the phone's own encoder, usually faster than playing it
import { Input, Output, Conversion, BlobSource, BufferTarget, Mp4OutputFormat, Quality, MP4, QTFF, WEBM, MATROSKA, getFirstEncodableVideoCodec } from 'mediabunny';

// null means: can't do it here, try something else
export async function tidy(file, { sec = 60, max = 30 * 1048576, side = 1280, rate = 2.6e6, onP } = {}) {
  const input = new Input({ source: new BlobSource(file), formats: [MP4, QTFF, WEBM, MATROSKA] });
  try {
    const v = await input.getPrimaryVideoTrack();
    if (!v) return null;
    const dur = await input.computeDuration(),
      len = Math.min(sec, dur),
      w = await v.getDisplayWidth(),
      h = await v.getDisplayHeight(),
      k = Math.min(1, side / Math.max(w, h)),
      size = { width: Math.round((w * k) / 2) * 2, height: Math.round((h * k) / 2) * 2 },
      quality = new Quality({ bitrate: Math.max(3e5, Math.round(Math.min(rate, (max * 8 * 0.9) / len - 128e3))), bitrateMode: 'variable' }),
      codec = await getFirstEncodableVideoCodec(['avc', 'vp9', 'av1'], { ...size, quality }).catch(() => null),
      readable = codec && (await v.canDecode().catch(() => false)),
      kind = await v.getCodec(),
      small = (file.size * len) / dur <= max,
      copy = small && (kind === 'avc' || !readable); // other codecs don't play on every phone
    if (small && dur <= sec + 1 && (kind === 'vp8' || kind === 'vp9') && /webm/.test(file.type)) return { blob: file, copied: true, sound: true }; // WebM has no place for a location
    if (!copy && !readable) return null;
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() }),
      job = await Conversion.init({
        input,
        output,
        tracks: 'primary',
        tags: {},
        trim: { start: 0, end: len },
        copy: { shiftTolerance: Infinity },
        ...(!copy && { video: { ...size, fit: 'contain', codec, quality, forceTranscode: true } }),
        showWarnings: false,
      });
    if (!job.isValid || !job.utilizedTracks.some((t) => t.type === 'video')) return null;
    if (onP) job.onProgress = onP;
    await job.execute();
    const blob = new Blob([output.target.buffer], { type: 'video/mp4' });
    return { blob, copied: copy, sound: job.utilizedTracks.some((t) => t.type === 'audio') };
  } finally {
    input.dispose();
  }
}
