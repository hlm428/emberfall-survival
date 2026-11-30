// EMBERFALL — crafting and building: recipes, costs, placement.
// One job: turn backpack materials into things that stand on the island.

import { RECIPES, TORCH_COST, ITEM_LABEL, dist } from "./config.js";
import { hasItems, payItems, addItem } from "./player.js";

export const BUILD_KEYS = ["campfire", "wall", "tent", "chest"];

// Can this structure go here? Not in the pond, not on top of another
// structure, not on a wild node, and inside the island.
export function canPlaceAt(game, kind, x, y) {
  if (x < 80 || y < 80 || x > 2320 || y > 1520) return "Too close to the island's edge";
  const pond = game.world.pond;
  if (dist(x, y, pond.x, pond.y) < 240) return "Too wet — not in the pond";
  for (const s of game.world.structures) {
    if (dist(x, y, s.x, s.y) < 90) return "Too close to another building";
  }
  for (const n of game.world.nodes) {
    if (n.hp > 0 && dist(x, y, n.x, n.y) < 70) return "Clear the plants here first";
  }
  if (dist(x, y, game.player.x, game.player.y) < 50) return "Step aside a little";
  return null;
}

export function buildAt(game, kind, x, y) {
  const recipe = RECIPES[kind];
  if (!recipe) return false;
  if (!hasItems(game.player, recipe.cost)) {
    game.toast(`Need ${costText(recipe.cost)} for a ${recipe.name}`);
    return false;
  }
  const blocked = canPlaceAt(game, kind, x, y);
  if (blocked) {
    game.toast(blocked);
    return false;
  }
  payItems(game.player, recipe.cost);
  game.world.structures.push({ kind, x, y, hp: kind === "wall" ? 40 : 100 });
  game.stats.built += 1;
  game.audio.build();
  game.particles.burst(x, y - 10, "build");
  game.toast(`${recipe.name} built!`);
  return true;
}

export function costText(cost) {
  return Object.entries(cost)
    .map(([k, v]) => `${v} ${ITEM_LABEL[k]}`)
    .join(" + ");
}

// T: craft a torch from wood and fiber. One torch, held until dawn.
export function craftTorch(game) {
  const p = game.player;
  if (game.mode !== "play") return false;
  if (p.torch) { game.toast("You already carry a torch"); return false; }
  if (!hasItems(p, TORCH_COST)) {
    game.toast(`A torch needs ${costText(TORCH_COST)}`);
    return false;
  }
  payItems(p, TORCH_COST);
  p.torch = true;
  p.torchLit = true;
  game.audio.craft();
  game.toast("Torch lit — wolves keep their distance");
  return true;
}

// A lit torch burns out at dawn.
export function burnOutTorch(game) {
  const p = game.player;
  if (p.torch) {
    p.torch = false;
    p.torchLit = false;
    game.toast("Your torch burned out");
  }
}
