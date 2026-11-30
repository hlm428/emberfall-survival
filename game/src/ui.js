// EMBERFALL — interface: HUD bars, inventory, build panel, title & end screens.
// One job: everything the player reads that is not the world itself.
// Clickable buttons register their rectangles on game.uiButtons each frame.

import {
  VIEW_W, VIEW_H, ITEMS, ITEM_LABEL, ITEM_COLOR, MAX_HP, MAX_HUNGER, MAX_STAMINA,
  RECIPES, clamp,
} from "./config.js";
import { costText, BUILD_KEYS } from "./craft.js";
import { phaseName } from "./render.js";
import { scoreOfGame } from "./player.js";

const PANEL = "rgba(18,24,18,0.62)";
const CREAM = "#f2e8d5";
const GOLD = "#ffd166";

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0) {
    roundRect(ctx, x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4, 4);
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x + 8, y + h / 2 + 4.5);
  ctx.textAlign = "right";
  ctx.fillText(String(Math.ceil(value)), x + w - 8, y + h / 2 + 4.5);
  ctx.textAlign = "left";
}

export function drawHUD(ctx, game) {
  const p = game.player;
  game.uiButtons = [];

  // --- top-left: the three survival readouts ---
  ctx.fillStyle = PANEL;
  roundRect(ctx, 14, 12, 268, 92, 10);
  ctx.fill();
  bar(ctx, 24, 22, 248, 20, p.hp / MAX_HP, p.hp < 30 ? "#ff4d4d" : "#e14b4b", "♥ HEALTH", p.hp);
  bar(ctx, 24, 48, 248, 20, p.hunger / MAX_HUNGER, p.hunger < 30 ? "#ff8a3c" : "#e08a3c", "🍖 HUNGER", p.hunger);
  bar(ctx, 24, 74, 248, 20, p.stamina / MAX_STAMINA, "#4caf6d", "⚡ ENERGY", p.stamina);

  // --- top-center: day, phase, and the day/night bar ---
  const dayNum = game.stats.days + 1;
  ctx.fillStyle = PANEL;
  roundRect(ctx, VIEW_W / 2 - 170, 12, 340, 52, 10);
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.font = "bold 17px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`Day ${dayNum} — ${phaseName(game.timeOfDay)}`, VIEW_W / 2, 32);
  // Time bar: gold day, orange dusk, dark night; a sun/moon marker rides it.
  const bx = VIEW_W / 2 - 150;
  const bw = 300;
  ctx.fillStyle = "#2b3a55";
  roundRect(ctx, bx, 42, bw, 10, 5);
  ctx.fill();
  const dayW = bw * 0.5;
  ctx.fillStyle = "#ffd166";
  roundRect(ctx, bx, 42, dayW, 10, 5);
  ctx.fill();
  ctx.fillStyle = "#ff8a3c";
  roundRect(ctx, bx + dayW, 42, bw * 0.125, 10, 5);
  ctx.fill();
  const mx = bx + bw * game.timeOfDay;
  ctx.fillStyle = game.timeOfDay < 0.625 ? "#fff3b0" : "#dfe8ff";
  ctx.beginPath();
  ctx.arc(mx, 47, 8, 0, 6.29);
  ctx.fill();

  // --- top-right: score ---
  ctx.fillStyle = PANEL;
  roundRect(ctx, VIEW_W - 182, 12, 168, 52, 10);
  ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.font = "bold 15px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SCORE", VIEW_W - 98, 32);
  ctx.fillStyle = CREAM;
  ctx.font = "bold 20px sans-serif";
  ctx.fillText(String(scoreOfGame(game)), VIEW_W - 98, 55);

  // --- bottom: the backpack ---
  const slot = 62;
  const gap = 8;
  const invW = ITEMS.length * slot + (ITEMS.length - 1) * gap;
  const ix = (VIEW_W - invW) / 2;
  const iy = VIEW_H - 78;
  ctx.fillStyle = PANEL;
  roundRect(ctx, ix - 10, iy - 10, invW + 20, 82, 10);
  ctx.fill();
  ITEMS.forEach((item, i) => {
    const x = ix + i * (slot + gap);
    const y = iy;
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    roundRect(ctx, x, y, slot, slot, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 1;
    ctx.stroke();
    // Item swatch.
    ctx.fillStyle = ITEM_COLOR[item];
    ctx.beginPath();
    ctx.arc(x + slot / 2, y + 22, 11, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.font = "11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(ITEM_LABEL[item], x + slot / 2, y + 44);
    ctx.font = "bold 17px sans-serif";
    ctx.fillText(String(p.inv[item] || 0), x + slot / 2, y + 60);
  });

  // --- bottom-right: action buttons ---
  const buttons = [
    { id: "build", label: "🔨 Build  [B]", w: 118 },
    { id: "torch", label: p.torch ? "🔥 Torch lit" : "🔥 Torch  [T]", w: 118 },
    { id: "eat", label: "🍖 Eat  [Q]", w: 104 },
  ];
  let bxx = VIEW_W - 16;
  for (const b of buttons) {
    bxx -= b.w;
    const by = VIEW_H - 70;
    ctx.fillStyle = b.id === "build" && game.buildOpen ? GOLD : "rgba(18,24,18,0.72)";
    roundRect(ctx, bxx, by, b.w, 40, 9);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = b.id === "build" && game.buildOpen ? "#1a241a" : CREAM;
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(b.label, bxx + b.w / 2, by + 25);
    game.uiButtons.push({ id: b.id, x: bxx, y: by, w: b.w, h: 40 });
    bxx -= 10;
  }

  // --- toasts ---
  ctx.textAlign = "center";
  let ty = 78;
  for (const toast of game.toasts) {
    ctx.globalAlpha = clamp(toast.t, 0, 1);
    ctx.font = "bold 15px sans-serif";
    const tw = ctx.measureText(toast.text).width + 28;
    ctx.fillStyle = "rgba(18,24,18,0.75)";
    roundRect(ctx, VIEW_W / 2 - tw / 2, ty, tw, 28, 8);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.fillText(toast.text, VIEW_W / 2, ty + 19);
    ty += 34;
  }
  ctx.globalAlpha = 1;

  // --- contextual hint ---
  const hint = game.hint;
  if (hint) {
    ctx.font = "bold 15px sans-serif";
    const hw = ctx.measureText(hint).width + 28;
    ctx.fillStyle = "rgba(18,24,18,0.75)";
    roundRect(ctx, VIEW_W / 2 - hw / 2, VIEW_H - 118, hw, 28, 8);
    ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.fillText(hint, VIEW_W / 2, VIEW_H - 99);
  }

  // --- build panel ---
  if (game.buildOpen) drawBuildPanel(ctx, game);
  if (game.mode === "title") drawTitle(ctx, game);
  if (game.mode === "paused") drawPaused(ctx, game);
  if (game.mode === "over") drawGameOver(ctx, game);
}

function drawBuildPanel(ctx, game) {
  const p = game.player;
  const pw = 460;
  const ph = 320;
  const px = (VIEW_W - pw) / 2;
  const py = (VIEW_H - ph) / 2 - 20;
  ctx.fillStyle = "rgba(10,14,10,0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = "#232b20";
  roundRect(ctx, px, py, pw, ph, 12);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.font = "bold 20px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("🔨 Build — pick one, then click the ground", px + pw / 2, py + 34);
  ctx.font = "13px sans-serif";
  ctx.fillStyle = "rgba(242,232,213,0.75)";
  ctx.fillText("B or Esc closes · walls block wolves · fires keep them away", px + pw / 2, py + 56);

  game.buildButtons = [];
  BUILD_KEYS.forEach((kind, i) => {
    const r = RECIPES[kind];
    const y = py + 74 + i * 56;
    const afford = Object.entries(r.cost).every(([k, v]) => (p.inv[k] || 0) >= v);
    const selected = game.buildSelected === kind;
    ctx.fillStyle = selected ? "rgba(255,209,102,0.25)" : "rgba(255,255,255,0.06)";
    roundRect(ctx, px + 16, y, pw - 32, 48, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? GOLD : "rgba(255,255,255,0.2)";
    ctx.lineWidth = selected ? 2 : 1;
    ctx.stroke();
    ctx.fillStyle = CREAM;
    ctx.font = "bold 16px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(r.name, px + 30, y + 20);
    ctx.font = "13px sans-serif";
    ctx.fillStyle = "rgba(242,232,213,0.7)";
    ctx.fillText(r.desc, px + 30, y + 38);
    ctx.textAlign = "right";
    ctx.font = "bold 14px sans-serif";
    ctx.fillStyle = afford ? "#8be08b" : "#ff8a7a";
    ctx.fillText(costText(r.cost), px + pw - 30, y + 20);
    ctx.font = "12px sans-serif";
    ctx.fillStyle = afford ? "#8be08b" : "#ff8a7a";
    ctx.fillText(afford ? "✓ you have it" : "✗ not enough", px + pw - 30, y + 38);
    ctx.textAlign = "left";
    game.buildButtons.push({ kind, x: px + 16, y, w: pw - 32, h: 48 });
  });
  if (game.buildSelected) {
    ctx.fillStyle = GOLD;
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`Placing: ${RECIPES[game.buildSelected].name} — click open ground (right-click cancels)`, px + pw / 2, py + ph - 14);
  }
}

function drawTitle(ctx, game) {
  ctx.fillStyle = "rgba(8,12,10,0.72)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.font = "bold 64px Georgia, serif";
  ctx.fillText("EMBERFALL", VIEW_W / 2, 210);
  ctx.fillStyle = "#ff9a2e";
  ctx.font = "italic 22px Georgia, serif";
  ctx.fillText("Survive the long night", VIEW_W / 2, 250);
  ctx.fillStyle = CREAM;
  ctx.font = "17px sans-serif";
  ctx.fillText("Gather by day. Build by dusk. Keep the fire burning when the wolves come.", VIEW_W / 2, 300);
  ctx.font = "bold 20px sans-serif";
  ctx.fillStyle = game.blinkOn ? GOLD : CREAM;
  ctx.fillText("— Press ENTER to survive —", VIEW_W / 2, 360);
  ctx.fillStyle = "rgba(242,232,213,0.85)";
  ctx.font = "15px sans-serif";
  const lines = [
    "WASD / arrows — move · Shift — run · E — gather / cook / sleep · Space — swing axe",
    "B — build · T — craft torch · Q — eat a berry · P — pause · M — mute",
    "Berries fill hunger · Cooked meat heals · Tents skip the night · Fires scare wolves",
  ];
  lines.forEach((l, i) => ctx.fillText(l, VIEW_W / 2, 420 + i * 28));
  if (game.bestScore > 0) {
    ctx.fillStyle = GOLD;
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(`Best score: ${game.bestScore}`, VIEW_W / 2, 530);
  }
  ctx.fillStyle = "rgba(242,232,213,0.5)";
  ctx.font = "13px sans-serif";
  ctx.fillText("A tiny survival game — every pixel drawn in code, no files fetched, no sound files.", VIEW_W / 2, 760);
}

function drawPaused(ctx, game) {
  ctx.fillStyle = "rgba(8,12,10,0.6)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = "center";
  ctx.fillStyle = CREAM;
  ctx.font = "bold 44px Georgia, serif";
  ctx.fillText("Paused", VIEW_W / 2, 320);
  ctx.font = "17px sans-serif";
  ctx.fillText("P resumes · Esc returns to the title screen", VIEW_W / 2, 360);
}

function drawGameOver(ctx, game) {
  const s = game.stats;
  ctx.fillStyle = "rgba(10,6,6,0.78)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ff6b6b";
  ctx.font = "bold 46px Georgia, serif";
  ctx.fillText("The night took you", VIEW_W / 2, 220);
  ctx.fillStyle = CREAM;
  ctx.font = "18px sans-serif";
  const rows = [
    `Days survived: ${s.days}`,
    `Gathered: ${s.gathered} resources`,
    `Built: ${s.built} structures`,
    `Wolves driven off: ${s.kills}`,
  ];
  rows.forEach((r, i) => ctx.fillText(r, VIEW_W / 2, 290 + i * 32));
  ctx.fillStyle = GOLD;
  ctx.font = "bold 22px sans-serif";
  ctx.fillText(`Score = ${s.days} days × 100 + ${s.gathered} gathered + ${s.built} built × 50`, VIEW_W / 2, 450);
  ctx.font = "bold 34px sans-serif";
  ctx.fillText(`${game.stats.finalScore}`, VIEW_W / 2, 500);
  if (game.stats.finalScore > game.bestScore) {
    ctx.fillStyle = "#8be08b";
    ctx.font = "bold 17px sans-serif";
    ctx.fillText("★ New best score!", VIEW_W / 2, 540);
  }
  ctx.fillStyle = game.blinkOn ? GOLD : CREAM;
  ctx.font = "bold 19px sans-serif";
  ctx.fillText("— Press R to try again —", VIEW_W / 2, 600);
}
