const fs = require('fs');
let code = fs.readFileSync('src/game/boss/ArenaManager.ts', 'utf8');

code = code.replace(/\{ x: 50, y: 700, w: 1100, h: 60, isMainFloor: true \}/g, "{ x: 0, y: GAME_HEIGHT - 50, w: GAME_WIDTH, h: 60, isMainFloor: true }");
code = code.replace(/\{ x: 450, y: 700, w: 300, h: 30 \}/g, "{ x: GAME_WIDTH * 0.5 - 150, y: GAME_HEIGHT - 50, w: 300, h: 30 }");

fs.writeFileSync('src/game/boss/ArenaManager.ts', code);
