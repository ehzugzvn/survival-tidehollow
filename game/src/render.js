// The painter: mangrove lagoon in top-down 2D — teal shimmer water, mud,
// sand, root-tangled trees, stilt huts on poles, and the light that makes
// night survivable. Camera follows Mira; danger is drawn before it arrives.
import { TILE, WORLD_H, WORLD_PX_H, WORLD_PX_W, WORLD_W } from './config.js';
import { dayNumber, daylight, depthAt, isNight, tideLevel, waterline } from './world.js';
import { drawHUD } from './hud.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_WIN = 4;

const CREAM = '#f4ecd8';
const GOLD = '#ffcf5c';

function clampCam(v, max, view) {
  return Math.max(0, Math.min(max - view, v));
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(canvas.clientWidth * dpr);
    canvas.height = Math.floor(canvas.clientHeight * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  function view() {
    return { w: canvas.width, h: canvas.height, dpr: Math.min(2, window.devicePixelRatio || 1) };
  }

  function text(s, x, y, size, color = CREAM, align = 'center', weight = 800) {
    ctx.font = `${weight} ${size}px Trebuchet MS, Verdana, sans-serif`;
    ctx.textAlign = align;
    ctx.lineWidth = Math.max(3, size / 5);
    ctx.strokeStyle = 'rgba(8, 18, 12, 0.9)';
    ctx.strokeText(s, x, y);
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }

  // ---- Terrain ----
  function drawTerrain(game, cam) {
    const world = game.world;
    const wl = waterline(world);
    const t = world.time;
    const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
    const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
    const x1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + cam.w) / TILE) + 1);
    const y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + cam.h) / TILE) + 1);
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        const h = world.h[ty * WORLD_W + tx];
        const px = tx * TILE;
        const py = ty * TILE;
        if (h < wl) {
          // Water: bright teal, deeper = darker; shimmer lines drift with the tide.
          const deep = Math.min(1, (wl - h) * 6);
          const r = Math.floor(38 - deep * 16);
          const g = Math.floor(138 - deep * 50);
          const b = Math.floor(148 - deep * 46);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fillRect(px, py, TILE, TILE);
          const sh = Math.sin((px * 0.05 + py * 0.03 + t * 1.4) + tx * 1.7 + ty) * 0.5 + 0.5;
          if (sh > 0.6) {
            ctx.fillStyle = `rgba(200, 245, 230, ${0.35 * sh})`;
            ctx.fillRect(px + 4, py + 8 + (ty % 3) * 7, TILE - 8, 2);
          }
        } else if (h < 0.62) {
          ctx.fillStyle = '#8a6f4d'; // wet mud
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = 'rgba(0,0,0,0.12)';
          ctx.fillRect(px + 6, py + 18, 8, 3);
          ctx.fillRect(px + 18, py + 8, 6, 3);
        } else if (h < 0.7) {
          ctx.fillStyle = '#d9c08a'; // sand
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = 'rgba(120, 90, 40, 0.25)';
          ctx.fillRect(px + 10, py + 20, 12, 2);
        } else {
          ctx.fillStyle = '#4d7a44'; // mangrove ground
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = 'rgba(0,0,0,0.15)';
          ctx.fillRect(px + 4, py + 24, 10, 3);
          ctx.fillRect(px + 20, py + 10, 8, 3);
        }
      }
    }
  }

  function drawTrees(game, cam) {
    const t = game.world.time;
    for (const tree of game.world.trees) {
      if (tree.x < cam.x - 60 || tree.x > cam.x + cam.w + 60) continue;
      if (tree.y < cam.y - 60 || tree.y > cam.y + cam.h + 60) continue;
      const sway = Math.sin(t * 0.9 + tree.sway) * 2;
      // Stilt roots.
      ctx.strokeStyle = '#5d4126';
      ctx.lineWidth = 4;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(tree.x + i * 8, tree.y + 6);
        ctx.lineTo(tree.x + i * 14, tree.y + 20);
        ctx.stroke();
      }
      // Trunk + canopy.
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(tree.x - 4, tree.y - 16, 8, 24);
      ctx.fillStyle = '#2f6b3a';
      ctx.beginPath();
      ctx.arc(tree.x + sway, tree.y - 22, tree.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f8a4a';
      ctx.beginPath();
      ctx.arc(tree.x + sway - 6, tree.y - 28, tree.r * 0.6, 0, Math.PI * 2);
      ctx.fill();
      // Fruit dots.
      if (tree.fruit > 0) {
        ctx.fillStyle = '#ff9d5c';
        for (let i = 0; i < tree.fruit; i += 1) {
          ctx.beginPath();
          ctx.arc(tree.x + sway - 8 + i * 8, tree.y - 14, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawNodes(game, cam) {
    const t = game.world.time;
    for (const n of game.nodes) {
      if (n.amount <= 0) continue;
      if (n.x < cam.x - 40 || n.x > cam.x + cam.w + 40) continue;
      if (n.y < cam.y - 40 || n.y > cam.y + cam.h + 40) continue;
      const bob = Math.sin(t * 3 + n.x) * 1.5;
      if (n.kind === 'wood') {
        ctx.save();
        ctx.translate(n.x, n.y + bob);
        ctx.rotate(0.5);
        ctx.fillStyle = '#7a5a33';
        ctx.fillRect(-14, -4, 28, 8);
        ctx.fillStyle = '#9c7a4a';
        ctx.fillRect(-14, -4, 28, 3);
        ctx.restore();
      } else if (n.kind === 'shell') {
        ctx.fillStyle = '#f2d8e8';
        ctx.beginPath();
        ctx.arc(n.x, n.y + bob, 7, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#c98aa8';
        ctx.lineWidth = 1.5;
        for (let i = -2; i <= 2; i += 1) {
          ctx.beginPath();
          ctx.moveTo(n.x, n.y + bob);
          ctx.lineTo(n.x + i * 3, n.y + bob - 6);
          ctx.stroke();
        }
      } else if (n.kind === 'crab') {
        ctx.fillStyle = '#e2603f';
        ctx.beginPath();
        ctx.ellipse(n.x, n.y + bob, 9, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1d2b22';
        ctx.beginPath();
        ctx.arc(n.x - 3, n.y + bob - 3, 1.8, 0, Math.PI * 2);
        ctx.arc(n.x + 3, n.y + bob - 3, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e2603f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(n.x - 8, n.y + bob + 3);
        ctx.lineTo(n.x - 13, n.y + bob + 6);
        ctx.moveTo(n.x + 8, n.y + bob + 3);
        ctx.lineTo(n.x + 13, n.y + bob + 6);
        ctx.stroke();
      }
    }
  }

  function drawStructures(game) {
    for (const s of game.structures) {
      if (s.kind === 'hut') {
        // Poles.
        ctx.strokeStyle = '#5d4126';
        ctx.lineWidth = 5;
        for (const [dx, dy] of [[-26, -14], [26, -14], [-26, 14], [26, 14]]) {
          ctx.beginPath();
          ctx.moveTo(s.x + dx, s.y + dy + 8);
          ctx.lineTo(s.x + dx, s.y + dy + 26);
          ctx.stroke();
        }
        // Platform + roof.
        ctx.fillStyle = '#8a6a42';
        ctx.fillRect(s.x - 32, s.y - 20, 64, 12);
        ctx.fillStyle = '#3f6b35';
        ctx.beginPath();
        ctx.moveTo(s.x - 36, s.y - 20);
        ctx.lineTo(s.x, s.y - 46);
        ctx.lineTo(s.x + 36, s.y - 20);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#2f5230';
        ctx.fillRect(s.x - 20, s.y - 20, 40, 10);
        // Warm lamp light in the hut window.
        ctx.fillStyle = '#ffcf5c';
        ctx.fillRect(s.x - 6, s.y - 16, 12, 8);
      } else if (s.kind === 'trap') {
        ctx.strokeStyle = '#7a5a33';
        ctx.lineWidth = 3;
        ctx.strokeRect(s.x - 14, s.y - 10, 28, 20);
        ctx.beginPath();
        ctx.moveTo(s.x - 14, s.y);
        ctx.lineTo(s.x + 14, s.y);
        ctx.moveTo(s.x, s.y - 10);
        ctx.lineTo(s.x, s.y + 10);
        ctx.stroke();
        if (s.stored > 0) {
          ctx.fillStyle = '#e2603f';
          for (let i = 0; i < s.stored; i += 1) {
            ctx.beginPath();
            ctx.arc(s.x - 7 + i * 7, s.y + 3, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
          text('!', s.x, s.y - 16, 16, GOLD);
        }
      }
    }
  }

  function drawPlayer(game) {
    const p = game.player;
    if (p.dead) return;
    const bob = p.moving ? Math.sin(game.world.time * 12) * 1.5 : 0;
    const blink = p.hurtCd > 0 && Math.floor(game.world.time * 14) % 2 === 0;
    ctx.save();
    if (blink) ctx.globalAlpha = 0.45;
    // Wading ripple.
    if (p.wading || p.deep) {
      ctx.strokeStyle = 'rgba(220, 245, 235, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 10, 18, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: teal sailor's coat.
    ctx.fillStyle = '#2e7f8f';
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 12, 0, Math.PI * 2);
    ctx.fill();
    // Straw hat.
    ctx.fillStyle = '#e8c96a';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 8 + bob, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d4a94e';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 9 + bob, 7, Math.PI, 0);
    ctx.fill();
    // Face direction tick.
    ctx.fillStyle = '#f4ecd8';
    ctx.beginPath();
    ctx.arc(p.x + p.dirX * 6, p.y - 2 + bob + p.dirY * 4, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Carried tool.
    if (p.hasHarpoon) {
      ctx.strokeStyle = '#c9d4bd';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x + 10, p.y + 8 + bob);
      ctx.lineTo(p.x + 20, p.y - 10 + bob);
      ctx.stroke();
    }
    ctx.restore();
    // Torch glow is drawn in the lighting pass.
  }

  function drawCreatures(game) {
    for (const c of game.creatures) {
      const flash = c.flash > 0;
      // Shadow + long body.
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 8, 22, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      const ang = Math.atan2(game.player.y - c.y, game.player.x - c.x);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(ang);
      ctx.fillStyle = flash ? '#9db8a0' : '#3d5a44';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      // Long jaw.
      ctx.fillStyle = flash ? '#b8ccbb' : '#4a6b52';
      ctx.beginPath();
      ctx.ellipse(24, 0, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Fin ridge.
      ctx.fillStyle = '#2c4634';
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 8 - 4, -8);
        ctx.lineTo(i * 8, -16);
        ctx.lineTo(i * 8 + 4, -8);
        ctx.closePath();
        ctx.fill();
      }
      // Glowing throat.
      ctx.fillStyle = '#7dffb0';
      ctx.beginPath();
      ctx.ellipse(10, 3, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Eyes: two glowing dots facing Mira.
      const ex = c.x + Math.cos(ang) * 26;
      const ey = c.y + Math.sin(ang) * 26;
      const px = Math.cos(ang + Math.PI / 2) * 4;
      const py = Math.sin(ang + Math.PI / 2) * 4;
      ctx.fillStyle = '#ffe14d';
      ctx.beginPath();
      ctx.arc(ex + px, ey + py, 2.6, 0, Math.PI * 2);
      ctx.arc(ex - px, ey - py, 2.6, 0, Math.PI * 2);
      ctx.fill();
      // Health pips after a hit.
      if (c.hp < c.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(c.x - 18, c.y - 26, 36, 5);
        ctx.fillStyle = '#ff5a4e';
        ctx.fillRect(c.x - 17, c.y - 25, 34 * (c.hp / c.maxHp), 3);
      }
    }
  }

  function drawFireflies(game, cam) {
    if (!isNight(game.world)) return;
    for (let i = 0; i < 26; i += 1) {
      const fx = ((i * 173.3 + game.world.time * 12) % (WORLD_PX_W + 200)) - 100;
      const fy = ((i * 97.7 + Math.sin(game.world.time * 0.7 + i) * 40) % (WORLD_PX_H + 100)) + 50;
      if (fx < cam.x - 20 || fx > cam.x + cam.w + 20) continue;
      if (fy < cam.y - 20 || fy > cam.y + cam.h + 20) continue;
      const a = 0.4 + 0.6 * Math.abs(Math.sin(game.world.time * 2 + i * 1.3));
      ctx.fillStyle = `rgba(190, 255, 140, ${a})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Night darkens the world; torch, hut lamp and moon cut holes in it.
  // The darkness is painted on an offscreen layer so the holes punch
  // through the dark only — never through the world beneath it.
  const lightCanvas = document.createElement('canvas');
  const lightCtx = lightCanvas.getContext('2d');

  function drawLighting(game, cam) {
    const light = daylight(game.world);
    const dark = Math.max(0, 0.62 - light * 0.62);
    if (dark <= 0.02 && game.world.flash <= 0) return;
    const v = view();
    const W = v.w / v.dpr;
    const H = v.h / v.dpr;
    lightCanvas.width = v.w;
    lightCanvas.height = v.h;
    lightCtx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    lightCtx.clearRect(0, 0, W, H);
    lightCtx.fillStyle = `rgba(8, 16, 40, ${dark})`;
    lightCtx.fillRect(0, 0, W, H);
    lightCtx.globalCompositeOperation = 'destination-out';
    const p = game.player;
    const holes = [];
    if (p.torchLit && !p.dead) holes.push({ x: p.x - cam.x, y: p.y - cam.y, r: 150 });
    for (const s of game.structures) {
      if (s.kind === 'hut') holes.push({ x: s.x - cam.x, y: s.y - cam.y, r: 110 });
    }
    holes.push({ x: p.x - cam.x, y: p.y - cam.y, r: 60 });
    for (const hole of holes) {
      const g = lightCtx.createRadialGradient(hole.x, hole.y, 8, hole.x, hole.y, hole.r);
      g.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
      g.addColorStop(0.6, 'rgba(0, 0, 0, 0.45)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
      lightCtx.fill();
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0, W, H);
    if (game.world.flash > 0) {
      ctx.fillStyle = `rgba(220, 230, 255, ${game.world.flash * 0.25})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawRain(game, cam) {
    if (game.world.rain < 0.08) return;
    ctx.strokeStyle = `rgba(180, 205, 230, ${0.35 * game.world.rain})`;
    ctx.lineWidth = 1.5;
    const n = Math.floor(40 * game.world.rain);
    for (let i = 0; i < n; i += 1) {
      const rx = cam.x + ((i * 137.5 + game.world.time * 260) % (cam.w + 60)) - 30;
      const ry = cam.y + ((i * 89.3 + game.world.time * 420) % (cam.h + 60)) - 30;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 14);
      ctx.stroke();
    }
  }

  function drawFog(game, cam) {
    if (game.world.fog < 0.08) return;
    for (let i = 0; i < 6; i += 1) {
      const fx = cam.x + ((i * 331 + game.world.time * (8 + i * 2)) % (cam.w + 400)) - 200;
      const fy = cam.y + ((i * 211) % (cam.h + 200)) - 100;
      const g = ctx.createRadialGradient(fx, fy, 10, fx, fy, 180);
      g.addColorStop(0, `rgba(200, 220, 215, ${0.16 * game.world.fog})`);
      g.addColorStop(1, 'rgba(200, 220, 215, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fx, fy, 180, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawScreen(game, screen) {
    const v = view();
    const W = v.w / v.dpr;
    const H = v.h / v.dpr;
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = '#0e2a24';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1d5c50';
      ctx.fillRect(0, H * 0.62, W, H * 0.38);
      ctx.fillStyle = '#2e8b8b';
      for (let i = 0; i < 5; i += 1) {
        ctx.fillRect(0, H * 0.62 + i * 14, W, 3);
      }
      text('TIDEHOLLOW', W / 2, H * 0.3, 64, GOLD);
      text('Survive the Drowned Mangrove', W / 2, H * 0.3 + 44, 24, CREAM);
      text('The tide is the rhythm. Low tide gathers — high tide hunts.', W / 2, H * 0.52, 18, '#c9d4bd');
      text('WASD move · E gather · Click attack · C craft · Q eat', W / 2, H * 0.62 + 8, 17, CREAM);
      text('Survive 3 nights. Build a stilt hut before the water rises.', W / 2, H * 0.62 + 36, 17, CREAM);
      const pulse = 0.7 + 0.3 * Math.sin(game.world.time * 3);
      ctx.globalAlpha = pulse;
      text('Press ENTER or click to begin', W / 2, H * 0.8, 22, GOLD);
      ctx.globalAlpha = 1;
      return;
    }
    if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(10, 8, 8, 0.88)';
      ctx.fillRect(0, 0, W, H);
      text('THE TIDE TOOK MIRA', W / 2, H * 0.4, 44, '#ff8a7a');
      text(`Survived ${dayNumber(game.world) - 1} night${dayNumber(game.world) - 1 === 1 ? '' : 's'} · ${game.kills} mirejaw${game.kills === 1 ? '' : 's'} driven off`, W / 2, H * 0.4 + 40, 19, CREAM);
      text('Press ENTER to try again', W / 2, H * 0.58, 20, GOLD);
      return;
    }
    if (screen === SCREEN_WIN) {
      ctx.fillStyle = 'rgba(8, 26, 20, 0.9)';
      ctx.fillRect(0, 0, W, H);
      text('THREE NIGHTS SURVIVED', W / 2, H * 0.38, 42, GOLD);
      text('Mira the tide-keeper stands on dry poles as dawn breaks.', W / 2, H * 0.38 + 40, 19, CREAM);
      text(`Huts built: ${game.hutsBuilt} · Mirejaws driven off: ${game.kills}`, W / 2, H * 0.38 + 72, 17, CREAM);
      text('Press ENTER to play again', W / 2, H * 0.56, 20, GOLD);
      return;
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(6, 14, 10, 0.6)';
      ctx.fillRect(0, 0, W, H);
      text('PAUSED', W / 2, H * 0.45, 44, CREAM);
      text('Press P to keep surviving', W / 2, H * 0.45 + 40, 18, CREAM);
    }
  }

  function draw(game, screen) {
    const v = view();
    const W = v.w / v.dpr;
    const H = v.h / v.dpr;
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    if (screen !== SCREEN_PLAY && screen !== SCREEN_PAUSED) {
      drawScreen(game, screen);
      return;
    }
    const p = game.player;
    const cam = {
      x: clampCam(p.x - W / 2, WORLD_PX_W, W),
      y: clampCam(p.y - H / 2, WORLD_PX_H, H),
      w: W,
      h: H,
    };
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    drawTerrain(game, cam);
    drawStructures(game);
    drawNodes(game, cam);
    drawTrees(game, cam);
    drawCreatures(game);
    drawPlayer(game);
    drawFireflies(game, cam);
    drawRain(game, cam);
    drawFog(game, cam);
    ctx.restore();
    drawLighting(game, cam);
    drawHUD(ctx, game, { w: W, h: H });
    if (screen === SCREEN_PAUSED) drawScreen(game, screen);
  }

  return { draw, view };
}
