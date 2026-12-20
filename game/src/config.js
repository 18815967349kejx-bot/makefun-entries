// SKYWARD — Dawn Patrol: missions, palettes and tuning in one place.
// Every name, course and colour here is original to this game.

export const TUNING = {
  minSpeed: 42,          // m/s, below this the wing stalls
  maxSpeed: 165,         // m/s at full throttle, level
  cruiseThrottle: 0.62,
  turnRate: 0.85,        // rad/s at full bank
  pitchRate: 0.55,       // rad/s
  gravityPull: 26,       // speed traded for climb / dive
  ringRadius: 46,        // metres, generous so a good line feels rewarded
  fuelSeconds: 420,
};

// A course is a chain of ring gates over one stretch of country, ending at
// the home runway. `palette` drives sky, sun, fog and terrain colours so the
// three sorties read as dawn, midday canyon and dusk coast.
export const MISSIONS = [
  {
    id: 'dawn-valley',
    name: 'Dawn Valley Patrol',
    brief: 'Eight gates over the patchwork valley. Thread them in order, then bring her home to Runway 09.',
    seed: 11,
    waterLevel: 6,
    relief: 210,
    wind: 2.5,
    palette: {
      skyTop: '#2e5aa8', skyMid: '#7fb2e5', horizon: '#ffd9a0',
      sun: '#fff3c4', sunGlow: 'rgba(255,190,90,0.55)', sunAzimuth: 1.02, sunHeight: 0.20,
      fog: 'rgba(255,214,160,', cloud: 'rgba(255,244,230,0.92)', cloudShade: 'rgba(190,170,200,0.55)',
      water: '#2e7fb8', waterHi: '#7fd0f2',
      fields: ['#6f9e46', '#8fb04e', '#b5a854', '#578a42', '#a8844c', '#7cae5c'],
      rock: '#8a7a68', snow: '#f4f8ff', forest: '#2f6b3a',
    },
    rings: [
      [900, 260, 0], [2100, 340, -700], [3300, 300, -1500], [4500, 430, -1100],
      [5600, 380, -100], [6500, 300, 900], [7200, 240, 1900], [7600, 190, 2900],
    ],
  },
  {
    id: 'canyon-run',
    name: 'Canyon Run',
    brief: 'Low gates between red walls. Watch the gusts where the river bends, and mind your speed.',
    seed: 47,
    waterLevel: 2,
    relief: 340,
    wind: 6,
    palette: {
      skyTop: '#1f6fd6', skyMid: '#6fc3f2', horizon: '#ffe8c8',
      sun: '#ffffff', sunGlow: 'rgba(255,240,200,0.5)', sunAzimuth: -0.4, sunHeight: 0.62,
      fog: 'rgba(255,226,190,', cloud: 'rgba(255,255,255,0.95)', cloudShade: 'rgba(170,190,220,0.5)',
      water: '#1f9e9a', waterHi: '#8ff0e2',
      fields: ['#c98a52', '#b87347', '#d9a05c', '#a8643c', '#e0b878', '#96603a'],
      rock: '#9a5f42', snow: '#ffe9d2', forest: '#4a7a44',
    },
    rings: [
      [900, 220, 0], [2000, 180, 600], [3100, 240, 200], [4200, 170, -700],
      [5300, 260, -1400], [6300, 210, -700], [7100, 190, 500], [7600, 180, 1600],
      [7900, 170, 2600],
    ],
  },
  {
    id: 'dusk-coast',
    name: 'Dusk Coast Delivery',
    brief: 'The last light over the water. Nine gates, a crosswind on final, and the runway lights are on.',
    seed: 83,
    waterLevel: 13,
    relief: 150,
    wind: 4.5,
    palette: {
      skyTop: '#2a2a6e', skyMid: '#7a4a9e', horizon: '#ff9a5c',
      sun: '#ffb37a', sunGlow: 'rgba(255,130,70,0.6)', sunAzimuth: 0.9, sunHeight: 0.10,
      fog: 'rgba(255,160,110,', cloud: 'rgba(255,190,170,0.9)', cloudShade: 'rgba(90,70,140,0.6)',
      water: '#274a8e', waterHi: '#ffab6e',
      fields: ['#4a7a52', '#5d8a4e', '#7a8a4c', '#3e6b4a', '#8a7a52', '#527a5e'],
      rock: '#5e5468', snow: '#e8dcff', forest: '#234a34',
    },
    rings: [
      [900, 280, 0], [2100, 360, 800], [3300, 300, 1600], [4500, 420, 900],
      [5600, 340, -200], [6500, 280, -1200], [7200, 230, -400], [7700, 200, 700],
      [8000, 180, 1800],
    ],
  },
];

// Home field: a single strip the course returns to. Heading 090 (east),
// threshold at the west end, so final approach flies east over the numbers.
export const RUNWAY = {
  x: 8400, z: 3400, heading: Math.PI / 2, length: 1500, width: 64, elevation: 34,
};

export const START = { x: -1400, y: 320, z: 0, heading: Math.PI / 2 };
