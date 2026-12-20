// EMBERLINE AIRLIFT — canvas rendering: contract board + route map, hangar shop,
// season log / damage / feats, cockpit and chase flight views, overlays.
// Density is deliberate: every screen carries the career's numbers on its face.
import { ISLANDS, SORTIES, REFITS, FEATS, PARTS, WEATHER_SYSTEMS, islandById, distNm, bearingDeg, ARCHIPELAGO, AIRLINE, AIRCRAFT, SCORE_FORMULA } from "./data.js";
import { clamp, lerp, angDiff, fmtTime, mulberry32 } from "./engine.js";

export const W = 1280, H = 720;
const INK = "#f3ead8", DIM = "#b9ac93", ACC = "#ffb454", TEAL = "#57c7b8", RED = "#ff6b5e", PANEL = "rgba(16,20,28,0.88)", LINE = "rgba(255,180,84,0.35)";

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = PANEL; rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = 1; rr(ctx, x, y, w, h, 10); ctx.stroke();
  if (title) { ctx.fillStyle = ACC; ctx.font = "bold 13px system-ui"; ctx.fillText(title, x + 12, y + 20); }
}
export function wrap(ctx, text, x, y, maxW, lh, maxLines = 6) {
  const words = text.split(" "); let line = "", lines = 0;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      ctx.fillText(line, x, y); y += lh; lines++; line = "";
      if (lines >= maxLines) return y;
    }
    line += word + " ";
  }
  if (line) ctx.fillText(line, x, y);
  return y + lh;
}
function header(ctx, g, title, sub) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#1b2436"); grad.addColorStop(0.55, "#141a26"); grad.addColorStop(1, "#0d1119");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // ember motes drifting up — the archipelago's namesake
  const rng = mulberry32(77);
  ctx.fillStyle = "rgba(255,160,70,0.5)";
  for (let i = 0; i < 46; i++) {
    const x = rng() * W, y = (rng() * H + g.tick * (6 + rng() * 14)) % H;
    ctx.beginPath(); ctx.arc(x, H - y, 1 + rng() * 1.8, 0, 7); ctx.fill();
  }
  ctx.fillStyle = ACC; ctx.font = "bold 30px Georgia, serif";
  ctx.fillText("EMBERLINE AIRLIFT", 28, 42);
  ctx.fillStyle = INK; ctx.font = "15px system-ui";
  ctx.fillText(title, 30, 66);
  ctx.fillStyle = DIM; ctx.font = "13px system-ui";
  ctx.fillText(sub, 30, 86);
  const c = g.career;
  ctx.textAlign = "right";
  ctx.fillStyle = INK; ctx.font = "bold 16px system-ui";
  ctx.fillText(`${g.rank()} · ${c.credits} cr · SCORE ${g.score()}`, W - 28, 40);
  ctx.fillStyle = DIM; ctx.font = "13px system-ui";
  ctx.fillText(`sorties ${c.completed.length}/18 · feats ${c.feats.length}/28 · refits ${c.refits.length}/24 · clean landings ${c.cleanLandings}`, W - 28, 62);
  ctx.font = "11.5px system-ui"; ctx.fillText(SCORE_FORMULA, W - 28, 82);
  ctx.textAlign = "left";
}
function footer(ctx, text) {
  ctx.fillStyle = "rgba(10,13,20,0.92)"; ctx.fillRect(0, H - 34, W, 34);
  ctx.fillStyle = DIM; ctx.font = "13px system-ui"; ctx.fillText(text, 28, H - 12);
}

// Route map: islands to scale (nm), routes from Port Sable, weather glyphs, selected leg lit.
export function drawMap(ctx, g, x, y, w, h, highlightTo) {
  panel(ctx, x, y, w, h, `ROUTE MAP — ${ARCHIPELAGO.toUpperCase()} (nm, north up)`);
  const mx = (nm) => x + w / 2 + nm * (w / 210), my = (nm) => y + h / 2 + 14 - nm * (h / 185);
  ctx.strokeStyle = "rgba(87,199,184,0.14)";
  for (let gx = -80; gx <= 80; gx += 20) { ctx.beginPath(); ctx.moveTo(mx(gx), y + 30); ctx.lineTo(mx(gx), y + h - 10); ctx.stroke(); }
  for (let gy = -60; gy <= 80; gy += 20) { ctx.beginPath(); ctx.moveTo(x + 10, my(gy)); ctx.lineTo(x + w - 10, my(gy)); ctx.stroke(); }
  const sable = islandById("sable");
  for (const isl of ISLANDS) {
    if (isl.id === "sable") continue;
    const lit = highlightTo === isl.id;
    ctx.strokeStyle = lit ? ACC : "rgba(243,234,216,0.22)";
    ctx.lineWidth = lit ? 2.4 : 1;
    ctx.setLineDash(lit ? [] : [4, 5]);
    ctx.beginPath(); ctx.moveTo(mx(sable.x), my(sable.y)); ctx.lineTo(mx(isl.x), my(isl.y)); ctx.stroke();
    ctx.setLineDash([]);
    if (lit) {
      ctx.fillStyle = ACC; ctx.font = "bold 12px system-ui";
      ctx.fillText(`${distNm(sable, isl).toFixed(0)} nm · ${String(Math.round(bearingDeg(sable, isl))).padStart(3, "0")}°`,
        (mx(sable.x) + mx(isl.x)) / 2 + 6, (my(sable.y) + my(isl.y)) / 2 - 6);
    }
  }
  // weather systems parked over their islands
  const wxSpots = [["front", "marrow"], ["fog", "fern"], ["ash", "ember"], ["icing", "tarn"], ["xwind", "widow"]];
  ctx.font = "19px system-ui";
  for (const [wid, iid] of wxSpots) {
    const isl = islandById(iid), wx = WEATHER_SYSTEMS.find((s) => s.id === wid);
    ctx.fillText(wx.icon, mx(isl.x) + 12, my(isl.y) - 12);
  }
  for (const isl of ISLANDS) {
    const px = mx(isl.x), py = my(isl.y);
    ctx.fillStyle = isl.hue;
    ctx.beginPath(); ctx.ellipse(px, py, 15, 9, isl.hdg * Math.PI / 180, 0, 7); ctx.fill();
    ctx.strokeStyle = "#0d1119"; ctx.lineWidth = 2.4;
    const a = isl.hdg * Math.PI / 180;
    ctx.beginPath(); ctx.moveTo(px - Math.sin(a) * 13, py + Math.cos(a) * 13); ctx.lineTo(px + Math.sin(a) * 13, py - Math.cos(a) * 13); ctx.stroke();
    const flip = isl.x > 55;
    ctx.textAlign = flip ? "right" : "left";
    ctx.fillStyle = INK; ctx.font = "bold 12.5px system-ui";
    ctx.fillText(isl.name, px + (flip ? -17 : 17), py + 1);
    ctx.fillStyle = DIM; ctx.font = "11px system-ui";
    ctx.fillText(`${isl.strip} · ${isl.len} ft · elev ${isl.elev}`, px + (flip ? -17 : 17), py + 15);
    ctx.textAlign = "left";
  }
  ctx.fillStyle = DIM; ctx.font = "11.5px system-ui";
  ctx.fillText("⛈ front · 🌫 fog · 🌋 ash · 🧊 icing · 🌬 crosswind — five systems, each forces a land-or-divert call.", x + 12, y + h - 12);
}

const KIND_ICON = { medevac: "✚", waterdrop: "💧", mail: "✉", rescue: "🔦", cargo: "📦", survey: "📷" };

export function drawBoard(ctx, g) {
  header(ctx, g, `Contract board — ${AIRLINE}, Port Sable`, `${AIRCRAFT}`);
  const sel = SORTIES[g.selected - 1];
  // left: 18 contracts
  panel(ctx, 24, 100, 560, 470, "CONTRACTS — ↑/↓ choose · ENTER fly · S hangar shop · L season log · H help");
  SORTIES.forEach((s, i) => {
    const y = 138 + i * 24, done = g.career.completed.includes(s.n), isSel = s.n === g.selected;
    if (isSel) { ctx.fillStyle = "rgba(255,180,84,0.16)"; rr(ctx, 34, y - 15, 540, 22, 5); ctx.fill(); }
    ctx.fillStyle = done ? TEAL : isSel ? INK : DIM;
    ctx.font = `${isSel ? "bold " : ""}13.5px system-ui`;
    const wx = WEATHER_SYSTEMS.find((w) => w.id === s.weather);
    ctx.fillText(`${done ? "✓" : "·"} ${String(s.n).padStart(2, "0")} ${KIND_ICON[s.kind]} ${s.title}`, 42, y);
    ctx.textAlign = "right";
    ctx.fillText(`${islandById(s.to).name} · ${wx.icon} · ${s.pay} cr ${"!".repeat(s.urgency)}`, 566, y);
    ctx.textAlign = "left";
  });
  // right: map + selected brief
  drawMap(ctx, g, 600, 100, 656, 300, sel.to);
  panel(ctx, 600, 412, 656, 158, `SORTIE ${sel.n} — ${sel.title.toUpperCase()} (${sel.kind.toUpperCase()})`);
  ctx.fillStyle = INK; ctx.font = "14px system-ui";
  const wx = WEATHER_SYSTEMS.find((w) => w.id === sel.weather);
  let y = wrap(ctx, sel.brief, 616, 452, 624, 19, 3);
  ctx.fillStyle = DIM; ctx.font = "13px system-ui";
  ctx.fillText(`Dispatcher: ${sel.dispatcher} · At the far end: ${sel.contact}`, 616, y + 4);
  ctx.fillText(`Route: Port Sable → ${islandById(sel.to).name} (${distNm(islandById("sable"), islandById(sel.to)).toFixed(0)} nm, ${islandById(sel.to).strip}, ${islandById(sel.to).len} ft) · Pay ${sel.pay} cr · Urgency ${"!".repeat(sel.urgency)}`, 616, y + 24);
  ctx.fillStyle = RED;
  ctx.fillText(`${wx.icon} Forecast: ${wx.name} — ${wx.effect}.`, 616, y + 44);
  ctx.fillStyle = ACC;
  wrap(ctx, `The call you'll have to make: ${wx.decision}`, 616, y + 64, 624, 17, 2);
  // bottom strip: aircraft damage mini-bars + dispatcher line
  panel(ctx, 24, 582, 1232, 92, "EMBER MOTH — AIRFRAME STATE (repair in hangar shop, key S) · BLACK BOX RECORDING ●");
  PARTS.forEach((p, i) => {
    const x = 44 + i * 244, d = g.career.damage[p.id];
    ctx.fillStyle = DIM; ctx.font = "12.5px system-ui"; ctx.fillText(p.name, x, 632);
    ctx.fillStyle = "rgba(255,255,255,0.12)"; rr(ctx, x, 640, 210, 12, 6); ctx.fill();
    ctx.fillStyle = d > 60 ? RED : d > 30 ? ACC : TEAL;
    if (d > 0) { rr(ctx, x, 640, 210 * d / 100, 12, 6); ctx.fill(); }
    ctx.fillStyle = INK; ctx.font = "bold 12.5px system-ui";
    ctx.fillText(d === 0 ? "sound" : `${Math.round(d)}% — ${p.symptom.length > 26 ? p.symptom.slice(0, 26) + "…" : p.symptom}`, x, 668);
  });
  footer(ctx, "ENTER fly selected sortie · ↑/↓ choose · S hangar shop (24 refits) · L season log + feats · H help · M mute · Mouse: click a contract, double-click to fly");
}

export function drawShop(ctx, g) {
  header(ctx, g, "Hangar shop — 24 refits for the Ember Moth", "Chief mechanic Dedi Prasetyo: 'Every refit earns its weight, pilot. Except the golden one. That earns its shine.'");
  panel(ctx, 24, 100, 800, 520, "REFITS — ↑/↓ choose · ENTER buy/fit · R repair all damage · B back to board");
  REFITS.forEach((r, i) => {
    const col = i < 12 ? 0 : 1, row = i % 12;
    const x = 40 + col * 398, y = 140 + row * 40, owned = g.career.refits.includes(r.id), isSel = i === g.shopSel;
    if (isSel) { ctx.fillStyle = "rgba(255,180,84,0.16)"; rr(ctx, x - 6, y - 16, 386, 36, 6); ctx.fill(); }
    ctx.fillStyle = owned ? TEAL : isSel ? INK : DIM;
    ctx.font = `${isSel ? "bold " : ""}13.5px system-ui`;
    ctx.fillText(`${owned ? "✓" : "·"} ${String(r.id).padStart(2, "0")} ${r.name}`, x, y);
    ctx.textAlign = "right"; ctx.fillText(owned ? "fitted" : `${r.cost} cr`, x + 374, y); ctx.textAlign = "left";
    ctx.fillStyle = DIM; ctx.font = "11.5px system-ui";
    ctx.fillText(r.desc, x + 22, y + 15);
  });
  // right: damage + repair bill
  panel(ctx, 840, 100, 416, 520, "DAMAGE & REPAIR BILL");
  let y = 148, total = 0;
  for (const p of PARTS) {
    const d = g.career.damage[p.id], cost = Math.ceil(d / 10) * p.repairPer10;
    total += cost;
    ctx.fillStyle = INK; ctx.font = "bold 14px system-ui"; ctx.fillText(p.name, 858, y);
    ctx.textAlign = "right"; ctx.fillStyle = d > 0 ? ACC : TEAL;
    ctx.fillText(d === 0 ? "sound" : `${Math.round(d)}% · ${cost} cr`, 1238, y); ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,0.12)"; rr(ctx, 858, y + 8, 380, 13, 6); ctx.fill();
    ctx.fillStyle = d > 60 ? RED : d > 30 ? ACC : TEAL;
    if (d > 0) { rr(ctx, 858, y + 8, 380 * d / 100, 13, 6); ctx.fill(); }
    ctx.fillStyle = DIM; ctx.font = "12px system-ui";
    ctx.fillText(`If it worsens: ${p.symptom}. Repair ${p.repairPer10} cr per 10%.`, 858, y + 40);
    y += 74;
  }
  ctx.fillStyle = INK; ctx.font = "bold 16px system-ui";
  ctx.fillText(`Repair everything: ${total} cr (balance ${g.career.credits} cr) — press R`, 858, y + 16);
  ctx.fillStyle = DIM; ctx.font = "13px system-ui";
  wrap(ctx, "Damage is per-part and honest: ash eats the prop, squalls bend the wing, arrivals fold the gear. Fly the weather well and the hangar stays cheap.", 858, y + 44, 380, 18, 4);
  footer(ctx, "ENTER buy selected refit · R repair all · B / ESC back to contract board · Refits are permanent for the season");
}

export function drawLog(ctx, g) {
  header(ctx, g, "Season log, black box & feats", "Everything the archipelago remembers about you — including the recorder's version.");
  panel(ctx, 24, 100, 560, 226, "SEASON LOG — newest first");
  ctx.font = "13px system-ui";
  let y = 146;
  for (const e of g.career.log.slice(0, 5)) {
    ctx.fillStyle = ACC; ctx.fillText(`Day ${e.day}`, 40, y);
    ctx.fillStyle = INK;
    y = wrap(ctx, e.text, 96, y, 472, 17, 2) + 6;
    if (y > 306) break;
  }
  panel(ctx, 24, 338, 560, 128, "AIRFRAME DAMAGE — PER-PART (repair in hangar, key S)");
  PARTS.forEach((p, i) => {
    const x = 40 + (i % 3) * 184, yy = 372 + Math.floor(i / 3) * 48, d = g.career.damage[p.id];
    ctx.fillStyle = DIM; ctx.font = "12px system-ui"; ctx.fillText(p.name, x, yy);
    ctx.fillStyle = "rgba(255,255,255,0.12)"; rr(ctx, x, yy + 7, 160, 11, 5); ctx.fill();
    ctx.fillStyle = d > 60 ? RED : d > 30 ? ACC : TEAL;
    if (d > 0) { rr(ctx, x, yy + 7, 160 * d / 100, 11, 5); ctx.fill(); }
    ctx.fillStyle = INK; ctx.font = "bold 12px system-ui";
    ctx.fillText(d === 0 ? "sound" : `${Math.round(d)}% · repair ${Math.ceil(d / 10) * p.repairPer10} cr`, x, yy + 34);
  });
  panel(ctx, 24, 478, 560, 142, "FLIGHT RECORDER — BLACK BOX (latest decisions)");
  ctx.font = "12.5px ui-monospace, monospace";
  y = 514;
  for (const b of g.career.blackbox.slice(0, 5)) {
    ctx.fillStyle = TEAL; ctx.fillText(b.t, 40, y);
    ctx.fillStyle = DIM;
    const t = b.text.length > 60 ? b.text.slice(0, 60) + "…" : b.text;
    ctx.fillText(t, 92, y);
    y += 19;
  }
  panel(ctx, 600, 100, 656, 520, `FEATS — ${g.career.feats.length}/28 EARNED (250 pts each)`);
  FEATS.forEach((feat, i) => {
    const col = i < 14 ? 0 : 1, row = i % 14;
    const x = 618 + col * 330, yy = 140 + row * 34, got = g.career.feats.includes(feat.id);
    ctx.fillStyle = got ? ACC : DIM;
    ctx.font = `${got ? "bold " : ""}13px system-ui`;
    ctx.fillText(`${got ? "★" : "☆"} ${feat.name}`, x, yy);
    ctx.fillStyle = DIM; ctx.font = "11px system-ui";
    const d = feat.desc.length > 46 ? feat.desc.slice(0, 46) + "…" : feat.desc;
    ctx.fillText(d, x + 18, yy + 14);
  });
  footer(ctx, "B / ESC back to contract board · S hangar shop · Score formula is on every screen — no hidden maths in this archipelago");
}

// ---------------- flight views ----------------
// Project a world point into screen space relative to the aircraft nose.
function project(g, wx, wy, horizonY) {
  const f = g.f;
  const brg = (Math.atan2(wx - f.x, wy - f.y) * 180 / Math.PI + 360) % 360;
  const rel = angDiff(brg, f.hdg);
  const d = Math.hypot(wx - f.x, wy - f.y);
  return { x: W / 2 + rel * 11 - f.roll * 2.2, y: horizonY + clamp(260 / Math.max(2.2, d), 6, 120) - (f.pitch * 6), d, rel };
}
function drawSkyScene(ctx, g, horizonY) {
  const f = g.f, dusk = f.dusk, storm = f.wx.id === "front" || f.rain > 0.3, fog = f.wx.id === "fog";
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 160);
  if (storm) { sky.addColorStop(0, "#232b3a"); sky.addColorStop(0.7, "#3a4356"); sky.addColorStop(1, "#5a5a52"); }
  else if (dusk) { sky.addColorStop(0, "#2b2a4a"); sky.addColorStop(0.65, "#8a4a5e"); sky.addColorStop(1, "#e8875a"); }
  else if (fog) { sky.addColorStop(0, "#9aa3a8"); sky.addColorStop(1, "#c3c9c9"); }
  else { sky.addColorStop(0, "#2e6ea6"); sky.addColorStop(0.7, "#7db8d9"); sky.addColorStop(1, "#cfe3d8"); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // sun / storm glow
  const sunX = W * 0.78 - angDiff(250, f.hdg) * 6, sunY = dusk ? horizonY - 46 : 96;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  glow.addColorStop(0, storm ? "rgba(200,205,215,0.35)" : dusk ? "rgba(255,150,80,0.85)" : "rgba(255,240,190,0.9)");
  glow.addColorStop(1, "rgba(255,200,120,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, horizonY + 60);
  ctx.fillStyle = storm ? "#aab2bd" : "#fff3cf";
  ctx.beginPath(); ctx.arc(sunX, sunY, dusk ? 30 : 24, 0, 7); ctx.fill();
  // sea
  const sea = ctx.createLinearGradient(0, horizonY, 0, H);
  sea.addColorStop(0, storm ? "#2c3e46" : dusk ? "#3d3a5c" : "#2a7f8f");
  sea.addColorStop(1, storm ? "#16222a" : dusk ? "#1d1c33" : "#155263");
  ctx.fillStyle = sea; ctx.fillRect(0, horizonY, W, H - horizonY);
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  const rngW = mulberry32(31);
  for (let i = 0; i < 60; i++) {
    const yy = horizonY + 8 + rngW() * (H - horizonY - 20), xx = (rngW() * W + g.tick * (14 + rngW() * 30)) % W;
    ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 16 + rngW() * 34, yy); ctx.stroke();
  }
  // islands on the horizon, target ring + strip ahead
  for (const isl of ISLANDS) {
    const p = project(g, isl.x, isl.y, horizonY);
    if (Math.abs(p.rel) > 62) continue;
    const wdt = clamp(1500 / Math.max(6, p.d), 26, 340), hgt = wdt * 0.24;
    ctx.fillStyle = isl.id === "ember" ? "#4a3038" : storm ? "#33413c" : "#2f5d46";
    ctx.beginPath();
    ctx.moveTo(p.x - wdt / 2, horizonY + 26);
    ctx.quadraticCurveTo(p.x - wdt / 4, horizonY + 26 - hgt, p.x, horizonY + 22 - hgt * (isl.elev > 700 ? 1.5 : 1));
    ctx.quadraticCurveTo(p.x + wdt / 4, horizonY + 26 - hgt * 0.8, p.x + wdt / 2, horizonY + 26);
    ctx.closePath(); ctx.fill();
    if (isl.id === "ember") { // ash plume column
      ctx.fillStyle = "rgba(70,64,70,0.75)";
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.ellipse(p.x + i * 16, horizonY - hgt * 1.4 - i * 26, 26 + i * 15, 15 + i * 6, 0.2, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255,110,60,0.9)";
      ctx.beginPath(); ctx.ellipse(p.x, horizonY + 16 - hgt * 1.5, 12, 5, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = "rgba(243,234,216,0.92)"; ctx.font = "bold 12px system-ui"; ctx.textAlign = "center";
    ctx.fillText(`${isl.name} · ${p.d.toFixed(0)} nm`, p.x, horizonY + 44);
    ctx.textAlign = "left";
  }
  // target: glowing ring + runway trapezoid when close
  const tp = project(g, f.target.x, f.target.y, horizonY);
  if (Math.abs(tp.rel) < 70) {
    const ringR = clamp(900 / Math.max(3, tp.d), 26, 150);
    const pulse = 1 + Math.sin(g.tick * 4) * 0.05;
    ctx.strokeStyle = ACC; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(tp.x, tp.y - ringR * 0.55, ringR * pulse, ringR * 0.42 * pulse, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = "rgba(255,180,84,0.45)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(tp.x, tp.y - ringR * 0.55, ringR * 1.35 * pulse, ringR * 0.58 * pulse, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = ACC; ctx.font = "bold 14px system-ui"; ctx.textAlign = "center";
    ctx.fillText(f.sortie.kind === "waterdrop" ? `💧 DROP RING — ${f.target.name} ${tp.d.toFixed(1)} nm` : `◎ ${f.target.name} ${tp.d.toFixed(1)} nm — ${f.target.strip}`,
      tp.x, tp.y - ringR * 0.55 - ringR * 0.5 - 10);
    ctx.textAlign = "left";
    if (tp.d < 4.5) { // runway ahead, threshold + centreline + edge lights
      const rw = clamp(1500 / Math.max(1.2, tp.d), 90, 430), ry = horizonY + 118 + (4.5 - tp.d) * 24;
      ctx.fillStyle = "#3b3f45";
      ctx.beginPath();
      ctx.moveTo(tp.x - rw * 0.12, ry - 120); ctx.lineTo(tp.x + rw * 0.12, ry - 120);
      ctx.lineTo(tp.x + rw / 2, ry + 130); ctx.lineTo(tp.x - rw / 2, ry + 130);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#f3ead8"; ctx.lineWidth = 3; ctx.setLineDash([16, 14]);
      ctx.beginPath(); ctx.moveTo(tp.x, ry - 118); ctx.lineTo(tp.x, ry + 128); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#ffd166";
      for (let i = 0; i < 6; i++) {
        const t = i / 5, yy = ry - 112 + t * 232, xx = rw * (0.13 + t * 0.36);
        ctx.beginPath(); ctx.arc(tp.x - xx, yy, 3 + t * 3, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(tp.x + xx, yy, 3 + t * 3, 0, 7); ctx.fill();
      }
      // windsock
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(tp.x + rw * 0.62, ry + 40); ctx.lineTo(tp.x + rw * 0.62, ry - 6); ctx.stroke();
      ctx.fillStyle = "#ff8c42";
      ctx.beginPath(); ctx.moveTo(tp.x + rw * 0.62, ry - 6); ctx.lineTo(tp.x + rw * 0.62 + 34, ry + 2); ctx.lineTo(tp.x + rw * 0.62, ry + 8); ctx.closePath(); ctx.fill();
    }
  }
  // clouds: storm wall ahead when the system is live, fair cumulus otherwise
  const rngC = mulberry32(storm ? 99 : 55);
  for (let i = 0; i < (storm ? 26 : 14); i++) {
    const cx = (rngC() * (W + 300) - 150 + g.tick * (storm ? 26 : 7) * (0.4 + rngC())) % (W + 300) - 150;
    const cy = 30 + rngC() * (horizonY - 90), cr = 34 + rngC() * (storm ? 95 : 55);
    ctx.fillStyle = storm ? `rgba(38,44,58,${0.55 + rngC() * 0.35})` : fog ? "rgba(205,212,212,0.8)" : `rgba(255,255,255,${0.5 + rngC() * 0.4})`;
    ctx.beginPath(); ctx.ellipse(cx, cy, cr, cr * 0.42, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + cr * 0.5, cy + 8, cr * 0.7, cr * 0.34, 0, 0, 7); ctx.fill();
  }
  if (storm) { // lightning flicker in the front
    if ((g.tick * 2 | 0) % 17 === 0) { ctx.fillStyle = "rgba(220,230,255,0.20)"; ctx.fillRect(0, 0, W, horizonY); }
    ctx.strokeStyle = "rgba(200,215,235,0.5)"; ctx.lineWidth = 1.4;
    const rngR = mulberry32(1234);
    for (let i = 0; i < 130; i++) {
      const x = (rngR() * W + g.tick * 260) % W, y = (rngR() * H + g.tick * 620) % H;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 22); ctx.stroke();
    }
  }
  if (fog) { ctx.fillStyle = "rgba(196,204,204,0.55)"; ctx.fillRect(0, horizonY - 130, W, 300); }
  if (f.wx.id === "icing" && f.alt > 5800) { // rime creeping over the glass edges
    ctx.fillStyle = "rgba(220,240,255,0.5)";
    const rngI = mulberry32(8);
    for (let i = 0; i < 90; i++) {
      const edge = rngI();
      const x = edge < 0.5 ? rngI() * 90 : W - rngI() * 90, y = rngI() * H;
      ctx.beginPath(); ctx.arc(x, y, 2 + rngI() * 7, 0, 7); ctx.fill();
    }
  }
}
function gauge(ctx, x, y, r, label, value, min, max, unit, redFrom) {
  ctx.fillStyle = "#10141d"; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = 1.5; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.strokeStyle = redFrom !== undefined && min + (max - min) * i / 10 >= redFrom ? RED : DIM;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7));
    ctx.lineTo(x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2));
    ctx.stroke();
  }
  const t = clamp((value - min) / (max - min), 0, 1), a = Math.PI * 0.75 + t * Math.PI * 1.5;
  ctx.strokeStyle = ACC; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (r - 10), y + Math.sin(a) * (r - 10)); ctx.stroke();
  ctx.fillStyle = ACC; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
  ctx.fillStyle = DIM; ctx.font = "10.5px system-ui"; ctx.textAlign = "center";
  ctx.fillText(label, x, y + r - 16);
  ctx.fillStyle = INK; ctx.font = "bold 13px system-ui";
  ctx.fillText(`${Math.round(value)}${unit}`, x, y + r - 3);
  ctx.textAlign = "left";
}
function hud(ctx, g) {
  const f = g.f, s = f.sortie;
  // top mission strip
  ctx.fillStyle = "rgba(10,13,20,0.88)"; ctx.fillRect(0, 0, W, 58);
  ctx.fillStyle = ACC; ctx.font = "bold 17px system-ui";
  ctx.fillText(`SORTIE ${s.n}/18 — ${s.title}`, 22, 26);
  ctx.fillStyle = INK; ctx.font = "13.5px system-ui";
  ctx.fillText(`${s.dispatcher} → ${s.contact} · pay ${s.pay} cr${f.diverted ? " (diverted, 70%)" : ""} · ${fmtTime(f.time)} · SCORE ${g.score()}`, 22, 47);
  ctx.textAlign = "right";
  ctx.fillStyle = INK; ctx.font = "bold 15px system-ui";
  const brg = (Math.atan2(f.target.x - f.x, f.target.y - f.y) * 180 / Math.PI + 360) % 360;
  ctx.fillText(`◎ ${f.target.name} ${g.distToTarget().toFixed(1)} nm · steer ${String(Math.round(brg)).padStart(3, "0")}°`, W - 22, 26);
  ctx.fillStyle = DIM; ctx.font = "13px system-ui";
  ctx.fillText(`${f.view === "cockpit" ? "COCKPIT" : "CHASE"} view (C) · ${f.phase === "ground" ? "ON GROUND — W throttle, ↑ rotate at 65 kt" : "AIRBORNE"} · P pause · H help`, W - 22, 47);
  ctx.textAlign = "left";
  // left data block
  panel(ctx, 18, 70, 252, f.patient !== null ? 196 : 168, "FLIGHT DATA");
  ctx.font = "14px ui-monospace, monospace"; ctx.fillStyle = INK;
  const rows = [
    `ALT   ${String(Math.round(f.alt)).padStart(5)} ft`,
    `SPD   ${String(Math.round(f.spd)).padStart(5)} kt`,
    `HDG   ${String(Math.round(f.hdg)).padStart(3, "0")}°  VS ${f.vs >= 0 ? "+" : ""}${Math.round(f.vs)} fpm`,
    `FUEL  ${Math.round(f.fuel)}%  THR ${Math.round(f.throttle * 100)}%`,
    `WIND  ${Math.round(f.windFrom)}°/${f.windKt} kt`,
  ];
  if (f.ice > 2) rows.push(`ICE   ${Math.round(f.ice)}% on wing ⚠`);
  if (f.patient !== null) rows.push(`PATIENT stability ${Math.round(f.patient)}%`);
  rows.forEach((r, i) => ctx.fillText(r, 32, 104 + i * 22));
  // fuel bar
  ctx.fillStyle = "rgba(255,255,255,0.14)"; rr(ctx, 32, 104 + rows.length * 22 - 12, 224, 10, 5); ctx.fill();
  ctx.fillStyle = f.fuel < 22 ? RED : TEAL; rr(ctx, 32, 104 + rows.length * 22 - 12, 224 * f.fuel / 100, 10, 5); ctx.fill();
  // right forecast panel
  panel(ctx, W - 330, 70, 312, 196, `FORECAST — ${f.wx.icon} ${f.wx.name.toUpperCase()}`);
  ctx.font = "12.5px system-ui";
  let y = 104;
  for (const [k, v] of g.forecast()) {
    ctx.fillStyle = ACC; ctx.fillText(k, W - 316, y);
    ctx.fillStyle = INK;
    y = wrap(ctx, v, W - 316, y + 16, 284, 15, 2) + 4;
    if (y > 252) break;
  }
  // compass tape
  ctx.fillStyle = "rgba(10,13,20,0.82)"; rr(ctx, W / 2 - 190, 66, 380, 34, 8); ctx.fill();
  ctx.font = "bold 13px system-ui"; ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 15) {
    const h = ((Math.round(f.hdg / 15) * 15 + d) % 360 + 360) % 360;
    const x = W / 2 + (angDiff(h, f.hdg)) * 3;
    ctx.fillStyle = h % 90 === 0 ? ACC : DIM;
    ctx.fillText(h === 0 ? "N" : h === 90 ? "E" : h === 180 ? "S" : h === 270 ? "W" : String(Math.round(h / 10) % 36).padStart(2, "0"), x, 88);
  }
  ctx.fillStyle = RED; ctx.beginPath();
  ctx.moveTo(W / 2 - 6, 66); ctx.lineTo(W / 2 + 6, 66); ctx.lineTo(W / 2, 76); ctx.closePath(); ctx.fill();
  ctx.textAlign = "left";
  // objective line + toast
  ctx.fillStyle = "rgba(10,13,20,0.85)"; rr(ctx, W / 2 - 330, H - 118, 660, 30, 8); ctx.fill();
  ctx.fillStyle = INK; ctx.font = "13.5px system-ui"; ctx.textAlign = "center";
  const obj = f.phase === "ground" ? `Throttle up with W, rotate with ↑ at 65 kt — ${f.target.name} awaits.`
    : f.sortie.kind === "waterdrop" && !f.dropped ? `Fly the ring at ${f.target.name}, 200–1,600 ft AGL, press SPACE to drop.`
    : f.sortie.kind === "rescue" && !f.found ? `Search the ring at ${f.target.name} — get within 3 nm to spot them.`
    : `Land at ${f.target.name} (${f.target.strip}) under 95 kt, sink under 520 fpm.`;
  ctx.fillText(obj, W / 2, H - 98);
  ctx.textAlign = "left";
  if (g.toastT > 0 && g.toast) {
    ctx.fillStyle = "rgba(58,38,10,0.94)"; rr(ctx, W / 2 - 320, 112, 640, 34, 8); ctx.fill();
    ctx.strokeStyle = ACC; rr(ctx, W / 2 - 320, 112, 640, 34, 8); ctx.stroke();
    ctx.fillStyle = INK; ctx.font = "bold 14px system-ui"; ctx.textAlign = "center";
    ctx.fillText(g.toast.length > 88 ? g.toast.slice(0, 88) + "…" : g.toast, W / 2, 134);
    ctx.textAlign = "left";
  }
}
export function drawCockpit(ctx, g) {
  const f = g.f, horizonY = 330 - f.pitch * 7;
  drawSkyScene(ctx, g, horizonY);
  // glareshield + panel
  ctx.fillStyle = "#14181f";
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, 560); ctx.quadraticCurveTo(W / 2, 500, W, 560); ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = LINE; ctx.stroke();
  // yoke
  ctx.save(); ctx.translate(W / 2, 668); ctx.rotate(f.roll * Math.PI / 180 * 0.7);
  ctx.strokeStyle = "#2b3038"; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.arc(0, 0, 62, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, 52); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = ACC; ctx.font = "bold 11px system-ui"; ctx.textAlign = "center";
  ctx.fillText("EMBER MOTH", W / 2, 652); ctx.textAlign = "left";
  // lit gauges
  gauge(ctx, 190, 622, 56, "AIRSPEED", f.spd, 0, 200, " kt", 175);
  gauge(ctx, 330, 622, 56, "ALTITUDE", f.alt, 0, 10000, " ft");
  gauge(ctx, 470, 622, 56, "HEADING", f.hdg, 0, 360, "°");
  gauge(ctx, 810, 622, 56, "VERT SPEED", f.vs, -2000, 2000, " fpm");
  gauge(ctx, 950, 622, 56, "FUEL", f.fuel, 0, 100, "%");
  gauge(ctx, 1090, 622, 56, "THROTTLE", f.throttle * 100, 0, 100, "%");
  // annunciators
  const ann = [
    ["ICE", f.ice > 25, RED], ["STALL", f.phase === "air" && f.spd < 66, RED],
    ["FUEL LOW", f.fuel < 22, ACC], ["TURB", f.turbulence > 0.4, ACC],
    ["GEAR DOWN", true, TEAL], ["REC ●", true, RED],
  ];
  ann.forEach(([label, on, col], i) => {
    const x = 560 + (i % 3) * 62, y = 596 + Math.floor(i / 3) * 34;
    ctx.fillStyle = on ? col : "rgba(255,255,255,0.08)";
    rr(ctx, x, y, 56, 26, 4); ctx.fill();
    ctx.fillStyle = on ? "#14181f" : DIM; ctx.font = "bold 10.5px system-ui"; ctx.textAlign = "center";
    ctx.fillText(label, x + 28, y + 17); ctx.textAlign = "left";
  });
  hud(ctx, g);
}
export function drawChase(ctx, g) {
  const f = g.f, horizonY = 360 - f.pitch * 6;
  drawSkyScene(ctx, g, horizonY);
  // the Ember Moth, centre-frame, banked with the roll
  ctx.save();
  ctx.translate(W / 2, 478 + Math.sin(g.tick * 2.1) * 4);
  ctx.rotate(f.roll * Math.PI / 180 * 0.85);
  const s = 1.55;
  ctx.scale(s, s);
  // wings
  ctx.fillStyle = "#c8552e";
  ctx.beginPath(); ctx.moveTo(-128, 6); ctx.lineTo(-16, -12); ctx.lineTo(16, -12); ctx.lineTo(128, 6); ctx.lineTo(122, 16); ctx.lineTo(-122, 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e8b04b";
  ctx.fillRect(-128, 4, 26, 9); ctx.fillRect(102, 4, 26, 9);
  // tail
  ctx.fillStyle = "#a8431f";
  ctx.beginPath(); ctx.moveTo(-44, 52); ctx.lineTo(44, 52); ctx.lineTo(36, 62); ctx.lineTo(-36, 62); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-4, 30); ctx.lineTo(4, 30); ctx.lineTo(7, 58); ctx.lineTo(-7, 58); ctx.closePath(); ctx.fill();
  // fuselage
  const fus = ctx.createLinearGradient(0, -46, 0, 62);
  fus.addColorStop(0, "#f0e2c8"); fus.addColorStop(0.55, "#d98a4a"); fus.addColorStop(1, "#9c4a22");
  ctx.fillStyle = fus;
  ctx.beginPath(); ctx.ellipse(0, 8, 21, 56, 0, 0, 7); ctx.fill();
  // canopy + pilot silhouette
  ctx.fillStyle = "#22384a";
  ctx.beginPath(); ctx.ellipse(0, -16, 14, 20, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#0f1c28"; ctx.beginPath(); ctx.arc(0, -18, 7, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffd166"; ctx.fillRect(-7, -27, 14, 5); // headset band
  // floats
  ctx.fillStyle = "#7a4a28";
  for (const sx of [-30, 30]) { rr(ctx, sx - 8, -2, 16, 66, 8); ctx.fill(); }
  ctx.strokeStyle = "#5a3a20"; ctx.lineWidth = 3;
  for (const sx of [-30, 30]) { ctx.beginPath(); ctx.moveTo(sx, 8); ctx.lineTo(0, 20); ctx.stroke(); }
  // prop blur at the nose (top of frame in chase view)
  ctx.fillStyle = "rgba(230,230,235,0.28)";
  ctx.beginPath(); ctx.ellipse(0, -50, 52, 9, g.tick * 9 % 3.14, 0, 7); ctx.fill();
  ctx.fillStyle = "#333"; ctx.beginPath(); ctx.arc(0, -50, 6, 0, 7); ctx.fill();
  // registration
  ctx.fillStyle = "#2b1c10"; ctx.font = "bold 10px system-ui"; ctx.textAlign = "center";
  ctx.fillText("EMB-09", 0, 44); ctx.textAlign = "left";
  ctx.restore();
  hud(ctx, g);
}
// ---------------- overlays ----------------
export function drawDecision(ctx, g) {
  const f = g.f, alt = g.nearestAlternate();
  ctx.fillStyle = "rgba(8,10,16,0.52)"; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 430, 128, 860, 430, "");
  ctx.fillStyle = RED; ctx.font = "bold 26px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText(`${f.wx.icon} LAND-OR-DIVERT — ${f.wx.name}`, W / 2, 176);
  ctx.fillStyle = INK; ctx.font = "15.5px system-ui"; ctx.textAlign = "left";
  wrap(ctx, `${f.wx.effect}. ${f.wx.decision}`, W / 2 - 390, 208, 780, 21, 3);
  const opts = [
    ["1 — PRESS ON", `Through it to ${f.target.name}. Full pay ${f.sortie.pay} cr, real damage risk, Mara holds her breath.`, ACC],
    ["2 — DIVERT", `Land at ${alt.name} (${alt.strip}, ${Math.hypot(alt.x - f.x, alt.y - f.y).toFixed(0)} nm). Sortie counts, pay 70%, feat 'Wise Divert'.`, TEAL],
    ["3 — TURN BACK", `Home to Port Sable. No pay, no shame, retry when the sky behaves.`, DIM],
  ];
  opts.forEach(([t, d, col], i) => {
    const y = 292 + i * 82;
    ctx.strokeStyle = col; ctx.lineWidth = 1.6; rr(ctx, W / 2 - 390, y - 30, 780, 68, 10); ctx.stroke();
    ctx.fillStyle = col; ctx.font = "bold 19px system-ui"; ctx.fillText(t, W / 2 - 366, y);
    ctx.fillStyle = INK; ctx.font = "14.5px system-ui"; wrap(ctx, d, W / 2 - 366, y + 24, 732, 18, 2);
  });
  ctx.fillStyle = DIM; ctx.font = "13px system-ui"; ctx.textAlign = "center";
  ctx.fillText(`Black box is recording this decision · Fuel ${Math.round(f.fuel)}% · ${g.distToTarget().toFixed(1)} nm to ${f.target.name} · press 1, 2 or 3`, W / 2, 548);
  ctx.textAlign = "left";
}
export function drawResult(ctx, g) {
  const f = g.f, r = f.result;
  ctx.fillStyle = "rgba(8,10,16,0.74)"; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 400, 150, 800, 400, "");
  ctx.textAlign = "center";
  ctx.fillStyle = r.outcome === "complete" ? TEAL : r.outcome === "abort" ? ACC : RED;
  ctx.font = "bold 32px Georgia, serif";
  ctx.fillText(r.outcome === "complete" ? "✓ SORTIE COMPLETE" : r.outcome === "abort" ? "↩ RETURNED SAFE" : "✗ SORTIE FAILED", W / 2, 212);
  ctx.fillStyle = INK; ctx.font = "16px system-ui"; ctx.textAlign = "left";
  wrap(ctx, r.detail, W / 2 - 350, 252, 700, 22, 4);
  ctx.textAlign = "center";
  ctx.font = "bold 18px system-ui"; ctx.fillStyle = ACC;
  ctx.fillText(r.pay > 0 ? `+${r.pay} credits · balance ${g.career.credits} cr · score ${g.score()}` : `No pay this time · balance ${g.career.credits} cr · score ${g.score()}`, W / 2, 356);
  ctx.fillStyle = DIM; ctx.font = "14px system-ui";
  const dmg = PARTS.map((p) => `${p.id} ${Math.round(g.career.damage[p.id])}%`).join(" · ");
  ctx.fillText(`Airframe: ${dmg}`, W / 2, 388);
  ctx.fillText(`Career: ${g.rank()} · sorties ${g.career.completed.length}/18 · feats ${g.career.feats.length}/28 · refits ${g.career.refits.length}/24`, W / 2, 414);
  ctx.fillStyle = INK; ctx.font = "bold 15px system-ui";
  ctx.fillText("ENTER — back to the contract board · S — hangar shop · L — season log", W / 2, 470);
  ctx.textAlign = "left";
}
export function drawHelp(ctx, g) {
  ctx.fillStyle = "rgba(8,10,16,0.86)"; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 440, 74, 880, 572, "");
  ctx.fillStyle = ACC; ctx.font = "bold 26px Georgia, serif";
  ctx.fillText("EMBERLINE AIRLIFT — pilot's handbook", W / 2 - 400, 124);
  ctx.fillStyle = INK; ctx.font = "15px system-ui";
  const lines = [
    ["THE JOB", "Fly 18 counted sorties across the Cinderfall Archipelago's 9 islands: medevac, water-drop, mail, rescue, cargo, survey. Five weather systems will each, at some point, demand a land-or-divert decision. Answer honestly; the black box remembers."],
    ["FLYING", "W/S throttle · ↑/↓ pitch (rotate at 65 kt) · ←/→ or A/D bank & turn · drag mouse to steer · C cockpit/chase · SPACE drop water over the ring · P pause · M mute."],
    ["LANDING", "Under 95 kt, sink under 520 fpm, inside the ring at the target strip. Crosswind, fog, ash and icing are all real: check the forecast panel before you commit."],
    ["CAREER", "Earn credits, fit 24 refits in the hangar (S), chase 28 feats, climb from Ramp Rat to Emberline Legend. Damage is per-part — engine, wing, gear, floats, prop — and repairs cost real credits."],
    ["SCORE", SCORE_FORMULA + ". Shown on every screen. No hidden maths."],
  ];
  let y = 158;
  for (const [t, d] of lines) {
    ctx.fillStyle = ACC; ctx.font = "bold 15px system-ui"; ctx.fillText(t, W / 2 - 400, y);
    ctx.fillStyle = INK; ctx.font = "14.5px system-ui";
    y = wrap(ctx, d, W / 2 - 400, y + 22, 800, 20, 4) + 18;
  }
  ctx.fillStyle = DIM; ctx.font = "13.5px system-ui";
  ctx.fillText("Sound is procedural WebAudio (engine, wind, rain, radio) — starts on your first keypress. H or ESC closes this handbook.", W / 2 - 400, 616);
}
export function drawPause(ctx, g) {
  ctx.fillStyle = "rgba(8,10,16,0.7)"; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = ACC; ctx.font = "bold 40px Georgia, serif";
  ctx.fillText("❚❚ PAUSED", W / 2, 320);
  ctx.fillStyle = INK; ctx.font = "16px system-ui";
  ctx.fillText("The archipelago holds its breath. P or ESC to resume · Q abandon sortie to board", W / 2, 358);
  ctx.textAlign = "left";
}
export function drawToastOnly(ctx, g) {
  if (g.toastT > 0 && g.toast && g.screen !== "fly") {
    ctx.fillStyle = "rgba(58,38,10,0.95)"; rr(ctx, W / 2 - 400, H - 84, 800, 36, 8); ctx.fill();
    ctx.strokeStyle = ACC; rr(ctx, W / 2 - 400, H - 84, 800, 36, 8); ctx.stroke();
    ctx.fillStyle = INK; ctx.font = "bold 14px system-ui"; ctx.textAlign = "center";
    ctx.fillText(g.toast.length > 108 ? g.toast.slice(0, 108) + "…" : g.toast, W / 2, H - 61);
    ctx.textAlign = "left";
  }
}
