import { GAME_WIDTH, GAME_HEIGHT } from './constants';
import { VideoGraphicsSettings } from './settings';

export function drawSelectedBackground(
  ctx: CanvasRenderingContext2D, 
  settings: VideoGraphicsSettings, 
  cameraY: number, 
  time: number
) {
  const bgType = settings.selectedBackground || 'default';
  
  if (bgType === 'default') return false; // Let the engine/arena handle it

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

function drawPantheonBackground(ctx: CanvasRenderingContext2D, time: number, cameraY: number) {
  // Godhome / Pantheon style: Golden sky with clouds and white light
  const grad = ctx.createLinearGradient(0, -4000, 0, GAME_HEIGHT);
  grad.addColorStop(0, '#78350f'); // Dark amber
  grad.addColorStop(0.3, '#b45309'); // Amber
  grad.addColorStop(0.7, '#fde047'); // Yellow
  grad.addColorStop(1, '#fef9c3'); // Cream
  ctx.fillStyle = grad;
  ctx.fillRect(0, -4000, GAME_WIDTH, GAME_HEIGHT + 4000);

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
  // Absolute Radiance arena style: Bright yellow/white with orange highlights
  const skyGrad = ctx.createLinearGradient(0, -4000, 0, GAME_HEIGHT);
  skyGrad.addColorStop(0, '#fef9c3');
  skyGrad.addColorStop(0.3, '#fde047');
  skyGrad.addColorStop(0.6, '#f59e0b');
  skyGrad.addColorStop(1, '#78350f');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, -4000, GAME_WIDTH, GAME_HEIGHT + 4000);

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
  
  // Floating light orbs
  for (let i = 0; i < 15; i++) {
    const x = (Math.cos(i * 99) * 0.5 + 0.5) * GAME_WIDTH;
    const y = ((i * 200 + time * 100) % (GAME_HEIGHT + 2000)) - 1000;
    ctx.globalAlpha = 0.2;
    ctx.beginPath();
    ctx.arc(x, y, 2 + Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1.0;
}

function drawAtomicBackground(ctx: CanvasRenderingContext2D, time: number, cameraY: number) {
  // Radioactive/Infected style: Dark greens and neon emerald
  const grad = ctx.createLinearGradient(0, -4000, 0, GAME_HEIGHT);
  grad.addColorStop(0, '#022c22'); 
  grad.addColorStop(0.5, '#064e3b');
  grad.addColorStop(1, '#052e16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, -4000, GAME_WIDTH, GAME_HEIGHT + 4000);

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

  // Rising radiation particles
  ctx.fillStyle = '#34d399';
  for (let i = 0; i < 30; i++) {
    const x = ((i * 137) % GAME_WIDTH);
    const y = ((i * 97 - time * 150) % (GAME_HEIGHT + 2000)) + 1000;
    const s = 1 + Math.random() * 2;
    ctx.globalAlpha = 0.3 * (1 - (y + 1000) / 3000);
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1.0;
}

function drawVoidBackground(ctx: CanvasRenderingContext2D, time: number, cameraY: number) {
  const grad = ctx.createLinearGradient(0, -4000, 0, GAME_HEIGHT);
  grad.addColorStop(0, '#1e1b4b'); // Dark indigo
  grad.addColorStop(0.5, '#020617');
  grad.addColorStop(1, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, -4000, GAME_WIDTH, GAME_HEIGHT + 4000);

  // Cosmic stars
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 50; i++) {
    const x = (Math.cos(i * 123) * 0.5 + 0.5) * GAME_WIDTH;
    const y = (Math.sin(i * 456) * 0.5 + 0.5) * (GAME_HEIGHT + 4000) - 4000;
    const s = 0.5 + Math.random();
    ctx.globalAlpha = 0.1 + Math.sin(time + i) * 0.1;
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1.0;
}

function drawEternalBackground(ctx: CanvasRenderingContext2D, time: number, cameraY: number) {
  const grad = ctx.createLinearGradient(0, -4000, 0, GAME_HEIGHT);
  grad.addColorStop(0, '#e0f2fe'); // Sky blue light
  grad.addColorStop(0.3, '#7dd3fc');
  grad.addColorStop(0.7, '#0c4a6e');
  grad.addColorStop(1, '#082f49');
  ctx.fillStyle = grad;
  ctx.fillRect(0, -4000, GAME_WIDTH, GAME_HEIGHT + 4000);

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
