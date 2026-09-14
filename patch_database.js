const fs = require('fs');
const content = fs.readFileSync('src/charms/database.ts', 'utf8');

const newCharm = `  {
    id: 'cursor_master',
    name: 'Mestre do Cursor',
    cost: 5,
    description: 'Permite desferir ataques cortantes ao mover rapidamente o cursor através do inimigo.',
    detailedEffect: 'Ataque ao atravessar o cursor sobre os inimigos em alta velocidade (ficar parado não causa dano). Substitui o feitiço padrão por dois projéteis teleguiados.',
    categories: ['attack', 'spell'],
    palette: { primary: '#f43f5e', secondary: '#be123c', glow: 'rgba(244, 63, 94, 0.4)', bg: '#4c0519' },
  },
];`;

const patched = content.replace('  }\n];', '  },\n' + newCharm);
fs.writeFileSync('src/charms/database.ts', patched);
