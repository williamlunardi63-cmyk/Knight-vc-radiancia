const fs = require('fs');
let code = fs.readFileSync('src/game/boss/ArenaManager.ts', 'utf8');

// We need to make sure GAME_WIDTH and GAME_HEIGHT are imported
if (!code.includes('GAME_HEIGHT')) {
  code = code.replace(/import \{ GAME_WIDTH \} from '\.\.\/constants';/, "import { GAME_WIDTH, GAME_HEIGHT } from '../constants';");
}

const replacement1 = `
        this.platforms = [
          // Main Floor
          { x: 0, y: GAME_HEIGHT - 50, w: GAME_WIDTH, h: 60, isMainFloor: true },
          // Floating platforms
          { x: GAME_WIDTH * 0.15, y: GAME_HEIGHT - 270, w: 200, h: 22 },
          { x: GAME_WIDTH * 0.5 - 100, y: GAME_HEIGHT - 390, w: 200, h: 22 },
          { x: GAME_WIDTH * 0.85 - 200, y: GAME_HEIGHT - 270, w: 200, h: 22 }
        ];
`;

code = code.replace(/this\.platforms = \[\s*\/\/ Main Floor[\s\S]*?h: 22 \}\s*\];/g, replacement1.trim());

// Also change the spike zones
code = code.replace(/y: 660/g, "y: GAME_HEIGHT - 90");
code = code.replace(/y: 740/g, "y: GAME_HEIGHT - 60");
code = code.replace(/return 740;/g, "return GAME_HEIGHT - 60;");
code = code.replace(/playerY > 740/g, "playerY > GAME_HEIGHT - 60");
code = code.replace(/vY = \(.*? \? this.voidHeight : 740\)/g, "vY = (this.currentPhase === BossPhase.PHASE_5 ? this.voidHeight : GAME_HEIGHT - 60)");

fs.writeFileSync('src/game/boss/ArenaManager.ts', code);
