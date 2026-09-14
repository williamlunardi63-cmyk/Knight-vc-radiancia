export type CharmCategory = 
  | 'combat' 
  | 'movement' 
  | 'magic' 
  | 'defense' 
  | 'exploration' 
  | 'resources' 
  | 'special';

export interface CharmSynergy {
  requiredCharmIds: string[];
  name: string;
  description: string;
}

export interface CharmData {
  id: string;
  name: string;
  cost: number;
  description: string;
  detailedEffect: string;
  categories: CharmCategory[];
  palette: {
    primary: string;
    secondary: string;
    glow: string;
    bg: string;
  };
  synergies?: CharmSynergy[];
}

export interface CharmBuildState {
  unlocked: string[];
  equipped: string[];
  maxNotches: number;
  overcharmEnabled?: boolean;
  presets: {
    name: string;
    charms: string[];
  }[];
}

export interface ComputedCharmModifiers {
  // Combat Nail
  nailDamageMultiplier: number;
  nailRangeMultiplier: number;
  nailCooldownMultiplier: number;
  nailBeamFullHealth: boolean;
  steadyBody: boolean;
  heavyBlow: boolean;
  furyOfTheFallen: boolean;
  autoAttack: boolean;
  colossalReachCombo: boolean;

  // Magic & Soul
  spellDamageMultiplier: number;
  spellSizeMultiplier: number;
  spellCostDiscount: number; // e.g. 9 less soul
  soulPerHitBonus: number;
  soulOnHitTaken: number;
  passiveSoulRegenRate: number; // soul per sec
  flukenestStyle: boolean;
  hasDreamWielder: boolean;

  // Defense & Health
  bonusMaxHealth: number;
  lifebloodHealth: number;
  jonisBlessing: boolean;
  invulnerabilityDuration: number; // standard is 1.0s
  healSpeedMultiplier: number; // < 1 is faster
  healMasksPerFocus: number; // default 1
  baldurShellDuringFocus: boolean;
  blockChance: number; // 0..1
  hivebloodRegen: boolean;
  thornsOnHurt: boolean;

  // Movement & Dash
  moveSpeedMultiplier: number;
  dashCooldownMultiplier: number;
  sharpShadow: boolean;
  downwardDash: boolean;

  // Companions & Area Effects
  dreamshield: boolean;
  grimmchild: boolean;
  weaversong: boolean;
  glowingWomb: boolean;
  sporeShroomCloud: boolean;
  defendersCrestAura: boolean;
  escutaAura: boolean;

  // Utilities & Specials
  voidHeartEmpowerment: boolean;
  gatheringSwarm: boolean;
  compassActive: boolean;
  geoMultiplier: number;
}
