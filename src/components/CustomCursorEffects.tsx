import React, { useEffect, useState, useRef } from 'react';
import { SettingsManager } from '../game/settings';

interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  rotation: number;
  rotationSpeed: number;
}

interface SlashEffect {
  id: number;
  x: number;
  y: number;
  angle: number;
  size: number;
  alpha: number;
}

export function CustomCursorEffects() {
  const [enabled, setEnabled] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches) {
      return false;
    }
    const vg = SettingsManager.load().videoGraphics;
    return vg?.customCursorTrail !== false && !vg?.maxOptimization && !vg?.ultraOptimization;
  });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Particle[]>([]);
  const slashes = useRef<SlashEffect[]>([]);
  const nextId = useRef(0);
  const isMouseDown = useRef(false);
  const lastEmitTime = useRef(0);

  useEffect(() => {
    const unsub = SettingsManager.subscribe((settings) => {
      const isTouch = window.matchMedia('(pointer: coarse)').matches;
      const vg = settings.videoGraphics;
      setEnabled(!isTouch && vg?.customCursorTrail !== false && !vg?.maxOptimization && !vg?.ultraOptimization);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number | null = null;
    let isRunning = false;

    const ensureRunning = () => {
      if (!isRunning) {
        isRunning = true;
        animId = requestAnimationFrame(render);
      }
    };

    const resize = () => {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const handleMouseMove = (e: MouseEvent) => {
      const now = performance.now();
      if (now - lastEmitTime.current > 55 && Math.random() < 0.35 && particles.current.length < 24) {
        lastEmitTime.current = now;
        particles.current.push({
          id: nextId.current++,
          x: e.clientX + (Math.random() - 0.5) * 4,
          y: e.clientY + (Math.random() - 0.5) * 4,
          vx: (Math.random() - 0.5) * 0.8,
          vy: -0.4 - Math.random() * 0.8,
          size: 1.5 + Math.random() * 2,
          color: Math.random() > 0.3 ? '#7dd3fc' : '#e0f2fe',
          alpha: 0.65 + Math.random() * 0.25,
          decay: 0.03 + Math.random() * 0.02,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.1,
        });
        ensureRunning();
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      isMouseDown.current = true;
      const x = e.clientX;
      const y = e.clientY;

      slashes.current.push({
        id: nextId.current++,
        x,
        y,
        angle: -Math.PI / 4 + (Math.random() - 0.5) * 0.4,
        size: 18 + Math.random() * 8,
        alpha: 1.0,
      });

      const count = 6;
      for (let i = 0; i < count && particles.current.length < 28; i++) {
        const speed = 1.5 + Math.random() * 3.5;
        const angle = Math.random() * Math.PI * 2;
        particles.current.push({
          id: nextId.current++,
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 1.8 + Math.random() * 2.5,
          color: i % 2 === 0 ? '#38bdf8' : (i % 3 === 0 ? '#fef08a' : '#ffffff'),
          alpha: 1.0,
          decay: 0.04 + Math.random() * 0.03,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.2,
        });
      }
      ensureRunning();
    };

    const handleMouseUp = () => {
      isMouseDown.current = false;
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mousedown', handleMouseDown, { passive: true });
    window.addEventListener('mouseup', handleMouseUp, { passive: true });

    const render = () => {
      if (!ctx || !canvas) {
        isRunning = false;
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // 1. Draw Slashes (zero shadowBlur — layered outer glow stroke + bright core)
      for (let i = slashes.current.length - 1; i >= 0; i--) {
        const s = slashes.current[i];
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);

        ctx.beginPath();
        ctx.arc(0, 0, s.size, -Math.PI * 0.62, Math.PI * 0.22);
        ctx.strokeStyle = `rgba(56, 189, 248, ${s.alpha * 0.35})`;
        ctx.lineWidth = 6.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, s.size, -Math.PI * 0.6, Math.PI * 0.2);
        ctx.strokeStyle = `rgba(224, 242, 254, ${s.alpha * 0.9})`;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, s.size * 0.9, -Math.PI * 0.5, Math.PI * 0.1);
        ctx.strokeStyle = `rgba(255, 255, 255, ${s.alpha})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.restore();

        s.alpha -= 0.08;
        s.size += 1.2;
        if (s.alpha <= 0) {
          slashes.current.splice(i, 1);
        }
      }

      // 2. Draw Soul Motes / Sparks (zero shadowBlur)
      for (let i = particles.current.length - 1; i >= 0; i--) {
        const p = particles.current[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.95;
        p.vy *= 0.95;
        p.alpha -= p.decay;
        p.rotation += p.rotationSpeed;

        if (p.alpha <= 0) {
          particles.current.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.6, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Stop the loop when idle so it uses 0% CPU/GPU during combat
      if (slashes.current.length === 0 && particles.current.length === 0) {
        isRunning = false;
        animId = null;
        return;
      }

      animId = requestAnimationFrame(render);
    };

    return () => {
      if (animId !== null) cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      id="custom-cursor-effects-canvas"
      className="fixed inset-0 pointer-events-none z-50 overflow-hidden"
    />
  );
}
