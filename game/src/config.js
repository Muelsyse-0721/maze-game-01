// Lantern Atlas — level table and tuning. Five hand-tuned depths: each maze is
// bigger, carries more embers to find, and wakes one more shade to dodge.
export const GAME_TITLE = 'LANTERN ATLAS';
export const GAME_TAGLINE = 'Draw the map by walking it. Gather the embers. Reach the gate.';

export const LEVELS = [
  {
    name: 'Verdant Archive', cols: 15, rows: 11, embers: 3, shades: 1, pulses: 3,
    theme: { deep: '#07131c', floor: '#123332', floorLit: '#2e6b5e', wall: '#d8b36a', wallEdge: '#8a6a33', accent: '#7fe7c4', glow: '#ffd98a' },
  },
  {
    name: 'Ember Vault', cols: 17, rows: 12, embers: 3, shades: 2, pulses: 3,
    theme: { deep: '#180b10', floor: '#3a1d22', floorLit: '#7a3b2e', wall: '#f0a868', wallEdge: '#9c5a2e', accent: '#ffb37f', glow: '#ffe3a3' },
  },
  {
    name: 'Frost Library', cols: 19, rows: 13, embers: 4, shades: 2, pulses: 4,
    theme: { deep: '#081426', floor: '#16324f', floorLit: '#2f6185', wall: '#a8d8f0', wallEdge: '#5d8fb5', accent: '#9fe8ff', glow: '#fff3c4' },
  },
  {
    name: 'Violet Deep', cols: 21, rows: 14, embers: 4, shades: 3, pulses: 4,
    theme: { deep: '#140a26', floor: '#2c1b4d', floorLit: '#57398c', wall: '#c9a7ff', wallEdge: '#7c5cb8', accent: '#e2b6ff', glow: '#ffe9a8' },
  },
  {
    name: 'Solar Reliquary', cols: 23, rows: 15, embers: 5, shades: 4, pulses: 5,
    theme: { deep: '#1c1206', floor: '#45300f', floorLit: '#8a6420', wall: '#ffe08a', wallEdge: '#b08a35', accent: '#fff0b0', glow: '#ffffff' },
  },
];

export const TUNING = {
  revealRadius: 2,        // cells around the lantern that ink themselves onto the atlas
  pulseRadius: 4,         // a lantern pulse reveals this far, through walls
  playerSpeed: 7.5,       // cells per second while gliding between cells
  dashMultiplier: 1.9,    // hold Shift to hurry (shades notice hurry: they speed up too)
  shadePeriod: 0.62,      // seconds per shade step on level 1, shrinking per level
  shadeSight: 7,          // BFS distance at which a shade starts hunting you
  catchPenaltySeconds: 10,
  invulnerableSeconds: 2.5,
  emberScore: 150,
  mappedScorePerPercent: 4,
};
