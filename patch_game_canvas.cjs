const fs = require('fs');
let code = fs.readFileSync('src/components/GameCanvas.tsx', 'utf8');

code = code.replace(/1200/g, "1600");
code = code.replace(/800/g, "900");
// Fix the targetAspect 1.5 because 1600/900 is 1.7777...
code = code.replace(/const targetAspect = 1.5;/g, "const targetAspect = 1600 / 900;");

fs.writeFileSync('src/components/GameCanvas.tsx', code);
