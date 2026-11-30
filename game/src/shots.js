// Staged screenshot states (?shot=day|night|gather|build&seed=N).
// Each one poses the lagoon deterministically: fixed time of day and tide,
// fixed inventory, fixed structures and threats, so the same URL renders
// the same frame every load. The game loop never runs in shot mode.
import { depthAt } from './world.js';

// Find a standable spot near (cx, cy): dry ground or a damp flat —
// never deep water, so staged shots never show a wading warning.
function findSpot(game, cx, cy) {
  let best = null;
  let bestScore = Infinity;
  for (let dy = -260; dy <= 260; dy += 64) {
    for (let dx = -260; dx <= 260; dx += 64) {
      const x = cx + dx;
      const y = cy + dy;
      const d = depthAt(game.world, x, y);
      if (d < -0.4 || d > 0.05) continue;
      const score = Math.abs(d + 0.1) + Math.hypot(dx, dy) * 0.001;
      if (score < bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
  }
  return best ?? { x: cx, y: cy };
}

function posePlayer(game, cx, cy, inv) {
  const spot = findSpot(game, cx, cy);
  const p = game.player;
  p.x = spot.x;
  p.y = spot.y;
  p.hp = 86;
  p.hunger = 72;
  p.stamina = 88;
  p.inv = { ...p.inv, ...inv };
  p.dead = false;
  p.hurtCd = 0;
}

function addMirejaw(game, dx, dy, hp = 30) {
  game.creatures.push({
    x: game.player.x + dx,
    y: game.player.y + dy,
    hp,
    maxHp: 30,
    biteCd: 0,
    flash: 0,
    wander: 0,
    warn: 0,
  });
}

export function stageShot(name, game) {
  const p = game.player;
  game.structures = [];
  game.creatures = [];
  game.messages = [];
  game.craftOpen = false;
  game.spawnTimer = 999;
  p.torchLit = false;
  p.hasHarpoon = false;

  if (name === 'day') {
    // Cover: bright late morning, tide low, mudflats exposed.
    game.world.time = 100;
    posePlayer(game, 20 * 32, 30 * 32, { wood: 6, shell: 4, crab: 2, fruit: 2, fiber: 3 });
    p.hasHarpoon = true;
    game.structures.push({ kind: 'hut', x: p.x - 190, y: p.y - 130 });
    game.structures.push({ kind: 'trap', x: p.x + 150, y: p.y + 110, timer: 12, stored: 2, caught: 2 });
    // A scout at the edge of the frame — danger is visible, not on top of her.
    addMirejaw(game, 560, -240);
    game.objective = 'Build a stilt hut before high tide — gather 8 driftwood + 4 fibre';
    game.messages = ['Gathered driftwood +2.', 'A fish trap is catching crab.'];
  } else if (name === 'night') {
    // Night: high tide, torch lit, two mirejaws closing in, fireflies out.
    game.world.time = 160;
    posePlayer(game, 22 * 32, 28 * 32, { wood: 4, shell: 2, crab: 1, fruit: 1, fiber: 2, cooked: 1 });
    p.torchLit = true;
    p.hasHarpoon = true;
    p.hp = 64;
    p.hunger = 48;
    game.structures.push({ kind: 'hut', x: p.x - 170, y: p.y - 120 });
    addMirejaw(game, 250, -140);
    addMirejaw(game, -320, 180, 18);
    game.objective = 'Night 1 — hold the light. Dawn is coming.';
    game.messages = ['A mirejaw slides out of the water…', 'The torch holds them back.'];
  } else if (name === 'gather') {
    // Gathering + craft panel open, inventory full of the morning's work.
    game.world.time = 110;
    posePlayer(game, 20 * 32, 30 * 32, { wood: 9, shell: 5, crab: 3, fruit: 3, fiber: 5 });
    game.craftOpen = true;
    // A driftwood node right beside Mira, mid-gather.
    const node = game.nodes.find((n) => n.kind === 'wood' && n.amount > 0);
    if (node) {
      node.x = p.x + 44;
      node.y = p.y + 18;
      node.amount = 3;
    }
    const crab = game.nodes.find((n) => n.kind === 'crab' && n.amount > 0);
    if (crab) {
      crab.x = p.x + 120;
      crab.y = p.y - 60;
    }
    game.objective = 'Gather driftwood + fibre — the stilt hut needs 8 wood + 4 fibre';
    game.messages = ['Gathered driftwood +2.', 'Picked mangrove fruit +1, vine fibre +1.'];
  } else if (name === 'build') {
    // Built and defending: hut + trap up, a mirejaw closing in at high tide.
    game.world.time = 55;
    posePlayer(game, 22 * 32, 30 * 32, { wood: 2, shell: 3, crab: 2, fruit: 1, fiber: 1, cooked: 1 });
    p.hasHarpoon = true;
    p.torchLit = true;
    game.structures.push({ kind: 'hut', x: p.x - 40, y: p.y - 150 });
    game.structures.push({ kind: 'trap', x: p.x + 180, y: p.y + 90, timer: 8, stored: 1, caught: 3 });
    game.hutsBuilt = 1;
    addMirejaw(game, 300, 120);
    game.objective = 'The hut holds — survive the night. Dawn of Day 4 is freedom.';
    game.messages = ['Built a stilt hut — safe ground above the rising water.', 'A mirejaw slides out of the water…'];
  } else {
    game.world.time = 30;
    posePlayer(game, 20 * 32, 30 * 32, { wood: 2, shell: 1, fiber: 1 });
    game.objective = 'Gather driftwood + fibre — build a stilt hut (C)';
  }
  return game;
}
