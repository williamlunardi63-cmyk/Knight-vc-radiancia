const fs = require('fs');
let code = fs.readFileSync('src/game/engine.ts', 'utf8');

const akCollisions = `
      // --- Absolute Knight Collisions ---
      if (this.boss instanceof AbsoluteKnightAI) {
        const akBoss = this.boss as AbsoluteKnightAI;
        
        // Body Contact
        if (akBoss.checkHit(this.player.x, this.player.y, this.player.w, this.player.h)) {
          DamageSystem.applyDamageToPlayer(this.player, 1, 'Cavaleiro Absoluto - Body Contact', this.player.x < akBoss.x ? -250 : 250, -200, this.modifiers, this, 'boss_body');
          this.screenShake = 0.15;
        }
        
        // Slash Hitbox
        if (akBoss.slashHitbox.active && !isShadeInvuln) {
          const sx = akBoss.slashHitbox.x;
          const sy = akBoss.slashHitbox.y;
          const sw = akBoss.slashHitbox.w;
          const sh = akBoss.slashHitbox.h;
          if (rectIntersect(this.player, {x: sx, y: sy, w: sw, h: sh})) {
            DamageSystem.applyDamageToPlayer(this.player, 1, 'Cavaleiro Absoluto - Nail Slash', akBoss.facing * 350, -250, this.modifiers, this, 'nail_slash');
            this.screenShake = 0.25;
          }
        }
        
        // Ground Waves
        for (const wave of akBoss.groundWaves) {
          if (wave.active && !isShadeInvuln && wave.checkHit(this.player.x, this.player.y, this.player.w, this.player.h)) {
            DamageSystem.applyDamageToPlayer(this.player, 1, 'Cavaleiro Absoluto - Ground Wave', wave.dir * 300, -200, this.modifiers, this, 'ground_wave');
            this.screenShake = 0.2;
          }
        }
        
        // Spear Rain
        for (const spear of akBoss.spearRains) {
          if (spear.active && !isShadeInvuln && spear.checkHit(this.player.x, this.player.y, this.player.w, this.player.h)) {
            DamageSystem.applyDamageToPlayer(this.player, 1, 'Cavaleiro Absoluto - Spear Rain', 0, -150, this.modifiers, this, 'spear_rain');
            this.screenShake = 0.2;
          }
        }
        
        // Black Spheres
        for (const sphere of akBoss.blackSpheres) {
          if (sphere.active && !isShadeInvuln && sphere.checkHit(this.player.x, this.player.y, this.player.w, this.player.h)) {
            DamageSystem.applyDamageToPlayer(this.player, 2, 'Cavaleiro Absoluto - Black Sphere', sphere.vx > 0 ? 250 : -250, -200, this.modifiers, this, 'black_sphere');
            this.screenShake = 0.25;
            sphere.active = false; // Break sphere
          }
        }
      }
`;

// Insert it right before the closing brace of the `!this.player.isAnyInvulnerable` block
// The block ends with:
//       // Big Beam Laser (Phase 5 Climb)
//       for (const bBeam of this.boss.bigBeams) { ... }
//     }
//     this.input.postUpdate();

code = code.replace(
  /        if \(bBeam\.checkCollision\(this\.player\.x \+ this\.player\.w\/2, this\.player\.y \+ this\.player\.h\/2, 14\)\) \{[\s\S]*?break;\s*\}\s*\}/g,
  "$&" + akCollisions
);

fs.writeFileSync('src/game/engine.ts', code);
