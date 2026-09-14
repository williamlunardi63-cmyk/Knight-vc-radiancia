const fs = require('fs');
let code = fs.readFileSync('src/game/boss/AbsoluteKnightArena.ts', 'utf8');

// Change platY to 670, draw a full wide floor
const drawReplacement = `
    // Platform (Silver / Obsidian)
    const platY = 670 - camY;
    
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(0, platY + 10, GAME_WIDTH, 50);

    // Main Platform structure
    const platGrad = ctx.createLinearGradient(0, platY, 0, platY + 60);
    platGrad.addColorStop(0, '#94a3b8');
    platGrad.addColorStop(0.2, '#475569');
    platGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = platGrad;
    ctx.fillRect(0, platY, GAME_WIDTH, 60);

    // Ornate silver trim
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, platY);
    ctx.lineTo(GAME_WIDTH, platY);
    ctx.stroke();

    // Draw Spikes
`;

code = code.replace(/\/\/ Platform \(Silver \/ Obsidian\)[\s\S]*?\/\/ Draw Spikes/, drawReplacement);

// Fix the checkSpikeHit method logic for a flat floor
code = code.replace(/if \(py < 620\) return false;/, "if (py < 620) return false;");

fs.writeFileSync('src/game/boss/AbsoluteKnightArena.ts', code);
