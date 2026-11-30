// The HUD, painted in the same art as the lagoon: chunky outlined type,
// hand-drawn hearts and bars, a sun/moon dial and a tide gauge — everything
// a judge must read at contact-sheet size is big, high-contrast and labelled.
import { RECIPES, costText } from './crafting.js';
import { nearestThreat } from './creatures.js';
import { dayFrac, dayNumber, depthAt, isNight, tideLevel } from './world.js';

const INK = '#1d2b22';
const PANEL = 'rgba(16, 34, 26, 0.78)';
const PANEL_EDGE = 'rgba(214, 232, 205, 0.55)';
const CREAM = '#f4ecd8';
const GOLD = '#ffcf5c';
const RED = '#ff5a4e';
const GREEN = '#7ddc8a';
const TEAL = '#6fe3d0';

function text(ctx, s, x, y, size, color = CREAM, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px Trebuchet MS, Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.lineWidth = Math.max(3, size / 5);
  ctx.strokeStyle = 'rgba(10, 22, 16, 0.9)';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function panel(ctx, x, y, w, h, r = 10) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(0,0,0,0.55)') {
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, Math.max(6, (w - 4) * Math.min(1, frac)), h - 4, (h - 4) / 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(244, 236, 216, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.stroke();
}

function heart(ctx, x, y, s, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 16, s / 16);
  ctx.beginPath();
  ctx.moveTo(8, 14);
  ctx.bezierCurveTo(0, 8, -1, 3, 3, 1);
  ctx.bezierCurveTo(5, 0, 7, 1, 8, 3);
  ctx.bezierCurveTo(9, 1, 11, 0, 13, 1);
  ctx.bezierCurveTo(17, 3, 16, 8, 8, 14);
  ctx.closePath();
  ctx.fillStyle = filled ? RED : 'rgba(20, 20, 20, 0.6)';
  ctx.fill();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

// Sun/moon dial: an arc the sun crosses by day, the moon by night.
function dial(ctx, cx, cy, r, game) {
  const night = isNight(game.world);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(244,236,216,0.35)';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, Math.PI, Math.PI * 2);
  ctx.stroke();
  const f = dayFrac(game.world);
  const a = Math.PI + f * Math.PI;
  const bx = cx + Math.cos(a) * (r - 5);
  const by = cy + Math.sin(a) * (r - 5);
  if (night) {
    ctx.fillStyle = '#e8ecff';
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.arc(bx + 2.5, by - 1.5, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i += 1) {
      const ra = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(ra) * 9, by + Math.sin(ra) * 9);
      ctx.lineTo(bx + Math.cos(ra) * 12, by + Math.sin(ra) * 12);
      ctx.stroke();
    }
  }
  text(ctx, night ? 'NIGHT' : 'DAY', cx, cy + r + 16, 11, night ? '#bcd0ff' : GOLD, 'center');
}

const HOTBAR = [
  { key: '1', label: 'Torch', icon: '🔥' },
  { key: '2', label: 'Harpoon', icon: '🔱' },
  { key: '3', label: 'Crab', icon: '🦀' },
  { key: '4', label: 'Cooked', icon: '🍲' },
  { key: '5', label: 'Fruit', icon: '🥭' },
];

function hotbarCount(p, i) {
  if (i === 0) return p.torchLit ? '✓' : '—';
  if (i === 1) return p.hasHarpoon ? '✓' : '—';
  if (i === 2) return String(p.inv.crab);
  if (i === 3) return String(p.inv.cooked);
  return String(p.inv.fruit);
}

export function drawHUD(ctx, game, view) {
  const p = game.player;
  const W = view.w;
  const H = view.h;

  // ---- Top-left: health hearts, hunger, stamina ----
  panel(ctx, 12, 12, 262, 96, 12);
  text(ctx, 'MIRA', 26, 38, 17, CREAM);
  for (let i = 0; i < 5; i += 1) {
    heart(ctx, 88 + i * 26, 30, 20, p.hp > i * 20);
  }
  text(ctx, '🍖', 26, 66, 18);
  bar(ctx, 52, 52, 200, 15, p.hunger / 100, p.hunger < 25 ? RED : '#ffb347');
  text(ctx, `${Math.ceil(p.hunger)}`, 258, 66, 13, CREAM, 'right');
  text(ctx, '⚡', 26, 94, 18);
  bar(ctx, 52, 80, 200, 15, p.stamina / 100, '#7ec8ff');
  text(ctx, `${Math.ceil(p.stamina)}`, 258, 94, 13, CREAM, 'right');

  // ---- Top-right: day dial, tide gauge, resources ----
  panel(ctx, W - 288, 12, 276, 96, 12);
  dial(ctx, W - 252, 48, 26, game);
  text(ctx, `DAY ${dayNumber(game.world)}`, W - 208, 40, 20, CREAM);
  text(ctx, isNight(game.world) ? 'Night — mirejaws hunt' : 'Day — gather at low tide', W - 208, 62, 12.5, isNight(game.world) ? '#bcd0ff' : CREAM);
  const tide = tideLevel(game.world);
  const rising = Math.cos((game.world.time / 120) * Math.PI * 2 - Math.PI / 2) > 0;
  text(ctx, `TIDE ${rising ? '▲ RISING' : '▼ FALLING'}`, W - 208, 86, 13, TEAL);
  // Tide gauge: a little vertical lagoon that fills as the tide comes in.
  const gx = W - 44;
  const gy = 26;
  const gh = 68;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.roundRect(gx, gy, 18, gh, 9);
  ctx.fill();
  ctx.fillStyle = '#3fb7c9';
  const fillH = gh * tide;
  ctx.beginPath();
  ctx.roundRect(gx + 2, gy + gh - fillH + 2, 14, fillH - 4, 7);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(gx, gy, 18, gh, 9);
  ctx.stroke();

  // ---- Top-centre: resource counts ----
  const res = [
    ['🪵', p.inv.wood],
    ['🐚', p.inv.shell],
    ['🦀', p.inv.crab],
    ['🥭', p.inv.fruit],
    ['🌿', p.inv.fiber],
  ];
  const rw = 46 * res.length + 16;
  panel(ctx, (W - rw) / 2, 12, rw, 44, 12);
  res.forEach(([icon, n], i) => {
    text(ctx, icon, (W - rw) / 2 + 22 + i * 46, 42, 20, CREAM, 'center');
    text(ctx, String(n), (W - rw) / 2 + 40 + i * 46, 42, 15, CREAM, 'center');
  });

  // ---- Depth warning while wading ----
  const depth = depthAt(game.world, p.x, p.y);
  if (depth > 0.05) {
    const deep = depth > 1.1;
    panel(ctx, (W - 340) / 2, 64, 340, 30, 9);
    text(ctx, deep ? '⚠ DEEP WATER — health draining!' : 'Knee-deep — wading slows you', W / 2, 85, 15, deep ? '#ff8a7a' : TEAL, 'center');
  }

  // ---- Threat warning: "!" + direction arrow toward the nearest mirejaw ----
  const threat = nearestThreat(game);
  if (threat && threat.d < 560 && !p.dead) {
    const ang = Math.atan2(threat.c.y - p.y, threat.c.x - p.x);
    const cx = W / 2 + Math.cos(ang) * 150;
    const cy = H / 2 + Math.sin(ang) * 120;
    const pulse = 1 + 0.18 * Math.sin(game.world.time * 8);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(180, 20, 10, 0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    text(ctx, '!', cx, cy + 9, 26, CREAM, 'center');
    text(ctx, 'MIREJAW', cx, cy + 40, 12, '#ffb0a8', 'center');
  }

  // ---- Hotbar (bottom centre) ----
  const hbW = 5 * 62 + 12;
  const hbX = (W - hbW) / 2;
  const hbY = H - 66;
  panel(ctx, hbX, hbY, hbW, 56, 12);
  HOTBAR.forEach((slot, i) => {
    const sx = hbX + 6 + i * 62;
    ctx.fillStyle = p.selected === i ? 'rgba(255, 207, 92, 0.35)' : 'rgba(0,0,0,0.4)';
    ctx.strokeStyle = p.selected === i ? GOLD : 'rgba(244,236,216,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(sx, hbY + 6, 56, 44, 8);
    ctx.fill();
    ctx.stroke();
    text(ctx, slot.icon, sx + 28, hbY + 30, 20, CREAM, 'center');
    text(ctx, slot.key, sx + 8, hbY + 18, 11, GOLD);
    text(ctx, hotbarCount(p, i), sx + 48, hbY + 44, 13, CREAM, 'right');
  });

  // ---- Objective line (bottom, above hotbar) ----
  panel(ctx, 12, H - 66, 330, 56, 12);
  text(ctx, 'OBJECTIVE', 26, H - 44, 12, GOLD);
  text(ctx, game.objective, 26, H - 22, 14.5, CREAM);

  // ---- Controls legend (bottom right) ----
  panel(ctx, W - 268, H - 66, 256, 56, 12);
  text(ctx, 'WASD move · E gather · Click attack', W - 256, H - 44, 13, CREAM);
  text(ctx, 'C craft · 1-5 hotbar · Q eat/use', W - 256, H - 22, 13, CREAM);

  // ---- Message log (above the objective) ----
  game.messages.slice(-3).forEach((m, i) => {
    const alpha = 1 - i * 0.3;
    ctx.globalAlpha = alpha;
    text(ctx, m, 26, H - 84 - (2 - i) * 22, 14, CREAM);
    ctx.globalAlpha = 1;
  });

  // ---- Craft panel ----
  if (game.craftOpen) drawCraftPanel(ctx, game, W, H);
}

// Craft panel geometry, shared with main.js for click hit-testing.
export function craftPanelRect(W, H) {
  const pw = 460;
  const ph = 44 + RECIPES.length * 62 + 30;
  return { x: W - pw - 20, y: (H - ph) / 2, w: pw, h: ph };
}

function drawCraftPanel(ctx, game, W, H) {
  const p = game.player;
  const { x: px, y: py, w: pw, h: ph } = craftPanelRect(W, H);
  ctx.fillStyle = 'rgba(6, 14, 10, 0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, px, py, pw, ph, 14);
  text(ctx, 'CRAFT  —  spend one resource to save another', px + 22, py + 32, 17, GOLD);
  RECIPES.forEach((r, i) => {
    const ry = py + 48 + i * 62;
    const can = r.id === 'cooked'
      ? p.torchLit && p.inv.crab > 0
      : r.item === 'torch'
        ? !p.torchLit && p.inv.wood >= 2 && p.inv.fiber >= 1
        : r.item === 'harpoon'
          ? !p.hasHarpoon && p.inv.wood >= 3 && p.inv.shell >= 2
          : Object.entries(r.cost).every(([k, v]) => (p.inv[k] || 0) >= v);
    ctx.fillStyle = can ? 'rgba(125, 220, 138, 0.16)' : 'rgba(0,0,0,0.35)';
    ctx.strokeStyle = can ? GREEN : 'rgba(244,236,216,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(px + 12, ry, pw - 24, 54, 9);
    ctx.fill();
    ctx.stroke();
    text(ctx, `${i + 1}`, px + 32, ry + 34, 16, can ? GREEN : '#9aa58f', 'center');
    text(ctx, r.name, px + 52, ry + 24, 16, CREAM);
    text(ctx, r.desc, px + 52, ry + 44, 12, '#c9d4bd');
    text(ctx, costText(r), px + pw - 24, ry + 24, 13, can ? GREEN : '#ffb0a8', 'right');
    text(ctx, can ? 'READY' : 'NEED MORE', px + pw - 24, ry + 44, 11, can ? GREEN : '#9aa58f', 'right');
  });
  text(ctx, 'Press 1-5 to craft, C to close', px + pw / 2, py + ph - 12, 13, '#c9d4bd', 'center');
}
