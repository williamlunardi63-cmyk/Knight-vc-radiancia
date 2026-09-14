const fs = require('fs');
let code = fs.readFileSync('src/game/boss/AbsoluteKnightAI.ts', 'utf8');

// Add GAME_HEIGHT import if missing
if (!code.includes('GAME_HEIGHT')) {
  code = code.replace(/import \{ GAME_WIDTH \} from '\.\.\/constants';/, "import { GAME_WIDTH, GAME_HEIGHT } from '../constants';");
}

code = code.replace(/y: number = 670;/g, "y: number = GAME_HEIGHT - 50;");
code = code.replace(/if \(this\.y > 670\) \{/g, "if (this.y > GAME_HEIGHT - 50) {");
code = code.replace(/this\.y = 670;/g, "this.y = GAME_HEIGHT - 50;");

fs.writeFileSync('src/game/boss/AbsoluteKnightAI.ts', code);
