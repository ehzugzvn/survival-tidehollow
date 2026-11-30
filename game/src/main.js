// Boot and the one loop: input every frame, the world in fixed 1/60 s
// steps, the renderer painting what is there. Screens: title, play,
// paused, game over, win. ?shot=day|night|gather|build stages a scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, dayNumber, spawnPoint, updateWorld } from './world.js';
import { createPlayer, eatSelected, updatePlayer } from './player.js';
import { collectTrap, createNodes, gather, updateNodes, updateTraps } from './resources.js';
import { RECIPES, craft } from './crafting.js';
import { attackNearest, createCreatures, spawnMirejaws, updateCreatures } from './creatures.js';
import {
  ACTION_CONFIRM,
  ACTION_CRAFT,
  ACTION_GATHER,
  ACTION_PAUSE,
  ACTION_USE,
  createInput,
} from './input.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, createRenderer } from './render.js';
import { craftPanelRect } from './hud.js';
import { stageShot } from './shots.js';
import { WIN_DAY } from './config.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');

function buildGame(seedValue) {
  const rng = createRandom(seedValue);
  const world = createWorld(rng);
  const start = spawnPoint(world);
  const game = {
    rng,
    world,
    player: createPlayer(start.x, start.y),
    nodes: createNodes(rng, world),
    creatures: createCreatures(),
    structures: [],
    messages: [],
    craftOpen: false,
    objective: 'Gather driftwood + fibre — build a stilt hut (C)',
    kills: 0,
    hutsBuilt: 0,
    spawnTimer: 8,
    lastDay: 1,
    log(m) {
      this.messages.push(m);
      if (this.messages.length > 6) this.messages.shift();
    },
  };
  game.log('Mira washes up in the mangrove lagoon. The tide is low — gather now.');
  return game;
}

let game = buildGame(seed);
const renderer = createRenderer(canvas);

function updateObjective() {
  const p = game.player;
  if (game.hutsBuilt === 0) {
    game.objective = `Gather driftwood + fibre — the stilt hut needs 8 wood + 4 fibre (${p.inv.wood}/8 wood, ${p.inv.fiber}/4 fibre)`;
    return;
  }
  if (!game.structures.some((s) => s.kind === 'trap')) {
    game.objective = 'Build a fish trap (C) — food while you explore';
    return;
  }
  game.objective = `Hold the lagoon — survive to dawn of Day ${WIN_DAY}`;
}

function runShot(name) {
  stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game, SCREEN_PLAY);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    game = buildGame(Math.floor(Math.random() * 4294967296));
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survive 3 nights in the mangrove lagoon.');
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    updateWorld(game.world, STEP);
    updatePlayer(game.player, input, game, STEP);
    updateNodes(game.nodes, STEP, game.world, game.rng);
    updateTraps(game, STEP);
    spawnMirejaws(game, STEP);
    updateCreatures(game, STEP);
    updateObjective();
    const day = dayNumber(game.world);
    if (day !== game.lastDay) {
      game.lastDay = day;
      if (day >= WIN_DAY) {
        screen = SCREEN_WIN;
        announce('You survived three nights. The tide-keeper lives.');
      } else {
        game.log(`Day ${day} breaks over the lagoon.`);
        announce(`Day ${day}.`);
      }
    }
    if (game.player.dead && screen === SCREEN_PLAY) {
      screen = SCREEN_OVER;
      announce('Game over. The tide took Mira.');
    }
  }

  // A click in play either gathers, attacks, or works the HUD.
  function handleClick(click) {
    const v = renderer.view();
    const W = v.w / v.dpr;
    const H = v.h / v.dpr;
    const p = game.player;
    // Hotbar: pick a slot.
    const hbW = 5 * 62 + 12;
    const hbX = (W - hbW) / 2;
    if (click.y >= H - 66 && click.y <= H - 10 && click.x >= hbX && click.x <= hbX + hbW) {
      p.selected = Math.max(0, Math.min(4, Math.floor((click.x - hbX - 6) / 62)));
      return;
    }
    // Craft panel: click a recipe row to craft it.
    if (game.craftOpen) {
      const rect = craftPanelRect(W, H);
      const px = rect.x;
      const py = rect.y;
      const pw = rect.w;
      if (click.x >= px + 12 && click.x <= px + pw - 12) {
        for (let i = 0; i < RECIPES.length; i += 1) {
          const ry = py + 48 + i * 62;
          if (click.y >= ry && click.y <= ry + 54) {
            const msg = craft(game, RECIPES[i].id);
            if (msg) game.log(msg);
            return;
          }
        }
      }
    }
    // Otherwise: a trap with a catch first, then attack, then gather.
    const trapMsg = collectTrap(game);
    if (trapMsg) {
      game.log(trapMsg);
      return;
    }
    const msg = attackNearest(game) || gather(game);
    if (msg) game.log(msg);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      if (actions & ACTION_CONFIRM) startGame();
      const click = input.consumeClick();
      if (click && screen === SCREEN_TITLE) startGame();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const click = input.consumeClick();
    if (click) handleClick(click);
    if (actions & ACTION_CRAFT) {
      game.craftOpen = !game.craftOpen;
      return;
    }
    const digit = input.digitPressed();
    if (digit > 0) {
      if (game.craftOpen) {
        const msg = craft(game, RECIPES[digit - 1].id);
        if (msg) game.log(msg);
      } else {
        game.player.selected = digit - 1;
      }
      return;
    }
    if (actions & ACTION_USE) {
      const msg = eatSelected(game.player);
      if (msg) game.log(msg);
      else game.log('Nothing to eat in that hotbar slot.');
      return;
    }
    if (actions & ACTION_GATHER) {
      const trapMsg = collectTrap(game);
      const msg = trapMsg || gather(game);
      if (msg) game.log(msg);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      updateWorld(game.world, Math.min(accumulator, STEP));
      accumulator = 0;
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) {
          accumulator = 0;
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(game, screen);
    input.endFrame();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Tidehollow. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
