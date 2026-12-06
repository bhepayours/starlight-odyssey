// The galaxy: twelve star systems, four planets each, built once from the seed.
// Planets carry resources to mine, a hazard, a site worth reaching and sometimes
// an alien species or one of the six Ancient Relics. Nothing here draws or reads
// input; it is pure data the world and the renderer share.
import { ALIENS, HAZARDS, PLANET_TYPES, RESOURCES, STAR_COLORS, SYSTEM_NAMES } from './config.js';
import { int, pick } from './random.js';

const PLANET_SYLLABLES = ['Ka', 'Vel', 'Th', 'Mor', 'Ze', 'Lun', 'Or', 'Sa', 'Ny', 'Bel', 'Dra', 'Ith'];
const PLANET_TAILS = [' prime', ' II', ' III', ' Minor', ' Major', ' b', ' c'];

function planetName(random, systemName, index) {
  if (index === 0) return `${systemName} Prime`;
  return pick(random, PLANET_SYLLABLES) + pick(random, ['a', 'e', 'i', 'o', 'r', 'n']) + pick(random, PLANET_TAILS);
}

function makePlanet(random, system, index, hasRelic) {
  const kind = pick(random, PLANET_TYPES);
  const resources = [];
  const pool = RESOURCES.filter((r) => r.id !== 'relic');
  const count = int(random, 2, 3);
  for (let i = 0; i < count; i += 1) {
    const res = pick(random, pool);
    if (!resources.find((r) => r.id === res.id)) resources.push({ id: res.id, amount: int(random, 3, 8) });
  }
  if (hasRelic) resources.push({ id: 'relic', amount: 1 });
  return {
    name: planetName(random, system.name, index),
    type: kind.type,
    color: kind.color,
    radius: int(random, 16, 30),
    orbitR: 90 + index * 62 + int(random, 0, 24),
    angle: random() * Math.PI * 2,
    orbitSpeed: 0.02 + random() * 0.05,
    resources,
    hazard: pick(random, HAZARDS),
    alien: random() < 0.45 ? pick(random, ALIENS) : null,
    site: pick(random, ['Ancient Ruins', 'Crashed Probe', 'Crystal Caves', 'Derelict Station', 'Frozen Lake', 'Signal Beacon']),
    mined: false,
    scanned: false,
  };
}

/** Build the whole galaxy from `random`. Deterministic for a given seed. */
export function createGalaxy(random) {
  const systems = SYSTEM_NAMES.map((name, i) => {
    const angle = (i / SYSTEM_NAMES.length) * Math.PI * 2 + random() * 0.5;
    const dist = 150 + (i % 4) * 70 + random() * 40;
    return {
      name,
      x: 640 + Math.cos(angle) * dist * 1.5,
      y: 360 + Math.sin(angle) * dist * 0.9,
      starColor: pick(random, STAR_COLORS),
      starRadius: int(random, 16, 26),
      planets: [],
      surveyed: false,
      visited: false,
    };
  });
  // Six Ancient Relics, one per system, on systems 1, 3, 5, 7, 9 and 11.
  const relicSystems = [1, 3, 5, 7, 9, 11];
  systems.forEach((system, si) => {
    for (let p = 0; p < 4; p += 1) {
      const hasRelic = relicSystems.includes(si) && p === 1;
      system.planets.push(makePlanet(random, system, p, hasRelic));
    }
  });
  return { systems, relicSystems };
}

/** The resource table entry for an id. */
export function resourceById(id) {
  return RESOURCES.find((r) => r.id === id) ?? RESOURCES[0];
}
