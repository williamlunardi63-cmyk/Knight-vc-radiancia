import { BossPhase } from '../types';
import { drawAdditiveGlow, isLowFxMode } from '../../graphics/GlowCache';
import type { BossAI } from '../BossAI';

export function renderRadianceBoss(
  ctx: CanvasRenderingContext2D,
  boss: BossAI,
  camY: number = 0
): void {
  if (boss.isDefeated) {
    renderRadianceDefeat(ctx, boss, camY);
    return;
  }

  const lowFx = isLowFxMode();
  const hoverY = Math.sin(boss.stateTimer * 2.4) * 7;
  const flare = Math.min(1, boss.attackFlareTimer * 1.6);

  // 1. Projectiles
  for (let i = 0; i < boss.beams.length; i++) boss.beams[i].draw(ctx, camY);
  for (let i = 0; i < boss.radialSwords.length; i++) boss.radialSwords[i].draw(ctx, camY);
  for (let i = 0; i < boss.fallingSwords.length; i++) boss.fallingSwords[i].draw(ctx, camY);
  for (let i = 0; i < boss.swordWalls.length; i++) boss.swordWalls[i].draw(ctx, camY);
  for (let i = 0; i < boss.wallsOfLight.length; i++) boss.wallsOfLight[i].draw(ctx, camY);
  for (let i = 0; i < boss.orbs.length; i++) boss.orbs[i].draw(ctx, camY);
  for (let i = 0; i < boss.bigBeams.length; i++) boss.bigBeams[i].draw(ctx, camY);

  // 2. Ambient Feathers & Particles (zero per-particle save/restore)
  if (boss.particles.length > 0) {
    for (let i = 0; i < boss.particles.length; i++) {
      const p = boss.particles[i];
      if (p.alpha <= 0.01) continue;
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - camY, p.size, p.size * 2, p.life * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // 3. Divine Teleportation Light Pillars & Summoning Rings
  if (boss.isTeleporting) {
    renderTeleportBeams(ctx, boss, camY, lowFx);
  }

  const drawX = boss.x + boss.shudderOffset;
  const drawY = boss.y - camY + hoverY;
  const isAtomic = boss.isAtomicRadiance;
  const isFlash = boss.whiteFlashTimer > 0;

  ctx.save();
  ctx.translate(drawX, drawY);
  ctx.scale(boss.teleportScaleX * (1 + flare * 0.06), boss.teleportScaleY * (1 - flare * 0.04));
  ctx.globalAlpha = Math.max(0, Math.min(1, boss.teleportAlpha));

  // Additive solar bloom behind Radiance (replaces per-frame createRadialGradient)
  if (!lowFx) {
    const auraColor = isAtomic ? '#06b6d4' : '#facc15';
    drawAdditiveGlow(ctx, 0, -10, (isAtomic ? 155 : 130) + flare * 30, auraColor, (isAtomic ? 0.55 : 0.42) + flare * 0.2);
    drawAdditiveGlow(ctx, 0, -6, 76, '#ffffff', 0.42 + flare * 0.18);
    if (isAtomic) {
      drawAdditiveGlow(ctx, 0, -10, 110, '#f97316', 0.35);
    }
  }

  // A. Double Celestial Sun Mandala Halo (pulses out when casting attacks)
  ctx.save();
  ctx.translate(0, -22);
  ctx.scale(1 + flare * 0.16, 1 + flare * 0.16);
  ctx.rotate(boss.haloRotation);

  // Outer Halo Ring
  ctx.strokeStyle = isAtomic ? 'rgba(34, 211, 238, 0.78)' : 'rgba(254, 240, 138, 0.72)';
  ctx.lineWidth = 2.5 + flare * 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.stroke();

  const haloRays = 12;
  const rayExtend = flare * 18;
  for (let i = 0; i < haloRays; i++) {
    ctx.rotate((Math.PI * 2) / haloRays);
    ctx.fillStyle = isAtomic
      ? (i % 2 === 0 ? '#67e8f9' : '#fb923c')
      : (i % 2 === 0 ? '#ffffff' : '#fde047');
    ctx.beginPath();
    ctx.moveTo(42, -5);
    ctx.lineTo((i % 2 === 0 ? 96 : 78) + rayExtend, 0);
    ctx.lineTo(42, 5);
    ctx.closePath();
    ctx.fill();
  }

  // Counter-rotating minor filigree ring (zero setLineDash)
  ctx.rotate(-boss.haloRotation * 2);
  ctx.strokeStyle = isAtomic ? 'rgba(249, 115, 22, 0.52)' : 'rgba(250, 204, 21, 0.44)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  for (let t = 0; t < 8; t++) {
    const ta = (t * Math.PI) / 4;
    ctx.moveTo(Math.cos(ta) * 68, Math.sin(ta) * 68);
    ctx.lineTo(Math.cos(ta) * 78, Math.sin(ta) * 78);
  }
  ctx.stroke();
  ctx.restore();

  // B. Articulated Divine Wings (Left & Right with Flare Spread)
  ctx.save();
  ctx.translate(0, -10);
  const wingFlap = Math.sin(boss.wingAngle) * 0.2 + flare * 0.22;

  ctx.save();
  ctx.rotate(-0.35 + wingFlap);
  drawRadianceWing(ctx, -1, boss.wingAngle, isAtomic, isFlash);
  ctx.restore();

  ctx.save();
  ctx.rotate(0.35 - wingFlap);
  drawRadianceWing(ctx, 1, boss.wingAngle, isAtomic, isFlash);
  ctx.restore();
  ctx.restore();

  if (isAtomic) {
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 66 + Math.sin(boss.stateTimer * 15) * 12, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(249, 115, 22, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 86 + Math.cos(boss.stateTimer * 12) * 15, 0, Math.PI * 2);
    ctx.stroke();
  }

  // D. Sculpted Flowing Robes with Dynamic Hem Sway
  const robeSway = Math.sin(boss.stateTimer * 3.1) * 5;
  ctx.fillStyle = isFlash ? '#ffffff' : isAtomic ? '#cffafe' : '#fef9c3';
  ctx.beginPath();
  ctx.moveTo(0, -35);
  ctx.bezierCurveTo(46, 0, 36 + robeSway * 0.6, 76, robeSway, 88);
  ctx.bezierCurveTo(-36 + robeSway * 0.6, 76, -46, 0, 0, -35);
  ctx.closePath();
  ctx.fill();

  // Upper bright mantle highlight
  if (!isFlash) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, -35);
    ctx.bezierCurveTo(28, -8, 22, 34, robeSway * 0.3, 44);
    ctx.bezierCurveTo(-22, 34, -28, -8, 0, -35);
    ctx.closePath();
    ctx.fill();

    // Golden waist filigree & central robe pleats
    ctx.strokeStyle = isAtomic ? '#22d3ee' : '#f59e0b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(robeSway * 0.7, 74);
    ctx.moveTo(-14, 10);
    ctx.quadraticCurveTo(0, 22, 14, 10);
    ctx.stroke();
  }

  // E. Crown & Sculpted Ivory Mask
  ctx.fillStyle = isFlash ? '#ffffff' : '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(0, -35, 26, 32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isAtomic ? '#67e8f9' : '#fef08a';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Radiant Crown Antlers / Triple Crown Crest
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, -60);
  ctx.quadraticCurveTo(-35, -95, -52, -112);
  ctx.moveTo(12, -60);
  ctx.quadraticCurveTo(35, -95, 52, -112);
  ctx.moveTo(0, -64);
  ctx.lineTo(0, -104);
  ctx.stroke();

  // Glowing Radiant Eyes with Core Spark
  ctx.fillStyle = isAtomic ? '#06b6d4' : '#f59e0b';
  ctx.beginPath();
  ctx.ellipse(-10, -35, 4.5, 10.5, -0.15, 0, Math.PI * 2);
  ctx.ellipse(10, -35, 4.5, 10.5, 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-10, -36, 2, 5, -0.15, 0, Math.PI * 2);
  ctx.ellipse(10, -36, 2, 5, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Cracks in final execution phase
  if (boss.vulnerableToFinish) {
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-16, -48);
    ctx.lineTo(0, -30);
    ctx.lineTo(13, -52);
    ctx.lineTo(4, -15);
    ctx.moveTo(-20, -24);
    ctx.lineTo(-4, -18);
    ctx.stroke();
  }

  ctx.restore();

  // 5. Transition Stagger Void Tendrils
  if (boss.phase === BossPhase.TRANSITION_3_4) {
    ctx.save();
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const dist = 50 * (1 - boss.voidTendrilProg);
      ctx.beginPath();
      ctx.moveTo(drawX + Math.cos(angle) * 140, drawY + 200);
      ctx.quadraticCurveTo(drawX, drawY + 40, drawX + Math.cos(angle) * dist, drawY + Math.sin(angle) * dist);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawRadianceWing(
  ctx: CanvasRenderingContext2D,
  dir: number,
  wingAngle: number,
  isAtomic: boolean,
  isFlash: boolean
): void {
  ctx.save();
  const baseFill = isFlash ? '#ffffff' : isAtomic ? '#67e8f9' : '#fef9c3';
  const tipStroke = isAtomic ? '#22d3ee' : '#facc15';

  for (let f = 0; f < 5; f++) {
    const featherLag = Math.sin(wingAngle + f * 0.45) * 7;
    const tipX = dir * (120 + f * 26);
    const tipY = -18 - f * 8 + featherLag;

    ctx.fillStyle = f >= 3 && !isFlash ? (isAtomic ? '#fb923c' : '#fde047') : baseFill;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(
      dir * (40 + f * 18), -20 - f * 14 + featherLag,
      dir * (85 + f * 22), -38 - f * 16 + featherLag,
      tipX, tipY
    );
    ctx.bezierCurveTo(
      dir * (75 + f * 18), 12 + f * 10 + featherLag,
      dir * (30 + f * 8), 22 + f * 5,
      0, 0
    );
    ctx.fill();

    ctx.strokeStyle = tipStroke;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(dir * (110 + f * 24), tipY);
    ctx.stroke();
  }
  ctx.restore();
}

function renderTeleportBeams(
  ctx: CanvasRenderingContext2D,
  boss: BossAI,
  camY: number,
  lowFx: boolean
): void {
  const p = boss.teleportProgress;
  const originScreenY = boss.teleportOriginY - camY;
  const targetScreenY = boss.targetY - camY;

  if (p < 0.55) {
    const sub = Math.min(1, p / 0.45);
    const invSub = 1 - sub;
    ctx.save();
    const beamWidth = 60 * invSub;

    ctx.fillStyle = `rgba(253, 224, 71, ${0.28 * invSub})`;
    ctx.fillRect(boss.teleportOriginX - beamWidth, originScreenY - 600, beamWidth * 2, 800);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.65 * invSub})`;
    ctx.fillRect(boss.teleportOriginX - beamWidth * 0.35, originScreenY - 600, beamWidth * 0.7, 800);

    if (!lowFx) {
      drawAdditiveGlow(ctx, boss.teleportOriginX, originScreenY, 80 * invSub + 20, '#facc15', invSub * 0.7);
    }

    ctx.strokeStyle = `rgba(253, 224, 71, ${0.85 * invSub})`;
    ctx.lineWidth = 4 * invSub;
    ctx.beginPath();
    ctx.arc(boss.teleportOriginX, originScreenY, 20 + invSub * 60, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = `rgba(255, 255, 255, ${invSub})`;
    ctx.beginPath();
    ctx.arc(boss.teleportOriginX, originScreenY, 15 * invSub, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (p >= 0.35) {
    const sub = Math.min(1, (p - 0.35) / 0.65);
    ctx.save();
    const arrivalWidth = 36 + Math.sin(sub * Math.PI) * 44;
    const arrivalAlpha = Math.sin(sub * Math.PI) * 0.95;

    ctx.fillStyle = `rgba(253, 224, 71, ${0.3 * arrivalAlpha})`;
    ctx.fillRect(boss.targetX - arrivalWidth, targetScreenY - 800, arrivalWidth * 2, 1000);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.72 * arrivalAlpha})`;
    ctx.fillRect(boss.targetX - arrivalWidth * 0.35, targetScreenY - 800, arrivalWidth * 0.7, 1000);

    if (!lowFx) {
      drawAdditiveGlow(ctx, boss.targetX, targetScreenY, 90 * Math.sin(sub * Math.PI) + 20, '#fde047', arrivalAlpha * 0.65);
    }

    const ringR1 = sub * 85;
    ctx.strokeStyle = `rgba(254, 240, 138, ${Math.sin(sub * Math.PI) * 0.9})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(boss.targetX, targetScreenY, ringR1, 0, Math.PI * 2);
    ctx.stroke();

    const ringR2 = sub * 125;
    ctx.strokeStyle = `rgba(234, 179, 8, ${Math.sin(sub * Math.PI) * 0.48})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(boss.targetX, targetScreenY, ringR2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${Math.sin(sub * Math.PI) * 0.7})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let s = 0; s < 8; s++) {
      const ang = (s / 8) * Math.PI * 2 + p * 3;
      const c = Math.cos(ang), sn = Math.sin(ang);
      ctx.moveTo(boss.targetX + c * (ringR1 * 0.6), targetScreenY + sn * (ringR1 * 0.6));
      ctx.lineTo(boss.targetX + c * ringR1, targetScreenY + sn * ringR1);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function renderRadianceDefeat(
  ctx: CanvasRenderingContext2D,
  boss: BossAI,
  camY: number
): void {
  const drawX = boss.x;
  const drawY = boss.y - camY;
  const prog = Math.min(1, boss.stateTimer / 3.0);

  ctx.save();
  drawAdditiveGlow(ctx, drawX, drawY, 220 * (1 - prog * 0.4), '#fef08a', 1 - prog);
  ctx.fillStyle = `rgba(255, 255, 255, ${1 - prog})`;
  ctx.beginPath();
  ctx.arc(drawX, drawY, prog * 300, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const reach = (1 - prog) * 250;
    ctx.beginPath();
    ctx.moveTo(drawX + Math.cos(angle) * 350, drawY + Math.sin(angle) * 350);
    ctx.lineTo(drawX + Math.cos(angle) * reach, drawY + Math.sin(angle) * reach);
    ctx.stroke();
  }
  ctx.restore();
}
