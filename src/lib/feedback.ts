import { Capacitor } from '@capacitor/core';
import { getSettings } from './settings';

/**
 * Everything the app says or plays mid-run. Rules: short phrases, one sound per
 * moment, never stack voices (a new line cancels the old one), and respect the toggles.
 */
let ctx: AudioContext | null = null;

/** Must run from a tap (Start button) so phones allow audio later. */
export function unlockAudio() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    if ('speechSynthesis' in window) speechSynthesis.speak(new SpeechSynthesisUtterance(''));
  } catch { /* no audio */ }
}

function beep(freq: number, dur: number, at = 0, type: OscillatorType = 'sine', vol = 0.18) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** A short low groan: filtered noise with a falling pitch. */
function growl() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const len = 0.9;
  const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(500, t);
  f.frequency.exponentialRampToValueAtTime(120, t + len);
  f.Q.value = 8;
  const g = ctx.createGain();
  g.gain.value = 0.5;
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
  beep(90, 0.7, 0, 'sawtooth', 0.05);
}

/** Air-raid style wail: two detuned saws sweeping up and down. */
function siren(cycles: number, vol = 0.09, period = 0.9) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const end = t + cycles * period;
  const g = ctx.createGain();
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 2400;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.08);
  g.gain.setValueAtTime(vol, end - 0.15);
  g.gain.linearRampToValueAtTime(0, end);
  f.connect(g).connect(ctx.destination);
  for (const detune of [0, 9]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.detune.value = detune;
    o.frequency.setValueAtTime(620, t);
    for (let i = 0; i < cycles; i++) {
      o.frequency.linearRampToValueAtTime(1250, t + i * period + period * 0.55);
      o.frequency.linearRampToValueAtTime(620, t + (i + 1) * period);
    }
    o.connect(f);
    o.start(t);
    o.stop(end + 0.05);
  }
}

/** Hi-lo alarm, for "imminent". */
function alarm(beats: number, vol = 0.11) {
  for (let i = 0; i < beats; i++) beep(i % 2 ? 660 : 990, 0.3, i * 0.32, 'square', vol);
}

export type Tone = 'tick' | 'warn' | 'go' | 'win' | 'lose' | 'split' | 'pass' | 'growl' | 'start' | 'siren-short' | 'siren';

export function tone(kind: Tone) {
  if (!getSettings().sound || !ctx) return;
  switch (kind) {
    case 'tick': beep(660, 0.12); break;
    case 'start': beep(880, 0.35, 0, 'triangle', 0.22); break;
    case 'warn': beep(520, 0.14); beep(520, 0.14, 0.2); break;
    case 'go': beep(980, 0.3, 0, 'square', 0.12); break;
    case 'growl': growl(); break;
    case 'siren-short': siren(1, 0.07); break;
    case 'siren': siren(1, 0.1); setTimeout(() => alarm(3), 950); break;
    case 'win': [660, 880, 1175].forEach((f, i) => beep(f, 0.22, i * 0.1, 'triangle')); break;
    case 'lose': [440, 330].forEach((f, i) => beep(f, 0.3, i * 0.16, 'triangle')); break;
    case 'split': beep(784, 0.18, 0, 'triangle'); break;
    case 'pass': beep(700, 0.12); beep(1050, 0.18, 0.1); break;
  }
}

export function say(text: string) {
  if (!getSettings().voice) return;
  if (Capacitor.isNativePlatform()) {
    // Native speech keeps talking with the screen locked (and mixes over music).
    void import('@capacitor-community/text-to-speech')
      .then(({ TextToSpeech, QueueStrategy }) => TextToSpeech.speak({ text, rate: 1.0, category: 'playback', queueStrategy: QueueStrategy.Flush }))
      .catch(() => {});
    return;
  }
  if (!('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.05;
    speechSynthesis.speak(u);
  } catch { /* ignore */ }
}

export function hush() {
  if (Capacitor.isNativePlatform()) void import('@capacitor-community/text-to-speech').then(({ TextToSpeech }) => TextToSpeech.stop()).catch(() => {});
  else window.speechSynthesis?.cancel();
}

export function buzz(strong = false) {
  if (!getSettings().haptics) return;
  if (Capacitor.isNativePlatform()) {
    void import('@capacitor/haptics').then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: strong ? ImpactStyle.Heavy : ImpactStyle.Light })).catch(() => {});
  } else navigator.vibrate?.(strong ? [120, 60, 120] : 40);
}

/** Keep the screen on during a run (the browser can't track with the screen off). */
let lock: { release(): Promise<void> } | null = null;
let wantAwake = false;
// The browser drops the lock whenever the page is hidden; take it back on return.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && wantAwake) { lock = null; void keepAwake(true); }
});
export async function keepAwake(on: boolean) {
  wantAwake = on;
  try {
    if (on && !lock && 'wakeLock' in navigator) {
      lock = await (navigator as Navigator & { wakeLock: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock.request('screen');
    } else if (!on && lock) { await lock.release(); lock = null; }
  } catch { lock = null; }
}
