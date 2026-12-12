// Emberfall Maze — configuration: the five depths, palettes and tuning.
// A lantern keeper descends a drowned hedge-maze. Each depth is bigger,
// darker and meaner than the last; the exit gate only opens once every
// ember key on the floor is in the keeper's satchel.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TILE = 56;

export const DEPTHS = [
  {
    name: 'Depth I — The Drowned Hedge',
    cols: 21, rows: 15, keys: 2, wisps: 2, chalk: 6, pulses: 3,
    fog: 4.6, par: 75,
    palette: {
      sky: '#0b1e2a', floorA: '#17384a', floorB: '#14303f', path: '#1d4257',
      wallTop: '#2e7d5b', wallSide: '#1c4f3a', wallEdge: '#3fa873',
      accent: '#ffb454', water: '#2b6f8e', decor: '#7fe0b2',
    },
  },
  {
    name: 'Depth II — Violet Thicket',
    cols: 25, rows: 17, keys: 3, wisps: 3, chalk: 7, pulses: 3,
    fog: 4.2, par: 110,
    palette: {
      sky: '#160f2e', floorA: '#2a2150', floorB: '#241c44', path: '#352a63',
      wallTop: '#5b3a8e', wallSide: '#3a2560', wallEdge: '#8a5fc0',
      accent: '#ffd166', water: '#4a3a8e', decor: '#c39bff',
    },
  },
  {
    name: 'Depth III — Ember Hollow',
    cols: 29, rows: 19, keys: 3, wisps: 4, chalk: 8, pulses: 4,
    fog: 3.9, par: 150,
    palette: {
      sky: '#200d0d', floorA: '#3d1d16', floorB: '#331812', path: '#4c261b',
      wallTop: '#8e4a2b', wallSide: '#5c2e1a', wallEdge: '#c97a3f',
      accent: '#ffe08a', water: '#7a2e1a', decor: '#ffb27f',
    },
  },
  {
    name: 'Depth IV — The Frost Rows',
    cols: 33, rows: 21, keys: 4, wisps: 5, chalk: 9, pulses: 4,
    fog: 3.6, par: 195,
    palette: {
      sky: '#0a1a26', floorA: '#1c3648', floorB: '#172e3f', path: '#24455c',
      wallTop: '#7fb8c9', wallSide: '#4a7d94', wallEdge: '#b8e6f2',
      accent: '#ffb454', water: '#2b5f7a', decor: '#d8f6ff',
    },
  },
  {
    name: 'Depth V — Heart of the Maze',
    cols: 37, rows: 23, keys: 4, wisps: 7, chalk: 10, pulses: 5,
    fog: 3.3, par: 260,
    palette: {
      sky: '#0d0d1f', floorA: '#23233f', floorB: '#1d1d35', path: '#2e2e52',
      wallTop: '#b8862b', wallSide: '#7a5a1a', wallEdge: '#ffd166',
      accent: '#ff8a5c', water: '#33336b', decor: '#ffe9a8',
    },
  },
];

export const TUNING = {
  playerSpeed: 3.35,        // tiles per second
  dashSpeed: 6.4,
  dashTime: 0.22,
  dashCooldown: 1.1,
  playerRadius: 0.32,
  wispSpeed: 1.55,
  wispChaseSpeed: 2.25,
  wispSight: 4.5,
  hearts: 3,
  hurtInvuln: 1.4,
  hurtTimePenalty: 8,       // seconds added when a wisp catches you
  pulseRadius: 6.5,
  pulseStun: 2.6,
  keyScore: 250,
  emberScore: 40,
  gateScore: 500,
};

export const CONTROLS_TEXT = [
  ['WASD / Arrows', 'walk the corridors'],
  ['Shift', 'dash (brief burst, short cooldown)'],
  ['Space', 'lantern pulse — reveals the map, stuns wisps'],
  ['C', 'drop a chalk mark so a dead end stays known'],
  ['M', 'mute    ·    P pause    ·    R restart depth'],
];
