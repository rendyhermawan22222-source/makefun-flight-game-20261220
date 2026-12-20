// EMBERLINE AIRLIFT — entry point: canvas, input, screen routing, screenshot staging.
// Staging (?shot=1..4) arranges real game states for the dossier screenshots; it changes
// nothing about play and is reachable only via the query string.
import { Game, clamp } from "./engine.js";
import { SORTIES } from "./data.js";
import { W, H, drawBoard, drawShop, drawLog, drawCockpit, drawChase, drawDecision, drawResult, drawHelp, drawPause, drawToastOnly } from "./render.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const g = new Game();
window.__emberline = g; // handy for automated play-testing

function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener("resize", fitCanvas);
fitCanvas();

function draw() {
  if (g.screen === "board") drawBoard(ctx, g);
  else if (g.screen === "shop") drawShop(ctx, g);
  else if (g.screen === "log") drawLog(ctx, g);
  else if (g.screen === "fly") {
    if (g.f.view === "cockpit") drawCockpit(ctx, g); else drawChase(ctx, g);
  }
  if (g.overlay === "decision") drawDecision(ctx, g);
  else if (g.overlay === "result") drawResult(ctx, g);
  else if (g.overlay === "help") drawHelp(ctx, g);
  else if (g.overlay === "pause") drawPause(ctx, g);
  drawToastOnly(ctx, g);
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  g.update(dt);
  draw();
  requestAnimationFrame(frame);
}

// ---- screenshot staging: real states, arranged ----
function stage(shot) {
  const c = g.career;
  if (shot === 1) {
    // Cockpit storm decision: sortie 10 medevac into the Banshee front, mid-decision.
    c.completed = [1, 2, 3, 4, 5, 7]; c.feats = [1, 2, 3, 5, 13, 16, 17];
    c.refits = [3, 7, 11, 15, 18]; c.credits = 4820; c.payEarned = 5310; c.cleanLandings = 4;
    c.damage = { engine: 8, wing: 14, gear: 6, floats: 10, prop: 18 };
    g.startSortie(SORTIES[9]);
    Object.assign(g.f, { phase: "air", x: 24, y: 17, hdg: 52, alt: 3400, spd: 138, vs: -240, throttle: 0.82, roll: -9, pitch: -3, fuel: 63, time: 412, turbulence: 0.9, rain: 1, patient: 71 });
    g.overlay = "decision"; g.f.decisionDone = false;
    g.blackBox("WEATHER DECISION POINT — Squall Front 'Banshee': gusts 38 kt, rain shafts.");
  } else if (shot === 2) {
    c.completed = [1, 2, 3, 4, 5, 7, 9]; c.feats = [1, 2, 3, 5, 10, 13, 16, 17];
    c.refits = [3, 7, 11, 15, 18, 21]; c.credits = 5210; c.payEarned = 6040; c.cleanLandings = 5;
    c.damage = { engine: 8, wing: 14, gear: 22, floats: 10, prop: 18 };
    g.selected = 15; g.screen = "board";
  } else if (shot === 3) {
    // Chase view: water-drop approach to Ember Isle ring, ash plume behind.
    c.completed = [1, 2, 3, 4, 5, 7, 9, 10]; c.feats = [1, 2, 3, 5, 8, 10, 13, 16, 17];
    c.refits = [3, 5, 7, 11, 15, 18, 21]; c.credits = 6130; c.payEarned = 7130; c.cleanLandings = 6;
    c.damage = { engine: 12, wing: 14, gear: 9, floats: 16, prop: 31 };
    g.startSortie(SORTIES[7]);
    Object.assign(g.f, { phase: "air", view: "chase", x: 28, y: 70.8, hdg: 32, alt: 2100, spd: 112, vs: -420, throttle: 0.58, roll: 14, pitch: -5, fuel: 71, time: 538, turbulence: 0.3, rain: 0 });
    g.f.decisionDone = true;
    g.say("Fire boss on radio: 'Ring is lit, pilot — drop when ready, watch the plume drift!'");
  } else if (shot === 4) {
    c.completed = [1, 2, 3, 4, 5, 6, 7, 9, 10, 13, 14, 15];
    c.feats = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 16, 17, 18, 20, 25, 27];
    c.refits = [1, 2, 3, 5, 7, 9, 11, 13, 15, 18, 21, 23];
    c.credits = 8940; c.payEarned = 12480; c.cleanLandings = 9;
    c.damage = { engine: 24, wing: 31, gear: 18, floats: 12, prop: 44 };
    g.logSeason("Sortie 15 'Marta's Appendix' complete — 1,620 cr. Marta waved from the stretcher; the Banshee front arrived twenty minutes after we left.");
    g.logSeason("Feat earned: Wise Divert — diverted to Saltmarsh Row in fog, still delivered the exam papers by boat and stubbornness.");
    g.logSeason("Refit fitted: Stormscope Lightning Mapper (1,600 cr). Mara: 'Now you can see the Banshee coming. Try acting surprised anyway.'");
    g.blackBox("DECISION: PRESS ON through Squall Front 'Banshee'. Crew of one, vote unanimous.");
    g.blackBox("TOUCHDOWN Widow's Tooth — sink 310 fpm, 74 kt, crosswind 21 kt.");
    g.blackBox("DAMAGE PROP +11% (ash erosion) → 44%");
    g.screen = "log";
  }
  g.tick = 12.5; // freeze a lively but stable frame for the render
  draw();
}
const shot = new URLSearchParams(location.search).get("shot");
if (shot) {
  stage(Number(shot));
  // keep drawing (toast timers etc.) but hold the staged state steady
  setInterval(draw, 250);
} else {
  requestAnimationFrame(frame);
}

// ---- input ----
window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  g.sound.ensure();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) e.preventDefault();
  g.keys.add(key === " " ? "space" : key);
  if (key === "m") { g.say(g.sound.toggleMute() ? "Sound muted." : "Sound on — engine, wind, rain, radio."); return; }
  if (g.overlay === "help") { if (key === "h" || key === "escape") g.overlay = null; return; }
  if (key === "h") { g.overlay = "help"; return; }
  if (g.overlay === "decision") {
    if (key === "1") g.decide(1); else if (key === "2") g.decide(2); else if (key === "3") g.decide(3);
    return;
  }
  if (g.overlay === "result") {
    if (key === "enter" || key === "b") { g.screen = "board"; g.overlay = null; g.f = null; }
    else if (key === "s") { g.screen = "shop"; g.overlay = null; g.f = null; }
    else if (key === "l") { g.screen = "log"; g.overlay = null; g.f = null; }
    return;
  }
  if (g.overlay === "pause") {
    if (key === "p" || key === "escape") g.overlay = null;
    else if (key === "q") { g.overlay = null; g.screen = "board"; g.f = null; }
    return;
  }
  if (g.screen === "board") {
    if (key === "arrowdown") g.selected = Math.min(18, g.selected + 1);
    else if (key === "arrowup") g.selected = Math.max(1, g.selected - 1);
    else if (key === "enter") g.startSortie(SORTIES[g.selected - 1]);
    else if (key === "s") g.screen = "shop";
    else if (key === "l") g.screen = "log";
  } else if (g.screen === "shop") {
    if (key === "arrowdown") g.shopSel = Math.min(23, g.shopSel + 1);
    else if (key === "arrowup") g.shopSel = Math.max(0, g.shopSel - 1);
    else if (key === "arrowright") g.shopSel = Math.min(23, g.shopSel + 12);
    else if (key === "arrowleft") g.shopSel = Math.max(0, g.shopSel - 12);
    else if (key === "enter") g.buyRefit(g.shopSel);
    else if (key === "r") g.repairAll();
    else if (key === "b" || key === "escape") g.screen = "board";
  } else if (g.screen === "log") {
    if (key === "b" || key === "escape") g.screen = "board";
    else if (key === "s") g.screen = "shop";
  } else if (g.screen === "fly") {
    if (key === "c") g.f.view = g.f.view === "cockpit" ? "chase" : "cockpit";
    else if (key === "p" || key === "escape") g.overlay = "pause";
    else if (key === " ") g.dropWater();
    else if (key === "b" && g.f.phase === "ground" && g.f.spd < 5) { g.screen = "board"; g.f = null; }
  }
});
window.addEventListener("keyup", (e) => {
  const key = e.key.toLowerCase();
  g.keys.delete(key === " " ? "space" : key);
});
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
canvas.addEventListener("mousedown", (e) => {
  g.sound.ensure();
  const p = canvasPos(e); g.mouse = { ...p, down: true };
  if (g.screen === "board" && p.x < 584 && p.y > 120 && p.y < 570) {
    const idx = clamp(Math.floor((p.y - 123) / 24) + 1, 1, 18);
    if (idx === g.selected && e.detail === 2) g.startSortie(SORTIES[idx - 1]);
    else g.selected = idx;
  }
  if (g.screen === "shop" && p.y > 120 && p.y < 620) {
    const col = p.x > 438 ? 1 : 0, row = clamp(Math.floor((p.y - 124) / 40), 0, 11);
    const idx = col * 12 + row;
    if (idx === g.shopSel && e.detail === 2) g.buyRefit(idx); else g.shopSel = idx;
  }
});
canvas.addEventListener("mousemove", (e) => { const p = canvasPos(e); g.mouse.x = p.x; g.mouse.y = p.y; });
window.addEventListener("mouseup", () => { g.mouse.down = false; });
