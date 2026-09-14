import fs from 'fs';
let c = fs.readFileSync('src/game/engine.ts', 'utf8');
c = c.replace(
  "const isNail = !hb.type.startsWith('spell');",
  "const isNail = !hb.type.startsWith('spell') && !hb.type.startsWith('cursor_');"
);
fs.writeFileSync('src/game/engine.ts', c);
