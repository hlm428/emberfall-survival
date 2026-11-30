// EMBERFALL — the survivor: movement, gathering, fighting, eating, sleeping.
// One job: turn keys and clicks into what the player does, and keep the
// three survival readouts (health, hunger, stamina) honest.

import {
  PLAYER_SPEED, PLAYER_SPRINT, GATHER_RANGE, ATTACK_RANGE, ATTACK_DAMAGE,
  MAX_HP, MAX_HUNGER, MAX_STAMINA, HUNGER_DRAIN, STARVING_HP_DRAIN,
  STAMINA_GATHER_COST, STAMINA_SPRINT_DRAIN, STAMINA_REGEN,
  BERRY_FOOD, COOKED_FOOD, COOKED_HEAL, clamp, dist,
} from "./config.js";
import { nearestNode, harvestNode, clampToWorld, nearestStructure } from "./world.js";

export function createPlayer() {
  return {
    x: 1200, y: 800, // spawn clearing, middle of the island
    vx: 0, vy: 0, face: 1, moving: false, sprinting: false,
    hp: MAX_HP, hunger: MAX_HUNGER, stamina: MAX_STAMINA,
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0, cooked: 0 },
    torch: false, torchLit: false,
    swing: 0, // axe swing animation timer
    gatherAnim: 0,
    stepPh: 0,
  };
}

export function addItem(player, item, n) {
  player.inv[item] = (player.inv[item] || 0) + n;
}
export function takeItem(player, item, n) {
  if ((player.inv[item] || 0) < n) return false;
  player.inv[item] -= n;
  return true;
}
export function hasItems(player, cost) {
  return Object.entries(cost).every(([k, v]) => (player.inv[k] || 0) >= v);
}
export function payItems(player, cost) {
  if (!hasItems(player, cost)) return false;
  for (const [k, v] of Object.entries(cost)) player.inv[k] -= v;
  return true;
}

export function updatePlayer(game, dt, input) {
  const p = game.player;
  if (game.mode !== "play") return;

  // --- movement ---
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.hypot(mx, my) || 1;
  const wantSprint = input.sprint && p.stamina > 1 && (mx !== 0 || my !== 0);
  const speed = wantSprint ? PLAYER_SPRINT : PLAYER_SPEED;
  p.moving = mx !== 0 || my !== 0;
  p.sprinting = wantSprint && p.moving;
  if (p.moving) {
    const nx = p.x + (mx / len) * speed * dt;
    const ny = p.y + (my / len) * speed * dt;
    const pos = clampToWorld(nx, ny);
    // Structures are solid for the player too, except campfires (walk around).
    const blocked = game.world.structures.some((s) =>
      (s.kind === "wall" && Math.abs(pos.x - s.x) < 36 && Math.abs(pos.y - s.y) < 16) ||
      (s.kind === "tent" && dist(pos.x, pos.y, s.x, s.y) < 44) ||
      (s.kind === "chest" && dist(pos.x, pos.y, s.x, s.y) < 30));
    if (!blocked) { p.x = pos.x; p.y = pos.y; }
    if (mx !== 0) p.face = mx > 0 ? 1 : -1;
    p.stepPh += dt * (p.sprinting ? 14 : 9);
  }

  // --- stamina ---
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - STAMINA_SPRINT_DRAIN * dt);
  else p.stamina = Math.min(MAX_STAMINA, p.stamina + STAMINA_REGEN * dt);

  // --- hunger, and starving hurts ---
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
  if (p.hunger <= 0) {
    p.hp = Math.max(0, p.hp - STARVING_HP_DRAIN * dt);
    game.hurtFlash = Math.max(game.hurtFlash, 0.25);
  }

  // --- timers ---
  if (p.swing > 0) p.swing -= dt;
  if (p.gatherAnim > 0) p.gatherAnim -= dt;

  // --- death ---
  if (p.hp <= 0 && game.mode === "play") {
    game.mode = "over";
    game.stats.finalScore = scoreOfGame(game);
    game.overAt = game.elapsed;
  }
}

export function scoreOfGame(game) {
  const s = game.stats;
  return s.days * 100 + s.gathered + s.built * 50;
}

// E (or a click on a node): one chop/mining/picking hit.
export function tryGather(game) {
  const p = game.player;
  if (game.mode !== "play" || p.stamina < STAMINA_GATHER_COST) return "tired";
  const node = nearestNode(game.world, p.x, p.y, GATHER_RANGE);
  if (!node) return "none";
  p.stamina -= STAMINA_GATHER_COST;
  p.gatherAnim = 0.35;
  const yield_ = harvestNode(game.world, node, 0);
  game.audio.chop(node.kind);
  game.particles.burst(node.x, node.y - 20, node.kind);
  const got = Object.entries(yield_);
  if (got.length > 0) {
    for (const [k, v] of got) {
      addItem(p, k, v);
      game.stats.gathered += v;
      game.toast(`+${v} ${k === "wood" ? "Wood" : k === "stone" ? "Stone" : k === "berry" ? "Berries" : "Fiber"}`);
    }
    return "got";
  }
  return "hit";
}

// Space (or a click on a wolf): swing the axe.
export function tryAttack(game, wx, wy) {
  const p = game.player;
  if (game.mode !== "play" || p.swing > 0) return false;
  p.swing = 0.35;
  game.audio.swing();
  let hitAny = false;
  for (const w of game.wolves) {
    if (w.hp <= 0) continue;
    const d = dist(w.x, w.y, wx ?? p.x + p.face * 50, wy ?? p.y);
    const inArc = wx === undefined ? Math.abs(w.x - p.x) < ATTACK_RANGE + 20 && Math.abs(w.y - p.y) < 46
      : d < ATTACK_RANGE + 16;
    if (inArc) {
      w.hp -= ATTACK_DAMAGE;
      w.flash = 0.2;
      w.flee = 1.2; // a hit wolf backs off for a moment
      game.particles.burst(w.x, w.y - 10, "hit");
      game.floaters.push({ x: w.x, y: w.y - 34, text: `-${ATTACK_DAMAGE}`, color: "#ffd166", t: 0.9 });
      game.audio.hit();
      hitAny = true;
      if (w.hp <= 0) {
        addItem(p, "meat", 1);
        game.stats.kills += 1;
        game.toast("+1 Raw Meat — cook it at a campfire");
        game.particles.burst(w.x, w.y - 10, "meat");
      }
    }
  }
  return hitAny;
}

// Q (or clicking the berry slot): eat one berry.
export function eatBerry(game) {
  const p = game.player;
  if (game.mode !== "play") return false;
  if ((p.inv.berry || 0) < 1) { game.toast("No berries — gather from berry bushes"); return false; }
  if (p.hunger >= MAX_HUNGER) { game.toast("Already full"); return false; }
  p.inv.berry -= 1;
  p.hunger = Math.min(MAX_HUNGER, p.hunger + BERRY_FOOD);
  game.audio.eat();
  game.toast(`Ate a berry (+${BERRY_FOOD} hunger)`);
  return true;
}

// Click a cooked-meat slot (or press C near a fire with raw meat): eat / cook.
export function eatCooked(game) {
  const p = game.player;
  if (game.mode !== "play") return false;
  if ((p.inv.cooked || 0) < 1) { game.toast("No cooked meat — cook raw meat at a campfire"); return false; }
  p.inv.cooked -= 1;
  p.hunger = Math.min(MAX_HUNGER, p.hunger + COOKED_FOOD);
  p.hp = Math.min(MAX_HP, p.hp + COOKED_HEAL);
  game.audio.eat();
  game.toast(`Ate cooked meat (+${COOKED_FOOD} hunger, +${COOKED_HEAL} health)`);
  return true;
}

export function cookMeat(game) {
  const p = game.player;
  if (game.mode !== "play") return false;
  const fire = nearestStructure(game.world, "campfire", p.x, p.y, 130);
  if (!fire) { game.toast("Stand by a campfire to cook"); return false; }
  if ((p.inv.meat || 0) < 1) { game.toast("No raw meat — wolves drop it at night"); return false; }
  p.inv.meat -= 1;
  addItem(p, "cooked", 1);
  game.audio.cook();
  game.toast("Cooked 1 meat over the fire");
  return true;
}

// E near a tent: sleep until dawn, wounds heal, hunger drops.
export function sleepInTent(game) {
  const p = game.player;
  if (game.mode !== "play") return false;
  const tent = nearestStructure(game.world, "tent", p.x, p.y, 120);
  if (!tent) return false;
  game.timeOfDay = 0.02; // dawn
  game.stats.days += 1;
  p.hp = MAX_HP;
  p.hunger = Math.max(0, p.hunger - 20);
  p.stamina = MAX_STAMINA;
  game.wolves.length = 0; // the night is over; the pack leaves
  game.audio.sleep();
  game.toast(`Day ${game.stats.days + 1} — you slept through the night`);
  return true;
}

// E near a campfire with raw meat cooks it; E near a tent sleeps; else gather.
export function interact(game) {
  if (sleepInTent(game)) return "sleep";
  const p = game.player;
  const fire = nearestStructure(game.world, "campfire", p.x, p.y, 130);
  if (fire && (p.inv.meat || 0) > 0) {
    cookMeat(game);
    return "cook";
  }
  return tryGather(game);
}
