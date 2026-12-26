import { GAME_WIDTH } from '../constants';
import { ComputedCharmModifiers } from '../../charms/types';
import { SettingsManager, KnightSkinMode } from '../settings';
import { drawAdditiveGlow, drawLayeredBeam, getGlowSprite, isLowFxMode } from './GlowCache';
import { drawReconstructedKnight } from './ReconstructedKnightRenderer';

export interface PlayerRenderTarget {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: number;
  squashX: number;
  squashY: number;
  isGrounded: boolean;
  state: string;
  soul: number;
  health: number;
  invulnTimer: number;
  hitFlashTimer: number;
  hitImpactAnimTimer: number;
  pogoRecoilAnimTimer: number;
  doubleJumpAnimTimer: number;
  focusTimer: number;
  attackAnimTimer: number;
  attackType: string;
  isChargingDreamNail: boolean;
  hasCounterBuff: boolean;
  dreamshieldAngle: number;
  nailAngle?: number;
  nailTrailHistory?: { angle: number; alpha: number }[];
  afterimages: { x: number; y: number; alpha: number; facing: number; isShade: boolean }[];
  weaverSpiders: { x: number; y: number }[];
  attackAnimDuration?: number;
  runBlend?: number;
  landAnimTimer?: number;
  turnAnimTimer?: number;
  animTime?: number;
}

export interface HitboxRenderTarget {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  maxTime: number;
  timer: number;
  type: string;
  facing: number;
  scale: number;
  active: boolean;
}

export function drawPlayerEntity(
  ctx: CanvasRenderingContext2D,
  player: PlayerRenderTarget,
  mods: ComputedCharmModifiers,
  flashSetting: 'normal' | 'soft' | 'off' = 'normal',
  knightSkin: KnightSkinMode = 'reconstructed'
): void {
  if (knightSkin === 'reconstructed') {
    drawReconstructedKnight(ctx, player, mods, flashSetting);
    return;
  }

  const lowFx = isLowFxMode();
  const now = performance.now();

  // 1. Trailing afterimages (zero micro-glow overdraw)
  for (const ghost of player.afterimages) {
    ctx.save();
    ctx.translate(ghost.x + player.w / 2, ghost.y + player.h / 2);
    ctx.scale(ghost.facing, 1);
    ctx.globalAlpha = ghost.alpha;
    ctx.fillStyle = ghost.isShade ? '#050816' : '#475569';

    ctx.beginPath();
    ctx.ellipse(0, -12, 15, 11, 0, 0, Math.PI * 2);
    ctx.moveTo(-8, -18);
    ctx.quadraticCurveTo(-16, -32, -12, -40);
    ctx.quadraticCurveTo(-5, -28, -2, -22);
    ctx.moveTo(8, -18);
    ctx.quadraticCurveTo(16, -32, 12, -40);
    ctx.quadraticCurveTo(5, -28, 2, -22);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(10, -5);
    ctx.lineTo(15, 10);
    ctx.lineTo(8, 15);
    ctx.lineTo(-14, 2);
    ctx.fill();
    ctx.restore();
  }

  if (player.invulnTimer > 0 && Math.floor(now / 50) % 2 === 0) return;

  ctx.save();

  // 2. Escuta aura ring (zero setLineDash)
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

  // 4. Grimmchild familiar
  if (mods.grimmchild) {
    const gcx = player.x - player.facing * 35;
    const gcy = player.y - 25 + Math.sin(now / 150) * 8;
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

  // 5. Weaver spiders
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

  // Subtle ambient rim glow behind the Knight
  if (!lowFx) {
    const auraColor =
      player.state === 'SHADE_DASHING' ? '#a855f7' :
      mods.furyOfTheFallen && player.health === 1 ? '#ef4444' :
      player.hasCounterBuff ? '#facc15' : '#7dd3fc';
    drawAdditiveGlow(ctx, 0, -4, 46, auraColor, player.state === 'SHADE_DASHING' ? 0.5 : 0.22);
  }

  // 6. Monarch Wings (Back layer)
  if (player.doubleJumpAnimTimer > 0) {
    const alpha = player.doubleJumpAnimTimer / 0.35;
    const wingFlap = Math.sin(player.doubleJumpAnimTimer * 26) * 7;
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.88})`;
    ctx.strokeStyle = `rgba(186, 230, 253, ${alpha})`;
    ctx.lineWidth = 1.8;

    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.quadraticCurveTo(-45, -35 + wingFlap, -56, -20 + wingFlap);
    ctx.quadraticCurveTo(-40, 5, -10, 8);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-10, 5);
    ctx.quadraticCurveTo(-36, 20 + wingFlap * 0.6, -46, 30 + wingFlap * 0.6);
    ctx.quadraticCurveTo(-30, 35, -10, 15);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 7. Focus Aura with Rotating Soul Mandala & Swirling Wisps
  if (player.focusTimer > 0) {
    ctx.save();
    const pulse = Math.sin(now / 60) * 6;
    const focusR = 40 + pulse;
    if (!lowFx) {
      drawAdditiveGlow(ctx, 0, -2, focusR + 24, mods.baldurShellDuringFocus ? '#94a3b8' : '#e0f2fe', 0.45);
    }
    ctx.fillStyle = mods.baldurShellDuringFocus ? 'rgba(148, 163, 184, 0.36)' : 'rgba(224, 242, 254, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, focusR, 0, Math.PI * 2);
    ctx.fill();

    // Converging spiraling soul wisps
    const wispColor = mods.baldurShellDuringFocus ? '#e2e8f0' : '#ffffff';
    ctx.fillStyle = wispColor;
    const wispCount = lowFx ? 3 : 6;
    for (let i = 0; i < wispCount; i++) {
      const cycle = ((now / 700 + i / wispCount) % 1);
      const orbitR = (1 - cycle) * (focusR + 18);
      const ang = cycle * Math.PI * 3.5 + i * ((Math.PI * 2) / wispCount);
      ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.85;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * orbitR, Math.sin(ang) * orbitR - 4, 2.5 + (1 - cycle) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.rotate((now / 400) % (Math.PI * 2));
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

  // Velocity Wind Streaks during Dash / Dive
  if (player.state === 'DASHING' || player.state === 'SHADE_DASHING' || player.state === 'DIVING' || player.state === 'DESCENDING_DARK') {
    ctx.save();
    const isVert = player.state === 'DIVING' || player.state === 'DESCENDING_DARK';
    ctx.strokeStyle = player.state === 'SHADE_DASHING' || player.state === 'DESCENDING_DARK'
      ? 'rgba(192, 132, 252, 0.55)'
      : 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let s = 0; s < 3; s++) {
      const offset = (s - 1) * 14;
      const phase = ((now / 120 + s * 0.37) % 1) * 28;
      if (isVert) {
        ctx.moveTo(offset, -18 - phase);
        ctx.lineTo(offset, -42 - phase);
      } else {
        ctx.moveTo(-18 - phase, offset - 4);
        ctx.lineTo(-48 - phase, offset - 4);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  const isShade = player.state === 'SHADE_DASHING';
  const isDivingState = player.state === 'DIVING' || player.state === 'DESCENDING_DARK';

  // 8. Hit Flash Silhouette (uses pre-passed setting, zero SettingsManager.load per frame)
  if (player.hitFlashTimer > 0 && flashSetting !== 'off') {
    ctx.save();
    ctx.globalAlpha = flashSetting === 'soft' ? 0.45 : 1.0;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';

    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(10, -5);
    ctx.quadraticCurveTo(16, 8, 14, 18);
    ctx.lineTo(8, 20);
    ctx.lineTo(3, 15);
    ctx.lineTo(-2, 22);
    ctx.lineTo(-8, 16);
    ctx.quadraticCurveTo(-10, 22, -20, 16);
    ctx.quadraticCurveTo(-15, 6, -14, 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(0, -12, 15, 11, 0, 0, Math.PI * 2);
    ctx.moveTo(-8, -18);
    ctx.quadraticCurveTo(-17, -33, -13, -42);
    ctx.quadraticCurveTo(-5, -29, -2, -22);
    ctx.moveTo(8, -18);
    ctx.quadraticCurveTo(17, -33, 13, -42);
    ctx.quadraticCurveTo(5, -29, 2, -22);
    ctx.fill();

    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -5);
    ctx.lineTo(28, -22);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return;
  }

  const isAirborne = !player.isGrounded;
  const isAscending = isAirborne && player.vy < 0;
  const isDescending = isAirborne && player.vy > 0;

  // Ethereal secondary Monarch Wing flare
  if (player.doubleJumpAnimTimer > 0) {
    ctx.save();
    const wingAlpha = Math.min(1, player.doubleJumpAnimTimer / 0.25);
    const wingFlap = Math.sin(player.doubleJumpAnimTimer * 26) * 7;
    ctx.globalAlpha = wingAlpha * 0.85;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.quadraticCurveTo(-26, -26 + wingFlap, -36, -8 + wingFlap);
    ctx.quadraticCurveTo(-24, 6, -6, 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, -6);
    ctx.quadraticCurveTo(26, -26 + wingFlap, 36, -8 + wingFlap);
    ctx.quadraticCurveTo(24, 6, 6, 2);
    ctx.fill();
    ctx.restore();
  }

  // 9. Aerodynamic Multi-Layered Cloak
  const runFlutter = player.vx !== 0 ? Math.sin(now / 50) * 5 : Math.sin(now / 220) * 2;
  let fallBillow = 0;
  if (isAscending) {
    fallBillow = -8;
  } else if (isDescending) {
    fallBillow = Math.min(18, player.vy * 0.02) + Math.sin(now / 40) * 3;
  }
  const cloakBack = -20 + player.vx * -0.015 + runFlutter - fallBillow;

  // Dark inner lining for depth
  ctx.fillStyle = isShade ? '#090516' : '#0f172a';
  ctx.beginPath();
  ctx.moveTo(-8, -3);
  ctx.lineTo(10, -4);
  ctx.lineTo(12, 20);
  ctx.lineTo(-14, 19);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = isShade
    ? '#2e1065'
    : mods.voidHeartEmpowerment
    ? '#0f172a'
    : '#334155';
  ctx.beginPath();
  ctx.moveTo(-10, -5);
  ctx.lineTo(10, -5);
  ctx.quadraticCurveTo(16, 8, 14, 18);
  ctx.lineTo(8, 20);
  ctx.lineTo(3, 15);
  ctx.lineTo(-2, 22);
  ctx.lineTo(-8, 16);
  ctx.quadraticCurveTo(cloakBack * 0.5, 22, cloakBack, 16 + runFlutter * 0.5);
  ctx.quadraticCurveTo(-15, 6, -14, 2);
  ctx.fill();

  // Upper shoulder highlight band
  ctx.fillStyle = isShade
    ? 'rgba(109, 40, 217, 0.35)'
    : mods.voidHeartEmpowerment
    ? 'rgba(30, 41, 59, 0.5)'
    : 'rgba(100, 116, 139, 0.38)';
  ctx.beginPath();
  ctx.moveTo(-10, -5);
  ctx.lineTo(10, -5);
  ctx.lineTo(12, 4);
  ctx.lineTo(-13, 3);
  ctx.closePath();
  ctx.fill();

  // Cloak rim & fold creases
  ctx.strokeStyle = isShade ? '#a855f7' : '#475569';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Trailing velocity cloak ribbon streamer
  const speedRatio = Math.min(1, Math.hypot(player.vx, player.vy) / 550);
  if (speedRatio > 0.15) {
    ctx.save();
    ctx.strokeStyle = isShade ? 'rgba(168, 85, 247, 0.65)' : 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cloakBack * 0.7, 13);
    ctx.quadraticCurveTo(
      cloakBack - 12 * speedRatio,
      16 + Math.sin(now / 55) * 6,
      cloakBack - 24 * speedRatio,
      14 + Math.cos(now / 48) * 8 - fallBillow * 0.4
    );
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = isShade ? '#581c87' : '#0f172a';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.quadraticCurveTo(3, 10, 2, 17);
  ctx.moveTo(-5, 0);
  ctx.quadraticCurveTo(-3, 9, -4, 15);
  ctx.stroke();

  // 10. Body Kinematics, Legs & Mask (synchronized 3-phase swing + runBlend + land/turn)
  const tSec = player.animTime ?? now / 1000;
  const runBlend = player.runBlend ?? (player.isGrounded && Math.abs(player.vx) > 15 ? 1 : 0);
  const landRatio = player.landAnimTimer ? Math.max(0, Math.min(1, player.landAnimTimer / 0.16)) : 0;
  const isMoving = runBlend > 0.2 && player.isGrounded;
  const idleBreath = (!isMoving && player.isGrounded && player.attackAnimTimer <= 0) ? Math.sin(tSec * 2.8) * 1.4 : 0;
  const bodyBob = runBlend * Math.abs(Math.sin(tSec * 15)) * 3.5 + idleBreath - Math.sin(landRatio * Math.PI) * 4;
  const bodyTilt = runBlend * (0.09 + Math.sin(tSec * 15) * 0.04) + (1 - runBlend) * Math.sin(tSec * 1.9) * 0.015;

  let attackOffsetX = 0;
  let attackOffsetY = 0;
  let attackTilt = 0;

  if (player.attackAnimTimer > 0) {
    const totalDur = player.attackAnimDuration ?? (player.attackType === 'dream_nail' ? 0.32 : 0.20);
    const attackProgress = Math.max(0, Math.min(1, 1 - player.attackAnimTimer / totalDur));
    const coil = attackProgress < 0.14 ? attackProgress / 0.14 : 0;
    const swingCurve = Math.sin(Math.pow(attackProgress, 0.72) * Math.PI);
    if (player.attackType === 'nail_finisher') {
      attackOffsetX = attackProgress < 0.14 ? -5 * coil : swingCurve * 22;
      attackOffsetY = attackProgress < 0.14 ? -2 * coil : swingCurve * 4;
      attackTilt = attackProgress < 0.14 ? -0.18 * coil : swingCurve * 0.40;
    } else if (player.attackType === 'nail_slash_2') {
      attackOffsetX = attackProgress < 0.14 ? -3 * coil : swingCurve * 15;
      attackOffsetY = -swingCurve * 7;
      attackTilt = attackProgress < 0.14 ? 0.14 * coil : -swingCurve * 0.26;
    } else if (player.attackType === 'nail_up') {
      attackOffsetY = attackProgress < 0.14 ? 4 * coil : -swingCurve * 15;
      attackTilt = attackProgress < 0.14 ? 0.10 * coil : -swingCurve * 0.34;
    } else if (player.attackType === 'nail_down') {
      const recoilBounce = player.pogoRecoilAnimTimer > 0 ? -7 : 0;
      attackOffsetY = swingCurve * 10 + recoilBounce;
      attackTilt = swingCurve * 0.20;
    } else {
      attackOffsetX = attackProgress < 0.14 ? -4 * coil : swingCurve * 17;
      attackOffsetY = swingCurve * 2.5;
      attackTilt = attackProgress < 0.14 ? -0.14 * coil : swingCurve * 0.30;
    }
  } else if (isAirborne) {
    attackTilt = isAscending ? -0.12 : 0.10;
  }

  if (player.hitImpactAnimTimer > 0) {
    attackOffsetX -= 5 * Math.min(1, player.hitImpactAnimTimer / 0.12);
    attackTilt -= 0.22 * Math.min(1, player.hitImpactAnimTimer / 0.12);
  }

  ctx.save();
  ctx.translate(attackOffsetX, -bodyBob + attackOffsetY);
  ctx.rotate(bodyTilt + attackTilt);

  // Void Legs (combat lunge + run stride + air poses)
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  if (isAirborne) {
    if (isAscending) {
      ctx.roundRect(-5, 6, 4, 6, 2);
      ctx.roundRect(1, 6, 4, 5, 2);
    } else {
      ctx.roundRect(-6, 10, 4, 9, 2);
      ctx.roundRect(2, 11, 4, 9, 2);
    }
  } else if (player.attackAnimTimer > 0 && (player.attackType === 'nail_side' || player.attackType === 'nail_slash_2' || player.attackType === 'nail_finisher')) {
    ctx.roundRect(-10, 12, 4, 10, 2);
    ctx.roundRect(6, 13, 4, 9, 2);
  } else {
    const legWalk = Math.sin(tSec * 15.5) * 6 * runBlend;
    const liftA = Math.max(0, Math.cos(tSec * 15.5)) * 3 * runBlend;
    const liftB = Math.max(0, -Math.cos(tSec * 15.5)) * 3 * runBlend;
    ctx.roundRect(-6 + legWalk, 12 - liftA, 4, 10, 2);
    ctx.roundRect(2 - legWalk, 14 - liftB, 4, 9, 2);
  }
  ctx.fill();

  // Chiseled Ivory Bone Mask & Horns (zero per-frame gradient)
  ctx.fillStyle = isShade ? '#1e1b4b' : '#f8fafc';

  ctx.beginPath();
  ctx.ellipse(0, -12, 15, 11, 0, 0, Math.PI * 2);
  ctx.moveTo(-8, -18);
  ctx.quadraticCurveTo(-17, -33, -13, -42);
  ctx.quadraticCurveTo(-5, -29, -2, -22);
  ctx.moveTo(8, -18);
  ctx.quadraticCurveTo(17, -33, 13, -42);
  ctx.quadraticCurveTo(5, -29, 2, -22);
  ctx.fill();

  // Lower jaw bone shading crescent
  ctx.fillStyle = isShade ? 'rgba(103, 232, 249, 0.25)' : 'rgba(148, 163, 184, 0.3)';
  ctx.beginPath();
  ctx.ellipse(1, -5, 11.5, 4.5, 0, 0, Math.PI);
  ctx.fill();

  // Subtle mask outline & horn bevel highlight
  ctx.strokeStyle = isShade ? '#67e8f9' : '#cbd5e1';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.strokeStyle = isShade ? '#a5f3fc' : '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-7, -22);
  ctx.lineTo(-11, -38);
  ctx.moveTo(7, -22);
  ctx.lineTo(11, -38);
  ctx.stroke();

  // Deep Hollow Eyes
  ctx.fillStyle = isShade ? '#ffffff' : '#020617';
  ctx.beginPath();
  ctx.ellipse(-6, -11, 3.6, 6.6, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(6, -11, 3.6, 6.6, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Crisp eye glint
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-5.5, -13, 1.2, 0, Math.PI * 2);
  ctx.arc(6.5, -13, 1.2, 0, Math.PI * 2);
  ctx.fill();

  // Counter / Full Soul Flare
  if (player.hasCounterBuff || player.soul >= 90) {
    const gleamColor = player.hasCounterBuff ? '#facc15' : '#38bdf8';
    ctx.fillStyle = gleamColor;
    ctx.beginPath();
    ctx.arc(-5, -11, 2.0, 0, Math.PI * 2);
    ctx.arc(7, -11, 2.0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // 11. Forged Nail Rendering
  drawPlayerNail(ctx, player, mods, isDivingState, isMoving, lowFx, now);

  ctx.restore();
}

function drawPlayerNail(
  ctx: CanvasRenderingContext2D,
  player: PlayerRenderTarget,
  mods: ComputedCharmModifiers,
  isDivingState: boolean,
  isMoving: boolean,
  lowFx: boolean,
  now: number
): void {
  const nailGrad = (mods.furyOfTheFallen && player.health === 1) ? '#ef4444' : '#e2e8f0';

  const isDreamActive = player.attackType === 'dream_nail' && player.attackAnimTimer > 0;
  const isDream = isDreamActive || player.isChargingDreamNail;

  // Render curved rotational crescent Nail Smear from player.nailTrailHistory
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

    ctx.save();
    for (let i = 1; i < player.nailTrailHistory.length; i++) {
      const prev = player.nailTrailHistory[i - 1];
      const curr = player.nailTrailHistory[i];
      const a = Math.min(prev.alpha, curr.alpha);
      if (a <= 0.03) continue;
      const frac = i / (player.nailTrailHistory.length - 1);
      const rOut = 32 + (18 + rBonus) * frac;
      const rIn = 14 + 6 * (1 - frac);
      ctx.fillStyle = smearColor;
      ctx.globalAlpha = a * (0.2 + frac * 0.34);
      ctx.beginPath();
      ctx.moveTo(Math.cos(prev.angle) * rIn, Math.sin(prev.angle) * rIn);
      ctx.lineTo(Math.cos(prev.angle) * rOut, Math.sin(prev.angle) * rOut);
      ctx.lineTo(Math.cos(curr.angle) * (rOut + 4), Math.sin(curr.angle) * (rOut + 4));
      ctx.lineTo(Math.cos(curr.angle) * (rIn + 2), Math.sin(curr.angle) * (rIn + 2));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  if (isDivingState) {
    ctx.save();
    const diveJitter = (Math.random() - 0.5) * 1.5;
    ctx.translate(diveJitter, 0);
    if (!lowFx) {
      drawAdditiveGlow(ctx, 0, 32, 34, player.state === 'DESCENDING_DARK' ? '#c084fc' : '#bae6fd', 0.65);
    }
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(6, 46);
    ctx.lineTo(-6, 46);
    ctx.closePath();
    ctx.fillStyle = nailGrad;
    ctx.fill();
    ctx.strokeStyle = player.state === 'DESCENDING_DARK' ? '#c084fc' : '#ffffff';
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (player.attackAnimTimer > 0) {
    const totalDur = player.attackAnimDuration ?? (player.attackType === 'dream_nail' ? 0.32 : 0.20);
    const progress = Math.max(0, Math.min(1, 1 - player.attackAnimTimer / totalDur));
    const swingPulse = Math.sin(Math.pow(progress, 0.72) * Math.PI);
    const rBonus = (mods.nailRangeMultiplier - 1.0) * 8;

    ctx.save();
    if (player.attackType === 'nail_up') {
      if (progress > 0.15 && progress < 0.85) {
        ctx.save();
        ctx.translate(0, -Math.sin(Math.max(0, progress - 0.14) * Math.PI) * 12);
        ctx.rotate((progress - 0.6) * -0.22);
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = isDream ? '#f472b6' : '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(0, -66 - rBonus);
        ctx.lineTo(6, -21);
        ctx.lineTo(-6, -21);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.translate(0, -swingPulse * 14);
      ctx.rotate((progress - 0.5) * -0.26);
      ctx.fillStyle = isDream ? '#f472b6' : nailGrad;
      ctx.beginPath();
      ctx.moveTo(0, -66 - rBonus);
      ctx.lineTo(6, -21);
      ctx.lineTo(-6, -21);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isDream ? '#fde047' : '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = isDream ? '#ffffff' : '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -60 - rBonus);
      ctx.lineTo(0, -21);
      ctx.stroke();
    } else if (player.attackType === 'nail_down') {
      const isRecoil = player.pogoRecoilAnimTimer > 0;
      const recoilJitter = isRecoil ? (Math.random() - 0.5) * 4 : 0;
      const downThrust = swingPulse * 12 + (isRecoil ? -8 : 0);
      if (progress > 0.15 && progress < 0.85 && !isRecoil) {
        ctx.save();
        ctx.translate(0, Math.sin(Math.max(0, progress - 0.14) * Math.PI) * 10);
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = isDream ? '#f472b6' : '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(0, 64 + rBonus);
        ctx.lineTo(6, 17);
        ctx.lineTo(-6, 17);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.translate(recoilJitter, downThrust);
      ctx.rotate((progress - 0.5) * 0.18);
      ctx.fillStyle = isDream ? '#f472b6' : nailGrad;
      ctx.beginPath();
      ctx.moveTo(0, 64 + rBonus);
      ctx.lineTo(6, 17);
      ctx.lineTo(-6, 17);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isDream ? '#fde047' : '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = isDream ? '#ffffff' : '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 58 + rBonus);
      ctx.lineTo(0, 18);
      ctx.stroke();
    } else if (player.attackType === 'nail_finisher') {
      if (progress > 0.12 && progress < 0.88) {
        ctx.save();
        ctx.translate(swingPulse * 8, 0);
        ctx.rotate(-0.7 + (progress - 0.12) * 1.4);
        ctx.globalAlpha = 0.32;
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(6, -8);
        ctx.lineTo(48 + rBonus, 12);
        ctx.lineTo(14, -18);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.translate(swingPulse * 13, 0);
      ctx.rotate(-0.75 + progress * 1.55);
      if (!lowFx) {
        drawAdditiveGlow(ctx, 26, 0, 32, '#facc15', 0.5);
      }
      ctx.fillStyle = nailGrad;
      ctx.beginPath();
      ctx.moveTo(6, -8);
      ctx.lineTo(48 + rBonus, 12);
      ctx.lineTo(14, -18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(10, -5);
      ctx.lineTo(38 + rBonus, 8);
      ctx.stroke();
    } else if (player.attackType === 'nail_slash_2') {
      if (progress > 0.12 && progress < 0.88) {
        ctx.save();
        ctx.translate(swingPulse * 6, -3);
        ctx.rotate(0.45 - (progress - 0.12) * 0.9);
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(8, 8);
        ctx.lineTo(44 + rBonus, -16);
        ctx.lineTo(12, 16);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.translate(swingPulse * 9, -swingPulse * 2);
      ctx.rotate(0.48 - progress * 0.98);
      ctx.fillStyle = nailGrad;
      ctx.beginPath();
      ctx.moveTo(8, 8);
      ctx.lineTo(44 + rBonus, -16);
      ctx.lineTo(12, 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(11, 7);
      ctx.lineTo(36 + rBonus, -11);
      ctx.stroke();
    } else {
      if (progress > 0.12 && progress < 0.88) {
        ctx.save();
        ctx.translate(swingPulse * 6, 0);
        ctx.rotate(-0.55 + (progress - 0.12) * 0.95);
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = isDream ? '#f472b6' : '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(42 + rBonus + (isDream ? 6 : 0), 6);
        ctx.lineTo(15, -10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.translate(swingPulse * 9, 0);
      ctx.rotate(-0.52 + progress * 0.98);
      ctx.fillStyle = isDream ? '#f472b6' : nailGrad;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(42 + rBonus + (isDream ? 6 : 0), 6);
      ctx.lineTo(15, -10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isDream ? '#fde047' : '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = isDream ? '#ffffff' : '#f8fafc';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(11, -2);
      ctx.lineTo(34 + rBonus, 3);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Non-attacking poses
  ctx.save();
  if (player.isChargingDreamNail) {
    ctx.translate(-2, Math.sin(now / 60) * 1.6);
    ctx.rotate(-0.38);
    if (!lowFx) drawAdditiveGlow(ctx, 18, 10, 26, '#f472b6', 0.6);
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.moveTo(10, 5);
    ctx.lineTo(27, 15);
    ctx.lineTo(12, 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (player.focusTimer > 0) {
    const soulPulse = Math.sin(now / 90) * 1.2;
    ctx.translate(-2, 5 + soulPulse * 0.5);
    ctx.rotate(0.82);
    ctx.fillStyle = nailGrad;
    ctx.beginPath();
    ctx.moveTo(10, 5);
    ctx.lineTo(25, 15);
    ctx.lineTo(12, 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (player.state === 'DASHING' || player.state === 'SHADE_DASHING') {
    ctx.translate(-6, 2);
    ctx.rotate(-0.65);
    ctx.fillStyle = nailGrad;
    ctx.beginPath();
    ctx.moveTo(10, 5);
    ctx.lineTo(25, 15);
    ctx.lineTo(12, 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = player.state === 'SHADE_DASHING' ? '#c084fc' : '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (player.state === 'HURT' || player.invulnTimer > 0.8) {
    const hurtJitter = (Math.random() - 0.5) * 3;
    ctx.translate(-4 + hurtJitter, hurtJitter);
    ctx.rotate(-0.45);
    ctx.fillStyle = nailGrad;
    ctx.beginPath();
    ctx.moveTo(10, 5);
    ctx.lineTo(25, 15);
    ctx.lineTo(12, 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (!player.isGrounded && player.vy < -40) {
    ctx.translate(-3, 1);
    ctx.rotate(-0.32);
    ctx.fillStyle = nailGrad;
    ctx.beginPath();
    ctx.moveTo(10, 5);
    ctx.lineTo(25, 15);
    ctx.lineTo(12, 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  } else if (!player.isGrounded && player.vy > 80) {
    ctx.translate(1, -1);
    ctx.rotate(0.24 + Math.sin(now / 45) * 0.06);
    ctx.fillStyle = nailGrad;
    ctx.beginPath();
    ctx.moveTo(10, 5);
    ctx.lineTo(25, 15);
    ctx.lineTo(12, 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  } else {
    const walkBobX = isMoving ? Math.sin(now / 65) * 1.5 : 0;
    const walkBobY = isMoving ? Math.abs(Math.cos(now / 65)) * 1.4 : Math.sin(now / 380) * 0.6;
    const walkTilt = isMoving ? Math.sin(now / 65) * 0.08 : 0;
    ctx.translate(walkBobX, walkBobY);
    ctx.rotate(walkTilt);
    ctx.fillStyle = nailGrad;
    ctx.beginPath();
    ctx.moveTo(10, 5);
    ctx.lineTo(25, 15);
    ctx.lineTo(12, 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawPlayerHitboxEntity(
  ctx: CanvasRenderingContext2D,
  hb: HitboxRenderTarget
): void {
  if (!hb.active || hb.x + hb.w < -100 || hb.x > GAME_WIDTH + 100) return;

  const lowFx = isLowFxMode();
  const progress = hb.timer / hb.maxTime;
  const alpha = Math.max(0, 1 - progress);

  ctx.save();

  if (hb.type === 'nail_side') {
    const visualScale = Math.min(1.42, Math.max(0.85, hb.scale));
    const sweepReveal = Math.min(1, progress * 2.25);
    const arcStart = -Math.PI * 0.48;
    const arcEnd = arcStart + (Math.PI * 0.96) * sweepReveal;
    const fadeStart = arcStart + (Math.PI * 0.32) * Math.max(0, progress - 0.25);

    ctx.translate(hb.x + hb.w / 2, hb.y + hb.h / 2);
    ctx.scale(hb.facing * visualScale, visualScale);

    if (hb.scale >= 1.25 && !lowFx) {
      drawAdditiveGlow(ctx, 20, 0, 56, '#60a5fa', alpha * 0.38);
    }

    // Tapered razor crescent blade
    ctx.fillStyle = `rgba(226, 240, 255, ${alpha * 0.92})`;
    ctx.beginPath();
    ctx.arc(-8, 0, 47, fadeStart, arcEnd, false);
    ctx.arc(-19, 0, 35, arcEnd - 0.08, fadeStart + 0.06, true);
    ctx.closePath();
    ctx.fill();

    // Crisp white cutting edge
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 3.8 * (1 - progress * 0.4);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-8, 0, 47, fadeStart, arcEnd, false);
    ctx.stroke();

    // Outer wind-shear speed filament
    ctx.strokeStyle = `rgba(186, 230, 253, ${alpha * 0.8})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-8, 0, 52, fadeStart + 0.12, arcEnd, false);
    ctx.stroke();

    // Leading blade tip flare
    const tipX = -8 + Math.cos(arcEnd) * 47;
    const tipY = Math.sin(arcEnd) * 47;
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 5.5 * (1 - progress * 0.7), 0, Math.PI * 2);
    ctx.fill();
  } else if (hb.type === 'nail_slash_2') {
    const visualScale = Math.min(1.42, Math.max(0.85, hb.scale));
    const sweepReveal = Math.min(1, progress * 2.25);
    const arcStart = Math.PI * 0.38;
    const arcEnd = arcStart - (Math.PI * 0.94) * sweepReveal;
    const fadeStart = arcStart - (Math.PI * 0.32) * Math.max(0, progress - 0.25);

    ctx.translate(hb.x + hb.w / 2, hb.y + hb.h / 2);
    ctx.scale(hb.facing * visualScale, visualScale);

    if (hb.scale >= 1.25 && !lowFx) {
      drawAdditiveGlow(ctx, 18, -10, 56, '#38bdf8', alpha * 0.40);
    }

    ctx.fillStyle = `rgba(224, 242, 254, ${alpha * 0.93})`;
    ctx.beginPath();
    ctx.arc(-6, 6, 48, fadeStart, arcEnd, true);
    ctx.arc(-18, 6, 36, arcEnd + 0.08, fadeStart - 0.06, false);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 3.8 * (1 - progress * 0.4);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-6, 6, 48, fadeStart, arcEnd, true);
    ctx.stroke();

    ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.85})`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(-6, 6, 53, fadeStart - 0.1, arcEnd, true);
    ctx.stroke();

    const tipX = -6 + Math.cos(arcEnd) * 48;
    const tipY = 6 + Math.sin(arcEnd) * 48;
    ctx.fillStyle = `rgba(224, 242, 254, ${alpha})`;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 6 * (1 - progress * 0.7), 0, Math.PI * 2);
    ctx.fill();
  } else if (hb.type === 'nail_finisher') {
    const visualScale = Math.min(1.42, Math.max(0.85, hb.scale));
    const sweepReveal = Math.min(1, progress * 2.15);
    const arcStart = -Math.PI * 0.56;
    const arcEnd = arcStart + (Math.PI * 1.12) * sweepReveal;
    const fadeStart = arcStart + (Math.PI * 0.35) * Math.max(0, progress - 0.25);

    ctx.translate(hb.x + hb.w / 2, hb.y + hb.h / 2);
    ctx.scale(hb.facing * visualScale, visualScale);

    if (!lowFx) drawAdditiveGlow(ctx, 22, 0, 72, '#facc15', alpha * 0.5);

    ctx.fillStyle = `rgba(254, 240, 138, ${alpha * 0.96})`;
    ctx.beginPath();
    ctx.arc(-10, 0, 58, fadeStart, arcEnd, false);
    ctx.arc(-24, 0, 42, arcEnd - 0.1, fadeStart + 0.08, true);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 4.4 * (1 - progress * 0.35);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-10, 0, 58, fadeStart, arcEnd, false);
    ctx.stroke();

    ctx.strokeStyle = `rgba(250, 204, 21, ${alpha * 0.88})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-10, 0, 64, fadeStart + 0.12, arcEnd, false);
    ctx.stroke();

    const tipX = -10 + Math.cos(arcEnd) * 58;
    const tipY = Math.sin(arcEnd) * 58;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 8.5 * (1 - progress * 0.6), 0, Math.PI * 2);
    ctx.fill();
  } else if (hb.type === 'nail_up') {
    const visualScale = Math.min(1.42, Math.max(0.85, hb.scale));
    const sweepReveal = Math.min(1, progress * 2.25);
    const arcStart = -Math.PI * 0.96;
    const arcEnd = arcStart + (Math.PI * 0.92) * sweepReveal;
    const fadeStart = arcStart + (Math.PI * 0.28) * Math.max(0, progress - 0.25);

    ctx.translate(hb.x + hb.w / 2, hb.y + hb.h / 2);
    ctx.scale(hb.facing * visualScale, visualScale);

    if (hb.scale >= 1.25 && !lowFx) {
      drawAdditiveGlow(ctx, 0, -24, 56, '#60a5fa', alpha * 0.38);
    }

    ctx.fillStyle = `rgba(226, 240, 255, ${alpha * 0.93})`;
    ctx.beginPath();
    ctx.arc(0, 8, 50, fadeStart, arcEnd, false);
    ctx.arc(0, 20, 38, arcEnd - 0.08, fadeStart + 0.06, true);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 3.8 * (1 - progress * 0.4);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 8, 50, fadeStart, arcEnd, false);
    ctx.stroke();

    ctx.strokeStyle = `rgba(186, 230, 253, ${alpha * 0.8})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 8, 55, fadeStart + 0.1, arcEnd, false);
    ctx.stroke();

    const tipX = Math.cos(arcEnd) * 50;
    const tipY = 8 + Math.sin(arcEnd) * 50;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 5.5 * (1 - progress * 0.7), 0, Math.PI * 2);
    ctx.fill();
  } else if (hb.type === 'nail_down') {
    const visualScale = Math.min(1.42, Math.max(0.85, hb.scale));
    const sweepReveal = Math.min(1, progress * 2.25);
    const arcStart = Math.PI * 0.04;
    const arcEnd = arcStart + (Math.PI * 0.92) * sweepReveal;
    const fadeStart = arcStart + (Math.PI * 0.28) * Math.max(0, progress - 0.25);

    ctx.translate(hb.x + hb.w / 2, hb.y + hb.h / 2);
    ctx.scale(hb.facing * visualScale, visualScale);

    if (hb.scale >= 1.25 && !lowFx) {
      drawAdditiveGlow(ctx, 0, 24, 56, '#60a5fa', alpha * 0.38);
    }

    ctx.fillStyle = `rgba(226, 240, 255, ${alpha * 0.93})`;
    ctx.beginPath();
    ctx.arc(0, -8, 48, fadeStart, arcEnd, false);
    ctx.arc(0, -20, 36, arcEnd - 0.08, fadeStart + 0.06, true);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 3.8 * (1 - progress * 0.4);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -8, 48, fadeStart, arcEnd, false);
    ctx.stroke();

    ctx.strokeStyle = `rgba(186, 230, 253, ${alpha * 0.8})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -8, 53, fadeStart + 0.1, arcEnd, false);
    ctx.stroke();

    const tipX = Math.cos(arcEnd) * 48;
    const tipY = -8 + Math.sin(arcEnd) * 48;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 5.5 * (1 - progress * 0.7), 0, Math.PI * 2);
    ctx.fill();
  } else if (hb.type === 'grubberfly_beam') {
    ctx.translate(hb.x + hb.w / 2, hb.y + hb.h / 2);
    ctx.scale(hb.facing, 1);
    if (!lowFx) drawAdditiveGlow(ctx, 0, 0, Math.max(hb.w, hb.h) * 0.9, '#fef08a', alpha * 0.5);
    ctx.fillStyle = `rgba(254, 240, 138, ${alpha * 0.85})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, hb.w / 2, hb.h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (hb.type === 'spell_soul') {
    ctx.translate(hb.x + hb.w / 2, hb.y + hb.h / 2);
    ctx.scale(hb.facing, 1);
    const pulse = Math.sin(hb.timer * 34) * 3.5;
    if (!lowFx) {
      drawAdditiveGlow(ctx, 12, 0, hb.w * 1.15, '#c084fc', alpha * 0.72);
      drawAdditiveGlow(ctx, 22, 0, hb.w * 0.65, '#f0f9ff', alpha * 0.55);
    }

    // Trailing jagged soul vortex ribbons + crescent air-shear arcs
    for (let t = 0; t < 5; t++) {
      const ribbonY = (t - 2) * 8;
      const wave = Math.sin(hb.timer * 38 + t * 1.45) * 14;
      ctx.strokeStyle =
        t % 2 === 0
          ? `rgba(248, 250, 252, ${alpha * 0.96})`
          : `rgba(192, 132, 252, ${alpha * 0.88})`;
      ctx.lineWidth = (t === 2 ? 7 : 5) - Math.abs(t - 2) * 0.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(6, ribbonY);
      ctx.bezierCurveTo(
        -hb.w * 0.35, ribbonY + wave,
        -hb.w * 0.75, ribbonY - wave * 1.35,
        -hb.w * 1.18, ribbonY + wave * 0.7
      );
      ctx.stroke();
    }

    // Sonic shockwave rings ripping past the skull
    ctx.strokeStyle = `rgba(233, 213, 255, ${alpha * 0.85})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-6, 0, 14, hb.h * 0.56 + pulse * 0.6, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Roaring outer obsidian-purple aura shell
    ctx.fillStyle = `rgba(88, 28, 135, ${alpha * 0.65})`;
    ctx.beginPath();
    ctx.ellipse(10, 0, hb.w * 0.44 + pulse, hb.h * 0.50 + pulse * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fierce horned Soul Skull head with sweeping jagged crest
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.98})`;
    ctx.beginPath();
    ctx.ellipse(18, 0, hb.w * 0.36, hb.h * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sweeping back-angled soul horns
    ctx.beginPath();
    ctx.moveTo(8, -14);
    ctx.quadraticCurveTo(22, -32, 34, -24);
    ctx.quadraticCurveTo(24, -14, 18, -8);
    ctx.moveTo(8, 14);
    ctx.quadraticCurveTo(22, 32, 34, 24);
    ctx.quadraticCurveTo(24, 14, 18, 8);
    ctx.fill();

    // Roaring open fang-like jaw arcs
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(16, 0, hb.h * 0.48, -Math.PI * 0.38, Math.PI * 0.38);
    ctx.stroke();

    // Hollow piercing Void eyes + blazing rim
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.ellipse(23, -7, 5.8, 7.6, -0.32, 0, Math.PI * 2);
    ctx.ellipse(23, 7, 5.8, 7.6, 0.32, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(216, 180, 254, ${alpha})`;
    ctx.beginPath();
    ctx.arc(25, -7, 2.0, 0, Math.PI * 2);
    ctx.arc(25, 7, 2.0, 0, Math.PI * 2);
    ctx.fill();
  } else if (hb.type === 'spell_shriek') {
    const cx = hb.x + hb.w / 2;
    const cy = hb.y + hb.h / 2;
    const blastExpand = 0.88 + Math.sin(hb.timer * 32) * 0.14;
    if (!lowFx) {
      drawAdditiveGlow(ctx, cx, cy, hb.w * 1.05, '#a855f7', alpha * 0.72);
      drawAdditiveGlow(ctx, cx, cy - hb.h * 0.18, hb.w * 0.75, '#f8fafc', alpha * 0.55);
    }

    // Outer screaming void shroud
    ctx.fillStyle = `rgba(15, 23, 42, ${alpha * 0.72})`;
    ctx.beginPath();
    ctx.moveTo(cx - hb.w * 0.55 * blastExpand, cy + hb.h * 0.5);
    ctx.lineTo(cx - hb.w * 0.72 * blastExpand, cy - hb.h * 0.38);
    ctx.lineTo(cx, cy - hb.h * 0.68);
    ctx.lineTo(cx + hb.w * 0.72 * blastExpand, cy - hb.h * 0.38);
    ctx.lineTo(cx + hb.w * 0.55 * blastExpand, cy + hb.h * 0.5);
    ctx.closePath();
    ctx.fill();

    // Inner blazing magenta-violet shriek shock-cone
    ctx.fillStyle = `rgba(192, 132, 252, ${alpha * 0.52})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, (hb.w / 2) * blastExpand, hb.h * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rising howling skull-pillars (5 roaring faces)
    for (let i = -2; i <= 2; i++) {
      const xOffset = i * (hb.w / 4.6);
      const wave = Math.sin(hb.timer * 38 + i * 1.4) * 18;
      const topY = cy - hb.h / 2 + Math.abs(i) * 20 - 22;

      ctx.strokeStyle = i % 2 === 0 ? `rgba(255, 255, 255, ${alpha * 0.96})` : `rgba(233, 213, 255, ${alpha * 0.88})`;
      ctx.lineWidth = i === 0 ? 7.5 : 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + xOffset * 0.6, cy + hb.h / 2);
      ctx.bezierCurveTo(
        cx + xOffset + wave, cy + 20,
        cx + xOffset - wave, cy - hb.h / 3,
        cx + xOffset + wave * 0.6, topY - 12
      );
      ctx.stroke();

      const skW = i === 0 ? 18 : 13;
      const skH = i === 0 ? 25 : 19;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.96})`;
      ctx.beginPath();
      ctx.ellipse(cx + xOffset, topY, skW, skH, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.ellipse(cx + xOffset - skW * 0.34, topY - skH * 0.16, skW * 0.24, skH * 0.25, -0.2, 0, Math.PI * 2);
      ctx.ellipse(cx + xOffset + skW * 0.34, topY - skH * 0.16, skW * 0.24, skH * 0.25, 0.2, 0, Math.PI * 2);
      ctx.ellipse(cx + xOffset, topY + skH * 0.32, skW * 0.34, skH * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Horizontal sonic shock-rings blasting upward
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.85})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + hb.h * 0.12 - ((hb.timer * 240) % 90), hb.w * 0.56, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (hb.type === 'dream_nail_slash') {
    ctx.translate(hb.x + hb.w / 2, hb.y + hb.h / 2);
    ctx.scale(hb.facing * hb.scale, hb.scale);
    const arcR = 58 * (1 + progress * 0.25);
    if (!lowFx) drawAdditiveGlow(ctx, 20, 0, arcR + 28, '#f472b6', alpha * 0.55);

    ctx.strokeStyle = `rgba(244, 114, 182, ${alpha * 0.9})`;
    ctx.lineWidth = 26 * (1 - progress * 0.6);
    ctx.beginPath();
    ctx.arc(-15, 0, arcR + 10, -Math.PI * 0.52, Math.PI * 0.52, false);
    ctx.stroke();

    ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.95})`;
    ctx.lineWidth = 14 * (1 - progress * 0.5);
    ctx.beginPath();
    ctx.arc(-15, 0, arcR, -Math.PI * 0.48, Math.PI * 0.48, false);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(-15, 0, arcR + 4, -Math.PI * 0.42, Math.PI * 0.42, false);
    ctx.stroke();

    for (let p = -2; p <= 2; p++) {
      const pAngle = p * 0.35;
      const px = -15 + Math.cos(pAngle) * (arcR + 12);
      const py = Math.sin(pAngle) * (arcR + 12);
      ctx.fillStyle = p % 2 === 0 ? `rgba(254, 240, 138, ${alpha})` : `rgba(244, 114, 182, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, 4.5 * (1 - progress), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (hb.type === 'fluke_maggot') {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(hb.x + hb.w / 2, hb.y + hb.h / 2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.stroke();
  } else if (hb.type === 'minion_fireball') {
    if (!lowFx) drawAdditiveGlow(ctx, hb.x + hb.w / 2, hb.y + hb.h / 2, 18, '#f43f5e', alpha * 0.6);
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(hb.x + hb.w / 2, hb.y + hb.h / 2, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (hb.type === 'desolate_dive_impact') {
    ctx.translate(hb.x + hb.w / 2, hb.y + hb.h / 2);
    const ringR = (hb.w / 2) * (0.25 + progress * 0.95);
    const pillarH = 140 * Math.sin(progress * Math.PI);
    if (!lowFx) {
      drawAdditiveGlow(ctx, 0, -20, ringR * 1.35, '#e0f2fe', alpha * 0.65);
      drawAdditiveGlow(ctx, 0, 0, ringR * 0.9, '#c084fc', alpha * 0.5);
    }

    // Central luminous Soul blast column
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.85})`;
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(-10, -pillarH);
    ctx.lineTo(10, -pillarH);
    ctx.lineTo(26, 0);
    ctx.closePath();
    ctx.fill();

    // Expanding double crater shockwave rings
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.98})`;
    ctx.lineWidth = 13 * (1 - progress);
    ctx.beginPath();
    ctx.ellipse(0, 0, ringR, ringR * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(192, 132, 252, ${alpha * 0.88})`;
    ctx.lineWidth = 6 * (1 - progress);
    ctx.beginPath();
    ctx.ellipse(0, 0, ringR * 1.18, ringR * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Jagged erupting soul spikes
    ctx.fillStyle = `rgba(240, 249, 255, ${alpha * 0.92})`;
    const spikeCount = 7;
    for (let i = 0; i < spikeCount; i++) {
      const frac = i / (spikeCount - 1);
      const sx = -ringR * 0.9 + frac * (ringR * 1.8);
      const sh = 68 * Math.sin(frac * Math.PI) * (1 - progress * 0.65);
      ctx.beginPath();
      ctx.moveTo(sx - 9, 0);
      ctx.lineTo(sx, -sh);
      ctx.lineTo(sx + 9, 0);
      ctx.closePath();
      ctx.fill();
    }
  } else if (hb.type === 'descending_dark_impact') {
    ctx.translate(hb.x + hb.w / 2, hb.y + hb.h / 2);
    const darkR = (hb.w / 2) * (0.28 + progress * 1.0);
    const pillarProg = Math.sin(progress * Math.PI);
    const pillarH = 210 * pillarProg;
    if (!lowFx) {
      drawAdditiveGlow(ctx, 0, -45, darkR * 1.35, '#a855f7', alpha * 0.72);
    }

    // Obsidian void crater base + glowing amethyst shockwave rings
    ctx.fillStyle = `rgba(2, 6, 23, ${alpha * 0.95})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, darkR, darkR * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(216, 180, 254, ${alpha * 0.96})`;
    ctx.lineWidth = 14 * (1 - progress);
    ctx.beginPath();
    ctx.ellipse(0, 0, darkR * 1.08, darkR * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
    ctx.lineWidth = 4 * (1 - progress);
    ctx.beginPath();
    ctx.ellipse(0, 0, darkR * 0.75, darkR * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Jagged towering obsidian Void spikes (center + 2 flankers)
    const drawVoidPillar = (ox: number, w: number, h: number) => {
      ctx.fillStyle = `rgba(9, 9, 11, ${alpha * 0.96})`;
      ctx.beginPath();
      ctx.moveTo(ox - w, 0);
      ctx.lineTo(ox - w * 0.45, -h * 0.75);
      ctx.lineTo(ox, -h);
      ctx.lineTo(ox + w * 0.45, -h * 0.75);
      ctx.lineTo(ox + w, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(192, 132, 252, ${alpha * 0.95})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    };
    drawVoidPillar(0, 32, pillarH);
    drawVoidPillar(-darkR * 0.58, 22, pillarH * 0.72);
    drawVoidPillar(darkR * 0.58, 22, pillarH * 0.72);
  } else if (hb.type === 'cursor_slash') {
    ctx.translate(hb.x + hb.w / 2, hb.y + hb.h / 2);
    ctx.rotate(hb.facing);
    const slashRadius = 38 + progress * 14;
    if (!lowFx) drawAdditiveGlow(ctx, 10, 0, slashRadius + 16, '#38bdf8', alpha * 0.45);

    ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.95})`;
    ctx.lineWidth = 16 * (1 - progress * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, slashRadius, -Math.PI * 0.75, Math.PI * 0.75, false);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.98})`;
    ctx.lineWidth = 6 * (1 - progress * 0.4);
    ctx.beginPath();
    ctx.arc(0, 0, slashRadius, -Math.PI * 0.65, Math.PI * 0.65, false);
    ctx.stroke();

    const bladeLen = 42 * (1 - progress * 0.3);
    ctx.fillStyle = `rgba(240, 249, 255, ${alpha * 0.9})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(0.4) * bladeLen, Math.sin(0.4) * bladeLen);
    ctx.lineTo(bladeLen + 8, 0);
    ctx.lineTo(Math.cos(-0.4) * bladeLen, Math.sin(-0.4) * bladeLen);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(Math.cos(0.5) * slashRadius, Math.sin(0.5) * slashRadius, 5 * (1 - progress), 0, Math.PI * 2);
    ctx.fill();
  } else if (hb.type === 'cursor_homing_missile') {
    const cx = hb.x + hb.w / 2;
    const cy = hb.y + hb.h / 2;
    const ang = Math.atan2(hb.vy, hb.vx);
    if (!lowFx) drawAdditiveGlow(ctx, cx, cy, 30, '#c084fc', alpha * 0.65);

    ctx.translate(cx, cy);
    ctx.rotate(ang);
    drawLayeredBeam(ctx, -26, 0, 14, 0, 10, '#a855f7', '#e9d5ff', '#ffffff', alpha);
  }

  ctx.restore();
}
