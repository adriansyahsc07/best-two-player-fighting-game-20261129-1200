// CPU opponent: a small state machine that approaches, retreats, guards, leaps in,
// and blocks on reaction when it sees the opponent wind up an attack.

import { mulberry32 } from './config.js';

export class CPU {
  constructor(seed = 20261129) {
    this.rng = mulberry32(seed);
    this.intent = 'approach';
    this.thinkIn = 0; // frames until the next decision
    this.jumpQueued = false;
    this.lightQueued = false;
    this.heavyQueued = false;
    this.blockHold = 0; // frames left holding away (a reaction block)
  }

  decide(me, foe) {
    const dist = Math.abs(foe.x - me.x);
    const r = this.rng;
    const foeWindingUp = foe.attack && foe.attack.phase === 'startup';
    const foeAttacking = !!foe.attack;

    // Reaction block: a winding-up heavy is the easiest tell to answer.
    if (foeWindingUp && foe.attack.move.key === 'cross' && r() < 0.6) {
      this.blockHold = 14 + Math.floor(r() * 10);
    } else if (foeWindingUp && r() < 0.35) {
      this.blockHold = 10;
    }

    if (this.thinkIn > 0) {
      this.thinkIn--;
      return this.currentIntent(me, foe);
    }
    // Fresh decision every 10–26 frames.
    this.thinkIn = 10 + Math.floor(r() * 16);

    if (dist > 340) {
      this.intent = r() < 0.72 ? 'approach' : (r() < 0.5 ? 'leap' : 'guard');
    } else if (dist > 130) {
      const roll = r();
      this.intent = roll < 0.55 ? 'approach' : roll < 0.7 ? 'guard' : roll < 0.88 ? 'strike' : 'retreat';
    } else {
      const roll = r();
      if (roll < 0.42) this.intent = 'strike';
      else if (roll < 0.58) this.intent = 'guard';
      else if (roll < 0.78) this.intent = 'retreat';
      else this.intent = 'leap';
    }
    // Never leap straight into an active attack.
    if (this.intent === 'leap' && foeAttacking && r() < 0.7) this.intent = 'guard';
    return this.currentIntent(me, foe);
  }

  currentIntent(me, foe) {
    const dist = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 1 : -1; // in world space, before facing is applied
    const facing = me.facing;
    const towardKey = toward === facing ? 1 : -1; // +1 means "toward" in readPlayerIntent terms
    const intent = {
      move: 0,
      awayHeld: false,
      towardHeld: false,
      jump: false,
      crouch: false,
      light: false,
      heavy: false,
    };
    if (this.blockHold > 0) {
      this.blockHold--;
      intent.awayHeld = true;
      intent.move = -1;
      return intent;
    }
    switch (this.intent) {
      case 'approach':
        intent.move = towardKey;
        intent.towardHeld = true;
        break;
      case 'retreat':
        intent.move = -towardKey;
        intent.awayHeld = true;
        break;
      case 'guard':
        intent.awayHeld = true;
        intent.move = -1;
        break;
      case 'leap': {
        intent.jump = true;
        intent.move = towardKey;
        intent.towardHeld = true;
        if (me.onGround === false && this.rng() < 0.5) intent.light = true;
        break;
      }
      case 'strike': {
        if (dist < 200) {
          const roll = this.rng();
          if (roll < 0.5) intent.light = true;
          else if (roll < 0.82) intent.heavy = true;
          else { intent.crouch = true; intent.light = true; }
        } else {
          intent.move = towardKey;
          intent.towardHeld = true;
        }
        break;
      }
      default:
        break;
    }
    return intent;
  }
}
