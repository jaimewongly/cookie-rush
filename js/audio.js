// Sound for Hazel's Cookie Rush: tiny effects and an original music-box tune,
// all played live by the browser's synthesizer, so the game needs no audio files.
const Sfx = {
  ctx: null,
  muted: localStorage.getItem('cookierush.muted') === '1',
  wake(fromGesture) {
    const c0 = this.ctx;
    if (c0 && (fromGesture ? (Sfx._stale || c0.state !== 'running') && performance.now() - (c0.__born || 0) > 1000 : c0.state === 'closed')) {
      var replay = !!Music.timer;
      if (replay) { clearInterval(Music.timer); Music.timer = null; }
      Music.out = null;
      try { this.ctx.close().catch(() => {}); } catch (e) { /* ignore */ }
      this.ctx = null; this._bus = null;
    }
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.ctx.__born = performance.now();
      const b = this.ctx.createBuffer(1, 1, 22050), s = this.ctx.createBufferSource();
      s.buffer = b; s.connect(this.ctx.destination); s.start(0);
    }
    if (fromGesture) Sfx._stale = false;
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    if (replay) Music.start();
  },

  // Everything plays through one master volume, a gentle compressor so fanfares never get harsh,
  // and a safety limiter for the peaks: the loudness standard shared by all the games
  // (hub notes: volume-standard.md).
  volume: 0.4576,
  bus() {
    if (this.ctx && (Sfx._stale || this.ctx.state !== 'running') && Sfx.hintTap) Sfx.hintTap();
    if (!this._bus) {
      const c = this.ctx;
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -30; comp.knee.value = 12; comp.ratio.value = 4;
      comp.attack.value = 0.003; comp.release.value = 0.2;
      const lim = c.createDynamicsCompressor();
      lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20;
      lim.attack.value = 0.001; lim.release.value = 0.1;
      this._bus = c.createGain();
      this._bus.gain.value = this.volume;
      this._bus.connect(comp).connect(lim).connect(c.destination);
    }
    return this._bus;
  },

  setMuted(m) { this.muted = m; localStorage.setItem('cookierush.muted', m ? '1' : '0'); },
  tone(freq, dur, { type = 'sine', vol = 0.12, delay = 0, slideTo = null } = {}) {
    if (this.muted) return;
    this.wake();
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.bus());
    osc.start(t);
    osc.stop(t + dur + 0.02);
  },
  noise(dur, vol = 0.05, delay = 0, freq = 1200) {
    if (this.muted) return;
    this.wake();
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass'; filt.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filt).connect(gain).connect(this.bus());
    src.start(t);
  },
  pick() { this.tone(740, 0.06, { type: 'triangle', vol: 0.06 }); },
  drop() { this.tone(520, 0.09, { type: 'sine', vol: 0.08, slideTo: 380 }); },
  nope() { this.tone(220, 0.1, { type: 'square', vol: 0.03 }); this.tone(180, 0.12, { type: 'square', vol: 0.03, delay: 0.08 }); },
  squish() { this.tone(200 + Math.random() * 60, 0.1, { type: 'sine', vol: 0.08, slideTo: 120 }); },
  whisk() { for (let i = 0; i < 6; i++) this.noise(0.07, 0.04, i * 0.18, 1400 + (i % 2) * 600); },
  pour() { this.noise(0.5, 0.03, 0, 2600); this.tone(300, 0.4, { type: 'sine', vol: 0.03, slideTo: 600 }); },
  ovenIn() { this.tone(160, 0.15, { type: 'triangle', vol: 0.08 }); this.noise(0.1, 0.04, 0.05, 800); },
  ding() { this.tone(1318, 0.5, { type: 'sine', vol: 0.06 }); this.tone(1760, 0.4, { type: 'sine', vol: 0.03, delay: 0.02 }); },
  sizzle() { this.noise(0.5, 0.035, 0, 5000); },
  pipe() { this.tone(500, 0.35, { type: 'sine', vol: 0.05, slideTo: 900 }); this.noise(0.3, 0.02, 0, 3000); },
  sparkle() { [1568, 2093, 2637].forEach((f, i) => this.tone(f, 0.15, { type: 'sine', vol: 0.04, delay: i * 0.05 })); },
  pack(i = 0) { this.tone(880 + i * 120, 0.1, { type: 'triangle', vol: 0.07 }); },
  boxDone() { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', vol: 0.08, delay: i * 0.07 })); },
  trash() { this.tone(300, 0.25, { type: 'sawtooth', vol: 0.025, slideTo: 120 }); this.noise(0.12, 0.05, 0.05, 600); },
  tick() { this.tone(1200, 0.04, { type: 'square', vol: 0.025 }); },
  win() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.25, { type: 'triangle', vol: 0.09, delay: i * 0.09 }));
    this.tone(1568, 0.5, { type: 'sine', vol: 0.06, delay: 0.5 });
  },
};

// Phones pause audio when you leave the page, and iPhones sometimes leave it "running" but silent.
// Audio may only (re)start inside a real tap or key press (touchend, click, keydown; pointerdown
// and swipes don't count), so once the page has been hidden or reshown, the next real tap builds a
// fresh audio context (with its master volume and the rest) and plays a silent blip to unlock it.
// (Sfx.wake() without true, from game code, only makes or resumes.) A context made in the last second is only resumed, so touchend + click don't build two.
Sfx._stale = false;
document.addEventListener('visibilitychange', () => { Sfx._stale = true; });
window.addEventListener('pageshow', () => { Sfx._stale = true; });
// a drag ends in pointerup: try then too (some phones still say no, hence the hint below)
['touchend', 'pointerup', 'click', 'keydown'].forEach((ev) => document.addEventListener(ev, () => Sfx.wake(true), { capture: true, passive: true }));
// Phones won't restart sound from a swipe, only from a tap. If a sound finds the audio still
// asleep on a touch screen, say once (per return to the page) how to wake it.
Sfx._hinted = false;
document.addEventListener("visibilitychange", () => { if (!document.hidden) Sfx._hinted = false; });
Sfx.hintTap = function () {
  if (Sfx._hinted || !window.matchMedia || !matchMedia("(pointer: coarse)").matches) return;
  Sfx._hinted = true;
  let el = document.getElementById("wake-hint");
  if (!el) {
    el = document.createElement("div");
    el.id = "wake-hint"; el.setAttribute("role", "status");
    el.style.cssText = "position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:9999;padding:10px 18px;" +
      "border-radius:999px;background:#fff4e3;color:#7a4e32;border:3px solid #7a4e32;box-shadow:0 4px 0 #7a4e32;" +
      "font:600 15px/1.2 Fredoka,system-ui,sans-serif;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .25s";
    document.body.appendChild(el);
  }
  el.textContent = "🔊 Tap anywhere to bring the sound back";
  requestAnimationFrame(() => { el.style.opacity = "1"; });
  clearTimeout(el._t); el._t = setTimeout(() => { el.style.opacity = "0"; }, 2600);
};

// Background music: an original, bouncy music-box tune with a plucky bass.
const Music = {
  on: localStorage.getItem('cookierush.music') !== '0',
  fast: false,
  bpm: 126,
  timer: null,
  step: 0,
  next: 0,
  out: null,
  level: 0.2, // music volume under the effects (loudness standard)
  setOn(v) {
    this.on = v;
    localStorage.setItem('cookierush.music', v ? '1' : '0');
    if (v) this.start(); else this.stop();
  },
  setFast(f) { this.fast = f; },
  start() {
    if (!this.on || this.timer) return;
    Sfx.wake();
    const ctx = Sfx.ctx;
    if (!ctx) return;
    if (!this.out) {
      const warm = ctx.createBiquadFilter();
      warm.type = 'lowpass'; warm.frequency.value = 3600;
      this.out = ctx.createGain();
      this.out.connect(warm).connect(Sfx.bus());
    }
    const t = ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setValueAtTime(0.0001, t);
    this.out.gain.exponentialRampToValueAtTime(this.level, t + 1.2);
    this.next = t + 0.1;
    this.timer = setInterval(() => this.tick(), 60);
  },
  stop() {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = null;
    const ctx = Sfx.ctx, t = ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setValueAtTime(this.out.gain.value, t);
    this.out.gain.linearRampToValueAtTime(0, t + 0.3);
  },
  tick() {
    const ctx = Sfx.ctx;
    if (document.hidden) { this.next = ctx.currentTime + 0.1; return; }
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.05;
    while (this.next < ctx.currentTime + 0.25) {
      this.play(this.step, this.next);
      this.next += 60 / (this.bpm * (this.fast ? 1.1 : 1)) / 2;
      this.step = (this.step + 1) % 128;
    }
  },
  note(m, t, dur, { type = 'sine', vol = 0.1, attack = 0.008, detune = 0 } = {}) {
    const ctx = Sfx.ctx;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
    o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t); o.stop(t + dur + 0.05);
  },
  // C · Am · F · G · C · E7 · Am · G7 · F · G · Em · Am · F · G · C · C
  CHORDS: [[48, [60, 64, 67]], [45, [57, 60, 64]], [41, [57, 60, 65]], [43, [55, 59, 62]],
           [48, [60, 64, 67]], [40, [56, 59, 62]], [45, [57, 60, 64]], [43, [55, 59, 65]],
           [41, [57, 60, 65]], [43, [55, 59, 62]], [40, [55, 59, 64]], [45, [57, 60, 64]],
           [41, [57, 60, 65]], [43, [55, 59, 62]], [48, [60, 64, 67]], [48, [55, 60, 64]]],
  TUNE: [
    [76, 0, 79, 0, 84, 0, 79, 0], [81, 0, 79, 76, 72, 0, 0, 0], [77, 0, 81, 0, 84, 0, 81, 79], [79, 0, 74, 0, 71, 0, 74, 0],
    [76, 0, 79, 0, 84, 0, 86, 0], [83, 0, 80, 0, 76, 0, 74, 0], [72, 0, 76, 81, 0, 79, 76, 0], [74, 0, 77, 0, 79, 0, 0, 0],
    [81, 0, 84, 81, 77, 0, 81, 0], [79, 0, 83, 79, 74, 0, 79, 0], [76, 0, 79, 76, 71, 0, 76, 0], [72, 0, 76, 0, 81, 0, 0, 0],
    [77, 0, 76, 0, 74, 0, 72, 0], [74, 0, 76, 0, 77, 0, 79, 0], [84, 0, 79, 0, 76, 0, 79, 0], [72, 0, 0, 0, 0, 0, 0, 0],
  ],
  play(step, t) {
    const bar = Math.floor(step / 8), i = step % 8, beat = 60 / (this.bpm * (this.fast ? 1.1 : 1)) / 2;
    const [root, chord] = this.CHORDS[bar % 16];
    // plucky bass: root on the beat, fifth on beat three
    if (i === 0) this.note(root, t, beat * 1.6, { type: 'triangle', vol: 0.2 });
    if (i === 4) this.note(root + 7, t, beat * 1.4, { type: 'triangle', vol: 0.15 });
    // soft chord stabs on the off-beats
    if (i === 2 || i === 6) chord.forEach((m, k) => this.note(m, t + k * 0.006, beat * 0.9, { type: 'triangle', vol: 0.028 }));
    // the tune on a music box: a sine with a quiet sparkle an octave up
    const m = this.TUNE[bar % 16][i];
    if (m) { this.note(m, t, beat * 2.6, { vol: 0.075, attack: 0.004 }); this.note(m + 12, t, beat * 0.9, { vol: 0.014, detune: 5 }); }
    // a light tick, like a kitchen timer
    if (i % 2 === 1) this.note(96, t, 0.025, { type: 'square', vol: 0.006 });
  },
};
