import { GAME_WIDTH, GAME_HEIGHT } from './constants';
import { VideoGraphicsSettings } from './settings';
import { drawAdditiveGlow, getVerticalGradientSprite, isLowFxMode } from './graphics/GlowCache';

export function drawSelectedBackground(
  ctx: CanvasRenderingContext2D,
  settings: VideoGraphicsSettings,
  cameraY: number,
  time: number
) {
  const bgType = settings.selectedBackground || 'default';

  if (bgType === 'default') return false;

  // Ultra / simplified fast-path: single cached gradient blit + 4 static column silhouettes
  if (settings.ultraOptimization || settings.simplifiedBackground || settings.maxOptimization) {
    const stopsMap: Record<string, Array<[number, string]>> = {
      pantheon: [[0, '#78350f'], [0.5, '#b45309'], [1, '#1c1008']],
      radiance: [[0, '#d97706'], [0.45, '#92400e'], [1, '#180c08']],
      atomic: [[0, '#0f766e'], [0.5, '#064e3b'], [1, '#021a16']],
      void: [[0, '#1e293b'], [0.5, '#0f172a'], [1, '#020617']],
      eternal: [[0, '#0369a1'], [0.5, '#0c4a6e'], [1, '#071c2b']]
    };
    const stops = stopsMap[bgType] || [[0, '#1e293b'], [1, '#020617']];
    const fastSprite = getVerticalGradientSprite(`bg_fast_${bgType}`, stops);
    if (fastSprite) {
      ctx.drawImage(fastSprite, 0, 0, GAME_WIDTH, GAME_HEIGHT);
    } else {
      ctx.fillStyle = stops[0][1];
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }
    ctx.fillStyle = 'rgba(2, 6, 23, 0.28)';
    ctx.fillRect(150, 0, 68, GAME_HEIGHT);
    ctx.fillRect(460, 0, 52, GAME_HEIGHT);
    ctx.fillRect(GAME_WIDTH - 512, 0, 52, GAME_HEIGHT);
    ctx.fillRect(GAME_WIDTH - 218, 0, 68, GAME_HEIGHT);
    return true;
  }

  ctx.save();
  ctx.translate(0, -cameraY);

  switch (bgType) {
    case 'pantheon':
      drawPantheonBackground(ctx, time, cameraY);
      break;
    case 'radiance':
      drawRadianceBackground(ctx, time, cameraY);
      break;
    case 'atomic':
      drawAtomicBackground(ctx, time, cameraY);
      break;
    case 'void':
      drawVoidBackground(ctx, time, cameraY);
      break;
    case 'eternal':
      drawEternalBackground(ctx, time, cameraY);
      break;
  }

  ctx.restore();
  return true;
}

function drawSkySprite(
  ctx: CanvasRenderingContext2D,
  key: string,
  stops: Array<[number, string]>,
  fallbackColor: string
) {
  const sprite = getVerticalGradientSprite(key, stops);
  if (sprite) {
    ctx.drawImage(sprite, 0, -4000, GAME_WIDTH, GAME_HEIGHT + 4000);
  } else {
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(0, -4000, GAME_WIDTH, GAME_HEIGHT + 4000);
  }
}

function drawPantheonBackground(ctx: CanvasRenderingContext2D, time: number, cameraY: number) {
  drawSkySprite(ctx, 'bg_pantheon', [
    [0, '#78350f'],
    [0.3, '#b45309'],
    [0.7, '#fde047'],
    [1, '#fef9c3']
  ], '#b45309');

  if (!isLowFxMode()) {
    drawAdditiveGlow(ctx, GAME_WIDTH * 0.5, cameraY + 180, 260, '#fef08a', 0.25);
  }

  // Distant clouds
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i++) {
    const x = ((i * 500) + (time * 10)) % (GAME_WIDTH + 1000) - 500;
    const y = -1000 + i * 200 + Math.sin(time * 0.5 + i) * 50;
    ctx.globalAlpha = 0.1;
    ctx.beginPath();
    ctx.ellipse(x, y, 400, 100, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Monoliths (Silhouettes)
  ctx.fillStyle = '#451a03';
  ctx.globalAlpha = 0.15;
  for (let i = 0; i < 8; i++) {
    const px = ((i * 400) + (time * -5)) % (GAME_WIDTH + 800) - 400;
    const h = 2000;
    ctx.fillRect(px, -h, 80, h + GAME_HEIGHT);
  }
  ctx.globalAlpha = 1.0;
}

function drawRadianceBackground(ctx: CanvasRenderingContext2D, time: number, cameraY: number) {
  drawSkySprite(ctx, 'bg_radiance', [
    [0, '#fef9c3'],
    [0.3, '#fde047'],
    [0.6, '#f59e0b'],
    [1, '#78350f']
  ], '#f59e0b');

  if (!isLowFxMode()) {
    drawAdditiveGlow(ctx, GAME_WIDTH * 0.5, cameraY + 190, 280, '#ffffff', 0.28);
  }

  // Blinding light rays
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    const x = ((i * 450) + (time * 30)) % (GAME_WIDTH + 900) - 450;
    ctx.globalAlpha = 0.1 + Math.sin(time + i) * 0.05;
    ctx.beginPath();
    ctx.moveTo(x, -4000);
    ctx.lineTo(x + 200, GAME_HEIGHT);
    ctx.lineTo(x + 400, GAME_HEIGHT);
    ctx.lineTo(x + 200, -4000);
    ctx.fill();
  }

  // Deterministic floating light orbs (no per-frame flicker)
  for (let i = 0; i < 15; i++) {
    const x = (Math.cos(i * 99) * 0.5 + 0.5) * GAME_WIDTH;
    const y = ((i * 200 + time * 100) % (GAME_HEIGHT + 2000)) - 1000;
    const r = 2 + (Math.sin(i * 19.3) * 0.5 + 0.5) * 3;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1.0;
}

function drawAtomicBackground(ctx: CanvasRenderingContext2D, time: number, cameraY: number) {
  drawSkySprite(ctx, 'bg_atomic', [
    [0, '#022c22'],
    [0.5, '#064e3b'],
    [1, '#052e16']
  ], '#064e3b');

  if (!isLowFxMode()) {
    drawAdditiveGlow(ctx, GAME_WIDTH * 0.5, cameraY + 240, 240, '#10b981', 0.2);
  }

  // Toxic clouds/Fog
  ctx.fillStyle = '#10b981';
  for (let i = 0; i < 6; i++) {
    const x = ((i * 600) + (time * -15)) % (GAME_WIDTH + 1200) - 600;
    const y = -500 + i * 300 + Math.cos(time * 0.3 + i) * 100;
    ctx.globalAlpha = 0.08;
    ctx.beginPath();
    ctx.ellipse(x, y, 500, 150, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deterministic rising radiation particles
  ctx.fillStyle = '#34d399';
  const count = isLowFxMode() ? 15 : 30;
  for (let i = 0; i < count; i++) {
    const x = ((i * 137) % GAME_WIDTH);
    const y = ((i * 97 - time * 150) % (GAME_HEIGHT + 2000)) + 1000;
    const s = 1.2 + (Math.sin(i * 7.7) * 0.5 + 0.5) * 2;
    ctx.globalAlpha = Math.max(0.05, 0.3 * (1 - (y + 1000) / 3000));
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1.0;
}

function drawVoidBackground(ctx: CanvasRenderingContext2D, time: number, cameraY: number) {
  drawSkySprite(ctx, 'bg_void', [
    [0, '#1e1b4b'],
    [0.5, '#020617'],
    [1, '#000000']
  ], '#020617');

  if (!isLowFxMode()) {
    drawAdditiveGlow(ctx, GAME_WIDTH * 0.5, cameraY + 210, 230, '#6366f1', 0.16);
  }

  // Deterministic cosmic stars
  ctx.fillStyle = '#ffffff';
  const starCount = isLowFxMode() ? 25 : 50;
  for (let i = 0; i < starCount; i++) {
    const x = (Math.cos(i * 123) * 0.5 + 0.5) * GAME_WIDTH;
    const y = (Math.sin(i * 456) * 0.5 + 0.5) * (GAME_HEIGHT + 4000) - 4000;
    const s = 0.8 + (Math.sin(i * 31.1) * 0.5 + 0.5) * 1.4;
    ctx.globalAlpha = 0.14 + Math.sin(time + i) * 0.1;
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1.0;
}

function drawEternalBackground(ctx: CanvasRenderingContext2D, time: number, cameraY: number) {
  drawSkySprite(ctx, 'bg_eternal', [
    [0, '#e0f2fe'],
    [0.3, '#7dd3fc'],
    [0.7, '#0c4a6e'],
    [1, '#082f49']
  ], '#0c4a6e');

  if (!isLowFxMode()) {
    drawAdditiveGlow(ctx, GAME_WIDTH * 0.5, cameraY + 170, 260, '#bae6fd', 0.24);
  }

  // Celestial rays
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = 0.05;
  for (let i = 0; i < 8; i++) {
    const x = ((i * 300) + (time * 20)) % (GAME_WIDTH + 600) - 300;
    ctx.lineWidth = 40;
    ctx.beginPath();
    ctx.moveTo(x, -4000);
    ctx.lineTo(x - 200, GAME_HEIGHT);
    ctx.stroke();
  }
  ctx.globalAlpha = 1.0;
}
