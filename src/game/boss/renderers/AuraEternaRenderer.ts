import { BossPhase } from '../types';
import { drawAdditiveGlow, isLowFxMode } from '../../graphics/GlowCache';
import type { AuraEternaAI } from '../AuraEternaAI';

export function renderAuraEternaBoss(
  ctx: CanvasRenderingContext2D,
  boss: AuraEternaAI,
  camY: number = 0
): void {
  const lowFx = isLowFxMode();

  // 1. Environmental Projectiles & Hazards (zero-allocation indexed loops)
  for (let i = 0; i < boss.vortices.length; i++) boss.vortices[i].draw(ctx, camY);
  for (let i = 0; i < boss.finalRays.length; i++) boss.finalRays[i].draw(ctx, camY);
  for (let i = 0; i < boss.wingDiveTrails.length; i++) boss.wingDiveTrails[i].draw(ctx, camY);
  for (let i = 0; i < boss.celestialSpears.length; i++) boss.celestialSpears[i].draw(ctx, camY);
  for (let i = 0; i < boss.lightSpheres.length; i++) boss.lightSpheres[i].draw(ctx, camY);
  for (let i = 0; i < boss.lightBursts.length; i++) boss.lightBursts[i].draw(ctx, camY);
  for (let i = 0; i < boss.lightSpecters.length; i++) boss.lightSpecters[i].draw(ctx, camY);
  for (let i = 0; i < boss.homingBolts.length; i++) boss.homingBolts[i].draw(ctx, camY);
  for (let i = 0; i < boss.crystals.length; i++) boss.crystals[i].draw(ctx, camY);

  // 2. Mirror Clones (lightweight silhouette — avoids 5x full wing/halo overdraw)
  for (let i = 0; i < boss.mirrorClones.length; i++) {
    const clone = boss.mirrorClones[i];
    renderAuraGhost(ctx, clone.x, clone.y - camY, clone.alpha * 0.52, true, clone.facing, boss.wingFlapTime, boss.haloRotation);
  }

  // 3. Defeat Shards
  if (boss.defeatFragments.length > 0) {
    ctx.save();
    for (let i = 0; i < boss.defeatFragments.length; i++) {
      const frag = boss.defeatFragments[i];
      const fy = frag.y - camY;
      const alpha = Math.max(0, Math.min(1, frag.alpha));
      if (!lowFx) {
        drawAdditiveGlow(ctx, frag.x, fy, frag.size * 2.2, '#fbbf24', alpha * 0.45);
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(frag.x, fy);
      ctx.rotate(frag.rot);

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -frag.size);
      ctx.lineTo(frag.size * 0.6, 0);
      ctx.lineTo(0, frag.size);
      ctx.lineTo(-frag.size * 0.6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  if (boss.teleportAlpha <= 0) return;

  const drawY = boss.y - camY;
  const isP2 = boss.phase === BossPhase.PHASE_2;

  ctx.save();
  ctx.globalAlpha = boss.teleportAlpha;

  // 4. Motion Afterimages (lightweight silhouette — avoids 7x full body redraw)
  for (let i = 0; i < boss.afterimages.length; i++) {
    const ai = boss.afterimages[i];
    renderAuraGhost(ctx, ai.x, ai.y - camY, ai.alpha * 0.36, isP2, ai.scaleX, boss.wingFlapTime, boss.haloRotation);
  }

  // 5. Sacred Golden Telegraph Glyph Sigil (Clear anticipation warning before attacks)
  if (boss.isTelegraphing && !boss.isDefeated) {
    const tMax = Math.max(0.25, boss.attackTelegraphMax || 0.54);
    const tProg = Math.max(0, Math.min(1, boss.attackTelegraphTimer / tMax));
    const sigilR = 46 + (1 - tProg) * 44;
    if (!lowFx) {
      drawAdditiveGlow(ctx, boss.x, drawY - 12, sigilR + 28, isP2 ? '#f472b6' : '#facc15', 0.50 * (1 - tProg * 0.25));
    }
    ctx.save();
    ctx.translate(boss.x, drawY - 12);

    // Outer converging warning ring (snaps onto boss right as attack fires)
    const outerR = 32 + tProg * 78;
    ctx.strokeStyle = isP2 ? 'rgba(255, 180, 210, 0.92)' : 'rgba(255, 244, 150, 0.92)';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(boss.stateTimer * 5.2);
    ctx.strokeStyle = isP2 ? 'rgba(244, 114, 182, 0.92)' : 'rgba(250, 204, 21, 0.92)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, sigilR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2.0;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (sigilR - 12), Math.sin(a) * (sigilR - 12));
      ctx.lineTo(Math.cos(a) * (sigilR + 14), Math.sin(a) * (sigilR + 14));
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. Divine Parry Golden Shield Aura
  if (boss.isParryStance) {
    if (!lowFx) {
      drawAdditiveGlow(ctx, boss.x, drawY, 105, '#facc15', 0.55);
    }
    ctx.save();
    const shieldR = 68 + Math.sin(boss.stateTimer * 20) * 4;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(boss.x, drawY, shieldR, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating sacred geometry parry runes
    ctx.translate(boss.x, drawY);
    ctx.rotate(boss.stateTimer * 3.5);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.6;
    for (let r = 0; r < 6; r++) {
      const a = (r * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (shieldR - 8), Math.sin(a) * (shieldR - 8));
      ctx.lineTo(Math.cos(a) * (shieldR + 8), Math.sin(a) * (shieldR + 8));
      ctx.stroke();
    }
    ctx.restore();
  }

  // 7. Main Boss Figure
  renderAuraBody(ctx, boss, boss.x, drawY, 1.0, isP2, boss.facing, lowFx, true);

  ctx.restore();
}

function renderAuraGhost(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  alpha: number,
  isP2: boolean,
  scaleX: number,
  wingFlapTime: number,
  haloRotation: number
): void {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(bx, by);
  ctx.scale(scaleX, 1);

  const tint = isP2 ? '#d946ef' : '#a855f7';
  const rim = isP2 ? '#fde047' : '#c084fc';

  // Simplified halo ring
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, -36, isP2 ? 78 : 66, 0, Math.PI * 2);
  ctx.stroke();

  // Simplified 3-prong wing silhouette per side (single batched path)
  const flap = Math.sin(wingFlapTime) * 0.2;
  ctx.fillStyle = tint;
  for (let side = -1; side <= 1; side += 2) {
    ctx.save();
    ctx.translate(side * 14, -14);
    ctx.rotate(side * (-0.45 + flap));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(side * 55, -34, side * 118, -8);
    ctx.quadraticCurveTo(side * 64, 18, 0, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Flowing cloak silhouette + triple-horned mask
  ctx.fillStyle = isP2 ? '#3b0764' : '#1e1b4b';
  ctx.beginPath();
  ctx.moveTo(-18, -12);
  ctx.lineTo(18, -12);
  ctx.lineTo(24, 46);
  ctx.lineTo(0, 88);
  ctx.lineTo(-24, 46);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.ellipse(0, -34, 18, 22, 0, 0, Math.PI * 2);
  ctx.moveTo(-5, -50); ctx.lineTo(0, -76); ctx.lineTo(5, -50);
  ctx.moveTo(-11, -46); ctx.quadraticCurveTo(-24, -68, -32, -98); ctx.quadraticCurveTo(-16, -74, -5, -52);
  ctx.moveTo(11, -46); ctx.quadraticCurveTo(24, -68, 32, -98); ctx.quadraticCurveTo(16, -74, 5, -52);
  ctx.fill();

  // Faint halo notch spin hint
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.5;
  const r = isP2 ? 78 : 66;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = haloRotation + (i * Math.PI) / 2;
    ctx.moveTo(Math.cos(a) * r, -36 + Math.sin(a) * r);
    ctx.lineTo(Math.cos(a) * (r + 16), -36 + Math.sin(a) * (r + 16));
  }
  ctx.stroke();

  ctx.restore();
}

function renderAuraBody(
  ctx: CanvasRenderingContext2D,
  boss: AuraEternaAI,
  bx: number,
  by: number,
  alpha: number,
  isP2: boolean,
  scaleX: number,
  lowFx: boolean,
  allowDiveStretch: boolean
): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(bx, by);

  if (!lowFx && alpha > 0.6) {
    drawAdditiveGlow(
      ctx,
      0,
      -20,
      isP2 ? (boss.isAscendedClimax ? 165 : 145) : 120,
      isP2 ? '#d946ef' : '#fbbf24',
      isP2 ? 0.34 : 0.28
    );
    drawAdditiveGlow(ctx, 0, -20, 88, '#fef08a', 0.25);
  }

  if (boss.archBackProgress > 0) {
    ctx.rotate(-0.25 * boss.archBackProgress * scaleX);
  } else if (boss.isDiving && allowDiveStretch) {
    ctx.rotate(boss.diveAngle + (scaleX < 0 ? Math.PI : 0));
    ctx.scale(1.18, 0.86);
  } else if (Math.abs(boss.bodyTilt) > 0.005) {
    ctx.rotate(boss.bodyTilt * scaleX);
  }

  ctx.scale(scaleX, 1);

  const isFlash = boss.whiteFlashTimer > 0 && alpha > 0.8;

  drawSolarMandalaHalo(ctx, boss, isP2, lowFx);
  drawOrbitingDiamonds(ctx, boss, isP2);
  drawDivineAngelicWings(ctx, boss, isP2, isFlash, lowFx);
  drawVoidSilkRobes(ctx, boss, isP2, isFlash);
  drawRadiantChestCore(ctx, boss, isP2, isFlash, lowFx);
  drawSacredTripleHornMask(ctx, isP2, isFlash);

  ctx.restore();
}

function drawSolarMandalaHalo(ctx: CanvasRenderingContext2D, boss: AuraEternaAI, isP2: boolean, lowFx: boolean): void {
  ctx.save();
  ctx.translate(0, -36);

  const haloR = isP2 ? (boss.isAscendedClimax ? 96 : 88) : 74;

  // Outer rotating solar spokes & crown pearls (batched into 4 draw calls)
  ctx.save();
  ctx.rotate(boss.haloRotation);
  const inner = haloR * 0.76;
  const majorOuter = haloR + (boss.isAscendedClimax ? 44 : 36);
  const minorOuter = haloR + 18;

  // Major rays
  ctx.strokeStyle = isP2 ? '#fbbf24' : '#fef08a';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let i = 0; i < 16; i += 2) {
    const angle = (i * Math.PI) / 8;
    const c = Math.cos(angle), s = Math.sin(angle);
    ctx.moveTo(c * inner, s * inner);
    ctx.lineTo(c * majorOuter, s * majorOuter);
  }
  ctx.stroke();

  // Minor rays
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 1; i < 16; i += 2) {
    const angle = (i * Math.PI) / 8;
    const c = Math.cos(angle), s = Math.sin(angle);
    ctx.moveTo(c * inner, s * inner);
    ctx.lineTo(c * minorOuter, s * minorOuter);
  }
  ctx.stroke();

  // Crown pearls (single batched fill)
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 16; i += 2) {
    const angle = (i * Math.PI) / 8;
    const px = Math.cos(angle) * majorOuter;
    const py = Math.sin(angle) * majorOuter;
    ctx.moveTo(px + 3.5, py);
    ctx.arc(px, py, 3.5, 0, Math.PI * 2);
  }
  ctx.fill();

  ctx.strokeStyle = isP2 ? 'rgba(251, 191, 36, 0.92)' : 'rgba(254, 240, 138, 0.8)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, haloR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Counter-rotating sacred filigree ring (batched ticks, zero setLineDash)
  ctx.save();
  ctx.rotate(boss.haloCounterRotation);
  ctx.strokeStyle = isP2 ? 'rgba(217, 70, 239, 0.65)' : 'rgba(251, 191, 36, 0.52)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(0, 0, haloR * 0.68, 0, Math.PI * 2);
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI * 2) / 12;
    const c = Math.cos(a), s = Math.sin(a);
    ctx.moveTo(c * (haloR * 0.62), s * (haloR * 0.62));
    ctx.lineTo(c * (haloR * 0.72), s * (haloR * 0.72));
  }
  ctx.stroke();

  ctx.strokeStyle = isP2 ? 'rgba(217, 70, 239, 0.35)' : 'rgba(251, 191, 36, 0.32)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, haloR * 0.84, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (isP2) {
    if (!lowFx) {
      drawAdditiveGlow(ctx, 0, 0, haloR * 0.62, '#d946ef', 0.32);
    } else {
      ctx.fillStyle = 'rgba(217, 70, 239, 0.16)';
      ctx.beginPath();
      ctx.arc(0, 0, haloR * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawOrbitingDiamonds(
  ctx: CanvasRenderingContext2D,
  boss: AuraEternaAI,
  isP2: boolean
): void {
  ctx.save();
  const count = isP2 ? (boss.isAscendedClimax ? 8 : 6) : 4;
  const orbitR = boss.isAscendedClimax ? 112 : 100;

  for (let i = 0; i < count; i++) {
    const angle = boss.orbitDiamondsAngle + (i * Math.PI * 2) / count;
    const dx = Math.cos(angle) * orbitR;
    const dy = Math.sin(angle) * (orbitR * 0.42) - 22;

    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(angle + Math.PI / 4);

    // Dual-facet prism diamond
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isP2 ? '#fde047' : '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isP2 ? '#f59e0b' : '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 10);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
  }
  ctx.restore();
}

function drawDivineAngelicWings(
  ctx: CanvasRenderingContext2D,
  boss: AuraEternaAI,
  isP2: boolean,
  isFlash: boolean,
  lowFx: boolean
): void {
  ctx.save();

  const droop = boss.wingDroopAngle + (boss.isDefeated ? 0.75 : 0);
  const baseFlap = boss.isVulnerable || boss.isDefeated ? 0 : Math.sin(boss.wingFlapTime) * 0.22;
  const breathe = boss.isVulnerable || boss.isDefeated ? 0 : Math.sin(boss.wingBreathingTime) * 0.08;

  const wingAngle0 = boss.isDiving ? -0.2 : -0.9 + baseFlap + breathe + droop * 0.85;
  const wingAngle1 = boss.isDiving ? -0.05 : -0.48 + baseFlap * 0.8 + droop * 0.95;
  const wingAngle2 = boss.isDiving ? 0.1 : -0.06 + baseFlap * 0.6 - breathe + droop * 1.1;

  const tipColor = isFlash ? '#ffffff' : isP2 ? '#fbbf24' : '#fde047';
  const outlineColor = isFlash ? '#ffffff' : isP2 ? '#f59e0b' : '#eab308';
  const layerFill = isFlash ? '#ffffff' : isP2 ? '#d946ef' : '#c084fc';

  const drawWingLayer = (side: number, wIdx: number, wAngle: number, length: number, width: number, spread: number) => {
    ctx.save();
    ctx.translate(side * 14, -18 + wIdx * 6);
    ctx.rotate(side * wAngle);

    // Outer tip silhouette batched for speed
    ctx.fillStyle = wIdx === 0 ? tipColor : layerFill;
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 1.9;
    const featherCount = lowFx ? 3 : 4;
    for (let f = 0; f < featherCount; f++) {
      const fRatio = 1 - f * 0.16;
      const fLen = length * fRatio;
      const fWidth = width * (1 - f * 0.12);
      const fAngle = side * (f * spread);

      ctx.save();
      ctx.rotate(fAngle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * (fLen * 0.45), -fWidth * 0.8, side * fLen, 0);
      ctx.quadraticCurveTo(side * (fLen * 0.5), fWidth * 0.5, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!isFlash && !lowFx) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(side * (fLen * 0.84), -1);
        ctx.stroke();
        ctx.strokeStyle = outlineColor;
        ctx.lineWidth = 1.9;
      }
      ctx.restore();
    }

    ctx.restore();
  };

  for (let side = -1; side <= 1; side += 2) {
    drawWingLayer(side, 0, wingAngle0, 125, 32, 0.15);
    drawWingLayer(side, 1, wingAngle1, 105, 28, 0.12);
    drawWingLayer(side, 2, wingAngle2, 85, 22, 0.1);
  }
  ctx.restore();
}

function drawVoidSilkRobes(
  ctx: CanvasRenderingContext2D,
  boss: AuraEternaAI,
  isP2: boolean,
  isFlash: boolean
): void {
  ctx.save();
  const wind = Math.sin(boss.clothWaveTime);
  const wind2 = Math.cos(boss.clothWaveTime * 1.4);

  // Secondary floating silk shoulder ribbons
  ctx.strokeStyle = isFlash ? '#ffffff' : isP2 ? '#e879f9' : '#a855f7';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-18, -6);
  ctx.quadraticCurveTo(-34 + wind * 8, 28, -28 + wind2 * 11, 64);
  ctx.moveTo(18, -6);
  ctx.quadraticCurveTo(34 + wind * 8, 28, 28 + wind2 * 11, 64);
  ctx.stroke();

  // Base obsidian cloak
  ctx.fillStyle = isFlash ? '#ffffff' : '#0b0a17';
  ctx.beginPath();
  ctx.moveTo(-18, -12);
  ctx.lineTo(18, -12);
  ctx.lineTo(26, 42);
  ctx.lineTo(18 + wind * 4, 82);
  ctx.lineTo(9 + wind * 2, 50);
  ctx.lineTo(0 + wind * 6, 94);
  ctx.lineTo(-9 + wind * 2, 52);
  ctx.lineTo(-18 + wind * 4, 80);
  ctx.lineTo(-26, 42);
  ctx.closePath();
  ctx.fill();

  if (!isFlash) {
    // Upper indigo mantle drape
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.moveTo(-18, -12);
    ctx.lineTo(18, -12);
    ctx.lineTo(23, 30);
    ctx.lineTo(0, 38);
    ctx.lineTo(-23, 30);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = isP2 ? '#a855f7' : '#6b21a8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-18, -12);
  ctx.lineTo(18, -12);
  ctx.lineTo(26, 42);
  ctx.lineTo(18 + wind * 4, 82);
  ctx.lineTo(9 + wind * 2, 50);
  ctx.lineTo(0 + wind * 6, 94);
  ctx.lineTo(-9 + wind * 2, 52);
  ctx.lineTo(-18 + wind * 4, 80);
  ctx.lineTo(-26, 42);
  ctx.closePath();
  ctx.stroke();

  // Golden chest filigree chevron
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-14, 8);
  ctx.lineTo(0, 32);
  ctx.lineTo(14, 8);
  ctx.stroke();

  ctx.restore();
}

function drawRadiantChestCore(
  ctx: CanvasRenderingContext2D,
  boss: AuraEternaAI,
  isP2: boolean,
  isFlash: boolean,
  lowFx: boolean
): void {
  ctx.save();
  ctx.translate(0, -6);

  ctx.fillStyle = isFlash ? '#ffffff' : '#eab308';
  ctx.beginPath();
  ctx.moveTo(-16, -14);
  ctx.lineTo(16, -14);
  ctx.lineTo(11, 4);
  ctx.lineTo(-11, 4);
  ctx.closePath();
  ctx.fill();

  if (!isFlash) {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(-8, -14);
    ctx.lineTo(8, -14);
    ctx.lineTo(5, 3);
    ctx.lineTo(-5, 3);
    ctx.closePath();
    ctx.fill();
  }

  const pulse = 1 + Math.sin(boss.heartPulseTime) * 0.18;
  const r = (isP2 ? 9 : 7.5) * pulse;

  if (!lowFx) {
    drawAdditiveGlow(ctx, 0, -4, r * 3.4, isP2 ? '#d946ef' : '#fbbf24', 0.65);
  }

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -4, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isP2 ? '#fef08a' : '#facc15';
  ctx.beginPath();
  ctx.arc(0, -4, r * 0.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSacredTripleHornMask(ctx: CanvasRenderingContext2D, isP2: boolean, isFlash: boolean): void {
  ctx.save();
  ctx.translate(0, -34);

  // Shaded porcelain vessel mask (zero gradient allocations)
  ctx.fillStyle = isFlash ? '#ffffff' : '#cbd5e1';
  ctx.beginPath();
  ctx.ellipse(0, 0, 19, 23, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!isFlash) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(-2, -2, 16.5, 20.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central Crown Horn
  ctx.fillStyle = isFlash ? '#ffffff' : '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(-6, -18);
  ctx.lineTo(0, -46);
  ctx.lineTo(6, -18);
  ctx.closePath();
  ctx.fill();

  // Left Curved Vessel Horn
  ctx.beginPath();
  ctx.moveTo(-12, -14);
  ctx.quadraticCurveTo(-28, -38, -36, -72);
  ctx.quadraticCurveTo(-18, -46, -5, -20);
  ctx.closePath();
  ctx.fill();

  // Right Curved Vessel Horn
  ctx.beginPath();
  ctx.moveTo(12, -14);
  ctx.quadraticCurveTo(28, -38, 36, -72);
  ctx.quadraticCurveTo(18, -46, 5, -20);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-16, -26);
  ctx.lineTo(-24, -48);
  ctx.moveTo(16, -26);
  ctx.lineTo(24, -48);
  ctx.stroke();

  if (isP2) {
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(0, -10);
    ctx.moveTo(-4, -14);
    ctx.lineTo(4, -14);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -14, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hollow Abyss Eye Slits
  ctx.fillStyle = '#05070c';
  ctx.beginPath();
  ctx.ellipse(-7, 2, 4.2, 7.5, -0.22, 0, Math.PI * 2);
  ctx.ellipse(7, 2, 4.2, 7.5, 0.22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isP2 ? '#fef08a' : '#ffffff';
  ctx.beginPath();
  ctx.arc(-7, 2, 1.8, 0, Math.PI * 2);
  ctx.arc(7, 2, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

