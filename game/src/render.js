// All drawing: sunset rooftop stage, fighters posed from their state machine,
// HUD (health bars with damage lag, timer, round pips, combos), and the menus.
// Canvas primitives only — no images, no external assets.

import { FIGHTER_ORDER, FIGHTERS, GROUND_Y, STAGE, VIEW_H, VIEW_W } from './config.js';

// ---------- helpers ----------
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 800, font = 'Arial, sans-serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function outlineText(ctx, str, x, y, size, color, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = 'rgba(20,8,40,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// ---------- stage ----------
function drawSkyline(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  g.addColorStop(0, STAGE.skyTop);
  g.addColorStop(0.45, STAGE.skyMid);
  g.addColorStop(0.8, STAGE.skyLow);
  g.addColorStop(1, '#ffb37a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y + 2);

  // Sun, low over the skyline.
  const sunX = 880;
  const sunY = 430;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  glow.addColorStop(0, STAGE.sunCore);
  glow.addColorStop(0.45, STAGE.sunGlow);
  glow.addColorStop(1, 'rgba(255,158,87,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = STAGE.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
  ctx.fill();

  // Far skyline.
  ctx.fillStyle = STAGE.farCity;
  const far = [[0, 470, 90, 142], [95, 500, 70, 112], [170, 440, 110, 172], [285, 505, 60, 107],
    [350, 460, 120, 152], [475, 510, 80, 102], [560, 480, 70, 132], [640, 520, 90, 92],
    [735, 455, 100, 157], [840, 505, 65, 107], [910, 470, 110, 142], [1025, 515, 75, 97],
    [1105, 465, 95, 147], [1205, 505, 75, 107]];
  for (const [x, y, w, h] of far) ctx.fillRect(x, y, w, h);
  // Near skyline, with a few lit windows.
  ctx.fillStyle = STAGE.nearCity;
  const near = [[0, 530, 150, 82], [160, 500, 110, 112], [280, 545, 130, 67], [420, 515, 90, 97],
    [520, 550, 140, 62], [670, 520, 100, 92], [780, 545, 120, 67], [910, 505, 130, 107],
    [1050, 540, 110, 72], [1170, 520, 110, 92]];
  for (const [x, y, w, h] of near) ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,214,140,0.75)';
  for (let i = 0; i < 26; i++) {
    const wx = (i * 137) % 1200 + 20;
    const wy = 520 + ((i * 53) % 70);
    if ((i % 3) !== 0) ctx.fillRect(wx, wy, 5, 7);
  }
  // A couple of birds crossing the dusk.
  ctx.strokeStyle = 'rgba(30,16,50,0.9)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const bx = ((t * 0.7 + i * 330) % 1400) - 60;
    const by = 150 + i * 42 + Math.sin((t + i * 40) * 0.05) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 12, by);
    ctx.quadraticCurveTo(bx - 4, by - 8, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 8, bx + 12, by);
    ctx.stroke();
  }
}

function drawRoof(ctx, t) {
  // Rooftop slab and its front face.
  ctx.fillStyle = STAGE.roofTop;
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.fillStyle = STAGE.roofFace;
  ctx.fillRect(0, GROUND_Y + 58, VIEW_W, VIEW_H - GROUND_Y - 58);
  ctx.fillStyle = STAGE.roofEdge;
  ctx.fillRect(0, GROUND_Y, VIEW_W, 4);
  // Hazard stripe near the left edge of the roof.
  ctx.save();
  ctx.beginPath();
  ctx.rect(40, GROUND_Y + 8, 120, 12);
  ctx.clip();
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? STAGE.stripe : '#222';
    ctx.save();
    ctx.translate(40 + i * 16, GROUND_Y + 8);
    ctx.transform(1, 0, -0.6, 1, 0, 0);
    ctx.fillRect(0, 0, 16, 12);
    ctx.restore();
  }
  ctx.restore();
  // AC unit and antenna on the roof, out of the fighting line.
  ctx.fillStyle = '#5b5470';
  ctx.fillRect(1120, GROUND_Y - 46, 92, 46);
  ctx.fillStyle = '#3d3652';
  ctx.fillRect(1132, GROUND_Y - 38, 68, 6);
  ctx.fillRect(1132, GROUND_Y - 24, 68, 6);
  ctx.strokeStyle = '#241d38';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(90, GROUND_Y);
  ctx.lineTo(90, GROUND_Y - 92);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(90, GROUND_Y - 92);
  ctx.lineTo(138, GROUND_Y - 66);
  ctx.stroke();
  // Blinking beacon on the antenna.
  if (Math.floor(t / 30) % 2 === 0) {
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath();
    ctx.arc(90, GROUND_Y - 96, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Long dusk shadows.
  ctx.fillStyle = 'rgba(20,10,40,0.18)';
  ctx.fillRect(0, GROUND_Y + 4, VIEW_W, 10);
}

// ---------- fighters ----------
function poseFor(f) {
  const h = f.def.height;
  const s = f.state;
  const p = {
    lean: 0, crouchK: 0, bob: 0,
    armF: null, armB: null, legF: null, legB: null,
    headTilt: 0, armRaise: 0,
  };
  const swing = Math.sin(f.walkPhase) * 0.5;
  if (s === 'idle') {
    p.bob = Math.sin(f.stateT * 0.07) * 2;
    p.armF = { dx: 20, dy: 36 };
    p.armB = { dx: -18, dy: 32 };
    p.legF = { dx: 12, dy: 0 };
    p.legB = { dx: -12, dy: 0 };
  } else if (s === 'walk') {
    p.armF = { dx: 18 - swing * 14, dy: 34 };
    p.armB = { dx: -18 + swing * 14, dy: 30 };
    p.legF = { dx: swing * 26, dy: -Math.abs(Math.cos(f.walkPhase)) * 8 };
    p.legB = { dx: -swing * 26, dy: -Math.abs(Math.sin(f.walkPhase)) * 8 };
  } else if (s === 'jump') {
    p.armF = { dx: 18, dy: -18 };
    p.armB = { dx: -16, dy: -12 };
    p.legF = { dx: 16, dy: -26 };
    p.legB = { dx: -10, dy: -30 };
  } else if (s === 'crouch') {
    p.crouchK = 1;
    if (f.blocking) {
      // Crouching guard: forearms up in front, the pose that stops a low sweep.
      p.armF = { dx: 22, dy: -28 };
      p.armB = { dx: 18, dy: -8 };
    } else {
      p.armF = { dx: 18, dy: 8 };
      p.armB = { dx: -14, dy: 6 };
    }
    p.legF = { dx: 26, dy: -6 };
    p.legB = { dx: -22, dy: -4 };
  } else if (s === 'block') {
    p.armF = { dx: 22, dy: -34 };
    p.armB = { dx: 18, dy: -12 };
    p.legF = { dx: 12, dy: 0 };
    p.legB = { dx: -14, dy: 0 };
    p.lean = -0.08;
  } else if (s === 'hitstun') {
    p.lean = -0.22;
    p.headTilt = -0.3;
    p.armF = { dx: 6, dy: -30 };
    p.armB = { dx: -20, dy: -20 };
    p.legF = { dx: 18, dy: -4 };
    p.legB = { dx: -8, dy: 0 };
  } else if (s === 'blockstun') {
    p.lean = -0.12;
    p.armF = { dx: 22, dy: -30 };
    p.armB = { dx: 16, dy: -10 };
    p.legF = { dx: 10, dy: 0 };
    p.legB = { dx: -12, dy: 0 };
  } else if (s === 'win') {
    p.armRaise = 1;
    p.armF = { dx: 6, dy: -58 };
    p.armB = { dx: -16, dy: 20 };
    p.legF = { dx: 14, dy: 0 };
    p.legB = { dx: -14, dy: 0 };
  } else if (s === 'attack' && f.attack) {
    const m = f.attack.move;
    const ph = f.attack.phase;
    const ext = ph === 'active' ? 1 : ph === 'startup' ? 0.35 : 0.55;
    if (m.key === 'jab') {
      p.armF = { dx: 16 + m.reach * 0.62 * ext, dy: -6 - 8 * ext };
      p.armB = { dx: -14, dy: 18 };
      p.legF = { dx: 18, dy: 0 };
      p.legB = { dx: -16, dy: 0 };
      p.lean = 0.1 * ext;
    } else if (m.key === 'cross') {
      p.lean = 0.24 * ext;
      p.armF = { dx: 14 + m.reach * 0.66 * ext, dy: -4 - 6 * ext };
      p.armB = { dx: -20, dy: 4 };
      p.legF = { dx: 24, dy: 0 };
      p.legB = { dx: -20, dy: 0 };
    } else if (m.key === 'sweep') {
      p.crouchK = 0.9;
      p.lean = 0.3;
      p.armF = { dx: 20, dy: 6 };
      p.armB = { dx: -18, dy: 2 };
      p.legF = { dx: 12 + m.reach * 0.6 * ext, dy: -10 };
      p.legB = { dx: -20, dy: -4 };
    } else { // air kick
      p.armF = { dx: 20, dy: -22 };
      p.armB = { dx: -18, dy: -16 };
      p.legF = { dx: 12 + m.reach * 0.6 * ext, dy: -8 };
      p.legB = { dx: -14, dy: -26 };
      p.lean = 0.16;
    }
  }
  return p;
}

function drawFighter(ctx, f, t) {
  const d = f.def;
  const dir = f.facing;
  if (f.state === 'ko') {
    drawKoFighter(ctx, f, t);
    return;
  }
  const p = poseFor(f);
  const h = d.height;
  const squash = 1 - p.crouchK * 0.34;
  const hipY = f.y - h * 0.40 * squash + p.bob;
  const shoulderY = f.y - h * 0.76 * squash + p.bob;
  const headY = f.y - h * 0.90 * squash + p.bob;
  const headR = h * 0.085;
  const wide = d.width / 56; // Bruno draws broader

  ctx.save();
  ctx.translate(f.x, 0);
  ctx.scale(dir, 1);
  ctx.rotate(p.lean);

  // Legs (dark trousers).
  const pants = d.id === 'kaito' ? '#1f2a44' : '#3d2b1f';
  const hipX = 0;
  const footFY = f.y;
  const footBY = f.y;
  limb(ctx, hipX, hipY, p.legF.dx * 0.8, hipY + (footFY - hipY) * 0.82 + p.legF.dy, 11 * wide, pants);
  limb(ctx, hipX, hipY, p.legB.dx * 0.8, hipY + (footBY - hipY) * 0.82 + p.legB.dy, 11 * wide, pants);
  // Feet.
  ctx.fillStyle = '#241d33';
  ctx.beginPath();
  ctx.ellipse(p.legF.dx, footFY - 4, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(p.legB.dx, footBY - 4, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Torso: gi / singlet.
  limb(ctx, hipX, hipY, 0, shoulderY, 30 * wide, d.color);
  // Belt / waistband.
  ctx.strokeStyle = d.dark;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-15 * wide, hipY + 2);
  ctx.lineTo(15 * wide, hipY + 2);
  ctx.stroke();
  if (d.id === 'kaito') {
    // Gi lapel V.
    ctx.strokeStyle = '#e8f6f3';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-8, shoulderY + 6);
    ctx.lineTo(0, shoulderY + 30);
    ctx.lineTo(8, shoulderY + 6);
    ctx.stroke();
  } else {
    // Singlet straps.
    ctx.strokeStyle = d.accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-12 * wide, shoulderY + 4);
    ctx.lineTo(-8 * wide, shoulderY + 26);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(12 * wide, shoulderY + 4);
    ctx.lineTo(8 * wide, shoulderY + 26);
    ctx.stroke();
  }

  // Back arm, then head, then front arm (front arm overlaps the face in a guard).
  limb(ctx, 0, shoulderY + 4, p.armB.dx, shoulderY + 4 + p.armB.dy, 9 * wide, d.skin);
  // Head.
  ctx.fillStyle = d.skin;
  ctx.beginPath();
  ctx.arc(2, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: determined, looking toward the foe.
  ctx.fillStyle = '#1d1428';
  ctx.beginPath();
  ctx.arc(2 + headR * 0.45, headY - 1, 2.2, 0, Math.PI * 2);
  ctx.fill();
  if (d.id === 'kaito') {
    // Topknot + red headband with fluttering tails.
    ctx.fillStyle = '#241d33';
    ctx.beginPath();
    ctx.arc(0, headY - headR - 3, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = d.accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-headR + 1, headY - headR * 0.35);
    ctx.lineTo(headR - 1, headY - headR * 0.35);
    ctx.stroke();
    const flutter = Math.sin(t * 0.15) * 4;
    ctx.strokeStyle = d.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-headR + 2, headY - headR * 0.3);
    ctx.lineTo(-headR - 16, headY - headR * 0.3 + 8 + flutter);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-headR + 2, headY - headR * 0.28);
    ctx.lineTo(-headR - 13, headY + 2 + flutter * 0.5);
    ctx.stroke();
  } else {
    // Bruno: gold sweatband and a thick moustache.
    ctx.strokeStyle = d.accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-headR + 1, headY - headR * 0.4);
    ctx.lineTo(headR - 1, headY - headR * 0.4);
    ctx.stroke();
    ctx.fillStyle = '#2a1a12';
    ctx.beginPath();
    ctx.ellipse(2 + headR * 0.5, headY + headR * 0.42, 7, 3, 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  // Front arm.
  limb(ctx, 0, shoulderY + 4, p.armF.dx, shoulderY + 4 + p.armF.dy, 10 * wide, d.skin);
  // Fist.
  ctx.fillStyle = d.skin;
  ctx.beginPath();
  ctx.arc(p.armF.dx, shoulderY + 4 + p.armF.dy, 7 * wide, 0, Math.PI * 2);
  ctx.fill();
  // Guard shimmer while blocking (standing or crouched).
  if (f.state === 'block' || f.state === 'blockstun' || (f.state === 'crouch' && f.blocking)) {
    ctx.strokeStyle = 'rgba(127,212,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(30, shoulderY - 10, 34, -1.2, 1.2);
    ctx.stroke();
  }
  ctx.restore();

  // Shadow on the roof.
  ctx.fillStyle = 'rgba(15,8,30,0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 6, 42 * wide, 7, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawKoFighter(ctx, f, t) {
  const d = f.def;
  const dir = f.facing;
  ctx.save();
  ctx.translate(f.x, GROUND_Y - 10);
  ctx.scale(dir, 1);
  // Sprawled on the roof: torso horizontal, limbs out, stars circling the head.
  ctx.fillStyle = 'rgba(15,8,30,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 62, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  limb(ctx, -46, 0, 46, -4, 30, d.color);
  limb(ctx, -46, 0, -78, -14, 10, '#3d2b1f');
  limb(ctx, 46, -4, 76, 8, 10, '#3d2b1f');
  limb(ctx, -30, -6, -52, -26, 9, d.skin);
  limb(ctx, 30, -8, 58, -24, 9, d.skin);
  ctx.fillStyle = d.skin;
  ctx.beginPath();
  ctx.arc(58, -8, 15, 0, Math.PI * 2);
  ctx.fill();
  // Dizzy stars, circling on the game's own frame clock so a still frame is fixed.
  ctx.fillStyle = '#ffd166';
  for (let i = 0; i < 3; i++) {
    const a = (t / 18 + i * 2.1) % (Math.PI * 2);
    const sx = 58 + Math.cos(a) * 24;
    const sy = -26 + Math.sin(a) * 7;
    ctx.beginPath();
    ctx.arc(sx, sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- HUD ----------
function healthBar(ctx, x, y, w, pct, lagPct, flip, color) {
  ctx.fillStyle = '#160f26';
  rr(ctx, x - 3, y - 3, w + 6, 26, 5);
  ctx.fill();
  const fill = (v) => (flip ? x + w - w * v : x);
  // Damage lag (white) drains toward the real value.
  ctx.fillStyle = '#f5f0ff';
  ctx.fillRect(fill(lagPct), y, w * lagPct, 20);
  // Live hp.
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, '#ffe066');
  g.addColorStop(0.55, '#ffb703');
  g.addColorStop(1, '#fb8500');
  ctx.fillStyle = g;
  ctx.fillRect(fill(pct), y, w * pct, 20);
  ctx.strokeStyle = '#0e0918';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, 20, 3);
  ctx.stroke();
  // Segment ticks.
  ctx.strokeStyle = 'rgba(14,9,24,0.55)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const tx = x + (w * i) / 4;
    ctx.beginPath();
    ctx.moveTo(tx, y);
    ctx.lineTo(tx, y + 20);
    ctx.stroke();
  }
}

function drawHUD(ctx, game) {
  const [a, b] = game.fighters;
  const barW = 470;
  const barY = 26;
  healthBar(ctx, 60, barY, barW, a.hp / 100, a.hpLag / 100, false, a.def.color);
  healthBar(ctx, VIEW_W - 60 - barW, barY, barW, b.hp / 100, b.hpLag / 100, true, b.def.color);
  // Names + fighter colour chips.
  text(ctx, a.def.name, 62, barY + 40, 20, a.def.color, 'left');
  text(ctx, b.def.name, VIEW_W - 62, barY + 40, 20, b.def.color, 'right');
  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < a.rounds ? a.def.color : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(70 + i * 26, barY + 62, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < b.rounds ? b.def.color : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(VIEW_W - 70 - i * 26, barY + 62, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Timer in the middle.
  ctx.fillStyle = '#160f26';
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 44, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 44, 34, 0, Math.PI * 2);
  ctx.stroke();
  const tcol = game.combat.timeLeft <= 10 ? '#ff5d5d' : '#ffffff';
  text(ctx, String(game.combat.timeLeft), VIEW_W / 2, 45, 30, tcol);
  text(ctx, `ROUND ${game.round}`, VIEW_W / 2, 92, 14, 'rgba(255,255,255,0.75)');
  // Combo readouts under each bar.
  if (a.combo >= 2) outlineText(ctx, `${a.combo} HITS!`, 62, barY + 96, 26, '#ff5d8f', 'left');
  if (b.combo >= 2) outlineText(ctx, `${b.combo} HITS!`, VIEW_W - 62, barY + 96, 26, '#ff5d8f', 'right');
  // Announcements.
  const an = game.combat.announce;
  if (an) {
    const k = Math.min(1, an.t / 10);
    const size = 92 * (0.6 + 0.4 * k);
    const alpha = an.t > an.dur - 18 ? Math.max(0, (an.dur - an.t) / 18) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    outlineText(ctx, an.text, VIEW_W / 2, 300, size, '#ffd166');
    if (an.sub) text(ctx, an.sub, VIEW_W / 2, 352, 22, '#ffffff');
    ctx.restore();
  }
  // Controls hint early in round one.
  if (game.round === 1 && game.phase === 'fight' && game.phaseT < 360) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - game.phaseT / 360);
    text(ctx, 'P1: A/D move · W jump · S crouch · F light · G heavy   |   P2: arrows · K light · L heavy   |   hold AWAY to block', VIEW_W / 2, 690, 15, 'rgba(255,255,255,0.85)');
    ctx.restore();
  }
}

function drawParticles(ctx, combat) {
  for (const p of combat.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const f of combat.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, f.life / 40);
    outlineText(ctx, f.text, f.x, f.y, f.big ? 30 : 22, f.color);
    ctx.restore();
  }
}

// ---------- menus ----------
function menuButton(ctx, rect, label, sub, hovered, accent) {
  ctx.fillStyle = hovered ? accent : 'rgba(22,15,38,0.88)';
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.strokeStyle = hovered ? '#ffffff' : accent;
  ctx.lineWidth = 2;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - (sub ? 10 : 0), 26, hovered ? '#160f26' : '#ffffff');
  if (sub) text(ctx, sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 18, 15, hovered ? '#160f26' : 'rgba(255,255,255,0.75)');
}

export function drawTitle(ctx, game, input) {
  drawSkyline(ctx, game.time);
  // Two fighters facing off in silhouette on the roof, as a living backdrop.
  const [a, b] = game.fighters;
  const ax = 330;
  const bx = 950;
  ctx.save();
  ctx.globalAlpha = 0.9;
  drawFighter(ctx, { ...a, x: ax, y: GROUND_Y, facing: 1, state: 'idle', stateT: game.time, walkPhase: 0, attack: null, def: a.def }, game.time);
  drawFighter(ctx, { ...b, x: bx, y: GROUND_Y, facing: -1, state: 'idle', stateT: game.time + 20, walkPhase: 0, attack: null, def: b.def }, game.time);
  ctx.restore();
  drawRoof(ctx, game.time);
  ctx.fillStyle = 'rgba(16,9,32,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  outlineText(ctx, 'SKYLINE', VIEW_W / 2, 150, 96, '#ffd166');
  outlineText(ctx, 'SHOWDOWN', VIEW_W / 2, 232, 96, '#ff5d8f');
  text(ctx, '— ROOFTOP DUEL —', VIEW_W / 2, 300, 26, '#ffffff');
  text(ctx, 'Two fighters. One rooftop. Best of three rounds.', VIEW_W / 2, 336, 18, 'rgba(255,255,255,0.85)');

  const buttons = game.menuButtons;
  menuButton(ctx, buttons.vs, '2 PLAYERS', 'local versus · P1 vs P2', input.inside(buttons.vs), '#ffd166');
  menuButton(ctx, buttons.cpu, 'VS CPU', 'solo duel · P1 vs the machine', input.inside(buttons.cpu), '#2ec4b6');
  menuButton(ctx, buttons.help, 'HOW TO PLAY', 'controls & moves', input.inside(buttons.help), '#ff5d8f');
  text(ctx, 'or press  1  for 2 Players ·  2  for VS CPU', VIEW_W / 2, 640, 16, 'rgba(255,255,255,0.8)');

  if (game.menu.showHelp) {
    ctx.fillStyle = 'rgba(16,9,32,0.94)';
    rr(ctx, 290, 120, 700, 470, 12);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    rr(ctx, 290, 120, 700, 470, 12);
    ctx.stroke();
    outlineText(ctx, 'HOW TO PLAY', VIEW_W / 2, 160, 32, '#ffd166');
    const rows = [
      ['P1 — Kaito or Bruno', 'A/D move · W jump · S crouch'],
      ['', 'F light jab · G heavy cross'],
      ['P2 — the other fighter', '←/→ move · ↑ jump · ↓ crouch'],
      ['', 'K light jab · L heavy cross'],
      ['Block', 'hold AWAY from your opponent'],
      ['Low sweep', 'crouch + light — block it low!'],
      ['Air kick', 'jump + light in the air'],
      ['Win', 'drain their health, or lead when time runs out'],
      ['', 'first to 2 rounds takes the match'],
    ];
    let y = 205;
    for (const [k, v] of rows) {
      text(ctx, k, 330, y, 17, '#ffd166', 'left');
      text(ctx, v, 640, y, 17, '#ffffff', 'left');
      y += 34;
    }
    text(ctx, 'click anywhere or press H to close', VIEW_W / 2, 556, 15, 'rgba(255,255,255,0.7)');
  }
}

function statBar(ctx, x, y, w, value, max, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  rr(ctx, x, y, w, 12, 6);
  ctx.fill();
  ctx.fillStyle = color;
  rr(ctx, x, y, (w * value) / max, 12, 6);
  ctx.fill();
}

export function drawSelect(ctx, game, input) {
  drawSkyline(ctx, game.time);
  drawRoof(ctx, game.time);
  ctx.fillStyle = 'rgba(16,9,32,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  outlineText(ctx, 'CHOOSE YOUR FIGHTER', VIEW_W / 2, 74, 44, '#ffd166');

  const cards = game.selectCards;
  const sel = game.select;
  FIGHTER_ORDER.forEach((id, i) => {
    const d = FIGHTERS[id];
    const c = cards[i];
    const p1Here = sel.p1 === i;
    const p2Here = sel.p2 === i;
    ctx.fillStyle = input.inside(c) ? 'rgba(38,26,64,0.96)' : 'rgba(22,15,38,0.92)';
    rr(ctx, c.x, c.y, c.w, c.h, 12);
    ctx.fill();
    ctx.strokeStyle = p1Here && p2Here ? '#ffffff' : p1Here ? '#2ec4b6' : p2Here ? '#c1440e' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = p1Here || p2Here ? 4 : 2;
    rr(ctx, c.x, c.y, c.w, c.h, 12);
    ctx.stroke();
    // Portrait: the fighter drawn large on the card.
    const portrait = { ...game.fighters[0], x: c.x + c.w / 2, y: c.y + 208, facing: 1, state: 'idle', stateT: game.time, walkPhase: 0, attack: null, def: d };
    drawFighter(ctx, portrait, game.time);
    text(ctx, d.name, c.x + c.w / 2, c.y + 252, 34, d.color);
    text(ctx, d.title, c.x + c.w / 2, c.y + 282, 16, '#ffd166');
    // Blurb, wrapped to two lines by hand.
    const words = d.blurb.split(' ');
    let line = '';
    let ly = c.y + 312;
    for (const w of words) {
      if ((line + ' ' + w).trim().length > 34) {
        text(ctx, line.trim(), c.x + c.w / 2, ly, 15, 'rgba(255,255,255,0.85)');
        ly += 20;
        line = w;
      } else line += ' ' + w;
    }
    if (line.trim()) text(ctx, line.trim(), c.x + c.w / 2, ly, 15, 'rgba(255,255,255,0.85)');
    // Stat bars.
    const sy = c.y + 392;
    const stats = [['SPD', d.stats.spd], ['POW', d.stats.pow], ['RNG', d.stats.rng]];
    stats.forEach(([label, val], si) => {
      text(ctx, label, c.x + 36, sy + si * 26, 14, '#ffffff', 'left');
      statBar(ctx, c.x + 84, sy + si * 26 - 6, c.w - 120, val, 5, d.color);
    });
    // Player cursors.
    if (p1Here) {
      ctx.fillStyle = '#2ec4b6';
      rr(ctx, c.x + 14, c.y + 14, 52, 30, 6);
      ctx.fill();
      text(ctx, 'P1', c.x + 40, c.y + 30, 18, '#160f26');
      if (sel.p1Locked) text(ctx, 'LOCKED ✓', c.x + c.w - 16, c.y + 30, 16, '#2ec4b6', 'right');
    }
    if (p2Here) {
      ctx.fillStyle = '#c1440e';
      rr(ctx, c.x + c.w - 66, c.y + 14, 52, 30, 6);
      ctx.fill();
      text(ctx, 'P2', c.x + c.w - 40, c.y + 30, 18, '#ffffff');
      if (sel.p2Locked) text(ctx, 'LOCKED ✓', c.x + c.w - 16, c.y + 58, 16, '#c1440e', 'right');
    }
  });

  const hint = game.select.vsCPU
    ? 'P1: A/D choose · F lock in — the CPU picks its fighter'
    : 'P1: A/D choose · F lock in      P2: ←/→ choose · K lock in';
  text(ctx, hint, VIEW_W / 2, 660, 18, '#ffffff');
  if (sel.p1Locked && sel.p2Locked) {
    outlineText(ctx, 'FIGHT!', VIEW_W / 2, 600, 40, '#ffd166');
  }
}

export function drawMatchEnd(ctx, game, input) {
  drawSkyline(ctx, game.time);
  const winner = game.winner;
  const loser = game.fighters.find((f) => f !== winner);
  ctx.save();
  ctx.globalAlpha = 0.9;
  drawFighter(ctx, { ...winner, x: 640, y: GROUND_Y, facing: 1, state: 'win', stateT: game.time, walkPhase: 0, attack: null, def: winner.def }, game.time);
  drawFighter(ctx, { ...loser, x: 950, y: GROUND_Y, facing: -1, state: 'ko', stateT: 0, walkPhase: 0, attack: null, def: loser.def }, game.time);
  ctx.restore();
  drawRoof(ctx, game.time);
  ctx.fillStyle = 'rgba(16,9,32,0.4)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  outlineText(ctx, `${winner.def.name} WINS!`, VIEW_W / 2, 150, 72, winner.def.color);
  text(ctx, `${winner.rounds} — ${loser.rounds} · the rooftop belongs to ${winner.def.name}`, VIEW_W / 2, 210, 20, '#ffffff');
  const buttons = game.endButtons;
  menuButton(ctx, buttons.rematch, 'REMATCH', 'same fighters, fresh rounds', input.inside(buttons.rematch), '#ffd166');
  menuButton(ctx, buttons.title, 'TITLE SCREEN', 'pick new fighters & mode', input.inside(buttons.title), '#2ec4b6');
  text(ctx, 'or press  R  for rematch ·  T  for title', VIEW_W / 2, 640, 16, 'rgba(255,255,255,0.8)');
}

// ---------- frame ----------
export function drawFrame(ctx, game, input) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  // Screen shake: translate the world a little while a heavy hit lands.
  const sh = game.combat.shake;
  const sx = sh > 0 ? (Math.random() - 0.5) * sh : 0;
  const sy = sh > 0 ? (Math.random() - 0.5) * sh : 0;
  ctx.save();
  ctx.translate(sx, sy);
  if (game.mode === 'title') {
    drawTitle(ctx, game, input);
  } else if (game.mode === 'select') {
    drawSelect(ctx, game, input);
  } else if (game.mode === 'end') {
    drawMatchEnd(ctx, game, input);
  } else {
    drawSkyline(ctx, game.time);
    for (const f of game.fighters) drawFighter(ctx, f, game.time);
    drawRoof(ctx, game.time);
    drawParticles(ctx, game.combat);
    drawHUD(ctx, game);
  }
  ctx.restore();
}
