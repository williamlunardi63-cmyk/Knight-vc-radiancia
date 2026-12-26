import React, { useEffect, useRef } from 'react';
import { CharmManager } from '../charms/manager';
import { AudioManager } from '../audio/AudioManager';

export function MenuGamepadController() {
  const keyBufferRef = useRef<string[]>([]);
  const downloadKeyBufferRef = useRef<string[]>([]);
  const lastKeyPressTimeRef = useRef<number>(0);
  const gpBufferRef = useRef<number[]>([]);
  const gpDownloadBufferRef = useRef<number[]>([]);
  const lastGpPressTimeRef = useRef<number>(0);
  const prevGpButtonsRef = useRef<boolean[]>([]);

  useEffect(() => {
    // Keyboard listener for secret codes
    const handleKeyDown = async (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }

      const now = Date.now();
      if (now - lastKeyPressTimeRef.current > 4000) {
        keyBufferRef.current = [];
        downloadKeyBufferRef.current = [];
      }
      lastKeyPressTimeRef.current = now;

      // 1. Detect 'aa dd 22' download code
      let charVal: string | null = null;
      if (e.key) {
        const k = e.key.toLowerCase();
        if (k === 'a' || k === 'd' || k === '2' || k === ' ') {
          charVal = k;
        }
      }
      if (!charVal) {
        if (e.code === 'KeyA') charVal = 'a';
        else if (e.code === 'KeyD') charVal = 'd';
        else if (e.code === 'Digit2' || e.code === 'Numpad2') charVal = '2';
      }

      if (charVal) {
        const dBuf = [...downloadKeyBufferRef.current, charVal];
        if (dBuf.length > 15) dBuf.shift();
        downloadKeyBufferRef.current = dBuf;

        const clean = dBuf.join('').replace(/\s+/g, '');
        if (clean.endsWith('aadd22')) {
          downloadKeyBufferRef.current = [];
          AudioManager.playSound('achievement');
          if ((window as any).Achievements) {
            (window as any).Achievements.onSecretCodeUsed('AADD22');
          }
          const { downloadGamePackage } = await import('../utils/gameDownloader');
          const res = await downloadGamePackage();
          window.dispatchEvent(new CustomEvent('secret-download-triggered', { detail: { pwaPrompted: res.pwaPrompted } }));
        }
      }

      // 2. Keyboard sequence listener for "22331"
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

    // Gamepad sequence listener for menu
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
          const now = Date.now();
          if (now - lastGpPressTimeRef.current > 3000) {
            gpBufferRef.current = [];
            gpDownloadBufferRef.current = [];
          }
          lastGpPressTimeRef.current = now;

          // Target sequence for Charms: A (0), A (0), Y (3), Y (3), L2 (6)
          let btnCode = i;
          if (i === 4 || i === 5) btnCode = 6;

          const buf = [...gpBufferRef.current, btnCode];
          if (buf.length > 5) buf.shift();
          gpBufferRef.current = buf;

          const targetGp = [0, 0, 3, 3, 6];
          if (buf.length === 5 && buf.every((val, idx) => val === targetGp[idx])) {
            CharmManager.toggleEquipAll();
            AudioManager.playCharmPreset();
            gpBufferRef.current = [];
          }

          // Target sequence for Download: A (0), A (0), D-Pad Down/X (13 or 2), D-Pad Down/X (13 or 2), B (1), B (1)
          let dlBtn = i;
          if (i === 13) dlBtn = 2; // Treat D-Pad down as 2
          const dlBuf = [...gpDownloadBufferRef.current, dlBtn];
          if (dlBuf.length > 6) dlBuf.shift();
          gpDownloadBufferRef.current = dlBuf;

          // [A, A, Down/X, Down/X, B, B] -> [0, 0, 2, 2, 1, 1]
          const targetDl = [0, 0, 2, 2, 1, 1];
          if (dlBuf.length === 6 && dlBuf.every((val, idx) => val === targetDl[idx])) {
            AudioManager.playSound('achievement');
            import('../utils/gameDownloader').then(({ downloadGamePackage }) =>
              downloadGamePackage().then(res => {
                window.dispatchEvent(new CustomEvent('secret-download-triggered', { detail: { pwaPrompted: res.pwaPrompted } }));
              })
            );
            gpDownloadBufferRef.current = [];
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
