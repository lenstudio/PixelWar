export {
  SHIELD_SOURCE,
  MARK_KIND,
  MAX_GROUND_ZONES,
  getCommanderById,
  pickRandomCommanderId,
  COMMANDER_SPECS,
  createCommanderState,
  createGroundZone,
} from './commanders/runtime-specs.js';

export {
  countNearbyShieldsForTroll,
  spawnGroundZone,
  applyPoisonStack,
  triggerChainLightning,
  pickRobinSniperTarget,
} from './commanders/runtime-helpers.js';

export {
  initRoundCommanders,
  getCommanderRoleWeights,
  getCommanderRoleCost,
  getCommanderTrainingTime,
  getCommanderMaxTrainingSlots,
  getCommanderPopRegenMult,
  getPreferredStrategies,
  getMageBehavior,
  getEffectiveWind,
  onUnitInitialized,
  getAttackRangeMult,
  getAttackRateMult,
  getMoveSpeedMult,
  getDamageOutgoingMult,
  getDamageIncomingMult,
  getCastleDamageIncomingMult,
  getHealAmountMult,
  getShieldRecoilMult,
  getShieldArrowBlockChance,
  isCavalryIgnoringShields,
  getShieldValueMult,
} from './commanders/runtime-modifiers.js';

export {
  onShieldBrokenByDamage,
  onBeforeUnitDeath,
  onUnitDeath,
  onShieldBlockArrow,
  onMeleeDamageTaken,
  onBasicAttackHit,
  onArrowImpactUnit,
  onDragonDiveHit,
  onDragonAirKill,
  onTrollThrowHitCastle,
  onThunderBoltHits,
  onStrategyCast,
  onWeatherChanged,
  getArrowSpeedMult,
  getBreathRadiusMult,
  getTrollGrabCooldownMult,
  getTrollThrowDistanceMult,
  resolveBowShotModifiers,
  getCommanderTargetPriorityOffset,
  pickUgFrenzyGrabTarget,
  tryHawkeGateIntercept,
} from './commanders/runtime-events.js';

export {
  getCommanderSkillStatus,
  getCommanderHudState,
  castCommanderSkill,
  updateCommandersRuntime,
} from './commanders/runtime-skills.js';

export {
  HERO_DESCENT_DEFAULTS,
  HERO_AI_SPECS,
  ensureHeroState,
  getHeroSpec,
  canTriggerHeroDescent,
  getHeroStatus,
  getActiveHero,
  getActiveEnemyHero,
  getHeroAuraBonuses,
  getHeroTargetPriorityCost,
  triggerHeroDescent,
  damageHero,
  updateHeroesRuntime,
} from './commanders/hero-ai.js';
