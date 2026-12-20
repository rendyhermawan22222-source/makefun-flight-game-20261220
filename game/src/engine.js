// EMBERLINE AIRLIFT — engine: career state, flight model, weather decisions,
// per-part damage, black-box recorder, feats. Rendering lives in render.js.
import { ISLANDS, SORTIES, REFITS, FEATS, RANKS, PARTS, WEATHER_SYSTEMS, islandById, distNm, bearingDeg } from "./data.js";
import { SoundDeck } from "./audio.js";

// Deterministic RNG so scenery, turbulence and screenshot staging are reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const angDiff = (a, b) => ((a - b + 540) % 360) - 180; // signed smallest difference
export const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export class Game {
  constructor() {
    this.sound = new SoundDeck();
    this.screen = "board";           // board | fly | shop | log
    this.overlay = null;             // help | pause | decision | result
    this.selected = 1;               // selected sortie number on the board
    this.shopSel = 0;
    this.tick = 0;
    this.rng = mulberry32(20261220);
    this.career = {
      credits: 2600, completed: [], feats: [], refits: [],
      damage: Object.fromEntries(PARTS.map((p) => [p.id, 0])),
      log: [], blackbox: [], cleanLandings: 0, divertsFailed: 0, payEarned: 0,
      counters: { mail: 0, medevac: 0, fires: 0, rescues: 0, urgent: 0, tooth: 0, cleanStreak: 0 },
    };
    this.f = null;                   // active flight
    this.toast = ""; this.toastT = 0;
    this.keys = new Set();
    this.mouse = { x: 640, y: 360, down: false };
    this.logSeason("Season opened at Port Sable. Mara Quinn pinned 18 contracts to the board; the Banshee front is already muttering offshore.");
    this.blackBox("RECORDER ARMED — Ember Moth, Port Sable ramp. All decisions timestamped.");
  }

  // ---------- career helpers ----------
  rank() { let r = RANKS[0][1]; for (const [n, name] of RANKS) if (this.career.completed.length >= n) r = name; return r; }
  score() {
    const c = this.career, dmg = Object.values(c.damage).reduce((a, b) => a + b, 0);
    return Math.max(0, Math.round(1000 * c.completed.length + c.payEarned + 250 * c.feats.length +
      40 * c.cleanLandings - 6 * dmg - 150 * c.divertsFailed));
  }
  hasRefit(stat) { return this.career.refits.some((id) => REFITS[id - 1].stat === stat); }
  logSeason(text) { this.career.log.unshift({ day: 1 + this.career.completed.length, text }); }
  blackBox(text) { this.career.blackbox.unshift({ t: this.f ? fmtTime(this.f.time) : "00:00", text }); if (this.career.blackbox.length > 40) this.career.blackbox.pop(); }
  say(text) { this.toast = text; this.toastT = 4.5; }
  awardFeat(id) {
    if (this.career.feats.includes(id)) return;
    this.career.feats.push(id);
    const f = FEATS[id - 1];
    this.say(`★ FEAT EARNED — ${f.name}: ${f.desc}`);
    this.logSeason(`Feat earned: ${f.name} — ${f.desc}`);
    this.sound.chime();
  }
  checkCareerFeats() {
    const c = this.career, n = c.completed.length;
    if (n >= 6) this.awardFeat(17);
    if (n >= 12) this.awardFeat(18);
    if (n >= 18) this.awardFeat(19);
    if (c.refits.length >= 8) this.awardFeat(20);
    if (c.refits.length >= 16) this.awardFeat(21);
    if (c.counters.cleanStreak >= 5) this.awardFeat(23);
    if (c.counters.urgent >= 3) this.awardFeat(25);
    if (c.counters.fires >= 4) this.awardFeat(26);
    if (c.counters.rescues >= 2) this.awardFeat(27);
    if (c.counters.tooth >= 3) this.awardFeat(11);
  }
  damagePart(id, amount, why) {
    const c = this.career;
    const before = c.damage[id];
    c.damage[id] = clamp(c.damage[id] + amount, 0, 100);
    if (amount >= 4) this.blackBox(`DAMAGE ${id.toUpperCase()} +${Math.round(amount)}% (${why}) → ${Math.round(c.damage[id])}%`);
    if (before < 70 && c.damage[id] >= 70) { this.sound.horn(); this.say(`⚠ ${id.toUpperCase()} at ${Math.round(c.damage[id])}% — repair before it fails.`); }
  }
  repairAll() {
    const c = this.career;
    let cost = 0;
    for (const p of PARTS) cost += Math.ceil(c.damage[p.id] / 10) * p.repairPer10;
    if (cost === 0) { this.say("Hangar chief: 'She's already clean, pilot.'"); return; }
    if (c.credits < cost) { this.say(`Repairs cost ${cost} cr — you have ${c.credits} cr. Fly gentle and earn.`); return; }
    c.credits -= cost;
    for (const p of PARTS) c.damage[p.id] = 0;
    this.logSeason(`Full repair in the Port Sable hangar: ${cost} credits. The Ember Moth smells of fresh dope and optimism.`);
    this.say(`Repaired all parts for ${cost} cr.`);
    this.sound.chime();
  }
  buyRefit(idx) {
    const r = REFITS[idx], c = this.career;
    if (c.refits.includes(r.id)) { this.say(`${r.name} already fitted.`); return; }
    if (c.credits < r.cost) { this.say(`${r.name} costs ${r.cost} cr — balance ${c.credits} cr.`); return; }
    c.credits -= r.cost; c.refits.push(r.id);
    this.logSeason(`Refit fitted: ${r.name} (${r.cost} cr). ${r.desc}`);
    this.say(`Fitted: ${r.name}`);
    if (r.id === 24) this.awardFeat(22);
    this.checkCareerFeats();
    this.sound.chime();
  }

  // ---------- flight ----------
  startSortie(sortie) {
    const from = islandById(sortie.from), to = islandById(sortie.to);
    const wx = WEATHER_SYSTEMS.find((w) => w.id === sortie.weather);
    this.f = {
      sortie, wx, phase: "ground", view: "cockpit", time: 0,
      x: from.x, y: from.y, hdg: from.hdg, alt: from.elev, spd: 0, vs: 0,
      throttle: 0, pitch: 0, roll: 0, fuel: 100, target: to, diverted: false,
      decisionDone: false, decisionAt: 0.42 + this.rng() * 0.15, progress0: distNm(from, to),
      turbulence: 0, rain: 0, ice: 0, dropped: false, found: sortie.kind !== "rescue",
      patient: sortie.kind === "medevac" ? 100 : null, result: null, dusk: sortie.n >= 15,
      windKt: sortie.weather === "xwind" ? 24 : 12, windFrom: (to.hdg + 80) % 360,
      msg: `${sortie.dispatcher}: "${sortie.brief}"`,
    };
    this.screen = "fly"; this.overlay = null;
    this.blackBox(`SORTIE ${sortie.n} "${sortie.title}" — ${from.name} → ${to.name}, ${distNm(from, to).toFixed(0)} nm, weather: ${wx.name}.`);
    this.sound.ensure(); this.sound.radio();
  }
  distToTarget() { return Math.hypot(this.f.x - this.f.target.x, this.f.y - this.f.target.y); }
  nearestAlternate() {
    const f = this.f;
    return ISLANDS.filter((i) => i.id !== f.target.id && i.id !== f.sortie.from)
      .sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];
  }
  decide(choice) {
    const f = this.f; if (!f || this.overlay !== "decision") return;
    this.overlay = null; f.decisionDone = true;
    if (choice === 1) {
      f.turbulence = 1; f.rain = f.wx.id === "front" ? 1 : 0.4;
      this.blackBox(`DECISION: PRESS ON through ${f.wx.name}. Crew of one, vote unanimous.`);
      this.say("Pressing on. Hands tight, eyes out. The Moth shudders but holds.");
      if (f.wx.id === "front") this.awardFeat(5);
      if (f.wx.id === "ash" && f.alt < 1500) this.awardFeat(8);
      if (f.wx.id === "icing") { f.ice = Math.min(100, f.ice + 45); }
      if (f.wx.id === "ash") this.damagePart("prop", this.hasRefit("prop") ? 4 : 11, "ash erosion");
      if (f.wx.id === "front") { this.damagePart("wing", this.hasRefit("wing") ? 3 : 8, "squall turbulence"); this.damagePart("cargo" in this.career.damage ? "gear" : "floats", 3, "turbulence slam"); }
    } else if (choice === 2) {
      const alt = this.nearestAlternate();
      f.diverted = true; f.originalTarget = f.target; f.target = alt; f.turbulence = 0.25; f.rain = 0.2;
      this.blackBox(`DECISION: DIVERT to ${alt.name} (${alt.strip}). Patient/cargo stays aboard; pay at 70% on arrival.`);
      this.say(`Diverting to ${alt.name}. Mara is already phoning ahead — the kettle will be on.`);
      this.sound.radio();
    } else {
      f.target = islandById(f.sortie.from); f.returning = true; f.turbulence = 0.2;
      this.blackBox(`DECISION: TURN BACK to ${f.target.name}. Sortie aborted; no pay, no shame.`);
      this.say("Turning back. The archipelago will still be there tomorrow — so will you.");
    }
  }
  finishSortie(outcome, detail) {
    const f = this.f, c = this.career, s = f.sortie;
    let pay = 0;
    if (outcome === "complete") {
      pay = Math.round(s.pay * (f.diverted ? 0.7 : 1));
      c.credits += pay; c.payEarned += pay;
      if (!c.completed.includes(s.n)) c.completed.push(s.n);
      if (s.kind === "mail") { c.counters.mail++; this.awardFeat(1); if (s.n === 14 && Object.values(c.damage).every((d) => d < 5)) this.awardFeat(4); }
      if (s.kind === "medevac") { c.counters.medevac++; if (f.time < 1500) this.awardFeat(2); if (f.fuel > 35) this.awardFeat(15); }
      if (s.kind === "waterdrop") { c.counters.fires++; }
      if (s.kind === "rescue") { c.counters.rescues++; }
      if (s.urgency === 3) c.counters.urgent++;
      if (s.to === "widow") c.counters.tooth++;
      if (f.diverted) this.awardFeat(6);
      if (f.dusk) this.awardFeat(12);
      if (s.n === 18) this.awardFeat(28);
      const hurt = Object.values(c.damage).filter((d) => d >= 25).length;
      if (hurt >= 3) this.awardFeat(24);
      this.logSeason(`Sortie ${s.n} "${s.title}" complete${f.diverted ? " via divert" : ""} — ${pay} cr. ${s.contact} sends thanks via ${s.dispatcher.split(" (")[0]}.`);
    } else if (outcome === "abort") {
      this.logSeason(`Sortie ${s.n} "${s.title}" aborted — returned to ${islandById(s.from).name}. ${detail}`);
    } else {
      c.divertsFailed++;
      this.logSeason(`Sortie ${s.n} "${s.title}" failed — ${detail} The Moth will fly again after repairs.`);
    }
    this.blackBox(`SORTIE END: ${outcome.toUpperCase()} — ${detail} Pay ${pay} cr. Fuel ${Math.round(f.fuel)}%.`);
    f.result = { outcome, detail, pay };
    this.overlay = "result";
    this.checkCareerFeats();
    if (outcome === "complete") this.sound.chime(); else this.sound.horn();
  }
  dropWater() {
    const f = this.f;
    if (!f || f.sortie.kind !== "waterdrop" || f.dropped || f.phase !== "air") return;
    const d = this.distToTarget(), agl = f.alt - f.target.elev;
    f.dropped = true;
    this.sound.splash();
    if (d < 1.6 && agl > 200 && agl < 1600) {
      const inner = d < 0.7;
      if (inner) this.awardFeat(3);
      this.blackBox(`WATER DROP ${inner ? "INNER RING" : "on target"} at ${Math.round(agl)} ft AGL, ${d.toFixed(2)} nm from ring centre.`);
      this.finishSortie("complete", inner ? "Eight hundred litres straight down the throat of the fire. Steam, cheers on the radio, done." : "The drop straddles the ring and knocks the fire flat. " + f.sortie.contact + " confirms: contained.");
    } else {
      this.blackBox(`WATER DROP MISSED — ${d.toFixed(1)} nm out at ${Math.round(agl)} ft AGL. Tank empty.`);
      this.finishSortie("failed", "The drop fell wide and the fire took the stand. Refill, rethink the crosswind aim-off, try again.");
    }
  }
  update(dt) {
    this.tick += dt;
    if (this.toastT > 0) this.toastT -= dt;
    const f = this.f;
    if (this.screen !== "fly" || !f || this.overlay === "pause" || this.overlay === "result") {
      this.sound.update(0, 0, 0, false);
      return;
    }
    f.time += dt;
    const k = this.keys;
    // Controls: W/S throttle, arrows pitch/roll, A/D rudder, mouse drag steers gently.
    if (k.has("w")) f.throttle = clamp(f.throttle + dt * 0.55, 0, 1);
    if (k.has("s")) f.throttle = clamp(f.throttle - dt * 0.55, 0, 1);
    const pitchIn = (k.has("arrowup") ? -1 : 0) + (k.has("arrowdown") ? 1 : 0);
    const rollIn = (k.has("arrowleft") ? -1 : 0) + (k.has("arrowright") ? 1 : 0) + (k.has("a") ? -0.6 : 0) + (k.has("d") ? 0.6 : 0);
    f.pitch = lerp(f.pitch, pitchIn * 14, dt * 3);
    f.roll = lerp(f.roll, rollIn * 42, dt * 2.6);
    if (this.mouse.down && f.phase === "air") {
      f.roll = clamp(f.roll + (this.mouse.x - 640) / 28, -55, 55);
      f.pitch = clamp(f.pitch + (this.mouse.y - 360) / 40, -16, 16);
    }
    const dmg = this.career.damage;
    const powerCap = 1 - dmg.engine / 220 - dmg.prop / 300;
    const maxSpd = (this.hasRefit("speed") ? 174 : 165) * powerCap;
    const stall = 58 + f.ice * 0.18 + dmg.wing * 0.12 - (this.hasRefit("stall") ? 8 : 0);
    const targetSpd = f.throttle * maxSpd - Math.max(0, f.pitch) * 2.2 + Math.min(0, f.pitch) * 1.4;
    f.spd = lerp(f.spd, Math.max(0, targetSpd), dt * (f.phase === "ground" ? 0.35 : 0.5));
    if (f.phase === "ground" && f.spd > 62) {
      f.phase = "air"; f.alt += 30;
      this.blackBox(`AIRBORNE off ${islandById(f.sortie.from).name} at ${Math.round(f.spd)} kt. Gear up, heart up.`);
      this.say("Airborne! Climb out, turn toward the ring, mind the forecast panel.");
    }
    if (f.phase === "air") {
      f.hdg = (f.hdg + f.roll * dt * 0.55 + 360) % 360;
      const climbCap = 1400 * powerCap;
      f.vs = clamp(f.pitch * 95 - f.ice * 6, -1800, climbCap);
      if (f.spd < stall) { f.vs -= (stall - f.spd) * 38; if (Math.random() < dt * 2) this.say("⚠ STALL — nose down, power up!"); }
      f.alt += f.vs * dt / 60;
      // Weather texture: turbulence, icing accretion, ash, fog are felt, not just labelled.
      if (f.turbulence > 0) { f.alt += (this.rng() - 0.5) * 90 * f.turbulence; f.roll += (this.rng() - 0.5) * 7 * f.turbulence; }
      if (f.wx.id === "icing" && f.alt > 6000 && !this.hasRefit("icing")) f.ice = clamp(f.ice + dt * 1.1, 0, 100);
      if (f.alt < 4500) f.ice = clamp(f.ice - dt * 2.2, 0, 100);
      if (f.patient !== null) f.patient = clamp(f.patient - dt * (f.turbulence > 0.5 ? 0.55 : 0.28), 0, 100);
      const nmPerSec = f.spd / 3600 * 12; // 12× time compression keeps sorties ~2 minutes
      const rad = f.hdg * Math.PI / 180;
      f.x += Math.sin(rad) * nmPerSec * dt;
      f.y += Math.cos(rad) * nmPerSec * dt;
      f.fuel = clamp(f.fuel - dt * (0.16 + f.throttle * 0.34) * (this.hasRefit("fuel") ? 0.78 : 1), 0, 100);
      if (f.fuel <= 0) { f.throttle = 0; this.say("⚠ TANKS DRY — glide for the nearest strip!"); }
      // The land-or-divert moment.
      const progress = 1 - this.distToTarget() / Math.max(1, f.progress0);
      if (!f.decisionDone && !f.returning && progress > f.decisionAt && this.overlay !== "decision") {
        this.overlay = "decision";
        this.blackBox(`WEATHER DECISION POINT — ${f.wx.name}: ${f.wx.effect}.`);
        this.sound.horn(); this.sound.radio();
      }
      // Rescue search: the target is "found" inside the search ring.
      if (f.sortie.kind === "rescue" && !f.found && this.distToTarget() < 3.2) {
        f.found = true;
        this.say(`🔦 SPOTTED — ${f.sortie.contact} waves from below. Land close and gentle.`);
        this.blackBox(`RESCUE TARGET SPOTTED at ${fmtTime(f.time)}.`);
        if (f.time < 180) this.awardFeat(16);
        this.sound.radio();
      }
      this.tryLand(stall);
    }
    this.sound.update(f.throttle, f.spd, f.rain, f.phase === "air");
  }
  tryLand(stall) {
    const f = this.f;
    // Nearest strip under the wheels?
    let best = null, bestD = 1e9;
    for (const isl of ISLANDS) {
      const d = Math.hypot(isl.x - f.x, isl.y - f.y);
      if (d < bestD) { bestD = d; best = isl; }
    }
    const agl = f.alt - best.elev;
    if (bestD > 1.35 || agl > 26) return;
    const sink = -f.vs;
    const xwind = Math.abs(Math.sin((f.windFrom - best.hdg) * Math.PI / 180)) * f.windKt;
    f.alt = best.elev; f.phase = "ground";
    this.sound.thump(sink > 650);
    if (sink > 950 || f.spd > 128) {
      this.damagePart("gear", 34, "arrival, not landing"); this.damagePart("floats", 22, "arrival, not landing");
      this.damagePart("wing", 16, "arrival, not landing");
      this.finishSortie("failed", `Hard arrival at ${best.name} (${Math.round(sink)} fpm, ${Math.round(f.spd)} kt). Gear folded, pride dented, everyone alive.`);
      return;
    }
    if (sink > 520) { this.damagePart("gear", this.hasRefit("gear") ? 6 : 15, "firm touchdown"); this.career.counters.cleanStreak = 0; }
    else if (sink < 160) {
      this.career.cleanLandings++; this.career.counters.cleanStreak++;
      this.awardFeat(13); // Feather Touch
      if (f.spd < 78) this.awardFeat(14); // Short-Field Ace
    }
    if (xwind >= 20) this.awardFeat(10);
    if (f.wx.id === "fog" && best.id === f.target.id) this.awardFeat(7);
    if (f.ice > 55) this.awardFeat(9);
    this.blackBox(`TOUCHDOWN ${best.name} — sink ${Math.round(sink)} fpm, ${Math.round(f.spd)} kt, crosswind ${Math.round(xwind)} kt.`);
    if (f.returning && best.id === f.sortie.from) { this.finishSortie("abort", "Back on the ramp at " + best.name + ", kettle on."); return; }
    if (best.id === f.target.id) {
      if (f.sortie.kind === "waterdrop" && !f.dropped) { this.finishSortie("failed", "Landed with a full tank while the fire burned. Drop first (SPACE over the ring), land second."); return; }
      if (f.sortie.kind === "rescue" && !f.found) { this.finishSortie("failed", "Landed without finding them. Search the ring first — the searchlight helps."); return; }
      const extra = f.patient !== null ? ` Patient stability ${Math.round(f.patient)}% on handover to ${f.sortie.contact}.` : "";
      this.finishSortie("complete", `Wheels down at ${best.name} (${best.strip}). ${f.sortie.contact} meets the Moth at the strip edge.${extra}`);
      return;
    }
    // Landed somewhere else: a safe haven. Refuel a little, take off again toward target.
    f.fuel = clamp(f.fuel + 34, 0, 100); f.spd = 0; f.throttle = 0;
    this.say(`Safe at ${best.name}. Fuel +34%, locals curious. Throttle up (W) and continue to ${f.target.name}.`);
    this.blackBox(`HAVEN LANDING ${best.name} — refuelled, continuing to ${f.target.name}.`);
    f.phase = "ground";
  }
  forecast() {
    const f = this.f;
    if (!f) return [];
    const next = WEATHER_SYSTEMS[(WEATHER_SYSTEMS.findIndex((w) => w.id === f.wx.id) + 1) % WEATHER_SYSTEMS.length];
    const rows = [
      [`${f.wx.icon} NOW: ${f.wx.name}`, f.wx.effect],
      ["Wind", `${Math.round(f.windFrom)}° at ${f.windKt} kt${f.wx.id === "xwind" ? " — straight across the strip" : ""}`],
      ["Ceiling / vis", f.wx.id === "fog" ? "200 ft / 400 m — beacon approach" : f.wx.id === "front" ? "900 ft / 3 km in rain shafts" : "4,500 ft / 18 km"],
      ["Freezing level", f.wx.id === "icing" ? "5,800 ft — ice above, warmth below" : "9,500 ft"],
    ];
    if (this.hasRefit("weather")) rows.push([`${next.icon} NEXT (uplink)`, `${next.name} in ~40 min`]);
    else rows.push(["Next system", "unknown — fit the Satellite Uplink"]);
    return rows;
  }
}
export { ISLANDS, SORTIES, REFITS, FEATS, PARTS, WEATHER_SYSTEMS, islandById, distNm, bearingDeg };
