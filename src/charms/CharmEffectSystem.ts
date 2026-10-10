import { ComputedCharmModifiers } from './types';
import { CHARM_DATABASE } from './database';

export const CharmEffectSystem = {
  computeModifiers(equippedCharmIds: string[]): ComputedCharmModifiers {
    const equippedSet = new Set(equippedCharmIds);

    const mods: ComputedCharmModifiers = {
      // Combat
      nailDamageMultiplier: 1.0,
      nailRangeMultiplier: 1.0,
      nailCooldownMultiplier: 1.0,
      nailBeamFullHealth: false,
      steadyBody: false,
      heavyBlow: false,
      furyOfTheFallen: false,
      autoAttack: false,
      colossalReachCombo: false,

      // Magic
      spellDamageMultiplier: 1.0,
      spellSizeMultiplier: 1.0,
      spellCostDiscount: 0,
      soulPerHitBonus: 0,
      soulOnHitTaken: 0,
      passiveSoulRegenRate: 0,
      flukenestStyle: false,
      hasDreamWielder: false,

      // Defense
      bonusMaxHealth: 0,
      lifebloodHealth: 0,
      jonisBlessing: false,
      invulnerabilityDuration: 1.0,
      healSpeedMultiplier: 1.0,
      healMasksPerFocus: 1,
      baldurShellDuringFocus: false,
      blockChance: 0,
      hivebloodRegen: false,
      thornsOnHurt: false,

      // Movement
      moveSpeedMultiplier: 1.0,
      dashCooldownMultiplier: 1.0,
      sharpShadow: false,
      downwardDash: false,

      // Minions / Auras
      dreamshield: false,
      grimmchild: false,
      weaversong: false,
      glowingWomb: false,
      sporeShroomCloud: false,
      defendersCrestAura: false,
      escutaAura: false,

      // Special & Resources
      voidHeartEmpowerment: false,
      gatheringSwarm: false,
      compassActive: false,
      geoMultiplier: 1.0,
    };

    // 1. Process Individual Charms
    if (equippedSet.has('compass')) mods.compassActive = true;
    if (equippedSet.has('gathering_swarm')) mods.gatheringSwarm = true;
    if (equippedSet.has('stalwart_shell')) mods.invulnerabilityDuration = 1.8;
    if (equippedSet.has('soul_catcher')) mods.soulPerHitBonus += 4;
    if (equippedSet.has('soul_eater')) mods.soulPerHitBonus += 10;
    
    if (equippedSet.has('shaman_stone')) {
      mods.spellDamageMultiplier += 0.5;
      mods.spellSizeMultiplier += 0.35;
    }
    
    if (equippedSet.has('dashmaster')) {
      mods.dashCooldownMultiplier *= 0.65;
      mods.downwardDash = true;
    }
    if (equippedSet.has('sprintmaster')) {
      mods.moveSpeedMultiplier += 0.20;
    }
    if (equippedSet.has('grubsong')) {
      mods.soulOnHitTaken += 15;
    }
    if (equippedSet.has('grubberfly_elegy')) {
      mods.nailBeamFullHealth = true;
    }
    if (equippedSet.has('fragile_heart') || equippedSet.has('unbreakable_heart')) {
      mods.bonusMaxHealth += 2;
    }
    if (equippedSet.has('fragile_greed') || equippedSet.has('unbreakable_greed')) {
      mods.geoMultiplier += 0.5;
    }
    if (equippedSet.has('quick_slash')) {
      mods.nailCooldownMultiplier *= 0.5;
    }
    if (equippedSet.has('fragile_strength') || equippedSet.has('unbreakable_strength')) {
      mods.nailDamageMultiplier += 0.5;
    }
    if (equippedSet.has('spell_twister')) {
      mods.spellCostDiscount += 9; // lowers spell cost from 33 to 24
    }
    if (equippedSet.has('steady_body')) {
      mods.steadyBody = true;
    }
    if (equippedSet.has('heavy_blow')) {
      mods.heavyBlow = true;
    }
    const hasLongnail = equippedSet.has('longnail');
    const hasMarkOfPride = equippedSet.has('mark_of_pride');

    if (hasLongnail) {
      mods.nailRangeMultiplier += 0.18; // +18% alcance (Ferrão Longo)
    }
    if (hasMarkOfPride) {
      mods.nailRangeMultiplier += 0.25; // +25% alcance (Marca do Orgulho)
    }
    // Sinergia: Ferrão Longo + Marca do Orgulho (+40% alcance harmonioso, poderoso e balanceado)
    if (hasLongnail && hasMarkOfPride) {
      mods.nailRangeMultiplier = 1.40;
      mods.colossalReachCombo = true;
    }
    if (equippedSet.has('fury_of_the_fallen')) {
      mods.furyOfTheFallen = true;
    }
    if (equippedSet.has('thorns_of_agony')) {
      mods.thornsOnHurt = true;
    }
    if (equippedSet.has('baldur_shell')) {
      mods.baldurShellDuringFocus = true;
    }
    if (equippedSet.has('flukenest')) {
      mods.flukenestStyle = true;
    }
    if (equippedSet.has('defenders_crest')) {
      mods.defendersCrestAura = true;
    }
    if (equippedSet.has('glowing_womb')) {
      mods.glowingWomb = true;
    }
    if (equippedSet.has('quick_focus')) {
      mods.healSpeedMultiplier *= 0.65; // 35% faster heal
    }
    if (equippedSet.has('deep_focus')) {
      mods.healMasksPerFocus = 2;
      mods.healSpeedMultiplier *= 1.35; // slightly slower
    }
    if (equippedSet.has('lifeblood_heart')) {
      mods.lifebloodHealth += 2;
    }
    if (equippedSet.has('lifeblood_core')) {
      mods.lifebloodHealth += 4;
    }
    if (equippedSet.has('jonis_blessing')) {
      mods.jonisBlessing = true;
    }
    if (equippedSet.has('hiveblood')) {
      mods.hivebloodRegen = true;
    }
    if (equippedSet.has('dream_wielder')) {
      mods.soulPerHitBonus += 5;
      mods.hasDreamWielder = true;
    }
    if (equippedSet.has('dreamshield')) {
      mods.dreamshield = true;
    }
    if (equippedSet.has('grimmchild')) {
      mods.grimmchild = true;
    }
    if (equippedSet.has('carefree_melody')) {
      mods.blockChance = 0.25;
    }
    if (equippedSet.has('weaversong')) {
      mods.weaversong = true;
    }
    if (equippedSet.has('nailmasters_glory')) {
      mods.nailCooldownMultiplier *= 0.8;
    }
    if (equippedSet.has('kingsoul')) {
      mods.passiveSoulRegenRate += 4.0; // 4 soul per sec
    }
    if (equippedSet.has('void_heart')) {
      mods.voidHeartEmpowerment = true;
      mods.spellDamageMultiplier += 0.2;
    }
    if (equippedSet.has('spore_shroom')) {
      mods.sporeShroomCloud = true;
      mods.escutaAura = true;
    }
    if (equippedSet.has('defenders_crest')) {
      mods.escutaAura = true;
    }
    if (equippedSet.has('escuta')) {
      mods.escutaAura = true;
    }
    if (equippedSet.has('sharp_shadow')) {
      mods.sharpShadow = true;
    }
    if (equippedSet.has('master_of_attacks')) {
      mods.autoAttack = true;
      // Cadência equilibrada de ataque contínuo
    }

    // 2. Synergies calculation
    if (equippedSet.has('quick_focus') && equippedSet.has('deep_focus')) {
      mods.healSpeedMultiplier = 0.9; // Fast double heal
    }
    if (equippedSet.has('master_of_attacks') && equippedSet.has('quick_slash')) {
      // Sinergia: o ataque contínuo automático adota suavemente a velocidade do Corte Rápido
    }

    return mods;
  },

  getActiveSynergies(equippedCharmIds: string[]) {
    const active: { name: string; description: string }[] = [];
    const equippedSet = new Set(equippedCharmIds);

    CHARM_DATABASE.forEach(charm => {
      if (equippedSet.has(charm.id) && charm.synergies) {
        charm.synergies.forEach(syn => {
          const allRequired = syn.requiredCharmIds.every(id => equippedSet.has(id));
          if (allRequired) {
            // Avoid duplicate synergy titles
            if (!active.some(a => a.name === syn.name)) {
              active.push({ name: syn.name, description: syn.description });
            }
          }
        });
      }
    });

    return active;
  }
};
