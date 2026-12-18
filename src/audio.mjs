// Original game score and cues. Everything is synthesized at play time.
// The scene renderer also accepts an OfflineAudioContext for deterministic captures.
const note = (n) => 440 * Math.pow(2, (n - 69) / 12);
export class Rack {
  constructor(ctx) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0.72;
    this.out.connect(ctx.destination);
    this.mix = ctx.createGain();
    this.mix.connect(this.out);
  }
  volume(value) {
    this.out.gain.setTargetAtTime(value * 0.72, this.ctx.currentTime, 0.015);
  }
  tone(
    at,
    hz,
    sec,
    strength,
    wave = "sine",
    to = hz,
    pan = 0,
    attack = 0.008,
    deck = this.mix,
  ) {
    const c = this.ctx,
      v = c.createGain(),
      osc = c.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz, at);
    if (hz !== to)
      osc.frequency.exponentialRampToValueAtTime(to, at + sec * 0.8);
    v.gain.setValueAtTime(0.00001, at);
    v.gain.exponentialRampToValueAtTime(strength, at + attack);
    v.gain.exponentialRampToValueAtTime(0.00001, at + sec);
    osc.connect(v);
    if (pan && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = pan;
      v.connect(p);
      p.connect(deck);
    } else v.connect(deck);
    osc.start(at);
    osc.stop(at + sec + 0.01);
  }
  click(at, kind = "open") {
    if (kind === "back") {
      this.tone(at, 485, 0.13, 0.14, "triangle", 314);
      return;
    }
    this.tone(at, 626, 0.13, 0.115, "sine", 789);
    this.tone(at + 0.038, 939, 0.13, 0.069);
  }
  count(at, n) {
    if (n > 0) {
      this.tone(at, 440, 0.29, 0.19, "triangle", 440);
      this.tone(at, 880, 0.22, 0.07);
      return;
    }
    for (const [j, v] of [69, 76, 81].entries())
      this.tone(at + j * 0.046, note(v), 0.52, 0.115, "triangle");
  }
  gate(at, seat, pin) {
    const pan = seat ? 0.53 : -0.34;
    if (pin.type === "miss") {
      this.tone(at, 162, 0.275, 0.159, "triangle", 77, pan);
      this.tone(at, 110, 0.23, 0.069, "sine", 64, pan);
      return;
    }
    const key =
      [69, 71, 73, 76, 78, 81, 85, 88][
        Math.min(7, Math.floor((pin.chain - 1) / 2))
      ] - (seat ? 12 : 0);
    this.tone(at, note(key), 0.37, 0.14, "triangle", note(key), pan);
    this.tone(at, note(key + 12), 0.23, 0.047, "sine", note(key + 12), pan);
    if (pin.center || pin.type === "kite")
      this.tone(
        at + 0.053,
        note(key + 7),
        0.35,
        0.086,
        "sine",
        note(key + 7),
        pan,
      );
    if (pin.type === "kite") {
      this.tone(
        at + 0.105,
        note(key + 12),
        0.48,
        0.108,
        "triangle",
        note(key + 12),
        pan,
      );
      this.tone(
        at + 0.171,
        note(key + 16),
        0.48,
        0.062,
        "sine",
        note(key + 16),
        pan,
      );
    }
  }
  fanfare(at, win) {
    const chord = win ? [69, 73, 76, 81, 85, 88, 93] : [66, 69, 73, 76, 78];
    for (const [i, n] of chord.entries()) {
      const f = note(n);
      this.tone(
        at + i * 0.09,
        f,
        0.68,
        0.13,
        "triangle",
        f,
        ((i % 3) - 1) * 0.34,
      );
      if (i % 2 === 0)
        this.tone(at + i * 0.09, note(n - 24), 0.74, 0.145, "sine");
    }
  }
  beat(at, b) {
    // D / A / F#m / E over a 120 bpm grid. A new voice joins on each leg.
    const unit = b % 16;
    const root = [38, 33, 42, 40, 38, 37, 35, 40][Math.floor(b / 16) % 8];
    const leg = b < 56 ? 0 : b < 104 ? 1 : 2;
    if (b % 4 === 0 || (leg === 2 && unit === 14))
      this.tone(at, 135, 0.27, 0.165, "sine", 44, 0, 0.003);
    if (b % 4 === 2 || (leg === 2 && b % 8 === 7))
      this.tone(at, 384, 0.095, 0.055, "triangle", 155, 0.17, 0.003);
    if ([0, 3, 6, 8, 11, 14].includes(unit)) {
      const n = note(root + (unit === 6 || unit === 14 ? 12 : 0));
      this.tone(at, n, 0.32, 0.142, "triangle", n, 0, 0.012);
    }
    if (leg || b % 2 === 0) {
      const tone = [0, 7, 12, 19, 12, 7, 19, 16][b % 8];
      const f = note(
        root + 24 + tone - (tone === 16 && [42, 37, 35].includes(root) ? 1 : 0),
      );
      this.tone(
        at,
        f,
        leg === 2 ? 0.25 : 0.32,
        0.051,
        "sine",
        f,
        b % 2 ? -0.41 : 0.41,
        0.02,
      );
    }
    if (leg && b % 2 === 1)
      this.tone(at, 8110, 0.05, 0.027, "sine", 3610, 0.26, 0.001);
  }
}
export class Sound {
  constructor(prefs) {
    this.prefs = prefs;
    this.rack = null;
    this.unavailable = false;
    this.last = -1;
  }
  unlock() {
    if (!this.prefs.volume || this.unavailable) return;
    try {
      if (!this.rack)
        this.rack = new Rack(new AudioContext({ latencyHint: "interactive" }));
      if (this.rack.ctx.state === "suspended")
        this.rack.ctx.resume().catch(() => {});
      this.update();
    } catch {
      this.unavailable = true;
    }
  }
  update() {
    this.rack?.volume(this.prefs.volume / 100);
  }
  cue(what, ...args) {
    const r = this.rack;
    if (this.prefs.volume && r && r.ctx.state === "running")
      r[what](r.ctx.currentTime, ...args);
  }
  track(t) {
    if (t <= 0) {
      this.last = -1;
      return;
    }
    const i = Math.floor(t * 4);
    if (i === this.last) return;
    this.last = i;
    if (this.prefs.music && i < 144) this.cue("beat", i);
  }
}
