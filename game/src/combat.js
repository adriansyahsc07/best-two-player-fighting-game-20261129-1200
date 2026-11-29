// Combat resolution: hit detection, blocking, chip damage, combos, hitstop, sparks,
// floating damage numbers, round timer and KO. Pure logic — render.js draws the rest.

import { GROUND_Y, ROUND_TIME } from './config.js';

export class Combat {
  constructor() {
    this.particles = []; // hit sparks, dust, KO burst
    this.floaters = []; // floating damage numbers
    this.hitstop = 0; // frames the whole fight freezes
    this.shake = 0; // screen shake magnitude
    this.timeLeft = ROUND_TIME;
    this.timeFrames = 0;
    this.announce = null; // { text, sub, t, dur }
    this.events = []; // plain log the main loop reads (roundEnd, ko, timeUp, draw)
  }

  resetRound() {
    this.particles = [];
    this.floaters = [];
    this.hitstop = 0;
    this.shake = 0;
    this.timeLeft = ROUND_TIME;
    this.timeFrames = 0;
    this.announce = null;
    this.events = [];
  }

  say(text, sub, dur = 75) {
    this.announce = { text, sub: sub || '', t: 0, dur };
  }

  spark(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.4 + Math.random() * 0.6) * speed;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 1,
        life: 14 + Math.floor(Math.random() * 10),
        max: 24,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  dust(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 30,
        y: y - Math.random() * 6,
        vx: (Math.random() - 0.5) * 1.6,
        vy: -Math.random() * 1.2,
        life: 18 + Math.floor(Math.random() * 8),
        max: 26,
        color: '#b9a98f',
        size: 3 + Math.random() * 3,
      });
    }
  }

  floater(x, y, text, color, big) {
    this.floaters.push({ x, y, text, color, life: 40, big: !!big });
  }

  rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  // One attack landing on one defender. Returns 'hit' | 'block' | null.
  resolveHit(attacker, defender) {
    const a = attacker.attack;
    if (!a || a.phase !== 'active' || a.hasHit) return null;
    const box = attacker.attackBox();
    if (!box) return null;
    if (!this.rectsOverlap(box, defender.hurtbox())) return null;
    a.hasHit = true;
    const m = a.move;
    const hx = box.x + (attacker.facing === 1 ? box.w : 0);
    const hy = box.y + box.h / 2;

    const lowUnblocked = m.height === 'low' && !defender.crouch;
    const canBlock = defender.onGround && defender.blocking && !lowUnblocked
      && defender.state !== 'hitstun' && defender.state !== 'blockstun' && defender.state !== 'attack';
    if (canBlock) {
      if (m.chip > 0) {
        defender.hp = Math.max(1, defender.hp - m.chip);
        this.floater(defender.x, defender.y - defender.height - 12, `-${m.chip}`, '#9fd8ff', false);
      }
      defender.setState('blockstun');
      defender.stateT = -m.blockstun; // negative counts up to 0 in main loop
      defender.attack = null;
      this.spark(hx, hy, '#7fd4ff', 8, 5);
      this.hitstop = Math.max(this.hitstop, 2);
      return 'block';
    }

    // Clean hit.
    defender.hp = Math.max(0, defender.hp - m.damage);
    defender.attack = null;
    defender.setState('hitstun');
    defender.stateT = -m.hitstun;
    defender.x += attacker.facing * (m.key === 'cross' ? 10 : 5);
    attacker.combo += 1;
    attacker.comboTimer = 75;
    this.floater(defender.x, defender.y - defender.height - 14, `-${m.damage}`, '#ffd166', m.key === 'cross');
    // The combo count itself is shown persistently under the attacker's health bar,
    // so no second floating copy is drawn here.
    this.spark(hx, hy, m.key === 'cross' ? '#ffd166' : '#ffffff', m.key === 'cross' ? 18 : 12, m.key === 'cross' ? 8 : 6);
    this.hitstop = Math.max(this.hitstop, m.hitstop);
    this.shake = Math.max(this.shake, m.shake);
    if (defender.hp <= 0) this.knockOut(defender, attacker);
    return 'hit';
  }

  knockOut(loser, winner) {
    loser.ko = true;
    loser.setState('ko');
    loser.hp = 0;
    this.shake = 16;
    this.hitstop = 10;
    this.spark(loser.x, loser.y - 80, '#ffd166', 30, 10);
    this.spark(loser.x, loser.y - 40, '#ff5d8f', 20, 8);
    this.say('K.O.!', `${winner.def.name} takes the round`, 110);
    this.events.push({ type: 'ko', winner: winner.side, loser: loser.side });
  }

  // Per-frame update: hitstop freeze, particles, floaters, timer, stun countdowns.
  step(fighters, phase) {
    if (this.hitstop > 0) {
      this.hitstop--;
      return 'frozen';
    }
    if (this.shake > 0) this.shake *= 0.86;
    if (this.shake < 0.4) this.shake = 0;

    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.life--;
    }
    this.particles = this.particles.filter((p) => p.life > 0 && p.y < GROUND_Y + 4);
    for (const f of this.floaters) {
      f.y -= 1.1;
      f.life--;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);

    if (this.announce) {
      this.announce.t++;
      if (this.announce.t >= this.announce.dur) this.announce = null;
    }

    // Stun states release themselves: Fighter.step counts a negative stateT up to
    // zero and returns the fighter to idle, so combat never touches it here.

    // Round clock only ticks while the round is actually being fought.
    if (phase === 'fight') {
      this.timeFrames++;
      if (this.timeFrames >= 60) {
        this.timeFrames = 0;
        this.timeLeft--;
        if (this.timeLeft <= 0) {
          this.timeLeft = 0;
          const [a, b] = fighters;
          if (a.hp === b.hp) {
            this.say('TIME UP', 'DRAW — no one takes the round', 110);
            this.events.push({ type: 'draw' });
          } else {
            const winner = a.hp > b.hp ? a : b;
            this.say('TIME UP', `${winner.def.name} takes the round`, 110);
            this.events.push({ type: 'timeup', winner: winner.side });
          }
        }
      }
    }
    return 'live';
  }
}
