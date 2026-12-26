import { GAME_WIDTH, GAME_HEIGHT } from '../../constants';
import { BossAttackType, BossPhase } from '../types';
import { drawAdditiveGlow, isLowFxMode } from '../../graphics/GlowCache';
import type { AbsoluteKnightAI } from '../AbsoluteKnightAI';

export function renderAbsoluteKnightBoss(
  ctx: CanvasRenderingContext2D,
  boss: AbsoluteKnightAI,
  camY: number = 0
): void {
  const drawX = boss.x;
  const drawY = boss.y - camY;
  const lowFx = isLowFxMode();

  // 1. Projectiles & Dust Particles
  for (let i = 0; i < boss.groundWaves.length; i++) boss.groundWaves[i].draw(ctx, camY);
  for (let i = 0; i < boss.spearRains.length; i++) boss.spearRains[i].draw(ctx, camY);
  for (let i = 0; i < boss.blackSpheres.length; i++) boss.blackSpheres[i].draw(ctx, camY);
  for (let i = 0; i < boss.voidShards.length; i++) boss.voidShards[i].draw(ctx, camY);
  for (let i = 0; i < boss.particles.length; i++) boss.particles[i].draw(ctx);

  // 2. Pure Visual Attack Telegraphs
  if (boss.telegraphTimer > 0 && boss.currentAttack !== BossAttackType.IDLE) {
    renderKnightTelegraph(ctx, boss, camY, lowFx);
  }

  // 3. Afterimages
  for (const ghost of boss.afterimages) {
    ctx.save();
    ctx.globalAlpha = ghost.alpha * 0.45;
    ctx.translate(ghost.x, ghost.y - camY);
    ctx.scale(ghost.facing, 1);

    ctx.fillStyle = ghost.isShadow ? '#020617' : '#475569';
    ctx.beginPath();
    ctx.ellipse(0, -65, 20, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-12, -85);
    ctx.quadraticCurveTo(-25, -105, -20, -120);
    ctx.quadraticCurveTo(-10, -100, -3, -90);
    ctx.moveTo(12, -85);
    ctx.quadraticCurveTo(25, -105, 20, -120);
    ctx.quadraticCurveTo(10, -100, 3, -90);
    ctx.fill();
    ctx.restore();
  }

  // 4. Slash Hitbox Crescent Arcs
  if (boss.slashHitbox.active) {
    renderKnightSlashArc(ctx, boss, camY, lowFx);
  }

  ctx.save();
  ctx.globalAlpha = boss.teleportAlpha;
  ctx.translate(drawX, drawY);

  // Phase 2 / 3 Transformation Burst
  if (boss.isPhase2Transforming || boss.isPhase3Transforming) {
    const burstColor = boss.isPhase3Transforming ? '#fde047' : '#f97316';
    if (!lowFx) drawAdditiveGlow(ctx, 0, -boss.height / 2, boss.isPhase3Transforming ? 150 : 120, burstColor, 0.72);
    ctx.strokeStyle = burstColor;
    ctx.lineWidth = 4 + Math.sin(boss.stateTimer * 20) * 2;
    ctx.beginPath();
    ctx.arc(0, -boss.height / 2, 95 + Math.sin(boss.stateTimer * 30) * 16, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = ((Math.PI * 2) / 8) * i + boss.wingAngle;
      ctx.moveTo(Math.cos(a) * 48, -boss.height / 2 + Math.sin(a) * 48);
      ctx.lineTo(Math.cos(a) * 155, -boss.height / 2 + Math.sin(a) * 155);
    }
    ctx.stroke();
  }

  // Parry Guard Barrier
  if (boss.isParryable) {
    ctx.save();
    if (!lowFx) drawAdditiveGlow(ctx, 0, -boss.height / 2, 85, '#facc15', 0.5);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3.5;

    const shieldPulse = Math.sin(boss.stateTimer * 25) * 6;
    ctx.beginPath();
    ctx.arc(0, -boss.height / 2, 60 + shieldPulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(boss.stateTimer * 4);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(0, -50);
      ctx.lineTo(0, -65);
      ctx.stroke();
      ctx.rotate(Math.PI / 2);
    }
    ctx.restore();
  }

  const isPhase2 = boss.phase === BossPhase.PHASE_2;
  const isPhase3 = boss.phase === BossPhase.PHASE_3;
  const accentColor = isPhase3 ? '#fde047' : isPhase2 ? '#f97316' : '#fb923c';

  // Phase 2 (1 grand pair) & Phase 3 (3 soaring radiant-void pairs) Wings
  if (boss.hasUnlockedWings) {
    ctx.save();
    const wingFlap = !boss.isGrounded
      ? Math.sin(boss.stateTimer * (isPhase3 ? 13 : 9.5)) * 0.42
      : Math.sin(boss.stateTimer * 3.5) * 0.12;
    const wingCount = isPhase3 ? 3 : 1;

    for (let w = 0; w < wingCount; w++) {
      const wingOffsetAngle = (w - (wingCount - 1) / 2) * 0.36;
      const scaleW = isPhase3 ? 1.15 - w * 0.1 : 1.02;
      ctx.save();
      ctx.translate(-16, -68);
      ctx.rotate(-0.46 + wingFlap + wingOffsetAngle);
      ctx.scale(scaleW, scaleW);
      drawKnightVoidWing(ctx, -1, isPhase3);
      ctx.restore();

      ctx.save();
      ctx.translate(16, -68);
      ctx.rotate(0.46 - wingFlap - wingOffsetAngle);
      ctx.scale(scaleW, scaleW);
      drawKnightVoidWing(ctx, 1, isPhase3);
      ctx.restore();
    }
    ctx.restore();
  }

  // Body Bobbing, Kneeling Stagger Pose, Wind-up Crouch Squash & Tilt
  const isStaggered = boss.isStaggered && boss.parryStaggerTimer > 0;
  const bodyBob = isStaggered
    ? Math.sin(boss.stateTimer * 24) * 1.5 + 16
    : boss.isGrounded
      ? Math.sin(boss.stateTimer * 5.2) * 2.5
      : Math.sin(boss.stateTimer * 4.2) * 4;
  const isWindingUp = !isStaggered && boss.telegraphTimer > 0 && boss.currentAttack !== BossAttackType.IDLE;
  const windupRatio = isWindingUp ? Math.min(1, boss.telegraphTimer / Math.max(0.05, boss.telegraphMaxTimer)) : 0;
  const squashX = isStaggered ? 1.08 : isWindingUp ? 1 + windupRatio * 0.14 : Math.abs(boss.vx) > 500 ? 1.12 : 1;
  const squashY = isStaggered ? 0.80 : isWindingUp ? 1 - windupRatio * 0.12 : Math.abs(boss.vx) > 500 ? 0.92 : 1;
  const bodyTilt = isStaggered
    ? 0.24 * boss.facing
    : boss.vx !== 0
      ? (boss.vx > 0 ? 0.08 : -0.08)
      : isWindingUp
        ? -0.07 * boss.facing
        : 0;

  ctx.translate(0, bodyBob + (isWindingUp ? windupRatio * 5 : 0));
  ctx.rotate(bodyTilt);
  ctx.scale(boss.facing * squashX, squashY);

  // Subtle Stagger Recovery / Heal-Window Indicator Ring
  if (isStaggered) {
    ctx.save();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
    ctx.lineWidth = 2.5;
    const r = 46 + Math.sin(boss.stateTimer * 8) * 4;
    ctx.beginPath();
    ctx.arc(0, -48, r, 0, Math.PI * 2);
    ctx.stroke();
    // Stunned orbiting sparks above helm
    ctx.fillStyle = '#fef08a';
    for (let s = 0; s < 3; s++) {
      const a = boss.stateTimer * 5 + (s * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 28, -110 + Math.sin(a) * 8, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (!lowFx) {
    drawAdditiveGlow(ctx, 0, -64, isPhase3 ? 110 : 88, accentColor, isPhase3 ? 0.42 : isPhase2 ? 0.3 : 0.22);
  }

  // Hit Flash Silhouette
  if (boss.whiteFlashTimer > 0) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    const capeSwayFlash = boss.vx * -0.02 + Math.sin(boss.stateTimer * 8) * 3;
    ctx.beginPath();
    ctx.moveTo(0, -76);
    ctx.quadraticCurveTo(38 + capeSwayFlash, -34, 48 + capeSwayFlash, 2);
    ctx.lineTo(-48 + capeSwayFlash, 2);
    ctx.quadraticCurveTo(-38 + capeSwayFlash, -34, 0, -76);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -86, 23, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(18, -36);
    ctx.lineTo(106, -38);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return;
  }

  // Floating Sovereign Halo behind helm (P2 & P3)
  if (isPhase2 || isPhase3) {
    ctx.save();
    ctx.translate(0, -90);
    ctx.rotate(boss.stateTimer * (isPhase3 ? 2.1 : 1.0));
    ctx.strokeStyle = isPhase3 ? 'rgba(253, 224, 71, 0.78)' : 'rgba(249, 115, 22, 0.66)';
    ctx.lineWidth = isPhase3 ? 2.8 : 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, isPhase3 ? 52 : 42, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < (isPhase3 ? 8 : 4); i++) {
      const ang = (i * Math.PI * 2) / (isPhase3 ? 8 : 4);
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * (isPhase3 ? 44 : 36), Math.sin(ang) * (isPhase3 ? 44 : 36));
      ctx.lineTo(Math.cos(ang) * (isPhase3 ? 62 : 48), Math.sin(ang) * (isPhase3 ? 62 : 48));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Flowing Tattered Infection-Seamed Mantle Ribbons
  const capeSway = boss.vx * -0.02 + Math.sin(boss.stateTimer * 7) * 4;
  ctx.save();
  ctx.strokeStyle = isPhase3 ? 'rgba(253, 224, 71, 0.85)' : isPhase2 ? 'rgba(249, 115, 22, 0.78)' : 'rgba(251, 146, 60, 0.56)';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -68);
  ctx.quadraticCurveTo(
    -42 + capeSway * 0.8,
    -64 + Math.sin(boss.capeWaveTime * 11) * 10,
    -76 + capeSway * 1.2,
    -44 + Math.cos(boss.capeWaveTime * 9) * 12
  );
  ctx.moveTo(-10, -64);
  ctx.quadraticCurveTo(
    -34 + capeSway * 0.6,
    -42 + Math.cos(boss.capeWaveTime * 10) * 9,
    -62 + capeSway * 1.0,
    -20 + Math.sin(boss.capeWaveTime * 8) * 10
  );
  ctx.stroke();
  ctx.restore();

  // Imposing Tattered Ancient Vessel Mantle / Cloak
  ctx.fillStyle = isPhase3 ? '#140c0a' : '#0b0b0f';
  ctx.beginPath();
  ctx.moveTo(-18, -74);
  ctx.lineTo(18, -74);
  ctx.quadraticCurveTo(38 + capeSway, -42, 48 + capeSway, 2);
  ctx.lineTo(28 + capeSway * 0.6, -9);
  ctx.lineTo(12 + capeSway * 0.4, 5);
  ctx.lineTo(0 + capeSway * 0.25, -8);
  ctx.lineTo(-14 + capeSway * 0.4, 6);
  ctx.lineTo(-28 + capeSway * 0.6, -9);
  ctx.lineTo(-48 + capeSway, 2);
  ctx.quadraticCurveTo(-38 + capeSway, -42, -18, -74);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = isPhase3 ? '#fde047' : isPhase2 ? '#f97316' : '#78716c';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Weathered Gothic Iron Cuirass & Cracked Infection-Core
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.moveTo(-20, -68);
  ctx.lineTo(20, -68);
  ctx.lineTo(15, -24);
  ctx.lineTo(0, -14);
  ctx.lineTo(-15, -24);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = isPhase3 ? '#fde047' : '#a8a29e';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Glowing Void-Heart Core Gem in Chest
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(0, -56);
  ctx.lineTo(6, -45);
  ctx.lineTo(0, -34);
  ctx.lineTo(-6, -45);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -45, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Layered Weathered Shoulder Pauldrons
  ctx.fillStyle = '#292524';
  ctx.strokeStyle = isPhase3 ? '#fde047' : isPhase2 ? '#fb923c' : '#d6d3d1';
  ctx.lineWidth = 2;
  // Left pauldron
  ctx.beginPath();
  ctx.moveTo(-12, -72);
  ctx.quadraticCurveTo(-34, -74, -36, -54);
  ctx.lineTo(-22, -48);
  ctx.lineTo(-12, -58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Right pauldron
  ctx.beginPath();
  ctx.moveTo(12, -72);
  ctx.quadraticCurveTo(34, -74, 36, -54);
  ctx.lineTo(22, -48);
  ctx.lineTo(12, -58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tall Ancient Horned Vessel Helm (aged bone ivory & dark fissure)
  ctx.fillStyle = '#e7e5e4';
  ctx.beginPath();
  ctx.moveTo(-20, -80);
  ctx.quadraticCurveTo(-24, -108, 0, -114);
  ctx.quadraticCurveTo(24, -108, 20, -80);
  ctx.quadraticCurveTo(16, -68, 0, -65);
  ctx.quadraticCurveTo(-16, -68, -20, -80);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = isPhase3 ? '#f59e0b' : '#44403c';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Shell Infection Crack on Forehead
  ctx.strokeStyle = isPhase3 ? '#f59e0b' : '#c2410c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4, -112);
  ctx.lineTo(2, -100);
  ctx.lineTo(-2, -93);
  ctx.stroke();

  // Sweeping Asymmetric Sovereign Great-Horns
  ctx.fillStyle = '#f8fafc';
  // Left tall jagged crown horn
  ctx.beginPath();
  ctx.moveTo(-14, -102);
  ctx.quadraticCurveTo(-36, -124, -34, -152);
  ctx.lineTo(-22, -134);
  ctx.quadraticCurveTo(-18, -118, -6, -108);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right tall jagged crown horn
  ctx.beginPath();
  ctx.moveTo(14, -102);
  ctx.quadraticCurveTo(38, -122, 32, -148);
  ctx.lineTo(20, -132);
  ctx.quadraticCurveTo(18, -118, 6, -108);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Central Infection Crown Crest (prominent in P2/P3)
  if (isPhase2 || isPhase3) {
    ctx.fillStyle = isPhase3 ? '#fde047' : '#f97316';
    ctx.beginPath();
    ctx.moveTo(-7, -110);
    ctx.lineTo(0, isPhase3 ? -142 : -130);
    ctx.lineTo(7, -110);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff7ed';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Deep Dark Hollow Recess & Blazing Orange Infection Eyes
  ctx.fillStyle = '#0c0a09';
  ctx.beginPath();
  ctx.moveTo(-15, -93);
  ctx.lineTo(15, -93);
  ctx.lineTo(12, -77);
  ctx.lineTo(0, -72);
  ctx.lineTo(-12, -77);
  ctx.closePath();
  ctx.fill();

  const eyeColor = isStaggered ? '#a8a29e' : isPhase3 ? '#fde047' : isPhase2 ? '#f97316' : '#fb923c';
  if (!lowFx && !isStaggered) {
    drawAdditiveGlow(ctx, 0, -86, isPhase3 ? 38 : 28, '#f97316', isPhase3 ? 0.55 : 0.42);
  }
  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.ellipse(-7, -86, 4.8, 6.4, -0.25, 0, Math.PI * 2);
  ctx.ellipse(7, -86, 4.8, 6.4, 0.25, 0, Math.PI * 2);
  ctx.fill();
  if (!isStaggered) {
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(-7, -86, 2.2, 0, Math.PI * 2);
    ctx.arc(7, -86, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!isStaggered && (boss.currentAttack !== BossAttackType.IDLE || Math.abs(boss.vx) > 200)) {
    ctx.strokeStyle = isPhase3 ? 'rgba(253, 224, 71, 0.9)' : isPhase2 ? 'rgba(249, 115, 22, 0.85)' : 'rgba(251, 146, 60, 0.8)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-7, -86);
    ctx.lineTo(-30 - Math.abs(boss.vx) * 0.025, -86 - Math.sin(boss.stateTimer * 12) * 4);
    ctx.moveTo(7, -86);
    ctx.lineTo(-14 - Math.abs(boss.vx) * 0.025, -86 - Math.sin(boss.stateTimer * 12) * 4);
    ctx.stroke();
  }

  // Boss Great Nail Swing After-Trail Smears
  const greatBladeLen = 112;
  if (boss.bossNailTrail.length > 0) {
    ctx.save();
    ctx.translate(14, -46);
    ctx.fillStyle = accentColor;
    for (let t = 0; t < boss.bossNailTrail.length; t++) {
      const tr = boss.bossNailTrail[t];
      if (tr.alpha <= 0.04) continue;
      ctx.save();
      ctx.rotate(tr.angle);
      ctx.globalAlpha = tr.alpha * 0.36;
      ctx.beginPath();
      ctx.moveTo(4, -9);
      ctx.lineTo(greatBladeLen, 0);
      ctx.lineTo(4, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // Articulated Ornate Runic Great Nail
  ctx.save();
  ctx.translate(14, -46);
  ctx.rotate(boss.bossNailAngle);

  // Pommel & grip
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-18, 0, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-16, -4, 16, 8);
  ctx.strokeStyle = isPhase3 ? '#facc15' : '#94a3b8';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Ornate wing crossguard
  ctx.fillStyle = isPhase3 ? '#facc15' : '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.lineTo(2, -20);
  ctx.lineTo(7, -14);
  ctx.lineTo(5, 0);
  ctx.lineTo(7, 14);
  ctx.lineTo(2, 20);
  ctx.closePath();
  ctx.fill();

  // Dual-beveled Great Blade
  ctx.fillStyle = isPhase3 ? '#fef08a' : '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(5, -10);
  ctx.lineTo(greatBladeLen * 0.75, -8);
  ctx.lineTo(greatBladeLen, 0);
  ctx.lineTo(greatBladeLen * 0.75, 8);
  ctx.lineTo(5, 10);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = isPhase3 ? '#f59e0b' : '#64748b';
  ctx.beginPath();
  ctx.moveTo(5, 0);
  ctx.lineTo(greatBladeLen, 0);
  ctx.lineTo(greatBladeLen * 0.75, 8);
  ctx.lineTo(5, 10);
  ctx.closePath();
  ctx.fill();

  // Luminous Runic Spine Vein
  ctx.strokeStyle = isPhase3 ? '#ffffff' : accentColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(greatBladeLen * 0.82, 0);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function renderKnightSlashArc(
  ctx: CanvasRenderingContext2D,
  boss: AbsoluteKnightAI,
  camY: number,
  lowFx: boolean
): void {
  ctx.save();
  const sx = boss.slashHitbox.x + boss.slashHitbox.w / 2;
  const sy = boss.slashHitbox.y - camY + boss.slashHitbox.h / 2;
  ctx.translate(sx, sy);
  ctx.scale(boss.facing, 1);

  if (boss.slashHitbox.type === 'upward_strike') {
    if (!lowFx) drawAdditiveGlow(ctx, 0, -10, 95, '#f97316', 0.58);
    ctx.fillStyle = 'rgba(255, 247, 237, 0.95)';
    ctx.beginPath();
    ctx.arc(0, 0, 85, -Math.PI * 0.7, Math.PI * 0.2, false);
    ctx.quadraticCurveTo(0, -20, 0, 0);
    ctx.fill();
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (boss.slashHitbox.type === 'laser_dash') {
    if (!lowFx) drawAdditiveGlow(ctx, 0, 0, 100, '#f97316', 0.68);
    ctx.fillStyle = 'rgba(254, 243, 199, 0.92)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 94, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 4;
    ctx.stroke();
  } else {
    if (!lowFx) drawAdditiveGlow(ctx, 20, 0, 85, '#fb923c', 0.45);
    ctx.fillStyle = 'rgba(255, 251, 235, 0.92)';
    ctx.beginPath();
    ctx.arc(0, 0, 76, -Math.PI * 0.42, Math.PI * 0.42, false);
    ctx.arc(-18, 0, 56, Math.PI * 0.38, -Math.PI * 0.38, true);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function renderKnightTelegraph(
  ctx: CanvasRenderingContext2D,
  boss: AbsoluteKnightAI,
  camY: number,
  lowFx: boolean
): void {
  ctx.save();
  const pulse = 0.6 + Math.sin(boss.stateTimer * 30) * 0.4;

  switch (boss.telegraphType) {
    case 'RUSH': {
      const lineEndX = boss.facing > 0 ? Math.min(GAME_WIDTH - 60, boss.x + 900) : Math.max(60, boss.x - 900);
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulse * 0.65})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(boss.x, boss.y - 25 - camY);
      ctx.lineTo(lineEndX, boss.y - 25 - camY);
      ctx.stroke();

      ctx.fillStyle = '#fca5a5';
      ctx.beginPath();
      for (let i = 1; i <= 6; i++) {
        const sparkX = boss.x + boss.facing * (i * 110) + Math.sin(boss.stateTimer * 25 + i) * 10;
        if (sparkX > 50 && sparkX < GAME_WIDTH - 50) {
          const sy = boss.y - 25 - camY + Math.sin(i * 3) * 6;
          ctx.moveTo(sparkX + 3.5, sy);
          ctx.arc(sparkX, sy, 3.5, 0, Math.PI * 2);
        }
      }
      ctx.fill();
      break;
    }
    case 'SLASH': {
      if (!lowFx) drawAdditiveGlow(ctx, boss.x + boss.facing * 80, boss.y - 45 - camY, 45, '#facc15', pulse * 0.45);
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulse * 0.95})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(boss.x + boss.facing * 55, boss.y - 45 - camY, 70, -Math.PI * 0.45, Math.PI * 0.45, boss.facing < 0);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(boss.x + boss.facing * 90, boss.y - 45 - camY, 6 * pulse, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'UPPERCUT': {
      ctx.fillStyle = `rgba(249, 115, 22, ${pulse * 0.24})`;
      ctx.strokeStyle = `rgba(251, 146, 60, ${pulse * 0.92})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(boss.x - 35, boss.y - camY);
      ctx.lineTo(boss.x - 55, boss.y - 200 - camY);
      ctx.lineTo(boss.x + 55, boss.y - 200 - camY);
      ctx.lineTo(boss.x + 35, boss.y - camY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fed7aa';
      for (let p = 0; p < 4; p++) {
        const py = boss.y - camY - ((boss.stateTimer * 300 + p * 50) % 200);
        ctx.beginPath();
        ctx.arc(boss.x + Math.sin(p * 2 + boss.stateTimer * 10) * 25, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'PARRY': {
      if (!lowFx) drawAdditiveGlow(ctx, boss.x, boss.y - 60 - camY, 75, '#f59e0b', pulse * 0.45);
      ctx.strokeStyle = `rgba(251, 191, 36, ${pulse * 0.95})`;
      ctx.lineWidth = 3;
      const barrierR = 65 + Math.sin(boss.stateTimer * 20) * 4;
      ctx.beginPath();
      for (let h = 0; h < 6; h++) {
        const ang = (Math.PI / 3) * h + boss.stateTimer * 2;
        const hx = boss.x + Math.cos(ang) * barrierR;
        const hy = boss.y - 60 - camY + Math.sin(ang) * barrierR;
        if (h === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'DIVE': {
      ctx.fillStyle = `rgba(251, 191, 36, ${pulse * 0.28})`;
      ctx.strokeStyle = `rgba(245, 158, 11, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.fillRect(boss.x - 45, boss.y - camY - 400, 90, 450);
      ctx.strokeRect(boss.x - 45, boss.y - camY - 400, 90, 450);

      ctx.beginPath();
      ctx.ellipse(boss.x, boss.y - camY - 5, 80, 20, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'GROUND_WAVE': {
      ctx.strokeStyle = `rgba(249, 115, 22, ${pulse})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(boss.x, boss.y - camY - 10);
      ctx.lineTo(boss.x + boss.facing * 220, boss.y - camY - 10);
      ctx.stroke();
      break;
    }
    case 'VOID_SPHERE': {
      if (!lowFx) drawAdditiveGlow(ctx, boss.x, boss.y - 60 - camY, 72, '#f97316', pulse * 0.55);
      ctx.strokeStyle = `rgba(251, 146, 60, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(boss.x, boss.y - 60 - camY, 45 + Math.sin(boss.stateTimer * 20) * 10, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'SPEAR_RAIN': {
      ctx.strokeStyle = `rgba(251, 146, 60, ${pulse * 0.6})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let sp = 0; sp < 5; sp++) {
        const spx = boss.x - 200 + sp * 100;
        ctx.moveTo(spx, 0);
        ctx.lineTo(spx, GAME_HEIGHT);
      }
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

function drawKnightVoidWing(
  ctx: CanvasRenderingContext2D,
  dir: number,
  isRadiant: boolean = false
): void {
  ctx.save();
  ctx.fillStyle = isRadiant ? '#1c120d' : '#18181b';
  ctx.strokeStyle = isRadiant ? '#fde047' : '#f97316';
  ctx.lineWidth = isRadiant ? 3 : 2.5;
  for (let f = 0; f < 3; f++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(
      dir * (35 + f * 15), -12 - f * 10,
      dir * (65 + f * 20), -24 - f * 15,
      dir * (85 + f * 25), -12 - f * 5
    );
    ctx.bezierCurveTo(
      dir * (55 + f * 15), 6 + f * 5,
      dir * (25 + f * 10), 12 + f * 5,
      0, 0
    );
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
