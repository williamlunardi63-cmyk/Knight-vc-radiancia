import React, { useEffect, useState, useRef } from 'react';
import { SettingsManager, ControlBindings, MobileUIConfig, DEFAULT_MOBILE_UI, SettingsData } from '../game/settings';
import { Swords, ArrowUp, Zap, Sparkles, Heart, Moon } from 'lucide-react';

export function MobileControls() {
  const [settings, setSettings] = useState<SettingsData | null>(null);

  useEffect(() => {
    setSettings(SettingsManager.load());
  }, []);

  if (!settings) return null;

  const bindings = settings.controls;
  const config = settings.mobileUI || DEFAULT_MOBILE_UI;

  const emitKey = (code: string, isDown: boolean) => {
    const event = new KeyboardEvent(isDown ? 'keydown' : 'keyup', { code, bubbles: true });
    window.dispatchEvent(event);
  };

  const handleTouch = (action: keyof ControlBindings, isDown: boolean) => (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault(); 
    e.stopPropagation();
    emitKey(bindings[action], isDown);
  };

  const renderIcon = (action: keyof ControlBindings, label: string) => {
    if (config.iconTheme === 'text') return label;
    if (config.iconTheme === 'minimal') return '';
    
    // icons theme
    switch (action) {
      case 'ATTACK': return <Swords className="w-6 h-6" />;
      case 'JUMP': return <ArrowUp className="w-6 h-6" />;
      case 'DASH': return <Sparkles className="w-6 h-6" />;
      case 'SPELL': return <Zap className="w-6 h-6" />;
      case 'FOCUS': return <Heart className="w-6 h-6" />;
      case 'DREAM_NAIL': return <Moon className="w-6 h-6 text-fuchsia-300" />;
      case 'UP': return '⬆';
      case 'DOWN': return '⬇';
      case 'LEFT': return '⬅';
      case 'RIGHT': return '➡';
      default: return label;
    }
  };

  const Button = ({ action, label, className = '' }: { action: keyof ControlBindings, label: string, className?: string }) => {
    const baseClasses = config.iconTheme === 'minimal' 
      ? `w-14 h-14 bg-white/10 border border-white/20 rounded-full active:bg-white/30 backdrop-blur-sm`
      : `w-16 h-16 bg-slate-800/60 border border-slate-600/50 rounded-full text-slate-200 active:bg-slate-600/80`;
      
    return (
      <button
        className={`${baseClasses} active:scale-95 flex items-center justify-center font-bold text-sm shadow-lg select-none touch-none ${className}`}
        onTouchStart={handleTouch(action, true)}
        onTouchEnd={handleTouch(action, false)}
        onTouchCancel={handleTouch(action, false)}
        onMouseDown={handleTouch(action, true)}
        onMouseUp={handleTouch(action, false)}
        onMouseLeave={handleTouch(action, false)}
      >
        {renderIcon(action, label)}
      </button>
    );
  };

  return (
    <div className="absolute inset-0 z-20 pointer-events-none flex justify-between items-end p-4 md:p-8 overflow-hidden">
      
      {/* LEFT SIDE (Movement) */}
      <div 
        className="pointer-events-auto flex flex-col items-center gap-2 mb-4 ml-2" 
        style={{ 
          transform: `translate(${config.leftX ?? 0}px, ${config.leftY ?? 0}px) scale(${config.scale * (config.dpadScale ?? 1)})`, 
          transformOrigin: 'bottom left' 
        }}
      >
        {config.dpadType === 'dpad' ? (
          <>
            <Button action="UP" label="W" className="mb-1" />
            <div className="flex gap-16">
              <Button action="LEFT" label="A" />
              <Button action="RIGHT" label="D" />
            </div>
            <Button action="DOWN" label="S" className="mt-1" />
          </>
        ) : (
          <VirtualJoystick bindings={bindings} scale={config.scale * (config.dpadScale ?? 1)} />
        )}
      </div>

      {/* RIGHT SIDE (Actions) */}
      <div 
        className="pointer-events-auto flex flex-wrap justify-end gap-3 max-w-[200px] mb-4 mr-2" 
        style={{ 
          transform: `translate(${config.rightX ?? 0}px, ${config.rightY ?? 0}px) scale(${config.scale * (config.actionScale ?? 1)})`, 
          transformOrigin: 'bottom right' 
        }}
      >
        <Button action="ATTACK" label="ATK" className={config.iconTheme !== 'minimal' ? "bg-red-900/60 border-red-500/50" : ""} />
        <Button action="JUMP" label="PULO" className={config.iconTheme !== 'minimal' ? "bg-blue-900/60 border-blue-500/50" : ""} />
        <Button action="DASH" label="DASH" className={config.iconTheme !== 'minimal' ? "bg-purple-900/60 border-purple-500/50" : ""} />
        <Button action="SPELL" label="MAGIA" className={config.iconTheme !== 'minimal' ? "bg-indigo-900/60 border-indigo-500/50" : ""} />
        <Button action="FOCUS" label="CURA" className={config.iconTheme !== 'minimal' ? "bg-emerald-900/60 border-emerald-500/50" : ""} />
        <Button action="DREAM_NAIL" label="SONHO" className={config.iconTheme !== 'minimal' ? "bg-fuchsia-950/80 border-fuchsia-400/60 shadow-[0_0_12px_rgba(217,70,239,0.35)]" : ""} />
      </div>
    </div>
  );
}

function VirtualJoystick({ bindings, scale }: { bindings: ControlBindings, scale: number }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const activeKeys = useRef(new Set<string>());

  const emitKey = (code: string, isDown: boolean) => {
    if (isDown && !activeKeys.current.has(code)) {
      window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
      activeKeys.current.add(code);
    } else if (!isDown && activeKeys.current.has(code)) {
      window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
      activeKeys.current.delete(code);
    }
  };

  const handleMove = (clientX: number, clientY: number) => {
    if (!containerRef.current || !activeRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    
    // Calculate difference, invert scale so it visually matches finger
    let dx = (clientX - centerX) / scale;
    let dy = (clientY - centerY) / scale;
    
    const distance = Math.sqrt(dx * dx + dy * dy);
    const maxRadius = 50; // pixels
    
    if (distance > maxRadius) {
      dx = (dx / distance) * maxRadius;
      dy = (dy / distance) * maxRadius;
    }
    
    setPos({ x: dx, y: dy });

    // Emulate key presses based on zones
    const threshold = 20;
    emitKey(bindings.LEFT, dx < -threshold);
    emitKey(bindings.RIGHT, dx > threshold);
    emitKey(bindings.UP, dy < -threshold);
    emitKey(bindings.DOWN, dy > threshold);
  };

  const handleEnd = () => {
    activeRef.current = false;
    setPos({ x: 0, y: 0 });
    emitKey(bindings.LEFT, false);
    emitKey(bindings.RIGHT, false);
    emitKey(bindings.UP, false);
    emitKey(bindings.DOWN, false);
  };

  return (
    <div 
      ref={containerRef}
      className="w-40 h-40 bg-slate-800/40 border-2 border-slate-600/30 rounded-full relative flex items-center justify-center touch-none select-none shadow-lg mb-4 ml-4"
      onTouchStart={(e) => {
        activeRef.current = true;
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }}
      onTouchMove={(e) => handleMove(e.touches[0].clientX, e.touches[0].clientY)}
      onTouchEnd={handleEnd}
      onTouchCancel={handleEnd}
      onMouseDown={(e) => {
        activeRef.current = true;
        handleMove(e.clientX, e.clientY);
      }}
      onMouseMove={(e) => activeRef.current && handleMove(e.clientX, e.clientY)}
      onMouseUp={handleEnd}
      onMouseLeave={handleEnd}
    >
      <div 
        className="w-16 h-16 bg-white/20 border-2 border-white/40 rounded-full shadow-inner pointer-events-none transition-transform duration-75"
        style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
      />
    </div>
  );
}
