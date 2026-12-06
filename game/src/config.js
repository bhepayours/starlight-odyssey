// Every tuning number, name and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. All names, species and places are original.
export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const PALETTE = {
  backdrop: '#05070f',
  panel: 'rgba(10, 18, 38, 0.88)',
  panelEdge: '#2b4a7a',
  text: '#eaf2ff',
  muted: '#93a7c9',
  gold: '#f2c94c',
  green: '#5ee6a0',
  red: '#ff6b5e',
  cyan: '#4fc3f7',
};

/** The two ships the player can choose from on the title screen. */
export const SHIPS = [
  {
    id: 'kestrel', name: 'KESTREL', role: 'Scout',
    desc: 'Fast and nimble. Small cargo hold, sips fuel.',
    thrust: 340, turn: 1, cargoMax: 60, fuelMax: 200, hullMax: 100, color: '#4fc3f7',
  },
  {
    id: 'mammoth', name: 'MAMMOTH', role: 'Hauler',
    desc: 'Slow but tough. Huge cargo hold, thirsty engines.',
    thrust: 220, turn: 1, cargoMax: 140, fuelMax: 260, hullMax: 160, color: '#f2a54c',
  },
];

/** The ten resources a planet can yield. value is credits per unit. */
export const RESOURCES = [
  { id: 'iron', name: 'Iron Ore', color: '#b8c4d4', value: 4 },
  { id: 'ice', name: 'Water Ice', color: '#7fd4ff', value: 6 },
  { id: 'silica', name: 'Silica', color: '#e8dcc0', value: 8 },
  { id: 'titanium', name: 'Titanium', color: '#c9a7ff', value: 14 },
  { id: 'gold', name: 'Gold', color: '#f2c94c', value: 22 },
  { id: 'helium', name: 'Helium-3', color: '#7dffd4', value: 18, fuel: 8 },
  { id: 'xenon', name: 'Xenon Gas', color: '#9dff6e', value: 26 },
  { id: 'bio', name: 'Bio Samples', color: '#5ee6a0', value: 30 },
  { id: 'dark', name: 'Dark Matter', color: '#ff8ad8', value: 45 },
  { id: 'relic', name: 'Relic Shard', color: '#ffd76a', value: 120 },
];

/** The six hazards that can strike while exploring. */
export const HAZARDS = [
  { id: 'asteroids', name: 'Asteroid Field', desc: 'Rocks batter the hull.', hull: 6 },
  { id: 'flare', name: 'Solar Flare', desc: 'Radiation surge fries systems.', hull: 5 },
  { id: 'radiation', name: 'Radiation Belt', desc: 'Crew takes a radiation dose.', hull: 4 },
  { id: 'pirates', name: 'Pirate Ambush', desc: 'Raiders strip some cargo.', hull: 3, steal: true },
  { id: 'gravity', name: 'Gravity Well', desc: 'The ship is dragged off course.', hull: 3 },
  { id: 'ion', name: 'Ion Storm', desc: 'Lightning shorts the engines.', hull: 4 },
];

/** The eight alien species met on survey. attitude: friendly, wary or hostile. */
export const ALIENS = [
  { id: 'lumari', name: 'Lumari', desc: 'Glowing drifters who trade star charts.', attitude: 'friendly' },
  { id: 'krelth', name: 'Krelth', desc: 'Crystalline miners, wary of strangers.', attitude: 'wary' },
  { id: 'vessik', name: 'Vessik', desc: 'Swarm minds that sing in radio waves.', attitude: 'friendly' },
  { id: 'zorath', name: 'Zorath', desc: 'Armoured raiders who demand tribute.', attitude: 'hostile' },
  { id: 'mycel', name: 'Mycel', desc: 'A planet-wide fungus that thinks slowly.', attitude: 'wary' },
  { id: 'aqual', name: 'Aqual', desc: 'Deep-ocean singers of the ice moons.', attitude: 'friendly' },
  { id: 'ferrox', name: 'Ferrox', desc: 'Magnetic beasts that eat hull plating.', attitude: 'hostile' },
  { id: 'orun', name: 'Orun', desc: 'Silent observers from the dark between stars.', attitude: 'wary' },
];

/** The twelve star systems of the Veridian Expanse. */
export const SYSTEM_NAMES = [
  'Solara', 'Veyr', 'Kestrel Reach', 'Thalos', 'Nerune', 'Ilyndor',
  'Korvath', 'Sable Deep', 'Aurenth', 'Pellix', 'Zeranth', 'The Maw',
];
export const STAR_COLORS = ['#ffd76a', '#ffb347', '#ff9d7a', '#9fd8ff', '#fff3c4', '#ffc46b'];
export const PLANET_TYPES = [
  { type: 'Rocky', color: '#b08968' }, { type: 'Ocean', color: '#3f8fd2' },
  { type: 'Desert', color: '#d9a05b' }, { type: 'Ice', color: '#bfe8ff' },
  { type: 'Volcanic', color: '#e05d44' }, { type: 'Jungle', color: '#4caf6d' },
  { type: 'Gas Giant', color: '#d8b48f' }, { type: 'Barren', color: '#8d99ae' },
];

export const RELICS_NEEDED = 6;
export const JUMP_FUEL = 8;
export const MINE_RANGE = 86;
export const MINE_SECONDS = 1.6;
export const BEST_KEY = 'starlight-odyssey.best';
