// EMBERFALL — bootstrap: the game object, the loop, input, the day cycle.
// One job: wire every module together and keep the clock running.

import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, DAY_LENGTH, clamp, dist,
} from "./config.js";
import { createWorld, nearestNode, nearestStructure, campfires, updateWorld } from "./world.js";
import { createPlayer, updatePlayer, interact, tryAttack, eatBerry, eatCooked, cookMeat } from "./player.js";
import { spawnNightPack, updateWolves, clearWolves } from "./enemy.js";
import { buildAt, craftTorch, burnOutTorch, BUILD_KEYS } from "./craft.js";
import { createAudio } from "./audio.js";
import { createParticles, render, isNight } from "./render.js";
import { drawHUD } from "./ui.js";
import { applyShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  canvas.style.width = "100vw";
  canvas.style.height = "100vh";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener("resize", fitCanvas);

const game = {
  mode: "title", // title | play | paused | over
  elapsed: 0,
  timeOfDay: 0.08, // morning of day 1
  world: createWorld(20261130),
  player: createPlayer(),
  wolves: [],
  stats: { days: 0, gathered: 0, built: 0, kills: 0, finalScore: 0 },
  particles: createParticles(),
  floaters: [],
  toasts: [],
  hint: "",
  camera: { x: 0, y: 0 },
  audio: createAudio(),
  buildOpen: false,
  buildSelected: null,
  buildButtons: [],
  uiButtons: [],
  hurtFlash: 0,
  shake: 0,
  blinkOn: true,
  blinkT: 0,
  bestScore: 0,
  overAt: 0,
  nightSpawned: false,
  duskWarned: false,
  fireSmokeT: 0,
  fireEmberT: 0,
  shot: null,
};

try {
  game.bestScore = Number(localStorage.getItem("emberfall-best") || 0) || 0;
} catch (e) { game.bestScore = 0; }

function toast(text) {
  game.toasts.push({ text, t: 3.2 });
  if (game.toasts.length > 3) game.toasts.shift();
}
game.toast = toast;

window.__game = { Game: game };

// ---------- input ----------
const keys = {};
const input = { left: false, right: false, up: false, down: false, sprint: false };

function syncInput() {
  input.left = keys.ArrowLeft || keys.KeyA || false;
  input.right = keys.ArrowRight || keys.KeyD || false;
  input.up = keys.ArrowUp || keys.KeyW || false;
  input.down = keys.ArrowDown || keys.KeyS || false;
  input.sprint = keys.ShiftLeft || keys.ShiftRight || false;
}

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (VIEW_W / r.width), y: (e.clientY - r.top) * (VIEW_H / r.height) };
}
function worldPos(e) {
  const c = canvasPos(e);
  return { x: c.x + game.camera.x, y: c.y + game.camera.y };
}
function hitButton(list, x, y) {
  return list.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
}

window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  syncInput();
  game.audio.ensure();

  if (e.code === "Enter" && game.mode === "title") { startGame(); return; }
  if (e.code === "KeyR" && game.mode === "over") { startGame(); return; }
  if (e.code === "KeyM") {
    const muted = game.audio.toggleMute();
    toast(muted ? "Sound off" : "Sound on");
    return;
  }
  if (game.mode === "play" && e.code === "KeyP") { game.mode = "paused"; return; }
  if (game.mode === "paused" && e.code === "KeyP") { game.mode = "play"; return; }
  if (game.mode === "paused" && e.code === "Escape") { game.mode = "title"; return; }
  if (game.mode !== "play") return;

  if (e.code === "Escape" || e.code === "KeyB") {
    game.buildOpen = !game.buildOpen;
    if (!game.buildOpen) game.buildSelected = null;
    game.audio.click();
    return;
  }
  if (e.code === "KeyE") interact(game);
  if (e.code === "Space") tryAttack(game);
  if (e.code === "KeyT") craftTorch(game);
  if (e.code === "KeyQ") eatBerry(game);
  if (e.code === "KeyC") cookMeat(game);
});
window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
  syncInput();
});

canvas.addEventListener("mousedown", (e) => {
  game.audio.ensure();
  if (game.mode === "title") { startGame(); return; }
  if (game.mode === "over") { startGame(); return; }
  if (game.mode !== "play") return;
  const c = canvasPos(e);
  const w = worldPos(e);

  // Build panel clicks come first.
  if (game.buildOpen) {
    const bb = hitButton(game.buildButtons, c.x, c.y);
    if (bb) {
      game.buildSelected = bb.kind;
      game.audio.click();
      return;
    }
    if (game.buildSelected) {
      if (e.button === 2) { game.buildSelected = null; return; }
      buildAt(game, game.buildSelected, w.x, w.y);
      return;
    }
    game.buildOpen = false;
    game.buildSelected = null;
  }
  // HUD buttons.
  const hb = hitButton(game.uiButtons, c.x, c.y);
  if (hb) {
    if (hb.id === "build") { game.buildOpen = true; game.audio.click(); }
    if (hb.id === "torch") craftTorch(game);
    if (hb.id === "eat") eatBerry(game);
    return;
  }
  // Click an inventory slot to eat from it.
  const slot = 62;
  const gap = 8;
  const invW = 6 * slot + 5 * gap;
  const ix = (VIEW_W - invW) / 2;
  const iy = VIEW_H - 78;
  if (c.y >= iy - 10 && c.y <= iy + 72 && c.x >= ix - 10 && c.x <= ix + invW + 10) {
    const idx = Math.floor((c.x - ix) / (slot + gap));
    if (idx >= 0 && idx < 6) {
      if (idx === 2) eatBerry(game);
      if (idx === 5) eatCooked(game);
    }
    return;
  }
  // Click a wolf to swing at it, a node to gather it.
  const wolf = game.wolves.find((wolf_) => wolf_.hp > 0 && dist(wolf_.x, wolf_.y, w.x, w.y) < 46);
  if (wolf) { tryAttack(game, wolf.x, wolf.y); return; }
  const node = nearestNode(game.world, w.x, w.y, 60);
  if (node && dist(node.x, node.y, game.player.x, game.player.y) < 200) {
    game.player.x = clamp(node.x - 40, 30, WORLD_W - 30);
    interact(game);
    return;
  }
  // Otherwise: walk toward the click (set a move target for a moment).
  game.moveTarget = { x: w.x, y: w.y, t: 0.9 };
});
canvas.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  if (game.buildSelected) game.buildSelected = null;
});

function startGame() {
  game.world = createWorld(20261130);
  game.player = createPlayer();
  game.wolves = [];
  game.stats = { days: 0, gathered: 0, built: 0, kills: 0, finalScore: 0 };
  game.floaters = [];
  game.toasts = [];
  game.timeOfDay = 0.08;
  game.mode = "play";
  game.buildOpen = false;
  game.buildSelected = null;
  game.nightSpawned = false;
  game.duskWarned = false;
  game.hurtFlash = 0;
  game.audio.ensure();
  game.audio.dawn();
  toast("Day 1 — gather wood, stone and berries before dark");
  statusEl.textContent = "Emberfall: day 1. Gather, build, survive the night.";
}

// ---------- the day cycle ----------
function updateDayNight(dt) {
  const prev = game.timeOfDay;
  game.timeOfDay += dt / DAY_LENGTH;
  if (game.timeOfDay >= 1) {
    game.timeOfDay -= 1;
    game.stats.days += 1;
    game.nightSpawned = false;
    game.duskWarned = false;
    burnOutTorch(game);
    clearWolves(game);
    game.audio.dawn();
    toast(`Day ${game.stats.days + 1} — you lived to see the morning`);
    statusEl.textContent = `Emberfall: day ${game.stats.days + 1}.`;
  }
  // Dusk warning, once per day.
  if (!game.duskWarned && prev < 0.5 && game.timeOfDay >= 0.5) {
    game.duskWarned = true;
    game.audio.dusk();
    toast("Dusk — night is coming. Get to your fire.");
  }
  // Wolves arrive once, when night falls.
  if (!game.nightSpawned && prev < 0.625 && game.timeOfDay >= 0.625) {
    game.nightSpawned = true;
    spawnNightPack(game);
  }
}

// ---------- camera & hints ----------
function updateCamera(dt) {
  const p = game.player;
  const tx = clamp(p.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  const ty = clamp(p.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  game.camera.x += (tx - game.camera.x) * Math.min(1, dt * 6);
  game.camera.y += (ty - game.camera.y) * Math.min(1, dt * 6);
}

function updateHint() {
  const p = game.player;
  game.hint = "";
  if (game.mode !== "play" || game.buildOpen) return;
  if (game.buildSelected) { game.hint = "Click open ground to place — right-click cancels"; return; }
  const tent = nearestStructure(game.world, "tent", p.x, p.y, 120);
  if (tent) { game.hint = "Press E to sleep in the tent (skip to dawn)"; return; }
  const fire = nearestStructure(game.world, "campfire", p.x, p.y, 130);
  if (fire && (p.inv.meat || 0) > 0) { game.hint = "Press E to cook raw meat at the fire"; return; }
  const node = nearestNode(game.world, p.x, p.y, 90);
  if (node) {
    const label = node.kind === "tree" ? "chop this tree" : node.kind === "rock" ? "mine this rock" : node.kind === "bush" ? "pick these berries" : "cut this grass";
    game.hint = `Press E to ${label}`;
    return;
  }
  if (isNight(game.timeOfDay) && game.wolves.length > 0) {
    game.hint = "Wolves! Stay in the firelight — Space swings your axe";
  }
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.elapsed += dt;
  game.blinkT += dt;
  if (game.blinkT > 0.6) { game.blinkT = 0; game.blinkOn = !game.blinkOn; }
  if (game.hurtFlash > 0) game.hurtFlash -= dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 22);

  // Click-to-move target.
  if (game.moveTarget && game.mode === "play") {
    const mt = game.moveTarget;
    mt.t -= dt;
    const d = dist(mt.x, mt.y, game.player.x, game.player.y);
    if (mt.t <= 0 || d < 12) game.moveTarget = null;
    else {
      keys.KeyW = mt.y < game.player.y - 8;
      keys.KeyS = mt.y > game.player.y + 8;
      keys.KeyA = mt.x < game.player.x - 8;
      keys.KeyD = mt.x > game.player.x + 8;
      syncInput();
    }
  }

  if (game.mode === "play" && !game.shot) {
    updateDayNight(dt);
    updatePlayer(game, dt, input);
    updateWolves(game, dt);
    updateWorld(game.world, dt);
    // Campfire smoke & embers.
    game.fireSmokeT -= dt;
    game.fireEmberT -= dt;
    for (const f of campfires(game.world)) {
      if (game.fireSmokeT <= 0) game.particles.smoke(f.x, f.y - 30);
      if (game.fireEmberT <= 0 && Math.random() < 0.6) game.particles.ember(f.x, f.y - 10);
      game.audio.crackle(dt);
    }
    if (game.fireSmokeT <= 0) game.fireSmokeT = 0.25;
    if (game.fireEmberT <= 0) game.fireEmberT = 0.4;
  }

  game.particles.update(dt);
  for (const fl of game.floaters) fl.t -= dt;
  game.floaters = game.floaters.filter((fl) => fl.t > 0);
  for (const tt of game.toasts) tt.t -= dt;
  game.toasts = game.toasts.filter((tt) => tt.t > 0);

  updateCamera(dt);
  updateHint();

  // Death saves the best score.
  if (game.mode === "over" && game.stats.finalScore > game.bestScore) {
    game.bestScore = game.stats.finalScore;
    try { localStorage.setItem("emberfall-best", String(game.bestScore)); } catch (e) { /* private mode */ }
  }

  render(ctx, game);
  drawHUD(ctx, game);
  requestAnimationFrame(frame);
}

// ---------- staged screenshots ----------
const params = new URLSearchParams(location.search);
const shotName = params.get("shot");
if (shotName) {
  game.shot = shotName;
  // A frozen frame: the world renders once from the staged state.
  applyShot(game, shotName);
  game.camera.x = clamp(game.player.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  game.camera.y = clamp(game.player.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  game.particles.update(0.5);
  // A little smoke over the staged campfire so it reads as lit.
  for (const f of campfires(game.world)) {
    game.particles.smoke(f.x, f.y - 30);
    game.particles.smoke(f.x, f.y - 40);
  }
  game.audio.muted = true;
}
requestAnimationFrame(frame);
