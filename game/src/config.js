// EMBERFALL — shared constants, helpers and the seeded random generator.
// One job: every number the rest of the game agrees on lives here, so a
// price or a rate changed in one place changes everywhere (HUD, panels,
// the score formula on the game-over screen).

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 2400;
export const WORLD_H = 1600;

// A full day lasts 120 seconds: 60 s of day, 15 s of dusk, 45 s of night.
export const DAY_LENGTH = 120;
export const DAY_END = 0.5; // timeOfDay < 0.5 is day
export const DUSK_END = 0.625; // 0.5..0.625 is dusk, the rest is night

export const PLAYER_SPEED = 230; // px per second, walking
export const PLAYER_SPRINT = 340; // px per second, holding Shift
export const GATHER_RANGE = 90;
export const ATTACK_RANGE = 78;
export const ATTACK_DAMAGE = 10;
export const WOLF_BITE = 8;
export const WOLF_HP = 20;
export const ALPHA_HP = 40;

export const MAX_HP = 100;
export const MAX_HUNGER = 100;
export const MAX_STAMINA = 100;
export const HUNGER_DRAIN = 100 / 240; // a full belly lasts 4 minutes
export const STARVING_HP_DRAIN = 2; // hp per second while hunger is 0
export const STAMINA_GATHER_COST = 8;
export const STAMINA_SPRINT_DRAIN = 14; // per second
export const STAMINA_REGEN = 10; // per second while not sprinting

export const BERRY_FOOD = 15; // hunger restored by one berry
export const COOKED_FOOD = 35; // hunger restored by one cooked meat
export const COOKED_HEAL = 10; // hp restored by one cooked meat

// Build recipes: what each structure costs, and what it does.
export const RECIPES = {
  campfire: { name: "Campfire", cost: { wood: 5, stone: 3 }, desc: "Light + cooks meat + wolves keep away" },
  wall: { name: "Wood Wall", cost: { wood: 4 }, desc: "Blocks wolves" },
  tent: { name: "Tent", cost: { wood: 8, fiber: 2 }, desc: "Sleep here: dawn comes, wounds heal" },
  chest: { name: "Storage Chest", cost: { wood: 3, stone: 2 }, desc: "A camp feels like home" },
};
export const TORCH_COST = { wood: 1, fiber: 1 };

// What each wild node gives when gathered.
export const NODE_YIELD = { tree: { wood: 2 }, rock: { stone: 2 }, bush: { berry: 3 }, grass: { fiber: 2 } };
export const NODE_HP = { tree: 3, rock: 3, bush: 2, grass: 1 };
export const NODE_REGROW = 45; // seconds before a harvested node grows back

export const ITEMS = ["wood", "stone", "berry", "fiber", "meat", "cooked"];
export const ITEM_LABEL = { wood: "Wood", stone: "Stone", berry: "Berry", fiber: "Fiber", meat: "Raw Meat", cooked: "Cooked Meat" };
export const ITEM_COLOR = { wood: "#b07a3e", stone: "#9aa0a8", berry: "#e14b6a", fiber: "#c9b458", meat: "#d97b7b", cooked: "#e08a3c" };

// Score: days x 100 + gathered + built x 50. The game-over screen prints it.
export function scoreOf(stats) {
  return stats.days * 100 + stats.gathered + stats.built * 50;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
export function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Deterministic PRNG (mulberry32) so the island looks the same every load:
// the staged screenshots always show the same world.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
