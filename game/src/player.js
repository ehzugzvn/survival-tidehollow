// Mira, the stranded sailor. Health, hunger and stamina; movement that
// answers the ground under her feet — fast on dry mud, slow wading, and
// deep water that tires and hurts her.
import {
  DEEP_WATER_DPS,
  HUNGER_DRAIN,
  HUNGER_DRAIN_NIGHT,
  SPEED_DEEP,
  SPEED_LAND,
  SPEED_SPRINT,
  SPEED_WADE,
  STAMINA_DRAIN_SPRINT,
  STAMINA_DRAIN_WADE,
  STAMINA_REGEN,
  STARVE_DPS,
  WORLD_PX_H,
  WORLD_PX_W,
} from './config.js';
import { depthAt, isDeep, isNight } from './world.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    hp: 100,
    maxHp: 100,
    hunger: 100,
    stamina: 100,
    dirX: 1,
    dirY: 0,
    moving: false,
    wading: false,
    deep: false,
    // Gathered goods. cooked is a finished meal, not a raw material.
    inv: { wood: 0, shell: 0, crab: 0, fruit: 0, fiber: 0, cooked: 0 },
    torchLit: false,
    hasHarpoon: false,
    selected: 0, // hotbar slot 0..4
    attackCd: 0,
    hurtCd: 0,
    dead: false,
  };
}

// Trees and hut poles are solid; everything else is open ground or water.
function blocked(game, x, y) {
  if (x < 16 || y < 16 || x > WORLD_PX_W - 16 || y > WORLD_PX_H - 16) return true;
  for (const t of game.world.trees) {
    if (Math.hypot(x - t.x, y - t.y) < t.r * 0.7) return true;
  }
  return false;
}

export function updatePlayer(p, input, game, dt) {
  if (p.dead) return;
  const world = game.world;
  const depth = depthAt(world, p.x, p.y);
  p.wading = depth > 0.05 && depth <= 1.1;
  p.deep = isDeep(world, p.x, p.y);

  const dir = input.direction();
  p.moving = dir.x !== 0 || dir.y !== 0;
  const sprint = input.sprinting() && p.stamina > 1 && !p.wading && !p.deep;
  let speed = p.deep ? SPEED_DEEP : p.wading ? SPEED_WADE : SPEED_LAND;
  if (sprint) speed = SPEED_SPRINT;
  if (p.moving) {
    p.dirX = dir.x !== 0 ? dir.x : p.dirX;
    p.dirY = dir.y !== 0 ? dir.y : p.dirY;
    const nx = p.x + dir.x * speed * dt;
    const ny = p.y + dir.y * speed * dt;
    if (!blocked(game, nx, p.y)) p.x = nx;
    if (!blocked(game, p.x, ny)) p.y = ny;
  }

  // Stamina: wading and sprinting spend it, dry ground gives it back.
  if (p.wading || p.deep) p.stamina -= STAMINA_DRAIN_WADE * dt;
  else if (sprint && p.moving) p.stamina -= STAMINA_DRAIN_SPRINT * dt;
  else p.stamina += STAMINA_REGEN * dt;
  p.stamina = Math.max(0, Math.min(100, p.stamina));

  // Hunger drains faster at night; an empty stomach eats health.
  p.hunger -= (isNight(world) ? HUNGER_DRAIN_NIGHT : HUNGER_DRAIN) * dt;
  if (p.hunger <= 0) {
    p.hunger = 0;
    p.hp -= STARVE_DPS * dt;
  }
  // Deep water at high tide is a threat of its own.
  if (p.deep) p.hp -= DEEP_WATER_DPS * dt;

  p.attackCd = Math.max(0, p.attackCd - dt);
  p.hurtCd = Math.max(0, p.hurtCd - dt);
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
  }
}

// Eating from the hotbar: slot 2 raw crab, 3 cooked crab, 4 fruit.
// Returns a message for the log, or null when there is nothing to eat.
export function eatSelected(p) {
  const slot = p.selected;
  if (slot === 2 && p.inv.crab > 0) {
    p.inv.crab -= 1;
    p.hunger = Math.min(100, p.hunger + 15);
    return 'Ate a raw crab. +15 hunger. (Cook it at a lit torch for more.)';
  }
  if (slot === 3 && p.inv.cooked > 0) {
    p.inv.cooked -= 1;
    p.hunger = Math.min(100, p.hunger + 40);
    p.hp = Math.min(p.maxHp, p.hp + 8);
    return 'Ate cooked crab. +40 hunger, +8 health.';
  }
  if (slot === 4 && p.inv.fruit > 0) {
    p.inv.fruit -= 1;
    p.hunger = Math.min(100, p.hunger + 12);
    return 'Ate mangrove fruit. +12 hunger.';
  }
  return null;
}

export function heal(p, amount) {
  p.hp = Math.min(p.maxHp, p.hp + amount);
}
