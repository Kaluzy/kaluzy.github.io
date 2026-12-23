const $ = (selector) => document.querySelector(selector);
const dialog = $("dialog"),
  canvas = $("canvas"),
  c = canvas.getContext("2d"),
  jet = $("#hero img");
c.scale(2, 2);
const skins = ["Solar", "Lagoon", "Orchid", "Venom", "Crimson", "Gold"];
const filters = [
  "none",
  "hue-rotate(160deg)",
  "hue-rotate(255deg)",
  "hue-rotate(80deg)",
  "hue-rotate(-31deg) saturate(1.7)",
  "sepia(.78) saturate(2)",
];
const systems = [
  "Twin cannons",
  "Hull plating",
  "Coin magnet",
  "EMP capacitor",
];
const save = {
  coins: 0,
  tech: [0, 0, 0, 0],
  skin: 0,
  owned: [0],
  cleared: 0,
  best: [0, 0, 0, 0, 0],
  yards: 0,
  sound: true,
  sensitivity: 1.2,
};
try {
  save.legacy = Number(localStorage.riptide) || 0;
  Object.assign(save, JSON.parse(localStorage.riptide2 || "{}"));
} catch {}
function persist() {
  try {
    localStorage.riptide2 = JSON.stringify(save);
  } catch {
    $("#notice").textContent = "Storage unavailable · Session only";
  }
}
let raf,
  audio,
  on = save.sound,
  stage = Math.min(4, save.cleared),
  flight,
  paused,
  last,
  acc = 0,
  terrain,
  ship,
  keys = {},
  pointer,
  target;
function tone(freq, duration = 0.1, volume = 0.04, end = freq) {
  if (!on || !audio) return;
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime;
  o.type = "triangle";
  o.frequency.value = freq;
  o.frequency.exponentialRampToValueAtTime(end, t + duration);
  g.gain.value = volume;
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(t + duration);
}
function hub() {
  const [name, , , file, filter] = missions[stage];
  $("#terrain").style.backgroundImage = "url(" + file + ".webp)";
  $("#terrain").style.filter = filter;
  jet.style.filter =
    filters[save.skin] + " drop-shadow(10px 32px 12px #00162890)";
  if (!save.skin) jet.style.filter = "drop-shadow(10px 32px 12px #00162890)";
  $("#progress").textContent = save.cleared + " OF 5 CLEARED";
  $("#airframe").textContent = "VX-7 / " + skins[save.skin].toUpperCase();
  $("#route").textContent = "0" + (stage + 1) + "   /   " + name + "    ›";
  $("#wallet").textContent = "◉ " + save.coins;
}
function panel(title, info = "", back = () => dialog.close()) {
  dialog.replaceChildren();
  const meta = document.createElement("small"),
    heading = document.createElement("h2");
  meta.textContent = "VX-7   /   " + save.coins + " COINS";
  heading.textContent = title;
  dialog.append(meta, heading);
  if (info) {
    const p = document.createElement("p");
    p.textContent = info;
    dialog.append(p);
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    back();
  };
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  return () => button("‹ Back", back);
}
function button(text, action, badge = "", hint = "", primary = false) {
  const el = document.createElement("button");
  el.textContent = text;
  if (badge) {
    const b = document.createElement("b");
    b.textContent = badge;
    el.prepend(b);
  }
  if (hint) {
    const small = document.createElement("small");
    small.textContent = hint;
    el.append(small);
  }
  el.disabled = !action;
  if (primary) el.className = "primary";
  el.onclick = () => {
    tone(610, 0.09, 0.05, 910);
    action();
  };
  dialog.append(el);
}
function map() {
  const back = panel(
    "Missions",
    "Clear each boss to unlock the next sector. Replay any cleared mission for coins.",
  );
  missions.forEach(([name, boss, waves], i) =>
    button(
      "0" + (i + 1) + " / " + name,
      i <= save.cleared
        ? () => {
            stage = i;
            hub();
            dialog.close();
          }
        : null,
      i < save.cleared ? "✓" : i > save.cleared ? "Locked" : "Open",
      waves + " waves · " + boss + " · Best " + save.best[i],
    ),
  );
  back();
}
function purchase(cost, apply, refresh) {
  if (save.coins < cost) return;
  save.coins -= cost;
  apply();
  persist();
  hub();
  refresh();
}
function shop() {
  const back = panel(
    "Tech bay",
    "Permanent upgrades. Collect gold coins in flight. Each pickup is worth 5 or 10 coins.",
  );
  systems.forEach((name, i) => {
    let rank = save.tech[i],
      price = [75, 150, 225][rank];
    let detail = [
      "−16 ms between shots",
      "+1 health",
      "+55 pickup range",
      "−2s recharge",
    ][i];

    button(
      name + " " + rank + "/3",
      price && save.coins >= price
        ? () => purchase(price, () => save.tech[i]++, shop)
        : null,
      price ? "◉ " + price : "MAX",
      price ? detail : "Fully upgraded",
    );
  });
  back();
}
function locker(preview = save.skin) {
  const back = panel("Locker");
  const image = jet.cloneNode();
  image.style.filter = filters[preview];
  dialog.append(image);
  skins.forEach((name, i) => {
    let owned = save.owned.includes(i),
      locked = i === 5 && save.cleared < 5,
      cost = 100 + i * 25;
    const equip = () =>
      purchase(
        owned || i === 5 ? 0 : cost,
        () => {
          if (!owned) save.owned.push(i);
          save.skin = i;
        },
        () => locker(),
      );
    button(
      name,
      preview !== i
        ? () => locker(i)
        : locked || save.skin === i || (!owned && i !== 5 && save.coins < cost)
          ? null
          : equip,
      save.skin === i
        ? "Equipped"
        : locked
          ? "Clear 05"
          : owned || i === 5
            ? "Equip"
            : (preview === i ? "Buy " : "") + "◉ " + cost,
      preview === i ? "Preview · Cosmetic only" : "",
    );
  });
  back();
}
function options() {
  const back = panel(
    "Options",
    "Drag anywhere to steer or use WASD / arrow keys. Auto-fire is always on. Space or Pulse clears bullets and damages enemies. P pauses. Cyan arrows upgrade guns for this run. Green crosses repair the hull.",
    paused ? pauseMenu : () => dialog.close(),
  );
  button(
    "Sound",
    () => {
      save.sound = on = !on;
      persist();
      options();
    },
    on ? "On" : "Off",
  );
  button(
    "Drag sensitivity",
    () => {
      save.sensitivity =
        save.sensitivity === 1 ? 1.2 : save.sensitivity === 1.2 ? 1.5 : 1;
      persist();
      options();
    },
    save.sensitivity + "×",
  );
  back();
}
$("#log").onclick = () => {
  const back = panel(
    "Flight records",
    save.yards.toLocaleString() +
      " yards flown · " +
      save.cleared +
      " / 5 sectors cleared",
  );
  missions.forEach(([name], i) => button(name, null, String(save.best[i])));
  if (save.legacy) button("Original arcade best", null, String(save.legacy));
  back();
};
$("#wallet").onclick = $("#tech").onclick = shop;
$("#map").onclick = $("#route").onclick = map;
$("#locker").onclick = () => locker();
$("#options").onclick = options;
hub();

function resetInput() {
  keys = {};
  pointer = target = null;
}
function pauseMenu() {
  if (!flight || flight.done) return;
  paused = true;
  resetInput();
  const resume = () => {
    paused = false;
    last = performance.now();
    dialog.close();
  };
  panel(
    "Flight paused",
    "Collected coins are yours even if you leave.",
    resume,
  );
  button("Resume", resume, "", "", true);
  button("Options", options);
  button("Return to base", () => finish(false));
}
$("#pause").onclick = pauseMenu;
$("#emp").onclick = () => {
  if (!paused) flight?.emp();
};
window.onblur = () => {
  if (flight && !paused) pauseMenu();
};
document.onvisibilitychange = () => {
  if (document.hidden && flight && !paused) pauseMenu();
};
window.onkeydown = (e) => {
  if (!flight || e.repeat) return;
  if (e.key.toLowerCase() === "p") {
    if (!paused) pauseMenu();
    else dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    return;
  }
  if (paused) return;
  if (e.code === "Space") {
    e.preventDefault();
    flight.emp();
  } else if (e.key === "Escape") {
    e.preventDefault();
    pauseMenu();
  } else keys[e.key.toLowerCase()] = 1;
};
window.onkeyup = (e) => (keys[e.key.toLowerCase()] = 0);
canvas.onpointerdown = (e) => {
  if (pointer || paused) return;
  canvas.setPointerCapture(e.pointerId);
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
  target = { x: flight.x, y: flight.y };
};
canvas.onpointermove = (e) => {
  if (e.pointerId !== pointer?.id) return;
  const scale = (480 / canvas.clientWidth) * save.sensitivity;
  target.x = clamp(target.x + (e.clientX - pointer.x) * scale, 25, 455);
  target.y = clamp(target.y + (e.clientY - pointer.y) * scale, 112, 753);
  pointer.x = e.clientX;
  pointer.y = e.clientY;
};
canvas.onlostpointercapture = () => {
  pointer = target = null;
};
function sprite(image, w, h, filter) {
  let out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  let ctx = out.getContext("2d");
  ctx.filter = filter;
  ctx.drawImage(image, 0, 0, w, h);
  return out;
}
const maps = ["sea", "ice"].map((file) => {
  let image = new Image();
  image.src = file + ".webp";
  return image;
});
async function launch() {
  if (flight) return;
  if (window.AudioContext) {
    audio ??= new AudioContext();
    audio.resume();
  }
  const selected = stage;
  const image = maps[missions[selected][3] === "ice" ? 1 : 0];
  try {
    await Promise.all([image.decode(), jet.decode()]);
  } catch {
    $("#notice").textContent = "Aircraft or map unavailable. Reload to retry.";
    return;
  }
  if (flight || selected !== stage) return;
  terrain = sprite(image, 960, 1600, missions[stage][4]);
  ship = sprite(jet, 160, 160, filters[save.skin]);
  dialog.close();
  $("main").hidden = true;
  $("section").hidden = false;
  resetInput();
  tone(160, 0.6, 0.15, 800);
  flight = new Flight(stage, save.tech, tone);
  paused = false;
  acc = 0;
  last = performance.now();
  raf = requestAnimationFrame(frame);
}
$("#launch").onclick = launch;
function finish(win) {
  cancelAnimationFrame(raf);
  const f = flight;
  flight = null;
  paused = false;
  resetInput();
  $("main").hidden = false;
  $("section").hidden = true;
  const bonus = win ? (stage === save.cleared ? 100 : 40) : 0;
  save.best[stage] = Math.max(save.best[stage], f.score);
  save.coins += f.coins + bonus;
  save.yards += Math.round(f.t * 180);
  if (win) save.cleared = Math.max(save.cleared, stage + 1);
  persist();
  hub();
  tone(win ? 360 : 160, 0.6, 0.18, win ? 1390 : 36);
  panel(
    win
      ? stage === 4
        ? "Campaign clear"
        : "Sector clear"
      : f.hp
        ? "Flight ended"
        : "Signal lost",
    f.score +
      " points · " +
      f.kills +
      " destroyed · " +
      Math.round(f.t * 180) +
      " yd. Banked " +
      f.coins +
      " coins" +
      (win ? " + " + bonus + " clear bonus" : "") +
      "." +
      (win && stage === 4 ? " Gold finish available in your locker." : ""),
  );
  if (win && stage < 4)
    button(
      "Next · " + missions[stage + 1][0],
      () => {
        stage++;
        hub();
        launch();
      },
      "",
      "",
      true,
    );
  button("Fly again", launch);
  button("Tech bay", shop);
  button("Return to base", () => dialog.close());
}
function frame(now) {
  if (!flight) return;
  if (!paused) {
    acc += clamp((now - last) / 1000, 0, 0.15);
    while (acc >= 1 / 120) {
      flight.tick(
        1 / 120,
        (keys.d || keys.arrowright || 0) - (keys.a || keys.arrowleft || 0),
        (keys.s || keys.arrowdown || 0) - (keys.w || keys.arrowup || 0),
        target,
      );
      acc -= 1 / 120;
    }
    draw(flight);
    if (flight.done) {
      const f = flight;
      const impact = f.won ? f.boss : f;
      const start = performance.now();
      tone(180, 0.68, 0.32, 22);
      function outro(t) {
        if (f !== flight) return;
        const progress = Math.min(1, (t - start) / 750);
        draw(f);
        c.save();
        c.globalAlpha = 1 - progress;
        const radius = 12 + 230 * progress;
        const light = c.createRadialGradient(
          impact.x,
          impact.y,
          0,
          impact.x,
          impact.y,
          radius,
        );
        light.addColorStop(0, "#ffffef");
        light.addColorStop(0.38, "#ff9236");
        light.addColorStop(1, "#ff541100");
        orb(impact.x, impact.y, radius, light);
        ring(impact.x, impact.y, radius, "#ffcf89", 3);
        c.restore();
        if (progress === 1) finish(f.won);
        else raf = requestAnimationFrame(outro);
      }
      raf = requestAnimationFrame(outro);
      return;
    }
  }
  last = now;
  raf = requestAnimationFrame(frame);
}
function box(x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function label(s, x, y, size = 16, color = "white") {
  c.fillStyle = color;
  c.font = "bold " + size + "px monospace";
  c.textAlign = "center";
  c.fillText(s, x, y);
}
function orb(x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
}
function ring(x, y, r, color, width = 2) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.stroke();
}
function enemy(e) {
  c.save();
  c.translate(e.x, e.y);
  c.scale(e.r / 24, e.r / 24);
  const metal = c.createLinearGradient(-28, 0, 28, 0);
  ["#161d2c", "#8892a1", "#222737", "#bec6cf", "#171b2b"].forEach((color, i) =>
    metal.addColorStop(i / 4, color),
  );
  function plate(points, paint) {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2)
      c.lineTo(points[i], points[i + 1]);
    c.closePath();
    c.fillStyle = paint;
    c.fill();
    c.strokeStyle = "#101724";
    c.lineWidth = 1;
    c.stroke();
  }
  for (let s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    box(10, -27, 4, 14, "#ff803f");
    plate([0, 13, 11, -18, 24, -11, 31, -21, 27, 3, 8, 14], metal);
    plate([7, 6, 18, -10, 26, -4, 18, -2, 6, 12], "#ef432c");
    if (e.big || e.heavy) {
      box(17, -14, 6, 25, "#1d2331");
      box(18, 5, 4, 8, "#ff4731");
      if (e.big) {
        plate([20, 0, 32, -21, 38, -19, 35, 6, 23, 16], metal);
        orb(30, 0, 3, "orange");
      }
    }
    c.restore();
  }
  plate([0, 24, -9, 0, -6, -18, 6, -18, 9, 0], metal);
  orb(0, 1, 6, "#180d24");
  orb(0, 1, 4, e.big && e.hp < e.max / 2 ? "#f29aff" : "#ff4526");
  orb(0, 2, 2, "#fff6bd");
  c.restore();
}
function draw(f) {
  const offset = ((f.t * 83) % 1600) - 800;
  for (let j = -1; j <= 1; j++) {
    c.save();
    c.translate(0, offset + j * 800 + (j ? 800 : 0));
    if (j) c.scale(1, -1);
    c.drawImage(terrain, 0, 0, 480, 801);
    c.restore();
  }
  box(0, 0, 480, 800, "#00132255");
  for (let i = 1; i <= 42; i++) {
    const h = (i * 143 + f.t * (128 + i)) % 800;
    box((i * 73) % 480, h, 1, stage % 2 ? 5 : 2, "#ffffff66");
  }
  for (let e of f.enemies) enemy(e);
  for (let d of f.drops) {
    if (d.type === "coin") {
      orb(d.x, d.y, 13, "#704013");
      orb(d.x, d.y, 11, "#ffb521");
      ring(d.x, d.y, 10, "#fff39b");
      label(d.value, d.x, d.y + 4, 12, "#5b3209");
    } else {
      orb(d.x, d.y, 17, d.type === "repair" ? "#44ffbd" : "#6cffff");
      label(d.type === "repair" ? "+" : "↑", d.x, d.y + 7, 23, "#001934");
    }
  }
  c.shadowBlur = 12;
  c.shadowColor = "cyan";
  for (let b of f.shots) box(b.x - 2, b.y, 4, 20, "#aaffff");
  c.save();
  c.translate(f.x, f.y);
  c.rotate(f.vx * 0.00038);
  c.scale(1 - Math.abs(f.vx) * 0.00036, 1);
  for (let i of [-1, 1]) box(i * 6 - 2, 22, 4, 14 + 5 * sin(f.t * 60), "cyan");
  c.drawImage(ship, -36, -36, 72, 72);
  if (f.immune > 0) ring(0, 0, 37, "#65feff", 2 + sin(f.t * 17));
  c.restore();
  if (f.ring > 0) ring(f.x, f.y, (0.65 - f.ring) * 1450, "#a3ffff", 5);
  c.shadowColor = "red";
  for (let b of f.red) {
    orb(b.x, b.y, 8, "#ff1743");
    orb(b.x, b.y, 4, "#fffad2");
  }
  c.shadowBlur = 0;
  for (let p of f.particles) {
    let r = p.life * 12;
    box(p.x, p.y, r, r, p.color);
  }
  box(0, 0, 480, 64, "#031728ee");
  let w = 120 / f.max;
  for (let i = 0; i < f.max; i++)
    box(14 + i * w, 15, w - 3, 10, i < f.hp ? "#58ffdb" : "#456");
  label("GUN " + f.gun + " / 3", 68, 48, 14);
  label(String(f.score).padStart(6, "0"), 230, 29, 23);
  label(Math.floor(f.t * 180) + " YD", 230, 49, 13, "#bce7ee");
  label("◉ " + f.coins, 365, 28, 19, "#ffda76");
  label("WAVE " + f.wave + "/" + f.count, 365, 49, 13);
  box(0, 62, 480 * Math.min(1, f.t / f.arrival), 2, "#ff8938");
  let name = missions[stage][1].toUpperCase();
  if (f.boss) {
    box(0, 64, 480, 24, "#001525");
    box(0, 64, 480 * Math.max(0, f.boss.hp / f.boss.max), 24, "#cd2444");
    label(name + (f.boss.hp < f.boss.max / 2 ? " / OVERDRIVE" : ""), 240, 81);
  } else if (f.t < 2 || f.t > f.arrival - 2) {
    box(90, 104, 300, 38, "#001523db");
    label(
      f.t < 2 ? missions[stage][0].toUpperCase() : name + " INBOUND",
      240,
      129,
      18,
    );
  }
  if (stage === 0 && f.t < 4)
    label("DRAG OR WASD  /  SPACE FOR PULSE", 240, 767, 15);
  const pulse = $("#emp");
  pulse.textContent = f.pulse > 0 ? Math.ceil(f.pulse) + "s" : "PULSE";
  pulse.disabled = f.pulse > 0;
}
