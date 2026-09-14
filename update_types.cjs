const fs = require('fs');
let code = fs.readFileSync('src/game/boss/types.ts', 'utf8');

const newEnums = `  WING_AIR_DODGE = 'WING_AIR_DODGE',
  PARRY_STANCE = 'PARRY_STANCE',
  AK_LASER_DASH = 'AK_LASER_DASH',
  AK_SPEAR_RAIN = 'AK_SPEAR_RAIN',
  AK_GROUND_WAVE = 'AK_GROUND_WAVE',
  AK_BLACK_SPHERE = 'AK_BLACK_SPHERE',
  AK_WING_DIVE = 'AK_WING_DIVE'`;

code = code.replace(/  WING_AIR_DODGE = 'WING_AIR_DODGE',\n  PARRY_STANCE = 'PARRY_STANCE'/, newEnums);

fs.writeFileSync('src/game/boss/types.ts', code);
