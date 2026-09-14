import { GAME_WIDTH, GAME_HEIGHT } from '../constants';
import { BossPhase, BossAttackType } from './types';
import { BeamBurstRay, RadialSword, HomingOrb, BigBeamLaser, Particle } from './Projectiles';
import { AudioManager } from '../../audio/AudioManager';

export class MoonLeechClot {
  x: number;
  y: number;
  hp: number = 80;
  maxHp: number = 80;
  speed: number = 190;
  radius: number = 14;
  isDestroyed: boolean = false;
  pulseTimer: number = 0;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  update(dt: number, targetX: number, targetY: number): boolean {
    if (this.isDestroyed || this.hp <= 0) return false;
    this.pulseTimer += dt * 8;

    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 30) {
      // Reached Moon Lord mouth -> Clot is absorbed and heals the boss
      return false;
    }

    this.x += (dx / dist) * this.speed * dt;
    this.y += (dy / dist) * this.speed * dt;
    return true;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const drawY = this.y - camY;
    ctx.save();
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 14;

    // Fleshy red/crimson clot with cyan pulsating aura
    const pulse = 1 + Math.sin(this.pulseTimer) * 0.2;
    ctx.fillStyle = '#be123c';
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.radius * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner bright core
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.arc(this.x - 2, drawY - 2, this.radius * 0.45 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

export class PhantasmalEyeProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number = 380;
  life: number = 4.5;
  radius: number = 12;
  angle: number;
  pulseTimer: number = 0;

  constructor(x: number, y: number, targetX: number, targetY: number) {
    this.x = x;
    this.y = y;
    this.angle = Math.atan2(targetY - y, targetX - x) + (Math.random() - 0.5) * 0.3;
    this.vx = Math.cos(this.angle) * this.speed;
    this.vy = Math.sin(this.angle) * this.speed;
  }

  update(dt: number, targetX: number, targetY: number): boolean {
    this.life -= dt;
    this.pulseTimer += dt * 6;
    if (this.life <= 0) return false;

    // Soft homing trajectory toward player
    const desiredAngle = Math.atan2(targetY - this.y, targetX - this.x);
    let diff = desiredAngle - this.angle;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;

    this.angle += Math.sign(diff) * Math.min(Math.abs(diff), 2.2 * dt);
    this.vx = Math.cos(this.angle) * this.speed;
    this.vy = Math.sin(this.angle) * this.speed;

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    return true;
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const drawY = this.y - camY;
    ctx.save();
    ctx.shadowColor = '#00f5d4';
    ctx.shadowBlur = 12;

    // Cyan glowing eye projectile with trail
    ctx.fillStyle = '#0f2b26';
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#00f5d4';
    ctx.beginPath();
    ctx.arc(this.x + Math.cos(this.angle) * 4, drawY + Math.sin(this.angle) * 4, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

export class TrueEyeOfCthulhu {
  x: number;
  y: number;
  vx: number = 0;
  vy: number = 0;
  orbitAngle: number;
  orbitRadius: number = 190;
  size: number = 24;
  attackTimer: number = 0;
  pulseTimer: number = 0;
  attackPatternTimer: number = 0;

  constructor(x: number, y: number, orbitAngle: number = 0) {
    this.x = x;
    this.y = y;
    this.orbitAngle = orbitAngle;
    this.attackPatternTimer = Math.random() * 2.0;
  }

  update(dt: number, targetX: number, targetY: number, bossX: number, bossY: number, owner: MoonLordAI) {
    this.orbitAngle += dt * 0.9;
    this.pulseTimer += dt * 4;
    this.attackPatternTimer += dt;
    
    // Floating orbit around upper arena / boss position
    const destX = bossX + Math.cos(this.orbitAngle) * this.orbitRadius;
    const destY = bossY + Math.sin(this.orbitAngle * 1.3) * 80 - 50;

    this.x += (destX - this.x) * 4.5 * dt;
    this.y += (destY - this.y) * 4.5 * dt;
    this.attackTimer += dt;

    // True Eye Autonomous Attack Rotation
    if (this.attackPatternTimer > 2.8) {
      this.attackPatternTimer = 0;
      const roll = Math.random();
      if (roll < 0.4) {
        // True Eye Mini-Deathray
        const beamAngle = Math.atan2(targetY - this.y, targetX - this.x);
        const beam = new BeamBurstRay(this.x, this.y, beamAngle);
        beam.beamWidth = 28;
        beam.telegraphTime = 0.45;
        beam.fireDuration = 0.35;
        owner.beams.push(beam);
      } else if (roll < 0.75) {
        // True Eye Phantasmal Eye burst
        for (let i = 0; i < 3; i++) {
          owner.phantasmalEyes.push(new PhantasmalEyeProjectile(this.x, this.y, targetX + (i - 1) * 60, targetY));
        }
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    const drawY = this.y - camY;
    ctx.save();
    
    // Outer Cyan Aura
    ctx.shadowColor = '#00f5d4';
    ctx.shadowBlur = 15;

    // Tentacles trailing behind
    ctx.strokeStyle = '#2ec4b6';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const angle = (i - 1) * 0.4 + Math.sin(this.pulseTimer + i) * 0.2;
      ctx.beginPath();
      ctx.moveTo(this.x, drawY);
      ctx.quadraticCurveTo(
        this.x - Math.cos(angle) * 20,
        drawY + 30 + i * 5,
        this.x - Math.cos(angle) * 35,
        drawY + 50 + Math.sin(this.pulseTimer * 2) * 8
      );
      ctx.stroke();
    }

    // Eyeball Sclera (Dark Teal)
    ctx.fillStyle = '#0f2b26';
    ctx.beginPath();
    ctx.arc(this.x, drawY, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Iris & Pupil (Glowing Cyan)
    const pupilScale = 1 + Math.sin(this.pulseTimer) * 0.15;
    ctx.fillStyle = '#00f5d4';
    ctx.beginPath();
    ctx.arc(this.x, drawY, (this.size * 0.55) * pupilScale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.x - 2, drawY - 2, this.size * 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

export class MoonLordAI {
  x: number = 600;
  y: number = 190;
  vx: number = 0;
  vy: number = 0;
  width: number = 220;
  height: number = 260;

  // Total Boss HP: 3500 (Phase 1 Eyes: 2300 HP total, Phase 2 Core: 1200 HP)
  health: number = 3500;
  maxHealth: number = 3500;

  phase: BossPhase = BossPhase.PHASE_1;
  currentAttack: BossAttackType = BossAttackType.IDLE;

  // Timers & State Controls
  stateTimer: number = 0;
  attackCooldown: number = 1.0;
  teleportCooldown: number = 3.0;
  isTeleporting: boolean = false;
  teleportAlpha: number = 1;
  invulnTimer: number = 0;
  isStaggered: boolean = false;
  vulnerableToFinish: boolean = false;
  isDefeated: boolean = false;
  isAtomicRadiance: boolean = false;

  floatTimer: number = 0;

  // Destructible Eye Parts (Phase 1)
  headEye = {
    hp: 900,
    maxHp: 900,
    isOpen: false,
    openTimer: 0,
    isDestroyed: false,
    aimAngle: Math.PI / 2
  };

  leftHand = {
    x: 360,
    y: 220,
    hp: 700,
    maxHp: 700,
    isOpen: true,
    isDestroyed: false
  };

  rightHand = {
    x: 840,
    y: 220,
    hp: 700,
    maxHp: 700,
    isOpen: true,
    isDestroyed: false
  };

  chestCore = {
    hp: 1200,
    maxHp: 1200,
    isOpen: false
  };

  trueEyes: TrueEyeOfCthulhu[] = [];
  phantasmalEyes: PhantasmalEyeProjectile[] = [];
  moonLeechClots: MoonLeechClot[] = [];

  // Engine Compatibility Projectile Collections
  whiteFlashTimer: number = 0; // Pure white damage flash on hit
  orbs: HomingOrb[] = [];
  beams: BeamBurstRay[] = [];
  radialSwords: RadialSword[] = [];
  fallingSwords: any[] = [];
  swordWalls: any[] = [];
  wallsOfLight: any[] = [];
  bigBeams: BigBeamLaser[] = [];
  particles: Particle[] = [];

  // Moon Bite Tongue / Tentacle state
  isMoonBiteActive: boolean = false;
  moonBiteTongue = { x: 0, y: 0, targetX: 0, targetY: 0, progress: 0, maxProgress: 1.0, active: false };

  // Telegraph / Deathray charge state
  deathrayTelegraphTimer: number = 0;
  isChargingDeathray: boolean = false;
  deathrayTargetAngle: number = Math.PI / 2;

  // Attack Animation Timers & Visual States
  leftHandRecoil: number = 0;
  rightHandRecoil: number = 0;
  leftHandGlow: number = 0;
  rightHandGlow: number = 0;
  handShockwaves: { x: number; y: number; radius: number; maxRadius: number; alpha: number; color: string }[] = [];
  coreEnergyTimer: number = 0;

  enableAtomic() {
    this.isAtomicRadiance = true;
    this.health = 4500;
    this.maxHealth = 4500;
    this.attackCooldown = 0.6;
  }

  takeDamage(amount: number) {
    this.onTakeDamage(amount);
  }

  update(dt: number, playerX: number, playerY: number, playerVx: number, playerVy: number, arena?: any, engine?: any) {
    if (this.isDefeated) return;

    this.stateTimer += dt;
    this.floatTimer += dt * 1.5;

    if (this.invulnTimer > 0) {
      this.invulnTimer -= dt;
    }
    if (this.whiteFlashTimer > 0) {
      this.whiteFlashTimer -= dt;
    }

    // ==========================================
    // MOON LORD SMOOTH FLOATING & INERTIA CHASE PHYSICS
    // ==========================================
    
    // 1. Calculate Target Combat Hover Position
    // Maintains ~210px vertical distance above player and a dynamic horizontal offset
    const playerDir = playerVx !== 0 ? Math.sign(playerVx) : (playerX > this.x ? 1 : -1);
    const idealDistX = 120; // Preferred horizontal combat offset
    const idealDistY = 220; // Preferred vertical hover height above player

    const targetX = playerX - playerDir * (idealDistX * 0.5);
    const targetY = Math.max(110, Math.min(GAME_HEIGHT - 280, playerY - idealDistY));

    // Distance vector to target
    const distX = targetX - this.x;
    const distY = targetY - this.y;

    // Movement Parameters (Heavy Alien Cosmic Leviathan)
    let maxSpeedX = 240;
    let maxSpeedY = 180;
    let accelX = 320;
    let accelY = 240;
    const friction = 0.93;

    // During Deathray charging, movement slows down slightly for telegraph readability
    if (this.isChargingDeathray) {
      maxSpeedX *= 0.35;
      maxSpeedY *= 0.35;
      accelX *= 0.3;
      accelY *= 0.3;
    }

    // 2. Horizontal Motion with Acceleration & Smooth Deceleration
    if (Math.abs(distX) > 12) {
      const desiredVx = Math.sign(distX) * Math.min(maxSpeedX, Math.abs(distX) * 1.5);
      this.vx += Math.sign(desiredVx - this.vx) * accelX * dt;
    } else {
      this.vx *= friction;
    }

    // 3. Vertical Motion with Acceleration & Smooth Deceleration
    if (Math.abs(distY) > 12) {
      const desiredVy = Math.sign(distY) * Math.min(maxSpeedY, Math.abs(distY) * 1.5);
      this.vy += Math.sign(desiredVy - this.vy) * accelY * dt;
    } else {
      this.vy *= friction;
    }

    // Speed caps
    this.vx = Math.max(-maxSpeedX, Math.min(maxSpeedX, this.vx));
    this.vy = Math.max(-maxSpeedY, Math.min(maxSpeedY, this.vy));

    // Update Position
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Keep within arena horizontal and vertical boundaries
    this.x = Math.max(160, Math.min(GAME_WIDTH - 160, this.x));
    this.y = Math.max(90, Math.min(GAME_HEIGHT - 220, this.y));

    // 4. Sinusoidal floating animation for body and hands overlay + Recoil Offset
    const floatOffsetY = Math.sin(this.floatTimer) * 12;

    this.leftHandRecoil = Math.max(0, this.leftHandRecoil - dt * 4);
    this.rightHandRecoil = Math.max(0, this.rightHandRecoil - dt * 4);
    this.leftHandGlow = Math.max(0, this.leftHandGlow - dt * 3);
    this.rightHandGlow = Math.max(0, this.rightHandGlow - dt * 3);
    this.coreEnergyTimer += dt * (this.chestCore.isOpen ? 4 : 2);

    // Hands offset by float, recoil push, and subtle rotation
    this.leftHand.x = this.x - 220 + Math.sin(this.floatTimer * 0.8) * 12 - this.leftHandRecoil * 15;
    this.leftHand.y = this.y + 40 + floatOffsetY + Math.cos(this.floatTimer * 0.9) * 10 + this.leftHandRecoil * 10;

    this.rightHand.x = this.x + 220 - Math.sin(this.floatTimer * 0.8) * 12 + this.rightHandRecoil * 15;
    this.rightHand.y = this.y + 40 + floatOffsetY + Math.cos(this.floatTimer * 0.9) * 10 + this.rightHandRecoil * 10;

    // Update Hand Shockwave Rings
    this.handShockwaves = this.handShockwaves.filter(sw => {
      sw.radius += dt * 180;
      sw.alpha -= dt * 2.2;
      return sw.alpha > 0;
    });

    // Head Eye Open/Close Cycle
    if (!this.headEye.isDestroyed && !this.isChargingDeathray) {
      this.headEye.openTimer += dt;
      if (this.headEye.openTimer >= 3.5) {
        this.headEye.isOpen = !this.headEye.isOpen;
        this.headEye.openTimer = 0;
      }
    }

    // Aim head eye towards player
    const dx = playerX - this.x;
    const dy = playerY - (this.y - 75);
    this.headEye.aimAngle = Math.atan2(dy, dx);

    // Update True Eyes of Cthulhu
    this.trueEyes.forEach((eye) => eye.update(dt, playerX, playerY, this.x, this.y, this));

    // Update Phantasmal Eyes and Moon Leech Clots
    this.phantasmalEyes = this.phantasmalEyes.filter((eye) => eye.update(dt, playerX, playerY));
    this.moonLeechClots = this.moonLeechClots.filter((clot) => {
      const alive = clot.update(dt, this.x, this.y - 15);
      if (!alive && clot.hp > 0 && !clot.isDestroyed) {
        // Clot reached Moon Lord mouth -> Heal boss!
        this.health = Math.min(this.maxHealth, this.health + 180);
        AudioManager.playOrbSpawn();
        for (let i = 0; i < 15; i++) {
          this.particles.push({
            x: this.x,
            y: this.y - 15,
            vx: (Math.random() - 0.5) * 180,
            vy: (Math.random() - 0.5) * 180,
            color: '#00f5d4',
            life: 0.5,
            maxLife: 0.5,
            size: 5,
            alpha: 1,
            shape: 'circle'
          });
        }
      }
      return alive;
    });

    // Update Moon Bite Tongue
    if (this.moonBiteTongue.active) {
      this.moonBiteTongue.progress += dt * 2.5;
      if (this.moonBiteTongue.progress >= 1.0) {
        this.moonBiteTongue.active = false;
      }
    }

    // Update Projectiles
    this.updateProjectiles(dt, playerX, playerY, arena);

    // AI Attack Execution Loop
    this.attackCooldown -= dt;
    if (this.attackCooldown <= 0) {
      this.executeRandomAttack(playerX, playerY);
    }

    // Deathray charging logic with converging cosmic energy particles
    if (this.isChargingDeathray) {
      this.deathrayTelegraphTimer -= dt;
      // Head eye tracks player during telegraph
      this.deathrayTargetAngle = Math.atan2(playerY - (this.y - 75), playerX - this.x);
      
      // Spawn inward converging energy particles towards the forehead eye
      if (Math.random() < 0.6) {
        const particleAngle = Math.random() * Math.PI * 2;
        const particleRadius = 80 + Math.random() * 40;
        const eyeX = this.x;
        const eyeY = this.y - 75;
        this.particles.push({
          x: eyeX + Math.cos(particleAngle) * particleRadius,
          y: eyeY + Math.sin(particleAngle) * particleRadius,
          vx: -Math.cos(particleAngle) * 180,
          vy: -Math.sin(particleAngle) * 180,
          life: 0.45,
          maxLife: 0.45,
          color: '#00f5d4',
          size: 4 + Math.random() * 3,
          alpha: 1,
          shape: 'circle'
        });
      }

      if (this.deathrayTelegraphTimer <= 0) {
        this.isChargingDeathray = false;
        this.firePhantasmalDeathray(this.deathrayTargetAngle);
      }
    }
  }

  private executeRandomAttack(playerX: number, playerY: number) {
    const isPhase2 = this.phase === BossPhase.PHASE_2;
    this.attackCooldown = isPhase2 ? 0.95 : 1.35; // Shortened cooldowns for intense speed!

    const attacks: string[] = ['SPHERES', 'BOLTS', 'PHANTASMAL_EYES', 'MOON_BITE'];
    if (!this.headEye.isDestroyed && (this.headEye.isOpen || isPhase2)) {
      attacks.push('DEATHRAY');
    }
    if (this.trueEyes.length > 0) {
      attacks.push('TRUE_EYE_BARRAGE');
    }

    const chosen = attacks[Math.floor(Math.random() * attacks.length)];

    switch (chosen) {
      case 'DEATHRAY':
        this.chargePhantasmalDeathray(playerX, playerY);
        break;
      case 'SPHERES':
        this.firePhantasmalSpheres(playerX, playerY);
        break;
      case 'BOLTS':
        this.firePhantasmalBolts(playerX, playerY);
        break;
      case 'PHANTASMAL_EYES':
        this.firePhantasmalEyeBarrage(playerX, playerY);
        break;
      case 'MOON_BITE':
        this.fireMoonBiteTentacle(playerX, playerY);
        break;
      case 'TRUE_EYE_BARRAGE':
        this.executeTrueEyeBarrage(playerX, playerY);
        break;
    }
  }

  private fireMoonBiteTentacle(playerX: number, playerY: number) {
    this.moonBiteTongue = {
      x: this.x,
      y: this.y + 25,
      targetX: playerX,
      targetY: playerY,
      progress: 0,
      maxProgress: 1.0,
      active: true
    };
    AudioManager.playDash();

    // Spawn 2 Moon Leech Clots from near player that crawl back to Moon Lord
    setTimeout(() => {
      this.moonLeechClots.push(new MoonLeechClot(playerX - 25, playerY - 15));
      this.moonLeechClots.push(new MoonLeechClot(playerX + 25, playerY - 15));
    }, 280);
  }

  private firePhantasmalEyeBarrage(playerX: number, playerY: number) {
    AudioManager.playSwordBurst();
    const count = 4;
    for (let i = 0; i < count; i++) {
      const offsetX = (i - 1.5) * 45;
      this.phantasmalEyes.push(new PhantasmalEyeProjectile(this.x + offsetX, this.y - 40, playerX, playerY));
    }
  }

  private chargePhantasmalDeathray(playerX: number, playerY: number) {
    if (this.headEye.isDestroyed) return;
    this.headEye.isOpen = true;
    this.isChargingDeathray = true;
    this.deathrayTelegraphTimer = 0.75; // Faster 0.75s telegraph! Highly responsive!
    this.deathrayTargetAngle = Math.atan2(playerY - (this.y - 75), playerX - this.x);
    AudioManager.playBigBeamCharge();
  }

  private firePhantasmalDeathray(angle: number) {
    // Fire thick cyan Phantasmal Deathray sweeping across the arena
    const beam = new BeamBurstRay(this.x, this.y - 75, angle);
    beam.beamWidth = 75; // Massive beam!
    beam.telegraphTime = 0.1;
    beam.fireDuration = 0.6;
    this.beams.push(beam);
    AudioManager.playBeamFire();

    // Spawn dramatic cyan energy particles around head
    for (let i = 0; i < 20; i++) {
      this.particles.push({
        x: this.x + (Math.random() - 0.5) * 60,
        y: this.y - 75 + (Math.random() - 0.5) * 40,
        vx: Math.cos(angle) * (200 + Math.random() * 200),
        vy: Math.sin(angle) * (200 + Math.random() * 200),
        life: 0.5,
        maxLife: 0.5,
        color: '#00f5d4',
        size: 6,
        alpha: 1,
        shape: 'circle'
      });
    }
  }

  private firePhantasmalSpheres(playerX: number, playerY: number) {
    // Trigger Hand Attack Recoil & Palm Energy Glow
    if (!this.leftHand.isDestroyed) {
      this.leftHandRecoil = 1.0;
      this.leftHandGlow = 1.0;
      this.handShockwaves.push({ x: this.leftHand.x, y: this.leftHand.y, radius: 10, maxRadius: 75, alpha: 1.0, color: '#00f5d4' });
    }
    if (!this.rightHand.isDestroyed) {
      this.rightHandRecoil = 1.0;
      this.rightHandGlow = 1.0;
      this.handShockwaves.push({ x: this.rightHand.x, y: this.rightHand.y, radius: 10, maxRadius: 75, alpha: 1.0, color: '#00f5d4' });
    }

    // Launch homing teal spheres from active hand eyes or body
    const spawnPoints: { x: number; y: number }[] = [];
    if (!this.leftHand.isDestroyed) spawnPoints.push({ x: this.leftHand.x, y: this.leftHand.y });
    if (!this.rightHand.isDestroyed) spawnPoints.push({ x: this.rightHand.x, y: this.rightHand.y });
    
    if (spawnPoints.length === 0) {
      spawnPoints.push({ x: this.x, y: this.y - 60 });
    }

    AudioManager.playOrbSpawn();

    spawnPoints.forEach((pt) => {
      for (let i = 0; i < 2; i++) {
        const angle = Math.atan2(playerY - pt.y, playerX - pt.x) + (i - 0.5) * 0.4;
        const orb = new HomingOrb(
          pt.x + (i - 0.5) * 30,
          pt.y,
          angle,
          340
        );
        this.orbs.push(orb);
      }
    });
  }

  private firePhantasmalBolts(playerX: number, playerY: number) {
    // Trigger Hand recoil & palm glow
    if (!this.leftHand.isDestroyed) {
      this.leftHandGlow = 0.8;
      this.leftHandRecoil = 0.6;
      this.handShockwaves.push({ x: this.leftHand.x, y: this.leftHand.y, radius: 8, maxRadius: 55, alpha: 0.9, color: '#2ec4b6' });
    }
    if (!this.rightHand.isDestroyed) {
      this.rightHandGlow = 0.8;
      this.rightHandRecoil = 0.6;
      this.handShockwaves.push({ x: this.rightHand.x, y: this.rightHand.y, radius: 8, maxRadius: 55, alpha: 0.9, color: '#2ec4b6' });
    }

    // Fast cyan energy bolts in spread pattern
    AudioManager.playSwordBurst();
    const count = 7;
    const baseAngle = Math.atan2(playerY - this.y, playerX - this.x);
    
    for (let i = 0; i < count; i++) {
      const angle = baseAngle + (i - (count - 1) / 2) * 0.18;
      const bolt = new RadialSword(this.x, this.y - 30, angle);
      bolt.speed = 460;
      this.radialSwords.push(bolt);
    }
  }

  private executeTrueEyeBarrage(playerX: number, playerY: number) {
    if (this.trueEyes.length === 0) return;
    
    // True Eyes of Cthulhu fire mini laser rays!
    this.trueEyes.forEach((eye) => {
      const angle = Math.atan2(playerY - eye.y, playerX - eye.x);
      const beam = new BeamBurstRay(eye.x, eye.y, angle);
      beam.beamWidth = 24;
      beam.telegraphTime = 0.5;
      beam.fireDuration = 0.3;
      this.beams.push(beam);
    });
  }

  private updateProjectiles(dt: number, playerX: number, playerY: number, arena: any) {
    this.orbs = this.orbs.filter((orb) => orb.update(dt, playerX, playerY, arena?.platforms || []));
    this.beams = this.beams.filter((beam) => beam.update(dt));
    this.radialSwords = this.radialSwords.filter((sword) => sword.update(dt));
    this.particles = this.particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      return p.life > 0;
    });
  }

  getHitbox(): { x: number; y: number; w: number; h: number } | null {
    if (this.isDefeated) return null;

    // Body Contact box
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height / 2,
      w: this.width,
      h: this.height
    };
  }

  onTakeDamage(amount: number) {
    // In Phase 1, damage is distributed to active eyes
    if (this.phase === BossPhase.PHASE_1) {
      if (!this.leftHand.isDestroyed) {
        this.leftHand.hp -= amount;
        if (this.leftHand.hp <= 0) {
          this.destroyEye('left');
        }
      } else if (!this.rightHand.isDestroyed) {
        this.rightHand.hp -= amount;
        if (this.rightHand.hp <= 0) {
          this.destroyEye('right');
        }
      } else if (!this.headEye.isDestroyed) {
        this.headEye.hp -= amount;
        if (this.headEye.hp <= 0) {
          this.destroyEye('head');
        }
      }

      if (this.leftHand.isDestroyed && this.rightHand.isDestroyed && this.headEye.isDestroyed) {
        this.transitionToPhase2();
      }
    } else if (this.phase === BossPhase.PHASE_2) {
      this.chestCore.hp -= amount;
      if (this.chestCore.hp <= 0) {
        this.triggerDefeat();
      }
    }
  }

  private destroyEye(which: 'left' | 'right' | 'head') {
    let spawnX = this.x;
    let spawnY = this.y;

    if (which === 'left') {
      this.leftHand.isDestroyed = true;
      spawnX = this.leftHand.x;
      spawnY = this.leftHand.y;
    } else if (which === 'right') {
      this.rightHand.isDestroyed = true;
      spawnX = this.rightHand.x;
      spawnY = this.rightHand.y;
    } else if (which === 'head') {
      this.headEye.isDestroyed = true;
      spawnX = this.x;
      spawnY = this.y - 75;
    }

    // Spawn True Eye of Cthulhu from destroyed socket!
    const orbitAngle = (this.trueEyes.length * (Math.PI * 2 / 3));
    this.trueEyes.push(new TrueEyeOfCthulhu(spawnX, spawnY, orbitAngle));
    AudioManager.playBossStagger();

    // Burst of cyan particles
    for (let i = 0; i < 30; i++) {
      this.particles.push({
        x: spawnX,
        y: spawnY,
        vx: (Math.random() - 0.5) * 300,
        vy: (Math.random() - 0.5) * 300,
        color: '#00f5d4',
        life: 0.8,
        maxLife: 0.8,
        size: 8,
        alpha: 1,
        shape: 'circle'
      });
    }
  }

  private transitionToPhase2() {
    this.phase = BossPhase.PHASE_2;
    this.chestCore.isOpen = true;
    this.invulnTimer = 1.0;
    AudioManager.playBossStagger();
  }

  processPhaseThresholds(): { died: boolean; staggered: boolean } {
    if (this.health <= 0) {
      this.triggerDefeat();
      return { died: true, staggered: false };
    }

    if (this.phase === BossPhase.PHASE_1 && (this.health <= 1200 || (this.leftHand.isDestroyed && this.rightHand.isDestroyed && this.headEye.isDestroyed))) {
      this.transitionToPhase2();
      return { died: false, staggered: true };
    }

    return { died: false, staggered: false };
  }

  triggerDefeat() {
    this.isDefeated = true;
    this.phase = BossPhase.DEFEATED;
    this.health = 0;

    for (let i = 0; i < 80; i++) {
      this.particles.push({
        x: this.x + (Math.random() - 0.5) * 200,
        y: this.y + (Math.random() - 0.5) * 200,
        vx: (Math.random() - 0.5) * 400,
        vy: (Math.random() - 0.5) * 400,
        color: Math.random() < 0.5 ? '#00f5d4' : '#ffffff',
        life: 1.2,
        maxLife: 1.2,
        size: 10,
        alpha: 1,
        shape: 'circle'
      });
    }
    AudioManager.playBossStagger();
  }

  draw(ctx: CanvasRenderingContext2D, camY: number = 0) {
    if (this.isDefeated && this.stateTimer > 3.0) return;

    const drawY = this.y - camY;

    ctx.save();

    // 1. Cosmic Cyan Ambient Aura around Moon Lord
    const auraGrad = ctx.createRadialGradient(this.x, drawY, 20, this.x, drawY, 220);
    auraGrad.addColorStop(0, 'rgba(0, 245, 212, 0.25)');
    auraGrad.addColorStop(0.6, 'rgba(46, 196, 182, 0.12)');
    auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(this.x, drawY, 220, 0, Math.PI * 2);
    ctx.fill();

    // 2. Main Humanoid Torso (Alien Tan & Greenish Bone Tones)
    ctx.fillStyle = '#6b7562';
    ctx.strokeStyle = '#3c4535';
    ctx.lineWidth = 3;

    // Muscular Chest/Shoulders Contour
    ctx.beginPath();
    ctx.moveTo(this.x - 110, drawY - 40); // Left shoulder
    ctx.lineTo(this.x + 110, drawY - 40); // Right shoulder
    ctx.lineTo(this.x + 80, drawY + 110); // Waist right
    ctx.lineTo(this.x - 80, drawY + 110); // Waist left
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Muscle shading contours
    ctx.fillStyle = '#7c8770';
    ctx.beginPath();
    ctx.ellipse(this.x - 45, drawY - 10, 35, 25, 0.2, 0, Math.PI * 2);
    ctx.ellipse(this.x + 45, drawY - 10, 35, 25, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // 3. Exposed Ribcage & Heart Core
    ctx.strokeStyle = '#9eab91';
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const ribY = drawY + i * 22;
      // Left Rib
      ctx.beginPath();
      ctx.moveTo(this.x - 70 + i * 4, ribY);
      ctx.quadraticCurveTo(this.x - 20, ribY + 10, this.x - (this.chestCore.isOpen ? 35 : 5), ribY + 15);
      ctx.stroke();

      // Right Rib
      ctx.beginPath();
      ctx.moveTo(this.x + 70 - i * 4, ribY);
      ctx.quadraticCurveTo(this.x + 20, ribY + 10, this.x + (this.chestCore.isOpen ? 35 : 5), ribY + 15);
      ctx.stroke();
    }

    // Chest Core (Heart)
    const coreY = drawY + 35;
    ctx.shadowColor = '#00f5d4';
    ctx.shadowBlur = this.chestCore.isOpen ? 25 : 10;
    ctx.fillStyle = this.chestCore.isOpen ? '#00f5d4' : '#14453d';
    ctx.beginPath();
    ctx.ellipse(this.x, coreY, 24, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.chestCore.isOpen) {
      // Core glowing iris detail
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(this.x, coreY, 10 + Math.sin(this.floatTimer * 3) * 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Head & Brain
    const headY = drawY - 75;

    // Alien Brain at top
    ctx.fillStyle = '#02c39a';
    ctx.beginPath();
    ctx.ellipse(this.x, headY - 45, 38, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Skull Fins & Crown
    ctx.fillStyle = '#6b7562';
    ctx.beginPath();
    ctx.moveTo(this.x - 55, headY - 20);
    ctx.lineTo(this.x - 45, headY - 65);
    ctx.lineTo(this.x - 25, headY - 35);
    ctx.lineTo(this.x, headY - 70);
    ctx.lineTo(this.x + 25, headY - 35);
    ctx.lineTo(this.x + 45, headY - 65);
    ctx.lineTo(this.x + 55, headY - 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Face structure
    ctx.fillStyle = '#7c8770';
    ctx.beginPath();
    ctx.ellipse(this.x, headY, 44, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 4 Small Forehead Eyes
    const smallEyes = [
      { x: this.x - 25, y: headY - 22 },
      { x: this.x + 25, y: headY - 22 },
      { x: this.x - 15, y: headY - 36 },
      { x: this.x + 15, y: headY - 36 }
    ];
    ctx.fillStyle = '#00f5d4';
    smallEyes.forEach(e => {
      ctx.beginPath();
      ctx.arc(e.x, e.y, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Central Head Eye (Olho da Cabeça)
    if (this.headEye.isDestroyed) {
      // Empty Socket
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.ellipse(this.x, headY - 8, 22, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = this.headEye.isOpen ? '#0f2b26' : '#3c4535';
      ctx.beginPath();
      ctx.ellipse(this.x, headY - 8, 22, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      if (this.headEye.isOpen) {
        // Cyan Glowing Iris & Pupil facing player
        const pupilDx = Math.cos(this.headEye.aimAngle) * 6;
        const pupilDy = Math.sin(this.headEye.aimAngle) * 4;
        
        ctx.fillStyle = '#00f5d4';
        ctx.beginPath();
        ctx.ellipse(this.x + pupilDx, headY - 8 + pupilDy, 12, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(this.x + pupilDx - 2, headY - 10 + pupilDy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Animated Mouth Tentacles (Thrash faster during attack charges)
    const tentacleSpeed = (this.isChargingDeathray ? 7 : 2);
    const tentacleAmp = (this.isChargingDeathray ? 22 : 10);
    ctx.strokeStyle = '#2ec4b6';
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const offsetX = (i - 2.5) * 14;
      const wave = Math.sin(this.floatTimer * tentacleSpeed + i) * tentacleAmp;
      ctx.beginPath();
      ctx.moveTo(this.x + offsetX, headY + 30);
      ctx.quadraticCurveTo(
        this.x + offsetX + wave,
        headY + 65,
        this.x + offsetX + wave * 1.4,
        headY + 100
      );
      ctx.stroke();

      // Glowing cyan tips
      ctx.fillStyle = '#00f5d4';
      ctx.beginPath();
      ctx.arc(this.x + offsetX + wave * 1.4, headY + 100, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Floating Left & Right Hands with Palm Eyes
    this.drawHand(ctx, this.leftHand.x, this.leftHand.y - camY, true, this.leftHand.isDestroyed, this.leftHandGlow);
    this.drawHand(ctx, this.rightHand.x, this.rightHand.y - camY, false, this.rightHand.isDestroyed, this.rightHandGlow);

    // 7. Deathray Charging Vortex & Telegraph Line
    if (this.isChargingDeathray && !this.headEye.isDestroyed) {
      ctx.save();
      const chargeProgress = 1 - (this.deathrayTelegraphTimer / 1.1); // 0 -> 1

      // Expanding Cosmic Energy Vortex around Forehead Eye
      ctx.shadowColor = '#00f5d4';
      ctx.shadowBlur = 30 * chargeProgress;

      // Rotating Energy Rune Rings
      const ringRadius = 20 + chargeProgress * 45;
      ctx.strokeStyle = `rgba(0, 245, 212, ${0.6 + Math.sin(this.floatTimer * 15) * 0.3})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.x, headY - 8, ringRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Radial Energy Rays spinning in vortex
      const numSpokes = 8;
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.8 * chargeProgress})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < numSpokes; i++) {
        const spokeAngle = (i / numSpokes) * Math.PI * 2 + this.floatTimer * 6;
        ctx.beginPath();
        ctx.moveTo(this.x + Math.cos(spokeAngle) * 12, headY - 8 + Math.sin(spokeAngle) * 12);
        ctx.lineTo(this.x + Math.cos(spokeAngle) * (ringRadius + 10), headY - 8 + Math.sin(spokeAngle) * (ringRadius + 10));
        ctx.stroke();
      }

      // Pulsing Center Core Flash
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(this.x, headY - 8, 8 + chargeProgress * 10, 0, Math.PI * 2);
      ctx.fill();

      // Telegraph Aim Line
      ctx.strokeStyle = `rgba(0, 245, 212, ${0.5 + Math.sin(this.floatTimer * 12) * 0.4})`;
      ctx.lineWidth = 4 + chargeProgress * 8;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(this.x, headY - 8);
      ctx.lineTo(
        this.x + Math.cos(this.deathrayTargetAngle) * 1500,
        headY - 8 + Math.sin(this.deathrayTargetAngle) * 1500
      );
      ctx.stroke();
      ctx.restore();
    }

    // 8. Draw Hand Shockwaves
    this.handShockwaves.forEach(sw => {
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = sw.alpha;
      ctx.lineWidth = 3;
      ctx.shadowColor = sw.color;
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y - camY, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // 9. Draw Moon Bite Tentacle / Tongue
    if (this.moonBiteTongue.active) {
      const tongueStartX = this.x;
      const tongueStartY = this.y + 25 - camY;
      const curTargetX = tongueStartX + (this.moonBiteTongue.targetX - tongueStartX) * Math.min(1, this.moonBiteTongue.progress * 2);
      const curTargetY = tongueStartY + (this.moonBiteTongue.targetY - tongueStartY) * Math.min(1, this.moonBiteTongue.progress * 2);

      ctx.save();
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 5;
      ctx.shadowColor = '#00f5d4';
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.moveTo(tongueStartX, tongueStartY);
      ctx.quadraticCurveTo(
        (tongueStartX + curTargetX) / 2 + Math.sin(this.floatTimer * 10) * 20,
        (tongueStartY + curTargetY) / 2 - 30,
        curTargetX,
        curTargetY
      );
      ctx.stroke();

      ctx.fillStyle = '#00f5d4';
      ctx.beginPath();
      ctx.arc(curTargetX, curTargetY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 10. Draw True Eyes of Cthulhu
    this.trueEyes.forEach((eye) => eye.draw(ctx, camY));

    // 11. Draw Projectiles, Moon Leech Clots, Phantasmal Eyes & Particles
    this.moonLeechClots.forEach((clot) => clot.draw(ctx, camY));
    this.phantasmalEyes.forEach((eye) => eye.draw(ctx, camY));
    this.orbs.forEach((orb) => orb.draw(ctx, camY));
    this.beams.forEach((beam) => beam.draw(ctx, camY));
    this.radialSwords.forEach((sword) => sword.draw(ctx, camY));
    this.particles.forEach((p) => {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y - camY, p.size, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  private drawHand(ctx: CanvasRenderingContext2D, x: number, y: number, isLeft: boolean, isDestroyed: boolean, glowAmount: number = 0) {
    ctx.save();

    // Hand Palm Base
    ctx.fillStyle = '#6b7562';
    ctx.strokeStyle = '#3c4535';
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.ellipse(x, y, 32, 42, isLeft ? -0.2 : 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Palm Spell Cast Glow / Aura
    if (glowAmount > 0 && !isDestroyed) {
      ctx.save();
      ctx.shadowColor = '#00f5d4';
      ctx.shadowBlur = 25 * glowAmount;
      ctx.strokeStyle = `rgba(0, 245, 212, ${glowAmount})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 22 + glowAmount * 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Fingers extending upwards
    for (let i = 0; i < 5; i++) {
      const fingerAngle = (i - 2) * 0.25 + (isLeft ? -0.2 : 0.2);
      const fx = x + Math.sin(fingerAngle) * 30;
      const fy = y - Math.cos(fingerAngle) * 45;

      ctx.beginPath();
      ctx.moveTo(x + (i - 2) * 8, y - 10);
      ctx.lineTo(fx, fy);
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#7c8770';
      ctx.stroke();
    }

    // Palm Eye (Olho da Mão)
    if (isDestroyed) {
      // Empty Socket
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(x, y, 18, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Glowing Cyan Eye
      ctx.fillStyle = '#0f2b26';
      ctx.beginPath();
      ctx.ellipse(x, y, 18, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#00f5d4';
      ctx.shadowColor = '#00f5d4';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x - 2, y - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  destroy() {
    this.beams = [];
    this.radialSwords = [];
    this.orbs = [];
    this.bigBeams = [];
    this.moonLeechClots = [];
    this.particles = [];
  }
}
