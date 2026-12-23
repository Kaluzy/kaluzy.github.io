const $ = (selector) => document.querySelector(selector);
const dialog = $("dialog"),
  canvas = $("canvas"),
  c = canvas.getContext("2d", { alpha: false }),
  jet = $("#hero img");
let resolution = 0,
  slowFrames = 0;
function setResolution(scale) {
  resolution = scale;
  canvas.width = 480 * scale;
  canvas.height = 800 * scale;
  c.setTransform(scale, 0, 0, scale, 0, 0);
}
function adaptFrame(ms) {
  if (ms > 25) slowFrames += 1;
  else slowFrames = Math.max(0, slowFrames - 1);
  if (slowFrames > 12 && resolution > 1) {
    setResolution(Math.max(1, resolution - 0.5));
    slowFrames = 0;
  }
}
let shipShade;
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
  "Fire control",
  "Hull plating",
  "Coin magnet",
  "EMP capacitor",
  "Escort drones",
];
const save = {
  coins: 0,
  lifetime: [0, 0, 0],
  savedPilots: 0,
  rescueBest: {},
  weapon: "cannon",
  warzone: false,
  tech: [0, 0, 0, 0],
  skin: 0,
  owned: [0],
  cleared: 0,
  best: [],
  medals: [],
  yards: 0,
  sound: true,
  music: 0.5,
  engine: 0.25,
  effects: 0.75,
  sensitivity: 1.2,
};
try {
  save.legacy = Number(localStorage.riptide) || 0;
  Object.assign(save, JSON.parse(localStorage.riptide2 || "{}"));
} catch {}
// Fill only missing slots when upgrading a five-mission save.
save.best = missions.map((_, i) => save.best[i] || 0);
save.medals = missions.map(
  (_, i) => save.medals[i] || (i < save.cleared ? 1 : 0),
);
save.tech = systems.map((_, i) => save.tech[i] || 0);
const number = (i) => String(i + 1).padStart(2, "0");
function persist() {
  try {
    localStorage.riptide2 = JSON.stringify(save);
  } catch {
    $("#notice").textContent = "Storage unavailable · Session only";
  }
}
let raf,
  audio,
  stage = Math.min(missions.length - 1, save.cleared),
  flight,
  paused,
  last,
  acc = 0,
  terrain,
  ship,
  keys = {},
  pointer,
  target;
function sound(event, x) {
  audio?.play(event, x);
}
function hub() {
  const [name, , , file, filter] = missions[stage];
  $("#terrain").style.backgroundImage = "url(" + file + ".webp)";
  $("#terrain").style.filter = filter;
  jet.style.filter =
    filters[save.skin] + " drop-shadow(10px 32px 12px #00162890)";
  if (!save.skin) jet.style.filter = "drop-shadow(10px 32px 12px #00162890)";
  $("#progress").textContent =
    save.cleared + " OF " + missions.length + " CLEARED";

  $("#route").textContent = number(stage) + "   /   " + name + "    ›";
  $("#wallet").textContent = save.coins.toLocaleString();
  $("#wallet").setAttribute(
    "aria-label",
    save.coins + " credits · Open Tech Bay",
  );
  $("#launch").textContent = save.warzone ? "Launch Warzone" : "Launch mission";
}
function panel(title, info = "", back = () => dialog.close()) {
  dialog.replaceChildren();
  const meta = document.createElement("small"),
    heading = document.createElement("h2");
  meta.textContent = "VX-7   /   " + save.coins + " CREDITS";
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
    b.textContent = String(badge).replace("◉ ", "");
    if (String(badge).includes("◉")) b.className = "price";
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
    sound("ui");
    action();
  };
  dialog.append(el);
}
const weaponsList = ["cannon", "rail", "flak"];
const titles = { cannon: "Twin cannons", rail: "Railgun", flak: "Flak cannon" };
function armory() {
  const back = panel(
    "Armory",
    "Pick your starting weapon. Tap the weapon in flight or press Q to switch. Evade the red artillery circles.",
  );
  button(
    "Combat mode",
    () => {
      save.warzone = !save.warzone;
      persist();
      hub();
      armory();
    },
    save.warzone ? "Warzone" : "Standard",
    save.warzone
      ? "Faster fire · Extra ships · Boss strikes · 8 credits / 1k"
      : "Tap for Warzone · Standard pays 5 credits / 1k",
  );
  const hints = [
    "Rapid fire · Spread upgrades",
    "Pierces armor and multiple targets",
    "Three explosive shells · Area damage",
  ];
  weaponsList.forEach((w, i) =>
    button(
      titles[w],
      () => {
        save.weapon = w;
        persist();
        armory();
      },
      save.weapon === w ? "Equipped" : "",
      hints[i],
    ),
  );
  back();
}
$("#armory").onclick = armory;
function swap() {
  if (!flight || flight.done || paused) return;
  flight.weapon = weaponsList[(weaponsList.indexOf(flight.weapon) + 1) % 3];
  sound("ui");
}
$("#switch").onclick = swap;
const chapters = [
  ["Pacific Strike", "Master the guns, missiles and EMP."],
  ["Breakwater", "Crossing interceptors attack the flanks."],
  ["Scorched Earth", "Dodge the marked lanes before the orbital beams fire."],
  ["Endgame", "Paired orbital strikes and overlapping boss attacks."],
];
function map(page = Math.floor(stage / 5)) {
  const [title, brief] = chapters[page];
  const back = panel(title, brief);
  const tabs = document.createElement("div");
  tabs.className = "chapters";
  chapters.forEach((_, i) => {
    const tab = document.createElement("button");
    tab.textContent = number(i * 5) + "–" + number(i * 5 + 4);
    tab.setAttribute("aria-pressed", i === page);
    tab.onclick = () => map(i);
    tabs.append(tab);
  });
  dialog.append(tabs);
  for (let i = page * 5; i < page * 5 + 5; i++) {
    const [name, boss, waves] = missions[i];
    const awards = save.medals[i];
    const [title, key, goal, unit] = contracts[i];
    button(
      number(i) + " / " + name,
      i <= save.cleared
        ? () => {
            stage = i;
            hub();
            dialog.close();
          }
        : null,
      i > save.cleared
        ? "Locked"
        : i === save.cleared
          ? "Open"
          : (awards & 1 ? "★" : "☆") +
            (awards & 2 ? "★" : "☆") +
            (awards & 4 ? "★" : "☆"),
      waves +
        " waves · " +
        boss +
        " · " +
        save.best[i].toLocaleString() +
        " pts · " +
        (awards & 8 ? "✓ " : "") +
        goal +
        " " +
        unit,
    );
  }
  const legend = document.createElement("p");
  legend.textContent = "★ Clear   ·   ★ No hits   ·   ★ Warzone · ✓ Objective";
  dialog.append(legend);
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
    "One of each coin in a flight pays 50 extra credits per set. Each 1,000 points earns 5 credits or 8 in Warzone. Chain kills within 2.25s for up to 5× points. A hit breaks the chain. Upgrades stay equipped.",
  );
  collection();
  systems.forEach((name, i) => {
    let rank = save.tech[i],
      price = (i === 4 ? [320, 550, 850] : [90, 180, 300])[rank];
    const stats = (r) =>
      [
        150 - 16 * r + " ms base cycle",
        5 + r + " hull",
        105 + 55 * r + " pickup radius",
        14 - 2 * r + "s recharge",
        ["Offline", "2 drones", "Rapid fire", "Max fire rate"][r],
      ][i];
    const detail =
      stats(rank) +
      " → " +
      stats(rank + 1) +
      (price > save.coins ? " · " + (price - save.coins) + " short" : "");
    button(
      name + " " + rank + "/3",
      price && save.coins >= price
        ? () => purchase(price, () => save.tech[i]++, shop)
        : null,
      price ? "◉ " + price : "MAX",
      price ? detail : stats(rank) + " · Max",
    );
  });
  back();
}
function locker(preview = save.skin) {
  const back = panel("Locker", "VX-7  /  " + skins[save.skin] + " equipped");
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
    "Drag anywhere to steer or use WASD / arrow keys. Twin seekers lock on automatically every six seconds. Guns fire continuously. Space or Pulse clears bullets and damages enemies. P pauses. Cyan arrows upgrade guns for this run. Green crosses repair the hull. Teal diamonds cloak you for 5s. Violet diamonds trigger a Nova blast.",
    paused ? pauseMenu : () => dialog.close(),
  );
  button(
    "Sound",
    () => {
      save.sound = !save.sound;
      audio?.mix(!!flight && !paused);
      persist();
      options();
    },
    save.sound ? "On" : "Off",
  );
  for (const key of ["music", "engine", "effects"])
    button(
      key,
      () => {
        save[key] = (save[key] + 0.25) % 1.25;
        audio?.mix(!!flight && !paused);
        persist();
        options();
      },
      Math.round(save[key] * 100) + "%",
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
      " / 20 sectors cleared",
  );
  collection();
  button("Pilots rescued", null, String(save.savedPilots));
  missions.forEach(([name], i) => button(name, null, String(save.best[i])));
  if (save.legacy) button("Original arcade best", null, String(save.legacy));
  back();
};
$("#wallet").onclick = $("#tech").onclick = shop;
$("#map").onclick = $("#route").onclick = () => map();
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
  audio?.mix(false);
  resetInput();
  const resume = () => {
    paused = false;
    audio?.mix(true);
    last = performance.now();
    dialog.close();
  };
  panel(
    "Flight paused",
    flight.rescueMode
      ? "Track the raft until the rescue ring fills. After reaching your quota, fly to the green exit."
      : "Hold by an SOS raft to save its pilot. Complete your optional objective and defeat the boss for 100 extra credits.",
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
  if (e.code === "KeyQ") swap();
  else if (e.code === "Space") {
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
const credit = new Image(),
  wolf = new Image(),
  kraken = new Image(),
  raft = new Image(),
  destroyer = new Image();
credit.src = "eagle.webp";
wolf.src = "wolf.webp";
kraken.src = "kraken.webp";
raft.src = "raft.webp";
const tokens = [credit, wolf, kraken];
function collection() {
  const strip = document.createElement("div");
  strip.className = "collection";
  tokens.forEach((token, i) => {
    const cell = document.createElement("div"),
      icon = token.cloneNode(),
      name = document.createElement("strong"),
      count = document.createElement("small");
    name.textContent = ["Eagle · 5", "Wolf · 10", "Kraken · 25"][i];
    count.textContent = save.lifetime[i].toLocaleString() + " found";
    cell.append(icon, name, count);
    strip.append(cell);
  });
  dialog.append(strip);
}
function lifeline() {
  const back = panel(
    "Lifeline",
    missions[stage][0] +
      " · " +
      (save.warzone ? "Warzone" : "Standard") +
      ". Hold near each orange raft until the ring fills. Fly to the green exit before time runs out. Each pilot earns 30 credits. No boss or campaign unlock.",
  );
  lifelines.forEach(([name, goal, count, gap], i) => {
    const best = save.rescueBest[stage + "-" + (i + 1) + "-" + save.warzone];
    button(
      name,
      () => launch(i + 1),
      ["Easy", "Hard", "Elite"][i],
      goal +
        " of " +
        count +
        " pilots · " +
        Math.ceil(16.3 + (count - 1) * gap) +
        "s" +
        (best ? " · Best " + best + "s" : ""),
    );
  });
  back();
}
$("#lifeline").onclick = lifeline;
destroyer.src = "destroyer.webp";
const maps = new Map();
function terrainImage(file) {
  if (maps.has(file)) return maps.get(file);
  let image = new Image();
  image.src = file + ".webp";
  maps.set(file, image);
  return image;
}
async function launch(mode = 0) {
  if (flight) return;
  if (window.AudioContext) {
    audio ??= new Soundtrack(save);
    audio.ctx.resume();
  }
  const selected = stage;
  const image = terrainImage(missions[selected][3]);
  try {
    await Promise.all([
      image.decode(),
      jet.decode(),
      fleet.decode(),
      commandFleet.decode(),
      credit.decode(),
      wolf.decode(),
      kraken.decode(),
      raft.decode(),
      destroyer.decode(),
    ]);
  } catch {
    $("#notice").textContent = "Aircraft or map unavailable. Reload to retry.";
    return;
  }
  if (flight || selected !== stage) return;
  terrain = sprite(image, 960, 1600, missions[stage][4]);
  const water = terrain.getContext("2d");
  const edge = water.createLinearGradient(0, 1360, 0, 1600);
  edge.addColorStop(0, "#000");
  edge.addColorStop(1, "transparent");
  water.globalCompositeOperation = "destination-in";
  water.fillStyle = edge;
  water.fillRect(0, 0, 960, 1600);
  planes ??= prepareFleet();
  ship = sprite(jet, 288, 288, filters[save.skin]);
  shipShade = sprite(ship, 288, 288, "brightness(0) blur(8px)");
  dialog.close();
  $("#sector").textContent =
    number(stage) + "  /  " + missions[stage][0] + "  ·  " + skins[save.skin];
  $("main").hidden = true;
  $("section").hidden = false;
  resetInput();
  if (!resolution)
    setResolution(
      Math.max(
        1,
        Math.min(
          2,
          Math.ceil((canvas.clientWidth * devicePixelRatio) / 240) / 2,
        ),
      ),
    );
  audio?.mix(true);
  sound("launch");
  flight = new Flight(stage, save.tech, sound, save.weapon, save.warzone, mode);
  paused = false;
  acc = 0;
  last = performance.now();
  raf = requestAnimationFrame(frame);
}
$("#launch").onclick = () => launch();
function finish(win) {
  cancelAnimationFrame(raf);
  const f = flight;
  flight = null;
  paused = false;
  resetInput();
  $("main").hidden = false;
  $("section").hidden = true;
  const key = stage + "-" + f.rescueMode + "-" + f.warzone;
  const pay = f.payout(
    f.rescueMode ? !save.rescueBest[key] : stage === save.cleared,
  );
  save.savedPilots += f.rescued;
  [f.eagles, f.wolves, f.krakens].forEach((n, i) => (save.lifetime[i] += n));
  if (f.rescueMode) {
    if (win)
      save.rescueBest[key] = Math.min(
        save.rescueBest[key] || Infinity,
        Math.round(f.t * 10) / 10,
      );
  } else {
    save.best[stage] = Math.max(save.best[stage], f.score);

    if (win) save.medals[stage] |= 1 | (f.hits ? 0 : 2) | (f.warzone ? 4 : 0);
    if (win && f.objectiveMet) save.medals[stage] |= 8;
    if (win) save.cleared = Math.max(save.cleared, stage + 1);
  }
  save.coins += pay.total;
  save.yards += Math.round(f.t * 180);
  persist();
  hub();
  audio?.mix(false);
  sound(win ? "clear" : "loss");
  panel(
    f.rescueMode
      ? win
        ? "Crew extracted"
        : f.timedOut
          ? "Time expired"
          : f.hp
            ? "Flight ended"
            : "Signal lost"
      : win
        ? stage === missions.length - 1
          ? "Campaign clear"
          : "Sector clear"
        : f.hp
          ? "Flight ended"
          : "Signal lost",
    f.score.toLocaleString() +
      " pts · " +
      f.kills +
      " kills · " +
      f.peak +
      "× peak · " +
      f.t.toFixed(1) +
      "s" +
      (win && !f.rescueMode && stage === 4 ? " · Gold unlocked" : ""),
  );
  const ledger = document.createElement("dl");
  ledger.className = "ledger";
  for (const [name, value] of [
    ["Coins collected", f.coins],
    ["Score payout", pay.bounty],
    ["Pilots saved × " + f.rescued, pay.pilots],
    ["Coin sets × " + f.sets, pay.trios],
    [f.contract[0], pay.objective],
    [f.rescueMode ? "Extraction" : "Sector clear", pay.clear],
    ["Flawless", pay.flawless],
    ["Credits banked", pay.total],
  ]) {
    if (!value && name !== "Credits banked") continue;
    const term = document.createElement("dt"),
      amount = document.createElement("dd");
    term.textContent = name;
    amount.textContent = "+" + value;
    ledger.append(term, amount);
  }
  dialog.append(ledger);
  if (win && !f.rescueMode && stage < missions.length - 1)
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
  button("Fly again", () => launch(f.rescueMode));
  if (f.rescueMode) button("Rescue missions", lifeline);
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
    adaptFrame(now - last);
    audio?.thrust(flight);
    audio?.intensity(flight);
    draw(flight);
    if (flight.done) {
      const f = flight;
      if (f.rescueMode && f.hp > 0) {
        finish(f.won);
        return;
      }
      const impact = f.won ? f.boss : f;
      const start = performance.now();
      sound("hit");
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
  c.font = "bold " + size + "px Arial";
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
const fleet = new Image();
fleet.src = "fleet.webp";
const commandFleet = new Image();
commandFleet.src = "command.webp";
const bossArt = [2, 3, 2, 3, 2, 4, 6, 5, 6, 4, 3, 5, 2, 6, 4, 6, 5, 6, 2, 7];
// Source rectangles exclude adjacent silhouettes in the transparent atlas.
const frames = [
  [18, 17, 592, 550],
  [632, 18, 611, 540],
  [17, 582, 592, 650],
  [609, 606, 644, 622],
  [8, 39, 611, 524],
  [639, 22, 610, 566],
  [7, 660, 611, 529],
  [628, 636, 626, 605],
];
let planes;
function prepareFleet() {
  return frames.map(([x, y, w, h], i) => {
    const image = document.createElement("canvas");
    image.width = i < 2 ? 208 : 512;
    image.height = Math.round((image.width * h) / w);
    const ctx = image.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      i >= 4 ? commandFleet : fleet,
      x,
      y,
      w,
      h,
      0,
      0,
      image.width,
      image.height,
    );
    return {
      image,
      shade: sprite(
        image,
        image.width,
        image.height,
        "brightness(0) blur(5px)",
      ),
    };
  });
}
const flares = new Map();
function glow(x, y, r, core, color) {
  const key = core + color;
  let tile = flares.get(key);
  if (!tile) {
    tile = document.createElement("canvas");
    tile.width = tile.height = 96;
    const ctx = tile.getContext("2d"),
      g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, core);
    g.addColorStop(0.33, color);
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
    flares.set(key, tile);
  }
  c.drawImage(tile, x - r, y - r, r * 2, r * 2);
}
function exhaust(x, y, length, hot) {
  c.save();
  c.translate(x, y);
  c.scale(1, length / 10);
  glow(0, 6, 11, "#ffffff", hot ? "#ff7122cc" : "#17b9ffce");
  c.restore();
}
function enemy(e, f) {
  let kind = e.big ? bossArt[stage] : e.heavy ? 1 : 0;
  let { image, shade } = planes[kind];
  const w = e.big ? 184 : e.heavy ? 78 : e.interceptor ? 51 : 61,
    h = (w * image.height) / image.width;
  c.save();
  c.translate(e.x, e.y);
  c.rotate(
    e.big
      ? 0.028 * sin(f.t)
      : -0.115 * cos(f.t * 2 + (e.pattern === 1 ? 0 : e.base)),
  );
  c.globalAlpha = 0.42;
  c.drawImage(shade, 9 - w / 2, 21 - h / 2, w, h);
  c.globalAlpha = 1;
  const jets = [
    [-0.073, 0.073],
    [-0.14, 0.14],
    [-0.22, -0.13, 0, 0.13, 0.22],
    [-0.24, -0.13, 0.13, 0.24],
    [-0.126, 0.126],
    [-0.075, 0.075],
    [-0.085, 0.085],
    [],
  ][kind];
  for (let dx of jets) exhaust(w * dx, -h * 0.41, e.big ? -22 : -11, true);
  c.drawImage(image, -w / 2, -h / 2, w, h);
  if (e.interceptor) glow(0, 0, 13, "#fff", "#ff28b2");
  if (e.big) {
    const hot = e.hp < e.max / 2;
    glow(
      0,
      -h * (kind === 7 ? 0.093 : kind === 2 ? 0.28 : 0.23),
      24 + 7 * sin(f.t * 8),
      "#fff",
      kind === 7 ? "#c951ffdd" : hot ? "#ff4514ed" : "#ffbd5766",
    );
  }
  c.restore();
}
function drawMissile(m) {
  c.save();
  c.lineCap = "round";
  for (let i = 1; i < m.trail.length; i++) {
    c.strokeStyle = "rgba(239,248,255," + (0.68 * i) / m.trail.length + ")";
    c.lineWidth = 1 + 6 * (1 - i / m.trail.length);
    c.beginPath();
    c.moveTo(...m.trail[i - 1]);
    c.lineTo(...m.trail[i]);
    c.stroke();
  }
  c.translate(m.x, m.y);
  c.rotate(Math.atan2(m.vy, m.vx) + PI / 2);
  exhaust(0, 6, 15, true);
  box(-2, -8, 4, 15, "white");
  box(-2, -9, 4, 4, "#ff631f");
  c.restore();
  c.save();
  c.translate(m.target.x, m.target.y);
  c.rotate(m.age * 2);
  c.strokeStyle = "#ffe592";
  c.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    c.rotate(PI / 2);
    c.beginPath();
    c.arc(0, 0, m.target.r + 9, 0, 0.9);
    c.stroke();
  }
  c.restore();
}
function explosion(b, t) {
  const k = (t - b.t) / 0.75;
  c.save();
  c.globalAlpha = (1 - k) ** 2;
  for (let i = 0; i < 8; i++) {
    let r = b.r * (0.15 + 1.65 * k);
    glow(
      b.x + r * cos(i * 2.4),
      b.y + r * sin(i * 2.4) + k * 32,
      b.r * (0.65 + k),
      "#171b23",
      "#40342fa8",
    );
  }
  c.globalAlpha = Math.max(0, 1 - k * 2);
  glow(b.x, b.y, b.r * (1.6 + 2 * k), "#ffffdc", "#ff6708");
  ring(b.x, b.y, b.r * (0.5 + k * 4), "#ffdc98", 1.5);
  c.restore();
}
function drawShip(e, t) {
  c.save();
  c.translate(e.x, e.y);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    const foam = c.createLinearGradient(0, 92, 0, -159);
    foam.addColorStop(0, "#f3fffe88");
    foam.addColorStop(0.45, "#bfefff44");
    foam.addColorStop(1, "#cdfafa00");
    c.fillStyle = foam;
    c.beginPath();
    c.moveTo(2, 105);
    c.quadraticCurveTo(43, 30, 62, -158);
    c.lineTo(21, -158);
    c.quadraticCurveTo(33, 32, 2, 105);
    c.fill();
    for (let i = 0; i < 60; i++) {
      const z = (i * 37 + t * 104) % 240;
      c.globalAlpha = 0.54 * (1 - z / 240);
      const x = 5 + Math.sqrt(z) * 3.35 + sin(i * 5) * 6;
      box(x, 98 - z, 1 + cos(i), 4 + sin(i * 8) * 3, "#eaffff");
    }
    c.restore();
  }
  c.drawImage(destroyer, -36, -108, 72, 216);
  if (e.reload < 0.45 && e.y > 60) glow(0, 32, 26, "#fff4c0", "#ff572299");
  box(-25, -47, 50, 4, "#132132");
  box(-25, -47, (50 * e.hp) / e.max, 4, "#ff9653");
  c.restore();
}
function drawShell(s) {
  const r = 52;
  c.save();
  c.translate(s.x, s.y);
  orb(0, 0, r, "#f339232e");
  ring(0, 0, r, "#ff5336", 2);
  c.beginPath();
  c.arc(0, 0, r - 5, -PI / 2, PI * (1.5 - (2 * s.delay) / 1.32));
  c.strokeStyle = "#ffde8d";
  c.lineWidth = 3;
  c.stroke();
  for (let i = 0; i < 4; i++) {
    c.rotate(PI / 2);
    box(-1, 34, 2, 24, "#fff2be");
  }
  if (s.delay < 0.28) glow(0, -920 * s.delay, 18, "#fff", "#ff4a20");
  c.restore();
}
function drawCredit(d, t) {
  const i = d.value === 25 ? 2 : d.value === 10 ? 1 : 0;
  const size = [32, 37, 43][i];
  const a = t * 3.3 + d.x * 0.019;
  c.save();
  c.translate(d.x, d.y + 2 * sin(a));
  glow(0, 0, size * 0.9, "#fff", ["#ffbe3977", "#87deff88", "#d648ffb0"][i]);
  c.scale(reduceMotion.matches ? 1 : 0.68 + 0.32 * Math.abs(cos(a)), 1);
  c.drawImage(tokens[i], -size / 2, -size / 2, size, size);
  glow(cos(a) * size * 0.39, sin(a) * size * 0.39, 5, "#fff", "#fff6c8a8");
  c.restore();
}
function drawRescue(f) {
  for (const r of f.rafts) {
    c.save();
    c.translate(r.x, r.y);
    const pulse = (f.t * 1.1 + r.phase) % 1;
    c.globalAlpha = 0.75 * (1 - pulse);
    ring(0, 0, 29 + 33 * pulse, "#85fff1", 2);
    c.globalAlpha = 1;
    c.rotate(0.13 * sin(f.t * 3));
    c.drawImage(raft, -22, -22, 44, 44);
    c.restore();
    if (r.link) {
      c.strokeStyle = "#8bfff0";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(f.x, f.y);
      c.lineTo(r.x, r.y);
      c.stroke();
    }
  }
  if (f.exit) {
    const { x, y } = f.exit;
    glow(x, y, 70, "#00eebbaa", "#00deb944");
    ring(x, y, 50, "#85ffcb", 3);
    ring(x, y, 50 - 20 * ((f.t * 1.3) % 1), "#85ffcb", 1);
    label("EXIT", x, y + 6, 17);
  }
}
function rescueOverlay(f) {
  for (const r of f.rafts) {
    const x = r.x,
      y = r.y;
    if (r.hold > 0) {
      ring(x, y, 46, "#00151dc0", 6);
      c.beginPath();
      c.arc(x, y, 46, -PI / 2, (2 * PI * r.hold) / f.holdTime - PI / 2);
      c.lineWidth = 4;
      c.strokeStyle = "#65ffbb";
      c.stroke();
    }
    box(x - 32, y - 63, 64, 19, "#00131be6");
    label(
      r.link ? "HOLD" : "SOS",
      x,
      y - 49,
      13,
      r.link ? "#70ffcf" : "#ffbb64",
    );
  }
}
function displayObjective(f) {
  const [title, key, goal, unit] = f.contract;
  const now = Math.min(f.progress, goal);
  box(0, 64, 480, 25, "#031622e6");
  if (f.rescueMode) {
    label(
      f.exit ? "FLY TO EXIT" : "LIFELINE  /  " + now + " OF " + goal + " SAFE",
      177,
      81,
      14,
      "#72ffe2",
    );
    label(
      Math.ceil(f.arrival - f.t) + "s",
      413,
      81,
      15,
      f.arrival - f.t < 8 ? "#ff8262" : "white",
    );
  } else {
    label(
      (f.objectiveMet ? "✓  " : "") +
        title.toUpperCase() +
        "    /    " +
        now +
        " OF " +
        goal +
        " " +
        unit.toUpperCase(),
      240,
      81,
      13,
      f.objectiveMet ? "#70ffb8" : "#ffeac7",
    );
  }
}
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
function draw(f) {
  // Feather overlapping passes to avoid a mirrored shoreline at the seam.
  c.save();
  if (!reduceMotion.matches) {
    const shake = f.blasts.reduce(
      (peak, b) =>
        Math.max(peak, Math.max(0, b.r - 17) * 0.1 * (1 - (f.t - b.t) / 0.23)),
      0,
    );
    if (shake > 0) {
      c.translate(sin(f.t * 142) * shake - 5, cos(f.t * 175) * shake - 5);
      c.scale(490 / 480, 810 / 800);
    }
  }
  const offset = (f.t * 83) % 680;
  c.drawImage(terrain, 0, offset + 680, 480, 800);
  c.drawImage(terrain, 0, offset, 480, 800);
  c.drawImage(terrain, 0, offset - 680, 480, 800);
  box(0, 0, 480, 800, "#00132217");
  for (let i = 1; i <= 42; i++) {
    const h = (i * 143 + f.t * (128 + i)) % 800;
    box(
      (i * 73) % 480,
      h,
      1,
      missions[stage][3] === "ice" ? 5 : 2,
      "#ffffff66",
    );
  }
  for (const e of f.enemies) if (e.naval) drawShip(e, f.t);
  drawRescue(f);
  for (let b of f.blasts) explosion(b, f.t);
  for (let e of f.enemies) if (!e.naval) enemy(e, f);
  for (let d of f.drops) {
    if (d.alien) {
      const hue = d.type === "nova" ? "#e68aff" : "#4affdf";
      c.save();
      c.translate(d.x, d.y);
      glow(0, 0, 43, hue, hue + "88");
      c.rotate(PI / 4);
      box(-14, -14, 28, 28, "#031629");
      c.strokeStyle = hue;
      c.lineWidth = 2;
      c.strokeRect(-14, -14, 28, 28);
      c.rotate(-PI / 4);
      ring(0, 0, 23 + sin(f.t * 6) * 2, hue, 1);
      label(d.type === "nova" ? "N" : "C", 0, 6, 17, hue);
      box(-30, 29, 60, 17, "#051527df");
      label(d.type.toUpperCase(), 0, 42, 12, hue);
      c.restore();
    } else if (d.type === "coin") {
      drawCredit(d, f.t);
    } else {
      const color = d.type === "repair" ? "#55ffb1" : "#74eeff";
      glow(d.x, d.y, 28, color, color + "66");
      orb(d.x, d.y, 16, "#061b29");
      ring(d.x, d.y, 15, color);
      label(d.type === "repair" ? "+" : "↑", d.x, d.y + 7, 22, color);
    }
  }
  for (const receipt of f.receipts) {
    const k = (f.t - receipt.t) / 0.66;
    c.save();
    c.globalAlpha = 1 - k;
    c.shadowColor = "#021221";
    c.shadowBlur = 5;
    label(
      typeof receipt.value === "number" ? "+" + receipt.value : receipt.value,
      clamp(receipt.x, 52, 428),
      receipt.y - 26 - 40 * k,
      16,
      "#ffde80",
    );
    c.restore();
  }
  for (const shell of f.shells) drawShell(shell);
  for (const b of f.shots) {
    c.save();
    c.translate(b.x, b.y);
    c.rotate(Math.atan2(b.v, b.speed || 775));
    if (b.drone) {
      box(-1.6, 0, 3.2, 17, "#72ff97");
      c.restore();
      continue;
    }
    if (b.rail) {
      glow(0, 0, 22, "#ffffff", "#ac70ff");
      box(-4, 0, 8, 78, "#9742ff88");
      box(-1.5, 0, 3, 66, "#fff");
      c.restore();
      continue;
    }
    if (b.flak) {
      glow(0, 0, 11, "#fff", "#ff8226");
      box(-2, 0, 4, 12, "#ffd47a");
      c.restore();
      continue;
    }
    const g = c.createLinearGradient(0, 0, 0, 34);
    g.addColorStop(0, "white");
    g.addColorStop(0.23, "#74edff");
    g.addColorStop(1, "#12cdff00");
    box(-1.8, 0, 3.6, 34, g);
    glow(0, 3, 8, "#fff", "#4afaff88");
    c.restore();
  }
  for (const b of f.beams) {
    const hot = b.delay <= 0;
    c.save();
    c.globalAlpha = hot ? 1 : 0.62 + 0.25 * sin(f.t * 18);
    box(b.x - 25, 64, 50, 736, hot ? "#fe73f3a8" : "#d02a594a");
    for (const dir of [-1, 1])
      box(b.x + dir * 25 - 1, 64, 2, 736, hot ? "white" : "#ff5e89");
    if (hot) {
      box(b.x - 7, 64, 14, 736, "white");
    } else {
      for (let i = 0; i < 10; i++) {
        const y = 65 + ((i * 80 + f.t * 160) % 735);
        box(b.x - 2, y, 4, 15, "#ff88a0");
      }
      label("MOVE", b.x, 133, 13);
    }
    c.restore();
  }
  if (f.escort) {
    for (let side of [-1, 1]) {
      const x = clamp(f.x + side * 46, 12, 468),
        y = f.y + 21 + sin(f.t * 5 + side) * 3;
      c.save();
      c.globalAlpha = f.cloak > 0 ? 0.34 : 1;
      c.translate(x, y);
      c.rotate(f.bank * 0.24);
      exhaust(0, 10, 9, false);
      c.drawImage(ship, -13, -13, 26, 26);
      c.restore();
    }
  }
  for (const m of f.missiles) drawMissile(m);
  c.save();
  c.translate(f.x, f.y + f.kick);
  c.rotate(f.bank * 0.32);
  c.scale(0.88 * cos(f.bank * 0.76), 0.88);
  c.globalAlpha = f.cloak > 0 ? 0.07 : 0.36;
  c.drawImage(shipShade, -29, -13, 86, 86);
  c.globalAlpha = f.cloak > 0 ? 0.28 + 0.08 * sin(f.t * 9) : 1;
  for (let i of [-1, 1]) {
    exhaust(i * 7.3, 36, 24 - f.vy * 0.025 + 4 * sin(f.t * 57), false);
    if (f.fire < 0.034) glow(i * 10, -25, 13, "#fff", "#5dfaff88");
  }
  c.drawImage(ship, -43, -43, 86, 86);
  if (f.immune > 0) {
    const shield = c.createRadialGradient(0, 0, 24, 0, 0, 46);
    shield.addColorStop(0, "#45cfff00");
    shield.addColorStop(1, "#9ae9ff88");
    orb(0, 0, 46, shield);
    ring(0, 0, 46, "#bafaff");
  }
  c.restore();
  if (f.cloak > 0) {
    ring(f.x, f.y, 39, "#52ffda99", 1);
    label("CLOAK " + Math.ceil(f.cloak) + "s", f.x, f.y - 49, 13, "#92ffef");
  }
  if (f.nova > 0) {
    const r = (0.85 - f.nova) * 1140;
    c.save();
    c.globalAlpha = f.nova / 0.85;
    glow(f.x, f.y, r + 60, "#f9eeff", "#a82affaa");
    ring(f.x, f.y, r, "#e391ff", 8);
    ring(f.x, f.y, r * 0.85, "#fff", 2);
    c.restore();
    label("NOVA", 240, 160, 26, "#ffbcff");
  }
  if (f.ring > 0) ring(f.x, f.y, (0.65 - f.ring) * 1450, "#a3ffff", 5);
  for (let b of f.red) {
    glow(b.x, b.y, 16, "white", "#ff1717");
    orb(b.x, b.y, 5, "#fff0a4");
  }
  for (let p of f.particles) {
    c.strokeStyle = p.color;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.lineTo(p.x + p.v * p.life * 0.13, p.y + p.w * p.life * 0.13);
    c.stroke();
  }
  c.restore();
  rescueOverlay(f);
  const hud = c.createLinearGradient(0, 0, 0, 92);
  hud.addColorStop(0, "#00101bf9");
  hud.addColorStop(0.62, "#021723df");
  hud.addColorStop(1, "#00111b00");
  box(0, 0, 480, 92, hud);
  let w = 120 / f.max;
  for (let i = 0; i < f.max; i++)
    box(14 + i * w, 15, w - 3, 10, i < f.hp ? "#58ffdb" : "#456");
  label(
    "MK " +
      f.gun +
      "  /  " +
      (f.rearm > 0 ? "MSL " + Math.ceil(f.rearm) + "s" : "ARMED"),
    73,
    48,
    14,
  );
  label(String(f.score).padStart(6, "0"), 230, 29, 23);
  if (f.chain > 1) label(f.chain + "× CHAIN", 230, 49, 14, "#ffcf78");
  else label(Math.floor(f.t * 180) + " YD", 230, 49, 13, "#bce7ee");
  c.drawImage(credit, 330, 10, 21, 21);
  label(String(f.coins), 376, 28, 19, "#ffda76");
  label("WAVE " + f.wave + "/" + f.count, 365, 49, 13);
  box(0, 62, 480 * Math.min(1, f.t / f.arrival), 2, "#ff8938");
  let name = missions[stage][1].toUpperCase();
  if (!f.boss) displayObjective(f);
  if (f.boss) {
    box(0, 64, 480, 24, "#001525");
    box(0, 64, 480 * Math.max(0, f.boss.hp / f.boss.max), 24, "#cd2444");
    label(
      name +
        (stage === 19 && f.boss.hp < f.boss.max / 3
          ? " / LAST STAND"
          : f.boss.hp < f.boss.max / 2
            ? " / OVERDRIVE"
            : ""),
      240,
      81,
    );
  } else if (!f.rescueMode && (f.t < 1.1 || f.t > f.arrival - 2)) {
    box(90, 104, 300, 38, "#001523db");
    label(
      f.t < 2 ? missions[stage][0].toUpperCase() : name + " INBOUND",
      240,
      129,
      18,
    );
  }
  if (stage === 0 && !f.rescueMode && f.t < 4)
    label("DRAG OR WASD  /  Q TO SWAP", 240, 781, 13);
  const status =
    "Seekers   /   " +
    (f.rearm > 0 ? "Rearming " + Math.ceil(f.rearm) + "s" : "Ready");
  const weapons = $("#weapons");
  if (weapons.textContent !== status) weapons.textContent = status;
  const change = $("#switch");
  if (change.textContent !== f.weapon) change.textContent = f.weapon;
  const pulse = $("#emp");
  const timer = f.pulse > 0 ? Math.ceil(f.pulse) + "s" : "PULSE";
  if (pulse.textContent !== timer) pulse.textContent = timer;
  pulse.disabled = f.pulse > 0;
}
