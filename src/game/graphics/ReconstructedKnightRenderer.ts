import { ComputedCharmModifiers } from '../../charms/types';
import { drawAdditiveGlow, isLowFxMode } from './GlowCache';
import type { PlayerRenderTarget } from './PlayerRenderer';

interface AttackKinematics {
  active: boolean;
  progress: number;
  whip: number;        // -0.10..1.05 3-phase easing
  swingPulse: number;  // 0..1 peak at strike midpoint
  bodyOffsetX: number;
  bodyOffsetY: number;
  bodyTilt: number;
  cloakFlareX: number;
  cloakLiftY: number;
  nailAngle: number;
  handX: number;
  handY: number;
  shoulderX: number;
  shoulderY: number;
  eyeSquint: number;   // 0..1
  eyeShiftX: number;
  eyeShiftY: number;
}

/**
 * Draws the Reconstructed Vessel Knight:
 * Inspired by Hollow Knight's aesthetic with original sculpted chitin skull contours,
 * cleft bifurcated horns, sunken void sockets, wrapped traveler's collar,
 * multi-panel tattered cloak, articulated void limbs, and engraved channeled Nail.
 */
export function drawReconstructedKnight(
  ctx: CanvasRenderingContext2D,
  player: PlayerRenderTarget,
  mods: ComputedCharmModifiers,
  flashSetting: 'normal' | 'soft' | 'off' = 'normal'
): void {
  const lowFx = isLowFxMode();
  const tSec = player.animTime ?? performance.now() / 1000;
  const now = tSec * 1000;

  // 1. Reconstructed Trailing Afterimages (Sculpted horned silhouette + tattered cloak)
  for (const ghost of player.afterimages) {
    ctx.save();
    ctx.translate(ghost.x + player.w / 2, ghost.y + player.h / 2);
    ctx.scale(ghost.facing, 1);
    ctx.rotate(0.14); // Dynamic aerodynamic lean on dash ghosts
    ctx.globalAlpha = ghost.alpha;
    ctx.fillStyle = ghost.isShade ? '#09051a' : '#334155';
    ctx.strokeStyle = ghost.isShade ? 'rgba(168, 85, 247, 0.55)' : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.2;

    traceSculptedSkullPath(ctx);
    ctx.fill();
    if (ghost.isShade) ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-12, -3);
    ctx.lineTo(11, -4);
    ctx.quadraticCurveTo(16, 8, 12, 18);
    ctx.lineTo(3, 21);
    ctx.lineTo(-4, 15);
    ctx.lineTo(-14, 22);
    ctx.lineTo(-26, 14);
    ctx.quadraticCurveTo(-18, 4, -12, -3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (player.invulnTimer > 0 && Math.floor(now / 50) % 2 === 0) return;

  ctx.save();

  // 2. Escuta Aura Ring
  if (mods.escutaAura) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.05)';
    ctx.beginPath();
    ctx.arc(player.x + player.w / 2, player.y + player.h / 2, 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 3. Dreamshield
  if (mods.dreamshield) {
    const dsX = player.x + player.w / 2 + Math.cos(player.dreamshieldAngle) * 65;
    const dsY = player.y + player.h / 2 + Math.sin(player.dreamshieldAngle) * 65;
    if (!lowFx) {
      drawAdditiveGlow(ctx, dsX, dsY, 28, '#f472b6', 0.55);
    }
    ctx.save();
    ctx.translate(dsX, dsY);
    ctx.rotate(player.dreamshieldAngle);
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(12, 0);
    ctx.lineTo(0, 15);
    ctx.lineTo(-12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // 4. Grimmchild Familiar
  if (mods.grimmchild) {
    const gcx = player.x - player.facing * 35;
    const gcy = player.y - 25 + Math.sin(tSec * 6.6) * 8;
    if (!lowFx) {
      drawAdditiveGlow(ctx, gcx, gcy, 22, '#f43f5e', 0.5);
    }
    ctx.save();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(gcx, gcy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(gcx + (player.facing === 1 ? 3 : -3), gcy - 2, 2.2, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 5. Weaver Spiders
  if (mods.weaversong) {
    ctx.save();
    for (const spider of player.weaverSpiders) {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(spider.x, spider.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(spider.x - 2, spider.y - 2, 2, 2);
      ctx.fillRect(spider.x + 1, spider.y - 2, 2, 2);
    }
    ctx.restore();
  }

  // Position player with squash & stretch
  ctx.translate(player.x + player.w / 2, player.y + player.h / 2);
  ctx.scale(player.facing * player.squashX, player.squashY);

  // Subtle ambient rim glow
  if (!lowFx) {
    const auraColor =
      player.state === 'SHADE_DASHING' ? '#a855f7' :
      mods.furyOfTheFallen && player.health === 1 ? '#ef4444' :
      player.hasCounterBuff ? '#facc15' : '#7dd3fc';
    drawAdditiveGlow(ctx, 0, -5, 48, auraColor, player.state === 'SHADE_DASHING' ? 0.52 : 0.24);
  }

  // 6. Feathered Ethereal Monarch Wings (Back layer)
  if (player.doubleJumpAnimTimer > 0) {
    const wingProg = 1 - player.doubleJumpAnimTimer / 0.35;
    const alpha = Math.max(0, 1 - wingProg);
    const wingBeat = Math.sin(wingProg * Math.PI * 3.2) * 10 - wingProg * 6;
    const spread = 0.85 + Math.sin(Math.min(1, wingProg * 2) * Math.PI * 0.5) * 0.25;
    ctx.save();
    ctx.scale(spread, 1);
    ctx.fillStyle = `rgba(248, 250, 252, ${alpha * 0.92})`;
    ctx.strokeStyle = `rgba(186, 230, 253, ${alpha})`;
    ctx.lineWidth = 1.8;

    ctx.beginPath();
    ctx.moveTo(-9, -2);
    ctx.quadraticCurveTo(-48, -40 + wingBeat, -64, -22 + wingBeat);
    ctx.quadraticCurveTo(-46, -4, -36, 4);
    ctx.quadraticCurveTo(-48, 14 + wingBeat * 0.45, -52, 24 + wingBeat * 0.55);
    ctx.quadraticCurveTo(-31, 20, -9, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.88})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-11, 2);
    ctx.quadraticCurveTo(-36, -18 + wingBeat * 0.7, -54, -18 + wingBeat);
    ctx.stroke();
    ctx.restore();
  }

  // 7. Focus Mandala & Soul Convergence
  if (player.focusTimer > 0) {
    ctx.save();
    const pulse = Math.sin(tSec * 16) * 6;
    const focusR = 40 + pulse;
    if (!lowFx) {
      drawAdditiveGlow(ctx, 0, -2, focusR + 24, mods.baldurShellDuringFocus ? '#94a3b8' : '#e0f2fe', 0.45);
    }
    ctx.fillStyle = mods.baldurShellDuringFocus ? 'rgba(148, 163, 184, 0.36)' : 'rgba(224, 242, 254, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, focusR, 0, Math.PI * 2);
    ctx.fill();

    const wispColor = mods.baldurShellDuringFocus ? '#e2e8f0' : '#ffffff';
    ctx.fillStyle = wispColor;
    const wispCount = lowFx ? 3 : 6;
    for (let i = 0; i < wispCount; i++) {
      const cycle = ((tSec * 1.45 + i / wispCount) % 1);
      const orbitR = (1 - cycle) * (focusR + 18);
      const ang = cycle * Math.PI * 3.5 + i * ((Math.PI * 2) / wispCount);
      ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.85;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * orbitR, Math.sin(ang) * orbitR - 4, 2.5 + (1 - cycle) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.rotate((tSec * 2.5) % (Math.PI * 2));
    ctx.strokeStyle = mods.baldurShellDuringFocus ? '#cbd5e1' : '#ffffff';
    ctx.lineWidth = mods.baldurShellDuringFocus ? 3.2 : 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, focusR + 4, 0, Math.PI * 2);
    for (let t = 0; t < 6; t++) {
      const a = (t * Math.PI) / 3;
      ctx.moveTo(Math.cos(a) * (focusR - 2), Math.sin(a) * (focusR - 2));
      ctx.lineTo(Math.cos(a) * (focusR + 8), Math.sin(a) * (focusR + 8));
    }
    ctx.stroke();
    ctx.restore();
  }

  const isDash = player.state === 'DASHING' || player.state === 'SHADE_DASHING';
  const isShade = player.state === 'SHADE_DASHING';
  const isDivingState = player.state === 'DIVING' || player.state === 'DESCENDING_DARK';
  const isHurt = player.state === 'HURT' || player.hitImpactAnimTimer > 0;

  // Velocity Wind Streaks during Dash / Dive
  if (isDash || isDivingState) {
    ctx.save();
    ctx.strokeStyle = (isShade || player.state === 'DESCENDING_DARK')
      ? 'rgba(192, 132, 252, 0.62)'
      : 'rgba(224, 242, 254, 0.62)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let s = 0; s < 3; s++) {
      const offset = (s - 1) * 14;
      const phase = ((tSec * 8.5 + s * 0.37) % 1) * 30;
      if (isDivingState) {
        ctx.moveTo(offset, -18 - phase);
        ctx.lineTo(offset, -46 - phase);
      } else {
        ctx.moveTo(-18 - phase, offset - 4);
        ctx.lineTo(-50 - phase, offset - 4);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  // 8. Hit Flash Silhouette
  if (player.hitFlashTimer > 0 && flashSetting !== 'off') {
    ctx.save();
    ctx.globalAlpha = flashSetting === 'soft' ? 0.45 : 1.0;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';

    ctx.beginPath();
    ctx.moveTo(-12, -4);
    ctx.lineTo(11, -5);
    ctx.quadraticCurveTo(17, 8, 14, 19);
    ctx.lineTo(6, 22);
    ctx.lineTo(1, 16);
    ctx.lineTo(-5, 23);
    ctx.lineTo(-11, 17);
    ctx.quadraticCurveTo(-18, 22, -23, 15);
    ctx.quadraticCurveTo(-16, 4, -12, -4);
    ctx.closePath();
    ctx.fill();

    traceSculptedSkullPath(ctx);
    ctx.fill();

    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -5);
    ctx.lineTo(30, -23);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return;
  }

  const isAirborne = !player.isGrounded;
  const isAscending = isAirborne && player.vy < -60;
  const isApexFloat = isAirborne && Math.abs(player.vy) <= 180;
  const isDescending = isAirborne && player.vy > 60;
  const runBlend = player.runBlend ?? (player.isGrounded && Math.abs(player.vx) > 15 ? 1 : 0);
  const landRatio = player.landAnimTimer ? Math.max(0, Math.min(1, player.landAnimTimer / 0.16)) : 0;
  const turnRatio = player.turnAnimTimer ? Math.max(0, Math.min(1, player.turnAnimTimer / 0.12)) : 0;

  // Compute full 3-phase attack choreography
  const atk = computeAttackKinematics(player, isDivingState);

  // Base locomotion + state posture kinematics
  const runPhase = tSec * 15.5;
  const idlePhase = tSec * 2.8;
  const idleBreath = (1 - runBlend) * (!isAirborne && !atk.active && !isDash ? Math.sin(idlePhase) * 1.4 : 0);
  const runBounce = runBlend * Math.abs(Math.sin(runPhase)) * 3.6;
  const landDip = Math.sin(landRatio * Math.PI) * 4.5;
  const focusKneel = player.focusTimer > 0 ? 3.5 + Math.sin(tSec * 14) * 0.6 : 0;

  let postureOffsetX = atk.bodyOffsetX;
  let postureOffsetY = -runBounce - idleBreath + landDip + focusKneel + atk.bodyOffsetY;
  let postureTilt =
    runBlend * (0.11 + Math.sin(runPhase) * 0.04) +
    (1 - runBlend) * Math.sin(idlePhase * 0.8) * 0.015 +
    atk.bodyTilt;

  if (isDash) {
    postureOffsetX += 7;
    postureOffsetY += 2;
    postureTilt = 0.34;
  } else if (isDivingState) {
    postureOffsetY += 3;
    postureTilt = Math.sin(tSec * 36) * 0.05;
  } else if (isHurt) {
    const hurtK = player.hitImpactAnimTimer > 0 ? Math.min(1, player.hitImpactAnimTimer / 0.12) : 0.7;
    postureOffsetX -= 6 * hurtK;
    postureOffsetY -= 2 * hurtK;
    postureTilt = -0.32 * hurtK;
  } else if (player.focusTimer > 0) {
    postureTilt = 0.12;
  } else if (player.isChargingDreamNail) {
    postureOffsetX -= 4;
    postureTilt = -0.14;
  } else if (!atk.active && isAirborne) {
    if (isApexFloat) {
      postureTilt = 0.02;
    } else if (isAscending) {
      postureTilt = -0.13;
    } else {
      postureTilt = 0.11;
    }
  }

  // 9. Articulated 2-Segment Void Legs (behind cloak hem)
  drawArticulatedVoidLegs(
    ctx,
    player,
    atk,
    runBlend,
    runPhase,
    landRatio,
    isAirborne,
    isAscending,
    isApexFloat,
    isDash,
    isDivingState,
    isShade,
    postureOffsetX,
    postureOffsetY
  );

  // 10. Living Multi-Panel Tattered Cloak + Traveler Collar
  const runWaveA = Math.sin(tSec * (runBlend > 0.2 ? 21 : 4.2));
  const runWaveB = Math.cos(tSec * (runBlend > 0.2 ? 17 : 3.6));
  const runFlutter = (runBlend * 5.8 + 1.8) * runWaveA;
  const secondaryFlutter = (runBlend * 4.2 + 1.3) * runWaveB;

  let fallBillow = 0;
  if (isDivingState) {
    fallBillow = 22 + Math.sin(tSec * 28) * 3.5;
  } else if (isAscending) {
    fallBillow = -10;
  } else if (isDescending) {
    fallBillow = Math.min(20, player.vy * 0.022) + Math.sin(tSec * 22) * 3;
  }

  const turnWhip = Math.sin(turnRatio * Math.PI) * 11;
  const landSpread = Math.sin(landRatio * Math.PI) * 5;
  const cloakBack =
    -21 +
    player.vx * -0.017 +
    runFlutter -
    fallBillow -
    turnWhip +
    atk.cloakFlareX -
    landSpread;

  const cloakBase = isShade ? '#2e1065' : mods.voidHeartEmpowerment ? '#111827' : '#334155';
  const cloakDeep = isShade ? '#0f0524' : '#0b1120';
  const cloakHighlight = isShade ? '#6d28d9' : mods.voidHeartEmpowerment ? '#334155' : '#64748b';
  const cloakEdgeInk = isShade ? '#a855f7' : '#020617';

  ctx.save();
  ctx.translate(postureOffsetX * 0.55, postureOffsetY * 0.45 + atk.cloakLiftY * 0.3);
  ctx.rotate(postureTilt * 0.45);

  // Inner dark shadow lining
  ctx.fillStyle = cloakDeep;
  ctx.beginPath();
  ctx.moveTo(-10, -2);
  ctx.lineTo(10, -3);
  ctx.lineTo(13 + landSpread * 0.4, 19);
  ctx.lineTo(-16 - landSpread * 0.5, 18);
  ctx.closePath();
  ctx.fill();

  // Trailing velocity cloak ribbon
  const speedRatio = Math.min(1, Math.hypot(player.vx, player.vy) / 520 + (atk.active ? atk.swingPulse * 0.45 : 0));
  if (speedRatio > 0.15) {
    ctx.save();
    ctx.strokeStyle = isShade ? 'rgba(168, 85, 247, 0.72)' : 'rgba(148, 163, 184, 0.48)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cloakBack * 0.72, 12);
    ctx.quadraticCurveTo(
      cloakBack - 14 * speedRatio,
      15 + runWaveA * 6,
      cloakBack - 27 * speedRatio,
      12 + runWaveB * 8 - fallBillow * 0.4
    );
    ctx.stroke();
    ctx.restore();
  }

  // Back tattered wing-tail panel (independent harmonic wave)
  ctx.fillStyle = isShade ? '#1e1b4b' : '#1e293b';
  ctx.strokeStyle = cloakEdgeInk;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-11, -3);
  ctx.quadraticCurveTo(-18, 4, cloakBack - 2, 16 + secondaryFlutter * 0.55 - atk.cloakLiftY * 0.4);
  ctx.lineTo(cloakBack * 0.55, 22 + runFlutter * 0.35);
  ctx.lineTo(-6, 17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Main draped cloak body with 3 independently waving pointed tails
  const tail1Y = 21 + runWaveA * (1.2 + runBlend * 1.4) + atk.cloakLiftY * 0.25;
  const tail2Y = 23 + runWaveB * (1.5 + runBlend * 1.8) + atk.cloakLiftY * 0.35;
  const tail3Y = 21 - runWaveA * (1.4 + runBlend * 1.6) + atk.cloakLiftY * 0.3;

  ctx.fillStyle = cloakBase;
  ctx.beginPath();
  ctx.moveTo(-11, -4);
  ctx.lineTo(11, -4);
  ctx.quadraticCurveTo(16 + atk.swingPulse * 3, 7, 14 + landSpread * 0.4, 18);
  ctx.lineTo(8 + landSpread * 0.3, tail1Y);
  ctx.lineTo(3, 15);
  ctx.lineTo(-1, tail2Y);
  ctx.lineTo(-6, 16);
  ctx.lineTo(-11 - landSpread * 0.3, tail3Y);
  ctx.quadraticCurveTo(cloakBack * 0.48, 19, cloakBack * 0.85, 14 + runFlutter * 0.45 - atk.cloakLiftY * 0.5);
  ctx.quadraticCurveTo(-15, 4, -11, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = cloakEdgeInk;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Dynamic fold crease lines
  ctx.strokeStyle = cloakHighlight;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(9, -1);
  ctx.quadraticCurveTo(13 + atk.swingPulse * 2, 8, 11, 16);
  ctx.moveTo(1, 0);
  ctx.quadraticCurveTo(3, 9, 2, 15);
  ctx.moveTo(-6, 1);
  ctx.quadraticCurveTo(-8, 10, -9, 17);
  ctx.stroke();

  // Wrapped Traveler's Collar / Neck Shawl + Clasp Pin
  ctx.fillStyle = cloakHighlight;
  ctx.strokeStyle = cloakEdgeInk;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-13, -5);
  ctx.quadraticCurveTo(0, -1, 13, -5);
  ctx.quadraticCurveTo(14, 1, 9, 3);
  ctx.quadraticCurveTo(0, 5, -11, 2);
  ctx.quadraticCurveTo(-15, -1, -13, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle carved pale clasp pin
  ctx.fillStyle = isShade ? '#c084fc' : '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(5, -2.5);
  ctx.lineTo(7.5, -0.5);
  ctx.lineTo(5, 1.5);
  ctx.lineTo(2.5, -0.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 10b. Off-hand Void Arm (Channeling Focus / Balance during attacks)
  if (player.focusTimer > 0) {
    drawArticulatedVoidArm(ctx, -4 + postureOffsetX * 0.6, -2 + postureOffsetY * 0.5, 9, 1 + Math.sin(tSec * 14) * 1.5, isShade, 3.2);
  } else if (atk.active && (player.attackType === 'nail_finisher' || player.attackType === 'nail_side')) {
    drawArticulatedVoidArm(
      ctx,
      -5 + postureOffsetX * 0.5,
      -1 + postureOffsetY * 0.5,
      -14 - atk.swingPulse * 5,
      5 - atk.swingPulse * 3,
      isShade,
      2.8
    );
  }

  // 11. Sculpted Vessel Skull Mask & Expressive Void Eyes
  ctx.save();
  ctx.translate(postureOffsetX, postureOffsetY);
  ctx.rotate(postureTilt);

  ctx.fillStyle = isShade ? '#1e1b4b' : '#f8fafc';
  traceSculptedSkullPath(ctx);
  ctx.fill();

  // Lower jaw & cheek sculpted shadow crescent
  ctx.fillStyle = isShade ? 'rgba(103, 232, 249, 0.22)' : 'rgba(148, 163, 184, 0.34)';
  ctx.beginPath();
  ctx.moveTo(-13, -9);
  ctx.quadraticCurveTo(-11, -2, 0, -2);
  ctx.quadraticCurveTo(12, -2, 14, -9);
  ctx.quadraticCurveTo(4, -5, -13, -9);
  ctx.closePath();
  ctx.fill();

  // Dark ink outline around skull & horns
  ctx.strokeStyle = isShade ? '#67e8f9' : '#020617';
  ctx.lineWidth = 1.7;
  traceSculptedSkullPath(ctx);
  ctx.stroke();

  // Horn inner bevel highlight & forehead fracture
  ctx.strokeStyle = isShade ? '#a5f3fc' : '#ffffff';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(-7, -23);
  ctx.quadraticCurveTo(-12, -31, -12, -39);
  ctx.moveTo(7, -23);
  ctx.quadraticCurveTo(12, -31, 12, -38);
  ctx.stroke();

  ctx.strokeStyle = isShade ? 'rgba(165, 243, 252, 0.55)' : 'rgba(51, 65, 85, 0.65)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-5, -23);
  ctx.lineTo(-3.5, -19.5);
  ctx.lineTo(-5.5, -17.5);
  ctx.stroke();

  // Expressive Eye Gaze & Blink / Combat Squint
  const blinkCycle = tSec % 4.6;
  const isBlinking = !atk.active && !isDash && !isHurt && player.focusTimer <= 0 && blinkCycle > 4.46;
  const eyeScaleY = isBlinking
    ? 0.16
    : isHurt
      ? 0.55
      : player.focusTimer > 0
        ? 0.72
        : 1 - atk.eyeSquint * 0.24;

  const gazeX = atk.active
    ? atk.eyeShiftX
    : runBlend * 1.1 + (isDash ? 1.5 : 0);
  const gazeY = atk.active
    ? atk.eyeShiftY
    : isAscending
      ? -1.1
      : isDescending
        ? 1.1
        : 0;

  // Sunken Socket Rim Shadows
  ctx.fillStyle = isShade ? 'rgba(56, 189, 248, 0.24)' : 'rgba(148, 163, 184, 0.38)';
  ctx.beginPath();
  ctx.ellipse(-6.2 + gazeX * 0.5, -12.2 + gazeY * 0.5, 4.7, 7.6 * eyeScaleY, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(6.5 + gazeX * 0.5, -12.2 + gazeY * 0.5, 4.5, 7.6 * eyeScaleY, 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Deep Hollow Void Eyes
  ctx.fillStyle = isShade ? '#ffffff' : '#020617';
  ctx.beginPath();
  ctx.ellipse(-6.2 + gazeX, -12.0 + gazeY, 3.7, 6.7 * eyeScaleY, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(6.5 + gazeX, -12.0 + gazeY, 3.6, 6.7 * eyeScaleY, 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Eye Glint & Soul/Buff Core
  if (!isBlinking) {
    const hasPowerEye = player.hasCounterBuff || player.soul >= 90 || (mods.furyOfTheFallen && player.health === 1);
    if (hasPowerEye) {
      const gleamColor =
        mods.furyOfTheFallen && player.health === 1
          ? '#f87171'
          : player.hasCounterBuff
            ? '#facc15'
            : '#38bdf8';
      ctx.fillStyle = gleamColor;
      ctx.beginPath();
      ctx.ellipse(-5.6 + gazeX, -11.8 + gazeY, 1.8, 2.8 * eyeScaleY, -0.15, 0, Math.PI * 2);
      ctx.ellipse(7.0 + gazeX, -11.8 + gazeY, 1.8, 2.8 * eyeScaleY, 0.15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = isShade ? '#a5f3fc' : 'rgba(248, 250, 252, 0.88)';
      ctx.beginPath();
      ctx.arc(-5.6 + gazeX, -14.2 + gazeY * 0.8, 1.25, 0, Math.PI * 2);
      ctx.arc(7.0 + gazeX, -14.2 + gazeY * 0.8, 1.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // 12. Articulated Sword Arm + Reconstructed Engraved Nail + Crescent Smear
  drawReconstructedNailAndArm(
    ctx,
    player,
    mods,
    atk,
    postureOffsetX,
    postureOffsetY,
    isDivingState,
    isDash,
    isHurt,
    isShade,
    runBlend,
    runPhase,
    idlePhase,
    tSec,
    lowFx
  );

  ctx.restore();
}

/**
 * Synchronized 3-phase attack choreography (Wind-up -> Explosive Whip -> Settle)
 */
function computeAttackKinematics(player: PlayerRenderTarget, isDivingState: boolean): AttackKinematics {
  if (player.attackAnimTimer <= 0 || isDivingState) {
    return {
      active: false,
      progress: 0,
      whip: 0,
      swingPulse: 0,
      bodyOffsetX: 0,
      bodyOffsetY: 0,
      bodyTilt: 0,
      cloakFlareX: 0,
      cloakLiftY: 0,
      nailAngle: player.nailAngle ?? 0.44,
      handX: 4,
      handY: 5,
      shoulderX: 4,
      shoulderY: -2,
      eyeSquint: 0,
      eyeShiftX: 0,
      eyeShiftY: 0,
    };
  }

  const totalDur = player.attackAnimDuration ?? (player.attackType === 'dream_nail' ? 0.32 : 0.20);
  const progress = Math.max(0, Math.min(1, 1 - player.attackAnimTimer / totalDur));

  // 3-phase non-linear whip curve matching engine.ts
  let whip = 0;
  let coil = 0;
  if (progress < 0.14) {
    coil = progress / 0.14;
    whip = -0.10 * coil;
  } else if (progress < 0.55) {
    const t = (progress - 0.14) / 0.41;
    whip = -0.10 + 1.05 * (1 - Math.pow(1 - t, 3));
  } else {
    const t = (progress - 0.55) / 0.45;
    whip = 0.95 + 0.05 * Math.sin(t * Math.PI * 0.5);
  }

  // Peak impact curve centered during strike window
  const swingPulse = Math.sin(Math.pow(progress, 0.72) * Math.PI);
  const recoilPush = progress < 0.14 ? -coil : swingPulse;

  let bodyOffsetX = 0;
  let bodyOffsetY = 0;
  let bodyTilt = 0;
  let cloakFlareX = 0;
  let cloakLiftY = 0;
  let nailAngle = player.nailAngle ?? 0;
  let handX = 8;
  let handY = 0;
  let shoulderX = 5;
  let shoulderY = -2;
  let eyeSquint = swingPulse * 0.75;
  let eyeShiftX = 1.4 * swingPulse;
  let eyeShiftY = 0;

  if (player.attackType === 'nail_up') {
    const crouchThenStretch = progress < 0.14 ? 4 * coil : -15 * swingPulse;
    bodyOffsetX = -2 * swingPulse;
    bodyOffsetY = crouchThenStretch;
    bodyTilt = progress < 0.14 ? 0.12 * coil : -0.34 * swingPulse;
    cloakFlareX = -4 * swingPulse;
    cloakLiftY = -8 * swingPulse;
    nailAngle = -0.25 + (-2.35 - (-0.25)) * whip;
    shoulderX = 2;
    shoulderY = -5;
    handX = 5 - Math.sin(whip * 1.4) * 5;
    handY = -12 - swingPulse * 10;
    eyeShiftX = 0.4;
    eyeShiftY = -2.2 * swingPulse;
  } else if (player.attackType === 'nail_down') {
    const isRecoil = player.pogoRecoilAnimTimer > 0;
    const recoilBounce = isRecoil ? -9 * Math.min(1, player.pogoRecoilAnimTimer / 0.12) : 0;
    bodyOffsetY = 9 * swingPulse + recoilBounce;
    bodyTilt = 0.22 * swingPulse;
    cloakFlareX = -6 * swingPulse;
    cloakLiftY = 14 * swingPulse + (isRecoil ? 8 : 0);
    nailAngle = 0.25 + (1.85 - 0.25) * whip;
    shoulderX = 3;
    shoulderY = 1;
    handX = 3;
    handY = 10 + swingPulse * 8 + recoilBounce * 0.5;
    eyeShiftX = 0.4;
    eyeShiftY = 2.2 * swingPulse;
  } else if (player.attackType === 'nail_finisher') {
    bodyOffsetX = recoilPush < 0 ? recoilPush * 6 : recoilPush * 24;
    bodyOffsetY = recoilPush < 0 ? -3 * coil : 5 * swingPulse;
    bodyTilt = recoilPush < 0 ? -0.22 * coil : 0.42 * swingPulse;
    cloakFlareX = -16 * swingPulse;
    cloakLiftY = 5 * swingPulse;
    nailAngle = -2.05 + (1.15 - (-2.05)) * whip;
    shoulderX = 7;
    shoulderY = -2;
    handX = 11 + swingPulse * 9;
    handY = -3 + whip * 6;
    eyeSquint = Math.min(1, swingPulse * 1.1);
    eyeShiftX = 2.1 * swingPulse;
  } else if (player.attackType === 'nail_slash_2') {
    bodyOffsetX = recoilPush < 0 ? recoilPush * 4 : recoilPush * 16;
    bodyOffsetY = -7 * swingPulse;
    bodyTilt = recoilPush < 0 ? 0.16 * coil : -0.28 * swingPulse;
    cloakFlareX = -12 * swingPulse;
    cloakLiftY = -4 * swingPulse;
    nailAngle = 1.05 + (-1.20 - 1.05) * whip;
    shoulderX = 6;
    shoulderY = -1;
    handX = 10 + swingPulse * 7;
    handY = 4 - whip * 10;
    eyeShiftX = 1.8 * swingPulse;
    eyeShiftY = -0.8 * swingPulse;
  } else if (player.attackType === 'dream_nail') {
    bodyOffsetX = recoilPush < 0 ? recoilPush * 5 : recoilPush * 18;
    bodyOffsetY = -2 * swingPulse;
    bodyTilt = recoilPush < 0 ? -0.18 * coil : 0.30 * swingPulse;
    cloakFlareX = -14 * swingPulse;
    nailAngle = -1.95 + (1.25 - (-1.95)) * whip;
    shoulderX = 6;
    shoulderY = -2;
    handX = 10 + swingPulse * 8;
    handY = -1 + whip * 4;
  } else {
    // nail_side
    bodyOffsetX = recoilPush < 0 ? recoilPush * 4 : recoilPush * 17;
    bodyOffsetY = 2.5 * swingPulse;
    bodyTilt = recoilPush < 0 ? -0.15 * coil : 0.31 * swingPulse;
    cloakFlareX = -11 * swingPulse;
    cloakLiftY = 2 * swingPulse;
    nailAngle = -1.35 + (0.92 - (-1.35)) * whip;
    shoulderX = 6;
    shoulderY = -2;
    handX = 10 + swingPulse * 7;
    handY = -2 + whip * 5;
  }

  return {
    active: true,
    progress,
    whip,
    swingPulse,
    bodyOffsetX,
    bodyOffsetY,
    bodyTilt,
    cloakFlareX,
    cloakLiftY,
    nailAngle,
    handX,
    handY,
    shoulderX,
    shoulderY,
    eyeSquint,
    eyeShiftX,
    eyeShiftY,
  };
}

/**
 * Draws articulated 2-segment void legs (stride, lunge stance, jump tuck, apex, fall, land crouch)
 */
function drawArticulatedVoidLegs(
  ctx: CanvasRenderingContext2D,
  player: PlayerRenderTarget,
  atk: AttackKinematics,
  runBlend: number,
  runPhase: number,
  landRatio: number,
  isAirborne: boolean,
  isAscending: boolean,
  isApexFloat: boolean,
  isDash: boolean,
  isDivingState: boolean,
  isShade: boolean,
  offsetX: number,
  offsetY: number
): void {
  ctx.save();
  ctx.translate(offsetX * 0.42, offsetY * 0.4);
  const legFill = '#030712';
  const legInk = isShade ? '#7e22ce' : '#1e293b';

  if (isDash) {
    // Trailing horizontal sprint legs
    drawLegSegment(ctx, -4, 9, -15, 13, -24, 15, legFill, legInk);
    drawLegSegment(ctx, 3, 9, -8, 15, -17, 19, legFill, legInk);
    ctx.restore();
    return;
  }

  if (isDivingState) {
    // Tucked plunge posture
    drawLegSegment(ctx, -5, 8, -9, 14, -6, 20, legFill, legInk);
    drawLegSegment(ctx, 4, 8, 8, 14, 5, 20, legFill, legInk);
    ctx.restore();
    return;
  }

  if (atk.active && !isAirborne && (player.attackType === 'nail_side' || player.attackType === 'nail_slash_2' || player.attackType === 'nail_finisher')) {
    // Fencing lunge combat stance!
    const lunge = atk.swingPulse;
    // Rear braced anchor leg
    drawLegSegment(ctx, -4, 10, -10 - lunge * 4, 17, -13 - lunge * 6, 24, legFill, legInk);
    // Front bent knee lunge leg
    drawLegSegment(ctx, 4, 10, 9 + lunge * 5, 16, 8 + lunge * 6, 24, legFill, legInk);
    ctx.restore();
    return;
  }

  if (isAirborne) {
    if (player.attackType === 'nail_down' && atk.active && player.pogoRecoilAnimTimer > 0) {
      // Springy pogo knee tuck!
      drawLegSegment(ctx, -5, 8, -10, 12, -5, 17, legFill, legInk);
      drawLegSegment(ctx, 4, 8, 9, 12, 4, 17, legFill, legInk);
    } else if (isApexFloat) {
      // Mid-air weightless poise
      drawLegSegment(ctx, -5, 9, -8, 15, -6, 21, legFill, legInk);
      drawLegSegment(ctx, 4, 9, 7, 14, 6, 20, legFill, legInk);
    } else if (isAscending) {
      // Tucked jump legs
      drawLegSegment(ctx, -5, 8, -9, 13, -4, 18, legFill, legInk);
      drawLegSegment(ctx, 3, 7, 9, 12, 6, 17, legFill, legInk);
    } else {
      // Extended reaching falling legs
      drawLegSegment(ctx, -5, 9, -8, 17, -6, 24, legFill, legInk);
      drawLegSegment(ctx, 3, 10, 7, 17, 5, 25, legFill, legInk);
    }
    ctx.restore();
    return;
  }

  // Grounded walk/run blended smoothly with idle & landing crouch
  const crouchOut = Math.sin(landRatio * Math.PI) * 3.5;
  const stride = Math.sin(runPhase) * 8.5 * runBlend;
  const liftA = Math.max(0, Math.cos(runPhase)) * 4.5 * runBlend;
  const liftB = Math.max(0, -Math.cos(runPhase)) * 4.5 * runBlend;

  // Back leg
  drawLegSegment(
    ctx,
    -4 + stride * 0.25,
    10,
    -6 + stride * 0.7 - crouchOut * 0.6,
    17 - liftA * 0.6,
    -5 + stride - crouchOut * 0.4,
    24 - liftA,
    legFill,
    legInk
  );

  // Front leg
  drawLegSegment(
    ctx,
    3 - stride * 0.25,
    10,
    4 - stride * 0.7 + crouchOut * 0.6,
    17 - liftB * 0.6,
    4 - stride + crouchOut * 0.4,
    24 - liftB,
    legFill,
    legInk
  );

  ctx.restore();
}

function drawLegSegment(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  kneeX: number,
  kneeY: number,
  footX: number,
  footY: number,
  fillColor: string,
  inkColor: string
): void {
  ctx.fillStyle = fillColor;
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(hipX - 2.3, hipY);
  ctx.lineTo(kneeX - 2.0, kneeY);
  ctx.lineTo(footX - 1.3, footY);
  ctx.lineTo(footX + 1.6, footY);
  ctx.lineTo(kneeX + 2.0, kneeY);
  ctx.lineTo(hipX + 2.3, hipY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/**
 * Draws an articulated void arm (shoulder -> elbow bend -> wrist/hand)
 */
function drawArticulatedVoidArm(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  hx: number,
  hy: number,
  isShade: boolean,
  thickness: number = 3.6
): void {
  const mx = (sx + hx) * 0.5 - 2.5;
  const my = (sy + hy) * 0.5 + 2.2;
  ctx.save();
  ctx.strokeStyle = '#020617';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = thickness + 1.4;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(mx, my, hx, hy);
  ctx.stroke();

  ctx.strokeStyle = isShade ? '#4c1d95' : '#090d16';
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(mx, my, hx, hy);
  ctx.stroke();

  // Void fist/hand clasping hilt
  ctx.fillStyle = isShade ? '#3b0764' : '#020617';
  ctx.beginPath();
  ctx.arc(hx, hy, thickness * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Traces the sculpted Hallownest-inspired chitin mask & bifurcated swept horns.
 */
function traceSculptedSkullPath(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.moveTo(0, -2.5);
  ctx.bezierCurveTo(10, -2.5, 15.5, -6.5, 15.2, -13.5);
  ctx.quadraticCurveTo(14.5, -18.5, 10.2, -21.5);
  ctx.quadraticCurveTo(17.5, -31.5, 15.5, -42.5);
  ctx.quadraticCurveTo(12.2, -37.5, 10.6, -34.2);
  ctx.lineTo(11.6, -38.5);
  ctx.quadraticCurveTo(7.2, -29.5, 4.2, -23.5);
  ctx.quadraticCurveTo(0, -24.5, -4.2, -23.5);
  ctx.quadraticCurveTo(-7.2, -29.5, -11.6, -38.5);
  ctx.lineTo(-10.6, -34.2);
  ctx.quadraticCurveTo(-12.2, -37.5, -15.5, -42.5);
  ctx.quadraticCurveTo(-17.5, -31.5, -10.2, -21.5);
  ctx.quadraticCurveTo(-14.8, -18.5, -15.2, -13.5);
  ctx.bezierCurveTo(-15.5, -6.5, -10, -2.5, 0, -2.5);
  ctx.closePath();
}

/**
 * Draws the detailed engraved Nail blade with hilt guard, fuller groove, and crisp swing polish.
 */
function drawEngravedNailShape(
  ctx: CanvasRenderingContext2D,
  length: number,
  width: number,
  bladeColor: string,
  edgeColor: string,
  fullerColor: string
): void {
  // Wrapped grip & pommel behind guard
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-7, -width * 0.28, 7, width * 0.56, 2);
  ctx.fill();
  ctx.stroke();

  // Pommel cap
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.arc(-7.5, 0, width * 0.34, 0, Math.PI * 2);
  ctx.fill();

  // Engraved tapered blade
  ctx.fillStyle = bladeColor;
  ctx.beginPath();
  ctx.moveTo(0, -width * 0.55);
  ctx.lineTo(length * 0.65, -width * 0.32);
  ctx.lineTo(length, 0);
  ctx.lineTo(length * 0.65, width * 0.42);
  ctx.lineTo(0, width * 0.55);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = edgeColor;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Central fuller groove
  ctx.strokeStyle = fullerColor;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.lineTo(length * 0.76, 0);
  ctx.stroke();

  // Cross-guard collar
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(-1.5, -width * 0.72, 3.2, width * 1.44, 1.2);
  ctx.fill();
  ctx.stroke();
}

/**
 * Draws a tapered, flowing curved crescent ribbon connecting the Nail's swing history.
 */
function drawCrescentNailSmear(
  ctx: CanvasRenderingContext2D,
  history: { angle: number; alpha: number }[],
  pivotX: number,
  pivotY: number,
  outerRadius: number,
  innerRadius: number,
  smearColor: string
): void {
  if (history.length < 2) return;

  ctx.save();
  ctx.translate(pivotX, pivotY);

  // Outer sweeping ribbon polygon across trail history
  for (let i = 1; i < history.length; i++) {
    const prev = history[i - 1];
    const curr = history[i];
    const a = Math.min(prev.alpha, curr.alpha);
    if (a <= 0.03) continue;

    const frac = i / (history.length - 1);
    const rOut = innerRadius + (outerRadius - innerRadius) * (0.55 + 0.45 * frac);
    const rIn = innerRadius + (outerRadius - innerRadius) * (0.25 * (1 - frac));

    ctx.fillStyle = smearColor;
    ctx.globalAlpha = a * (0.22 + frac * 0.34);
    ctx.beginPath();
    ctx.moveTo(Math.cos(prev.angle) * rIn, Math.sin(prev.angle) * rIn);
    ctx.lineTo(Math.cos(prev.angle) * rOut, Math.sin(prev.angle) * rOut);
    ctx.lineTo(Math.cos(curr.angle) * (rOut + 4), Math.sin(curr.angle) * (rOut + 4));
    ctx.lineTo(Math.cos(curr.angle) * (rIn + 2), Math.sin(curr.angle) * (rIn + 2));
    ctx.closePath();
    ctx.fill();

    // Bright razor leading filament
    if (i >= history.length - 3) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6 * frac;
      ctx.globalAlpha = a * 0.65;
      ctx.beginPath();
      ctx.moveTo(Math.cos(prev.angle) * (rOut - 1), Math.sin(prev.angle) * (rOut - 1));
      ctx.lineTo(Math.cos(curr.angle) * (rOut + 3), Math.sin(curr.angle) * (rOut + 3));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawReconstructedNailAndArm(
  ctx: CanvasRenderingContext2D,
  player: PlayerRenderTarget,
  mods: ComputedCharmModifiers,
  atk: AttackKinematics,
  postureOffsetX: number,
  postureOffsetY: number,
  isDivingState: boolean,
  isDash: boolean,
  isHurt: boolean,
  isShade: boolean,
  runBlend: number,
  runPhase: number,
  idlePhase: number,
  tSec: number,
  lowFx: boolean
): void {
  const nailMetal = (mods.furyOfTheFallen && player.health === 1) ? '#fca5a5' : '#e2e8f0';
  const nailEdge = (mods.furyOfTheFallen && player.health === 1) ? '#ef4444' : '#ffffff';
  const isDreamActive = player.attackType === 'dream_nail' && player.attackAnimTimer > 0;
  const isDream = isDreamActive || player.isChargingDreamNail;

  // 1. Curved Tapered Nail Smear
  if (player.nailTrailHistory && player.nailTrailHistory.length > 1 && !isDivingState) {
    const rBonus = (mods.nailRangeMultiplier - 1.0) * 10;
    const smearColor = isDream
      ? '#f472b6'
      : player.attackType === 'nail_finisher'
        ? '#fde047'
        : player.attackType === 'nail_slash_2'
          ? '#38bdf8'
          : mods.furyOfTheFallen && player.health === 1
            ? '#ef4444'
            : '#e2e8f0';

    const pivotX = atk.active ? atk.handX : 6;
    const pivotY = atk.active ? atk.handY : 2;
    drawCrescentNailSmear(ctx, player.nailTrailHistory, pivotX, pivotY, 52 + rBonus, 16, smearColor);
  }

  // 2. Plunge Dive Posture
  if (isDivingState) {
    const sx = 4 + postureOffsetX * 0.5;
    const sy = -1 + postureOffsetY * 0.5;
    const hx = (Math.random() - 0.5) * 1.5;
    const hy = 12;
    drawArticulatedVoidArm(ctx, sx, sy, hx, hy, isShade, 3.6);
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(Math.PI / 2);
    if (!lowFx) {
      drawAdditiveGlow(ctx, 20, 0, 34, player.state === 'DESCENDING_DARK' ? '#c084fc' : '#bae6fd', 0.65);
    }
    drawEngravedNailShape(
      ctx,
      40,
      8,
      nailMetal,
      player.state === 'DESCENDING_DARK' ? '#c084fc' : '#ffffff',
      player.state === 'DESCENDING_DARK' ? '#a855f7' : '#94a3b8'
    );
    ctx.restore();
    return;
  }

  // 3. Active Attack Posture (Arm + Hand + Rotating Nail)
  if (atk.active) {
    const rBonus = (mods.nailRangeMultiplier - 1.0) * 9;
    const sx = postureOffsetX * 0.72 + atk.shoulderX;
    const sy = postureOffsetY * 0.72 + atk.shoulderY;
    const hx = postureOffsetX * 0.55 + atk.handX;
    const hy = postureOffsetY * 0.55 + atk.handY;

    drawArticulatedVoidArm(ctx, sx, sy, hx, hy, isShade, 3.8);

    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(atk.nailAngle);

    if (player.attackType === 'nail_finisher') {
      if (!lowFx) {
        drawAdditiveGlow(ctx, 28, 0, 36, '#facc15', 0.55);
      }
      drawEngravedNailShape(ctx, 48 + rBonus, 9.8, nailMetal, '#fde047', '#fef08a');
    } else if (player.attackType === 'nail_slash_2') {
      drawEngravedNailShape(ctx, 43 + rBonus, 8.8, nailMetal, '#38bdf8', '#e0f2fe');
    } else if (player.attackType === 'nail_up' || player.attackType === 'nail_down') {
      drawEngravedNailShape(
        ctx,
        46 + rBonus,
        8.8,
        isDream ? '#f472b6' : nailMetal,
        isDream ? '#fde047' : nailEdge,
        isDream ? '#ffffff' : '#94a3b8'
      );
    } else {
      drawEngravedNailShape(
        ctx,
        42 + rBonus + (isDream ? 6 : 0),
        8.4,
        isDream ? '#f472b6' : nailMetal,
        isDream ? '#fde047' : nailEdge,
        isDream ? '#ffffff' : '#94a3b8'
      );
    }
    ctx.restore();
    return;
  }

  // 4. Non-Attacking Poses (with articulated sword arm gripping hilt)
  const sx = postureOffsetX * 0.65 + 4;
  const sy = postureOffsetY * 0.65 - 1;
  let hx = 4;
  let hy = 5;
  let restAngle = 0.48;
  let bladeLen = 23;
  let bladeW = 5.2;
  let bladeColor = nailMetal;
  let edgeColor = 'rgba(255, 255, 255, 0.8)';
  let fullerColor = '#64748b';

  if (player.isChargingDreamNail) {
    hx = 6;
    hy = Math.sin(tSec * 16) * 1.6;
    restAngle = -0.35 + Math.sin(tSec * 12) * 0.06;
    bladeLen = 28;
    bladeW = 5.6;
    bladeColor = '#f472b6';
    edgeColor = '#fde047';
    fullerColor = '#ffffff';
    if (!lowFx) drawAdditiveGlow(ctx, 18, 4, 26, '#f472b6', 0.6);
  } else if (player.focusTimer > 0) {
    hx = 3;
    hy = 7 + Math.sin(tSec * 11) * 0.6;
    restAngle = 1.05;
    edgeColor = '#bae6fd';
  } else if (isDash) {
    hx = -3;
    hy = 4;
    restAngle = Math.PI - 0.30;
    bladeLen = 25;
    edgeColor = isShade ? '#c084fc' : '#ffffff';
  } else if (isHurt || player.invulnTimer > 0.8) {
    hx = 2;
    hy = 4;
    restAngle = -0.35;
    edgeColor = '#fca5a5';
  } else if (!player.isGrounded && player.vy < -40) {
    hx = 4;
    hy = 3;
    restAngle = 0.42;
  } else if (!player.isGrounded && player.vy > 80) {
    hx = 5;
    hy = 1;
    restAngle = 0.78 + Math.sin(tSec * 22) * 0.06;
  } else {
    const walkArmX = runBlend * Math.sin(runPhase) * 2.4;
    const walkArmY = runBlend * Math.abs(Math.cos(runPhase)) * 1.4 + (1 - runBlend) * Math.sin(idlePhase) * 0.7;
    const walkTilt = runBlend * Math.sin(runPhase) * 0.12;
    hx = 4 + walkArmX;
    hy = 5 + walkArmY;
    restAngle = 0.46 + walkTilt;
  }

  drawArticulatedVoidArm(ctx, sx, sy, hx, hy, isShade, 3.3);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(restAngle);
  drawEngravedNailShape(ctx, bladeLen, bladeW, bladeColor, edgeColor, fullerColor);
  ctx.restore();
}
