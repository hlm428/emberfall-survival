// EMBERFALL — the wolves: night spawns, the hunt, the bite, the retreat.
// One job: make the night dangerous, and make fire the answer to it.

import { WORLD_W, WORLD_H, WOLF_HP, ALPHA_HP, WOLF_BITE, clamp, dist } from "./config.js";
import { campfires, campfireLightRadius, blockedByStructure } from "./world.js";

const WOLF_SPEED = 150;
const ALPHA_SPEED = 175;
const BITE_RANGE = 46;
const BITE_COOLDOWN = 1.2;
const HUNT_RANGE = 700; // wolves only chase inside this distance

export function createWolf(x, y, alpha = false) {
  return {
    x, y, alpha,
    hp: alpha ? ALPHA_HP : WOLF_HP, maxHp: alpha ? ALPHA_HP : WOLF_HP,
    speed: alpha ? ALPHA_SPEED : WOLF_SPEED,
    biteCd: 0, flash: 0, flee: 0, howl: 0,
    wanderA: Math.random() * Math.PI * 2,
    wanderT: 0, stepPh: Math.random() * 6,
  };
}

// How many wolves tonight: 2 on night 1, +1 each night, capped at 6;
// from night 3 one of them is an alpha.
export function wolvesTonight(dayNumber) {
  return Math.min(2 + (dayNumber - 1), 6);
}

export function spawnNightPack(game) {
  const dayNumber = game.stats.days + 1;
  const n = wolvesTonight(dayNumber);
  const p = game.player;
  const wantAlpha = dayNumber >= 3;
  for (let i = 0; i < n; i++) {
    // Spawn at a map edge, away from the player.
    const edge = i % 4;
    let x = 60;
    let y = 60;
    if (edge === 0) { x = 60 + Math.random() * (WORLD_W - 120); y = 60; }
    if (edge === 1) { x = 60 + Math.random() * (WORLD_W - 120); y = WORLD_H - 60; }
    if (edge === 2) { x = 60; y = 60 + Math.random() * (WORLD_H - 120); }
    if (edge === 3) { x = WORLD_W - 60; y = 60 + Math.random() * (WORLD_H - 120); }
    if (dist(x, y, p.x, p.y) < 500) { x = WORLD_W - x; y = WORLD_H - y; }
    game.wolves.push(createWolf(x, y, wantAlpha && i === 0));
  }
  game.toast(`Night ${dayNumber} — ${n} ${n === 1 ? "wolf" : "wolves"} out there${wantAlpha ? ", and one of them is big" : ""}`);
  game.audio.howl();
}

// Firelight a wolf will not enter: campfires, plus the player's torch.
function fireAt(game, x, y) {
  for (const f of campfires(game.world)) {
    if (dist(x, y, f.x, f.y) < campfireLightRadius() - 20) return true;
  }
  const p = game.player;
  if (p.torchLit && dist(x, y, p.x, p.y) < 130) return true;
  return false;
}

export function updateWolves(game, dt) {
  const p = game.player;
  const isNight = game.timeOfDay >= 0.625;
  for (const w of game.wolves) {
    if (w.hp <= 0) continue;
    if (w.biteCd > 0) w.biteCd -= dt;
    if (w.flash > 0) w.flash -= dt;
    if (w.flee > 0) w.flee -= dt;
    if (w.howl > 0) w.howl -= dt;

    const dPlayer = dist(w.x, w.y, p.x, p.y);
    let tx = w.x;
    let ty = w.y;

    if (w.flee > 0) {
      // A hit wolf backs away from the player.
      tx = w.x + (w.x - p.x);
      ty = w.y + (w.y - p.y);
    } else if (isNight && dPlayer < HUNT_RANGE) {
      tx = p.x;
      ty = p.y;
    } else {
      // Wander: drift around, sniffing.
      w.wanderT -= dt;
      if (w.wanderT <= 0) {
        w.wanderT = 1.5 + Math.random() * 2;
        w.wanderA = Math.random() * Math.PI * 2;
      }
      tx = w.x + Math.cos(w.wanderA) * 100;
      ty = w.y + Math.sin(w.wanderA) * 100;
    }

    let dx = tx - w.x;
    let dy = ty - w.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const step = w.speed * dt * (w.flee > 0 ? 1.3 : 1);
    let nx = w.x + dx * step;
    let ny = w.y + dy * step;

    // Firelight is a wall: slide along its edge instead of entering.
    if (fireAt(game, nx, ny)) {
      // Try stepping sideways around the light instead.
      const px = -dy;
      const py = dx;
      const s1x = w.x + px * step;
      const s1y = w.y + py * step;
      const s2x = w.x - px * step;
      const s2y = w.y - py * step;
      if (!fireAt(game, s1x, s1y)) { nx = s1x; ny = s1y; }
      else if (!fireAt(game, s2x, s2y)) { nx = s2x; ny = s2y; }
      else { nx = w.x; ny = w.y; }
    }
    if (blockedByStructure(game.world, nx, ny)) { nx = w.x; ny = w.y; }
    nx = clamp(nx, 40, WORLD_W - 40);
    ny = clamp(ny, 40, WORLD_H - 40);
    w.moving = dist(nx, ny, w.x, w.y) > 0.5;
    if (w.moving) w.stepPh += dt * 11;
    w.x = nx;
    w.y = ny;
    w.face = dx >= 0 ? 1 : -1;

    // Bite: close, off cooldown, and the player is not safe in firelight.
    if (isNight && dPlayer < BITE_RANGE && w.biteCd <= 0 && !fireAt(game, p.x, p.y)) {
      w.biteCd = BITE_COOLDOWN;
      p.hp = Math.max(0, p.hp - WOLF_BITE);
      game.hurtFlash = 0.6;
      game.shake = 7;
      game.floaters.push({ x: p.x, y: p.y - 44, text: `-${WOLF_BITE}`, color: "#ff6b6b", t: 1 });
      game.audio.bite();
      if (Math.random() < 0.4) { w.howl = 0.8; game.audio.howl(); }
    }
  }
  // Remove the dead (their meat is already in the backpack).
  game.wolves = game.wolves.filter((w) => w.hp > 0);
}

// At dawn the pack melts back into the trees.
export function clearWolves(game) {
  game.wolves.length = 0;
}
