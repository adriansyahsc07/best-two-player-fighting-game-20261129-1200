// Fighter entity: position, physics, and the state machine that drives every pose.
// States: idle, walk, jump, crouch, attack, block, blockstun, hitstun, ko, win.

import { ARENA_LEFT, ARENA_RIGHT, GROUND_Y, moveStats } from './config.js';

const GRAVITY = 0.85;

export class Fighter {
  constructor(def, side, x) {
    this.def = def;
    this.side = side; // 0 = left player, 1 = right player
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = side === 0 ? 1 : -1;
    this.hp = 100;
    this.hpLag = 100; // white damage-lag bar chases hp
    this.rounds = 0;
    this.state = 'idle';
    this.stateT = 0; // frames spent in this state
    this.walkPhase = 0;
    this.crouch = false;
    this.attack = null; // { move, phase, t, hasHit }
    this.combo = 0; // hits landed in the current combo
    this.comboTimer = 0;
    this.blocking = false;
    this.ko = false;
    this.wonPose = false;
  }

  get onGround() { return this.y >= GROUND_Y; }
  get height() { return this.crouch ? this.def.height * 0.62 : this.def.height; }
  get halfW() { return this.def.width / 2; }

  setState(next) {
    if (this.state === next) return;
    this.state = next;
    this.stateT = 0;
  }

  // Hurtbox in world coordinates (the box attacks must overlap).
  hurtbox() {
    return {
      x: this.x - this.halfW,
      y: this.y - this.height,
      w: this.def.width,
      h: this.height,
    };
  }

  // The active attack's hitbox, or null when no attack is in its active frames.
  attackBox() {
    if (!this.attack || this.attack.phase !== 'active') return null;
    const m = this.attack.move;
    const reach = m.reach;
    const front = this.x + this.facing * this.halfW;
    // A mid attack travels at gut height, so it still reaches a crouching foe;
    // only a low sweep rides along the floor.
    const top = m.height === 'low' ? this.y - 34 : this.y - this.height * 0.62;
    const h = m.height === 'low' ? 34 : 56;
    return {
      x: this.facing === 1 ? front : front - reach,
      y: top,
      w: reach,
      h,
    };
  }

  startAttack(moveKey) {
    const move = moveStats(this.def, moveKey);
    this.attack = { move, phase: 'startup', t: 0, hasHit: false };
    this.setState('attack');
  }

  // Advance one frame of the fighter's own state (not combat resolution).
  step(intent) {
    this.stateT++;
    // The combo clock and the damage-lag bar run in every state, attacks included.
    if (this.comboTimer > 0) {
      this.comboTimer--;
      if (this.comboTimer === 0) this.combo = 0;
    }
    if (this.hpLag > this.hp) this.hpLag = Math.max(this.hp, this.hpLag - 0.45);

    if (this.state === 'ko' || this.state === 'win') {
      this.vx = 0;
      return;
    }
    if (this.state === 'hitstun' || this.state === 'blockstun') {
      // stateT counts up from a negative value (set by combat.js); at zero the stun ends.
      if (this.stateT >= 0) this.setState('idle');
      return;
    }
    if (this.state === 'attack') {
      const a = this.attack;
      a.t++;
      if (a.phase === 'startup' && a.t >= a.move.startup) {
        a.phase = 'active';
        a.t = 0;
      } else if (a.phase === 'active' && a.t >= a.move.active) {
        a.phase = 'recovery';
        a.t = 0;
      } else if (a.phase === 'recovery' && a.t >= a.move.recovery) {
        this.attack = null;
        this.setState(this.crouch ? 'crouch' : 'idle');
      }
      // An air attack keeps falling (and drifting forward) while it plays out.
      if (!this.onGround) {
        this.vy += GRAVITY;
        this.y += this.vy;
        this.x += this.facing * 1.2;
        if (this.y >= GROUND_Y) {
          this.y = GROUND_Y;
          this.vy = 0;
        }
        if (this.x < ARENA_LEFT + this.halfW) this.x = ARENA_LEFT + this.halfW;
        if (this.x > ARENA_RIGHT - this.halfW) this.x = ARENA_RIGHT - this.halfW;
      }
      return;
    }

    // Blocking is a stance, not a state: holding away from the foe guards, standing
    // or crouched — a low sweep is only stopped by a crouching guard.
    this.blocking = this.onGround && intent.awayHeld;
    this.crouch = this.onGround && intent.crouch;

    if (intent.jump && this.onGround) {
      this.vy = -this.def.jumpV;
      this.y -= 1;
      this.setState('jump');
    } else if (this.blocking && !this.crouch) {
      this.setState('block');
    } else if (!this.onGround) {
      this.setState('jump');
    } else if (this.crouch) {
      this.setState('crouch');
    } else if (intent.move !== 0) {
      this.setState('walk');
      this.walkPhase += 0.22;
      // intent.move is +1 toward the foe, -1 away: facing turns it into world motion.
      this.x += intent.move * this.facing * this.def.walk;
    } else {
      this.setState('idle');
    }

    // Gravity and floor.
    if (!this.onGround || this.vy < 0) {
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        if (this.state === 'jump') this.setState(this.crouch ? 'crouch' : 'idle');
      }
    }

    // Arena walls.
    if (this.x < ARENA_LEFT + this.halfW) this.x = ARENA_LEFT + this.halfW;
    if (this.x > ARENA_RIGHT - this.halfW) this.x = ARENA_RIGHT - this.halfW;
  }

  // Face the opponent; called every frame while the round is live.
  face(opponent) {
    if (this.state === 'ko' || this.state === 'win') return;
    this.facing = opponent.x >= this.x ? 1 : -1;
  }

  resetForRound(x) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.hp = 100;
    this.hpLag = 100;
    this.attack = null;
    this.combo = 0;
    this.comboTimer = 0;
    this.ko = false;
    this.wonPose = false;
    this.crouch = false;
    this.blocking = false;
    this.setState('idle');
  }
}
