// Deterministic screenshot setups: ?shot=title|select|fight|ko puts the game into a
// fixed, readable state so the screenshots are real renders of the game's own code.

import { FIGHTERS, GROUND_Y } from './config.js';
import { Fighter } from './fighters.js';
import { mulberry32 } from './config.js';

function placeFighters(game, a, b) {
  game.mode = 'fight';
  game.fighters[0] = new Fighter(FIGHTERS[a.id], 0, a.x);
  game.fighters[1] = new Fighter(FIGHTERS[b.id], 1, b.x);
  const [fa, fb] = game.fighters;
  fa.hp = a.hp;
  fb.hp = b.hp;
  fa.hpLag = a.hp;
  fb.hpLag = b.hp;
  fa.rounds = a.rounds || 0;
  fb.rounds = b.rounds || 0;
  game.combat.resetRound();
  game.combat.timeLeft = 43;
  game.round = 2;
  game.phase = 'fight';
  game.phaseT = 200;
}

export function applyShot(game, name, seed = 1) {
  const rng = mulberry32(seed * 7919 + 13);
  if (name === 'title') {
    game.mode = 'title';
    game.menu.showHelp = false;
    return;
  }
  if (name === 'select') {
    game.mode = 'select';
    game.select = { p1: 0, p2: 1, p1Locked: true, p2Locked: false, vsCPU: false };
    return;
  }
  if (name === 'fight') {
    placeFighters(game,
      { id: 'kaito', x: 540, hp: 84, rounds: 1 },
      { id: 'bruno', x: 700, hp: 62, rounds: 0 });
    const [kaito, bruno] = game.fighters;
    // Kaito mid heavy-cross, Bruno holding a guard: sparks and a damage floater.
    kaito.startAttack('cross');
    kaito.attack.phase = 'active';
    kaito.attack.t = 1;
    bruno.setState('block');
    bruno.blocking = true;
    bruno.crouch = false;
    game.combat.spark(640, GROUND_Y - 130, '#ffd166', 14, 7);
    game.combat.spark(640, GROUND_Y - 130, '#ffffff', 8, 5);
    // The cross is live, so the loop itself lands it on Bruno and draws the real
    // damage number; the combo starts at 1 so the hit makes it a clean "2 HITS!".
    kaito.combo = 1;
    kaito.comboTimer = 70;
    return;
  }
  if (name === 'ko') {
    placeFighters(game,
      { id: 'kaito', x: 560, hp: 34, rounds: 1 },
      { id: 'bruno', x: 760, hp: 0, rounds: 1 });
    const [kaito, bruno] = game.fighters;
    bruno.ko = true;
    bruno.setState('ko');
    kaito.setState('win');
    kaito.wonPose = true;
    game.phase = 'roundEnd';
    game.phaseT = 40;
    game.combat.say('K.O.!', 'KAITO takes the round', 110);
    game.combat.announce.t = 34;
    game.combat.shake = 0;
    game.combat.spark(760, GROUND_Y - 80, '#ffd166', 18, 8);
    game.combat.spark(760, GROUND_Y - 40, '#ff5d8f', 12, 6);
    // Freeze the particles where they are: a screenshot should not depend on luck.
    for (const p of game.combat.particles) {
      p.x += p.vx * (2 + rng() * 4);
      p.y += p.vy * (2 + rng() * 4);
    }
    return;
  }
  // Unknown shot name: fall back to the title screen.
  game.mode = 'title';
}
