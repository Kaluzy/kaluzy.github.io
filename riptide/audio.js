// Decode once and reuse voices. The engine is a seamless four-second loop.
class Soundtrack {
  constructor(settings) {
    this.settings = settings;
    this.ctx = new AudioContext();
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 6;
    limiter.connect(this.ctx.destination);
    this.buses = {};
    for (const key of ["music", "engine", "effects"]) {
      const bus = this.ctx.createGain();
      bus.gain.value = 0;
      bus.connect(limiter);
      this.buses[key] = bus;
    }
    this.load("engines.wav")
      .then((buffer) => {
        this.bank = buffer;
        this.turbine = this.loop(buffer, "engine", 4);
      })
      .catch(() => (this.failed = true));
    this.load("ordnance.wav")
      .then((buffer) => (this.ordnance = buffer))
      .catch(() => (this.failed = true));
    this.stems = [];
    this.pressure = 0;
    this.musicStart = this.ctx.currentTime;
    for (const [i, file] of ["night.mp3", "siege.mp3"].entries()) {
      this.load(file)
        .then((buffer) => {
          const stem = this.ctx.createGain();
          stem.connect(this.buses.music);
          this.stems[i] = stem;
          const source = this.ctx.createBufferSource();
          source.buffer = buffer;
          source.loop = true;
          source.loopEnd = Math.min(51.2, buffer.duration);
          source.connect(stem);
          source.start(
            0,
            (this.ctx.currentTime - this.musicStart) % source.loopEnd,
          );
          this.blend();
        })
        .catch(() => (this.failed = true));
    }
    this.mix(false);
  }
  blend() {
    // Equal-power crossfade between two 75 BPM, sixteen-bar arrangements.
    const angle = (this.pressure * Math.PI) / 2;
    this.stems.forEach((g, i) => {
      const target =
        this.stems.filter(Boolean).length < 2
          ? 1
          : i
            ? Math.sin(angle)
            : Math.cos(angle);
      g.gain.setTargetAtTime(target, this.ctx.currentTime, 0.48);
    });
  }
  intensity(f) {
    const phase = f.boss
      ? 1
      : f.arrival - f.t < 4
        ? 0.68
        : f.warzone
          ? 0.24
          : 0;
    if (phase !== this.pressure) {
      this.pressure = phase;
      this.blend();
      if (phase === 0.68) this.play("incoming");
    }
    const danger = f.hp === 1;
    if (danger && !this.danger) this.play("danger");
    this.danger = danger;
  }
  async load(url) {
    const res = await fetch(url);
    if (!res.ok) throw Error("Audio unavailable");
    return this.ctx.decodeAudioData(await res.arrayBuffer());
  }
  loop(buffer, key, end) {
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopEnd = end;
    source.connect(this.buses[key]);
    source.start();
    return source;
  }
  mix(flying) {
    this.flying = flying;
    const s = this.settings;
    this.buses.music.gain.cancelScheduledValues(this.ctx.currentTime);
    for (const [key, bus] of Object.entries(this.buses)) {
      const vol = s.sound && (flying || key === "effects") ? s[key] : 0;
      bus.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.045);
    }
  }
  thrust(f) {
    if (!this.turbine) return;
    const speed = Math.min(1, Math.hypot(f.vx, f.vy) / 450);
    const power = 0.36 + speed * 0.42 - f.vy / 1800;
    const t = this.ctx.currentTime;
    this.turbine.playbackRate.setTargetAtTime(0.72 + power * 0.51, t, 0.16);
    this.buses.engine.gain.setTargetAtTime(
      this.settings.sound && this.flying ? this.settings.engine * power : 0,
      t,
      0.1,
    );
  }
  // A crossing aircraft rises in pitch on approach, then falls away.
  flyby(x) {
    if (!this.bank) return;
    const t = this.ctx.currentTime;
    if (t < (this.nextPass || 0)) return;
    this.nextPass = t + 1.3;
    const source = this.ctx.createBufferSource(),
      pan = this.ctx.createStereoPanner(),
      gain = this.ctx.createGain();
    source.buffer = this.bank;
    source.playbackRate.setValueAtTime(1.43, t);
    source.playbackRate.linearRampToValueAtTime(1.48, t + 0.27);
    source.playbackRate.exponentialRampToValueAtTime(0.78, t + 0.66);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.26, t + 0.31);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.16);
    pan.pan.setValueAtTime((x - 240) / 480, t);
    pan.pan.linearRampToValueAtTime(
      Math.max(-1, Math.min(1, (x - 240) / 195)),
      t + 0.95,
    );
    source.connect(gain).connect(pan).connect(this.buses.effects);
    source.start(t, 0.4, 1.55);
  }
  play(event, x = 240) {
    if (!this.settings.sound || !this.settings.effects) return;
    const now = this.ctx.currentTime;
    if (event === "explosion" || event === "eagles") {
      const key = event + "Limit";
      if (now < (this[key] || 0)) return;
      this[key] = now + (event === "eagles" ? 0.07 : 0.055);
    }
    if (event === "warning" || event === "danger" || event === "incoming") {
      const music = this.buses.music.gain;
      music.cancelScheduledValues(now);
      music.setTargetAtTime(this.settings.music * 0.42, now, 0.04);
      music.setTargetAtTime(this.settings.music, now + 0.48, 0.24);
    }
    if (event === "pass") return this.flyby(x);
    const sounds = {
      rail: [0, 1, 0.36],
      flak: [1, 1, 0.31],
      salvo: [2, 2, 0.51],
      warning: [4, 1.33, 0.36],
      cannon: [4 + Math.floor(Math.random() * 3), 0.46, 0.21],
      hit: [7, 1.86, 0.43],
      explosion: [9, 1.86, 0.34],
      missile: [11, 1.3, 0.42],
      shock: [13, 0.95, 0.52],
      launch: [11, 1.3, 0.58],
      nova: [13, 0.95, 0.68],
    };
    const entry = sounds[event];
    const ctx = this.ctx,
      t = ctx.currentTime;
    if (entry) {
      const special = ["rail", "flak", "salvo", "warning"].includes(event);
      const sample = special ? this.ordnance : this.bank;
      if (!sample) return;
      const source = ctx.createBufferSource(),
        gain = ctx.createGain(),
        pan = ctx.createStereoPanner();
      source.buffer = sample;
      source.playbackRate.value =
        event === "warning" ? 1 : 0.94 + Math.random() * 0.12;
      gain.gain.value = entry[2];
      pan.pan.value = Math.max(-0.7, Math.min(0.7, (x - 240) / 340));
      source.connect(gain).connect(pan).connect(this.buses.effects);
      source.start(t, entry[0], entry[1]);
      return;
    }
    const notes =
      {
        incoming: [110, 164.81, 220, 329.63],
        danger: [466, 233, 466, 233],
        ui: [392],
        eagles: [880, 1320],
        wolves: [587, 880, 1175],
        krakens: [294, 440, 587, 880],
        set: [440, 659, 880, 1318],
        beacon: [523, 523],
        rescue: [659, 784, 988],
        boost: [440, 660, 880],
        cloak: [660, 440, 330],
        clear: [293.66, 440, 523.25, 659.25],
        loss: [220, 164.81, 146.83],
      }[event] || [];
    notes.forEach((frequency, i) => {
      const o = ctx.createOscillator(),
        gain = ctx.createGain(),
        start = t + i * (event === "eagles" ? 0.045 : 0.11);
      o.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);
      o.connect(gain).connect(this.buses.effects);
      o.start(start);
      o.stop(start + 0.37);
    });
  }
}
