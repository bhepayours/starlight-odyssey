// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, galaxy map,
// inside a system, paused and game over.
//
// ?seed=N fixes the galaxy. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, SHIPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_MAP, ACTION_PAUSE, ACTION_SHIP1, ACTION_SHIP2, createInput } from './input.js';
import { createRenderer, SCREEN_GALAXY, SCREEN_OVER, SCREEN_PAUSED, SCREEN_SYSTEM, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const CURSOR_REPEAT = 0.22;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let cursorTimer = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    screen = SCREEN_GALAXY;
    announce(`Launched in the ${SHIPS[world.state.shipIndex].name}. Choose a system and press Enter to jump.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(world.state.won ? `Mission complete. Score ${world.state.score}.` : `Expedition over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_SHIP1) world.state.shipIndex = 0;
      if (actions & ACTION_SHIP2) world.state.shipIndex = 1;
      if (click) {
        // Clicking a ship card picks it; clicking elsewhere launches.
        const cy = click.y;
        if (cy >= 280 && cy <= 408) world.state.shipIndex = click.x < 640 ? 0 : 1;
        else if (actions & ACTION_CONFIRM) startGame();
      } else if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) { screen = SCREEN_TITLE; announce('Starlight Odyssey. Press Space to launch.'); }
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PAUSED) { screen = world.state.view === 'galaxy' ? SCREEN_GALAXY : SCREEN_SYSTEM; announce('Playing.'); }
      else if (screen === SCREEN_GALAXY || screen === SCREEN_SYSTEM) { screen = SCREEN_PAUSED; announce('Paused.'); }
      return;
    }
    if (screen === SCREEN_PAUSED) return;
    if (actions & ACTION_MAP) {
      if (screen === SCREEN_SYSTEM) {
        world.state.view = 'galaxy';
        screen = SCREEN_GALAXY;
        announce('Galaxy map.');
      } else if (screen === SCREEN_GALAXY) {
        world.state.view = 'system';
        const sys = world.currentSystem();
        world.state.x = sys.x - 260; world.state.y = sys.y;
        world.state.vx = 0; world.state.vy = 0;
        screen = SCREEN_SYSTEM;
        announce(`Entered the ${sys.name} system.`);
      }
      return;
    }
    if (screen === SCREEN_GALAXY && click) {
      const systems = world.state.galaxy.systems;
      let hit = -1;
      systems.forEach((sys, i) => {
        if (Math.hypot(sys.x - click.x, sys.y - click.y) < sys.starRadius + 18) hit = i;
      });
      if (hit >= 0) {
        world.jumpTo(hit);
        if (world.state.view === 'system') screen = SCREEN_SYSTEM;
      }
    }
    if (screen === SCREEN_GALAXY && (actions & ACTION_CONFIRM)) {
      world.jumpTo(world.state.cursor);
      if (world.state.view === 'system') screen = SCREEN_SYSTEM;
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    if (screen === SCREEN_GALAXY) {
      // Arrow keys move the system cursor, with key repeat.
      cursorTimer -= STEP;
      const t = input.thrust();
      if (t.x !== 0 && cursorTimer <= 0) {
        const n = world.state.galaxy.systems.length;
        world.state.cursor = (world.state.cursor + (t.x > 0 ? 1 : -1) + n) % n;
        cursorTimer = CURSOR_REPEAT;
      }
      return;
    }
    if (screen === SCREEN_SYSTEM) {
      const t = input.thrust();
      const events = world.step(STEP, { thrustX: t.x, thrustY: t.y, mine: input.mineHeld(), jumpTarget: -1 });
      if (events & EVENT_OVER) endGame();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_GALAXY || screen === SCREEN_SYSTEM) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_GALAXY || screen === SCREEN_SYSTEM)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const t = input.thrust();
    renderer.draw(world.state, screen, best, (t.x !== 0 || t.y !== 0) && screen === SCREEN_SYSTEM);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (screen === SCREEN_GALAXY || screen === SCREEN_SYSTEM)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starlight Odyssey. Press 1 or 2 to choose a ship, Space to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
