import React, { useEffect, useRef } from 'react';
import { CharmManager } from '../charms/manager';
import { AudioManager } from '../audio/AudioManager';

export function MenuGamepadController() {
  const keyBufferRef = useRef<string[]>([]);
  const lastKeyPressTimeRef = useRef<number>(0);
  const gpBufferRef = useRef<number[]>([]);
  const lastGpPressTimeRef = useRef<number>(0);
  const prevGpButtonsRef = useRef<boolean[]>([]);

  useEffect(() => {
    // Keyboard sequence listener for "22331"
    const handleKeyDown = (e: KeyboardEvent) => {
      let digit: string | null = null;
      if (['1', '2', '3'].includes(e.key)) {
        digit = e.key;
      } else if (e.code === 'Digit1' || e.code === 'Numpad1') {
        digit = '1';
      } else if (e.code === 'Digit2' || e.code === 'Numpad2') {
        digit = '2';
      } else if (e.code === 'Digit3' || e.code === 'Numpad3') {
        digit = '3';
      }

      if (digit) {
        const now = Date.now();
        if (now - lastKeyPressTimeRef.current > 2500) {
          keyBufferRef.current = [];
        }
        lastKeyPressTimeRef.current = now;

        const buf = [...keyBufferRef.current, digit];
        if (buf.length > 5) buf.shift();
        keyBufferRef.current = buf;

        // Check sequence ['2', '2', '3', '3', '1']
        const target = ['2', '2', '3', '3', '1'];
        if (buf.length === 5 && buf.every((val, idx) => val === target[idx])) {
          const res = CharmManager.toggleEquipAll();
          if (res.equippedAll) {
            AudioManager.playCharmPreset();
          } else {
            AudioManager.playCharmUnequip();
          }
          keyBufferRef.current = [];
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    // Gamepad sequence listener for A, A, Y, Y, L2 (Buttons 0, 0, 3, 3, 6 or 4)
    const interval = setInterval(() => {
      if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
      const gamepads = navigator.getGamepads();
      let activeGp: Gamepad | null = null;
      for (let i = 0; i < gamepads.length; i++) {
        if (gamepads[i] && gamepads[i]!.connected) {
          activeGp = gamepads[i];
          break;
        }
      }

      if (!activeGp) return;

      const currButtons = activeGp.buttons.map(b => b.pressed);
      const prevButtons = prevGpButtonsRef.current;
      prevGpButtonsRef.current = currButtons;

      // Check for newly pressed buttons (edge detection)
      for (let i = 0; i < currButtons.length; i++) {
        if (currButtons[i] && (!prevButtons[i])) {
          // Button i was just pressed
          const now = Date.now();
          if (now - lastGpPressTimeRef.current > 2000) {
            gpBufferRef.current = [];
          }
          lastGpPressTimeRef.current = now;

          // Map L2/LT or LB (button 6 or 4 or 5) to general trigger if needed, or exact 6
          let btnCode = i;
          if (i === 4 || i === 5) btnCode = 6; // Treat shoulders/triggers flexibly for convenience

          const buf = [...gpBufferRef.current, btnCode];
          if (buf.length > 5) buf.shift();
          gpBufferRef.current = buf;

          // Target sequence: A (0), A (0), Y (3), Y (3), L2 (6)
          const targetGp = [0, 0, 3, 3, 6];
          if (buf.length === 5 && buf.every((val, idx) => val === targetGp[idx])) {
            CharmManager.toggleEquipAll();
            AudioManager.playCharmPreset();
            gpBufferRef.current = [];
          }
        }
      }
    }, 100);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearInterval(interval);
    };
  }, []);

  return null;
}
