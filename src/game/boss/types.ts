export enum BossPhase {
  INTRO = 'INTRO',
  PHASE_1 = 'PHASE_1',
  PHASE_2 = 'PHASE_2',
  PHASE_3 = 'PHASE_3',
  TRANSITION_3_4 = 'TRANSITION_3_4',
  PHASE_4 = 'PHASE_4',
  PHASE_5 = 'PHASE_5',
  PHASE_6 = 'PHASE_6',
  FINAL_VULNERABLE = 'FINAL_VULNERABLE',
  DEFEATED = 'DEFEATED'
}

export enum BossAttackType {
  IDLE = 'IDLE',
  TELEPORT = 'TELEPORT',
  BEAM_BURST = 'BEAM_BURST',
  SWORD_BURST = 'SWORD_BURST',
  SWORD_RAIN = 'SWORD_RAIN',
  SWORD_WALL = 'SWORD_WALL',
  WALL_OF_LIGHT = 'WALL_OF_LIGHT',
  ORB = 'ORB',
  SPIKE_FLOOR = 'SPIKE_FLOOR',
  BIG_BEAM = 'BIG_BEAM',
  ORB_BARRAGE = 'ORB_BARRAGE',
  UPWARD_SWORD_STRIKE = 'UPWARD_SWORD_STRIKE',
  LEAP_REPOSITION = 'LEAP_REPOSITION',
  DASH_REPOSITION = 'DASH_REPOSITION',
  CLOSE_GRAB = 'CLOSE_GRAB',
  WING_AIR_DODGE = 'WING_AIR_DODGE',
  PARRY_STANCE = 'PARRY_STANCE',
  AK_LASER_DASH = 'AK_LASER_DASH',
  AK_SPEAR_RAIN = 'AK_SPEAR_RAIN',
  AK_GROUND_WAVE = 'AK_GROUND_WAVE',
  AK_BLACK_SPHERE = 'AK_BLACK_SPHERE',
  AK_WING_DIVE = 'AK_WING_DIVE',
  HIRAISHIN = 'HIRAISHIN'
}

export interface BossPositionNode {
  x: number;
  y: number;
  id: string;
}

export interface TelegraphEffect {
  x: number;
  y: number;
  type: 'beam_line' | 'orb_charge' | 'spike_floor' | 'wall_warning' | 'big_beam_aim' | 'teleport_omen';
  timer: number;
  duration: number;
  angle?: number;
  width?: number;
  height?: number;
  targetX?: number;
  targetY?: number;
}

export interface SpikeZone {
  x: number;
  y: number;
  w: number;
  h: number;
  state: 'warning' | 'active' | 'retracting';
  timer: number;
  warningDuration: number;
  activeDuration: number;
}

// 2181 Total Boss Health
export const BOSS_TOTAL_HEALTH = 2181;
export const PHASE_THRESHOLDS = {
  PHASE_1: 400,            // 2181 -> 1781 (Damage taken: 400)
  PHASE_2: 450,            // 1781 -> 1331 (Damage taken: 850)
  PHASE_3: 300,            // 1331 -> 1031 (Damage taken: 1150)
  PHASE_4: 750,            // 1031 -> 281  (Damage taken: 1900)
  PHASE_5: 0,              // Vertical Climb Chase (damage not required, climb to reach Phase 6)
  PHASE_6: 281,            // 281 -> 0 (Damage taken: 2181)
  FINAL_EXECUTE_THRESHOLD: 40 // Final vulnerable stagger point where Nail is required
};
