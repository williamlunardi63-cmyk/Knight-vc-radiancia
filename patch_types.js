import fs from 'fs';
let db = fs.readFileSync('src/charms/database.ts', 'utf8');
db = db.replace("categories: ['combat', 'spell']", "categories: ['combat', 'magic']");
fs.writeFileSync('src/charms/database.ts', db);

let eng = fs.readFileSync('src/game/engine.ts', 'utf8');
eng = eng.replace(
  "            if (this.isCursorCombatActive) {",
  "            if (engine.isCursorCombatActive) {"
);
fs.writeFileSync('src/game/engine.ts', eng);
