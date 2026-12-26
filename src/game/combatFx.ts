/**
 * Dynamic Combat Effects & Floating Combat Text Engine
 * Provides AAA impact feel: floating damage numbers, parry clashing rings,
 * radial shockwaves, and flash highlights.
 */

import { SettingsManager } from './settings';
import { drawAdditiveGlow, isLowFxMode } from './graphics/GlowCache';

export interface FloatingTextItem {
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  color: string;
  strokeColor: string;
  fontSize: number;
  life: number;
  maxLife: number;
  scale: number;
  type: 'normal' | 'crit' | 'spell' | 'parry' | 'counter' | 'heal';
}

export interface ShockwaveItem {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  innerColor?: string;
  isEllipse?: boolean;
}

export interface ImpactFlash {
  x: number;
  y: number;
  radius: number;
  alpha: number;
  color: string;
}

export interface DreamDialogueItem {
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
}

export class CombatFxManager {
  texts: FloatingTextItem[] = [];
  shockwaves: ShockwaveItem[] = [];
  flashes: ImpactFlash[] = [];
  dreamDialogues: DreamDialogueItem[] = [];

  spawnDamageNumber(
    x: number,
    y: number,
    amount: number,
    type: 'normal' | 'crit' | 'spell' | 'heal' = 'normal',
    damageNumbersEnabled?: boolean
  ) {
    if (damageNumbersEnabled === false || (damageNumbersEnabled === undefined && SettingsManager.load().videoGraphics?.damageNumbers === false)) return;

    if (this.texts.length >= 24) {
      this.texts.shift();
    }

    // Random spread to avoid overlapping numbers
    const spreadX = (Math.random() - 0.5) * 36;
    const spreadY = (Math.random() - 0.5) * 16;
    const vx = (Math.random() - 0.5) * 60;
    const vy = type === 'crit' ? -180 : -140;

    let text = `${Math.round(amount)}`;
    let color = '#f8fafc';
    let strokeColor = '#0f172a';
    let fontSize = 24;

    if (type === 'crit') {
      text = `★ ${text}!`;
      color = '#fde047'; // Radiant gold
      strokeColor = '#78350f';
      fontSize = 32;
    } else if (type === 'spell') {
      color = '#c084fc'; // Arcane purple
      strokeColor = '#3b0764';
      fontSize = 28;
    } else if (type === 'heal') {
      text = `+${text}`;
      color = '#4ade80'; // Emerald green
      strokeColor = '#064e3b';
      fontSize = 26;
    }

    this.texts.push({
      x: x + spreadX,
      y: y + spreadY,
      vx,
      vy,
      text,
      color,
      strokeColor,
      fontSize,
      life: 0.85,
      maxLife: 0.85,
      scale: 1.4,
      type
    });
  }

  spawnAlert(
    x: number,
    y: number,
    text: string,
    type: 'parry' | 'counter' = 'parry'
  ) {
    if (this.texts.length >= 24) {
      this.texts.shift();
    }
    const color = type === 'parry' ? '#facc15' : '#38bdf8';
    const strokeColor = '#020617';
    this.texts.push({
      x,
      y: y - 20,
      vx: 0,
      vy: -100,
      text,
      color,
      strokeColor,
      fontSize: 34,
      life: 1.0,
      maxLife: 1.0,
      scale: 1.6,
      type
    });
  }

  spawnShockwave(
    x: number,
    y: number,
    maxRadius: number = 90,
    color: string = '#ffffff',
    innerColor?: string,
    isEllipse: boolean = false
  ) {
    if (this.shockwaves.length >= 16) {
      this.shockwaves.shift();
    }
    this.shockwaves.push({
      x,
      y,
      radius: 8,
      maxRadius,
      life: 0.35,
      maxLife: 0.35,
      color,
      innerColor,
      isEllipse
    });
  }

  spawnFlash(x: number, y: number, radius: number = 180, color: string = '#ffffff') {
    if (this.flashes.length >= 12) {
      this.flashes.shift();
    }
    this.flashes.push({
      x,
      y,
      radius,
      alpha: 0.7,
      color
    });
  }

  spawnDreamDialogue(x: number, y: number, text: string) {
    // Keep max 2 active dream dialogues at once
    if (this.dreamDialogues.length >= 2) {
      this.dreamDialogues.shift();
    }
    this.dreamDialogues.push({
      x,
      y,
      text,
      life: 2.8,
      maxLife: 2.8
    });
  }

  update(dt: number) {
    // 1. Floating Texts
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const item = this.texts[i];
      item.life -= dt;
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.vy += 220 * dt; // Gravity / deceleration

      // Ease scale down from initial pop
      if (item.scale > 1.0) {
        item.scale = Math.max(1.0, item.scale - dt * 4.0);
      }

      if (item.life <= 0) {
        this.texts.splice(i, 1);
      }
    }

    // 2. Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const progress = 1 - sw.life / sw.maxLife;
      // Exponential outward expansion
      sw.radius = 10 + (sw.maxRadius - 10) * Math.sin((progress * Math.PI) / 2);

      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
      }
    }

    // 3. Flashes
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const fl = this.flashes[i];
      fl.alpha -= dt * 3.5;
      if (fl.alpha <= 0) {
        this.flashes.splice(i, 1);
      }
    }

    // 4. Dream Dialogues
    for (let i = this.dreamDialogues.length - 1; i >= 0; i--) {
      const dd = this.dreamDialogues[i];
      dd.life -= dt;
      dd.y -= 14 * dt;
      if (dd.life <= 0) {
        this.dreamDialogues.splice(i, 1);
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    const lowFx = isLowFxMode();
    ctx.save();

    // 1. Draw Shockwaves (layered additive outer ring instead of shadowBlur)
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      const alpha = Math.max(0, sw.life / sw.maxLife);
      const baseWidth = Math.max(1.5, 6 * (1 - sw.radius / sw.maxRadius));

      if (sw.innerColor && !lowFx) {
        ctx.strokeStyle = sw.innerColor;
        ctx.globalAlpha = alpha * 0.36;
        ctx.lineWidth = baseWidth * 2.5;
        ctx.beginPath();
        if (sw.isEllipse) {
          ctx.ellipse(sw.x, sw.y, sw.radius, sw.radius * 0.42, 0, 0, Math.PI * 2);
        } else {
          ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        }
        ctx.stroke();
      }

      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = baseWidth;
      ctx.beginPath();
      if (sw.isEllipse) {
        ctx.ellipse(sw.x, sw.y, sw.radius, sw.radius * 0.42, 0, 0, Math.PI * 2);
      } else {
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      }
      ctx.stroke();
    }

    // 2. Draw Impact Flashes (cached GlowCache sprites)
    for (let i = 0; i < this.flashes.length; i++) {
      const fl = this.flashes[i];
      if (fl.alpha <= 0) continue;
      if (lowFx) {
        ctx.save();
        ctx.globalAlpha = fl.alpha * 0.35;
        ctx.fillStyle = fl.color;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, fl.radius * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        drawAdditiveGlow(ctx, fl.x, fl.y, fl.radius, fl.color, fl.alpha * 0.85);
      }
    }

    // 3. Draw Floating Combat Texts
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < this.texts.length; i++) {
      const item = this.texts[i];
      const alpha = Math.min(1, item.life / (item.maxLife * 0.35));
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.scale(item.scale, item.scale);
      ctx.globalAlpha = alpha;

      ctx.font = `900 ${item.fontSize}px "Cinzel", "Trajan Pro", "Cinzel Decorative", serif, sans-serif`;

      // Outer translucent halo for crits / parries / counters (zero blend barrier)
      if (!lowFx && (item.type === 'crit' || item.type === 'parry' || item.type === 'counter')) {
        ctx.globalAlpha = alpha * 0.38;
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 9;
        ctx.lineJoin = 'round';
        ctx.strokeText(item.text, 0, 0);
        ctx.globalAlpha = alpha;
      }

      // Heavy outline for maximum contrast in combat
      ctx.strokeStyle = item.strokeColor;
      ctx.lineWidth = item.fontSize > 28 ? 6 : 4.5;
      ctx.lineJoin = 'round';
      ctx.strokeText(item.text, 0, 0);

      ctx.fillStyle = item.color;
      ctx.fillText(item.text, 0, 0);

      ctx.restore();
    }

    // 4. Draw Dream Dialogues (Ethereal Hollow Knight Boss thoughts)
    for (let i = 0; i < this.dreamDialogues.length; i++) {
      const dd = this.dreamDialogues[i];
      const progress = dd.life / dd.maxLife;
      const alpha = progress > 0.85 ? (1 - progress) / 0.15 : Math.min(1, progress / 0.2);
      const clampedAlpha = Math.max(0, Math.min(1, alpha));
      ctx.save();
      ctx.translate(dd.x, dd.y);
      ctx.globalAlpha = clampedAlpha;

      ctx.font = 'italic 600 20px "Cinzel", "Cinzel Decorative", serif, sans-serif';
      const formatted = `“${dd.text}”`;
      const textMetrics = ctx.measureText(formatted);
      const boxW = Math.max(160, textMetrics.width + 50);
      const boxH = 40;

      // Outer Dream Aura via GlowCache
      if (!lowFx) {
        drawAdditiveGlow(ctx, 0, 0, boxW * 0.55, '#e879f9', 0.42 * clampedAlpha);
      }

      // Background rounded pill
      ctx.fillStyle = 'rgba(20, 8, 28, 0.9)';
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 20);
      ctx.fill();
      ctx.stroke();

      // Inner subtle border
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-boxW / 2 + 3, -boxH / 2 + 3, boxW - 6, boxH - 6, 17);
      ctx.stroke();

      // Dream particles/essence dots
      ctx.fillStyle = '#fde047';
      for (let p = 0; p < 4; p++) {
        const px = Math.sin(dd.life * 4 + p * 1.5) * (boxW * 0.42);
        const py = Math.cos(dd.life * 3 + p * 2) * 12;
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Text inside (outline + crisp fill, zero shadowBlur)
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.45)';
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.strokeText(formatted, 0, 0);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(formatted, 0, 0);

      ctx.restore();
    }

    ctx.restore();
  }

  clear() {
    this.texts = [];
    this.shockwaves = [];
    this.flashes = [];
    this.dreamDialogues = [];
  }
}
