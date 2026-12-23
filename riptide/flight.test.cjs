const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Flight, missions } = require("./flight");
for (const warzone of [false, true])
  for (const weapon of ["cannon", "flak", "rail"])
    for (let stage = 0; stage < missions.length; stage++) {
      test(
        [
          missions[stage][0],
          weapon,
          warzone ? "Warzone" : "Standard",
          stage < 5 ? "stock" : "upgraded",
        ].join(" "),
        () => {
          const f = new Flight(
            stage,
            stage < 5 ? [0, 0, 0, 0] : [3, 3, 3, 3, 3],
            undefined,
            weapon,
            warzone,
          );
          let aim = 240;
          for (let frame = 0; frame < 120 * 120 && !f.done; frame++) {
            if (frame % 18 === 0) {
              let enemy = f.boss || f.enemies.find((e) => e.y > 0 && e.y < 590);
              if (enemy) aim = enemy.x;
              for (const b of f.beams)
                if (b.delay < 0.42 && Math.abs(aim - b.x) < 50)
                  aim = b.x + (b.x > 240 ? -78 : 78);
              if (f.red.some((b) => Math.hypot(b.x - f.x, b.y - f.y) < 85))
                f.emp();
            }
            f.tick(1 / 120, 0, 0, { x: aim, y: 680 });
          }
          console.log({
            stage,
            hp: f.hp,
            coins: f.coins,
            time: Math.round(f.t),
            kills: f.kills,
          });
          assert.equal(f.won, true);
          assert.equal(f.wave, f.count);
          assert.ok(f.coins > 0);
        },
      );
    }
test("stationary pilots can lose and cannot keep collecting", () => {
  let f = new Flight(4, [0, 0, 0, 0]);
  for (let i = 0; i < 14400; i++) f.tick(1 / 120);
  assert.equal(f.hp, 0);
  let t = f.t;
  f.tick(1 / 120);
  assert.equal(f.t, t);
});
test("pulse clears bullets once and obeys upgraded cooldown", () => {
  const f = new Flight(0, [0, 0, 0, 3]);
  f.red.push({});
  f.emp();
  assert.equal(f.red.length, 0);
  assert.equal(f.pulse, 8);
  f.red.push({});
  f.emp();
  assert.equal(f.red.length, 1);
});
test("magnet collects once and repairs cannot exceed hull limit", () => {
  const f = new Flight(0, [0, 2, 3, 0]);
  f.wave = f.count; // Isolate these pickups from enemy drops.
  f.drops.push(
    { x: 40, y: 655, type: "coin", value: 10 },
    { x: 240, y: 655, type: "repair" },
  );
  for (let i = 0; i < 120; i++) f.tick(1 / 120);
  assert.equal(f.hp, 7);
  assert.equal(f.coins, 10);
  assert.equal(f.drops.length, 0);
});
test("a diagonal input stays in bounds", () => {
  const f = new Flight(0, [0, 0, 0, 0]);
  for (let i = 0; i < 240; i++) f.tick(1 / 120, 1, -1);
  assert.equal(f.x, 455);
  assert.ok(f.y >= 112);
});
test("seekers split across targets and rearm after six seconds", () => {
  const f = new Flight(0, [0, 0, 0, 0]);
  f.enemies = [
    { x: 90, y: 190, r: 20, hp: 2 },
    { x: 390, y: 190, r: 20, hp: 2 },
  ];
  f.rearm = 0;
  f.seekers(1 / 120);
  assert.equal(f.missiles.length, 2);
  assert.notEqual(f.missiles[0].target, f.missiles[1].target);
  for (let i = 0; i < 240; i++) f.seekers(1 / 120);
  assert.ok(f.enemies.every((e) => e.hp <= 0));
  assert.equal(f.missiles.length, 0);
  f.enemies[0].hp = 2;
  for (let i = 0; i < 481; i++) f.seekers(1 / 120);
  assert.equal(f.missiles.length, 2);
});
test("banking builds under thrust and momentum decays on release", () => {
  const f = new Flight(0, [0, 0, 0, 0]);
  f.steer(1 / 120, 1, 0);
  assert.ok(f.vx > 0 && f.vx < 50);
  for (let i = 0; i < 18; i++) f.steer(1 / 120, 1, 0);
  const x = f.x;
  assert.ok(f.bank > 0);
  for (let i = 0; i < 120; i++) f.steer(1 / 120, 0, 0);
  assert.ok(f.x > x && f.x < x + 40);
  assert.ok(Math.abs(f.vx) < 0.01);
});
test("cloak cancels incoming damage and suppresses targeting for five seconds", () => {
  const f = new Flight(0, [0, 0, 0, 0]);
  f.drops.push({ x: f.x, y: f.y, type: "cloak", alien: true });
  f.tick(1 / 120);
  f.damage();
  assert.equal(f.hp, 5);
  for (let i = 0; i < 599; i++) f.tick(1 / 120);
  assert.equal(f.red.length, 0);
  f.tick(1 / 120);
  f.tick(1 / 120);
  f.damage();
  assert.equal(f.hp, 4);
});
test("Nova clears fire and damages only visible enemies independently of EMP", () => {
  const f = new Flight(0, [0, 0, 0, 0]);
  f.red.push({});
  f.enemies.push(
    { y: 100, hp: 6 },
    { y: -40, hp: 2 },
    { y: 183, big: true, hp: 100 },
  );
  f.alien("nova");
  assert.equal(f.red.length, 0);
  assert.deepEqual(
    f.enemies.map((e) => e.hp),
    [-4, 2, 64],
  );
  assert.equal(f.pulse, 0);
});
test("credit payout accounts for score and flawless bonus, no double first clear", () => {
  const f = new Flight(0, [0, 0, 0, 0]);
  Object.assign(f, { coins: 55, score: 3999, won: true });
  assert.equal(f.payout(true).total, 220);
  assert.equal(f.payout(false).total, 160);
  f.damage();
  assert.equal(f.payout(false).total, 110);
  f.won = false;
  assert.equal(f.payout(false).total, 70);
});
test("rail penetrates two targets without repeatedly hitting either", () => {
  const f = new Flight(0, [0, 0, 0, 0], () => {}, "rail");
  f.firePrimary();
  const b = f.shots[0];
  const targets = [
    { x: b.x, y: b.y, r: 19, hp: 10 },
    { x: b.x, y: b.y - 12, r: 19, hp: 10 },
  ];
  for (const e of targets) {
    f.impact(b, e);
    f.impact(b, e);
  }
  assert.deepEqual(
    targets.map((e) => e.hp),
    [3, 3],
  );
});
test("flak damages nearby enemies but leaves distant targets intact", () => {
  const f = new Flight(0, [0, 0, 0, 0], () => {}, "flak");
  f.firePrimary();
  const b = f.shots[1];
  f.enemies = [0, 55, 180].map((dx) => ({ x: b.x + dx, y: b.y, hp: 6, r: 20 }));
  f.impact(b, f.enemies[0]);
  assert.deepEqual(
    f.enemies.map((e) => e.hp),
    [4, 5, 6],
  );
});
test("artillery locks a location before impact and can be dodged", () => {
  for (const dodge of [true, false]) {
    const f = new Flight(0, [0, 0, 0, 0]);
    f.bombard(f.x, f.y);
    f.artillery(1);
    assert.equal(f.hp, 5);
    if (dodge) f.x += 90;
    f.artillery(0.33);
    assert.equal(f.hp, dodge ? 5 : 4);
    assert.equal(f.shells.length, 0);
  }
});
test("warzone adds ships, higher bullet speeds and higher credit rewards", () => {
  const runs = [false, true].map((mode) => {
    const f = new Flight(0, [0, 0, 0, 0], () => {}, "cannon", mode);
    for (let i = 0; i < 6; i++) f.spawn();
    f.volley(f.enemies[0]);
    f.score = 1000;
    return f;
  });
  assert.deepEqual(
    runs.map((f) => f.enemies.filter((e) => e.naval).length),
    [2, 3],
  );
  assert.ok(runs[1].red[0].w > runs[0].red[0].w);
  assert.deepEqual(
    runs.map((f) => f.payout(false).bounty),
    [5, 8],
  );
});
test("campaign difficulty increases and every boss has valid attacks", () => {
  assert.equal(missions.length, 20);
  let prev;
  for (let i = 0; i < missions.length; i++) {
    const f = new Flight(i, [0, 0, 0, 0]);
    if (prev) {
      assert.ok(f.bossHP > prev.bossHP);
      assert.ok(f.count >= prev.count && f.interval <= prev.interval);
    }
    const boss = { big: true, x: 240, y: 170, round: 0, hp: 100, max: 100 };
    for (let n = 0; n < f.route.length; n++) {
      f.red = [];
      f.volley(boss);
      assert.ok(f.red.length > 0 && boss.reload >= 0.5);
    }
    prev = f;
  }
});
test("beam lanes telegraph, strike and expire", () => {
  let f = new Flight(10, [0, 0, 0, 0]);
  f.strike(f.x);
  f.support(1);
  assert.equal(f.hp, 5);
  f.support(0.36);
  assert.equal(f.hp, 4);
  f.support(0.4);
  assert.equal(f.beams.length, 0);
});
test("all missions in sequence with upgrades funded by previous clears", () => {
  const tech = [0, 0, 0, 0, 0];
  let credits = 0;
  for (let stage = 0; stage < missions.length; stage++) {
    const f = new Flight(stage, tech, undefined, "cannon", false);
    let aim = 240;
    for (let frame = 0; frame < 120 * 120 && !f.done; frame++) {
      if (frame % 18 === 0) {
        const e = f.boss || f.enemies.find((e) => e.y > 0 && e.y < 590);
        if (e) aim = e.x;
        for (const b of f.beams)
          if (b.delay < 0.42 && Math.abs(aim - b.x) < 50)
            aim = b.x + (b.x > 240 ? -78 : 78);
        if (f.red.some((b) => Math.hypot(b.x - f.x, b.y - f.y) < 85)) f.emp();
      }
      f.tick(1 / 120, 0, 0, { x: aim, y: 680 });
    }
    assert.ok(f.won, "mission " + (stage + 1));
    credits += f.payout(true).total;
    for (const i of [0, 1, 2, 3, 4]) {
      const cost = (i === 4 ? [320, 550, 850] : [90, 180, 300])[tech[i]];
      if (cost <= credits) {
        credits -= cost;
        tech[i]++;
      }
    }
  }
});
for (let mode = 1; mode <= 3; mode++) {
  test(
    "Lifeline " + mode + " requires extraction after the final pickup",
    () => {
      const f = new Flight(0, [0, 0, 0, 0], undefined, "cannon", false, mode);
      while (!f.done && f.t < 60) {
        const target = f.exit || f.rafts[0] || { x: 240, y: 580 };
        if (f.red.some((b) => Math.hypot(f.x - b.x, f.y - b.y) < 85)) f.emp();
        if (f.exit) assert.ok(f.objectiveMet);
        f.tick(1 / 120, 0, 0, target);
      }
      assert.ok(f.extracted && f.won);
      assert.equal(f.rescued, mode * 2 + 1);
      assert.equal(f.payout(true).pilots, f.rescued * 30);
      assert.equal(f.payout(true).objective, 100);
      assert.ok(!f.boss);
    },
  );
}
test("missing the rescue window cannot award a clear", () => {
  const f = new Flight(0, [0, 0, 0, 0], undefined, "rail", false, 1);
  f.t = f.arrival - 0.001;
  f.tick(1 / 120);
  assert.ok(f.timedOut && f.done && !f.won);
  assert.equal(f.payout(true).clear, 0);
});
test("partial pickup decays outside the rescue radius", () => {
  const f = new Flight(0, [0, 0, 0, 0]);
  f.t = 2;
  f.rescue(0);
  const r = f.rafts[0];
  f.x = r.x;
  f.y = r.y;
  f.rescue(0.2);
  assert.ok(r.hold > 0);
  f.y = 700;
  f.rescue(0.25);
  assert.equal(r.hold, 0);
  assert.equal(f.rescued, 0);
});
test("sets consume one of each coin per bonus", () => {
  const f = new Flight(0, [0, 0, 0, 0]);
  for (const value of [5, 5, 10, 25, 25]) f.collect({ x: 240, y: 200, value });
  assert.equal(f.sets, 1);
  assert.equal(f.payout(false).total, 120);
  f.collect({ x: 240, y: 200, value: 10 });
  assert.equal(f.payout(false).total, 180);
});
test("each campaign mission has a distinct bonus with a valid counter", () => {
  const names = new Set();
  for (let i = 0; i < missions.length; i++) {
    const f = new Flight(i, [0, 0, 0, 0]);
    names.add(f.contract[0]);
    assert.equal(f.progress, 0);
    assert.ok(!f.objectiveMet);
    if (f.contract[1] === "rescued") assert.ok(f.raftCount >= f.contract[2]);
  }
  assert.equal(names.size, 20);
});
