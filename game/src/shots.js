// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot (jump to the
// next unsurveyed system, thrust toward the nearest unmined planet, brake as
// it closes in, hold E to mine), so the frame is what a real game looks like
// and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_GALAXY, SCREEN_OVER, SCREEN_SYSTEM, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 55;
const END_LIMIT_SECONDS = 900;

/** Steer the ship toward `tx, ty`, braking when close and fast. */
function steer(state, tx, ty) {
  const dx = tx - state.x, dy = ty - state.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(state.vx, state.vy);
  if (dist < 30) {
    return { thrustX: speed > 30 ? -state.vx / speed : 0, thrustY: speed > 30 ? -state.vy / speed : 0, mine: false, jumpTarget: -1 };
  }
  const want = Math.min(1, dist / 120);
  return {
    thrustX: (dx / dist) * want - state.vx / 400,
    thrustY: (dy / dist) * want - state.vy / 400,
    mine: false, jumpTarget: -1,
  };
}

/** Next system to jump to: a relic system first, then any unvisited one. */
function nextSystem(state) {
  const hasRelic = (s) => s.planets.some((p) => !p.mined && p.resources.some((r) => r.id === 'relic'));
  let next = state.galaxy.systems.findIndex((s) => !s.visited && hasRelic(s));
  if (next < 0) next = state.galaxy.systems.findIndex((s) => !s.visited);
  if (next < 0) next = state.galaxy.systems.findIndex((s) => !s.surveyed);
  return next;
}

function autopilot(world, rush) {
  const state = world.state;
  if (state.view === 'galaxy') {
    const next = nextSystem(state);
    return { thrustX: 0, thrustY: 0, mine: false, jumpTarget: next >= 0 ? next : 0 };
  }
  const sys = world.currentSystem();
  const unmined = sys.planets.filter((p) => !p.mined);
  if (unmined.length === 0) {
    world.returnToGalaxy();
    const next = nextSystem(state);
    return { thrustX: 0, thrustY: 0, mine: false, jumpTarget: next >= 0 ? next : 0 };
  }
  // In a rush (the end scene) leave as soon as the relic is recovered.
  if (rush && !unmined.some((p) => p.resources.some((r) => r.id === 'relic'))) {
    world.returnToGalaxy();
    const next = nextSystem(state);
    return { thrustX: 0, thrustY: 0, mine: false, jumpTarget: next >= 0 ? next : 0 };
  }
  // Relic planets first: the end scene must reach all six relics in time.
  const target = unmined.find((p) => p.resources.some((r) => r.id === 'relic')) ?? unmined[0];
  const pos = world.planetPosition(target);
  const ctl = steer(state, pos.x, pos.y);
  ctl.mine = state.nearPlanet === target && !target.mined;
  return ctl;
}

function run(world, seconds, rush = false) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    if (world.step(STEP, autopilot(world, rush)) & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // Title screen over a live galaxy backdrop.
    world.state.view = 'galaxy';
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { thrustX: 0, thrustY: 0, mine: false, jumpTarget: -1 });
    world.state.view = 'title';
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    run(world, PLAY_SECONDS);
    const over = world.state.over;
    return { screen: over ? SCREEN_OVER : SCREEN_SYSTEM, best: world.state.score };
  }
  // End: keep exploring until the mission is won (or the limit is hit).
  run(world, END_LIMIT_SECONDS, true);
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_SYSTEM, best: world.state.score };
}

export { EVENT_WIN };
