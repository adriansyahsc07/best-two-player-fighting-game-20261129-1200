// Skyline Showdown — Rooftop Duel: game loop, screens, round flow and wiring.
// Modes: title -> select -> fight (intro / fight / roundEnd) -> end (rematch / title).

import { FIGHTER_ORDER, FIGHTERS, VIEW_H, VIEW_W } from './config.js';
import { Fighter } from './fighters.js';
import { Combat } from './combat.js';
import { CPU } from './ai.js';
import { Input, KEYS, readPlayerIntent } from './input.js';
import { drawFrame } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const input = new Input(canvas);
const combat = new Combat();

const game = {
  mode: 'title',
  time: 0,
  menu: { showHelp: false },
  menuButtons: {
    vs: { x: 440, y: 380, w: 400, h: 64 },
    cpu: { x: 440, y: 456, w: 400, h: 64 },
    help: { x: 440, y: 532, w: 400, h: 52 },
  },
  select: { p1: 0, p2: 1, p1Locked: false, p2Locked: false, vsCPU: false },
  selectCards: [
    { x: 250, y: 120, w: 360, h: 480 },
    { x: 670, y: 120, w: 360, h: 480 },
  ],
  endButtons: {
    rematch: { x: 440, y: 380, w: 400, h: 64 },
    title: { x: 440, y: 456, w: 400, h: 64 },
  },
  fighters: [
    new Fighter(FIGHTERS.kaito, 0, 420),
    new Fighter(FIGHTERS.bruno, 1, 860),
  ],
  cpu: null,
  combat,
  phase: 'intro',
  phaseT: 0,
  round: 1,
  winner: null,
  roundOver: false,
};

function setStatus(text) {
  if (statusLine) statusLine.textContent = text;
}

function startMatch(vsCPU, p1Id, p2Id) {
  game.fighters[0] = new Fighter(FIGHTERS[p1Id], 0, 420);
  game.fighters[1] = new Fighter(FIGHTERS[p2Id], 1, 860);
  game.cpu = vsCPU ? new CPU(20261129 + game.round) : null;
  game.mode = 'fight';
  game.round = 1;
  game.winner = null;
  game.roundOver = false;
  beginRound();
  setStatus(`Round 1. ${FIGHTERS[p1Id].name} versus ${FIGHTERS[p2Id].name}. Fight!`);
}

function beginRound() {
  const [a, b] = game.fighters;
  a.resetForRound(420);
  b.resetForRound(860);
  combat.resetRound();
  game.phase = 'intro';
  game.phaseT = 0;
  game.roundOver = false;
  combat.say(`ROUND ${game.round}`, 'first to 2 rounds takes the match', 60);
}

function endRound(result) {
  if (game.roundOver) return;
  game.roundOver = true;
  game.phase = 'roundEnd';
  game.phaseT = 0;
  if (result.type === 'draw') {
    setStatus('Time up — draw. The round is replayed.');
    return;
  }
  const winner = game.fighters[result.winner];
  winner.rounds += 1;
  setStatus(`${winner.def.name} takes round ${game.round}.`);
  if (winner.rounds >= 2) {
    game.winner = winner;
    winner.wonPose = true;
    winner.setState('win');
  }
}

function nextAfterRound() {
  if (game.winner) {
    game.mode = 'end';
    game.phase = 'matchEnd';
    game.phaseT = 0;
    setStatus(`${game.winner.def.name} wins the match! Press R for a rematch.`);
    return;
  }
  game.round += 1;
  beginRound();
}

// Keep the two fighters from standing inside each other.
function separate(fighters) {
  const [a, b] = fighters;
  const minGap = (a.def.width + b.def.width) / 2 + 6;
  const gap = b.x - a.x;
  if (Math.abs(gap) < minGap && a.onGround && b.onGround) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    a.x -= dir * push;
    b.x += dir * push;
  }
}

function tryAttack(fighter, intent) {
  if (!intent.light && !intent.heavy) return;
  if (fighter.state !== 'idle' && fighter.state !== 'walk'
    && fighter.state !== 'crouch' && fighter.state !== 'jump') return;
  if (!fighter.onGround) {
    fighter.startAttack('air');
    return;
  }
  if (fighter.crouch) {
    fighter.startAttack('sweep');
    return;
  }
  fighter.startAttack(intent.heavy ? 'cross' : 'jab');
}

function stepFight() {
  const [a, b] = game.fighters;
  game.phaseT++;

  if (game.phase === 'intro') {
    if (game.phaseT === 60) {
      combat.say('FIGHT!', '', 30);
      game.phase = 'fight';
      game.phaseT = 0;
    }
    a.step({ move: 0, awayHeld: false, towardHeld: false, jump: false, crouch: false, light: false, heavy: false });
    b.step({ move: 0, awayHeld: false, towardHeld: false, jump: false, crouch: false, light: false, heavy: false });
    combat.step(game.fighters, 'intro');
    return;
  }

  if (game.phase === 'roundEnd') {
    // The loser lies down; the winner celebrates; the clock waits for the banner.
    a.step({ move: 0, awayHeld: false, towardHeld: false, jump: false, crouch: false, light: false, heavy: false });
    b.step({ move: 0, awayHeld: false, towardHeld: false, jump: false, crouch: false, light: false, heavy: false });
    combat.step(game.fighters, 'roundEnd');
    if (game.phaseT > 130) nextAfterRound();
    return;
  }

  // phase === 'fight'
  const frozen = combat.step(game.fighters, 'fight') === 'frozen';
  if (frozen) return;

  a.face(b);
  b.face(a);
  const intentA = readPlayerIntent(input, KEYS.p1, a.facing);
  const intentB = game.cpu
    ? game.cpu.decide(b, a)
    : readPlayerIntent(input, KEYS.p2, b.facing);

  tryAttack(a, intentA);
  tryAttack(b, intentB);
  a.step(intentA);
  b.step(intentB);

  // Landing cancels an air attack.
  for (const f of [a, b]) {
    if (f.attack && f.attack.move.key === 'air' && f.onGround && f.state === 'attack') {
      f.attack = null;
      f.setState('idle');
      combat.dust(f.x, f.y, 5);
    }
  }

  separate([a, b]);
  combat.resolveHit(a, b);
  combat.resolveHit(b, a);

  for (const ev of combat.events.splice(0)) {
    if (ev.type === 'ko' || ev.type === 'timeup' || ev.type === 'draw') endRound(ev);
  }
}

function stepTitle() {
  if (game.menu.showHelp) {
    if (input.click() || input.hit('KeyH') || input.hit('Escape')) game.menu.showHelp = false;
    return;
  }
  const btns = game.menuButtons;
  if (input.click() && input.inside(btns.vs)) beginSelect(false);
  else if (input.click() && input.inside(btns.cpu)) beginSelect(true);
  else if (input.click() && input.inside(btns.help)) game.menu.showHelp = true;
  else if (input.hit('Digit1')) beginSelect(false);
  else if (input.hit('Digit2')) beginSelect(true);
  else if (input.hit('KeyH')) game.menu.showHelp = true;
}

function beginSelect(vsCPU) {
  game.mode = 'select';
  game.select = { p1: 0, p2: 1, p1Locked: false, p2Locked: false, vsCPU };
  setStatus('Choose your fighter. Player 1 uses A and D, then F to lock in.');
}

function stepSelect() {
  const sel = game.select;
  const cards = game.selectCards;
  // Mouse: clicking a card moves that player's cursor there and locks it in.
  if (input.click()) {
    for (let i = 0; i < cards.length; i++) {
      if (!input.inside(cards[i])) continue;
      if (!sel.p1Locked) { sel.p1 = i; sel.p1Locked = true; }
      else if (!sel.p2Locked) { sel.p2 = i; sel.p2Locked = true; }
    }
  }
  if (!sel.p1Locked) {
    if (input.hit('KeyA')) sel.p1 = (sel.p1 + FIGHTER_ORDER.length - 1) % FIGHTER_ORDER.length;
    if (input.hit('KeyD')) sel.p1 = (sel.p1 + 1) % FIGHTER_ORDER.length;
    if (input.hit('KeyF')) sel.p1Locked = true;
  }
  if (!sel.p2Locked && !sel.vsCPU) {
    if (input.hit('ArrowLeft')) sel.p2 = (sel.p2 + FIGHTER_ORDER.length - 1) % FIGHTER_ORDER.length;
    if (input.hit('ArrowRight')) sel.p2 = (sel.p2 + 1) % FIGHTER_ORDER.length;
    if (input.hit('KeyK')) sel.p2Locked = true;
  }
  // In solo mode the CPU takes whichever fighter P1 did not pick.
  if (sel.vsCPU && sel.p1Locked && !sel.p2Locked) {
    sel.p2 = 1 - sel.p1;
    sel.p2Locked = true;
  }
  if (sel.p1Locked && sel.p2Locked) {
    game.select.confirmT = (game.select.confirmT || 0) + 1;
    if (game.select.confirmT > 45) {
      startMatch(sel.vsCPU, FIGHTER_ORDER[sel.p1], FIGHTER_ORDER[sel.p2]);
    }
  }
}

function stepEnd() {
  const btns = game.endButtons;
  if ((input.click() && input.inside(btns.rematch)) || input.hit('KeyR')) {
    startMatch(game.select.vsCPU, FIGHTER_ORDER[game.select.p1], FIGHTER_ORDER[game.select.p2]);
  } else if ((input.click() && input.inside(btns.title)) || input.hit('KeyT')) {
    game.mode = 'title';
    game.menu.showHelp = false;
    game.fighters[0] = new Fighter(FIGHTERS.kaito, 0, 420);
    game.fighters[1] = new Fighter(FIGHTERS.bruno, 1, 860);
    setStatus('Skyline Showdown. Choose 2 Players or VS CPU.');
  }
}

function step() {
  game.time++;
  if (game.mode === 'title') stepTitle();
  else if (game.mode === 'select') stepSelect();
  else if (game.mode === 'fight') stepFight();
  else if (game.mode === 'end') stepEnd();
  drawFrame(ctx, game, input);
  input.endFrame();
}

// Fixed 60fps steps, driven by requestAnimationFrame.
let last = 0;
let acc = 0;
function loop(ts) {
  if (!last) last = ts;
  acc += Math.min(100, ts - last);
  last = ts;
  let n = 0;
  while (acc >= 1000 / 60 && n < 3) {
    step();
    acc -= 1000 / 60;
    n++;
  }
  if (n === 3) acc = 0;
  requestAnimationFrame(loop);
}

function resize() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

// Deterministic screenshot states: ?shot=title|select|fight|ko&seed=1
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(game, shot, Number(params.get('seed') || 1));
  setStatus(`Skyline Showdown screenshot: ${shot}.`);
}
window.SKYLINE = game;

requestAnimationFrame(loop);
