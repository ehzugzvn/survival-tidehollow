// Tuning for Tidehollow — a mangrove-lagoon survival game.
// Every number that shapes the feel of the game lives here so the rest of
// the code reads as intent, not magic numbers.
export const TILE = 32;
export const WORLD_W = 72;
export const WORLD_H = 48;
export const WORLD_PX_W = WORLD_W * TILE;
export const WORLD_PX_H = WORLD_H * TILE;

// Fixed simulation step: 1/60 s.
export const STEP = 1 / 60;

// Day 120 s, night 80 s — one full cycle is 200 s.
export const DAY_LEN = 120;
export const NIGHT_LEN = 80;
export const CYCLE_LEN = DAY_LEN + NIGHT_LEN;
// The tide turns over ~120 s: low tide exposes mudflats, high tide floods them.
export const TIDE_LEN = 120;

// Movement (pixels per second).
export const SPEED_LAND = 150;
export const SPEED_WADE = 72;
export const SPEED_DEEP = 46;
export const SPEED_SPRINT = 196;

// Survival drains (per second, unless noted).
export const HUNGER_DRAIN = 100 / 240; // empty stomach after ~4 minutes
export const HUNGER_DRAIN_NIGHT = 100 / 200;
export const STAMINA_DRAIN_WADE = 9;
export const STAMINA_DRAIN_SPRINT = 16;
export const STAMINA_REGEN = 14;
export const DEEP_WATER_DPS = 2.5; // deep water at high tide hurts
export const STARVE_DPS = 3;

// Combat.
export const GATHER_RANGE = 60;
export const ATTACK_RANGE = 82;
export const ATTACK_RANGE_HARPOON = 118;
export const ATTACK_DMG = 12;
export const ATTACK_DMG_HARPOON = 20;
export const ATTACK_CD = 0.45;
export const MIREJAW_HP = 30;
export const MIREJAW_DMG = 9;
export const MIREJAW_BITE_CD = 1.1;
export const MIREJAW_SPEED_DAY = 62;
export const MIREJAW_SPEED_NIGHT = 96;

// Win: survive 3 nights — dawn of day 4 is the win screen.
export const WIN_DAY = 4;
// How many mirejaws the lagoon may hold at once, by day.
export function mirejawCap(day) {
  return Math.min(2 + day, 6);
}
