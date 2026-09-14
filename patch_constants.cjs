const fs = require('fs');
let code = fs.readFileSync('src/game/constants.ts', 'utf8');

code = code.replace(/export const GAME_WIDTH = 1200;/, 'export const GAME_WIDTH = 1600;');
code = code.replace(/export const GAME_HEIGHT = 800;/, 'export const GAME_HEIGHT = 900;');

fs.writeFileSync('src/game/constants.ts', code);
