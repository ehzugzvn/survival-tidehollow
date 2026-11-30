// MIREJAWS — serpent-crocodiles of the lagoon: long jaw, fin ridge, a
// throat that glows when they hunt. They come at dusk, in greater numbers
// at high tide and at night, and they can smell Mira from across the flats.
// A lit torch holds them at arm's length; a stilt hut holds them off entirely.
import {
  ATTACK_CD,
  ATTACK_DMG,
  ATTACK_DMG_HARPOON,
  ATTACK_RANGE,
  ATTACK_RANGE_HARPOON,
  MIREJAW_BITE_CD,
  MIREJAW_DMG,
  MIREJAW_HP,
  MIREJAW_SPEED_DAY,
  MIREJAW_SPEED_NIGHT,
  TILE,
  WORLD_H,
  WORLD_PX_H,
  WORLD_PX_W,
  WORLD_W,
  mirejawCap,
} from './config.js';
import { dayNumber, isNight, tideLevel } from './world.js';

export function createCreatures() {
  return [];
}

// Spawn pressure: dusk and night, rising with the tide and the day count.
// One new mirejaw at most every few seconds, up to the day's cap.
export function spawnMirejaws(game, dt) {
  const world = game.world;
  const night = isNight(world);
  const tide = tideLevel(world);
  game.spawnTimer -= dt;
  if (game.spawnTimer > 0) return;
  const cap = mirejawCap(dayNumber(world));
  const pressure = (night ? 1 : 0.35) * (0.5 + tide);
  game.spawnTimer = 6 + game.rng.range(0, 4) / Math.max(0.3, pressure);
  if (game.creatures.length >= cap) return;
  if (game.rng.next() > pressure) return;
  // Rise out of the water at the edge of the screen, away from Mira.
  const p = game.player;
  let x = 0;
  let y = 0;
  for (let tries = 0; tries < 12; tries += 1) {
    const a = game.rng.range(0, Math.PI * 2);
    const d = game.rng.range(420, 620);
    x = p.x + Math.cos(a) * d;
    y = p.y + Math.sin(a) * d;
    if (x > 40 && y > 40 && x < WORLD_PX_W - 40 && y < WORLD_PX_H - 40) break;
  }
  game.creatures.push({
    x,
    y,
    hp: MIREJAW_HP,
    maxHp: MIREJAW_HP,
    biteCd: 0,
    flash: 0,
    wander: game.rng.range(0, Math.PI * 2),
    warn: 0,
  });
  game.log('A mirejaw slides out of the water…');
}

function nearHut(game, x, y) {
  for (const s of game.structures) {
    if (s.kind === 'hut' && Math.hypot(s.x - x, s.y - y) < 110) return true;
  }
  return false;
}

export function updateCreatures(game, dt) {
  const p = game.player;
  const night = isNight(game.world);
  const speedBase = night ? MIREJAW_SPEED_NIGHT : MIREJAW_SPEED_DAY;
  for (const c of game.creatures) {
    c.biteCd = Math.max(0, c.biteCd - dt);
    c.flash = Math.max(0, c.flash - dt);
    c.warn = Math.max(0, c.warn - dt);
    const d = Math.hypot(p.x - c.x, p.y - c.y);
    // A lit torch pushes them back; a hut is ground they will not cross.
    const torchPush = p.torchLit && d < 120 ? 1 : 0;
    const hutBlock = nearHut(game, c.x, c.y);
    let mx = 0;
    let my = 0;
    if (!p.dead && d < 520 && !hutBlock) {
      const chase = d > 34 ? 1 : 0;
      mx = ((p.x - c.x) / (d || 1)) * chase;
      my = ((p.y - c.y) / (d || 1)) * chase;
      if (torchPush) {
        mx -= ((p.x - c.x) / (d || 1)) * 1.6;
        my -= ((p.y - c.y) / (d || 1)) * 1.6;
      }
    } else {
      c.wander += (game.rng.next() - 0.5) * dt * 2;
      mx = Math.cos(c.wander) * 0.4;
      my = Math.sin(c.wander) * 0.4;
    }
    const speed = speedBase * (torchPush ? 0.7 : 1);
    c.x += mx * speed * dt;
    c.y += my * speed * dt;
    c.x = Math.max(TILE, Math.min(WORLD_W * TILE - TILE, c.x));
    c.y = Math.max(TILE, Math.min(WORLD_H * TILE - TILE, c.y));
    // Bite when close — but never inside a hut's safe ring.
    if (!p.dead && d < 36 && c.biteCd <= 0 && !nearHut(game, p.x, p.y)) {
      c.biteCd = MIREJAW_BITE_CD;
      p.hp -= MIREJAW_DMG;
      p.hurtCd = 0.6;
      game.log(`A mirejaw bites! -${MIREJAW_DMG} health.`);
      if (p.hp <= 0) {
        p.hp = 0;
        p.dead = true;
      }
    }
  }
  game.creatures = game.creatures.filter((c) => c.hp > 0);
}

// Mira strikes the nearest mirejaw in reach. Returns a log message.
export function attackNearest(game) {
  const p = game.player;
  if (p.attackCd > 0 || p.dead) return null;
  const range = p.hasHarpoon ? ATTACK_RANGE_HARPOON : ATTACK_RANGE;
  const dmg = p.hasHarpoon ? ATTACK_DMG_HARPOON : ATTACK_DMG;
  let best = null;
  let bestD = range;
  for (const c of game.creatures) {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  if (!best) return 'You swing at the air — no mirejaw in reach.';
  p.attackCd = ATTACK_CD;
  best.hp -= dmg;
  best.flash = 0.18;
  if (best.hp <= 0) {
    game.kills += 1;
    return 'Mirejaw driven off!';
  }
  return `Hit the mirejaw! (${Math.max(0, best.hp)}/${best.maxHp})`;
}

// The closest threat, for the "!" warning arrow on the HUD.
export function nearestThreat(game) {
  const p = game.player;
  let best = null;
  let bestD = Infinity;
  for (const c of game.creatures) {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best ? { c: best, d: bestD } : null;
}
