import {
  FEVER_TIME,
  GAME_WIDTH,
  MagicElement,
  ROLE_COUNT,
  ROLE_MASTERY_MAX_LEVEL,
  Role,
  RunState,
  TEAM_SIZE,
} from '../constants.js';
import { createHeroState } from './runtime-specs.js';

function clampCol(x) {
  const ix = Math.trunc(x);
  if (ix < 0) return 0;
  if (ix >= GAME_WIDTH) return GAME_WIDTH - 1;
  return ix;
}

export const HERO_DESCENT_DEFAULTS = Object.freeze({
  castleRatioTrigger: 0.50,
  autoCastleRatio: 0.40,
  autoTimeTrigger: 60.0,
  autoFeverDelay: 0.0,
  enterDuration: 1.6,
  activeDuration: 20.0,
  returnDuration: 0.8,
  cooldownDuration: 45.0,
  entryArmorDuration: 3.5,
  entryArmorMult: 0.35,
  heroDamageMult: 0.48,
  frontlineArrowMult: 0.55,
  maxHitHpRatio: 0.06,
  recoilMult: 0.22,
  killRewardSp: 11,
  entryShockRadius: 42,
  entryShockDamage: 14,
});

function makeSpec(cfg) {
  return Object.freeze({
    archetype: 'frontline', // 'frontline' | 'backline' | 'skirmisher' | 'assassin' | 'aerial' | 'berserker'
    hp: 260,
    damage: 16,
    range: 18,
    speed: 24,
    attackInterval: 0.95,
    tauntBonus: 0, // negative cost offset in chooseTarget (more negative = stronger aggro pull)
    auraRadius: 68,
    auraDmgMult: 1.0,
    auraRateMult: 1.0,
    auraDrMult: 1.0,
    activeDuration: HERO_DESCENT_DEFAULTS.activeDuration,
    scale: 1.48,
    flying: false,
    specialInterval: 4.0,
    ...cfg,
  });
}

/**
 * Individual hero descent specs for all 24 commanders.
 * Flagship Phase 1 heroes (barton, robin, lance, ares) have rich custom loops,
 * and every other commander has an authentic archetype + bespoke signature hook.
 */
export const HERO_AI_SPECS = Object.freeze({
  // --- 一、铁壁固守与消耗系 (fortress) ---
  barton: makeSpec({
    archetype: 'frontline',
    hp: 355,
    damage: 17,
    range: 18,
    speed: 20,
    attackInterval: 1.0,
    tauntBonus: -95,
    auraRadius: 76,
    auraDrMult: 0.82,
    scale: 1.56,
    specialInterval: 3.4,
    roleProxy: Role.Shield,
  }),
  clara: makeSpec({
    archetype: 'backline',
    hp: 210,
    damage: 0,
    range: 78,
    speed: 18,
    attackInterval: 1.2,
    tauntBonus: 15,
    auraRadius: 78,
    auraDrMult: 0.89,
    auraRateMult: 1.08,
    scale: 1.44,
    specialInterval: 2.4,
    roleProxy: Role.Priest,
  }),
  hawke: makeSpec({
    archetype: 'backline',
    hp: 270,
    damage: 24,
    range: 116,
    speed: 18,
    attackInterval: 0.9,
    tauntBonus: -20,
    auraRadius: 68,
    auraDrMult: 0.86,
    scale: 1.48,
    specialInterval: 3.5,
    roleProxy: Role.Bow,
  }),
  grom: makeSpec({
    archetype: 'frontline',
    hp: 365,
    damage: 28,
    range: 22,
    speed: 16,
    attackInterval: 1.38,
    tauntBonus: -70,
    auraRadius: 64,
    auraDmgMult: 1.12,
    scale: 1.66,
    specialInterval: 3.8,
    roleProxy: Role.Shield,
  }),
  brokk: makeSpec({
    archetype: 'frontline',
    hp: 325,
    damage: 19,
    range: 20,
    speed: 19,
    attackInterval: 1.12,
    tauntBonus: -65,
    auraRadius: 70,
    auraDrMult: 0.84,
    scale: 1.54,
    specialInterval: 4.2,
    roleProxy: Role.Shield,
  }),

  // --- 二、远程火力与元素箭雨系 (volley) ---
  robin: makeSpec({
    archetype: 'backline',
    hp: 225,
    damage: 32,
    range: 144,
    speed: 26,
    attackInterval: 0.60,
    tauntBonus: 25,
    auraRadius: 74,
    auraRateMult: 1.20,
    scale: 1.44,
    specialInterval: 2.5,
    roleProxy: Role.Bow,
  }),
  ignis: makeSpec({
    archetype: 'backline',
    hp: 220,
    damage: 32,
    range: 126,
    speed: 22,
    attackInterval: 0.76,
    tauntBonus: 20,
    auraRadius: 74,
    auraDmgMult: 1.22,
    scale: 1.46,
    specialInterval: 2.8,
    roleProxy: Role.Bow,
  }),
  elsa: makeSpec({
    archetype: 'backline',
    hp: 210,
    damage: 20,
    range: 126,
    speed: 22,
    attackInterval: 0.76,
    tauntBonus: 20,
    auraRadius: 74,
    auraDrMult: 0.88,
    scale: 1.46,
    specialInterval: 2.6,
    roleProxy: Role.Bow,
  }),
  vick: makeSpec({
    archetype: 'backline',
    hp: 215,
    damage: 22,
    range: 122,
    speed: 22,
    attackInterval: 0.80,
    tauntBonus: 20,
    auraRadius: 72,
    auraDmgMult: 1.15,
    scale: 1.46,
    specialInterval: 3.0,
    roleProxy: Role.Bow,
  }),
  liguang: makeSpec({
    archetype: 'frontline',
    hp: 315,
    damage: 28,
    range: 114,
    speed: 20,
    attackInterval: 0.72,
    tauntBonus: -45,
    auraRadius: 76,
    auraRateMult: 1.26,
    scale: 1.50,
    specialInterval: 3.2,
    roleProxy: Role.Shield,
  }),

  // --- 三、骑兵快攻与快攻压制系 (blitz) ---
  lance: makeSpec({
    archetype: 'skirmisher',
    hp: 230,
    damage: 23,
    range: 22,
    speed: 60,
    attackInterval: 0.88,
    tauntBonus: -20,
    auraRadius: 68,
    auraDmgMult: 1.12,
    auraRateMult: 1.06,
    scale: 1.52,
    specialInterval: 3.4,
    roleProxy: Role.Cavalry,
  }),
  kahn: makeSpec({
    archetype: 'skirmisher',
    hp: 230,
    damage: 16,
    range: 20,
    speed: 32,
    attackInterval: 0.9,
    tauntBonus: -25,
    auraRadius: 74,
    auraRateMult: 1.16,
    scale: 1.48,
    specialInterval: 5.5,
    roleProxy: Role.Infantry,
  }),
  leah: makeSpec({
    archetype: 'assassin',
    hp: 195,
    damage: 24,
    range: 17,
    speed: 54,
    attackInterval: 0.56,
    tauntBonus: 10,
    auraRadius: 56,
    auraRateMult: 1.10,
    scale: 1.44,
    specialInterval: 3.8,
    roleProxy: Role.Infantry,
  }),
  temur: makeSpec({
    archetype: 'skirmisher',
    hp: 235,
    damage: 24,
    range: 110,
    speed: 52,
    attackInterval: 0.72,
    tauntBonus: 0,
    auraRadius: 78,
    auraRateMult: 1.16,
    scale: 1.48,
    specialInterval: 3.8,
    roleProxy: Role.Cavalry,
  }),
  huoqu: makeSpec({
    archetype: 'skirmisher',
    hp: 225,
    damage: 24,
    range: 102,
    speed: 50,
    attackInterval: 0.68,
    tauntBonus: 5,
    auraRadius: 70,
    auraDmgMult: 1.15,
    scale: 1.48,
    specialInterval: 3.4,
    roleProxy: Role.Cavalry,
  }),

  // --- 四、奥术法阵与龙骑制空系 (arcane) ---
  tesla: makeSpec({
    archetype: 'backline',
    hp: 235,
    damage: 32,
    range: 118,
    speed: 22,
    attackInterval: 0.92,
    tauntBonus: 15,
    auraRadius: 76,
    auraDmgMult: 1.22,
    scale: 1.50,
    specialInterval: 2.8,
    roleProxy: Role.Mage,
  }),
  draco: makeSpec({
    archetype: 'aerial',
    hp: 340,
    damage: 40,
    range: 72,
    speed: 40,
    attackInterval: 0.85,
    tauntBonus: -20,
    auraRadius: 82,
    auraDmgMult: 1.22,
    scale: 1.62,
    flying: true,
    specialInterval: 3.0,
    roleProxy: Role.DragonRider,
  }),
  freya: makeSpec({
    archetype: 'aerial',
    hp: 310,
    damage: 34,
    range: 68,
    speed: 42,
    attackInterval: 0.84,
    tauntBonus: -15,
    auraRadius: 82,
    auraDmgMult: 1.20,
    auraRateMult: 1.14,
    scale: 1.56,
    flying: true,
    specialInterval: 3.2,
    roleProxy: Role.DragonRider,
  }),
  merlin: makeSpec({
    archetype: 'backline',
    hp: 245,
    damage: 28,
    range: 118,
    speed: 20,
    attackInterval: 0.96,
    tauntBonus: 20,
    auraRadius: 88,
    auraDrMult: 0.82,
    auraRateMult: 1.16,
    scale: 1.50,
    specialInterval: 2.8,
    roleProxy: Role.Mage,
  }),
  gabriel: makeSpec({
    archetype: 'frontline',
    hp: 330,
    damage: 22,
    range: 46,
    speed: 20,
    attackInterval: 0.95,
    tauntBonus: -65,
    auraRadius: 76,
    auraDrMult: 0.80,
    scale: 1.54,
    specialInterval: 3.4,
    roleProxy: Role.Shield,
  }),

  // --- 五、奇招怪杰与极端博弈系 (wildcard) ---
  ug: makeSpec({
    archetype: 'frontline',
    hp: 275,
    damage: 21,
    range: 22,
    speed: 24,
    attackInterval: 1.12,
    tauntBonus: -52,
    auraRadius: 68,
    auraDmgMult: 1.11,
    scale: 1.54,
    specialInterval: 3.6,
    roleProxy: Role.Infantry,
  }),
  jack: makeSpec({
    archetype: 'skirmisher',
    hp: 245,
    damage: 24,
    range: 68,
    speed: 34,
    attackInterval: 0.80,
    tauntBonus: -10,
    auraRadius: 72,
    auraRateMult: 1.15,
    scale: 1.48,
    specialInterval: 4.5,
    roleProxy: Role.Infantry,
  }),
  zero: makeSpec({
    archetype: 'assassin',
    hp: 260,
    damage: 30,
    range: 28,
    speed: 48,
    attackInterval: 0.58,
    tauntBonus: 10,
    auraRadius: 68,
    auraDmgMult: 1.16,
    scale: 1.48,
    specialInterval: 3.5,
    roleProxy: Role.Infantry,
  }),
  ares: makeSpec({
    archetype: 'berserker',
    hp: 235,
    damage: 22,
    range: 22,
    speed: 36,
    attackInterval: 0.80,
    tauntBonus: -60,
    auraRadius: 64,
    auraDmgMult: 1.13,
    auraRateMult: 1.08,
    scale: 1.56,
    specialInterval: 3.2,
    roleProxy: Role.Infantry,
  }),
});

export function ensureHeroState(sim, side) {
  const st = sim.commanderState?.[side];
  if (!st) return null;
  if (!st.hero) st.hero = createHeroState(side);
  st.hero.isHero = true;
  st.hero.side = side;
  st.hero.leftSide = side === 0;
  st.hero.id = st.id || sim.commanders?.[side] || null;
  return st.hero;
}

export function getHeroSpec(id) {
  if (!id) return null;
  return HERO_AI_SPECS[id] || null;
}

export function isHeroEnabled(sim) {
  return sim?.heroDescentEnabled !== false;
}

function allRolesMaxed(sim, side) {
  const levels = sim.roleLevel?.[side];
  if (!Array.isArray(levels) || levels.length < ROLE_COUNT) return false;
  for (let i = 0; i < ROLE_COUNT; i++) {
    if ((levels[i] ?? 1) < ROLE_MASTERY_MAX_LEVEL) return false;
  }
  return true;
}

function isUnderSiege(sim, side) {
  const isLeft = side === 0;
  const castleX = sim.getCastleX(isLeft);
  const myTeam = isLeft ? sim.leftTeam : sim.rightTeam;
  const enemy = isLeft ? sim.rightTeam : sim.leftTeam;
  let enemiesNear = 0;
  let defendersNear = 0;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const e = enemy[i];
    if (e.alive && e.garrisonSlot < 0) {
      const projectedX = e.x + (e.vx || 0) * 2.5;
      if (Math.abs(e.x - castleX) <= 115 || Math.abs(projectedX - castleX) <= 115) {
        enemiesNear++;
      }
    }
    const a = myTeam[i];
    if (a.alive && a.garrisonSlot < 0 && Math.abs(a.x - castleX) <= 115) {
      defendersNear++;
    }
  }
  return enemiesNear >= 5 && enemiesNear >= defendersNear * 2;
}

export function isHeroConditionMet(sim, side) {
  if (!sim || !isHeroEnabled(sim)) return false;
  const maxHp = Math.max(1, sim.castleMaxHp?.[side] ?? 300);
  const castleRatio = (sim.castleHp?.[side] ?? maxHp) / maxHp;
  if (castleRatio <= HERO_DESCENT_DEFAULTS.castleRatioTrigger) return true;
  if ((sim.battleTime ?? 0) >= HERO_DESCENT_DEFAULTS.autoTimeTrigger) return true;
  if (allRolesMaxed(sim, side)) return true;
  if (isUnderSiege(sim, side)) return true;
  if ((sim.battleTime ?? 0) >= (sim.feverTime ?? FEVER_TIME)) return true;
  return false;
}

export function canTriggerHeroDescent(sim, side) {
  if (!isHeroEnabled(sim)) return false;
  if (sim.paused || sim.state !== RunState.Fighting || (sim.castleHp?.[side] ?? 0) <= 0) return false;
  const hero = ensureHeroState(sim, side);
  if (!hero || !hero.id) return false;
  if (hero.phase !== 'perched') return false;
  if (hero.cooldown > 0) return false;
  return isHeroConditionMet(sim, side);
}

export function getHeroStatus(sim, side) {
  const hero = ensureHeroState(sim, side);
  if (!hero || !hero.id) {
    return { ready: false, phase: 'none', hp: 0, maxHp: 0, timer: 0, cooldown: 0 };
  }
  return {
    ready: canTriggerHeroDescent(sim, side),
    phase: hero.phase,
    hp: Math.max(0, Math.round(hero.hp)),
    maxHp: hero.maxHp,
    timer: Math.max(0, hero.phaseTimer),
    cooldown: Math.max(0, hero.cooldown),
    id: hero.id,
  };
}

export function getActiveHero(sim, side) {
  if (!isHeroEnabled(sim)) return null;
  const hero = sim.commanderState?.[side]?.hero;
  if (!hero || hero.phase !== 'active' || !hero.alive) return null;
  return hero;
}

export function getActiveEnemyHero(sim, mySide) {
  return getActiveHero(sim, 1 - mySide);
}

export function getHeroAuraBonuses(sim, unit) {
  const neutral = { dmgMult: 1, rateMult: 1, drMult: 1 };
  if (!isHeroEnabled(sim) || !unit || unit.isHero) return neutral;
  const side = unit.leftSide ? 0 : 1;
  const hero = getActiveHero(sim, side);
  if (!hero) return neutral;
  const spec = getHeroSpec(hero.id);
  if (!spec) return neutral;
  if (Math.abs(unit.x - hero.x) > spec.auraRadius) return neutral;
  return {
    dmgMult: spec.auraDmgMult,
    rateMult: spec.auraRateMult,
    drMult: spec.auraDrMult,
  };
}

export function getHeroTargetPriorityCost(sim, attacker, hero) {
  if (!hero || !hero.alive || hero.phase !== 'active') return 0;
  const spec = getHeroSpec(hero.id);
  if (!spec) return 0;
  const dist = Math.abs(hero.x - attacker.x);
  // Only pull nearby aggro; never act as a map-wide 35-unit focus-fire magnet.
  if (dist > 85) return Math.max(25, spec.tauntBonus + 55);
  let offset = Math.max(-38, spec.tauntBonus * 0.42);
  if (attacker.role === Role.Bow || attacker.role === Role.Cavalry) {
    if (hero.hp / Math.max(1, hero.maxHp) < 0.35) offset -= 12;
  }
  return offset;
}

function findTeamFrontX(team, isLeft, fallbackX) {
  let best = fallbackX;
  let found = false;
  for (let i = 0; i < team.length; i++) {
    const u = team[i];
    if (!u.alive || u.garrisonSlot >= 0 || u.role === Role.DragonRider) continue;
    if (!found || (isLeft ? u.x > best : u.x < best)) {
      best = u.x;
      found = true;
    }
  }
  return best;
}

function findDensestEnemyX(enemy, fallbackX, leadTime = 0.0) {
  let bestX = fallbackX;
  let bestScore = -1;
  for (let i = 0; i < enemy.length; i++) {
    const u = enemy[i];
    if (!u.alive || u.garrisonSlot >= 0) continue;
    let score = 0;
    let sumX = 0;
    let sumVx = 0;
    for (let j = 0; j < enemy.length; j++) {
      const o = enemy[j];
      if (o.alive && o.garrisonSlot < 0 && Math.abs(o.x - u.x) <= 34) {
        score++;
        sumX += o.x;
        sumVx += o.vx || 0;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      const avgX = sumX / Math.max(1, score);
      const avgVx = sumVx / Math.max(1, score);
      bestX = Math.max(24, Math.min(GAME_WIDTH - 24, avgX + avgVx * leadTime));
    }
  }
  return bestX;
}

function resolveLandingX(sim, side, spec) {
  const isLeft = side === 0;
  const dir = isLeft ? 1 : -1;
  const castleX = sim.getCastleX(isLeft);
  const myTeam = isLeft ? sim.leftTeam : sim.rightTeam;
  const enemy = isLeft ? sim.rightTeam : sim.leftTeam;
  const frontX = findTeamFrontX(myTeam, isLeft, castleX + dir * 56);
  const denseX = findDensestEnemyX(enemy, GAME_WIDTH / 2, HERO_DESCENT_DEFAULTS.enterDuration * 0.85);

  let x = frontX;
  if (spec.archetype === 'backline') {
    x = Math.max(46, Math.min(354, frontX - dir * 32));
  } else if (spec.archetype === 'assassin' || spec.archetype === 'berserker') {
    x = Math.max(54, Math.min(346, denseX));
  } else if (spec.archetype === 'skirmisher') {
    x = Math.max(48, Math.min(352, castleX + dir * 34));
  } else if (spec.archetype === 'aerial') {
    x = Math.max(56, Math.min(344, frontX));
  } else {
    x = Math.max(48, Math.min(352, frontX + dir * 6));
  }
  return x;
}

export function triggerHeroDescent(sim, side) {
  if (!canTriggerHeroDescent(sim, side)) return false;
  const hero = ensureHeroState(sim, side);
  const spec = getHeroSpec(hero.id);
  if (!hero || !spec) return false;

  const isLeft = side === 0;
  const dir = isLeft ? 1 : -1;
  const castleX = sim.getCastleX(isLeft);
  const gateX = castleX + dir * 32;

  hero.phase = 'entering';
  hero.phaseTimer = HERO_DESCENT_DEFAULTS.enterDuration;
  hero.usedOnce = true;
  hero.alive = false;
  hero.role = spec.roleProxy ?? Role.Shield;
  hero.maxHp = spec.hp;
  hero.hp = spec.hp;
  hero.facing = dir;
  hero.startX = castleX;
  hero.x = castleX;
  hero.targetX = gateX;
  hero.vx = dir * 24;
  hero.laneOffset = 0;
  hero.groundY = sim.terrainY[clampCol(hero.x)];
  hero.flightY = 0;
  hero.walkPhase = 0;
  hero.reloadTimer = 0.25;
  hero.specialTimer = 1.6;
  hero.entryArmorTimer = 0;
  hero.hitCounter = 0;
  hero.chargeActive = false;
  hero.chargeCooldown = 0.8;
  hero.unyieldingTimer = 0;
  hero.unyieldingUsed = false;
  hero.diceValue = 0;

  const sideLabel = side === 0 ? '蓝方' : '红方';
  const cmdName = sim.getCommanderName?.(side) || hero.id;
  sim.bannerText = `${sideLabel}统帅 ${cmdName} 亲自出城迎战！`;
  sim.bannerTimer = 3.4;
  sim.heroCheerTimer = Math.max(sim.heroCheerTimer || 0, 5.0);
  sim._emit('commander_skill', { side, commanderId: hero.id, kind: 'hero_enter', x: hero.x });
  sim._emit('charge_shout', { side, x: castleX, y: hero.groundY - 12 });
  sim._addPopup(castleX, hero.groundY - 40, '出城迎战!');
  return true;
}

function exitHero(sim, hero, defeated) {
  const side = hero.side;
  hero.alive = false;
  hero.phase = 'returning';
  hero.phaseTimer = HERO_DESCENT_DEFAULTS.returnDuration;
  hero.cooldown = HERO_DESCENT_DEFAULTS.cooldownDuration;
  hero.chargeActive = false;
  hero.unyieldingTimer = 0;
  hero.currentTarget = null;

  const sideLabel = side === 0 ? '蓝方' : '红方';
  const cmdName = sim.getCommanderName?.(side) || hero.id;
  if (defeated) {
    sim._addStrategyPoints(1 - side, HERO_DESCENT_DEFAULTS.killRewardSp);
    sim.bannerText = `${sideLabel}统帅 ${cmdName} 负伤退场！`;
    sim.bannerTimer = 2.6;
    sim._addPopup(hero.x, hero.groundY - 34, '统帅负伤!');
    sim._emit('explosion', { x: hero.x, y: hero.groundY - 12, radius: 22 });
  } else {
    sim.bannerText = `${sideLabel}统帅 ${cmdName} 班师回朝`;
    sim.bannerTimer = 2.0;
    sim._addPopup(hero.x, hero.groundY - 34, '班师回朝');
  }
}

export function damageHero(sim, hero, damage, _fromLeft, opts = {}) {
  if (!hero || !hero.alive || hero.phase !== 'active') return 0;
  const spec = getHeroSpec(hero.id);
  let dmg = Math.max(1, Math.round(damage * HERO_DESCENT_DEFAULTS.heroDamageMult));

  // Frontline/berserker heroes resist stray arrow volleys like armored elites.
  if (opts.arrow && (spec?.archetype === 'frontline' || spec?.archetype === 'berserker')) {
    dmg = Math.max(1, Math.round(dmg * HERO_DESCENT_DEFAULTS.frontlineArrowMult));
  }

  if (hero.entryArmorTimer > 0) {
    dmg = Math.max(1, Math.round(dmg * HERO_DESCENT_DEFAULTS.entryArmorMult));
  }
  if (hero.id === 'barton' && hero.unyieldingTimer > 0) {
    dmg = Math.max(1, Math.round(dmg * 0.5));
  }
  if (hero.id === 'jack' && hero.diceValue >= 5) {
    dmg = Math.max(1, Math.round(dmg * 0.8));
  }

  // Per-hit anti-burst cap so boulders/dragon dives cannot delete a hero instantly.
  const hitCap = Math.max(6, Math.round(hero.maxHp * HERO_DESCENT_DEFAULTS.maxHitHpRatio));
  dmg = Math.min(dmg, hitCap);

  // Barton: reflect melee damage & shockwave every 5 hits
  hero.hitCounter++;
  if (hero.id === 'barton' && opts.attacker?.alive && !opts.arrow && !opts.magic) {
    if (hero.unyieldingTimer > 0) {
      sim._damageUnit(opts.attacker, Math.max(2, Math.round(dmg * 0.45)), hero.leftSide, false, false, false, true);
    }
    if (hero.hitCounter % 5 === 0) {
      shockwavePush(sim, hero, 34, 10, 88);
      sim._addPopup(hero.x, hero.groundY - 30, '震地!');
    }
  }
  // Gabriel: blocks ranged/magic damage and counters
  if (hero.id === 'gabriel' && (opts.arrow || opts.magic)) {
    dmg = Math.max(1, Math.round(dmg * 0.60));
    hero.blockFlash = 0.25;
    if (hero.hitCounter % 3 === 0) {
      shockwavePush(sim, hero, 52, 22, 72, true);
      sim._addPopup(hero.x, hero.groundY - 30, '奥术反击!');
    }
  }

  // Ares: unyielding death-prevention when dropping below 35%
  if (hero.id === 'ares' && !hero.unyieldingUsed && hero.hp - dmg <= hero.maxHp * 0.35) {
    hero.unyieldingUsed = true;
    hero.unyieldingTimer = 2.6;
    sim._addPopup(hero.x, hero.groundY - 36, '不屈狂热!');
  }

  const prev = hero.hp;
  hero.hp = Math.max(0, hero.hp - dmg);
  if (hero.id === 'ares' && hero.unyieldingTimer > 0 && hero.hp <= 0) {
    hero.hp = 1;
  }
  hero.hurtFlash = 0.22;
  sim._combatNumber(hero, prev - hero.hp, opts.magic ? 'magic' : 'damage');

  if (hero.hp <= 0) {
    exitHero(sim, hero, true);
  } else if (spec?.archetype === 'frontline' && hero.id === 'barton' && !hero.unyieldingUsed && hero.hp <= hero.maxHp * 0.35) {
    hero.unyieldingUsed = true;
    hero.unyieldingTimer = 3.0;
    sim._addPopup(hero.x, hero.groundY - 36, '老爹不退!');
  }
  return prev - hero.hp;
}

function damageHeroTarget(sim, target, dmg, isLeft, hero, magic = false) {
  if (target.isHero) {
    return damageHero(sim, target, dmg, isLeft, { attacker: hero, magic });
  }
  sim._damageUnit(target, dmg, isLeft, magic, false, false, true);
}

function tryHeroLaunch(sim, hero, target, chance = 0.28) {
  if (!target || !target.alive || target.isHero || target.garrisonSlot >= 0) return false;
  if (target.thrownToCastle || (target.knockbackRecovery ?? 0) > 0) return false;
  const roll = typeof sim._randUnit === 'function' ? sim._randUnit() : Math.random();
  if (roll >= chance) return false;
  const dir = Math.sign(target.x - hero.x) || hero.facing || (hero.leftSide ? 1 : -1);
  const recoil = target.isTroll ? 0.72 : sim._shieldRecoil(target);
  target.knockbackVelocity = dir * (target.isTroll ? 95 : 120) * recoil;
  target.knockbackTimer = 0.42;
  target.knockbackRecovery = 0.75;
  target.blastLiftDuration = 0.42;
  target.blastLiftTimer = 0.42;
  target.blastLiftHeight = target.isTroll ? 16.0 : 18.0;
  target.drawing = false;
  target.chargeDistance = 0;
  sim._addPopup(target.x, (target.groundY ?? 220) - 26, target.isTroll ? '击飞巨魔!' : '击飞!');
  sim._addParticles(target.x, (target.groundY ?? 220) - 10, 6);
  return true;
}

function shockwavePush(sim, hero, radius, damage, pushSpeed, magic = false) {
  const enemy = hero.leftSide ? sim.rightTeam : sim.leftTeam;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const e = enemy[i];
    if (!e.alive || e.garrisonSlot >= 0) continue;
    if (Math.abs(e.x - hero.x) > radius) continue;
    sim._damageUnit(e, damage, hero.leftSide, magic, false, false, true);
    if (!tryHeroLaunch(sim, hero, e, 0.30) && e.alive && !e.thrownToCastle && e.knockbackRecovery <= 0) {
      const dir = Math.sign(e.x - hero.x) || hero.facing;
      e.knockbackVelocity = dir * pushSpeed * (e.isTroll ? 0.72 : sim._shieldRecoil(e));
      e.knockbackTimer = 0.26;
      e.knockbackRecovery = 0.55;
      e.drawing = false;
      e.chargeDistance = 0;
    }
  }
  const enemyHero = getActiveEnemyHero(sim, hero.side);
  if (enemyHero && enemyHero.alive && Math.abs(enemyHero.x - hero.x) <= radius) {
    damageHero(sim, enemyHero, damage, hero.leftSide, { attacker: hero, magic });
  }
  sim._addParticles(hero.x, hero.groundY - 8, 12);
}

function findHeroTarget(sim, hero, spec) {
  // When both commanders are on the battlefield, target the enemy commander first!
  const enemyHero = getActiveEnemyHero(sim, hero.side);
  if (enemyHero && enemyHero.alive && enemyHero.phase === 'active') {
    return enemyHero;
  }
  const enemy = hero.leftSide ? sim.rightTeam : sim.leftTeam;
  let best = null;
  let bestScore = 1e9;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const e = enemy[i];
    if (!e.alive || e.garrisonSlot >= 0) continue;
    if (!spec.flying && e.role === Role.DragonRider && spec.archetype !== 'backline') continue;
    const dist = Math.abs(e.x - hero.x);
    let score = dist;
    if (hero.id === 'robin') {
      if (e.role === Role.DragonRider) score -= 180;
      else if (e.role === Role.Priest || e.role === Role.Mage) score -= 70;
      score += (e.hp / Math.max(1, e.maxHp)) * 40;
    } else if (hero.id === 'leah' || hero.id === 'zero') {
      if (e.role === Role.Priest || e.role === Role.Mage || e.role === Role.Bow) score -= 90;
    } else if (hero.id === 'draco' && e.role === Role.DragonRider) {
      score -= 220;
    } else if (hero.id === 'elsa' && e.role === Role.Cavalry) {
      score -= 60;
    }
    if (score < bestScore) {
      bestScore = score;
      best = e;
    }
  }
  return best;
}

function fireHeroArrow(sim, hero, target, damage, kind = 0) {
  const dx = target.x - hero.x;
  const dir = dx >= 0 ? 1 : -1;
  hero.facing = dir;
  const sx = hero.x + dir * 6;
  const sy = hero.groundY - 22;
  const time = Math.max(0.24, Math.min(0.95, Math.abs(dx) / 210 + 0.14));
  const leadX = (target.vx || 0) * time * 0.85;
  const windComp = hero.id === 'robin' ? 0 : 0.5 * (sim.getBattleWind?.() || 0) * 45.0 * time * time;
  const tx = Math.max(12, Math.min(GAME_WIDTH - 12, target.x + leadX));
  const ty = sim._hitY(target);
  const vx = (tx - sx - windComp) / time;
  const vy = (ty - sy - 0.5 * 175.0 * time * time) / time;
  const ar = sim._spawnArrow(hero.leftSide, kind, sx, sy, vx, vy, false, damage);
  if (ar) ar.sniper = hero.id === 'robin';
  sim._emit('arrow_release', { side: hero.side, kind, x: sx, y: sy });
}

function updateActiveHero(sim, hero, spec, dt) {
  const side = hero.side;
  const isLeft = hero.leftSide;
  const dir = isLeft ? 1 : -1;
  const myTeam = isLeft ? sim.leftTeam : sim.rightTeam;
  const enemy = isLeft ? sim.rightTeam : sim.leftTeam;
  const castleX = sim.getCastleX(isLeft);
  const enemyCastleX = sim.getCastleX(!isLeft);

  if (hero.entryArmorTimer > 0) hero.entryArmorTimer = Math.max(0, hero.entryArmorTimer - dt);
  if (hero.hurtFlash > 0) hero.hurtFlash = Math.max(0, hero.hurtFlash - dt);
  if (hero.attackFlash > 0) hero.attackFlash = Math.max(0, hero.attackFlash - dt);
  if (hero.blockFlash > 0) hero.blockFlash = Math.max(0, hero.blockFlash - dt);
  if (hero.unyieldingTimer > 0) hero.unyieldingTimer = Math.max(0, hero.unyieldingTimer - dt);
  if (hero.chargeCooldown > 0) hero.chargeCooldown = Math.max(0, hero.chargeCooldown - dt);
  hero.reloadTimer = Math.max(0, hero.reloadTimer - dt);
  hero.specialTimer = Math.max(0, hero.specialTimer - dt);

  // Jack: roll dice every 5 seconds for dramatic variance!
  if (hero.id === 'jack' && hero.specialTimer <= 0) {
    hero.specialTimer = spec.specialInterval;
    hero.diceValue = 1 + (sim._nextRand() % 6);
    sim._addPopup(hero.x, hero.groundY - 38, `骰:${hero.diceValue}`);
    if (hero.diceValue === 6) {
      shockwavePush(sim, hero, 52, 16, 110, true);
    }
  }

  // Clara: periodic healing pulse for wounded allies
  if (hero.id === 'clara' && hero.specialTimer <= 0) {
    hero.specialTimer = spec.specialInterval;
    let healed = 0;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const a = myTeam[i];
      if (!a.alive || a.garrisonSlot >= 0 || Math.abs(a.x - hero.x) > spec.auraRadius) continue;
      if (a.hp < a.maxHp) {
        sim._healUnit(a, 16, null);
        sim._cleanseUnit?.(a);
        healed++;
      }
    }
    if (healed > 0) sim._emit('heal', { x: hero.x, y: hero.groundY - 12 });
  }

  // Hawke: repair castle near gate
  if (hero.id === 'hawke' && hero.specialTimer <= 0) {
    hero.specialTimer = spec.specialInterval;
    if (sim.castleHp[side] < sim.castleMaxHp[side]) {
      sim.castleHp[side] = Math.min(sim.castleMaxHp[side], sim.castleHp[side] + 16);
      sim._addPopup(castleX, 175, '+16城防');
    }
    shockwavePush(sim, hero, 44, 20, 82);
  }

  // Merlin: periodic starlight heal pulse + starfall AoE
  if (hero.id === 'merlin' && hero.specialTimer <= 0) {
    hero.specialTimer = spec.specialInterval;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const a = myTeam[i];
      if (!a.alive || a.garrisonSlot >= 0 || Math.abs(a.x - hero.x) > spec.auraRadius) continue;
      if (a.hp < a.maxHp) sim._healUnit(a, 14, null);
    }
    const denseX = findDensestEnemyX(enemy, hero.x + dir * 60, 0.45);
    for (let i = 0; i < TEAM_SIZE; i++) {
      const e = enemy[i];
      if (e.alive && e.garrisonSlot < 0 && Math.abs(e.x - denseX) <= 38) {
        sim._damageUnit(e, 26, isLeft, true, false, false, true);
      }
    }
    hero.attackFlash = 0.55;
    sim._addParticles(denseX, 185, 14);
    sim._emit('element_impact', { element: MagicElement.Fire, x: denseX, y: 195, radius: 30 });
    sim._addPopup(denseX, 185, '星坠!');
  }

  // Vick: periodic plague swamp pulse on densest enemy cluster
  if (hero.id === 'vick' && hero.specialTimer <= 0) {
    hero.specialTimer = spec.specialInterval;
    const denseX = findDensestEnemyX(enemy, hero.x + dir * 60, 0.45);
    let hits = 0;
    for (let i = 0; i < TEAM_SIZE && hits < 5; i++) {
      const e = enemy[i];
      if (e.alive && e.garrisonSlot < 0 && Math.abs(e.x - denseX) <= 40) {
        sim._damageUnit(e, 20, isLeft, true, false, false, true);
        hits++;
      }
    }
    if (hits > 0) {
      hero.attackFlash = 0.55;
      sim._addParticles(denseX, 195, 12);
      sim._emit('element_impact', { element: MagicElement.Poison, x: denseX, y: 195, radius: 28 });
      sim._addPopup(denseX, 185, '腐沼!');
    }
  }

  // Tesla: periodic thunder pillar pulse on densest enemy cluster
  if (hero.id === 'tesla' && hero.specialTimer <= 0) {
    hero.specialTimer = spec.specialInterval;
    const denseX = findDensestEnemyX(enemy, hero.x + dir * 60, 0.45);
    let hits = 0;
    for (let i = 0; i < TEAM_SIZE && hits < 5; i++) {
      const e = enemy[i];
      if (e.alive && e.garrisonSlot < 0 && Math.abs(e.x - denseX) <= 42) {
        sim._damageUnit(e, 24, isLeft, true, false, false, true);
        hits++;
      }
    }
    if (hits > 0) {
      hero.attackFlash = 0.55;
      sim._emit('lightning', { x: denseX, y: 195 });
      sim._emit('element_impact', { element: MagicElement.Thunder, x: denseX, y: 195, radius: 30 });
      sim._addPopup(denseX, 185, '落雷!');
    }
  }

  // Elsa: periodic frost ring pulse freezing up to 4 clustered foes
  if (hero.id === 'elsa' && hero.specialTimer <= 0) {
    hero.specialTimer = spec.specialInterval;
    const denseX = findDensestEnemyX(enemy, hero.x + dir * 60, 0.45);
    let hits = 0;
    for (let i = 0; i < TEAM_SIZE && hits < 4; i++) {
      const e = enemy[i];
      if (e.alive && e.garrisonSlot < 0 && Math.abs(e.x - denseX) <= 36) {
        sim._damageUnit(e, 14, isLeft, true, false, false, true);
        if (e.alive) sim._applyIceHit?.(e);
        hits++;
      }
    }
    if (hits > 0) {
      hero.attackFlash = 0.55;
      sim._addParticles(denseX, 195, 14);
      sim._emit('element_impact', { element: MagicElement.Ice, x: denseX, y: 195, radius: 28 });
      sim._addPopup(denseX, 185, '冰环!');
    }
  }

  // Zero: periodic mirror burst + self-sustain
  if (hero.id === 'zero' && hero.specialTimer <= 0) {
    hero.specialTimer = spec.specialInterval;
    hero.hp = Math.min(hero.maxHp, hero.hp + 18);
    hero.attackFlash = 0.55;
    shockwavePush(sim, hero, 36, 22, 60, true);
    sim._emit('explosion', { x: hero.x, y: hero.groundY - 12, radius: 24 });
    sim._addPopup(hero.x, hero.groundY - 32, '镜影!');
  }

  // Ignis: periodic predicted fire volley pulse on densest enemy cluster
  if (hero.id === 'ignis' && hero.specialTimer <= 0) {
    hero.specialTimer = spec.specialInterval;
    const denseX = findDensestEnemyX(enemy, hero.x + dir * 60, 0.45);
    let hits = 0;
    for (let i = 0; i < TEAM_SIZE && hits < 5; i++) {
      const e = enemy[i];
      if (e.alive && e.garrisonSlot < 0 && Math.abs(e.x - denseX) <= 38) {
        sim._damageUnit(e, 22, isLeft, true, false, false, true);
        hits++;
      }
    }
    if (hits > 0) {
      hero.attackFlash = 0.55;
      sim._emit('explosion', { x: denseX, y: 195, radius: 26 });
      sim._emit('element_impact', { element: MagicElement.Fire, x: denseX, y: 195, radius: 28 });
      sim._addPopup(denseX, 185, '焦土!');
    }
  }

  // Target selection
  const target = findHeroTarget(sim, hero, spec);
  hero.currentTarget = target;
  const oldX = hero.x;
  // Commanders march at the slowest pace so every unit type can walk ahead of them.
  // Slowest unit on flat ground is Mage (9.5 / ROAD_STRETCH = 7.6).
  const speedRatio = Math.max(0, Math.min(1, (spec.speed ?? 20) / 60));
  let moveSpeed = 4.8 + speedRatio * 1.6;
  if (hero.id === 'ares') {
    const missing = 1 - hero.hp / Math.max(1, hero.maxHp);
    moveSpeed *= 1 + missing * 0.45;
  } else if (hero.id === 'jack' && hero.diceValue >= 5) {
    moveSpeed *= 1.35;
  }
  if (sim._reworkCfg && (hero._bMoveBuffTimer || 0) > 0) {
    moveSpeed *= sim._reworkCfg.priest.moveSpdMult;
  }
  const hx = clampCol(hero.x);
  const hAhead = clampCol(hx + (hero.facing || dir) * 2);
  const hSpan = Math.abs(hAhead - hx);
  const hSlope = hSpan > 0 ? (sim.terrainY[hAhead] - sim.terrainY[hx]) / hSpan : 0;
  const hSlopeFactor = hSlope < 0 ? Math.max(0.5, 1.0 + hSlope * 0.25) : 1.0;
  moveSpeed = Math.min(6.4, moveSpeed) * hSlopeFactor;

  // Movement AI
  if (spec.archetype === 'backline') {
    if (target) {
      const dx = target.x - hero.x;
      const dist = Math.abs(dx);
      hero.facing = dx >= 0 ? 1 : -1;
      const desired = Math.max(48, spec.range * 0.72);
      const approaching = (target.vx || 0) * Math.sign(hero.x - target.x) > 8;
      if (dist < desired * (approaching ? 0.85 : 0.58)) {
        hero.x = Math.max(36, Math.min(364, hero.x - hero.facing * moveSpeed * dt));
      } else if (dist > spec.range) {
        hero.x = Math.max(36, Math.min(364, hero.x + hero.facing * moveSpeed * dt));
      }
    } else {
      const goal = castleX + dir * 68;
      if (Math.abs(goal - hero.x) > 4) {
        hero.facing = goal >= hero.x ? 1 : -1;
        hero.x += hero.facing * moveSpeed * dt;
      }
    }
  } else if (spec.archetype === 'skirmisher' && hero.id === 'lance') {
    // Lance: iconic repeated charge-through & pull-back loop!
    if (target) {
      const dx = target.x - hero.x;
      hero.facing = dx >= 0 ? 1 : -1;
      if (!hero.chargeActive && hero.chargeCooldown <= 0 && Math.abs(dx) > 16) {
        hero.chargeActive = true;
        hero.chargeCooldown = 3.2;
      }
      if (hero.chargeActive) {
        hero.x = Math.max(42, Math.min(358, hero.x + hero.facing * Math.min(6.8, moveSpeed * 1.35) * dt));
        if (Math.abs(target.x - hero.x) <= 22) {
          shockwavePush(sim, hero, 30, spec.damage, 95);
          hero.attackFlash = 0.35;
          hero.chargeActive = false;
          sim._addPopup(hero.x, hero.groundY - 30, '破阵!');
        }
      } else {
        const retreatX = Math.max(42, Math.min(358, target.x - dir * 48));
        const rdx = retreatX - hero.x;
        if (Math.abs(rdx) > 4) {
          hero.x += Math.sign(rdx) * moveSpeed * 0.72 * dt;
        }
      }
    }
  } else if (spec.archetype === 'assassin') {
    // Leah & Zero: retreat briefly at low HP, else blink/rush backline
    if (hero.hp < hero.maxHp * 0.35) {
      const safeX = castleX + dir * 52;
      hero.facing = safeX >= hero.x ? 1 : -1;
      hero.x += hero.facing * moveSpeed * dt;
    } else if (target) {
      const dx = target.x - hero.x;
      hero.facing = dx >= 0 ? 1 : -1;
      if (Math.abs(dx) > spec.range) {
        hero.x = Math.max(40, Math.min(360, hero.x + hero.facing * moveSpeed * dt));
      }
    }
  } else if (spec.archetype === 'aerial') {
    const goalX = target ? target.x : enemyCastleX - dir * 32;
    const dx = goalX - hero.x;
    hero.facing = dx >= 0 ? 1 : -1;
    if (Math.abs(dx) > spec.range * 0.7) {
      hero.x = Math.max(42, Math.min(358, hero.x + hero.facing * moveSpeed * dt));
    }
    hero.flightY = 92 + Math.sin(sim.time ?? sim.battleTime * 2.5) * 8;
  } else {
    // Frontline & Berserker (Barton, Grom, Ares, Brokk, Gabriel, Ug, Liguang)
    const goalX = target ? target.x : enemyCastleX - dir * 24;
    const dx = goalX - hero.x;
    hero.facing = dx >= 0 ? 1 : -1;
    if (Math.abs(dx) > spec.range) {
      hero.x = Math.max(42, Math.min(358, hero.x + hero.facing * moveSpeed * dt));
    }
  }

  hero.vx = (hero.x - oldX) / Math.max(0.001, dt);
  hero.groundY = sim.terrainY[clampCol(hero.x)];
  hero.walkPhase += Math.abs(hero.vx) * dt * 0.36;

  // Attack logic
  if (hero.reloadTimer > 0) return;
  if (!target) {
    if (Math.abs(enemyCastleX - hero.x) <= spec.range + 16 && spec.damage > 0) {
      sim._damageCastle(isLeft, Math.max(1, Math.round(spec.damage * 0.7)));
      hero.attackFlash = 0.28;
      hero.reloadTimer = spec.attackInterval;
    }
    return;
  }

  const dist = Math.abs(target.x - hero.x);
  if (dist > spec.range + 8) return;

  let dmg = spec.damage;
  let interval = spec.attackInterval;
  if (hero.id === 'ares') {
    const missing = 1 - hero.hp / Math.max(1, hero.maxHp);
    dmg = Math.round(dmg * (1 + missing * 0.6));
    interval = Math.max(0.38, interval * (1 - missing * 0.42));
  } else if (hero.id === 'jack' && hero.diceValue >= 5) {
    dmg = Math.round(dmg * 1.45);
    interval *= 0.72;
  } else if (hero.id === 'jack' && hero.diceValue <= 2 && hero.diceValue > 0) {
    dmg = Math.round(dmg * 0.75);
  }
  if (sim._reworkCfg && (hero._bAtkBuffTimer || 0) > 0) {
    interval = Math.max(0.08, interval * sim._reworkCfg.priest.atkSpdIntervalMult);
  }

  if (spec.damage <= 0) {
    hero.reloadTimer = interval;
    return;
  }

  hero.facing = target.x >= hero.x ? 1 : -1;
  hero.attackFlash = 0.42;
  hero.reloadTimer = interval;

  if (spec.roleProxy === Role.Bow || hero.id === 'temur' || hero.id === 'huoqu') {
    const arrowKind = hero.id === 'ignis' ? 1 : hero.id === 'elsa' ? 2 : hero.id === 'vick' ? 3 : 0;
    fireHeroArrow(sim, hero, target, dmg, arrowKind);
    hero.hitCounter++;
    if (hero.id === 'robin' && hero.hitCounter % 2 === 0) {
      fireHeroArrow(sim, hero, target, Math.round(dmg * 0.9), 0);
      sim._addPopup(hero.x, hero.groundY - 30, '连珠!');
    } else if (hero.id === 'ignis') {
      for (let i = 0; i < TEAM_SIZE; i++) {
        const o = enemy[i];
        if (!o.alive || o === target || o.garrisonSlot >= 0) continue;
        if (Math.abs(o.x - target.x) <= 28) {
          sim._damageUnit(o, Math.round(dmg * 0.45), isLeft, true, false, false, true);
        }
      }
    } else if (hero.id === 'elsa' && hero.hitCounter % 2 === 0) {
      sim._applyIceHit?.(target);
    } else if (hero.id === 'vick') {
      let spread = 0;
      for (let i = 0; i < TEAM_SIZE && spread < 2; i++) {
        const o = enemy[i];
        if (!o.alive || o === target || o.garrisonSlot >= 0) continue;
        if (Math.abs(o.x - target.x) <= 30) {
          sim._damageUnit(o, Math.round(dmg * 0.55), isLeft, true, false, false, true);
          spread++;
        }
      }
    }
  } else if (spec.roleProxy === Role.Mage || hero.id === 'tesla' || hero.id === 'merlin') {
    damageHeroTarget(sim, target, dmg, isLeft, hero, true);
    tryHeroLaunch(sim, hero, target, 0.25);
    sim._emit('magic_cast', {
      element: hero.id === 'tesla' ? MagicElement.Thunder : MagicElement.Fire,
      side,
      x: target.x,
      y: sim._hitY(target),
      laneOffset: target.laneOffset,
      fromX: hero.x,
      fromY: hero.groundY,
      fromLaneOffset: hero.laneOffset,
      facing: hero.facing,
      attack: true,
    });
    if (hero.id === 'tesla') {
      let jumps = 0;
      for (let i = 0; i < TEAM_SIZE && jumps < 4; i++) {
        const o = enemy[i];
        if (!o.alive || o === target || o.garrisonSlot >= 0) continue;
        if (Math.abs(o.x - target.x) <= 48) {
          sim._damageUnit(o, Math.round(dmg * 0.72), isLeft, true, false, false, true);
          jumps++;
        }
      }
    }
  } else if (spec.flying) {
    damageHeroTarget(sim, target, dmg, isLeft, hero, false);
    tryHeroLaunch(sim, hero, target, 0.28);
    // Aerial splash breath!
    let splashed = 0;
    for (let i = 0; i < TEAM_SIZE && splashed < 4; i++) {
      const o = enemy[i];
      if (!o.alive || o === target || o.garrisonSlot >= 0) continue;
      if (Math.abs(o.x - target.x) <= 36) {
        sim._damageUnit(o, Math.round(dmg * 0.65), isLeft, true, false, false, true);
        splashed++;
      }
    }
    sim._emit('dragon_fire', {
      side,
      rider: true,
      air: target.role === Role.DragonRider,
      x: target.x,
      y: sim._hitY(target),
      laneOffset: target.laneOffset,
      radius: 26,
    });
    if (!target.alive && hero.id === 'draco') {
      hero.reloadTimer = 0.25;
      sim._addPopup(hero.x, hero.flightY - 12, '霸权连击!');
    }
  } else {
    // Melee hero hit (+ clear slash particles & hit SFX + cleave for Ares / Grom / Ug)
    damageHeroTarget(sim, target, dmg, isLeft, hero, false);
    tryHeroLaunch(sim, hero, target, 0.28);
    const hitY = sim._hitY(target);
    sim._addParticles(target.x, hitY, 8);
    sim._emit('hit', { x: target.x, y: hitY, damage: dmg, magic: false, arrow: false });
    if (hero.id === 'ares') {
      hero.hp = Math.min(hero.maxHp, hero.hp + Math.round(dmg * 0.12));
      shockwavePush(sim, hero, 24, Math.round(dmg * 0.40), 32);
    } else if (hero.id === 'grom') {
      hero.hitCounter++;
      if (hero.hitCounter % 3 === 0) {
        shockwavePush(sim, hero, 36, Math.round(dmg * 0.6), 92);
        sim._addPopup(hero.x, hero.groundY - 32, '重锤!');
      }
    } else if (hero.id === 'ug') {
      hero.hitCounter++;
      if (hero.hitCounter % 2 === 0 && target.alive && !target.isHero) {
        target.knockbackVelocity = hero.facing * 95 * (target.isTroll ? 0.72 : sim._shieldRecoil(target));
        target.knockbackTimer = 0.28;
        target.knockbackRecovery = 0.6;
        target.blastLiftDuration = 0.28;
        target.blastLiftTimer = 0.28;
        target.blastLiftHeight = target.isTroll ? 14.0 : 16.0;
      }
    } else if (hero.id === 'leah' && !target.alive) {
      const next = findHeroTarget(sim, hero, spec);
      if (next && Math.abs(next.x - hero.x) < 90) {
        hero.x = Math.max(42, Math.min(358, next.x - hero.facing * 12));
        hero.reloadTimer = 0.15;
        sim._addPopup(hero.x, hero.groundY - 28, '闪斩!');
      }
    }
  }
}

export function updateHeroesRuntime(sim, dt) {
  if (!isHeroEnabled(sim)) return;
  if (sim.heroCheerTimer > 0) sim.heroCheerTimer = Math.max(0, sim.heroCheerTimer - dt);
  for (let side = 0; side < 2; side++) {
    const hero = ensureHeroState(sim, side);
    if (!hero || !hero.id) continue;
    const spec = getHeroSpec(hero.id);
    if (!spec) continue;

    if (hero.cooldown > 0) hero.cooldown = Math.max(0, hero.cooldown - dt);

    if (hero.phase === 'perched') {
      const castleHp = sim.castleHp?.[side] ?? 0;
      const castleMaxHp = sim.castleMaxHp?.[side] ?? 0;
      if (castleHp > 0 && castleHp < castleMaxHp) {
        hero._castleRegenTimer = (hero._castleRegenTimer || 0) + dt;
        if (hero._castleRegenTimer >= 1.0) {
          hero._castleRegenTimer -= 1.0;
          const regen = Math.max(3, Math.round(castleMaxHp * 0.006));
          sim.castleHp[side] = Math.min(castleMaxHp, sim.castleHp[side] + regen);
        }
      } else {
        hero._castleRegenTimer = 0;
      }
      const maxHp = Math.max(1, hero.maxHp || spec.hp);
      if (hero.cooldown > 0) {
        const cdTotal = Math.max(1, HERO_DESCENT_DEFAULTS.cooldownDuration);
        const recoverPct = Math.max(0, Math.min(1, 1 - hero.cooldown / cdTotal));
        hero.hp = Math.min(maxHp, Math.round(maxHp * recoverPct));
        continue;
      }
      hero.hp = maxHp;
      const castleRatio = (sim.castleHp?.[side] ?? 1) / Math.max(1, sim.castleMaxHp?.[side] ?? 1);
      const timeReady = (sim.battleTime ?? 0) >= HERO_DESCENT_DEFAULTS.autoTimeTrigger;
      const maxedReady = allRolesMaxed(sim, side);
      const siegeReady = isUnderSiege(sim, side);
      const isFever = (sim.battleTime ?? 0) >= (sim.feverTime ?? FEVER_TIME);
      if (castleRatio <= HERO_DESCENT_DEFAULTS.autoCastleRatio || timeReady || maxedReady || siegeReady || isFever) {
        hero.autoReadyTimer = 0;
        triggerHeroDescent(sim, side);
      }
      continue;
    }

    if (hero.phase === 'entering') {
      hero.phaseTimer -= dt;
      const enterDur = HERO_DESCENT_DEFAULTS.enterDuration;
      const progress = Math.max(0, Math.min(1, 1 - hero.phaseTimer / enterDur));
      const startX = hero.startX ?? sim.getCastleX(side === 0);
      const oldX = hero.x;
      hero.x = startX + (hero.targetX - startX) * progress;
      hero.vx = (hero.x - oldX) / Math.max(0.001, dt);
      hero.walkPhase += Math.abs(hero.vx) * dt * 0.42;
      hero.groundY = sim.terrainY[clampCol(hero.x)];
      if (spec.flying) {
        hero.flightY = 92 * progress;
      }
      if (hero.phaseTimer <= 0) {
        hero.phase = 'active';
        hero.alive = true;
        hero.phaseTimer = 0;
        hero.entryArmorTimer = HERO_DESCENT_DEFAULTS.entryArmorDuration;
        hero.groundY = sim.terrainY[clampCol(hero.x)];
        if (spec.flying) hero.flightY = 92;
        shockwavePush(
          sim,
          hero,
          HERO_DESCENT_DEFAULTS.entryShockRadius,
          HERO_DESCENT_DEFAULTS.entryShockDamage,
          96
        );
        sim._emit('explosion', { x: hero.x, y: hero.groundY - 6, radius: 26 });
      }
      continue;
    }

    if (hero.phase === 'active') {
      if (hero.healLockout > 0) hero.healLockout = Math.max(0, hero.healLockout - dt);
      if (hero.healFlash > 0) hero.healFlash = Math.max(0, hero.healFlash - dt);
      if (hero._bAtkBuffTimer > 0) hero._bAtkBuffTimer = Math.max(0, hero._bAtkBuffTimer - dt);
      if (hero._bMoveBuffTimer > 0) hero._bMoveBuffTimer = Math.max(0, hero._bMoveBuffTimer - dt);
      if (hero._bRangeBuffTimer > 0) hero._bRangeBuffTimer = Math.max(0, hero._bRangeBuffTimer - dt);
      // Slight sustained HP regeneration while active to prolong battlefield presence
      if (hero.alive && hero.hp > 0 && hero.hp < hero.maxHp) {
        hero._regenTimer = (hero._regenTimer || 0) + dt;
        if (hero._regenTimer >= 1.0) {
          hero._regenTimer -= 1.0;
          const regen = Math.max(4, Math.round(hero.maxHp * 0.018));
          hero.hp = Math.min(hero.maxHp, hero.hp + regen);
          hero.healFlash = 0.22;
        }
      } else {
        hero._regenTimer = 0;
      }
      updateActiveHero(sim, hero, spec, dt);
      // All friendly ground units prioritize escorting the commander:
      // Shields/Infantry ahead, Priests/Mages/Bows behind.
      const myTeam = side === 0 ? sim.leftTeam : sim.rightTeam;
      const dir = side === 0 ? 1 : -1;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const ally = myTeam[i];
        if (!ally.alive || ally.garrisonSlot >= 0 || ally.role === Role.DragonRider || ally.isTroll) continue;
        let offset = null;
        if (ally.role === Role.Shield) offset = dir * 22;
        else if (ally.role === Role.Infantry) offset = dir * 16;
        else if (ally.role === Role.Priest) offset = -dir * 20;
        else if (ally.role === Role.Mage) offset = -dir * 26;
        else if (ally.role === Role.Bow) offset = -dir * 32;
        if (offset !== null && !ally.chargeDistance) {
          ally.targetX = Math.max(42, Math.min(358, hero.x + offset));
        }
      }
      // Commanders remain on the battlefield with no time limit until HP reaches 0.
      continue;
    }

    if (hero.phase === 'returning') {
      hero.phaseTimer -= dt;
      if (hero.phaseTimer <= 0) {
        hero.phase = 'perched';
        hero.phaseTimer = 0;
        hero.alive = false;
      }
    }
  }
}
