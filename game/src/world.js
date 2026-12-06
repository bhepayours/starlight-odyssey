// The game's rules and state, with no drawing and no browser in it: the ship,
// its fuel and hull, the cargo hold, jumping between systems, flying inside a
// system, scanning and mining planets, hazards, alien meetings, the discovery
// log, score and the win/lose endings. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react.
import {
  FIELD, JUMP_FUEL, MINE_RANGE, MINE_SECONDS, RELICS_NEEDED, SHIPS,
} from './config.js';
import { createGalaxy, resourceById } from './galaxy.js';

export const EVENT_MINE = 1;
export const EVENT_HAZARD = 2;
export const EVENT_ALIEN = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_JUMP = 32;
export const EVENT_SCAN = 64;

const LOG_MAX = 8;

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

export function createWorld(random) {
  const galaxy = createGalaxy(random);
  const state = {
    galaxy,
    shipIndex: 0,
    ship: null,
    view: 'title', // title | galaxy | system
    cursor: 0, // selected system on the galaxy map
    x: FIELD.width / 2, y: FIELD.height / 2,
    vx: 0, vy: 0,
    fuel: 100, hull: 100,
    cargo: {}, // resource id -> units
    credits: 0, score: 0,
    relics: 0, systemsSurveyed: 0, planetsMined: 0, aliensMet: 0,
    log: [], mineProgress: 0, mineTarget: null, nearPlanet: null,
    elapsed: 0, over: false, won: false, endReason: '',
    message: '',
  };

  function shipSpec() { return SHIPS[state.shipIndex]; }

  function cargoUsed() {
    return Object.values(state.cargo).reduce((a, b) => a + b, 0);
  }

  function log(text) {
    state.log.push(text);
    if (state.log.length > LOG_MAX) state.log.shift();
  }

  function reset() {
    const spec = shipSpec();
    state.view = 'galaxy';
    state.cursor = 0;
    state.x = FIELD.width / 2; state.y = FIELD.height / 2;
    state.vx = 0; state.vy = 0;
    state.fuel = spec.fuelMax; state.hull = spec.hullMax;
    state.cargo = {}; state.credits = 0; state.score = 0;
    state.relics = 0; state.systemsSurveyed = 0; state.planetsMined = 0; state.aliensMet = 0;
    state.log = []; state.mineProgress = 0; state.mineTarget = null; state.nearPlanet = null;
    state.elapsed = 0; state.over = false; state.won = false; state.endReason = '';
    state.message = 'Chart a course. Survey systems, mine planets, find 6 Relics.';
    for (const sys of galaxy.systems) {
      sys.visited = false; sys.surveyed = false;
      for (const p of sys.planets) { p.mined = false; p.scanned = false; }
    }
    log(`Captain, the ${spec.name} is ready. The Veridian Expanse awaits.`);
    log('12 star systems. 6 Ancient Relics hidden among their planets.');
    log('Arrow keys / WASD fly. E scans & mines. M returns to the galaxy map.');
  }

  function currentSystem() { return galaxy.systems[state.cursor]; }

  function planetPosition(planet) {
    const sys = currentSystem();
    return {
      x: sys.x + Math.cos(planet.angle) * planet.orbitR,
      y: sys.y + Math.sin(planet.angle) * planet.orbitR * 0.8,
    };
  }

  function jumpTo(index) {
    if (state.fuel < JUMP_FUEL) {
      log('Not enough fuel to jump! Mine Helium-3 to refuel.');
      return 0;
    }
    state.fuel -= JUMP_FUEL;
    state.cursor = index;
    const sys = currentSystem();
    // The crew patches the hull during the jump.
    state.hull = clamp(state.hull + 6, 0, shipSpec().hullMax);
    state.view = 'system';
    state.x = sys.x - 260; state.y = sys.y;
    state.vx = 0; state.vy = 0;
    state.mineProgress = 0; state.mineTarget = null;
    if (!sys.visited) {
      sys.visited = true;
      log(`Jumped to the ${sys.name} system.`);
    } else {
      log(`Returned to the ${sys.name} system.`);
    }
    return EVENT_JUMP;
  }

  function surveySystem() {
    const sys = currentSystem();
    if (sys.surveyed) return 0;
    sys.surveyed = true;
    state.systemsSurveyed += 1;
    state.score += 50;
    log(`Survey complete: ${sys.name} charted (+50). ${state.systemsSurveyed}/12 systems.`);
    return EVENT_SCAN;
  }

  function minePlanet(planet) {
    let events = 0;
    const spec = shipSpec();
    planet.mined = true;
    state.planetsMined += 1;
    for (const res of planet.resources) {
      if (res.id === 'relic') {
        // Relics ride in the vault, never in the cargo hold.
        state.relics += 1;
        state.credits += 120;
        state.score += 120;
        log(`ANCIENT RELIC recovered on ${planet.name}! (${state.relics}/${RELICS_NEEDED})`);
        continue;
      }
      const room = spec.cargoMax - cargoUsed();
      const take = Math.min(res.amount, Math.max(0, room));
      if (take > 0) {
        state.cargo[res.id] = (state.cargo[res.id] ?? 0) + take;
        const info = resourceById(res.id);
        state.credits += take * info.value;
        state.score += take * info.value;
        if (info.fuel) state.fuel = clamp(state.fuel + take * info.fuel, 0, spec.fuelMax);
        log(`Mined ${take} ${info.name} on ${planet.name} (+${take * info.value} cr).`);
      }
    }
    if (cargoUsed() >= spec.cargoMax) log('Cargo hold full — the hold cannot take more.');
    if (planet.alien) {
      state.aliensMet += 1;
      const a = planet.alien;
      if (a.attitude === 'friendly') {
        state.score += 40;
        state.hull = clamp(state.hull + 10, 0, spec.hullMax);
        log(`Met the ${a.name}: ${a.desc} (+40, they gift 15 fuel and patch the hull).`);
        state.fuel = clamp(state.fuel + 15, 0, spec.fuelMax);
      } else if (a.attitude === 'wary') {
        state.score += 20;
        log(`Met the ${a.name}: ${a.desc} (+20).`);
      } else {
        state.hull = clamp(state.hull - 6, 0, spec.hullMax);
        log(`The ${a.name} attack! ${a.desc} Hull -6.`);
        events |= EVENT_HAZARD;
      }
      events |= EVENT_ALIEN;
    }
    // The planet's hazard strikes on first mining.
    const hz = planet.hazard;
    state.hull = clamp(state.hull - hz.hull, 0, spec.hullMax);
    log(`${hz.name}! ${hz.desc} Hull -${hz.hull}.`);
    if (hz.steal && Object.keys(state.cargo).length > 0) {
      const id = Object.keys(state.cargo)[0];
      const lost = Math.min(state.cargo[id], 3);
      state.cargo[id] -= lost;
      log(`Raiders stole ${lost} ${resourceById(id).name}.`);
    }
    events |= EVENT_HAZARD | EVENT_MINE;
    if (state.relics >= RELICS_NEEDED) {
      state.won = true; state.over = true;
      state.endReason = 'All six Ancient Relics recovered. The Expanse is yours, Captain.';
      events |= EVENT_WIN | EVENT_OVER;
    }
    return events;
  }

  function endGame(reason) {
    state.over = true;
    state.endReason = reason;
  }

  /**
   * One fixed step. `ctl` carries thrust (-1..1 each axis), mine held, and a
   * jumpTarget (system index) or -1. In the galaxy view thrust moves the cursor.
   */
  function step(dt, ctl) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    const spec = shipSpec();

    if (state.view === 'galaxy') {
      if (ctl.jumpTarget >= 0 && ctl.jumpTarget < galaxy.systems.length) {
        events |= jumpTo(ctl.jumpTarget);
      }
      return events;
    }

    // System view: Newtonian flight with drag.
    const thrusting = ctl.thrustX !== 0 || ctl.thrustY !== 0;
    if (thrusting && state.fuel > 0) {
      state.vx += ctl.thrustX * spec.thrust * dt;
      state.vy += ctl.thrustY * spec.thrust * dt;
      state.fuel = clamp(state.fuel - dt * 0.5, 0, spec.fuelMax);
    }
    state.vx *= (1 - 0.6 * dt);
    state.vy *= (1 - 0.6 * dt);
    state.x = clamp(state.x + state.vx * dt, 24, FIELD.width - 24);
    state.y = clamp(state.y + state.vy * dt, 84, FIELD.height - 24);
    if ((state.x === 24 || state.x === FIELD.width - 24) && Math.abs(state.vx) > 4) state.vx *= -0.4;
    if ((state.y === 84 || state.y === FIELD.height - 24) && Math.abs(state.vy) > 4) state.vy *= -0.4;

    const sys = currentSystem();
    for (const p of sys.planets) p.angle += p.orbitSpeed * dt * 0.2;

    // Nearest planet in mining range.
    state.nearPlanet = null;
    let best = MINE_RANGE + 60;
    for (const p of sys.planets) {
      const pos = planetPosition(p);
      const d = Math.hypot(pos.x - state.x, pos.y - state.y) - p.radius;
      if (d < best) { best = d; state.nearPlanet = p; }
    }
    if (!state.nearPlanet || best > MINE_RANGE) state.nearPlanet = null;

    if (state.nearPlanet && !state.nearPlanet.scanned) {
      state.nearPlanet.scanned = true;
      events |= surveySystem();
      log(`Scanned ${state.nearPlanet.name} (${state.nearPlanet.type}) — site: ${state.nearPlanet.site}.`);
    }

    if (ctl.mine && state.nearPlanet && !state.nearPlanet.mined) {
      if (state.mineTarget !== state.nearPlanet) { state.mineTarget = state.nearPlanet; state.mineProgress = 0; }
      state.mineProgress += dt / MINE_SECONDS;
      if (state.mineProgress >= 1) {
        state.mineProgress = 0;
        state.mineTarget = null;
        events |= minePlanet(state.nearPlanet);
      }
    } else {
      state.mineProgress = 0;
      state.mineTarget = null;
    }

    if (state.hull <= 0) {
      endGame('Hull destroyed. Your ship drifts silent among the stars.');
      events |= EVENT_OVER;
    } else if (state.fuel <= 0 && !state.nearPlanet) {
      endGame('Out of fuel, adrift between worlds. The expedition ends here.');
      events |= EVENT_OVER;
    }
    return events;
  }

  function returnToGalaxy() {
    state.view = 'galaxy';
    state.mineProgress = 0; state.mineTarget = null; state.nearPlanet = null;
  }

  return {
    state, reset, step, jumpTo, surveySystem, cargoUsed, shipSpec,
    currentSystem, planetPosition, returnToGalaxy, log,
  };
}
