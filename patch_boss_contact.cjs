const fs = require('fs');
let code = fs.readFileSync('src/game/engine.ts', 'utf8');

const radianceContact = `
      // Radiance Body Contact
      if (!(this.boss instanceof AbsoluteKnightAI)) {
        if (rectIntersect(this.player, { x: this.boss.x, y: this.boss.y, w: this.boss.w, h: this.boss.h })) {
          DamageSystem.applyDamageToPlayer(this.player, 2, 'A Radiância Primordial - Body Contact', this.player.x < this.boss.x ? -250 : 250, -200, this.modifiers, this, 'boss_body');
          this.screenShake = 0.15;
        }
      }
`;

code = code.replace(/\/\/ Arena Spikes \(Phase 2\)/, radianceContact + "\n      // Arena Spikes (Phase 2)");

fs.writeFileSync('src/game/engine.ts', code);
