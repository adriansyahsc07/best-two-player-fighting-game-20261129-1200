// Skyline Showdown — Rooftop Duel: shared constants, fighter stats and the move table.
// Everything visual is drawn with canvas primitives; no external assets, fully offline.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 612; // rooftop floor line (feet rest here)
export const ARENA_LEFT = 70;
export const ARENA_RIGHT = 1210;
export const ROUND_TIME = 60; // seconds per round
export const ROUNDS_TO_WIN = 2;

// A move: startup / active / recovery in frames (60fps), reach in px, damage, hitstun,
// blockstun, chip damage when blocked, hitstop frames and how hard the screen shakes.
export const MOVES = {
  jab:   { key: 'jab',   name: 'Light Jab',   startup: 4,  active: 3, recovery: 8,  reach: 74,  damage: 5,  hitstun: 10, blockstun: 6,  chip: 0, hitstop: 3, shake: 0, height: 'mid' },
  cross: { key: 'cross', name: 'Heavy Cross', startup: 10, active: 4, recovery: 16, reach: 98,  damage: 12, hitstun: 18, blockstun: 12, chip: 3, hitstop: 6, shake: 7, height: 'mid' },
  sweep: { key: 'sweep', name: 'Low Sweep',   startup: 8,  active: 4, recovery: 14, reach: 84,  damage: 8,  hitstun: 15, blockstun: 10, chip: 1, hitstop: 4, shake: 3, height: 'low' },
  air:   { key: 'air',   name: 'Air Kick',    startup: 5,  active: 99, recovery: 6,  reach: 66,  damage: 7,  hitstun: 12, blockstun: 8,  chip: 0, hitstop: 4, shake: 2, height: 'mid' },
};

// Fighter archetypes. reach/damage/recovery multiply the base move numbers.
export const FIGHTERS = {
  kaito: {
    id: 'kaito',
    name: 'KAITO',
    title: 'The Swift Wind',
    blurb: 'A rooftop courier who fights like a gust: quick feet, long limbs, and a jab that never seems to stop.',
    color: '#2ec4b6',
    dark: '#14706a',
    skin: '#f2c79b',
    accent: '#e63946',
    height: 208,
    width: 56,
    walk: 3.5,
    jumpV: 13.5,
    reachMul: 1.12,
    damageMul: 0.9,
    recoveryMul: 0.85,
    stats: { spd: 5, pow: 3, rng: 5 },
  },
  bruno: {
    id: 'bruno',
    name: 'BRUNO',
    title: 'The Iron Anvil',
    blurb: 'A retired dockworker who hits like a falling crate. Slow to arrive, impossible to ignore once he does.',
    color: '#c1440e',
    dark: '#7a2a08',
    skin: '#d9a066',
    accent: '#ffd166',
    height: 168,
    width: 78,
    walk: 2.6,
    jumpV: 11.5,
    reachMul: 0.95,
    damageMul: 1.3,
    recoveryMul: 1.18,
    stats: { spd: 2, pow: 5, rng: 3 },
  },
};

export const FIGHTER_ORDER = ['kaito', 'bruno'];

// Sunset palette for the rooftop stage.
export const STAGE = {
  skyTop: '#1b1035',
  skyMid: '#7b2d8b',
  skyLow: '#ff7e5f',
  sunCore: '#ffd194',
  sunGlow: '#ff9e57',
  farCity: '#2c1e4d',
  nearCity: '#1a1230',
  roofTop: '#453d58',
  roofFace: '#2c2540',
  roofEdge: '#171226',
  stripe: '#f4d35e',
  lamp: '#ffe9a8',
};

export function moveStats(fighter, moveKey) {
  const base = MOVES[moveKey];
  return {
    ...base,
    reach: Math.round(base.reach * fighter.reachMul),
    damage: Math.max(1, Math.round(base.damage * fighter.damageMul)),
    recovery: Math.max(3, Math.round(base.recovery * fighter.recoveryMul)),
  };
}

// Tiny deterministic RNG (mulberry32) so screenshot setups render identically.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
