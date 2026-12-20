// Sound for Hazel's Cookie Rush: tiny effects and an original music-box tune,
// all played live by the browser's synthesizer, so the game needs no audio files.
// A tiny copy of the Sound Lab's voice (sound-lab js/synth.js), so the sounds picked there play
// here exactly as they were heard: v.tone / v.noise / v.bell, a small soft room for the "wet"
// echo, note names N and bell recipes INST. Everything goes into dest (the master volume), so
// volume, mute and the limiter still apply. The room and noise are made once per audio context
// and made again for a new one (phones rebuild the audio context after waking).
const labVoice = (() => {
  const kits = new WeakMap();
  function kit(c, dest) {
    let K = kits.get(c);
    if (K && K.dest === dest) return K;
    const len = Math.floor(c.sampleRate * 1.4), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    const verb = c.createConvolver(), tone = c.createBiquadFilter(), room = c.createGain();
    verb.buffer = ir; tone.type = "lowpass"; tone.frequency.value = 5000;
    room.connect(tone).connect(verb).connect(dest);
    const noise = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    K = { dest, room, noise };
    kits.set(c, K);
    return K;
  }
  // soft exponential envelope
  function env(g, t, attack, dur, vol) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + 0.01));
  }
  function filters(c, node, o) {
    let last = node;
    if (o.lp) { const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.lp; f.Q.value = o.lpq || 0.5; last.connect(f); last = f; }
    if (o.hp) { const f = c.createBiquadFilter(); f.type = "highpass"; f.frequency.value = o.hp; f.Q.value = 0.5; last.connect(f); last = f; }
    return last;
  }
  // a voice that starts at t0; level scales the whole sound (its loudness match)
  function voice(c, dest, t0, level) {
    const K = kit(c, dest), dry = c.createGain(), wet = c.createGain();
    dry.gain.value = wet.gain.value = level == null ? 1 : level;
    dry.connect(dest); wet.connect(K.room);
    const out = (g, w) => { g.connect(dry); if (w) { const s = c.createGain(); s.gain.value = w; g.connect(s).connect(wet); } };
    const v = {
      tone(o) {
        const t = t0 + (o.at || 0), dur = o.dur || 0.2, osc = c.createOscillator(), g = c.createGain();
        osc.type = o.type || "sine";
        osc.frequency.setValueAtTime(o.f, t);
        if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur * 0.8));
        if (o.detune) osc.detune.value = o.detune;
        if (o.vib) { // a little wobble: [rate Hz, depth Hz]
          const lfo = c.createOscillator(), lg = c.createGain();
          lfo.frequency.value = o.vib[0]; lg.gain.value = o.vib[1];
          lfo.connect(lg).connect(osc.frequency);
          lfo.start(t); lfo.stop(t + dur + 0.05);
        }
        env(g, t, o.attack || 0.006, dur, o.vol || 0.1);
        filters(c, osc, o).connect(g);
        out(g, o.wet);
        osc.start(t); osc.stop(t + dur + 0.05);
      },
      // a burst of filtered noise whose filter sweeps from f to `to`
      noise(o) {
        const t = t0 + (o.at || 0), dur = o.dur || 0.1;
        const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        src.buffer = K.noise;
        src.playbackRate.value = o.rate || 1;
        f.type = o.filter || "bandpass";
        f.frequency.setValueAtTime(o.f || 1000, t);
        if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur));
        f.Q.value = o.q || 1;
        env(g, t, o.attack || 0.004, dur, o.vol || 0.1);
        src.connect(f).connect(g);
        out(g, o.wet);
        src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
      },
      // a few sine partials, each with its own fade: [ratio, loudness, seconds]
      bell(o) {
        for (const [ratio, amp, decay] of (o.parts || [[1, 1, 1]])) {
          if (o.f * ratio > 16000) continue;
          v.tone({ at: o.at, f: o.f * ratio, dur: decay * (o.len || 1), vol: (o.vol || 0.1) * amp, attack: o.attack || 0.003, wet: o.wet, lp: o.lp });
        }
      },
    };
    return v;
  }
  voice.N = {};
  ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"].forEach((n, i) => {
    for (let oct = 2; oct <= 8; oct++) voice.N[n + oct] = 440 * Math.pow(2, (i - 9) / 12 + (oct - 4));
  });
  voice.INST = {
    glock: [[1, 1, 0.9], [2.76, 0.35, 0.25], [5.4, 0.15, 0.08]],
    kalimba: [[1, 1, 0.7], [5.95, 0.22, 0.07], [3.01, 0.06, 0.12]],
    marimba: [[1, 1, 0.45], [3.93, 0.3, 0.07], [9.2, 0.06, 0.025]],
    softBell: [[1, 1, 1.6], [2.0, 0.45, 0.9], [2.99, 0.25, 0.5], [4.16, 0.12, 0.3]],
    musicBox: [[1, 1, 1.1], [3.98, 0.12, 0.25], [6.2, 0.06, 0.09]],
    triangle: [[1, 1, 0.9], [2.92, 0.35, 0.5], [4.71, 0.18, 0.3], [6.8, 0.08, 0.15]],
  };
  return voice;
})();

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
  // plays a Sound Lab recipe (sound-lab js/games/cookie-rush.js) through the master volume;
  // level matches it to the loudness of the sound it replaced (Sfx.LAB)
  lab(name, fn) {
    if (this.muted) return;
    this.wake();
    if (!this.ctx) return;
    fn(labVoice(this.ctx, this.bus(), this.ctx.currentTime + 0.01, this.LAB[name]));
  },
  LAB: { drop: 0.89, nope: 0.53, squish: 1, whisk: 0.97, sizzle: 0.5, pipe: 0.9, trash: 0.29, tick: 0.4, boxDone: 0.7 },
  pick() { this.tone(740, 0.06, { type: 'triangle', vol: 0.06 }); },
  // Soft Plonk: a cookie set gently on a plate
  drop() { this.lab('drop', (v) => { v.tone({ f: 820, to: 560, glide: 0.06, dur: 0.08, vol: 0.09, attack: 0.003 }); v.noise({ f: 2400, dur: 0.025, vol: 0.05, q: 1.5, attack: 0.001 }); }); },
  // Spoon Tok-Tok: two dull wooden knocks
  nope() { const N = labVoice.N; this.lab('nope', (v) => [N.C6, N.A5].forEach((f, i) => v.bell({ at: i * 0.1, f, vol: 0.09, parts: labVoice.INST.marimba, len: 0.2 }))); },
  // Dough Plop: a soft, squishy plop of dough (the pitch still wobbles a little each time)
  squish() {
    const k = (200 + Math.random() * 60) / 230;
    this.lab('squish', (v) => { v.tone({ f: 600 * k, to: 950 * k, glide: 0.05, dur: 0.07, vol: 0.09, attack: 0.004 }); v.noise({ f: 1400 * k, dur: 0.05, vol: 0.06, q: 2, attack: 0.002 }); });
  },
  // Stir Stir Stir: round, soft stirs going round and round
  whisk() { this.lab('whisk', (v) => { for (let i = 0; i < 4; i++) v.noise({ at: i * 0.27, f: 1200, to: 3000, glide: 0.2, dur: 0.24, vol: 0.08, q: 2, attack: 0.05 }); }); },
  pour() { this.noise(0.5, 0.03, 0, 2600); this.tone(300, 0.4, { type: 'sine', vol: 0.03, slideTo: 600 }); },
  ovenIn() { this.tone(160, 0.15, { type: 'triangle', vol: 0.08 }); this.noise(0.1, 0.04, 0.05, 800); },
  ding() { this.tone(1318, 0.5, { type: 'sine', vol: 0.06 }); this.tone(1760, 0.4, { type: 'sine', vol: 0.03, delay: 0.02 }); },
  // Hiss and Tick: a hiss with two quick timer ticks
  sizzle() {
    const { N, INST } = labVoice;
    this.lab('sizzle', (v) => { v.noise({ filter: 'highpass', f: 4000, dur: 0.45, vol: 0.05, attack: 0.02 }); [0, 0.12].forEach((at) => v.bell({ at, f: N.B6, vol: 0.04, parts: INST.glock, len: 0.1 })); });
  },
  // Sweet Swirl: a gentle swirly slide up
  pipe() { this.lab('pipe', (v) => v.tone({ f: labVoice.N.C5, to: labVoice.N.C6, glide: 0.3, dur: 0.35, vol: 0.06, type: 'triangle', lp: 2500, attack: 0.03, vib: [7, 12] })); },
  sparkle() { [1568, 2093, 2637].forEach((f, i) => this.tone(f, 0.15, { type: 'sine', vol: 0.04, delay: i * 0.05 })); },
  pack(i = 0) { this.tone(880 + i * 120, 0.1, { type: 'triangle', vol: 0.07 }); },
  // Shop Door Bell: the little bell over a bakery door
  boxDone() { const N = labVoice.N; this.lab('boxDone', (v) => [0, 0.08, 0.16].forEach((at, i) => v.bell({ at, f: [N.E6, N.G6, N.C7][i], vol: 0.06, parts: labVoice.INST.triangle, len: 0.5, wet: 0.3 }))); },
  // Aww: a gentle sad slide down
  trash() { this.lab('trash', (v) => v.tone({ f: labVoice.N.G5, to: labVoice.N.C5, glide: 0.3, dur: 0.35, vol: 0.07, type: 'triangle', lp: 1800, attack: 0.02, vib: [5, 6] })); },
  // Clock Tock: a soft wooden clock tick
  tick() { this.lab('tick', (v) => v.bell({ f: labVoice.N.G6, vol: 0.06, parts: labVoice.INST.marimba, len: 0.12 })); },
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
