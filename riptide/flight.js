const missions = [
  ["Coral Strait", "Talon", 6, "sea", "none"],
  ["Frostline", "Warden", 7, "ice", "none"],
  ["Amber Gulf", "Helix", 8, "sea", "sepia(.65) saturate(1.7)"],
  ["Polar Night", "Eclipse", 9, "ice", "hue-rotate(47deg) brightness(.68)"],
  ["Black Current", "Titan", 10, "sea", "hue-rotate(32deg) brightness(.58)"],
  ["Rust Narrows", "Viper", 11, "canyon", "none", "401"],
  ["Glass Harbor", "Ghost", 11, "harbor", "none", "142"],
  ["Ember Run", "Furnace", 12, "caldera", "none", "503"],
  ["White Signal", "Borealis", 12, "ice", "contrast(1.13)", "254"],
  ["Iron Gate", "Bastion", 13, "canyon", "sepia(.4)", "4315"],
  ["Port Meridian", "Siren", 13, "harbor", "hue-rotate(30deg)", "614"],
  ["Ashfall", "Pyre", 14, "caldera", "brightness(.82)", "526"],
  ["Sunken Fleet", "Kraken", 14, "sea", "saturate(1.4)", "3624"],
  ["Cold Orbit", "Specter", 15, "ice", "hue-rotate(18deg)", "6425"],
  ["Red Horizon", "Chimera", 15, "canyon", "saturate(1.45)", "4563"],
  ["Neon Break", "Mirage", 16, "harbor", "hue-rotate(-50deg)", "7146"],
  ["Obsidian Bay", "Reaper", 16, "caldera", "contrast(1.3)", "7524"],
  ["Silent Divide", "Phantom", 17, "ice", "brightness(.74)", "6473"],
  ["Last Anchorage", "Leviathan", 17, "harbor", "saturate(1.4)", "57364"],
  ["Zero Hour", "Nemesis", 18, "caldera", "saturate(1.4)", "76453210"],
];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const { sin, cos, PI } = Math;
const contracts = [
  ["First signal", "rescued", 1, "pilot"],
  ["Wolf pack", "wolves", 2, "Wolves"],
  ["Hull breaker", "ships", 2, "ships"],
  ["Silent flight", "cloaks", 1, "Cloak"],
  ["Complete set", "sets", 1, "coin set"],
  ["Canyon patrol", "intercepts", 2, "interceptors"],
  ["Harbor evac", "rescued", 3, "pilots"],
  ["Afterburn", "novas", 2, "Novas"],
  ["Gold rush", "eagles", 20, "Eagles"],
  ["Blockade", "ships", 4, "ships"],
  ["Night watch", "wolves", 5, "Wolves"],
  ["Ember rescue", "rescued", 4, "pilots"],
  ["Deep salvage", "krakens", 3, "Krakens"],
  ["Pulse storm", "clearedShots", 15, "EMP clears"],
  ["Air superiority", "kills", 65, "kills"],
  ["Neon hunter", "intercepts", 4, "interceptors"],
  ["Hidden blade", "cloaks", 3, "Cloaks"],
  ["Polar rescue", "rescued", 5, "pilots"],
  ["Fleet hunter", "ships", 5, "ships"],
  ["Last lifeline", "rescued", 6, "pilots"],
];
const lifelines = [
  ["Coast Guard", 3, 5, 4.8, 0.55],
  ["Storm Patrol", 5, 7, 4.3, 0.68],
  ["Blackout", 7, 8, 3.9, 0.82],
];
class Flight {
  constructor(
    stage,
    tech,
    sound = () => {},
    weapon = "cannon",
    warzone = false,
    rescueMode = 0,
  ) {
    Object.assign(this, {
      stage,
      rescueMode,
      rafts: [],
      launched: 0,
      rescued: 0,
      intercepts: 0,
      ships: 0,
      clearedShots: 0,
      eagles: 0,
      wolves: 0,
      krakens: 0,
      sets: 0,
      cloaks: 0,
      novas: 0,
      tech,
      sound,
      weapon,
      warzone,
      shells: [],
      receipts: [],
      x: 240,
      y: 655,
      vx: 0,
      bank: 0,
      kick: 0,
      cloak: 0,
      nova: 0,
      hits: 0,
      chain: 0,
      lastKill: -10,
      peak: 0,
      vy: 0,
      t: 0,
      fire: 0,
      hp: 5 + tech[1],
      max: 5 + tech[1],
      immune: 0,
      pulse: 0,
      ring: 0,
      score: 0,
      coins: 0,
      kills: 0,
      wave: 0,
      gun: 1,
      shots: [],
      missiles: [],
      rearm: 1.4,
      blasts: [],
      red: [],
      enemies: [],
      particles: [],
      drops: [],
      done: false,
    });
    this.count = missions[stage][2];
    this.depth = Math.max(0, stage - 4);
    this.interval = 3.3 - this.depth * 0.038;
    this.arrival = this.count * this.interval + 4;
    this.contract = contracts[stage];
    this.holdTime = 0.55;
    this.raftCount = this.contract[1] === "rescued" ? this.contract[2] + 2 : 2;
    this.raftGap = (this.arrival - 10) / (this.raftCount - 1);
    if (rescueMode) {
      const [name, goal, total, gap, hold] = lifelines[rescueMode - 1];
      this.contract = [name, "rescued", goal, "pilots"];
      this.raftCount = total;
      this.raftGap = gap;
      this.holdTime = hold;
      this.arrival = 1.3 + (total - 1) * gap + 15;
      this.count = Math.ceil(this.arrival / this.interval);
    }
    this.bossHP = 112 + Math.min(4, stage) * 30 + this.depth * 12;
    this.route = missions[stage][5] || ["0", "1", "2", "3", "1230"][stage];
    this.escort = tech[4] || 0;
    this.supportFire = 0;
    this.beams = [];
    this.nextStrike = stage >= 10 ? 8 : Infinity;
  }
  // A fresh pair launches only when a visible target is ahead.
  seekers(dt) {
    this.rearm -= dt;
    const available = (e) => e.hp > 0 && e.y > 70 && e.y < this.y - 45;
    if (this.rearm <= 0 && this.enemies.some(available)) {
      this.rearm = 6;
      this.sound("missile", this.x);
      for (const side of [-1, 1]) {
        const targets = this.enemies
          .filter(available)
          .sort((a, b) => side * (b.x - a.x));
        this.missiles.push({
          x: this.x + side * 25,
          y: this.y,
          vx: side * 265,
          vy: -140,
          age: 0,
          target: targets[0],
          trail: [],
        });
      }
    }
    for (const m of this.missiles) {
      m.age += dt;
      if (m.target.hp <= 0 || m.target.y > 800)
        m.target = this.enemies.find(available);
      if (!m.target) {
        m.age = 3;
        continue;
      }
      let d = distance(m, m.target);
      if (d < m.target.r + 3) {
        m.target.hp -= m.target.big ? 5 : 3;
        this.burst(m, "#ffac45", 22);
        this.sound("explosion", m.x);
        m.age = 3;
        continue;
      }
      m.trail.push([m.x, m.y]);
      if (m.trail.length > 32) m.trail.shift();
      const k = 1 - Math.exp(-dt * 13);
      if (m.age > 0.14) {
        m.vx += (((m.target.x - m.x) * 650) / d - m.vx) * k;
        m.vy += (((m.target.y - m.y) * 650) / d - m.vy) * k;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
    }
    this.missiles = this.missiles.filter((m) => m.age < 2.6);
  }
  burst(o, color, n) {
    for (let i = 0; i < n; i++) {
      let a = i * 2.4,
        v = 50 + Math.random() * 215;
      this.particles.push({
        x: o.x,
        y: o.y,
        v: cos(a) * v,
        w: sin(a) * v,
        color,
        life: 0.18 + Math.random() * 0.32,
      });
    }
  }
  // Thrust is acceleration limited. Drag brings the jet to rest after release.
  steer(dt, dx, dy, target) {
    const tracking = !!target;
    if (tracking) {
      dx = (target.x - this.x) / 42;
      dy = (target.y - this.y) / 42;
    }
    const speed = (tracking ? 525 : 402) / Math.max(1, Math.hypot(dx, dy));
    const response = tracking ? 26 : 15;
    const ax = (dx * speed - this.vx) * response;
    const ay = (dy * speed - this.vy) * response;
    const force = Math.min(
      1,
      (tracking ? 6400 : 4750) / Math.max(1, Math.hypot(ax, ay)),
    );
    this.vx += ax * force * dt;
    this.vy += ay * force * dt;
    this.bank +=
      (this.vx / 640 + (ax * force) / 17500 - this.bank) *
      (1 - Math.exp(-dt * 14));
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.x < 25 || this.x > 455) this.vx = 0;
    if (this.y < 112 || this.y > 753) this.vy = 0;
    this.x = clamp(this.x, 25, 455);
    this.y = clamp(this.y, 112, 753);
    this.kick *= Math.exp(-dt * 28);
  }
  alien(type) {
    this.sound(type, this.x);
    this.burst(this, type === "nova" ? "#df7aff" : "#64fff2", 36);
    if (type === "cloak") {
      this.cloaks++;
      this.cloak = 5;
      return;
    }
    this.novas++;
    this.nova = 0.85;
    this.red = [];
    for (const e of this.enemies)
      if (e.y > 0 && e.y < 800) e.hp -= e.big ? 36 : 10;
  }
  get progress() {
    return this[this.contract[1]];
  }
  get objectiveMet() {
    return this.progress >= this.contract[2];
  }
  rescue(dt) {
    if (
      this.launched < this.raftCount &&
      this.t >= 1.3 + this.launched * this.raftGap &&
      !(this.rescueMode && this.objectiveMet)
    ) {
      const n = this.launched++;
      const base = [170, 313, 211, 133, 330, 245, 150, 285][
        (this.stage + n) % 8
      ];
      this.rafts.push({ base, x: base, y: 123, hold: 0, phase: n * 2 });
      this.sound("beacon", base);
    }
    for (const r of this.rafts) {
      r.y += dt * (this.rescueMode ? 68 + this.rescueMode * 6 : 72);
      r.x = r.base + 25 * sin(this.t * 1.4 + r.phase);
      r.link = distance(r, this) < 62;
      r.hold = clamp(r.hold + (r.link ? 1 : -1.6) * dt, 0, this.holdTime);
      if (r.hold >= this.holdTime) {
        this.rescued++;
        this.score += 750;
        r.safe = true;
        this.burst(r, "#70ffe4", 19);
        this.sound("rescue", r.x);
        this.receipts.push({ x: r.x, y: r.y, t: this.t, value: "PILOT SAFE" });
      }
    }
    this.rafts = this.rafts.filter((r) => !r.safe && r.y < 792);
    if (this.rescueMode && this.objectiveMet) {
      this.rafts = [];
      if (!this.exit) {
        this.exit = { x: this.x < 240 ? 356 : 124, y: 175 };
        this.sound("incoming");
      }
      this.extracted = distance(this, this.exit) < 50;
    }
  }
  collect(d) {
    const key =
      d.value === 25 ? "krakens" : d.value === 10 ? "wolves" : "eagles";
    this[key]++;
    this.coins += d.value;
    const complete =
      Math.min(this.eagles, this.wolves, this.krakens) > this.sets;
    if (complete) this.sets++;
    this.receipts.push({
      x: d.x,
      y: d.y,
      t: this.t,
      value: complete ? "SET +50" : d.value,
    });
    this.sound(complete ? "set" : key, this.x);
  }
  payout(first) {
    const trios = this.sets * 50,
      pilots = this.rescued * 30,
      objective = this.won && this.objectiveMet ? 100 : 0;
    const bonus = trios + pilots + objective;

    const bounty = Math.floor(this.score / 1000) * (this.warzone ? 8 : 5);
    const clear = this.won ? (first ? 100 : 40) + this.stage * 10 : 0;
    const flawless = this.won && !this.hits ? 50 : 0;
    return {
      bounty,
      clear,
      flawless,
      trios,
      pilots,
      objective,
      bonus,
      total: this.coins + bounty + clear + flawless + bonus,
    };
  }
  emp() {
    if (this.pulse > 0 || this.done) return;
    this.clearedShots += this.red.length;
    this.pulse = 14 - this.tech[3] * 2;
    this.ring = 0.65;
    this.immune = Math.max(this.immune, 1.3);
    this.red = [];
    this.sound("shock", this.x);
    for (let e of this.enemies) if (e.y > 0) e.hp -= e.big ? 14 : 4;
  }
  damage() {
    if (this.immune > 0 || this.cloak > 0) return;
    this.hits++;
    this.chain = 0;
    this.kick = 4;
    this.vy += 70;
    this.immune = 1.55;
    this.hp--;
    this.burst(this, "#ff8133", 30);
    this.sound("hit", this.x);
  }
  spawn() {
    const pattern = (this.wave + this.stage) % 4;
    for (let i = 0; i < 5; i++) {
      let heavy = pattern === 2 && i % 2 === 0;
      let base = 64 + i * 88;
      this.enemies.push({
        base,
        x: base,
        y: -40 - [Math.abs(i - 2) * 48, i * 45, 0, (4 - i) * 45][pattern],
        hp: heavy ? 6 : 2,
        r: heavy ? 26 : 19,
        speed:
          (heavy ? 85 : 124) + Math.min(4, this.stage) * 8 + this.depth * 2.2,
        reload: 1.2 + i * 0.35,
        heavy,
        pattern,
      });
    }
    if (this.wave % (this.warzone ? 2 : 3) === 1) {
      const x = this.wave % 4 === 1 ? 176 : 304;
      const hp = 17 + this.stage * 2;
      this.enemies.push({
        naval: true,
        heavy: true,
        base: x,
        x,
        y: -98,
        r: 26,
        hp,
        max: hp,
        speed: 96,
        reload: 2.05,
      });
    }
    if (this.stage >= 5 && this.wave % 3 === 2) {
      const left = this.wave % 2 === 0;
      this.enemies.push({
        base: left ? 25 : 455,
        x: left ? 25 : 455,
        y: -110,
        r: 21,
        hp: 3,
        speed: 165 + this.depth * 2,
        reload: 1.55,
        interceptor: true,
        pattern: 1,
      });
    }
    this.wave++;
  }
  volley(e) {
    if (e.naval) {
      this.bombard(this.x, this.y);
      e.reload = 2.35;
      return;
    }
    let aim = Math.atan2(this.y - e.y, this.x - e.x);
    const shoot = (a, s) =>
      this.red.push({
        x: e.x,
        y: e.y,
        v: cos(a) * s * (this.warzone ? 1.22 : 1),
        w: sin(a) * s * (this.warzone ? 1.22 : 1),
      });
    if (!e.big) {
      shoot(aim, 155 + Math.min(4, this.stage) * 12 + this.depth * 2.5);
      if (e.heavy) for (let d of [-1, 1]) shoot(aim + 0.32 * d, 155);
      e.reload = (this.warzone ? 1.95 : 3.1) - this.depth * 0.036;
      return;
    }
    let rage = e.hp < e.max / 2;
    e.round++;
    if (this.warzone && e.round % 3 === 1) this.bombard(this.x, this.y);
    const style = Number(this.route[(e.round - 1) % this.route.length]);
    if (this.stage === 19 && e.hp < e.max / 3 && e.round % 3 === 0)
      this.strike(this.x);
    // Split fans, rotating spirals, fixed strike lanes, and staggered crossfire.
    if (style === 4) {
      for (const side of [-1, 1])
        for (let i = 0; i < 4; i++)
          shoot(aim + side * (0.09 + i * 0.22), 198 + i * 9);
    }
    if (style === 5) {
      for (let i = 0; i < 12; i++)
        for (let layer = 0; layer < 2; layer++)
          shoot((i * PI) / 6 + e.round * 0.31 + layer * 0.21, 155 + layer * 67);
    }
    if (style === 6) {
      this.strike(this.x);
      for (let i = -3; i <= 3; i++) shoot(aim + i * 0.33, 184);
    }
    if (style === 7) {
      for (let i = -3; i <= 3; i++)
        for (const dir of [-1, 1])
          shoot(PI / 2 + i * 0.29 + 0.135 * dir, dir > 0 ? 239 : 161);
      this.bombard(this.x, this.y);
    }

    if (style === 0) for (let i = -2; i <= 2; i++) shoot(aim + i * 0.29, 192);
    if (style === 1)
      for (let i = -4; i <= 4; i++)
        shoot(PI / 2 + i * 0.25 + 0.12 * sin(e.round), 180);
    if (style === 2)
      for (let i = 0; i < 15; i++)
        shoot((i * PI * 2) / 15 + e.round * 0.25, 188);
    if (style === 3)
      for (let i of [-1, 0, 1])
        for (let s of [166, 230]) shoot(aim + i * 0.38, s);
    if (rage && style !== 0) shoot(aim, 211);
    e.reload =
      (rage ? 0.87 : 1.24) -
      Math.min(4, this.stage) * 0.045 -
      this.depth * 0.011;
  }
  strike(x) {
    this.beams.push({ x: clamp(x, 35, 445), delay: 1.35 });
    this.sound("warning", x);
  }
  support(dt) {
    for (const beam of this.beams) {
      if (beam.delay > 0 && beam.delay <= dt) this.sound("rail", beam.x);
      beam.delay -= dt;
      if (beam.delay <= 0 && Math.abs(this.x - beam.x) < 25) this.damage();
    }
    this.beams = this.beams.filter((b) => b.delay > -0.32);
    if (this.t >= this.nextStrike && !this.boss) {
      this.strike(this.x);
      if (this.stage >= 15)
        this.strike(this.x < 240 ? this.x + 145 : this.x - 145);
      this.nextStrike += 12 - this.depth * 0.3;
    }
    if (!this.escort) return;
    this.supportFire -= dt;
    if (this.supportFire > 0) return;
    this.supportFire = 0.65 - 0.1 * this.escort;
    for (const side of [-1, 1]) {
      const x = clamp(this.x + side * 46, 12, 468);
      const foe = this.enemies
        .filter((e) => e.y < this.y && e.y > 0)
        .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
      if (foe)
        this.shots.push({
          x,
          y: this.y + 18,
          v: clamp(((foe.x - x) * 775) / (this.y + 18 - foe.y), -365, 365),
          drone: true,
        });
    }
  }
  firePrimary() {
    const cycle = 0.15 - 0.016 * this.tech[0];
    this.sound(this.weapon, this.x);
    if (this.weapon === "rail") {
      this.fire += cycle * 3.2;
      this.kick = 4;
      this.shots.push({
        x: this.x,
        y: this.y - 26,
        v: 0,
        speed: 1500,
        rail: true,
        damage: 7 + 2 * (this.gun - 1),
        hits: new Set(),
      });
    } else if (this.weapon === "flak") {
      this.fire += cycle * 2.2;
      this.kick = 2.7;
      for (let i = -1; i <= 1; i++)
        this.shots.push({
          x: this.x + i * 15,
          y: this.y - 20,
          v: i * 165,
          speed: 650,
          flak: true,
          damage: 2,
        });
    } else {
      this.fire += cycle;
      this.kick = 1.6;
      for (const i of [-1, 1]) {
        this.shots.push({ x: this.x + i * 10, y: this.y - 18, v: 0 });
        if (this.gun >= 2)
          this.shots.push({ x: this.x + i * 19, y: this.y, v: i * 115 });
      }
      if (this.gun === 3) this.shots.push({ x: this.x, y: this.y - 24, v: 0 });
    }
  }
  impact(b, e) {
    if (b.used || b.hits?.has(e)) return;
    const contact = e.naval
      ? Math.hypot(b.x - e.x, Math.max(0, Math.abs(b.y - e.y) - 63))
      : distance(b, e);
    if (contact > e.r + 4) return;
    if (b.rail) b.hits.add(e);
    else b.used = true;
    // Only the central penetrator gets the boss bonus. Wing shells retain splash damage.
    e.hp -= b.flak && b.v === 0 && e.big ? 4 + this.gun : b.damage || 1;
    this.burst(b, "#ffdc94", b.rail ? 11 : 3);
    if (b.flak) {
      this.blasts.push({ x: b.x, y: b.y, t: this.t, r: 12 });
      for (const nearby of this.enemies)
        if (nearby !== e && distance(nearby, b) < 72 + this.gun * 15)
          nearby.hp -= this.gun;
    }
  }
  bombard(x, y) {
    this.shells.push({ x, y, delay: 1.32 });
    this.sound("warning", x);
  }
  artillery(dt) {
    for (const shell of this.shells) {
      shell.delay -= dt;
      if (shell.delay > 0) continue;
      this.blasts.push({ ...shell, t: this.t, r: 43 });
      this.sound("salvo", shell.x);
      this.burst(shell, "#ff9852", 32);
      if (distance(this, shell) < 52) this.damage();
    }
    this.shells = this.shells.filter((s) => s.delay > 0);
  }
  tick(dt, dx = 0, dy = 0, target = null) {
    if (this.done) return;
    this.t += dt;
    this.immune -= dt;
    this.fire -= dt;
    this.pulse -= dt;
    this.ring -= dt;
    this.cloak -= dt;
    this.nova -= dt;
    this.steer(dt, dx, dy, target);
    if (this.t - this.lastKill > 2.25) this.chain = 0;
    this.artillery(dt);
    this.support(dt);
    if (this.fire <= 0) this.firePrimary();
    if (this.wave < this.count && this.t > this.wave * this.interval)
      this.spawn();
    this.rescue(dt);
    if (!this.rescueMode && this.t >= this.arrival && !this.boss) {
      const max = this.bossHP;
      this.boss = {
        x: 240,
        y: -80,
        hp: max,
        max,
        big: true,
        r: 61,
        reload: 2.5,
        round: 0,
      };
      this.enemies.push(this.boss);
    }
    this.seekers(dt);
    this.blasts = this.blasts.filter((b) => this.t - b.t < 0.75);
    for (let b of this.shots) {
      b.y -= dt * (b.speed || 775);
      b.x += dt * b.v;
    }
    for (let e of this.enemies) {
      if (e.big) {
        e.x =
          240 +
          130 *
            sin(
              (this.t - this.arrival) *
                (1.05 + 0.12 * Math.min(4, this.stage) + this.depth * 0.019),
            );
        e.y = Math.min(183 + 20 * sin(this.t * 2), e.y + dt * 112);
      } else {
        if (!e.naval && !e.passed && e.y > this.y - 75) {
          e.passed = true;
          this.sound("pass", e.x);
        }
        e.y += dt * e.speed;
        e.x =
          e.base +
          (e.naval ? 0 : 39) * sin(this.t * 2 + (e.pattern === 1 ? 0 : e.base));
      }
      if (e.interceptor)
        e.x =
          e.base +
          (e.base < 240 ? 1 : -1) *
            410 *
            Math.sin((Math.max(0, e.y) * PI) / 850);
      for (const b of this.shots) this.impact(b, e);
      if (e.hp <= 0) {
        this.kills++;
        if (e.naval) this.ships++;
        if (e.interceptor) this.intercepts++;
        this.blasts.push({ x: e.x, y: e.y, t: this.t, r: e.r });
        this.chain = Math.min(5, this.chain + 1);
        this.peak = Math.max(this.peak, this.chain);
        this.lastKill = this.t;
        this.score += e.big
          ? 5000
          : (e.naval ? 800 : e.heavy ? 300 : 150) * this.chain;
        this.burst(e, "#ffa53e", 34);
        this.sound("explosion", e.x);
        if (!e.big) {
          this.drops.push({
            x: e.x,
            y: e.y,
            type: "coin",
            value: e.naval ? 25 : e.heavy ? 10 : 5,
          });
          if (this.kills % 12 === 7)
            this.drops.push({
              x: e.x,
              y: e.y - 40,
              type: this.kills % 24 === 7 ? "cloak" : "nova",
              alien: true,
            });
          if (this.kills % 5 === 0)
            this.drops.push({
              x: e.x,
              y: e.y - 44,
              type:
                this.kills % 15 === 0 || this.gun === 3 ? "repair" : "power",
            });
        }
        continue;
      }
      if (this.cloak > 0)
        e.reload = Math.max(e.reload, 0.25 + ((e.base || 0) % 7) * 0.09);
      else e.reload -= dt;
      if (e.reload <= 0 && e.y > 30 && e.y < this.y - 30) this.volley(e);
      if (!e.naval && distance(this, e) < e.r + 10) this.damage();
    }
    for (let b of this.red) {
      b.x += dt * b.v;
      b.y += dt * b.w;
      if (distance(this, b) < 15) {
        this.damage();
        b.used = true;
      }
    }
    for (let d of this.drops) {
      let dist = distance(this, d);
      if (dist < (d.alien ? 155 : 105) + this.tech[2] * 55) d.pull = true;
      if (d.pull) {
        let f = Math.min(1, (dt * 650) / Math.max(dist, 1));
        d.x += (this.x - d.x) * f;
        d.y += (this.y - d.y) * f;
      } else d.y += dt * 168;
      if (distance(this, d) < 32) {
        d.used = true;
        if (d.alien) this.alien(d.type);
        else if (d.type === "coin") {
          this.collect(d);
        } else {
          if (d.type === "repair") this.hp = Math.min(this.max, this.hp + 1);
          else this.gun = Math.min(3, this.gun + 1);
          this.sound("boost", this.x);
        }
        this.burst(d, d.type === "coin" ? "#ffde73" : "cyan", 8);
      }
    }
    for (let p of this.particles) {
      p.life -= dt;
      p.x += p.v * dt;
      p.y += p.w * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.shots = this.shots.filter((b) => !b.used && b.y > 0);
    this.enemies = this.enemies.filter((e) => e.hp > 0 && e.y < 880);
    this.red = this.red.filter(
      (b) => !b.used && b.x > -10 && b.x < 490 && b.y > -10 && b.y < 810,
    );
    this.receipts = this.receipts.filter((r) => this.t - r.t < 0.66);
    this.drops = this.drops.filter((d) => !d.used && d.y < 835);
    this.won =
      this.hp > 0 && (this.rescueMode ? !!this.extracted : this.boss?.hp <= 0);
    this.timedOut = !!this.rescueMode && !this.won && this.t >= this.arrival;
    this.done = this.hp <= 0 || this.won || this.timedOut;
  }
}
if (typeof module !== "undefined")
  module.exports = { Flight, missions, contracts, lifelines };
