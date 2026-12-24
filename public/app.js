// Brickslope on fieldkit: the PWA side (service worker, updates, install), procedural sound and gamepad input.
// game.js is a classic script; its globals (G, HOOKS, enter, leave, doAction, ...) are visible from this module.
import { registerWorker, installPrompt } from '/fieldkit/client/pwa.js';
import { AudioCore } from '/fieldkit/audio/core.js';
import { SampleBank } from '/fieldkit/audio/samples.js';
import { InputDevices } from '/fieldkit/input/devices.js';
import { clamp } from '/fieldkit/core/math.js';
import { QualityGovernor, deviceProfile, policyFor } from '/fieldkit/quality/index.js';
import { deviceClass, renderSize } from '/fieldkit/gfx/device.js';
import { extractPlanes, sphereVisible } from '/fieldkit/gfx/cull.js';
import { startNet } from '/net.js';
TELEMETRY.mark('the other scripts, app.js loaded');

const $ = (id) => document.getElementById(id);
const STARS_KEY = 'brickslope.stars';

// the renderer culls with fieldkit's frustum tests
CULL.planes = extractPlanes; CULL.visible = sphereVisible;

// ---------- PWA ----------
// A new version (a new worker took over after a deploy): reload onto it by itself, at once when the page is in the
// background, else from the overview after a short notice; never in the middle of a ride or a drive (it waits for the
// overview or for the page to be hidden). The server keeps a dropped player three minutes, so it comes back as the same.
let updateReady = false;
function reloadWhenCalm() {
  if (!updateReady) return;
  if (document.hidden) { TELEMETRY.log('boot', 'new version: reloading (in the background)'); TELEMETRY.flush(); location.reload(); return; }
  if (!G || G.mode !== 'iso') return;
  updateReady = false;
  showToast(tr('Updating to the new version…'));
  TELEMETRY.log('boot', 'new version: reloading'); TELEMETRY.flush();
  setTimeout(() => location.reload(), 2000);
}
registerWorker({ onUpdate: () => { updateReady = true; reloadWhenCalm(); } });
setInterval(reloadWhenCalm, 1000);
// (and look for a new version whenever the page comes back, as an iPad keeps it open for days)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { reloadWhenCalm(); return; }
  navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
});
installPrompt((prompt) => {
  const b = $('install');
  b.hidden = false;
  b.onclick = () => { prompt(); b.hidden = true; };
});
function showToast(msg) { if (typeof toast === 'function' && typeof G !== 'undefined' && G) toast(msg); }

// ---------- stars: every star ever collected on this device ----------
let starBase = 0;
try { starBase = Number(localStorage.getItem(STARS_KEY) || 0); } catch { /* no storage */ }
const showStars = (n) => {
  $('starN').textContent = n;
  const el = $('stat'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
};
// (shown: what is left to spend, after what has been built with them: build.js)
const left = (n) => n - (typeof BUILD !== 'undefined' ? BUILD.spent : 0);
$('starN').textContent = left(starBase);
HOOKS.starTotal = () => starBase + (G ? G.stars : 0);
HOOKS.showStars = () => showStars(left(starBase + (G ? G.stars : 0)));

// ---------- sound ----------
// Synthesised sounds with recorded ones over them, as in gridline: public/sounds/sounds.json lists generated sound
// files (scripts/sound/import.js makes them, the prompts and seeds are in scripts/sound/sources/). A sound whose file is
// there plays the file (one of its takes at random, a little pitch and level spread); until the files have downloaded
// and decoded, or if they never do, the synthesised version plays instead. ?samples=0 plays the synth alone, to compare.
const bank = new SampleBank();
bank.off = new URLSearchParams(location.search).get('samples') === '0';
bank.load('/sounds/sounds.json');
class SkiAudio extends AudioCore {
  ready() { this.hiss = null; }
  // play the recorded `id` into chain c (gain times the manifest's); false: not there, so the caller synthesises it
  _rec(c, id, gain = 1, opts = {}) { return this._sample(c.out, c.when, id, { gain, ...opts }); }
  chime(pos) {   // helped a guest up
    const c = this._chain(pos, 0.5); if (!c) return;
    [659, 784, 1047].forEach((f, i) => this._tone(c.out, c.when + i * 0.09, 0.5, f, f, 0.35, 'triangle'));
  }
  thud(pos) {    // crash
    const c = this._chain(pos, 0.9); if (!c) return;
    if (this._rec(c, 'crash')) return;
    this._noise(c.out, c.when, 0.35, { type: 'lowpass', freq: 500, sweepTo: 120, gain: 0.9, buffer: this.brown });
    this._noise(c.out, c.when, 0.25, { type: 'bandpass', freq: 3000, q: 0.6, gain: 0.25 });
  }
  clack(pos) {   // lift gate
    const c = this._chain(pos, 0.5); if (!c) return;
    if (this._rec(c, 'gate')) return;
    this._metal(c.out, c.when, [420, 1130, 1790], 0.25, 0.3);
  }
  rumble(pos) {  // an avalanche: a long low roar, far off
    const c = this._chain(null, 1.0, 400, 0.6); if (!c) return;
    if (this._rec(c, 'avalanche')) return;
    this._noise(c.out, c.when, 7, { type: 'lowpass', freq: 260, sweepTo: 90, gain: 1, attack: 1.2, decay: 7, buffer: this.brown });
    this._noise(c.out, c.when + 0.3, 5, { type: 'bandpass', freq: 900, q: 0.4, gain: 0.25, attack: 1, decay: 5 });
  }
  boom(pos) {    // a control charge
    const c = this._chain(pos, 1.0, 400, 1); if (!c) return;
    if (this._rec(c, 'charge')) return;
    this._noise(c.out, c.when, 1.2, { type: 'lowpass', freq: 700, sweepTo: 60, gain: 1, buffer: this.brown });
    this._tone(c.out, c.when, 0.5, 90, 35, 0.6);
  }
  dig(pos) {     // shovel in snow
    const c = this._chain(pos, 0.6); if (!c) return;
    if (this._rec(c, 'dig')) return;
    for (let i = 0; i < 3; i++) this._noise(c.out, c.when + i * 0.18, 0.14, { type: 'bandpass', freq: 1800, q: 0.9, gain: 0.5 });
  }
  ping() {       // a new mission
    const c = this._chain(null, 0.35); if (!c) return;
    this._tone(c.out, c.when, 0.25, 880, 880, 0.3, 'sine'); this._tone(c.out, c.when + 0.12, 0.35, 1320, 1320, 0.25, 'sine');
  }
  star(n) {      // a star: each one in a quick row a step higher up the scale
    const c = this._chain(null, 0.32); if (!c) return;
    const steps = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], f = 784 * Math.pow(2, steps[Math.min(n - 1, steps.length - 1)] / 12);
    this._tone(c.out, c.when, 0.22, f, f, 0.3, 'triangle'); this._tone(c.out, c.when + 0.04, 0.3, f * 2, f * 2, 0.12, 'sine');
  }
  boing(pos) {   // bumped into something soft
    const c = this._chain(pos, 0.5); if (!c) return;
    if (this._rec(c, 'boing')) return;
    this._tone(c.out, c.when, 0.32, 520, 150, 0.4, 'sine'); this._tone(c.out, c.when + 0.08, 0.3, 380, 200, 0.2, 'triangle');
    this._noise(c.out, c.when, 0.25, { type: 'lowpass', freq: 1400, sweepTo: 300, gain: 0.3 });
  }
  whee(pos) {    // off a jump
    const c = this._chain(pos, 0.45); if (!c) return;
    this._tone(c.out, c.when, 0.55, 420, 1250, 0.16, 'triangle');
    this._noise(c.out, c.when, 0.6, { type: 'bandpass', freq: 1200, q: 0.5, gain: 0.3, sweepTo: 3200 });
  }
  land(pos) {    // back on the snow
    const c = this._chain(pos, 0.6); if (!c) return;
    if (this._rec(c, 'land')) return;
    this._noise(c.out, c.when, 0.3, { type: 'lowpass', freq: 1100, sweepTo: 160, gain: 0.7, buffer: this.brown });
  }
  plop(pos) {    // a toy put down, a hat put on
    const c = this._chain(pos, 0.5); if (!c) return;
    if (this._rec(c, 'plop')) return;
    this._tone(c.out, c.when, 0.14, 660, 220, 0.35, 'sine'); this._tone(c.out, c.when + 0.09, 0.2, 990, 990, 0.2, 'triangle');
  }
  whoosh(pos) {  // a snowball thrown
    const c = this._chain(pos, 0.3); if (!c) return;
    if (this._rec(c, 'throw')) return;
    this._noise(c.out, c.when, 0.2, { type: 'bandpass', freq: 800, q: 0.9, gain: 0.35, sweepTo: 2600 });
  }
  splat(pos) {   // a snowball landing on someone
    const c = this._chain(pos, 0.6); if (!c) return;
    if (this._rec(c, 'splat')) return;
    this._noise(c.out, c.when, 0.16, { type: 'lowpass', freq: 2000, sweepTo: 280, gain: 0.85, buffer: this.brown });
    this._noise(c.out, c.when, 0.08, { type: 'bandpass', freq: 2800, q: 0.7, gain: 0.3 });
  }
  hello(pos) {   // a wave
    const c = this._chain(pos, 0.4); if (!c) return;
    [880, 1175, 988].forEach((f, i) => this._tone(c.out, c.when + i * 0.08, 0.14, f, f * 1.05, 0.22, 'sine'));
  }
  whistle(pos) { // a rocket going up
    const c = this._chain(pos, 0.35, 500); if (!c) return;
    if (this._rec(c, 'launch')) return;
    this._tone(c.out, c.when, 1.0, 600, 2400, 0.08, 'sine');
    this._noise(c.out, c.when, 1.0, { type: 'highpass', freq: 3000, gain: 0.12, attack: 0.1 });
  }
  bang(pos) {    // a firework bursting: a pop, then crackle
    const c = this._chain(pos, 0.7, 500, 0.6); if (!c) return;
    if (this._rec(c, 'firework')) return;
    this._noise(c.out, c.when, 0.9, { type: 'lowpass', freq: 1500, sweepTo: 90, gain: 0.8, buffer: this.brown });
    for (let i = 0; i < 9; i++) this._noise(c.out, c.when + 0.25 + Math.random() * 0.9, 0.04, { type: 'bandpass', freq: 3000 + Math.random() * 3000, q: 1, gain: 0.25 });
  }
  yay() {        // a fanfare every 20 stars
    const c = this._chain(null, 0.4); if (!c) return;
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this._tone(c.out, c.when + i * 0.11, i === 5 ? 0.6 : 0.16, f, f, 0.28, 'triangle'));
  }
  hoot() {       // nightfall: an owl, hoo-hoo
    const c = this._chain(null, 0.35); if (!c) return;
    if (this._rec(c, 'owl')) return;
    [[0, 0.32], [0.42, 0.55]].forEach(([t, d]) => this._tone(c.out, c.when + t, d, 420, 360, 0.3, 'sine'));
  }
  chirp(pos) {   // little birds taking off
    const c = this._chain(pos, 0.25); if (!c) return;
    if (this._rec(c, 'birds')) return;
    for (let i = 0; i < 5; i++) { const f = 2800 + Math.random() * 900; this._tone(c.out, c.when + i * 0.07 + Math.random() * 0.03, 0.06, f, f * 1.3, 0.2, 'sine'); }
  }
  grunt(pos) {   // a reindeer's low snort
    const c = this._chain(pos, 0.5); if (!c) return;
    if (this._rec(c, 'reindeer')) return;
    this._tone(c.out, c.when, 0.45, 130, 85, 0.45, 'sawtooth');
    this._noise(c.out, c.when, 0.35, { type: 'lowpass', freq: 600, gain: 0.25 });
  }
  toot(pos) {    // a little steam engine's whistle: two notes, up
    const c = this._chain(pos, 0.5); if (!c) return;
    if (this._rec(c, 'toot')) return;
    for (const [t, f] of [[0, 587], [0.28, 740]]) { this._tone(c.out, c.when + t, 0.32, f, f, 0.2, 'triangle'); this._noise(c.out, c.when + t, 0.3, { type: 'bandpass', freq: f * 2, gain: 0.08 }); }
  }
  crystal(pos) { // the crystal cave: a few glassy notes, never the same twice
    const c = this._chain(pos, 0.34, 60, 0.7); if (!c) return;
    const S = [1047, 1175, 1319, 1568, 1760, 2093, 2349]; let k = Math.floor(Math.random() * S.length);
    for (let i = 0; i < 4; i++) { const f = S[k]; this._tone(c.out, c.when + i * 0.19, 1.3, f, f, 0.16, 'sine'); this._tone(c.out, c.when + i * 0.19, 0.7, f * 2.76, f * 2.76, 0.04, 'sine'); k = (k + 1 + Math.floor(Math.random() * 3)) % S.length; }
  }
  snore(pos) {   // the troll, asleep: a rumble in, a whistle out
    const c = this._chain(pos, 0.45); if (!c) return;
    for (let i = 0; i < 9; i++) this._tone(c.out, c.when + 0.1 + i * 0.14, 0.12, 62 + i * 2, 55 + i * 2, 0.35, 'sawtooth');
    this._noise(c.out, c.when, 1.4, { type: 'lowpass', freq: 260, gain: 0.5, attack: 0.5, buffer: this.brown });
    this._tone(c.out, c.when + 2.1, 1.5, 720, 430, 0.07, 'sine'); this._noise(c.out, c.when + 2.1, 1.5, { type: 'bandpass', freq: 900, q: 0.8, gain: 0.12, attack: 0.3 });
  }
  sniff(pos) {   // the troll's nose tickles: aah, aaah...
    const c = this._chain(pos, 0.5); if (!c) return;
    [[0, 0.35, 150, 190], [0.5, 0.4, 170, 230], [1.05, 0.55, 190, 320]].forEach(([t, d, a, b]) => { this._tone(c.out, c.when + t, d, a, b, 0.25, 'triangle'); this._noise(c.out, c.when + t, d, { type: 'bandpass', freq: 1100, sweepTo: 2200, q: 0.8, gain: 0.25, attack: 0.15 }); });
  }
  sneeze(pos) {  // ...tchoo!
    const c = this._chain(pos, 0.9); if (!c) return;
    this._noise(c.out, c.when, 0.18, { type: 'highpass', freq: 2500, gain: 0.7 }); this._tone(c.out, c.when + 0.1, 0.5, 360, 110, 0.5, 'triangle');
    this._noise(c.out, c.when + 0.1, 0.8, { type: 'lowpass', freq: 1500, sweepTo: 200, gain: 0.9, buffer: this.brown });
  }
  troll(pos) {   // hello, says the troll: two low hums
    const c = this._chain(pos, 0.6); if (!c) return;
    for (const [t, a, b] of [[0, 120, 150], [0.35, 155, 105]]) { this._tone(c.out, c.when + t, 0.3, a, b, 0.4, 'sawtooth'); this._tone(c.out, c.when + t, 0.3, a * 2, b * 2, 0.15, 'triangle'); }
  }
  penguin(pos) { // a happy little honk
    const c = this._chain(pos, 0.32); if (!c) return;
    for (const [t, f] of [[0, 520], [0.13, 640]]) { this._tone(c.out, c.when + t, 0.11, f, f * 1.25, 0.26, 'sawtooth'); this._tone(c.out, c.when + t, 0.11, f * 2, f * 2.4, 0.1, 'square'); }
  }
  jingle(pos) {  // Santa's sleigh: little bells in time with the reindeer
    const c = this._chain(pos, 0.4, 160, 0.3); if (!c) return;
    for (let i = 0; i < 5; i++) for (const f of [2637, 3520, 4186]) this._tone(c.out, c.when + i * 0.24 + (i % 2) * 0.03, 0.16, f + i * 7, f, 0.09, 'triangle');
  }
  giggle(pos) {  // a gnome close by, hee hee
    const c = this._chain(pos, 0.3); if (!c) return;
    for (let i = 0; i < 4; i++) this._tone(c.out, c.when + i * 0.11, 0.08, 1250 - i * 60, 1500 - i * 70, 0.3, 'triangle');
  }
  honk(pos) {    // a snowcat's horn: two notes at once
    const c = this._chain(pos, 0.5); if (!c) return;
    if (this._rec(c, 'honk')) return;
    for (const f of [330, 415]) this._tone(c.out, c.when, 0.5, f, f, 0.22, 'square');
  }
  engine(pos) {  // a snowcat starting up and rumbling off
    const c = this._chain(pos, 0.6); if (!c) return;
    if (this._rec(c, 'engine')) return;
    this._tone(c.out, c.when, 1.4, 45, 70, 0.5, 'sawtooth');
    this._noise(c.out, c.when, 1.4, { type: 'lowpass', freq: 300, gain: 0.4, buffer: this.brown });
  }
  bark(pos) {    // the avalanche dog: woof woof
    const c = this._chain(pos, 0.5); if (!c) return;
    if (this._rec(c, 'bark')) return;
    for (const t of [0, 0.22]) { this._tone(c.out, c.when + t, 0.12, 520, 260, 0.35, 'square'); this._noise(c.out, c.when + t, 0.1, { type: 'bandpass', freq: 900, gain: 0.3 }); }
  }
  rotor(pos) {   // a helicopter's blades: a run of thumps
    const c = this._chain(pos, 0.6); if (!c) return;
    if (this._rec(c, 'rotor')) return;
    for (let i = 0; i < 22; i++) this._noise(c.out, c.when + i * 0.085, 0.06, { type: 'lowpass', freq: 220, gain: 0.5 * Math.min(1, (22 - i) / 8), buffer: this.brown });
  }
  music(pos, bar) {   // the music speaker: one bar of a bouncy tune (C, G, Am, F round and round), 100 beats a minute
    const c = this._chain(pos, 0.3); if (!c) return;
    const chords = [[262, 330, 392], [196, 247, 294], [220, 262, 330], [175, 220, 262]], ch = chords[(bar || 0) % 4], b = 0.6;
    [0, 1, 2, 1, 2, 1, 0, 2].forEach((n, i) => this._tone(c.out, c.when + i * b / 2, 0.22, ch[n] * 2, ch[n] * 2, 0.16, 'triangle'));
    for (let i = 0; i < 4; i++) { this._tone(c.out, c.when + i * b, 0.16, 110, 45, 0.5, 'sine'); if (i % 2) this._noise(c.out, c.when + i * b, 0.08, { type: 'highpass', freq: 5000, gain: 0.12 }); }
    for (const i of [0, 2]) this._tone(c.out, c.when + i * b, 0.5, ch[0] / 2, ch[0] / 2, 0.22, 'square');
  }
  dawn() {       // morning: a bright rising chime
    const c = this._chain(null, 0.3); if (!c) return;
    [392, 523, 659, 784].forEach((f, i) => this._tone(c.out, c.when + i * 0.14, 0.5, f, f, 0.22, 'triangle'));
  }
  // snow under the skis: a looping band of noise whose level and brightness follow speed, and (once the files are in)
  // a recorded glide loop under it, louder and a little higher with speed, so the synthesised band only adds the shine
  speed(v) {
    if (!this._live()) return;
    if (!this.hiss) {
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.value = 900;
      const g = this.ctx.createGain(); g.gain.value = 0;
      f.connect(g).connect(this.master);
      this._loop(this.noise, f);
      this.hiss = { f, g, glide: null, gg: null };
    }
    const h = this.hiss;
    if (!h.glide && this._hasSample('glide')) {
      h.gg = this.ctx.createGain(); h.gg.gain.value = 0; h.gg.connect(this.master);
      h.glide = this.samples.play(this.ctx, h.gg, this.ctx.currentTime, 'glide', { loop: true });
    }
    const t = this.ctx.currentTime, k = clamp(v / 18, 0, 1);
    h.g.gain.setTargetAtTime(k * (h.glide ? 0.12 : 0.22), t, 0.08);
    h.f.frequency.setTargetAtTime(600 + k * 2400, t, 0.1);
    if (h.glide) { h.gg.gain.setTargetAtTime(k * 0.5, t, 0.08); h.glide.playbackRate.setTargetAtTime(0.85 + k * 0.3, t, 0.2); }
  }
}
const audio = new SkiAudio();
audio.useSamples(bank);
// Browsers allow audio only after a gesture. Safari stops it again when the page is hidden, the screen locks or another
// app takes the sound ('interrupted' / 'suspended'), and starts it only from a touch it counts (touchend and click
// on an old iPad, not always pointerdown); now and then a context never comes back, and only a new one does: when a
// touch more than a second after one that tried to start it finds it still stopped.
let audioTried = 0;
function watchAudio(c) {
  if (!c || c.__watched) return; c.__watched = true;
  c.addEventListener('statechange', () => { if (c.state === 'running') audioTried = 0; TELEMETRY.log('audio', `state ${c.state}`); });
}
function wake() {
  const c = audio.ctx;
  if (c && !audio.offline && c.state !== 'running' && c.state !== 'closed' && audioTried && performance.now() - audioTried > 1000) {
    TELEMETRY.log('audio', `still ${c.state} after a touch: a new audio context`);
    c.close().catch(() => {}); audio.ctx = null; audioTried = 0;
  }
  audio.init();   // makes the context, or asks it to start again
  const n = audio.ctx; if (!n) return; watchAudio(n);
  if (n.state !== 'running' && !audioTried) audioTried = performance.now();
}
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, wake, { passive: true });
// (back on the page: an interrupted context may start again without a touch)
document.addEventListener('visibilitychange', () => { const c = audio.ctx; if (!document.hidden && c && c.state !== 'running' && c.state !== 'closed') c.resume().catch(() => {}); });
const mute = $('mute');
let muted = false;
try { muted = localStorage.getItem('brickslope.muted') === '1'; } catch { /* no storage */ }
const setMute = (m) => { muted = m; audio.setVolume(m ? 0 : 0.8); mute.textContent = m ? '🔇' : '🔊'; mute.setAttribute('aria-pressed', String(!m)); try { localStorage.setItem('brickslope.muted', m ? '1' : '0'); } catch { /* no storage */ } };
setMute(muted);
mute.onclick = () => setMute(!muted);

HOOKS.event = (name, pos) => {
  if (name === 'stars') {
    const n = starBase + G.stars;
    try { localStorage.setItem(STARS_KEY, String(n)); } catch { /* no storage */ }
    showStars(left(n));
  } else if (name === 'star') audio.star(TOYS.streak);
  else if (name === 'boing') audio.boing(pos);
  else if (name === 'jump') audio.whee(pos);
  else if (name === 'land') audio.land(pos);
  else if (name === 'place') audio.plop(pos);
  else if (name === 'wave') audio.hello(pos);
  else if (name === 'launch') audio.whistle(pos);
  else if (name === 'burst') audio.bang(pos);
  else if (name === 'yay') audio.yay();
  else if (name === 'help' || name === 'mission' || name === 'catch') audio.chime(pos);
  else if (name === 'crash') audio.thud(pos);
  else if (name === 'whoosh') audio.whoosh(pos);
  else if (name === 'splat') audio.splat(pos);
  else if (name === 'queue' || name === 'top') audio.clack(pos);
  else if (name === 'avalanche') audio.rumble(pos);
  else if (name === 'charge') audio.boom(pos);
  else if (name === 'dig') { audio.dig(pos); audio.chime(pos); }
  else if (name === 'newmission') audio.ping();
  else if (name === 'night') audio.hoot();
  else if (name === 'chirp') audio.chirp(pos);
  else if (name === 'honk') audio.honk(pos);
  else if (name === 'train') audio.toot(pos);
  else if (name === 'bark') audio.bark(pos);
  else if (name === 'music') audio.music(pos, pos && pos.bar);
  else if (name === 'rotor') audio.rotor(pos);
  else if (name === 'engine') audio.engine(pos);
  else if (name === 'grunt') audio.grunt(pos);
  else if (name === 'snore' || name === 'sniff' || name === 'sneeze' || name === 'troll' || name === 'giggle' || name === 'crystal' || name === 'jingle' || name === 'penguin') audio[name](pos);
  else if (name === 'morning') audio.dawn();
};

// ---------- gamepad (fieldkit InputDevices; mouse, touch and keys stay with game.js) ----------
class Pad extends InputDevices {
  padGame(g, b, edge, dt) {
    const P = G.pl, I = G.iso;
    if (edge(8)) MAP.toggle();                                   // View / Create: the resort map
    const ax = (i) => { const v = g.axes[i] || 0; return Math.abs(v) < 0.15 ? 0 : v; };
    if (G.mode === 'fps') {
      P.padX = ax(0); P.padY = ax(1);
      P.padBrake = g.buttons[6]?.value || 0;                   // LT brakes
      if (g.buttons[7]?.value > 0.3) P.padY = Math.min(P.padY, -g.buttons[7].value);   // RT pushes
      const lx = ax(2), ly = ax(3);
      P.dragging = !!(lx || ly);
      P.lookYaw = clamp(P.lookYaw - lx * 2.4 * dt, -2.2, 2.2);
      P.lookPitch = clamp(P.lookPitch - ly * 1.8 * dt, -0.8, 0.8);
      if (edge(0)) doAction();                                   // A: interact
      if (edge(1)) leave();                                      // B: back to the map
      if (edge(2) && G.mode === 'fps') SNOWBALLS.throwAhead();   // X: a snowball
    } else if (G.mode === 'drive') {                             // a vehicle: left stick drives, RT up / go, LT down / stop
      P.padX = ax(0); P.padY = ax(1);
      P.padUp = g.buttons[7]?.value || 0; P.padDown = g.buttons[6]?.value || 0; P.padBrake = 0;
      const lx = ax(2), ly = ax(3);
      P.dragging = !!(lx || ly);
      P.lookYaw = clamp(P.lookYaw - lx * 2.4 * dt, -2.2, 2.2);
      P.lookPitch = clamp(P.lookPitch - ly * 1.8 * dt, -0.8, 0.8);
      if (edge(0)) doAction();
      if (edge(1)) leave();
    } else if (G.mode === 'iso') {
      P.padX = P.padY = P.padBrake = P.padUp = P.padDown = 0;
      const r = [Math.cos(I.yaw), 0, -Math.sin(I.yaw)], f = [-Math.sin(I.yaw), 0, -Math.cos(I.yaw)], sp = I.halfH * 1.4 * dt;
      const mx = ax(0), mz = -ax(1);
      I.target = [I.target[0] + (r[0] * mx + f[0] * mz) * sp, I.target[1], I.target[2] + (r[2] * mx + f[2] * mz) * sp];
      I.yawGoal += ax(2) * 1.8 * dt;
      I.halfGoal = clamp(I.halfGoal * Math.exp(ax(3) * 1.5 * dt), 4, 45);
      if (edge(4)) I.yawGoal -= Math.PI / 2;                     // LB / RB: rotate a quarter turn
      if (edge(5)) I.yawGoal += Math.PI / 2;
      G.hover = pickGuest(innerWidth / 2, innerHeight / 2);      // the guest nearest the middle of the screen
      if (edge(0) && G.hover) enter(G.hover);                    // A: ride as them
      if (edge(3)) $('help').click();                            // Y: go to a fallen guest
      if (edge(2)) TOYS.placeAt(TOYS.tool || 'snowman', innerWidth / 2, innerHeight / 2);   // X: a toy in the middle
    }
  }
  padGone() { if (typeof G !== 'undefined' && G) G.pl.padX = G.pl.padY = G.pl.padBrake = G.pl.padUp = G.pl.padDown = 0; }
}
const pad = new Pad($('c'), { pointerLock: false, preventKeys: [] });
// a gamepad gets its own hints (the buttons to press); mouse and touch the usual ones
const HINT = { pad: ['🎮 A ride · X toy · Y help', '🎮 Stick steer · RT go · LT stop · A help · B back'], other: ['👆 Tap a skier to ride', '◀ ▶ steer · ▲ go · ▼ stop · E help · Esc back'] };
pad.onDevice = (d) => {
  document.body.classList.toggle('pad', d === 'pad');
  const [hint, keys] = HINT[d === 'pad' ? 'pad' : 'other'];
  $('hint').dataset.t = hint; $('keys').dataset.t = keys; I18N.apply();
};

// ---------- quality: fieldkit's governor picks the frame rate, the render scale and effect level (its GPU steps for
// this kind of device) and the CPU level (crowd, far guests, snow), and remembers where it settled on this device.
// ⚙️ Picture: Auto, or Low / Medium / High pinned. ----------
// (a tablet gets two steps below fieldkit's half resolution: an old one, like an iPad Air 2, still has somewhere to go
// once every effect is off; fewer pixels than that bought nothing there: its cost is the corners, game.js VS_LITE)
const CLS = deviceClass(), QKEY = 'brickslope.picture';
const POL = CLS === 'tablet' ? { ...policyFor(CLS), steps: [...policyFor(CLS).steps, [0.43, 8], [0.36, 8]] } : policyFor(CLS);
const PRESET = {
  high: { gpu: 0, cpu: 0 },
  medium: { gpu: Math.max(0, POL.steps.findIndex(([, fx]) => fx >= 3)), cpu: 1 },
  low: { gpu: POL.steps.length - 1, cpu: 3 },
};
let picture = 'auto';
try { picture = localStorage.getItem(QKEY) || 'auto'; } catch { /* no storage */ }
if (!PRESET[picture]) picture = 'auto';
const governor = new QualityGovernor({
  device: CLS, policy: POL, cpuLevels: 3,
  profile: deviceProfile({ storage: localStorage, key: 'brickslope.quality', id: CLS }),
  pins: () => PRESET[picture] || {},
  apply: ({ gpu, cpu }) => setQuality(gpu[0], gpu[1], cpu, CLS === 'desktop'),
});
HOOKS.gate = (now) => { governor.tick(now); return governor.shouldDraw(now); };
// (a held frame says nothing about the next: the map, a camera flight, a hidden page)
HOOKS.after = (interval, work, sim, draw) => { perf(interval, work, sim, draw); governor.frame(interval, work, { hold: document.hidden || MAP.isOpen() || G.mode === 'enter' || G.mode === 'leave' }); };

// ---------- telemetry: the first frames (the shaders are made then), then every 30 s how the frames go ----------
// work: this device's own time on a frame (sim: the game, draw: handing it to the GPU); a frame much longer than its
// work waited on the GPU (or the governor paced it)
const P = { n: 0, first: [], t: 0, frames: 0, work: 0, sim: 0, draw: 0, slow: 0, worst: 0 };
// the GPU's time for a frame, measured every 60th one (game.js): the median since the last report
function gpuNote() {
  const a = (G.gpuMs || []).sort((x, y) => x - y), w = (G.gpuWait || []).sort((x, y) => x - y); G.gpuMs = []; G.gpuWait = [];
  return a.length ? ` · gpu ${a[a.length >> 1].toFixed(1)} ms (wait ${w[w.length >> 1].toFixed(1)})` : '';
}
function perf(interval, work, sim = 0, draw = 0) {
  if (P.first.length < 5) {
    P.first.push(Math.round(interval));
    if (P.first.length === 5) TELEMETRY.bootReport(`first frames ${P.first.join('/')} ms · ${CLS}, picture ${picture}, starting at scale ${Q.scale} fx ${Q.fx} cpu ${Q.cpu}`);
    return;
  }
  if (document.hidden) return;
  P.frames++; P.work += work; P.sim += sim; P.draw += draw; P.t += interval;
  if (interval > 50) P.slow++;
  P.worst = Math.max(P.worst, interval);
  if (P.t < 30000) return;
  const c = $('c'), f = P.frames, r = (v) => (v / f).toFixed(1);
  TELEMETRY.log('perf', `${(f / P.t * 1000).toFixed(1)} fps · work ${r(P.work)} ms (game ${r(P.sim)}, draw ${r(P.draw)}) · slow ${Math.round(P.slow / f * 100)}% · worst ${Math.round(P.worst)} ms`
    + ` · ${rt.stats.inst} pieces, ${rt.stats.boards} far trees` + gpuNote() + ` · audio ${audio.ctx ? audio.ctx.state : 'none'}${muted ? ' muted' : ''}` + ` · ${rt.direct ? (rt.lite ? 'lite' : 'direct') : 'post'} · tier ${Math.round(governor.fps)}` + ` · scale ${Q.scale} fx ${Q.fx} cpu ${Q.cpu} · ${c.width}x${c.height} · ${G.mode}${G.mode === 'fps' && G.sel ? `/${G.sel.state}` : ''} · ${G.world} · ${G.lookName}${G.night ? ' night' : ''}`);
  Object.assign(P, { t: 0, frames: 0, work: 0, sim: 0, draw: 0, slow: 0, worst: 0 });
}
// what the governor decides, as it decides it
let lastQ = '';
setInterval(() => { const q = `scale ${Q.scale} fx ${Q.fx} cpu ${Q.cpu}`; if (q !== lastQ) { if (lastQ) TELEMETRY.log('quality', `${lastQ} → ${q}`); lastQ = q; } }, 2000);
HOOKS.renderSize = (cw, ch, scale) => renderSize(cw, ch, scale, CLS);
$('qual').value = picture;
$('qual').onchange = (e) => {
  picture = PRESET[e.target.value] ? e.target.value : 'auto';
  try { localStorage.setItem(QKEY, picture); } catch { /* no storage */ }
  governor.applyPins(); governor.restart(); governor.push('picture');
};
window.QUALITY = governor;   // (for a look from the console: QUALITY.log, QUALITY.state)

// ---------- language: Svenska / English in ⚙️ ----------
const showLang = () => document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === I18N.lang)));
document.querySelectorAll('[data-lang]').forEach((b) => { b.onclick = () => { I18N.setLang(b.dataset.lang); showLang(); }; });
showLang();

// ---------- playing together (net.js; nothing happens without Brickslope's server) ----------
const together = startNet();

let firstFrame = true;
HOOKS.frame = (dt) => {
  if (firstFrame) { firstFrame = false; TELEMETRY.log('boot', `first frame after ${Math.round(performance.now())} ms`); }
  together.frame(dt);
  pad.pollGamepad(dt);
  pad.endFrame();
  const g = G.sel;
  const v = G.mode === 'fps' && g ? (g.state === 'player' ? G.pl.v : g.state === 'ski' ? g.v : 0) : 0;
  audio.speed(v);
  if (g && G.mode === 'fps') audio.setListener(g.pos[0], g.pos[1] + 1.2, g.pos[2], g.yaw + Math.PI);
  else if (G.mode === 'drive') { const p = DRIVE.pos(); audio.setListener(p[0], p[1] + 1.5, p[2], DRIVE.yaw() + Math.PI); }
  else audio.setListener(G.iso.target[0], G.iso.target[1] + 10, G.iso.target[2], G.iso.yaw);
};
