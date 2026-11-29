// Brickslope on fieldkit: the PWA side (service worker, updates, install), procedural sound and gamepad input.
// game.js is a classic script; its globals (G, HOOKS, enter, leave, doAction, ...) are visible from this module.
import { registerWorker, installPrompt } from '/fieldkit/client/pwa.js';
import { AudioCore } from '/fieldkit/audio/core.js';
import { InputDevices } from '/fieldkit/input/devices.js';
import { clamp } from '/fieldkit/core/math.js';

const $ = (id) => document.getElementById(id);
const BEST_KEY = 'brickslope.bestScore';

// ---------- PWA ----------
registerWorker({ onUpdate: () => showToast('A new version is ready — reload to play it.') });
installPrompt((prompt) => {
  const b = $('install');
  b.hidden = false;
  b.onclick = () => { prompt(); b.hidden = true; };
});
function showToast(msg) { if (typeof toast === 'function' && typeof G !== 'undefined' && G) toast(msg); }

// ---------- best score ----------
let best = 0;
try { best = Number(localStorage.getItem(BEST_KEY) || 0); } catch { /* no storage */ }
const showBest = () => { $('best').textContent = best; };
showBest();

// ---------- sound ----------
class SkiAudio extends AudioCore {
  ready() { this.hiss = null; }
  chime(pos) {   // helped a guest up
    const c = this._chain(pos, 0.5); if (!c) return;
    [659, 784, 1047].forEach((f, i) => this._tone(c.out, c.when + i * 0.09, 0.5, f, f, 0.35, 'triangle'));
  }
  thud(pos) {    // crash
    const c = this._chain(pos, 0.9); if (!c) return;
    this._noise(c.out, c.when, 0.35, { type: 'lowpass', freq: 500, sweepTo: 120, gain: 0.9, buffer: this.brown });
    this._noise(c.out, c.when, 0.25, { type: 'bandpass', freq: 3000, q: 0.6, gain: 0.25 });
  }
  clack(pos) {   // lift gate
    const c = this._chain(pos, 0.5); if (!c) return;
    this._metal(c.out, c.when, [420, 1130, 1790], 0.25, 0.3);
  }
  rumble(pos) {  // an avalanche: a long low roar, far off
    const c = this._chain(null, 1.0, 400, 0.6); if (!c) return;
    this._noise(c.out, c.when, 7, { type: 'lowpass', freq: 260, sweepTo: 90, gain: 1, attack: 1.2, decay: 7, buffer: this.brown });
    this._noise(c.out, c.when + 0.3, 5, { type: 'bandpass', freq: 900, q: 0.4, gain: 0.25, attack: 1, decay: 5 });
  }
  boom(pos) {    // a control charge
    const c = this._chain(pos, 1.0, 400, 1); if (!c) return;
    this._noise(c.out, c.when, 1.2, { type: 'lowpass', freq: 700, sweepTo: 60, gain: 1, buffer: this.brown });
    this._tone(c.out, c.when, 0.5, 90, 35, 0.6);
  }
  dig(pos) {     // shovel in snow
    const c = this._chain(pos, 0.6); if (!c) return;
    for (let i = 0; i < 3; i++) this._noise(c.out, c.when + i * 0.18, 0.14, { type: 'bandpass', freq: 1800, q: 0.9, gain: 0.5 });
  }
  ping() {       // a new mission
    const c = this._chain(null, 0.35); if (!c) return;
    this._tone(c.out, c.when, 0.25, 880, 880, 0.3, 'sine'); this._tone(c.out, c.when + 0.12, 0.35, 1320, 1320, 0.25, 'sine');
  }
  // snow under the skis: a looping band of noise whose level and brightness follow speed
  speed(v) {
    if (!this._live()) return;
    if (!this.hiss) {
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.value = 900;
      const g = this.ctx.createGain(); g.gain.value = 0;
      f.connect(g).connect(this.master);
      this._loop(this.noise, f);
      this.hiss = { f, g };
    }
    const t = this.ctx.currentTime, k = clamp(v / 18, 0, 1);
    this.hiss.g.gain.setTargetAtTime(k * 0.22, t, 0.08);
    this.hiss.f.frequency.setTargetAtTime(600 + k * 2400, t, 0.1);
  }
}
const audio = new SkiAudio();
const wake = () => audio.init();   // browsers allow audio only after a gesture
addEventListener('pointerdown', wake);
addEventListener('keydown', wake);
const mute = $('mute');
let muted = false;
try { muted = localStorage.getItem('brickslope.muted') === '1'; } catch { /* no storage */ }
const setMute = (m) => { muted = m; audio.setVolume(m ? 0 : 0.8); mute.textContent = m ? '🔇' : '🔊'; mute.setAttribute('aria-pressed', String(m)); try { localStorage.setItem('brickslope.muted', m ? '1' : '0'); } catch { /* no storage */ } };
setMute(muted);
mute.onclick = () => setMute(!muted);

HOOKS.event = (name, pos) => {
  if (name === 'score') {
    if (G.score > best) { best = G.score; try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* no storage */ } showBest(); }
  } else if (name === 'help' || name === 'mission' || name === 'catch') audio.chime(pos);
  else if (name === 'crash') audio.thud(pos);
  else if (name === 'queue' || name === 'top') audio.clack(pos);
  else if (name === 'avalanche') audio.rumble(pos);
  else if (name === 'charge') audio.boom(pos);
  else if (name === 'dig') { audio.dig(pos); audio.chime(pos); }
  else if (name === 'newmission') audio.ping();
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
    } else if (G.mode === 'iso') {
      P.padX = P.padY = P.padBrake = 0;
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
    }
  }
  padGone() { if (typeof G !== 'undefined' && G) G.pl.padX = G.pl.padY = G.pl.padBrake = 0; }
}
const pad = new Pad($('c'), { pointerLock: false, preventKeys: [] });
pad.onDevice = (d) => document.body.classList.toggle('pad', d === 'pad');

HOOKS.frame = (dt) => {
  pad.pollGamepad(dt);
  pad.endFrame();
  const g = G.sel;
  const v = G.mode === 'fps' && g ? (g.state === 'player' ? G.pl.v : g.state === 'ski' ? g.v : 0) : 0;
  audio.speed(v);
  if (g && G.mode === 'fps') audio.setListener(g.pos[0], g.pos[1] + 1.2, g.pos[2], g.yaw + Math.PI);
  else audio.setListener(G.iso.target[0], G.iso.target[1] + 10, G.iso.target[2], G.iso.yaw);
};
