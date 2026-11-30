// What the lagoon gives up: driftwood and shells on the mudflats, crabs
// that scuttle away from you, fruit and vine fibre in the mangroves.
// Low tide is gathering time — the flats are exposed and the crabs are out.
import { GATHER_RANGE, TILE, WORLD_H, WORLD_W } from './config.js';
import { depthAt, heightAt } from './world.js';

export const NODE_KINDS = {
  wood: { label: 'Driftwood', icon: '🪵', gives: 'wood', n: 2 },
  shell: { label: 'Shell', icon: '🐚', gives: 'shell', n: 2 },
  crab: { label: 'Crab', icon: '🦀', gives: 'crab', n: 1 },
};

function randomSpot(rng, world, want) {
  for (let tries = 0; tries < 40; tries += 1) {
    const x = rng.range(1, WORLD_W - 1) * TILE;
    const y = rng.range(1, WORLD_H - 1) * TILE;
    const h = heightAt(world, x, y);
    const d = depthAt(world, x, y);
    // Driftwood and shells wash up on the flats; crabs live at the water's edge.
    if (want === 'crab' && d > -0.3 && d < 0.5) return { x, y };
    if (want !== 'crab' && h > 0.5 && h < 0.72 && d < 0.1) return { x, y };
  }
  return { x: 10 * TILE, y: 38 * TILE };
}

export function createNodes(rng, world) {
  const nodes = [];
  for (let i = 0; i < 16; i += 1) {
    const s = randomSpot(rng, world, 'wood');
    nodes.push({ kind: 'wood', ...s, amount: 3, max: 3, respawn: 0 });
  }
  for (let i = 0; i < 14; i += 1) {
    const s = randomSpot(rng, world, 'shell');
    nodes.push({ kind: 'shell', ...s, amount: 2, max: 2, respawn: 0 });
  }
  for (let i = 0; i < 8; i += 1) {
    const s = randomSpot(rng, world, 'crab');
    nodes.push({ kind: 'crab', ...s, amount: 1, max: 1, respawn: 0, vx: 0, vy: 0 });
  }
  return nodes;
}

// Crabs scuttle; empty nodes wash back in after a while.
export function updateNodes(nodes, dt, world, rng) {
  for (const n of nodes) {
    if (n.kind === 'crab' && n.amount > 0) {
      if (rng.next() < dt * 0.5) {
        const a = rng.range(0, Math.PI * 2);
        n.vx = Math.cos(a) * 14;
        n.vy = Math.sin(a) * 14;
      }
      n.x += (n.vx || 0) * dt;
      n.y += (n.vy || 0) * dt;
      n.x = Math.max(TILE, Math.min(WORLD_W * TILE - TILE, n.x));
      n.y = Math.max(TILE, Math.min(WORLD_H * TILE - TILE, n.y));
    }
    if (n.amount <= 0) {
      n.respawn -= dt;
      if (n.respawn <= 0) {
        n.amount = n.max;
        const s = randomSpot(rng, world, n.kind);
        n.x = s.x;
        n.y = s.y;
      }
    }
  }
  // Mangrove fruit grows back slowly.
  for (const t of world.trees) {
    if (t.fruit < 3 && rng.next() < dt * 0.004) t.fruit += 1;
  }
}

// Nearest thing Mira can gather: a node, or a fruiting mangrove.
export function nearestGatherable(game) {
  const p = game.player;
  let best = null;
  let bestD = GATHER_RANGE;
  for (const n of game.nodes) {
    if (n.amount <= 0) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = { kind: n.kind, x: n.x, y: n.y, node: n, d };
    }
  }
  for (const t of game.world.trees) {
    if (t.fruit <= 0) continue;
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    if (d < bestD + 14) {
      bestD = d;
      best = { kind: 'tree', x: t.x, y: t.y, tree: t, d };
    }
  }
  return best;
}

// Take one gather from the nearest gatherable. Returns a log message.
export function gather(game) {
  const p = game.player;
  const target = nearestGatherable(game);
  if (!target) return 'Nothing to gather here — walk to driftwood, shells, crabs or a fruiting mangrove.';
  if (target.kind === 'tree') {
    const t = target.tree;
    t.fruit -= 1;
    p.inv.fruit += 1;
    p.inv.fiber += 1;
    return 'Picked mangrove fruit +1, vine fibre +1.';
  }
  const n = target.node;
  const info = NODE_KINDS[n.kind];
  n.amount -= 1;
  if (n.amount <= 0) n.respawn = 45;
  p.inv[info.gives] += info.n;
  const name = info.gives === 'wood' ? 'driftwood' : info.gives;
  return `Gathered ${name} +${info.n}.`;
}

// Fish traps fill themselves: one catch every ~25 s, up to 3 stored.
export function updateTraps(game, dt) {
  for (const s of game.structures) {
    if (s.kind !== 'trap') continue;
    s.timer -= dt;
    if (s.timer <= 0) {
      s.timer = 25;
      if (s.stored < 3) {
        s.stored += 1;
        s.caught += 1;
      }
    }
  }
}

// Collect a trap's stored catch into the inventory.
export function collectTrap(game) {
  const p = game.player;
  for (const s of game.structures) {
    if (s.kind !== 'trap') continue;
    if (Math.hypot(s.x - p.x, s.y - p.y) < 70 && s.stored > 0) {
      p.inv.crab += s.stored;
      const n = s.stored;
      s.stored = 0;
      return `Emptied the fish trap: crab +${n}.`;
    }
  }
  return null;
}
