/* ============================================================
   AURELIA DRIFT — a complete original space exploration game.
   Single file, no network, no assets: everything procedural.
   Keyboard + mouse. Canvas 2D + DOM HUD.
   ============================================================ */
"use strict";
const $ = (id) => document.getElementById(id);

/* ---------------- utils ---------------- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
const TAU = Math.PI * 2;
function fmtTime(s) {
  s = Math.floor(s);
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

/* ---------------- audio (tiny synth, no files) ---------------- */
let audioCtx = null, muted = false;
function ensureAudio() {
  if (!audioCtx) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; } }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
}
function beep(freq, dur, type, vol, when) {
  if (muted || !audioCtx) return;
  try {
    const t0 = audioCtx.currentTime + (when || 0);
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.08, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  } catch (e) { /* audio is cosmetic */ }
}
const sfx = {
  scan: () => { beep(660, 0.12, "sine", 0.09); beep(990, 0.2, "sine", 0.09, 0.12); },
  pickup: () => beep(880, 0.09, "triangle", 0.07),
  dock: () => { beep(523, 0.14, "sine", 0.08); beep(659, 0.14, "sine", 0.08, 0.12); beep(784, 0.22, "sine", 0.08, 0.24); },
  alarm: () => beep(220, 0.25, "sawtooth", 0.05),
  fail: () => { beep(330, 0.4, "sawtooth", 0.08); beep(165, 0.7, "sawtooth", 0.08, 0.3); },
  complete: () => { [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.25, "sine", 0.09, i * 0.14)); },
};

/* ---------------- world (seeded, deterministic) ---------------- */
const WORLD_W = 3600, WORLD_H = 2600;
const STAR = { x: 1800, y: 1300, r: 150 };
const SCAN_TARGETS = 7;

const BODIES = [
  { id: "cinder",    name: "Cinder",     kind: "planet", x: 2150, y: 1050, r: 42, color: "#c96a3b", color2: "#5e2410",
    flavor: "Cinder — a scorched iron world. Surface 412°C. Ancient mining scars cut its equator.", data: 3 },
  { id: "verdania",  name: "Verdania",   kind: "planet", x: 2500, y: 1750, r: 58, color: "#4fae5f", color2: "#0d3d24",
    flavor: "Verdania — oceans, forests, breathable air. A second Earth, unclaimed.", data: 3 },
  { id: "kethra",    name: "Kethra",     kind: "planet", x: 1050, y: 1850, r: 95, color: "#d8a860", color2: "#6b4a1e", ring: true,
    flavor: "Kethra — ringed gas giant. Its shepherd moons may hold water ice.", data: 3 },
  { id: "nivalis",   name: "Nivalis",    kind: "planet", x: 2900, y: 800,  r: 48, color: "#a8d8f0", color2: "#2c5a78",
    flavor: "Nivalis — a frozen ocean world. Something glints beneath the ice.", data: 3 },
  { id: "ember",     name: "Ember",      kind: "planet", x: 800,  y: 700,  r: 40, color: "#e0452a", color2: "#4a0d02",
    flavor: "Ember — volcanic world, rivers of lava. Rich in rare metals.", data: 3 },
  { id: "wayfarer",  name: "Wayfarer-9", kind: "station", x: 3200, y: 1900, r: 26, color: "#c8d4e8", color2: "#4a5a78",
    flavor: "Wayfarer-9 — derelict station. Its logs mention the Meridian's last signal.", data: 2 },
  { id: "anomaly",   name: "The Whisper", kind: "anomaly", x: 600, y: 1500, r: 30, color: "#c07fff", color2: "#3a0a5e",
    flavor: "The Whisper — a signal that repeats your own ship's name. Origin unknown.", data: 5 },
];
const PORT = { id: "port", name: "Port Meridian", kind: "port", x: 1500, y: 1050, r: 30, color: "#ffd76a", color2: "#7a5a10" };
const ALL_MARKERS = BODIES.concat([PORT]);

const rng = mulberry32(20261207);
// The Shattered Belt: asteroids + salvage debris + fuel pods on a ring around the star
const ASTEROIDS = [];
for (let i = 0; i < 26; i++) {
  const a = rng() * TAU, rr = 720 + rng() * 180;
  ASTEROIDS.push({ x: STAR.x + Math.cos(a) * rr, y: STAR.y + Math.sin(a) * rr * 0.82,
    r: 10 + rng() * 22, rot: rng() * TAU, spin: (rng() - 0.5) * 0.3, seed: rng() });
}
const DEBRIS = [];
for (let i = 0; i < 14; i++) {
  const a = rng() * TAU, rr = 700 + rng() * 220;
  DEBRIS.push({ x: STAR.x + Math.cos(a) * rr, y: STAR.y + Math.sin(a) * rr * 0.82,
    r: 7, taken: false, bob: rng() * TAU });
}
const FUEL_PODS = [];
for (let i = 0; i < 5; i++) {
  const a = rng() * TAU, rr = 700 + rng() * 220;
  FUEL_PODS.push({ x: STAR.x + Math.cos(a) * rr, y: STAR.y + Math.sin(a) * rr * 0.82,
    r: 9, taken: false, bob: rng() * TAU });
}

/* ---------------- state ---------------- */
const S = {
  state: "title",           // title | playing | paused | help | complete | failed
  prevState: "playing",
  time: 0,                  // mission clock (s)
  ship: { x: 1450, y: 1150, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
  fuel: 100, hull: 100, salvage: 0, data: 0, credits: 0,
  charted: {},              // body id -> true
  scannedCount: 0,
  autopilot: null,          // {x, y, label} or null
  scanning: null,           // {body, t, dur}
  cometAngle: 0.6, cometCooldown: 0,
  docked: false, dockCooldown: 0,
  log: [],                  // {t, text, kind}
  particles: [],
  toastTimer: 0,
  lowFuelWarned: false, lowHullWarned: false,
  camX: 1800, camY: 1300,
  shake: 0,
  stats: null,
};

function chartedCount() { return Object.keys(S.charted).length; }
function bodyById(id) { return BODIES.find(b => b.id === id); }

/* ---------------- canvas ---------------- */
const canvas = $("game"), ctx = canvas.getContext("2d");
const minimap = $("minimap"), mctx = minimap.getContext("2d");
let CW = 1280, CH = 720, DPR = 1, ZOOM = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  CW = window.innerWidth; CH = window.innerHeight;
  canvas.width = CW * DPR; canvas.height = CH * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ZOOM = clamp(Math.min(CW / 1280, CH / 720), 0.7, 1.2);
}
window.addEventListener("resize", resize);
resize();

// Pre-rendered starfield tiles (seeded) for parallax
function makeStars(n, size, alpha) {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 1024;
  const g = c.getContext("2d");
  const r2 = mulberry32(42 + n);
  for (let i = 0; i < n; i++) {
    const x = r2() * 1024, y = r2() * 1024, s = r2() * size + 0.4;
    g.globalAlpha = (0.25 + r2() * 0.75) * alpha;
    g.fillStyle = r2() < 0.12 ? "#ffd9a0" : r2() < 0.3 ? "#a8c8ff" : "#ffffff";
    g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
  }
  return c;
}
const STAR_TILES = [makeStars(240, 1.4, 1), makeStars(150, 1.8, 0.85), makeStars(80, 2.4, 0.7)];
// Nebula backdrop (screen-space, slow drift)
const NEBULA = document.createElement("canvas");
(function () {
  NEBULA.width = 1280; NEBULA.height = 720;
  const g = NEBULA.getContext("2d");
  const r3 = mulberry32(777);
  const blobs = [
    [0.2, 0.25, 340, "rgba(70,60,160,0.20)"], [0.75, 0.2, 300, "rgba(30,110,140,0.16)"],
    [0.85, 0.8, 360, "rgba(140,50,110,0.14)"], [0.15, 0.85, 280, "rgba(40,90,160,0.15)"],
    [0.5, 0.55, 420, "rgba(90,50,150,0.10)"],
  ];
  for (const [fx, fy, rad, col] of blobs) {
    const gr = g.createRadialGradient(fx * 1280, fy * 720, 0, fx * 1280, fy * 720, rad);
    gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 1280, 720);
  }
  void r3;
})();

/* ---------------- log / toast / HUD ---------------- */
const logEl = $("logEntries");
function addLog(text, kind) {
  S.log.push({ t: S.time, text, kind: kind || "" });
  if (S.log.length > 40) S.log.shift();
  renderLog();
}
function renderLog() {
  const items = S.log.slice(-8);
  if (!items.length) {
    logEl.innerHTML = '<div class="log-empty">No discoveries yet. Fly to a world and scan it.</div>';
    return;
  }
  logEl.innerHTML = items.map((e, i) =>
    `<div class="log-entry${i === items.length - 1 ? " fresh" : ""}"><span class="t">${fmtTime(e.t)}</span>${e.text}</div>`
  ).join("");
}
let toastTimer = null;
function toast(text, ms) {
  const el = $("toast");
  el.textContent = text; el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), ms || 2600);
}

function updateHUD() {
  $("fuelFill").style.width = S.fuel + "%";
  $("fuelFill").classList.toggle("low", S.fuel < 25);
  $("fuelNum").textContent = Math.round(S.fuel);
  $("hullFill").style.width = S.hull + "%";
  $("hullFill").classList.toggle("low", S.hull < 30);
  $("hullNum").textContent = Math.round(S.hull);
  $("salvageNum").textContent = S.salvage;
  $("dataNum").textContent = S.data;
  $("creditNum").textContent = S.credits;
  $("clockNum").textContent = fmtTime(S.time);
  $("objective").textContent = "CHART " + chartedCount() + " / " + SCAN_TARGETS + " SITES";
  $("objfill").style.width = (chartedCount() / SCAN_TARGETS * 100) + "%";
}

/* ---------------- game flow ---------------- */
function show(id, on) { $(id).classList.toggle("hidden", !on); }
function setState(st) {
  S.state = st;
  show("titleScreen", st === "title");
  show("pauseScreen", st === "paused");
  show("helpScreen", st === "help");
  show("completeScreen", st === "complete");
  show("failScreen", st === "failed");
  show("hud", st === "playing" || st === "paused" || st === "help");
  if (st === "playing") { ensureAudio(); }
}
function startGame() {
  resetWorld();
  addLog("Expedition launched from Port Meridian. Seven sites to chart.", "tag");
  setState("playing");
  toast("LAUNCHED — chart 7 sites, then dock home", 3200);
}
function resetWorld() {
  S.time = 0;
  S.ship = { x: 1450, y: 1150, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false };
  S.fuel = 100; S.hull = 100; S.salvage = 0; S.data = 0; S.credits = 0;
  S.charted = {}; S.scannedCount = 0;
  S.autopilot = null; S.scanning = null;
  S.cometAngle = 0.6; S.cometCooldown = 0; S.docked = false; S.dockCooldown = 0;
  S.log = []; S.particles = [];
  S.lowFuelWarned = false; S.lowHullWarned = false; S.stats = null;
  for (const d of DEBRIS) d.taken = false;
  for (const p of FUEL_PODS) p.taken = false;
  renderLog(); updateHUD();
}
function completeExpedition() {
  const timeBonus = Math.max(0, 600 - Math.floor(S.time));
  const total = S.credits + S.data * 10 + timeBonus;
  S.stats = { time: fmtTime(S.time), salvage: S.salvage, data: S.data, credits: S.credits,
    bonus: timeBonus, total };
  $("finalStats").innerHTML =
    `<div>Mission time <b>${S.stats.time}</b></div><div>Sites charted <b>7 / 7</b></div>` +
    `<div>Salvage recovered <b>${S.salvage}</b></div><div>Science data <b>${S.data}</b></div>` +
    `<div>Credits earned <b>${S.credits}</b></div><div>Time bonus <b>+${timeBonus}</b></div>` +
    `<div>EXPEDITION SCORE <b>${total}</b></div><div>Ship condition <b>${Math.round(S.hull)}% hull</b></div>`;
  addLog("<span class='tag'>EXPEDITION COMPLETE.</span> All seven sites charted. Data secured.", "tag");
  sfx.complete();
  setState("complete");
}
function failMission(title, text) {
  $("failTitle").textContent = title;
  $("failText").textContent = text;
  sfx.fail();
  setState("failed");
}
function burst(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, sp = (0.3 + Math.random() * 0.7) * (speed || 120);
    S.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.5 + Math.random() * 0.5, max: 1, color, size: 1.5 + Math.random() * 2.5 });
  }
}

/* ---------------- input ---------------- */
const keys = {};
const SCAN_KEY = "KeyE";
window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === "KeyM") { muted = !muted; toast(muted ? "SOUND OFF" : "SOUND ON"); }
  if (S.state === "title" && (e.code === "Enter" || e.code === "Space")) { startGame(); return; }
  if (S.state === "complete" || S.state === "failed") {
    if (e.code === "Enter") startGame();
    return;
  }
  if (e.code === "KeyP" || e.code === "Escape") {
    if (S.state === "playing") setState("paused");
    else if (S.state === "paused") setState("playing");
    else if (S.state === "help") setState(S.prevState);
    return;
  }
  if (e.code === "KeyH") {
    if (S.state === "playing" || S.state === "paused") { S.prevState = S.state; setState("help"); }
    else if (S.state === "help") setState(S.prevState);
    return;
  }
  if (e.code === "KeyR" && (S.state === "playing" || S.state === "paused")) { startGame(); return; }
  if (e.code === SCAN_KEY && S.state === "playing") tryStartScan();
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

function screenToWorld(sx, sy) {
  return {
    x: S.camX + (sx - CW / 2) / ZOOM,
    y: S.camY + (sy - CH / 2) / ZOOM,
  };
}
canvas.addEventListener("click", (e) => {
  if (S.state !== "playing") return;
  ensureAudio();
  const w = screenToWorld(e.clientX, e.clientY);
  // click a body -> autopilot to it
  for (const m of ALL_MARKERS) {
    if (dist(w.x, w.y, m.x, m.y) < m.r + 34) {
      const target = { x: m.x, y: m.y, label: m.name, body: m };
      // Route around Aurelia: if the direct leg passes too close to the
      // star, insert a detour waypoint pushed radially out from the star.
      const mx = (S.ship.x + m.x) / 2, my = (S.ship.y + m.y) / 2;
      const dStar = dist(mx, my, STAR.x, STAR.y);
      const segClear = distToSegment(STAR.x, STAR.y, S.ship.x, S.ship.y, m.x, m.y);
      if (segClear < 320 && dStar > 1) {
        const dx = (mx - STAR.x) / dStar, dy = (my - STAR.y) / dStar;
        S.autopilot = { x: STAR.x + dx * 460, y: STAR.y + dy * 460,
          label: "detour", body: null, next: target };
        toast("AUTOPILOT → " + m.name.toUpperCase() + " (ROUTING AROUND AURELIA)");
      } else {
        S.autopilot = target;
        toast("AUTOPILOT → " + m.name.toUpperCase());
      }
      S.scanning = null;
      return;
    }
  }
  S.autopilot = { x: w.x, y: w.y, label: "waypoint", body: null };
});
function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = clamp(t, 0, 1);
  return dist(px, py, x1 + t * dx, y1 + t * dy);
}
$("launchBtn").addEventListener("click", () => { ensureAudio(); startGame(); });
$("resumeBtn").addEventListener("click", () => setState("playing"));
$("restartBtn2").addEventListener("click", () => startGame());
$("closeHelpBtn").addEventListener("click", () => setState(S.prevState));
$("againBtn").addEventListener("click", () => startGame());
$("retryBtn").addEventListener("click", () => startGame());
$("prompt").addEventListener("click", () => tryStartScan());

/* ---------------- scanning / docking / pickups ---------------- */
function nearestScannable() {
  let best = null, bd = 1e9;
  for (const b of BODIES) {
    if (S.charted[b.id]) continue;
    const d = dist(S.ship.x, S.ship.y, b.x, b.y);
    if (d < b.r + 110 && d < bd) { bd = d; best = b; }
  }
  return best;
}
function tryStartScan() {
  if (S.scanning) return;
  const b = nearestScannable();
  if (!b) return;
  S.scanning = { body: b, t: 0, dur: 2.2 };
  S.autopilot = null;
  beep(440, 0.1, "sine", 0.06);
}
function finishScan(b) {
  S.charted[b.id] = true;
  S.scannedCount = chartedCount();
  S.data += b.data;
  S.credits += 25;
  addLog("<span class='tag'>CHARTED · " + b.name + ".</span> " + b.flavor + " <span class='tag'>+" + b.data + " DATA</span>");
  toast("✓ CHARTED " + b.name.toUpperCase() + "  ·  +" + b.data + " DATA");
  burst(b.x, b.y, "#ffe9a8", 26, 160);
  sfx.scan();
  updateHUD();
  if (S.scannedCount >= SCAN_TARGETS) {
    addLog("All seven sites charted. Return to <span class='tag'>Port Meridian</span> to complete the expedition.", "tag");
    toast("ALL SITES CHARTED — RETURN TO PORT MERIDIAN", 3600);
  }
}
function cometPos() {
  // elliptical orbit around the star
  const a = S.cometAngle;
  return { x: STAR.x + Math.cos(a) * 1250, y: STAR.y + Math.sin(a) * 950 };
}

/* ---------------- update ---------------- */
let hudTimer = 0;
function update(dt) {
  S.time += dt;
  S.cometAngle += dt * 0.045;
  if (S.cometCooldown > 0) S.cometCooldown -= dt;
  if (S.dockCooldown > 0) S.dockCooldown -= dt;

  const sh = S.ship;
  const manual = keys["KeyW"] || keys["ArrowUp"] || keys["KeyA"] || keys["ArrowLeft"] ||
                 keys["KeyD"] || keys["ArrowRight"] || keys["KeyS"] || keys["ArrowDown"];
  if (manual) S.autopilot = null;

  // --- steering ---
  if (keys["KeyA"] || keys["ArrowLeft"]) sh.angle -= 2.6 * dt;
  if (keys["KeyD"] || keys["ArrowRight"]) sh.angle += 2.6 * dt;
  let thrust = 0;
  if (keys["KeyW"] || keys["ArrowUp"]) thrust = 1;

  // --- autopilot ---
  if (S.autopilot && !manual) {
    const t = S.autopilot;
    const d = dist(sh.x, sh.y, t.x, t.y);
    const want = Math.atan2(t.y - sh.y, t.x - sh.x);
    let diff = want - sh.angle;
    while (diff > Math.PI) diff -= TAU;
    while (diff < -Math.PI) diff += TAU;
    sh.angle += clamp(diff, -2.4 * dt, 2.4 * dt);
    const stopDist = t.body ? (t.body.kind === "port" ? t.body.r + 40 : t.body.r + 80) : 60;
    if (d > stopDist) thrust = clamp(d / 300, 0.25, 1);
    else {
      // arrive: gentle brake
      sh.vx *= Math.pow(0.12, dt); sh.vy *= Math.pow(0.12, dt);
      if (Math.hypot(sh.vx, sh.vy) < 12) {
        if (t.next) { S.autopilot = t.next; }
        else {
          if (t.body) toast("ARRIVED — " + t.body.name.toUpperCase());
          S.autopilot = null;
        }
      }
    }
  }

  // --- thrust & physics ---
  sh.thrusting = false;
  if (thrust > 0 && S.fuel > 0) {
    sh.thrusting = true;
    const acc = 170 * thrust;
    sh.vx += Math.cos(sh.angle) * acc * dt;
    sh.vy += Math.sin(sh.angle) * acc * dt;
    S.fuel = Math.max(0, S.fuel - 4.5 * thrust * dt);
    // engine exhaust particles
    const bx = sh.x - Math.cos(sh.angle) * 14, by = sh.y - Math.sin(sh.angle) * 14;
    S.particles.push({ x: bx, y: by, vx: -Math.cos(sh.angle) * 90 + (Math.random() - 0.5) * 30,
      vy: -Math.sin(sh.angle) * 90 + (Math.random() - 0.5) * 30,
      life: 0.35, max: 0.35, color: "#ffb347", size: 2.2 });
  }
  if (keys["KeyS"] || keys["ArrowDown"]) {
    sh.vx *= Math.pow(0.08, dt); sh.vy *= Math.pow(0.08, dt);
  }
  // gentle gravity from the star + Kethra
  for (const g of [{ x: STAR.x, y: STAR.y, m: 26000 }, { x: 1050, y: 1850, m: 9000 }]) {
    const d = dist(sh.x, sh.y, g.x, g.y);
    if (d > 60) {
      const f = g.m / (d * d) * 60;
      sh.vx += (g.x - sh.x) / d * f * dt;
      sh.vy += (g.y - sh.y) / d * f * dt;
    }
  }
  // drag + speed cap
  sh.vx *= Math.pow(0.4, dt); sh.vy *= Math.pow(0.4, dt);
  const sp = Math.hypot(sh.vx, sh.vy);
  if (sp > 340) { sh.vx *= 340 / sp; sh.vy *= 340 / sp; }
  sh.x += sh.vx * dt; sh.y += sh.vy * dt;
  sh.x = clamp(sh.x, 60, WORLD_W - 60);
  sh.y = clamp(sh.y, 60, WORLD_H - 60);

  // --- star heat ---
  const dStar = dist(sh.x, sh.y, STAR.x, STAR.y);
  if (dStar < STAR.r + 110) {
    S.hull -= 7 * dt;
    if (Math.random() < dt * 6) burst(sh.x, sh.y, "#ff6a3c", 2, 60);
    if (!S.lowHullWarned || Math.random() < dt * 0.3) toast("⚠ CORONA HEAT — HULL BURNING", 1200);
  }

  // --- collisions: planets / station / port ---
  for (const m of ALL_MARKERS) {
    const d = dist(sh.x, sh.y, m.x, m.y);
    const rr = m.r + 12;
    if (d < rr && d > 0.01) {
      const nx = (sh.x - m.x) / d, ny = (sh.y - m.y) / d;
      sh.x = m.x + nx * rr; sh.y = m.y + ny * rr;
      const vn = sh.vx * nx + sh.vy * ny;
      if (vn < 0) {
        sh.vx -= 1.7 * vn * nx; sh.vy -= 1.7 * vn * ny;
        const impact = -vn;
        if (impact > 90 && m.kind !== "port") {
          S.hull -= impact * 0.09;
          S.shake = Math.min(10, impact * 0.05);
          burst(sh.x, sh.y, "#ff8a5c", 10, 140);
          if (impact > 150) sfx.alarm();
        }
      }
    }
  }
  // --- asteroids ---
  for (const a of ASTEROIDS) {
    a.rot += a.spin * dt;
    const d = dist(sh.x, sh.y, a.x, a.y);
    if (d < a.r + 12 && d > 0.01) {
      const nx = (sh.x - a.x) / d, ny = (sh.y - a.y) / d;
      sh.x = a.x + nx * (a.r + 12); sh.y = a.y + ny * (a.r + 12);
      const vn = sh.vx * nx + sh.vy * ny;
      if (vn < 0) {
        sh.vx -= 1.6 * vn * nx; sh.vy -= 1.6 * vn * ny;
        const impact = -vn;
        if (impact > 80) {
          S.hull -= impact * 0.05;
          S.shake = Math.min(10, impact * 0.04);
          burst(sh.x, sh.y, "#c8b090", 8, 120);
          sfx.alarm();
        }
      }
    }
  }
  // --- pickups ---
  for (const d of DEBRIS) {
    if (!d.taken && dist(sh.x, sh.y, d.x, d.y) < 26) {
      d.taken = true; S.salvage += 8;
      addLog("Salvaged debris in the Shattered Belt. <span class='tag'>+8 SALVAGE</span>");
      burst(d.x, d.y, "#9fd0ff", 10, 100);
      sfx.pickup();
    }
  }
  for (const p of FUEL_PODS) {
    if (!p.taken && dist(sh.x, sh.y, p.x, p.y) < 28) {
      p.taken = true; S.fuel = Math.min(100, S.fuel + 30);
      addLog("Recovered a fuel canister. <span class='tag'>+30 FUEL</span>");
      burst(p.x, p.y, "#7fe3ff", 12, 110);
      sfx.pickup();
    }
  }
  const cp = cometPos();
  if (S.cometCooldown <= 0 && dist(sh.x, sh.y, cp.x, cp.y) < 46) {
    S.cometCooldown = 15; S.fuel = Math.min(100, S.fuel + 25);
    addLog("Harvested volatiles from Comet Longtail. <span class='tag'>+25 FUEL</span>");
    burst(cp.x, cp.y, "#a8e8ff", 16, 130);
    sfx.pickup();
  }

  // --- docking at Port Meridian ---
  const dPort = dist(sh.x, sh.y, PORT.x, PORT.y);
  const slow = Math.hypot(sh.vx, sh.vy) < 70;
  if (dPort < PORT.r + 55 && slow && S.dockCooldown <= 0) {
    if (!S.docked) {
      S.docked = true;
      const sold = S.salvage;
      if (sold > 0) { S.credits += sold * 6; S.salvage = 0; }
      S.fuel = 100; S.hull = Math.min(100, S.hull + 25);
      addLog("Docked at Port Meridian — refuelled, hull patched" +
        (sold > 0 ? ", sold " + sold + " salvage for <span class='tag'>+" + sold * 6 + " CREDITS</span>" : "") + ".");
      toast("DOCKED AT PORT MERIDIAN — REFUELLED" + (sold > 0 ? " · +" + sold * 6 + " CR" : ""));
      sfx.dock();
      if (S.scannedCount >= SCAN_TARGETS) { completeExpedition(); return; }
    }
  } else if (dPort > PORT.r + 110) {
    S.docked = false;
    if (S.dockCooldown <= 0) S.dockCooldown = 0;
  }
  if (S.docked && dPort < PORT.r + 55) S.dockCooldown = 1.5;

  // --- scanning channel ---
  if (S.scanning) {
    const b = S.scanning.body;
    const d = dist(sh.x, sh.y, b.x, b.y);
    if (d > b.r + 130 || sh.thrusting) { S.scanning = null; toast("SCAN INTERRUPTED"); }
    else {
      S.scanning.t += dt;
      if (S.scanning.t >= S.scanning.dur) { S.scanning = null; finishScan(b); }
    }
  }

  // --- warnings / failure ---
  if (S.fuel <= 0) {
    if (Math.hypot(sh.vx, sh.vy) < 5) {
      failMission("OUT OF FUEL", "Your tanks ran dry in the dark between worlds. The rescue beacon is lit — but this expedition ends here.");
      return;
    }
    if (!S.lowFuelWarned) { S.lowFuelWarned = true; addLog("<span class='tag'>WARNING:</span> Fuel exhausted. Drift only.", "tag"); sfx.alarm(); }
  } else if (S.fuel < 20 && !S.lowFuelWarned) {
    S.lowFuelWarned = true;
    addLog("<span class='tag'>WARNING:</span> Fuel below 20%. Find a canister, the comet, or Port Meridian.", "tag");
    sfx.alarm();
  }
  if (S.hull < 30 && !S.lowHullWarned) {
    S.lowHullWarned = true;
    addLog("<span class='tag'>WARNING:</span> Hull below 30%. Dock at Port Meridian for repairs.", "tag");
    sfx.alarm();
  }
  if (S.hull <= 0) {
    burst(sh.x, sh.y, "#ff8a5c", 40, 260);
    failMission("SHIP DESTROYED", "Your hull gave out among the stars. The expedition log survives — the next pilot will fly further.");
    return;
  }

  // --- particles ---
  for (let i = S.particles.length - 1; i >= 0; i--) {
    const p = S.particles[i];
    p.life -= dt;
    if (p.life <= 0) { S.particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.98; p.vy *= 0.98;
  }
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 30);

  // --- camera follows ship ---
  const tx = clamp(sh.x - (sh.vx * 0.12), 0, WORLD_W) , ty = clamp(sh.y - (sh.vy * 0.12), 0, WORLD_H);
  S.camX += (tx - S.camX) * Math.min(1, dt * 4);
  S.camY += (ty - S.camY) * Math.min(1, dt * 4);

  // --- prompt ---
  const near = nearestScannable();
  const pr = $("prompt");
  if (near && !S.scanning && S.state === "playing") {
    pr.textContent = "◉ SCAN " + near.name.toUpperCase() + "  —  press E  (or click here)";
    pr.classList.add("show");
  } else if (S.scanning) {
    pr.textContent = "SCANNING " + S.scanning.body.name.toUpperCase() + "… " +
      Math.round(S.scanning.t / S.scanning.dur * 100) + "% — hold still";
    pr.classList.add("show");
  } else pr.classList.remove("show");

  // --- HUD throttle ---
  hudTimer += dt;
  if (hudTimer > 0.1) { hudTimer = 0; updateHUD(); drawMinimap(); }
}

/* ---------------- rendering ---------------- */
function worldToScreen(x, y) {
  return { x: (x - S.camX) * ZOOM + CW / 2, y: (y - S.camY) * ZOOM + CH / 2 };
}
function drawMinimap() {
  const g = mctx, W = 190, H = 132;
  g.clearRect(0, 0, W, H);
  g.fillStyle = "rgba(8,14,32,0.9)";
  g.fillRect(0, 0, W, H);
  const sx = W / WORLD_W, sy = H / WORLD_H;
  // star
  g.fillStyle = "#ffb347";
  g.beginPath(); g.arc(STAR.x * sx, STAR.y * sy, 4, 0, TAU); g.fill();
  // belt
  g.strokeStyle = "rgba(200,176,144,0.35)";
  g.beginPath(); g.ellipse(STAR.x * sx, STAR.y * sy, 800 * sx, 660 * sy, 0, 0, TAU); g.stroke();
  for (const b of BODIES) {
    g.fillStyle = S.charted[b.id] ? "#ffd76a" : b.color;
    g.beginPath(); g.arc(b.x * sx, b.y * sy, b.kind === "anomaly" ? 3.5 : 3, 0, TAU); g.fill();
    if (S.charted[b.id]) { g.strokeStyle = "#ffd76a"; g.beginPath(); g.arc(b.x * sx, b.y * sy, 5.5, 0, TAU); g.stroke(); }
  }
  g.fillStyle = "#ffd76a";
  g.fillRect(PORT.x * sx - 2.5, PORT.y * sy - 2.5, 5, 5);
  // ship
  const shx = S.ship.x * sx, shy = S.ship.y * sy;
  g.save(); g.translate(shx, shy); g.rotate(S.ship.angle);
  g.fillStyle = "#ffffff";
  g.beginPath(); g.moveTo(6, 0); g.lineTo(-4, -3.6); g.lineTo(-2, 0); g.lineTo(-4, 3.6); g.closePath(); g.fill();
  g.restore();
  // viewport box
  g.strokeStyle = "rgba(160,200,255,0.4)";
  g.strokeRect((S.camX - CW / 2 / ZOOM) * sx, (S.camY - CH / 2 / ZOOM) * sy, (CW / ZOOM) * sx, (CH / ZOOM) * sy);
}

function drawBody(b, t) {
  const p = worldToScreen(b.x, b.y);
  const r = b.r * ZOOM;
  if (p.x < -r - 80 || p.x > CW + 80 || p.y < -r - 80 || p.y > CH + 80) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  // glow
  const glow = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.1);
  glow.addColorStop(0, b.color + "44");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, r * 2.1, 0, TAU); ctx.fill();
  if (b.kind === "anomaly") {
    const pulse = 0.6 + 0.4 * Math.sin(t * 3);
    ctx.strokeStyle = "rgba(192,127,255," + (0.5 * pulse + 0.2) + ")";
    ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath(); ctx.arc(0, 0, r * (1 + i * 0.45 + 0.15 * Math.sin(t * 2 + i)), 0, TAU); ctx.stroke();
    }
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    core.addColorStop(0, "#ffffff"); core.addColorStop(0.35, b.color); core.addColorStop(1, b.color2);
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(0, 0, r * (0.8 + 0.2 * pulse), 0, TAU); ctx.fill();
  } else if (b.kind === "station" || b.kind === "port") {
    // station: ring + spokes + core
    ctx.strokeStyle = b.color; ctx.lineWidth = Math.max(2, 3 * ZOOM);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, TAU); ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.4;
      ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, TAU); ctx.fill();
    if (b.kind === "port") {
      ctx.fillStyle = "#ffd76a";
      ctx.font = "bold " + Math.max(10, 11 * ZOOM) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("✦", 0, -r - 8);
    }
  } else {
    // planet: sphere with terminator shadow + surface speckles
    const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
    grad.addColorStop(0, b.color); grad.addColorStop(0.75, b.color2); grad.addColorStop(1, "#05070f");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    // speckles (seeded per body)
    const rr = mulberry32(b.x | 0);
    ctx.fillStyle = "rgba(255,255,255,0.13)";
    for (let i = 0; i < 14; i++) {
      const a = rr() * TAU, dd = rr() * r * 0.8;
      ctx.beginPath(); ctx.arc(Math.cos(a) * dd, Math.sin(a) * dd, r * (0.05 + rr() * 0.09), 0, TAU); ctx.fill();
    }
    if (b.ring) {
      ctx.strokeStyle = "rgba(216,168,96,0.75)";
      ctx.lineWidth = Math.max(2, 5 * ZOOM);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.9, r * 0.5, -0.35, 0, TAU); ctx.stroke();
      ctx.strokeStyle = "rgba(216,168,96,0.35)";
      ctx.lineWidth = Math.max(1, 2.5 * ZOOM);
      ctx.beginPath(); ctx.ellipse(0, 0, r * 2.25, r * 0.62, -0.35, 0, TAU); ctx.stroke();
    }
    // atmosphere rim
    ctx.strokeStyle = b.color + "88";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  }
  ctx.restore();
  // label
  const label = b.name + (S.charted[b.id] ? " ✓" : "");
  ctx.font = "bold " + Math.max(11, 13 * ZOOM) + "px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = S.charted[b.id] ? "#ffd76a" : "#dfe8ff";
  ctx.shadowColor = "rgba(0,0,0,0.9)"; ctx.shadowBlur = 4;
  ctx.fillText(label, p.x, p.y - r - 12);
  ctx.shadowBlur = 0;
  if (!S.charted[b.id] && b.kind !== "anomaly") {
    const d = Math.round(dist(S.ship.x, S.ship.y, b.x, b.y));
    ctx.font = Math.max(10, 11 * ZOOM) + "px 'Segoe UI', sans-serif";
    ctx.fillStyle = "rgba(160,180,220,0.85)";
    ctx.fillText(d + " km", p.x, p.y - r - 28);
  }
}

function drawShip(t) {
  const sh = S.ship;
  const p = worldToScreen(sh.x, sh.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(sh.angle);
  // flame
  if (sh.thrusting) {
    const fl = 16 + Math.random() * 10;
    const fg = ctx.createLinearGradient(-12, 0, -12 - fl, 0);
    fg.addColorStop(0, "rgba(255,220,120,0.95)"); fg.addColorStop(1, "rgba(255,90,40,0)");
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.moveTo(-11, -4.5); ctx.lineTo(-11 - fl, 0); ctx.lineTo(-11, 4.5); ctx.closePath(); ctx.fill();
  }
  // hull
  ctx.shadowColor = "#7fe3ff"; ctx.shadowBlur = 14;
  const hg = ctx.createLinearGradient(-14, 0, 16, 0);
  hg.addColorStop(0, "#8fa8cc"); hg.addColorStop(0.6, "#e8f0ff"); hg.addColorStop(1, "#ffffff");
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(17, 0); ctx.lineTo(-9, -9); ctx.lineTo(-13, -4); ctx.lineTo(-13, 4); ctx.lineTo(-9, 9);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  // cockpit + wing lights
  ctx.fillStyle = "#1a3a5e";
  ctx.beginPath(); ctx.arc(6, 0, 3.4, 0, TAU); ctx.fill();
  ctx.fillStyle = "#ff5a3c";
  ctx.beginPath(); ctx.arc(-11, -7.5, 1.8, 0, TAU); ctx.fill();
  ctx.fillStyle = "#37d67a";
  ctx.beginPath(); ctx.arc(-11, 7.5, 1.8, 0, TAU); ctx.fill();
  ctx.restore();
  // scan ring
  if (S.scanning) {
    const frac = S.scanning.t / S.scanning.dur;
    ctx.strokeStyle = "rgba(255,233,168,0.9)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, 30 + frac * 14, -Math.PI / 2, -Math.PI / 2 + frac * TAU); ctx.stroke();
    ctx.strokeStyle = "rgba(255,233,168,0.3)";
    ctx.beginPath(); ctx.arc(p.x, p.y, 30, 0, TAU); ctx.stroke();
  }
}

function render(t) {
  // background
  const bg = ctx.createLinearGradient(0, 0, 0, CH);
  bg.addColorStop(0, "#04060f"); bg.addColorStop(1, "#070b1d");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);
  // nebula (screen space)
  ctx.globalAlpha = 0.9;
  ctx.drawImage(NEBULA, 0, 0, CW, CH);
  ctx.globalAlpha = 1;

  const shx = S.camX + (Math.random() - 0.5) * S.shake;
  const shy = S.camY + (Math.random() - 0.5) * S.shake;

  // parallax star layers
  const layers = [0.12, 0.3, 0.55];
  for (let i = 0; i < 3; i++) {
    const tile = STAR_TILES[i], par = layers[i];
    const ox = -((shx * par) % 1024 + 1024) % 1024;
    const oy = -((shy * par) % 1024 + 1024) % 1024;
    for (let x = ox - 1024; x < CW; x += 1024)
      for (let y = oy - 1024; y < CH; y += 1024)
        ctx.drawImage(tile, x, y);
  }

  // star Aurelia
  const sp = worldToScreen(STAR.x, STAR.y);
  const sr = STAR.r * ZOOM;
  const sg = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, sr * 3.2);
  sg.addColorStop(0, "rgba(255,240,200,0.95)");
  sg.addColorStop(0.25, "rgba(255,190,90,0.55)");
  sg.addColorStop(0.6, "rgba(255,120,40,0.12)");
  sg.addColorStop(1, "rgba(255,120,40,0)");
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.arc(sp.x, sp.y, sr * 3.2, 0, TAU); ctx.fill();
  const sCore = ctx.createRadialGradient(sp.x - sr * 0.2, sp.y - sr * 0.2, 0, sp.x, sp.y, sr);
  sCore.addColorStop(0, "#fff8e0"); sCore.addColorStop(0.6, "#ffcf6a"); sCore.addColorStop(1, "#ff7a2a");
  ctx.fillStyle = sCore;
  ctx.beginPath(); ctx.arc(sp.x, sp.y, sr, 0, TAU); ctx.fill();
  ctx.font = "bold " + Math.max(12, 14 * ZOOM) + "px 'Segoe UI', sans-serif";
  ctx.textAlign = "center"; ctx.fillStyle = "#ffe9a8";
  ctx.shadowColor = "rgba(0,0,0,0.9)"; ctx.shadowBlur = 4;
  ctx.fillText("AURELIA", sp.x, sp.y - sr - 14);
  ctx.shadowBlur = 0;

  // belt ring hint
  ctx.strokeStyle = "rgba(200,176,144,0.14)";
  ctx.lineWidth = 130 * ZOOM;
  ctx.beginPath(); ctx.ellipse(sp.x, sp.y, 810 * ZOOM, 665 * ZOOM, 0, 0, TAU); ctx.stroke();

  // asteroids
  for (const a of ASTEROIDS) {
    const p = worldToScreen(a.x, a.y);
    if (p.x < -60 || p.x > CW + 60 || p.y < -60 || p.y > CH + 60) continue;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a.rot);
    ctx.fillStyle = "#8a7a66";
    ctx.strokeStyle = "#5e5245"; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const an = i / 8 * TAU;
      const rr = a.r * ZOOM * (0.8 + 0.35 * Math.sin(a.seed * 40 + i * 2.7));
      ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(an) * rr, Math.sin(an) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath(); ctx.arc(-a.r * 0.25 * ZOOM, a.r * 0.15 * ZOOM, a.r * 0.3 * ZOOM, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // debris (salvage) + fuel pods
  for (const d of DEBRIS) {
    if (d.taken) continue;
    const p = worldToScreen(d.x, d.y + Math.sin(t * 1.5 + d.bob) * 4);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(t * 0.6 + d.bob);
    ctx.strokeStyle = "#9fd0ff"; ctx.lineWidth = 2;
    ctx.strokeRect(-5, -5, 10, 10);
    ctx.fillStyle = "#cfe6ff";
    ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, TAU); ctx.fill();
    ctx.restore();
  }
  for (const fp of FUEL_PODS) {
    if (fp.taken) continue;
    const p = worldToScreen(fp.x, fp.y + Math.sin(t * 1.8 + fp.bob) * 4);
    const pulse = 0.7 + 0.3 * Math.sin(t * 4 + fp.bob);
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = "rgba(127,227,255," + (0.25 * pulse) + ")";
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill();
    ctx.fillStyle = "#2fa8ff";
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill();
    ctx.fillStyle = "#eaf7ff";
    ctx.font = "bold 9px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("F", 0, 3.5);
    ctx.restore();
  }
  // comet
  const cp = cometPos();
  const cpp = worldToScreen(cp.x, cp.y);
  const tailLen = 90 * ZOOM;
  const tAng = Math.atan2(cp.y - STAR.y, cp.x - STAR.x) + Math.PI;
  const tg = ctx.createLinearGradient(cpp.x, cpp.y, cpp.x + Math.cos(tAng) * tailLen, cpp.y + Math.sin(tAng) * tailLen);
  tg.addColorStop(0, "rgba(180,230,255,0.8)"); tg.addColorStop(1, "rgba(180,230,255,0)");
  ctx.strokeStyle = tg; ctx.lineWidth = 5 * ZOOM; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cpp.x, cpp.y); ctx.lineTo(cpp.x + Math.cos(tAng) * tailLen, cpp.y + Math.sin(tAng) * tailLen); ctx.stroke();
  ctx.fillStyle = "#dff4ff";
  ctx.beginPath(); ctx.arc(cpp.x, cpp.y, 8 * ZOOM, 0, TAU); ctx.fill();
  ctx.font = "bold " + Math.max(11, 12 * ZOOM) + "px 'Segoe UI', sans-serif";
  ctx.textAlign = "center"; ctx.fillStyle = "#dfe8ff";
  ctx.fillText("Comet Longtail", cpp.x, cpp.y - 16);

  // bodies + port
  for (const b of BODIES) drawBody(b, t);
  drawBody(PORT, t);

  // autopilot line
  if (S.autopilot && S.state === "playing") {
    const a = worldToScreen(S.autopilot.x, S.autopilot.y);
    const s = worldToScreen(S.ship.x, S.ship.y);
    ctx.strokeStyle = "rgba(127,227,255,0.45)";
    ctx.setLineDash([6, 8]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(a.x, a.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(127,227,255,0.9)";
    ctx.beginPath(); ctx.arc(a.x, a.y, 14, 0, TAU); ctx.stroke();
    ctx.font = "bold 11px 'Segoe UI', sans-serif"; ctx.textAlign = "center";
    ctx.fillStyle = "#7fe3ff";
    ctx.fillText("▸ " + S.autopilot.label.toUpperCase(), a.x, a.y - 22);
  }

  // particles
  for (const p of S.particles) {
    const pp = worldToScreen(p.x, p.y);
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(pp.x, pp.y, p.size * ZOOM, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // ship
  drawShip(t);

  // off-screen indicators for uncharted targets
  if (S.state === "playing") {
    ctx.font = "bold 12px 'Segoe UI', sans-serif";
    for (const b of BODIES) {
      if (S.charted[b.id]) continue;
      const p = worldToScreen(b.x, b.y);
      if (p.x > -40 && p.x < CW + 40 && p.y > -40 && p.y < CH + 40) continue;
      const cx = clamp(p.x, 26, CW - 26), cy0 = clamp(p.y, 80, CH - 26);
      // keep clear of the minimap in the bottom-left corner
      const cy = (cx < 240 && cy0 > 540) ? 540 : cy0;
      const ang = Math.atan2(p.y - cy, p.x - cx);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
      ctx.fillStyle = "rgba(255,233,168,0.9)";
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = "rgba(255,233,168,0.9)"; ctx.textAlign = "center";
      ctx.fillText(b.name, cx, cy + 20);
    }
  }
}

/* ---------------- main loop ---------------- */
let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  const t = now / 1000;
  if (S.state === "playing") update(dt);
  else if (S.state === "title") {
    // slow cinematic pan around the star on the title screen
    S.camX = STAR.x + Math.cos(t * 0.05) * 500;
    S.camY = STAR.y + Math.sin(t * 0.05) * 380;
    S.ship.x = 1450; S.ship.y = 1150;
  }
  render(t);
  requestAnimationFrame(loop);
}

/* ---------------- screenshot scenes (real, reachable game states) ---------------- */
function sceneExplore() {
  resetWorld();
  S.ship = { x: 2310, y: 1610, vx: 40, vy: 30, angle: 0.7, thrusting: true };
  S.fuel = 72; S.hull = 88; S.salvage = 46; S.data = 6; S.credits = 120;
  S.charted = { cinder: true, kethra: true };
  S.camX = 2320; S.camY = 1620;
  S.log = [];
  S.time = 0;
  addLog("Expedition launched from Port Meridian. Seven sites to chart.");
  S.time = 134;
  addLog("<span class='tag'>CHARTED · Cinder.</span> Cinder — a scorched iron world. Surface 412°C. <span class='tag'>+3 DATA</span>");
  S.time = 208;
  addLog("<span class='tag'>CHARTED · Kethra.</span> Kethra — ringed gas giant. <span class='tag'>+3 DATA</span>");
  S.time = 241;
  addLog("Salvaged debris in the Shattered Belt. <span class='tag'>+8 SALVAGE</span>");
  S.time = 277;
  addLog("Approaching Verdania — garden world in range. Press E to scan.");
  setState("playing");
  toast("APPROACHING VERDANIA — PRESS E TO SCAN", 6000);
}
function sceneLog() {
  resetWorld();
  S.ship = { x: 1560, y: 1120, vx: 0, vy: 0, angle: -1.2, thrusting: false };
  S.fuel = 96; S.hull = 100; S.salvage = 120; S.data = 19; S.credits = 480;
  S.charted = { cinder: true, verdania: true, kethra: true, nivalis: true, ember: true, wayfarer: true };
  S.camX = 1560; S.camY = 1120;
  S.log = [];
  S.time = 0;
  addLog("Expedition launched from Port Meridian. Seven sites to chart.");
  S.time = 134;
  addLog("<span class='tag'>CHARTED · Cinder.</span> Cinder — a scorched iron world. <span class='tag'>+3 DATA</span>");
  S.time = 280;
  addLog("<span class='tag'>CHARTED · Verdania.</span> Verdania — oceans, forests, breathable air. <span class='tag'>+3 DATA</span>");
  S.time = 365;
  addLog("<span class='tag'>CHARTED · Kethra.</span> Kethra — ringed gas giant. <span class='tag'>+3 DATA</span>");
  S.time = 511;
  addLog("<span class='tag'>CHARTED · Nivalis.</span> Nivalis — a frozen ocean world. <span class='tag'>+3 DATA</span>");
  S.time = 597;
  addLog("<span class='tag'>CHARTED · Ember.</span> Ember — volcanic world, rivers of lava. <span class='tag'>+3 DATA</span>");
  S.time = 648;
  addLog("<span class='tag'>CHARTED · Wayfarer-9.</span> Derelict station. Logs mention the Meridian. <span class='tag'>+2 DATA</span>");
  S.time = 684;
  addLog("Docked at Port Meridian — refuelled, hull patched, sold 46 salvage for <span class='tag'>+276 CREDITS</span>.");
  setState("playing");
  toast("ONE SITE REMAINS — THE WHISPER", 6000);
}
function sceneComplete() {
  resetWorld();
  S.time = 872;
  S.salvage = 132; S.data = 22; S.credits = 640; S.fuel = 64; S.hull = 91;
  S.charted = { cinder: true, verdania: true, kethra: true, nivalis: true, ember: true, wayfarer: true, anomaly: true };
  S.ship = { x: 1500, y: 1050, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false };
  S.camX = 1500; S.camY = 1050;
  S.stats = { time: "14:32", salvage: 132, data: 22, credits: 640, bonus: 0, total: 860 };
  $("finalStats").innerHTML =
    `<div>Mission time <b>14:32</b></div><div>Sites charted <b>7 / 7</b></div>` +
    `<div>Salvage recovered <b>132</b></div><div>Science data <b>22</b></div>` +
    `<div>Credits earned <b>640</b></div><div>Time bonus <b>+0</b></div>` +
    `<div>EXPEDITION SCORE <b>860</b></div><div>Ship condition <b>91% hull</b></div>`;
  setState("complete");
}

/* ---------------- boot ---------------- */
(function boot() {
  renderLog();
  updateHUD();
  const params = new URLSearchParams(location.search);
  const scene = params.get("scene");
  if (scene === "explore") sceneExplore();
  else if (scene === "log") sceneLog();
  else if (scene === "complete") sceneComplete();
  else setState("title");
  requestAnimationFrame(loop);
  // expose a tiny hook for automated play-testing
  window.__game = { S, startGame, BODIES, PORT, STAR, sceneExplore, sceneLog, sceneComplete };
})();
