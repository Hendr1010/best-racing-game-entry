// SENJA CIRCUIT — constants, physics numbers and colours.
// One job: every tunable value lives here, nowhere else.

// World and canvas.
export const WORLD = { width: 2800, height: 2000 };
export const VIEW = { width: 1280, height: 720 };

// The coastal loop: 16 Catmull-Rom control points, in order, no reversal.
// Start/finish sits at the first point; the hairpin is point 14.
export const CONTROL_POINTS = [
  [1000, 1560], [1500, 1560], [1920, 1480], [2260, 1240],
  [2420, 920], [2360, 620], [2080, 430], [1650, 390],
  [1280, 430], [1120, 660], [1300, 880], [1120, 1100],
  [900, 1300], [640, 1400], [470, 1200], [560, 1480],
];
export const TRACK = {
  samples: 1200,
  halfWidth: 75,
  checkpoints: 8,
  minLapGates: 6,
  nitroFractions: [0.18, 0.52, 0.83],
  curbCurvature: 0.038,
  hairpinControlIndex: 14,
};

// Car physics (px, seconds). Display speed = px/s * 0.36 km/h.
export const PHYSICS = {
  accel: 430,
  brake: 760,
  reverseAccel: 260,
  reverseTop: 140,
  topSpeed: 560,
  kmhFactor: 0.36,
  grip: 7.0,
  driftGrip: 2.0,
  steerRate: 2.1,
  offTrackTop: 0.55,
  offTrackAccel: 0.5,
  driftMinSpeed: 240,
  driftMinSteer: 0.25,
  driftChargeTime: 0.9,
  driftBoostTime: 1.2,
  nitroBoostTime: 2.0,
  nitroTopFactor: 1.28,
  nitroPadGain: 0.5,
  nitroUseCost: 0.3,
  collisionRadius: 17,
  carLength: 34,
  carWidth: 18,
};

// Race rules.
export const RACE = {
  laps: 3,
  countdown: 3.6,
  timeLimit: 240,
  fixedStep: 1 / 60,
};

// The four cars. The player starts at the back of the grid (P4).
export const CARS = [
  { name: 'SENJA', number: 7, color: '#ff8c1a', dark: '#c25e00', skill: 1.0, player: true },
  { name: 'OMBAK', number: 12, color: '#19c2b8', dark: '#0a7d78', skill: 0.85, player: false },
  { name: 'KALA', number: 23, color: '#9b6bff', dark: '#5f34c2', skill: 0.7, player: false },
  { name: 'RIMBA', number: 34, color: '#a8e10c', dark: '#6d9400', skill: 0.55, player: false },
];

// Dusk palette.
export const COLORS = {
  seaDeep: '#1d3a6e',
  seaShallow: '#2f6ea8',
  sand: '#e8c98f',
  grass: '#5d8a4a',
  grassDark: '#4c7440',
  asphalt: '#3a3f4a',
  asphaltEdge: '#f2ede2',
  curbRed: '#d8443c',
  curbWhite: '#f5f1e6',
  checkerA: '#141414',
  checkerB: '#f5f1e6',
  nitro: '#22e6ff',
  sun: '#ffcf5e',
  skyTop: '#ff9a3d',
  skyBottom: '#7b4b94',
};
