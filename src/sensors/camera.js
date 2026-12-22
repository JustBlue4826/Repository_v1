// camera.js — "sees" you with plain pixel math, no AI.
// Each tick: shrink the frame to W x H grayscale, then compare
//   - to the previous frame  -> motion (are you moving)
//   - to a saved empty-seat photo -> presence (is something there)
// Video never leaves the device and frames are never saved.

export const W = 32, H = 24;

export function toGray(rgba, n = W * H) {
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * 4;
    out[i] = (rgba[p] * 77 + rgba[p + 1] * 150 + rgba[p + 2] * 29) >> 8;
  }
  return out;
}

// mean absolute difference, 0..255
export function frameDiff(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  return sum / a.length;
}

// Turn the numbers into states. present is null until you calibrate.
export function classify({ motion, bgDiff }, { motionMin = 4, presenceMin = 12 } = {}) {
  return {
    moving: motion >= motionMin,
    present: bgDiff == null ? null : bgDiff >= presenceMin,
  };
}

const BG_KEY = 'monitor.camera.bg';

export function cameraSensor({ intervalMs = 1000, onFrame } = {}) {
  let api = null; // filled in by start(), used by the UI's calibrate button
  return {
    name: 'camera',
    calibrate: () => api && api.calibrate(),
    async start(emit) {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } });
      } catch (err) {
        emit('camera.error', { message: String(err.name || err) });
        return () => {};
      }
      const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: stream });
      await video.play();
      const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      let prev = null;
      let bg = null;
      try { bg = new Uint8Array(JSON.parse(localStorage.getItem(BG_KEY))); } catch {}
      let last = { moving: null, present: null };

      const grab = () => {
        ctx.drawImage(video, 0, 0, W, H);
        return toGray(ctx.getImageData(0, 0, W, H).data);
      };
      api = {
        calibrate() {
          bg = grab();
          localStorage.setItem(BG_KEY, JSON.stringify([...bg]));
          emit('camera.calibrated');
        },
      };

      emit('camera.on');
      const timer = setInterval(() => {
        const g = grab();
        const motion = prev ? frameDiff(g, prev) : 0;
        const bgDiff = bg && bg.length === g.length ? frameDiff(g, bg) : null;
        prev = g;
        const s = classify({ motion, bgDiff });
        onFrame && onFrame({ motion, bgDiff, gray: g, ...s });
        if (s.present !== last.present && s.present !== null) emit(s.present ? 'camera.present' : 'camera.away');
        if (s.moving !== last.moving) emit(s.moving ? 'camera.moving' : 'camera.still');
        last = s;
      }, intervalMs);

      return () => {
        clearInterval(timer);
        stream.getTracks().forEach((t) => t.stop());
        emit('camera.off');
      };
    },
  };
}
