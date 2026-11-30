// EMBERFALL — drawing: the island, its creatures, the firelight, the night.
// One job: turn game state into pixels. All art is code — no image files.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, clamp, lerp, dist } from "./config.js";
import { campfireLightRadius } from "./world.js";

// ---------- particles & floating text (owned here, driven from main.js) ----------
export function createParticles() {
  return {
    list: [],
    burst(x, y, kind) {
      const colors = {
        tree: ["#7a5230", "#5d8a3c", "#a8c46a"],
        rock: ["#9aa0a8", "#7c828a", "#c8ccd2"],
        bush: ["#e14b6a", "#5d8a3c", "#7a5230"],
        grass: ["#c9b458", "#8a9a4b", "#d8cf8a"],
        hit: ["#ffd166", "#ff6b6b", "#ffffff"],
        meat: ["#d97b7b", "#b05050", "#e8a0a0"],
        build: ["#c9a86a", "#8a6a3e", "#e8d5a0"],
      }[kind] || ["#ffffff"];
      for (let i = 0; i < 10; i++) {
        this.list.push({
          x, y,
          vx: (Math.random() - 0.5) * 160, vy: -40 - Math.random() * 120,
          life: 0.5 + Math.random() * 0.4, t: 0,
          color: colors[i % colors.length], size: 2 + Math.random() * 3,
        });
      }
    },
    smoke(x, y) {
      this.list.push({
        x: x + (Math.random() - 0.5) * 10, y,
        vx: (Math.random() - 0.5) * 12, vy: -34 - Math.random() * 18,
        life: 1.6, t: 0, color: "rgba(200,200,200,0.35)", size: 5 + Math.random() * 5, smoke: true,
      });
    },
    ember(x, y) {
      this.list.push({
        x: x + (Math.random() - 0.5) * 26, y: y - 6,
        vx: (Math.random() - 0.5) * 14, vy: -50 - Math.random() * 40,
        life: 0.7 + Math.random() * 0.5, t: 0, color: "#ffb347", size: 1.5 + Math.random() * 2,
      });
    },
    update(dt) {
      for (const pt of this.list) {
        pt.t += dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (!pt.smoke) pt.vy += 260 * dt;
      }
      this.list = this.list.filter((pt) => pt.t < pt.life);
    },
    draw(ctx, cam) {
      for (const pt of this.list) {
        const a = 1 - pt.t / pt.life;
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.size * (pt.smoke ? 1 + pt.t : 1), 0, 6.29);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  };
}

// ---------- day / night ----------
export function darknessAt(t) {
  if (t < 0.5) return 0;
  if (t < 0.625) return ((t - 0.5) / 0.125) * 0.5;
  if (t < 0.95) return 0.5 + ((t - 0.625) / 0.325) * 0.18;
  return 0.68 * (1 - (t - 0.95) / 0.05);
}
export function isNight(t) {
  return t >= 0.625;
}
export function phaseName(t) {
  if (t < 0.5) return "Day";
  if (t < 0.625) return "Dusk";
  return "Night";
}

// ---------- terrain ----------
function drawGround(ctx, game, cam) {
  const w = game.world;
  // Grass base with a soft vignette of darker green at the edges.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, "#79b25e");
  g.addColorStop(1, "#5e9c4e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Dirt patches.
  ctx.fillStyle = "rgba(169,138,95,0.5)";
  for (const p of w.patches) {
    ctx.beginPath();
    ctx.ellipse(p.x - cam.x, p.y - cam.y, p.rx, p.ry, 0, 0, 6.29);
    ctx.fill();
  }
  // Pond.
  ctx.fillStyle = "#5ea8c9";
  ctx.beginPath();
  ctx.ellipse(w.pond.x - cam.x, w.pond.y - cam.y, w.pond.rx, w.pond.ry, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.beginPath();
  ctx.ellipse(w.pond.x - cam.x - 40, w.pond.y - cam.y - 24, 90, 26, -0.2, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = "#4a8a5a";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(w.pond.x - cam.x, w.pond.y - cam.y, w.pond.rx + 4, w.pond.ry + 4, 0, 0, 6.29);
  ctx.stroke();

  // Grass tufts, flowers, pebbles.
  ctx.strokeStyle = "#4e8a42";
  ctx.lineWidth = 2;
  for (const t of w.tufts) {
    const x = t.x - cam.x;
    const y = t.y - cam.y;
    if (x < -20 || x > VIEW_W + 20 || y < -20 || y > VIEW_H + 20) continue;
    const sway = Math.sin(game.elapsed * 1.5 + t.ph) * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4 + sway, y - 9 * t.s);
    ctx.moveTo(x, y);
    ctx.lineTo(x + sway, y - 11 * t.s);
    ctx.moveTo(x, y);
    ctx.lineTo(x + 4 + sway, y - 8 * t.s);
    ctx.stroke();
  }
  for (const f of w.flowers) {
    const x = f.x - cam.x;
    const y = f.y - cam.y;
    if (x < -10 || x > VIEW_W + 10 || y < -10 || y > VIEW_H + 10) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, 6.29);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(120,120,120,0.5)";
  for (const p of w.pebbles) {
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.r, 0, 6.29);
    ctx.fill();
  }
}

// ---------- nodes ----------
function drawTree(ctx, n, cam, t) {
  const x = n.x - cam.x;
  const y = n.y - cam.y;
  const sway = Math.sin(t * 1.2 + n.id) * 2;
  ctx.fillStyle = "#6b4a2c";
  ctx.fillRect(x - 5, y - 34, 10, 36);
  ctx.fillStyle = "#2f6b2a";
  ctx.beginPath(); ctx.arc(x - 14 + sway, y - 44, 20, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#3c7d33";
  ctx.beginPath(); ctx.arc(x + 12 + sway, y - 48, 22, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#4c9140";
  ctx.beginPath(); ctx.arc(x + sway, y - 62, 22, 0, 6.29); ctx.fill();
  if (n.hp < n.maxHp) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(x - 14, y - 78, 28, 4);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(x - 14, y - 78, 28 * (n.hp / n.maxHp), 4);
  }
}
function drawRock(ctx, n, cam) {
  const x = n.x - cam.x;
  const y = n.y - cam.y;
  ctx.fillStyle = "#8d9299";
  ctx.beginPath();
  ctx.moveTo(x - 24, y + 4); ctx.lineTo(x - 14, y - 22); ctx.lineTo(x + 6, y - 26);
  ctx.lineTo(x + 24, y - 8); ctx.lineTo(x + 18, y + 6); ctx.lineTo(x - 18, y + 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#b9bec4";
  ctx.beginPath();
  ctx.moveTo(x - 14, y - 22); ctx.lineTo(x + 6, y - 26); ctx.lineTo(x + 2, y - 10); ctx.lineTo(x - 10, y - 8);
  ctx.closePath(); ctx.fill();
  if (n.hp < n.maxHp) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(x - 14, y - 34, 28, 4);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(x - 14, y - 34, 28 * (n.hp / n.maxHp), 4);
  }
}
function drawBush(ctx, n, cam, t) {
  const x = n.x - cam.x;
  const y = n.y - cam.y;
  ctx.fillStyle = "#2f6b2a";
  ctx.beginPath(); ctx.arc(x - 12, y - 8, 14, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 10, y - 10, 15, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#3c7d33";
  ctx.beginPath(); ctx.arc(x, y - 16, 14, 0, 6.29); ctx.fill();
  if (n.hp > 0) {
    ctx.fillStyle = "#e14b6a";
    const berries = [[-10, -14], [4, -20], [14, -10], [-2, -8]];
    for (const [bx, by] of berries) {
      ctx.beginPath();
      ctx.arc(x + bx, y + by, 3.4, 0, 6.29);
      ctx.fill();
    }
  }
}
function drawGrass(ctx, n, cam, t) {
  const x = n.x - cam.x;
  const y = n.y - cam.y;
  ctx.strokeStyle = "#c9b458";
  ctx.lineWidth = 2.5;
  const sway = Math.sin(t * 1.6 + n.id) * 3;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 6, y);
    ctx.lineTo(x + i * 6 + sway + i * 2, y - 22 - Math.abs(i));
    ctx.stroke();
  }
}

// ---------- structures ----------
function drawCampfire(ctx, s, cam, t) {
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  // Warm glow on the ground.
  const glow = ctx.createRadialGradient(x, y, 8, x, y, 90);
  glow.addColorStop(0, "rgba(255,170,60,0.35)");
  glow.addColorStop(1, "rgba(255,170,60,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 90, 0, 6.29); ctx.fill();
  // Stone ring.
  ctx.fillStyle = "#8d9299";
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.283;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 24, y + Math.sin(a) * 12, 6, 0, 6.29);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = "#6b4a2c";
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x - 14, y - 4); ctx.lineTo(x + 14, y + 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 14, y - 4); ctx.lineTo(x - 14, y + 4); ctx.stroke();
  // Flame: three flickering tongues.
  const f = Math.sin(t * 9 + s.x) * 3;
  const flames = [
    { c: "#ffdd55", h: 30 + f, w: 12 },
    { c: "#ff9a2e", h: 22 + f * 0.7, w: 9 },
    { c: "#ff5a1f", h: 14 + f * 0.5, w: 6 },
  ];
  for (const fl of flames) {
    ctx.fillStyle = fl.c;
    ctx.beginPath();
    ctx.moveTo(x - fl.w, y - 4);
    ctx.quadraticCurveTo(x - fl.w * 0.4, y - fl.h, x + f * 0.4, y - fl.h - 6);
    ctx.quadraticCurveTo(x + fl.w * 0.4, y - fl.h, x + fl.w, y - 4);
    ctx.closePath();
    ctx.fill();
  }
}
function drawWall(ctx, s, cam) {
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  ctx.fillStyle = "#8a6a3e";
  ctx.fillRect(x - 34, y - 34, 68, 34);
  ctx.fillStyle = "#a87f4c";
  for (let i = 0; i < 4; i++) ctx.fillRect(x - 32 + i * 17, y - 32, 13, 30);
  ctx.fillStyle = "#6b4a2c";
  ctx.fillRect(x - 36, y - 36, 72, 5);
}
function drawTent(ctx, s, cam) {
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(x, y + 8, 44, 10, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#c96f4a";
  ctx.beginPath();
  ctx.moveTo(x - 40, y + 6); ctx.lineTo(x, y - 44); ctx.lineTo(x + 40, y + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e08a5a";
  ctx.beginPath();
  ctx.moveTo(x - 40, y + 6); ctx.lineTo(x, y - 44); ctx.lineTo(x, y + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#2b2118";
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 6); ctx.lineTo(x, y - 18); ctx.lineTo(x + 12, y + 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#8a4a30";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y - 44); ctx.lineTo(x, y + 6); ctx.stroke();
}
function drawChest(ctx, s, cam) {
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  ctx.fillStyle = "#7a5230";
  ctx.fillRect(x - 20, y - 18, 40, 24);
  ctx.fillStyle = "#9a6a3e";
  ctx.fillRect(x - 20, y - 18, 40, 10);
  ctx.fillStyle = "#d8b25a";
  ctx.fillRect(x - 3, y - 14, 6, 14);
  ctx.fillRect(x - 20, y - 8, 40, 3);
}

// ---------- creatures ----------
function drawPlayer(ctx, p, cam, t) {
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const bob = p.moving ? Math.sin(p.stepPh) * 2 : Math.sin(t * 2) * 1;
  // Shadow.
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath(); ctx.ellipse(x, y + 16, 20, 7, 0, 0, 6.29); ctx.fill();
  // Legs.
  const legSwing = p.moving ? Math.sin(p.stepPh) * 6 : 0;
  ctx.strokeStyle = "#3a2e22";
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x - 5, y + 2); ctx.lineTo(x - 5 + legSwing, y + 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 5, y + 2); ctx.lineTo(x + 5 - legSwing, y + 16); ctx.stroke();
  // Cloak.
  ctx.fillStyle = "#3e7d6b";
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 6);
  ctx.quadraticCurveTo(x - 15, y - 16, x - 6, y - 20);
  ctx.lineTo(x + 6, y - 20);
  ctx.quadraticCurveTo(x + 15, y - 16, x + 13, y + 6);
  ctx.closePath(); ctx.fill();
  // Backpack.
  ctx.fillStyle = "#7a5230";
  ctx.fillRect(x - p.face * 16 - 5, y - 16, 10, 14);
  ctx.fillStyle = "#a87f4c";
  ctx.fillRect(x - p.face * 16 - 5, y - 16, 10, 4);
  // Hood + face.
  ctx.fillStyle = "#2f6355";
  ctx.beginPath(); ctx.arc(x, y - 26 + bob * 0.3, 11, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#f2c9a0";
  ctx.beginPath(); ctx.arc(x + p.face * 3, y - 25 + bob * 0.3, 7, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#2b2118";
  ctx.beginPath(); ctx.arc(x + p.face * 5, y - 26 + bob * 0.3, 1.4, 0, 6.29); ctx.fill();
  // Torch in hand.
  if (p.torchLit) {
    const hx = x + p.face * 16;
    const hy = y - 8 + bob * 0.3;
    ctx.strokeStyle = "#6b4a2c";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(hx, hy + 8); ctx.lineTo(hx, hy - 10); ctx.stroke();
    const f = Math.sin(t * 11) * 2;
    ctx.fillStyle = "#ff9a2e";
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy - 10);
    ctx.quadraticCurveTo(hx, hy - 26 + f, hx + 6, hy - 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffdd55";
    ctx.beginPath();
    ctx.moveTo(hx - 3.5, hy - 10);
    ctx.quadraticCurveTo(hx, hy - 20 + f, hx + 3.5, hy - 10);
    ctx.closePath(); ctx.fill();
  }
  // Axe swing arc.
  if (p.swing > 0) {
    const prog = 1 - p.swing / 0.35;
    const a0 = -1.2 + prog * 2.4;
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x + p.face * 10, y - 10, 34, p.face > 0 ? a0 - 0.9 : Math.PI - a0 - 0.9 + 1.8, p.face > 0 ? a0 + 0.4 : Math.PI - a0 + 0.4 + 1.8);
    ctx.stroke();
  }
  // Gather reach: a faint ring on the nearest node.
  if (p.gatherAnim > 0) {
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y - 10, 26 + (0.35 - p.gatherAnim) * 30, 0, 6.29);
    ctx.stroke();
  }
}

function drawWolf(ctx, w, cam, t, night) {
  const x = w.x - cam.x;
  const y = w.y - cam.y;
  const s = w.alpha ? 1.35 : 1;
  const legSwing = w.moving ? Math.sin(w.stepPh) * 5 : 0;
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath(); ctx.ellipse(x, y + 12 * s, 22 * s, 7 * s, 0, 0, 6.29); ctx.fill();
  // Tail.
  ctx.strokeStyle = w.alpha ? "#4a4d52" : "#7c828a";
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(x - w.face * 20 * s, y - 4);
  ctx.quadraticCurveTo(x - w.face * 32 * s, y - 8 - Math.sin(t * 3 + w.x) * 4, x - w.face * 34 * s, y + 2);
  ctx.stroke();
  // Legs.
  ctx.strokeStyle = "#5d6167";
  ctx.lineWidth = 4 * s;
  for (const lx of [-12, -4, 6, 14]) {
    const sw = (lx % 2 === 0 ? legSwing : -legSwing);
    ctx.beginPath();
    ctx.moveTo(x + lx * s, y + 2);
    ctx.lineTo(x + lx * s + sw, y + 12 * s);
    ctx.stroke();
  }
  // Body.
  ctx.fillStyle = w.alpha ? "#5d6167" : "#8a8f96";
  ctx.beginPath();
  ctx.ellipse(x, y - 4, 24 * s, 13 * s, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = w.alpha ? "#4a4d52" : "#6e737a";
  ctx.beginPath();
  ctx.ellipse(x - w.face * 4 * s, y - 10, 16 * s, 9 * s, 0, 0, 6.29);
  ctx.fill();
  // Head + snout + ears.
  const hx = x + w.face * 22 * s;
  const hy = y - 12 * s;
  ctx.fillStyle = w.alpha ? "#5d6167" : "#8a8f96";
  ctx.beginPath(); ctx.arc(hx, hy, 10 * s, 0, 6.29); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + w.face * 6 * s, hy - 8 * s);
  ctx.lineTo(hx + w.face * 10 * s, hy - 16 * s);
  ctx.lineTo(hx + w.face * 13 * s, hy - 6 * s);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx - w.face * 4 * s, hy - 8 * s);
  ctx.lineTo(hx - w.face * 2 * s, hy - 17 * s);
  ctx.lineTo(hx + w.face * 3 * s, hy - 8 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#6e737a";
  ctx.beginPath();
  ctx.ellipse(hx + w.face * 9 * s, hy + 2, 5 * s, 3.5 * s, 0, 0, 6.29);
  ctx.fill();
  // Eyes: red, always readable — the threat must read at a glance.
  ctx.fillStyle = "#ff2e2e";
  ctx.beginPath(); ctx.arc(hx + w.face * 3 * s, hy - 3, 2.2 * s, 0, 6.29); ctx.fill();
  if (w.alpha) {
    ctx.fillStyle = "#ffd166";
    ctx.font = `bold ${11 * s}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("ALPHA", x, y - 30 * s);
  }
  // Hurt flash + hp bar.
  if (w.flash > 0) {
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(x, y - 4, 24 * s, 13 * s, 0, 0, 6.29); ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (w.hp < w.maxHp) {
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(x - 18 * s, y - 30 * s, 36 * s, 4);
    ctx.fillStyle = "#ff6b6b";
    ctx.fillRect(x - 18 * s, y - 30 * s, 36 * s * (w.hp / w.maxHp), 4);
  }
}

// ---------- the frame ----------
let lightCanvas = null;

export function render(ctx, game) {
  const t = game.elapsed;
  const p = game.player;
  const cam = game.camera;
  const night = isNight(game.timeOfDay);
  const dark = darknessAt(game.timeOfDay);

  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  drawGround(ctx, game, cam);

  // Depth sort: nodes, structures, wolves, player by y.
  const drawables = [];
  for (const n of game.world.nodes) {
    if (n.hp <= 0) continue;
    drawables.push({ y: n.y, f: () => {
      if (n.kind === "tree") drawTree(ctx, n, cam, t);
      else if (n.kind === "rock") drawRock(ctx, n, cam);
      else if (n.kind === "bush") drawBush(ctx, n, cam, t);
      else drawGrass(ctx, n, cam, t);
    } });
  }
  for (const s of game.world.structures) {
    drawables.push({ y: s.y, f: () => {
      if (s.kind === "campfire") drawCampfire(ctx, s, cam, t);
      else if (s.kind === "wall") drawWall(ctx, s, cam);
      else if (s.kind === "tent") drawTent(ctx, s, cam);
      else drawChest(ctx, s, cam);
    } });
  }
  for (const w of game.wolves) drawables.push({ y: w.y, f: () => drawWolf(ctx, w, cam, t, night) });
  drawables.push({ y: p.y, f: () => drawPlayer(ctx, p, cam, t) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();

  game.particles.draw(ctx, cam);

  // Floating damage numbers.
  ctx.font = "bold 16px sans-serif";
  ctx.textAlign = "center";
  for (const fl of game.floaters) {
    ctx.globalAlpha = clamp(fl.t, 0, 1);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x - cam.x, fl.y - cam.y - (1 - fl.t) * 30);
  }
  ctx.globalAlpha = 1;

  // Drifting clouds by day, fireflies by night.
  if (!night) {
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 397 + t * 12) % (VIEW_W + 300)) - 150;
      const cy = 60 + i * 55;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70, 18, 0, 0, 6.29);
      ctx.ellipse(cx + 40, cy + 8, 50, 14, 0, 0, 6.29);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = "#ffe98a";
    for (let i = 0; i < 14; i++) {
      const fx = (Math.sin(t * 0.7 + i * 2.3) * 0.5 + 0.5) * VIEW_W;
      const fy = 120 + ((i * 97) % 480) + Math.sin(t * 1.3 + i) * 12;
      ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t * 2 + i * 1.7);
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // --- night darkness with holes of light (offscreen lightmap) ---
  if (dark > 0.01) {
    if (!lightCanvas) {
      lightCanvas = document.createElement("canvas");
      lightCanvas.width = VIEW_W;
      lightCanvas.height = VIEW_H;
    }
    const lc = lightCanvas.getContext("2d");
    lc.clearRect(0, 0, VIEW_W, VIEW_H);
    lc.globalCompositeOperation = "source-over";
    lc.fillStyle = `rgba(8,12,34,${dark})`;
    lc.fillRect(0, 0, VIEW_W, VIEW_H);
    lc.globalCompositeOperation = "destination-out";
    const hole = (x, y, r, strength = 1) => {
      const g = lc.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      lc.fillStyle = g;
      lc.beginPath(); lc.arc(x, y, r, 0, 6.29); lc.fill();
    };
    for (const s of game.world.structures) {
      if (s.kind === "campfire") hole(s.x - cam.x, s.y - cam.y, campfireLightRadius(), 0.96);
    }
    if (p.torchLit) hole(p.x - cam.x, p.y - cam.y, 150, 0.9);
    hole(p.x - cam.x, p.y - cam.y, 70, 0.55); // the survivor is never fully blind
    ctx.drawImage(lightCanvas, 0, 0);
    // Wolves' eyes glow in the dark, so the threat always reads.
    if (dark > 0.1) {
      for (const w of game.wolves) {
        const s = w.alpha ? 1.35 : 1;
        const ex = w.x + w.face * 22 * s - cam.x + w.face * 3 * s;
        const ey = w.y - 12 * s - cam.y - 3;
        const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 9);
        eg.addColorStop(0, "rgba(255,46,46,0.95)");
        eg.addColorStop(1, "rgba(255,46,46,0)");
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(ex, ey, 9, 0, 6.29);
        ctx.fill();
      }
    }
  }
  // Dusk's orange wash.
  if (game.timeOfDay >= 0.5 && game.timeOfDay < 0.68) {
    const a = 0.14 * (1 - Math.abs(game.timeOfDay - 0.59) / 0.09);
    ctx.fillStyle = `rgba(255,120,40,${clamp(a, 0, 0.14)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  // Hurt vignette.
  if (game.hurtFlash > 0) {
    ctx.fillStyle = `rgba(255,40,40,${clamp(game.hurtFlash, 0, 0.4)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
