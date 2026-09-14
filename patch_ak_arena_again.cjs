const fs = require('fs');
let code = fs.readFileSync('src/game/boss/AbsoluteKnightArena.ts', 'utf8');

code = code.replace(/const platY = 670 - camY;/, "const platY = GAME_HEIGHT - 50 - camY;");

// Update checkSpikeHit to use GAME_HEIGHT - 50 - 50 (which is GAME_HEIGHT - 100)
code = code.replace(/if \(py < 620\) return false;/, "if (py < GAME_HEIGHT - 100) return false;");

fs.writeFileSync('src/game/boss/AbsoluteKnightArena.ts', code);
