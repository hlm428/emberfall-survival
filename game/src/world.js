// EMBERFALL — the island: terrain, wild nodes, built structures.
// One job: own the world data (where every tree, rock, bush, pond and
// player-built structure is) and the rules for harvesting and regrowing.

import {
  WORLD_W, WORLD_H, NODE_HP, NODE_YIELD, NODE_REGROW, mulberry32, dist, clamp,
} from "./config.js";

const NODE_SPACING = 110; // nodes keep this far apart so the island reads clearly

export function createWorld(seed = 20261130) {
  const rnd = mulberry32(seed);
  const world = {
    seed,
    // Decorative terrain: grass tufts, flowers, pebbles and dirt patches.
    tufts: [],
    flowers: [],
    pebbles: [],
    patches: [],
    pond: { x: 1880, y: 420, rx: 210, ry: 130 },
    nodes: [], // { id, kind, x, y, hp, maxHp, regrow }
    structures: [], // { kind, x, y, hp } — campfire, wall, tent, chest
    nextNodeId: 1,
  };

  for (let i = 0; i < 420; i++) {
    world.tufts.push({ x: rnd() * WORLD_W, y: rnd() * WORLD_H, s: 0.7 + rnd() * 0.7, ph: rnd() * 6.28 });
  }
  for (let i = 0; i < 90; i++) {
    world.flowers.push({ x: rnd() * WORLD_W, y: rnd() * WORLD_H, c: ["#e8e36a", "#e78fb3", "#ffffff", "#f2a65a"][i % 4] });
  }
  for (let i = 0; i < 160; i++) {
    world.pebbles.push({ x: rnd() * WORLD_W, y: rnd() * WORLD_H, r: 2 + rnd() * 4 });
  }
  for (let i = 0; i < 26; i++) {
    world.patches.push({ x: rnd() * WORLD_W, y: rnd() * WORLD_H, rx: 40 + rnd() * 90, ry: 24 + rnd() * 50 });
  }

  // Scatter nodes with a minimum spacing, kept out of the pond and the
  // spawn clearing in the middle so the opening view is never blocked.
  const kinds = ["tree", "tree", "tree", "rock", "rock", "bush", "bush", "grass", "grass"];
  let guard = 0;
  while (world.nodes.length < 64 && guard++ < 4000) {
    const x = 90 + rnd() * (WORLD_W - 180);
    const y = 90 + rnd() * (WORLD_H - 180);
    if (dist(x, y, world.pond.x, world.pond.y) < 260) continue;
    if (dist(x, y, WORLD_W / 2, WORLD_H / 2) < 190) continue;
    if (world.nodes.some((n) => dist(n.x, n.y, x, y) < NODE_SPACING)) continue;
    const kind = kinds[Math.floor(rnd() * kinds.length)];
    world.nodes.push({ id: world.nextNodeId++, kind, x, y, hp: NODE_HP[kind], maxHp: NODE_HP[kind], regrow: 0 });
  }
  return world;
}

// The closest living node within range of a point, or null.
export function nearestNode(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const n of world.nodes) {
    if (n.hp <= 0) continue;
    const d = dist(n.x, n.y, x, y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

// One hit on a node. Returns the yield { wood: 2 } on the final hit, else {}.
export function harvestNode(world, node, dt) {
  node.hp -= 1;
  if (node.hp > 0) return {};
  node.regrow = NODE_REGROW;
  const out = {};
  for (const [k, v] of Object.entries(NODE_YIELD[node.kind])) out[k] = v;
  return out;
}

export function updateWorld(world, dt) {
  for (const n of world.nodes) {
    if (n.hp <= 0) {
      n.regrow -= dt;
      if (n.regrow <= 0) n.hp = n.maxHp;
    }
  }
}

// A campfire's warm light. Wolves will not step inside it.
export function campfireLightRadius() {
  return 250;
}
export function campfires(world) {
  return world.structures.filter((s) => s.kind === "campfire");
}
export function nearestStructure(world, kind, x, y, range) {
  let best = null;
  let bestD = range;
  for (const s of world.structures) {
    if (kind && s.kind !== kind) continue;
    const d = dist(s.x, s.y, x, y);
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}

// Is this point inside any wall or tent (wolves cannot pass, player can)?
export function blockedByStructure(world, x, y) {
  for (const s of world.structures) {
    if (s.kind === "wall" && Math.abs(x - s.x) < 34 && Math.abs(y - s.y) < 14) return true;
    if (s.kind === "tent" && dist(x, y, s.x, s.y) < 40) return true;
    if (s.kind === "chest" && dist(x, y, s.x, s.y) < 26) return true;
    if (s.kind === "campfire" && dist(x, y, s.x, s.y) < 26) return true;
  }
  return false;
}

export function clampToWorld(x, y, margin = 30) {
  return { x: clamp(x, margin, WORLD_W - margin), y: clamp(y, margin, WORLD_H - margin) };
}
