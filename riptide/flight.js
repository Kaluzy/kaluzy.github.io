const missions = [
  ["Coral Strait", "Talon", 6, "sea", "none"],
  ["Frostline", "Warden", 7, "ice", "none"],
  ["Amber Gulf", "Helix", 8, "sea", "sepia(.65) saturate(1.7)"],
  ["Polar Night", "Eclipse", 9, "ice", "hue-rotate(47deg) brightness(.68)"],
  ["Black Current", "Titan", 10, "sea", "hue-rotate(32deg) brightness(.58)"],
];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const { sin, cos, PI } = Math;
class Flight {
  constructor(
    stage,
    tech,
    sound = () => {},
    weapon = "cannon",
    warzone = false,
  ) {
    Object.assign(this, {
      stage,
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
    this.arrival = this.count * 3.3 + 4;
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
      this.cloak = 5;
      return;
    }
    this.nova = 0.85;
    this.red = [];
    for (const e of this.enemies)
      if (e.y > 0 && e.y < 800) e.hp -= e.big ? 36 : 10;
  }
  payout(first) {
    const bounty = Math.floor(this.score / 1000) * (this.warzone ? 8 : 5);
    const clear = this.won ? (first ? 100 : 40) + this.stage * 10 : 0;
    const flawless = this.won && !this.hits ? 50 : 0;
    return {
      bounty,
      clear,
      flawless,
      total: this.coins + bounty + clear + flawless,
    };
  }
  emp() {
    if (this.pulse > 0 || this.done) return;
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
        speed: (heavy ? 85 : 124) + this.stage * 8,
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
      shoot(aim, 155 + this.stage * 12);
      if (e.heavy) for (let d of [-1, 1]) shoot(aim + 0.32 * d, 155);
      e.reload = this.warzone ? 1.95 : 3.1;
      return;
    }
    let rage = e.hp < e.max / 2;
    e.round++;
    if (this.warzone && e.round % 3 === 1) this.bombard(this.x, this.y);
    let style = this.stage === 4 ? e.round % 4 : this.stage;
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
    e.reload = (rage ? 0.87 : 1.24) - this.stage * 0.045;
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
    if (this.fire <= 0) this.firePrimary();
    if (this.wave < this.count && this.t > this.wave * 3.3) this.spawn();
    if (this.t >= this.arrival && !this.boss) {
      const max = 112 + this.stage * 30;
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
          240 + 130 * sin((this.t - this.arrival) * (1.05 + 0.12 * this.stage));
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
      for (const b of this.shots) this.impact(b, e);
      if (e.hp <= 0) {
        this.kills++;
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
          this.coins += d.value;
          this.receipts.push({ x: d.x, y: d.y, t: this.t, value: d.value });
          this.sound("coin", this.x);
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
    this.won = this.hp > 0 && this.boss?.hp <= 0;
    this.done = this.hp <= 0 || this.won;
  }
}
if (typeof module !== "undefined") module.exports = { Flight, missions };
