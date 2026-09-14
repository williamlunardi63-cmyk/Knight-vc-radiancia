const fs = require('fs');
let code = fs.readFileSync('src/game/boss/AbsoluteKnightAI.ts', 'utf8');

// Change `y: number = 620; // Terrestrial` to 670
code = code.replace(/y: number = 620;/g, "y: number = 670;");

// Change `if (this.y > 620) { this.y = 620;` to 670
code = code.replace(/if \(this\.y > 620\) \{/g, "if (this.y > 670) {");
code = code.replace(/this\.y = 620;\n      this\.vy = 0;/g, "this.y = 670;\n      this.vy = 0;");

fs.writeFileSync('src/game/boss/AbsoluteKnightAI.ts', code);
