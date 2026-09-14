const fs = require('fs');

// Patch GameUI.tsx to correctly read Boss Name
let gameUI = fs.readFileSync('src/components/GameUI.tsx', 'utf8');

const regex = /\{state\.bossMaxHealth === 3000 \? 'Radiação Atômica' : 'A Radiância Primordial'\}/g;
gameUI = gameUI.replace(regex, "{state.bossMaxHealth === 3000 ? 'Radiação Atômica' : (state.bossMaxHealth === 2500 ? 'Cavaleiro Absoluto' : 'A Radiância Primordial')}");

const subNameRegex = /\{state\.bossMaxHealth === 3000 \? 'Modo Atômico • Nível Extremo' : \(/g;
gameUI = gameUI.replace(subNameRegex, "{state.bossMaxHealth === 3000 ? 'Modo Atômico • Nível Extremo' : (state.bossMaxHealth === 2500 ? (state.bossPhase === 'PHASE_1' ? 'Fase I • Teste de Força' : state.bossPhase === 'PHASE_2' ? 'Fase II • O Despertar' : state.bossPhase === 'PHASE_3' ? 'Fase III • O Vazio Alado' : 'Mestre do Vazio') : (");
const subNameRegexClose = /Golpe Final no Vazio'\}\s*<\/>\s*\)\}/g;
gameUI = gameUI.replace(subNameRegexClose, "Golpe Final no Vazio'}</>))}");

fs.writeFileSync('src/components/GameUI.tsx', gameUI);
