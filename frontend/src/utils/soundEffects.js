/**
 * Web Audio API Sound Effects ("Sound Pinch" Chimes)
 * Zero external MP3 files required — works reliably on desktop & mobile browsers.
 */

let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundEnabled() {
  try {
    return localStorage.getItem('cs_sound_enabled') !== 'false';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled) {
  try {
    localStorage.setItem('cs_sound_enabled', enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

function playNotes(notes, force = false) {
  if (!force && !isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  notes.forEach(({ freq, start, duration, type = 'sine', gain = 0.22 }) => {
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);

      g.gain.setValueAtTime(0.001, now + start);
      g.gain.exponentialRampToValueAtTime(gain, now + start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + duration + 0.02);
    } catch {
      // ignore autoplay blocks before user gesture
    }
  });
}

/** Ascending Paytm/GPay-style payment received chime (C6 -> E6 -> G6) */
export function playPaymentReceivedSound(force = false) {
  playNotes(
    [
      { freq: 1046.5, start: 0.0, duration: 0.16, type: 'triangle', gain: 0.26 },
      { freq: 1318.5, start: 0.12, duration: 0.18, type: 'triangle', gain: 0.26 },
      { freq: 1568.0, start: 0.25, duration: 0.35, type: 'sine', gain: 0.28 },
    ],
    force
  );
}

/** Crisp double-bell chime when an order is marked Delivered */
export function playOrderDeliveredSound(force = false) {
  playNotes(
    [
      { freq: 784.0, start: 0.0, duration: 0.16, type: 'sine', gain: 0.24 },
      { freq: 1046.5, start: 0.14, duration: 0.32, type: 'sine', gain: 0.26 },
    ],
    force
  );
}

/** Distinct shop counter alert ping when a new customer order arrives */
export function playNewOrderSound(force = false) {
  playNotes(
    [
      { freq: 880.0, start: 0.0, duration: 0.14, type: 'sine', gain: 0.25 },
      { freq: 1174.66, start: 0.14, duration: 0.14, type: 'sine', gain: 0.25 },
      { freq: 880.0, start: 0.32, duration: 0.14, type: 'sine', gain: 0.25 },
      { freq: 1318.5, start: 0.46, duration: 0.28, type: 'sine', gain: 0.28 },
    ],
    force
  );
}
