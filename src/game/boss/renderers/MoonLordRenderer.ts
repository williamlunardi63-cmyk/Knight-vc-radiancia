import { drawAdditiveGlow, isLowFxMode } from '../../graphics/GlowCache';
import type { MoonLordAI } from '../MoonLordAI';

const FOREHEAD_EYE_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-25, -22],
  [25, -22],
  [-15, -36],
  [15, -36]
];

export function renderMoonLordBoss(
  ctx: CanvasRenderingContext2D,
  boss: MoonLordAI,
  camY: number = 0
): void {
  if (boss.isDefeated && boss.stateTimer > 3.0) return;

  const chargeJitterX = boss.isChargingDeathray ? Math.sin(boss.floatTimer * 52) * 3 : 0;
  const chargeJitterY = boss.isChargingDeathray ? Math.cos(boss.floatTimer * 44) * 2.5 : 0;
  const drawX = boss.x + chargeJitterX;
  const drawY = boss.y - camY + chargeJitterY;
  const lowFx = isLowFxMode();
  const isFlash = boss.whiteFlashTimer > 0;
  const ribBreath = Math.sin(boss.floatTimer * 1.4) * 3.5;

  ctx.save();

  // 1. Cosmic Cyan Ambient Aura around Moon Lord
  if (!lowFx) {
    drawAdditiveGlow(ctx, drawX, drawY, 225, '#00f5d4', 0.3);
  }

  // 2. Main Humanoid Torso (Layered Alien Bone & Sea-Worn Carapace - zero gradient allocations)
  ctx.fillStyle = isFlash ? '#ffffff' : '#5b6652';
  ctx.strokeStyle = isFlash ? '#ffffff' : '#263022';
  ctx.lineWidth = 3;

  ctx.beginPath();
  ctx.moveTo(drawX - 110, drawY - 40);
  ctx.lineTo(drawX + 110, drawY - 40);
  ctx.lineTo(drawX + 80, drawY + 110);
  ctx.lineTo(drawX - 80, drawY + 110);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!isFlash) {
    // Upper carapace plate & deep lower waist shadow
    ctx.fillStyle = '#7c8770';
    ctx.beginPath();
    ctx.moveTo(drawX - 104, drawY - 37);
    ctx.lineTo(drawX + 104, drawY - 37);
    ctx.lineTo(drawX + 90, drawY + 15);
    ctx.lineTo(drawX - 90, drawY + 15);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2f3829';
    ctx.beginPath();
    ctx.moveTo(drawX - 86, drawY + 62);
    ctx.lineTo(drawX + 86, drawY + 62);
    ctx.lineTo(drawX + 77, drawY + 107);
    ctx.lineTo(drawX - 77, drawY + 107);
    ctx.closePath();
    ctx.fill();

    // Pectoral relief contours
    ctx.fillStyle = '#8b977e';
    ctx.beginPath();
    ctx.ellipse(drawX - 45, drawY - 10, 35, 25, 0.2, 0, Math.PI * 2);
    ctx.ellipse(drawX + 45, drawY - 10, 35, 25, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing bioluminescent cosmic veins
    const veinAlpha = 0.35 + Math.sin(boss.floatTimer * 2.8) * 0.22;
    ctx.strokeStyle = `rgba(0, 245, 212, ${veinAlpha})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(drawX - 85, drawY - 28);
    ctx.quadraticCurveTo(drawX - 58, drawY + 5, drawX - 40, drawY + 42);
    ctx.moveTo(drawX + 85, drawY - 28);
    ctx.quadraticCurveTo(drawX + 58, drawY + 5, drawX + 40, drawY + 42);
    ctx.stroke();
  }

  // 3. Exposed Breathing Ribcage & Heart Core
  ctx.strokeStyle = isFlash ? '#ffffff' : '#aebba0';
  ctx.lineWidth = 4.5;
  for (let i = 0; i < 4; i++) {
    const ribY = drawY + i * 22;
    const expand = ribBreath * (1 - i * 0.14);
    ctx.beginPath();
    ctx.moveTo(drawX - 70 + i * 4 - expand, ribY);
    ctx.quadraticCurveTo(drawX - 20, ribY + 10, drawX - (boss.chestCore.isOpen ? 36 : 5), ribY + 15);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(drawX + 70 - i * 4 + expand, ribY);
    ctx.quadraticCurveTo(drawX + 20, ribY + 10, drawX + (boss.chestCore.isOpen ? 36 : 5), ribY + 15);
    ctx.stroke();
  }

  // Chest Core (Heart of Cthulhu)
  const coreY = drawY + 35;
  if (!lowFx) {
    drawAdditiveGlow(
      ctx,
      drawX,
      coreY,
      boss.chestCore.isOpen ? 68 : 34,
      '#00f5d4',
      boss.chestCore.isOpen ? 0.72 : 0.35
    );
  }
  ctx.fillStyle = boss.chestCore.isOpen ? '#00f5d4' : '#14453d';
  ctx.beginPath();
  ctx.ellipse(drawX, coreY, 24, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f2b26';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (boss.chestCore.isOpen) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(drawX, coreY, 10 + Math.sin(boss.floatTimer * 3) * 3, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting core runes in Phase 2
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(drawX, coreY, 34 + Math.sin(boss.floatTimer * 4) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 4. Head & Cosmic Neural Brain
  const headY = drawY - 75;

  // Exposed alien brain (layered flat shades)
  ctx.fillStyle = isFlash ? '#ffffff' : '#0f766e';
  ctx.beginPath();
  ctx.ellipse(drawX, headY - 45, 38, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!isFlash) {
    ctx.fillStyle = '#02c39a';
    ctx.beginPath();
    ctx.ellipse(drawX - 3, headY - 47, 29, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5eead4';
    ctx.beginPath();
    ctx.ellipse(drawX - 8, headY - 51, 15, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#00f5d4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(drawX, headY - 45, 38, 26, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Skull Fins & Crown
  ctx.fillStyle = isFlash ? '#ffffff' : '#6b7562';
  ctx.strokeStyle = '#263022';
  ctx.beginPath();
  ctx.moveTo(drawX - 55, headY - 20);
  ctx.lineTo(drawX - 45, headY - 65);
  ctx.lineTo(drawX - 25, headY - 35);
  ctx.lineTo(drawX, headY - 70);
  ctx.lineTo(drawX + 25, headY - 35);
  ctx.lineTo(drawX + 45, headY - 65);
  ctx.lineTo(drawX + 55, headY - 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sculpted Face Carapace (layered tone + highlight dome)
  ctx.fillStyle = isFlash ? '#ffffff' : '#3c4535';
  ctx.beginPath();
  ctx.ellipse(drawX, headY, 44, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#263022';
  ctx.stroke();

  if (!isFlash) {
    ctx.fillStyle = '#6b7562';
    ctx.beginPath();
    ctx.ellipse(drawX - 2, headY - 4, 38, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8f9b81';
    ctx.beginPath();
    ctx.ellipse(drawX - 8, headY - 12, 24, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4 Small Forehead Eyes (zero per-frame array allocations, batched draws)
  ctx.fillStyle = '#00f5d4';
  ctx.beginPath();
  for (let i = 0; i < FOREHEAD_EYE_OFFSETS.length; i++) {
    const ex = drawX + FOREHEAD_EYE_OFFSETS[i][0];
    const ey = headY + FOREHEAD_EYE_OFFSETS[i][1];
    ctx.moveTo(ex + 5, ey);
    ctx.arc(ex, ey, 5, 0, Math.PI * 2);
  }
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < FOREHEAD_EYE_OFFSETS.length; i++) {
    const ex = drawX + FOREHEAD_EYE_OFFSETS[i][0] - 1.5;
    const ey = headY + FOREHEAD_EYE_OFFSETS[i][1] - 1.5;
    ctx.moveTo(ex + 1.8, ey);
    ctx.arc(ex, ey, 1.8, 0, Math.PI * 2);
  }
  ctx.fill();

  // Central Forehead Eye (with eyelid slit / aperture)
  if (boss.headEye.isDestroyed) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(drawX, headY - 8, 22, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    ctx.fillStyle = boss.headEye.isOpen ? '#0f2b26' : '#3c4535';
    ctx.beginPath();
    ctx.ellipse(drawX, headY - 8, 22, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    if (boss.headEye.isOpen) {
      const pupilDx = Math.cos(boss.headEye.aimAngle) * 6;
      const pupilDy = Math.sin(boss.headEye.aimAngle) * 4;
      if (!lowFx) {
        drawAdditiveGlow(ctx, drawX + pupilDx, headY - 8 + pupilDy, 26, '#00f5d4', 0.55);
      }
      ctx.fillStyle = '#00f5d4';
      ctx.beginPath();
      ctx.ellipse(drawX + pupilDx, headY - 8 + pupilDy, 12, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(drawX + pupilDx - 2, headY - 10 + pupilDy, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(0, 245, 212, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(drawX - 18, headY - 8);
      ctx.lineTo(drawX + 18, headY - 8);
      ctx.stroke();
    }
  }

  // 5. Animated Mouth Tentacles
  const tentacleSpeed = boss.isChargingDeathray ? 7 : 2;
  const tentacleAmp = boss.isChargingDeathray ? 22 : 10;
  ctx.lineWidth = 4.2;
  for (let i = 0; i < 6; i++) {
    const offsetX = (i - 2.5) * 14;
    const wave = Math.sin(boss.floatTimer * tentacleSpeed + i) * tentacleAmp;
    ctx.strokeStyle = '#2ec4b6';
    ctx.beginPath();
    ctx.moveTo(drawX + offsetX, headY + 30);
    ctx.quadraticCurveTo(
      drawX + offsetX + wave,
      headY + 65,
      drawX + offsetX + wave * 1.4,
      headY + 100
    );
    ctx.stroke();

    ctx.fillStyle = '#00f5d4';
    ctx.beginPath();
    ctx.arc(drawX + offsetX + wave * 1.4, headY + 100, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Articulated Left & Right Hands (with player-tracking pupils!)
  drawMoonLordHand(ctx, boss.leftHand.x, boss.leftHand.y - camY, true, boss.leftHand.isDestroyed, boss.leftHandGlow, boss.leftPalmAimAngle, isFlash, lowFx);
  drawMoonLordHand(ctx, boss.rightHand.x, boss.rightHand.y - camY, false, boss.rightHand.isDestroyed, boss.rightHandGlow, boss.rightPalmAimAngle, isFlash, lowFx);

  // 7. Deathray Charging Vortex & Telegraph Line
  if (boss.isChargingDeathray && !boss.headEye.isDestroyed) {
    ctx.save();
    const chargeProgress = Math.max(0, Math.min(1, 1 - boss.deathrayTelegraphTimer / 0.75));
    const eyeY = headY - 8;

    if (!lowFx) {
      drawAdditiveGlow(ctx, drawX, eyeY, 55 + chargeProgress * 45, '#00f5d4', 0.6 * chargeProgress);
    }

    const ringRadius = 20 + chargeProgress * 45;
    ctx.strokeStyle = `rgba(0, 245, 212, ${0.65 + Math.sin(boss.floatTimer * 15) * 0.3})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(drawX, eyeY, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    const numSpokes = 8;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.85 * chargeProgress})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < numSpokes; i++) {
      const spokeAngle = (i / numSpokes) * Math.PI * 2 + boss.floatTimer * 6;
      const c = Math.cos(spokeAngle), s = Math.sin(spokeAngle);
      ctx.moveTo(drawX + c * 12, eyeY + s * 12);
      ctx.lineTo(drawX + c * (ringRadius + 10), eyeY + s * (ringRadius + 10));
    }
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(drawX, eyeY, 8 + chargeProgress * 10, 0, Math.PI * 2);
    ctx.fill();

    // Telegraph Aim Laser (zero setLineDash)
    const aimEndX = drawX + Math.cos(boss.deathrayTargetAngle) * 1500;
    const aimEndY = eyeY + Math.sin(boss.deathrayTargetAngle) * 1500;
    ctx.strokeStyle = `rgba(0, 245, 212, ${0.38 + Math.sin(boss.floatTimer * 12) * 0.25})`;
    ctx.lineWidth = 5 + chargeProgress * 8;
    ctx.beginPath();
    ctx.moveTo(drawX, eyeY);
    ctx.lineTo(aimEndX, aimEndY);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${0.65 * chargeProgress + 0.25})`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // 8. Hand Shockwaves
  for (let i = 0; i < boss.handShockwaves.length; i++) {
    const sw = boss.handShockwaves[i];
    const sy = sw.y - camY;
    if (!lowFx) {
      drawAdditiveGlow(ctx, sw.x, sy, sw.radius + 14, sw.color, sw.alpha * 0.3);
    }
    ctx.save();
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = sw.alpha;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sw.x, sy, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 9. Moon Bite Tentacle / Hook Tongue
  if (boss.moonBiteTongue.active) {
    const tongueStartX = drawX;
    const tongueStartY = drawY + 25;
    const prog = boss.moonBiteTongue.isLatched ? 1 : Math.min(1, boss.moonBiteTongue.progress);
    const curTargetX = tongueStartX + (boss.moonBiteTongue.targetX - tongueStartX) * prog;
    const curTargetY = tongueStartY + (boss.moonBiteTongue.targetY - camY - tongueStartY) * prog;

    ctx.save();
    const ctrlX = (tongueStartX + curTargetX) / 2 + Math.sin(boss.floatTimer * (boss.moonBiteTongue.isLatched ? 18 : 10)) * (boss.moonBiteTongue.isLatched ? 10 : 20);
    const ctrlY = (tongueStartY + curTargetY) / 2 - (boss.moonBiteTongue.isLatched ? 12 : 30);
    ctx.strokeStyle = boss.moonBiteTongue.isLatched ? '#00f5d4' : '#22c55e';
    ctx.lineWidth = boss.moonBiteTongue.isLatched ? 7 : 5;
    ctx.beginPath();
    ctx.moveTo(tongueStartX, tongueStartY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, curTargetX, curTargetY);
    ctx.stroke();

    if (boss.moonBiteTongue.isLatched) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    if (!lowFx) {
      drawAdditiveGlow(ctx, curTargetX, curTargetY, boss.moonBiteTongue.isLatched ? 34 : 20, '#00f5d4', boss.moonBiteTongue.isLatched ? 0.85 : 0.6);
    }
    ctx.fillStyle = boss.moonBiteTongue.isLatched ? '#f0fdfa' : '#00f5d4';
    ctx.beginPath();
    ctx.arc(curTargetX, curTargetY, boss.moonBiteTongue.isLatched ? 9 : 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 10. True Eyes of Cthulhu
  for (let i = 0; i < boss.trueEyes.length; i++) {
    boss.trueEyes[i].draw(ctx, camY);
  }

  // 11. Projectiles, Moon Leech Clots, Phantasmal Eyes & Particles
  for (let i = 0; i < boss.moonLeechClots.length; i++) {
    boss.moonLeechClots[i].draw(ctx, camY);
  }
  for (let i = 0; i < boss.phantasmalEyes.length; i++) {
    boss.phantasmalEyes[i].draw(ctx, camY);
  }
  for (let i = 0; i < boss.orbs.length; i++) {
    boss.orbs[i].draw(ctx, camY);
  }
  for (let i = 0; i < boss.beams.length; i++) {
    boss.beams[i].draw(ctx, camY);
  }
  for (let i = 0; i < boss.radialSwords.length; i++) {
    boss.radialSwords[i].draw(ctx, camY);
  }
  for (let i = 0; i < boss.particles.length; i++) {
    const p = boss.particles[i];
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life / (p.maxLife || 1));
    ctx.beginPath();
    ctx.arc(p.x, p.y - camY, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}

function drawMoonLordHand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  isLeft: boolean,
  isDestroyed: boolean,
  glowAmount: number,
  aimAngle: number,
  isFlash: boolean,
  lowFx: boolean
): void {
  ctx.save();

  ctx.fillStyle = isFlash ? '#ffffff' : '#343e2d';
  ctx.strokeStyle = '#263022';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y, 32, 42, isLeft ? -0.2 : 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!isFlash) {
    ctx.fillStyle = '#6b7562';
    ctx.beginPath();
    ctx.ellipse(x - 2, y - 3, 26, 35, isLeft ? -0.2 : 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#818c74';
    ctx.beginPath();
    ctx.ellipse(x - 5, y - 8, 16, 22, isLeft ? -0.2 : 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (glowAmount > 0 && !isDestroyed) {
    if (!lowFx) {
      drawAdditiveGlow(ctx, x, y, 36 + glowAmount * 20, '#00f5d4', glowAmount * 0.65);
    }
    ctx.strokeStyle = `rgba(0, 245, 212, ${glowAmount})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(x, y, 22 + glowAmount * 12, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Clawed fingers
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const fingerAngle = (i - 2) * 0.25 + (isLeft ? -0.2 : 0.2);
    const fx = x + Math.sin(fingerAngle) * 30;
    const fy = y - Math.cos(fingerAngle) * 45;
    ctx.beginPath();
    ctx.moveTo(x + (i - 2) * 8, y - 10);
    ctx.lineTo(fx, fy);
    ctx.lineWidth = 6;
    ctx.strokeStyle = isFlash ? '#ffffff' : '#7c8770';
    ctx.stroke();
  }

  // Palm Eye
  if (isDestroyed) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(x, y, 18, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#0f2b26';
    ctx.beginPath();
    ctx.ellipse(x, y, 18, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    const pdx = Math.cos(aimAngle) * 5;
    const pdy = Math.sin(aimAngle) * 3;
    if (!lowFx) {
      drawAdditiveGlow(ctx, x + pdx, y + pdy, 22, '#00f5d4', 0.45);
    }

    ctx.fillStyle = '#00f5d4';
    ctx.beginPath();
    ctx.arc(x + pdx, y + pdy, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + pdx - 1.5, y + pdy - 1.5, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

