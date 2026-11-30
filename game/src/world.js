// The lagoon: a heightmap of mud, sand, mangrove ground and water channels,
// plus the two clocks that run the game — the sun and the tide.
//
// Height h in [0,1] per tile. The waterline moves with the tide: a tile is
// water when h < waterline. Low tide (waterline ~0.40) exposes the mudflats;
// high tide (waterline ~0.58) floods them and the channels run deep.
import { CYCLE_LEN, DAY_LEN, TIDE_LEN, TILE, WORLD_H, WORLD_W } from './config.js';

const WATER_LOW = 0.4;
const WATER_HIGH = 0.58;

function smooth(t) {
  return t * t * (3 - 2 * t);
}

export function createWorld(rng) {
  // Coarse value-noise grid, bilinearly sampled, then smoothed twice so the
  // lagoon reads as winding channels rather than static.
  const gw = 19;
  const gh = 13;
  const grid = new Float32Array(gw * gh);
  for (let i = 0; i < grid.length; i += 1) grid[i] = rng.next();
  const h = new Float32Array(WORLD_W * WORLD_H);
  for (let y = 0; y < WORLD_H; y += 1) {
    for (let x = 0; x < WORLD_W; x += 1) {
      const gx = (x / WORLD_W) * (gw - 1);
      const gy = (y / WORLD_H) * (gh - 1);
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const x1 = Math.min(x0 + 1, gw - 1);
      const y1 = Math.min(y0 + 1, gh - 1);
      const fx = smooth(gx - x0);
      const fy = smooth(gy - y0);
      const top = grid[y0 * gw + x0] * (1 - fx) + grid[y0 * gw + x1] * fx;
      const bot = grid[y1 * gw + x0] * (1 - fx) + grid[y1 * gw + x1] * fx;
      h[y * WORLD_W + x] = top * (1 - fy) + bot * fy;
    }
  }
  // A sandy spawning bar in the south-west, always dry at low tide.
  for (let y = 0; y < WORLD_H; y += 1) {
    for (let x = 0; x < WORLD_W; x += 1) {
      const d = Math.hypot((x - 8) / 9, (y - 38) / 7);
      if (d < 1) h[y * WORLD_W + x] = Math.max(h[y * WORLD_W + x], 0.72 + 0.2 * (1 - d));
    }
  }

  // Mangroves grow on high ground; each carries fruit and fibre.
  const trees = [];
  for (let y = 1; y < WORLD_H - 1; y += 1) {
    for (let x = 1; x < WORLD_W - 1; x += 1) {
      if (h[y * WORLD_W + x] >= 0.7 && rng.next() < 0.3) {
        trees.push({
          x: (x + 0.5) * TILE + rng.range(-6, 6),
          y: (y + 0.5) * TILE + rng.range(-6, 6),
          r: rng.range(13, 18),
          fruit: rng.int(1, 3),
          sway: rng.range(0, Math.PI * 2),
        });
      }
    }
  }

  return {
    h,
    trees,
    time: 0, // total seconds since landing; drives sun and tide
    rain: 0, // 0..1 squall strength
    fog: 0, // 0..1 fog-bank strength
    flash: 0, // lightning flash, decays
  };
}

export function cycleFrac(world) {
  return (world.time % CYCLE_LEN) / CYCLE_LEN;
}

export function isNight(world) {
  return cycleFrac(world) * CYCLE_LEN >= DAY_LEN;
}

// 0 at dawn, 1 at dusk; night returns 0..1 through the dark hours too.
export function dayFrac(world) {
  const t = world.time % CYCLE_LEN;
  return t < DAY_LEN ? t / DAY_LEN : (t - DAY_LEN) / (CYCLE_LEN - DAY_LEN);
}

export function dayNumber(world) {
  return Math.floor(world.time / CYCLE_LEN) + 1;
}

// 0..1 brightness: 1 at noon, ~0.28 at midnight, smooth at the edges.
export function daylight(world) {
  const t = world.time % CYCLE_LEN;
  if (t < DAY_LEN) return 0.55 + 0.45 * Math.sin((t / DAY_LEN) * Math.PI);
  const n = (t - DAY_LEN) / (CYCLE_LEN - DAY_LEN);
  return 0.28 + 0.1 * Math.sin(n * Math.PI);
}

// 0 at low tide, 1 at high tide. The tide turns every TIDE_LEN seconds.
export function tideLevel(world) {
  return 0.5 + 0.5 * Math.sin((world.time / TIDE_LEN) * Math.PI * 2 - Math.PI / 2);
}

export function waterline(world) {
  return WATER_LOW + (WATER_HIGH - WATER_LOW) * tideLevel(world);
}

export function heightAt(world, px, py) {
  const tx = Math.max(0, Math.min(WORLD_W - 1, Math.floor(px / TILE)));
  const ty = Math.max(0, Math.min(WORLD_H - 1, Math.floor(py / TILE)));
  return world.h[ty * WORLD_W + tx];
}

// Water depth in "metres": <= 0 is dry. Knee-deep is ~0.6, swimming ~1.6.
export function depthAt(world, px, py) {
  return (waterline(world) - heightAt(world, px, py)) * 10;
}

export function isWater(world, px, py) {
  return depthAt(world, px, py) > 0;
}

export function isDeep(world, px, py) {
  return depthAt(world, px, py) > 1.1;
}

// Rain squalls roll through every couple of minutes; fog gathers at night
// and at high tide. Lightning flashes on the heaviest squalls.
export function updateWorld(world, dt) {
  world.time += dt;
  const rainTarget = Math.max(0, Math.sin(world.time / 47)) ** 2 * (isNight(world) ? 0.8 : 0.55);
  world.rain += (rainTarget - world.rain) * Math.min(1, dt * 0.25);
  const fogTarget = isNight(world) ? 0.45 : 0.15 + 0.3 * tideLevel(world);
  world.fog += (fogTarget - world.fog) * Math.min(1, dt * 0.1);
  if (world.rain > 0.85 && Math.random() < dt * 0.05) world.flash = 1;
  world.flash = Math.max(0, world.flash - dt * 2.5);
}

// A dry-ish spot near the spawn bar for the player to land on.
export function spawnPoint(world) {
  return { x: 9 * TILE, y: 38 * TILE };
}

// Nearest dry tile to a pixel position (for placing structures on land).
export function nearestDry(world, px, py) {
  let best = null;
  let bestD = Infinity;
  for (let y = 0; y < WORLD_H; y += 1) {
    for (let x = 0; x < WORLD_W; x += 1) {
      if (world.h[y * WORLD_W + x] < 0.62) continue;
      const cx = (x + 0.5) * TILE;
      const cy = (y + 0.5) * TILE;
      const d = Math.hypot(cx - px, cy - py);
      if (d < bestD) {
        bestD = d;
        best = { x: cx, y: cy };
      }
    }
  }
  return best ?? { x: px, y: py };
}
