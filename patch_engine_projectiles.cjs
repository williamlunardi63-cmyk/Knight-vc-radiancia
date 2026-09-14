const fs = require('fs');

let code = fs.readFileSync('src/game/engine.ts', 'utf8');

const akHitCheck = `
      // Absolute Knight Projectiles
      if (this.boss instanceof AbsoluteKnightAI) {
        const akBoss = this.boss as AbsoluteKnightAI;
        for (const wave of akBoss.groundWaves) {
          if (wave.active && wave.checkHit(this.player.x, this.player.y, this.player.w, this.player.h)) {
            takeDamage();
            break;
          }
        }
        for (const spear of akBoss.spearRains) {
          if (spear.active && spear.checkHit(this.player.x, this.player.y, this.player.w, this.player.h)) {
            takeDamage();
            break;
          }
        }
        for (const sphere of akBoss.blackSpheres) {
          if (sphere.active && sphere.checkHit(this.player.x, this.player.y, this.player.w, this.player.h)) {
            takeDamage();
            break;
          }
        }
      }
`;

// Insert the hit check logic right after the original boss projectile checks
code = code.replace(
  /\/\/ Spike floor collision/g, 
  akHitCheck + '\n      // Spike floor collision'
);

fs.writeFileSync('src/game/engine.ts', code);
