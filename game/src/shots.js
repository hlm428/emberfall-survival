// EMBERFALL — staged screenshots: the same game, frozen at four moments.
// One job: given ?shot=cover|night|build|camp, set the exact state the
// screenshot needs (time of day, backpack, buildings, wolves) using only
// the game's own state — the render path is untouched, so every shot is a
// real render of the game's own code.

import { createWolf } from "./enemy.js";

function clearStructures(game) {
  game.world.structures.length = 0;
}

export function applyShot(game, name) {
  const p = game.player;
  game.mode = "play";
  game.buildOpen = false;
  game.buildSelected = null;
  game.wolves.length = 0;
  game.toasts.length = 0;
  game.floaters.length = 0;
  clearStructures(game);

  if (name === "cover") {
    // Day 1, mid-morning: the survivor mid-gather, campfire smoking,
    // a wolf watching from the treeline. All six cover elements in frame.
    game.timeOfDay = 0.22;
    game.stats.days = 0;
    game.stats.gathered = 28;
    game.stats.built = 1;
    game.stats.kills = 0;
    p.x = 1200; p.y = 800;
    p.face = 1;
    p.hp = 86; p.hunger = 72; p.stamina = 90;
    p.inv = { wood: 12, stone: 8, berry: 6, fiber: 4, meat: 2, cooked: 0 };
    p.torch = false; p.torchLit = false;
    game.world.structures.push({ kind: "campfire", x: 1070, y: 700, hp: 100 });
    game.wolves.push(createWolf(1520, 660));
    game.wolves[0].face = -1;
    game.hint = "";
    return true;
  }

  if (name === "night") {
    // Deep night: the campfire's ring of light, wolves circling just
    // outside it, the survivor holding a torch, hunger running low.
    game.timeOfDay = 0.85;
    game.stats.days = 1;
    game.stats.gathered = 41;
    game.stats.built = 1;
    game.stats.kills = 1;
    p.x = 1200; p.y = 800;
    p.face = -1;
    p.hp = 64; p.hunger = 48; p.stamina = 55;
    p.inv = { wood: 6, stone: 4, berry: 2, fiber: 1, meat: 1, cooked: 1 };
    p.torch = true; p.torchLit = true;
    game.world.structures.push({ kind: "campfire", x: 1140, y: 720, hp: 100 });
    // Wolves circle just outside the firelight, half-lit at its edge.
    const w1 = createWolf(880, 680); w1.face = 1;
    const w2 = createWolf(1400, 680); w2.face = -1;
    const w3 = createWolf(1140, 990); w3.face = -1;
    game.wolves.push(w1, w2, w3);
    game.hint = "";
    return true;
  }

  if (name === "build") {
    // Day 1, the build panel open over the island: costs, what the
    // backpack holds, and a half-built camp behind the panel.
    game.timeOfDay = 0.3;
    game.stats.days = 0;
    game.stats.gathered = 19;
    game.stats.built = 0;
    game.stats.kills = 0;
    p.x = 1200; p.y = 900;
    p.face = 1;
    p.hp = 100; p.hunger = 88; p.stamina = 100;
    p.inv = { wood: 9, stone: 5, berry: 4, fiber: 3, meat: 0, cooked: 0 };
    p.torch = false; p.torchLit = false;
    game.buildOpen = true;
    game.buildSelected = "campfire";
    game.hint = "";
    return true;
  }

  if (name === "camp") {
    // Dusk on day 2: a finished camp — tent, wall, fire and chest —
    // with the survivor standing in the middle of it.
    game.timeOfDay = 0.56;
    game.stats.days = 1;
    game.stats.gathered = 52;
    game.stats.built = 4;
    game.stats.kills = 2;
    p.x = 1230; p.y = 830;
    p.face = 1;
    p.hp = 100; p.hunger = 66; p.stamina = 80;
    p.inv = { wood: 4, stone: 2, berry: 8, fiber: 0, meat: 0, cooked: 3 };
    p.torch = false; p.torchLit = false;
    game.world.structures.push({ kind: "tent", x: 1080, y: 700, hp: 100 });
    game.world.structures.push({ kind: "campfire", x: 1200, y: 760, hp: 100 });
    game.world.structures.push({ kind: "chest", x: 1330, y: 720, hp: 100 });
    game.world.structures.push({ kind: "wall", x: 1050, y: 830, hp: 40 });
    game.world.structures.push({ kind: "wall", x: 1350, y: 830, hp: 40 });
    game.hint = "";
    return true;
  }
  return false;
}
