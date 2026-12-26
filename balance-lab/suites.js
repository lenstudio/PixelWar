import {
  Role,
  ROLE_META,
  TERRAIN_PROFILES,
  INITIAL_POOL,
  POOL_CAP,
  POOL_REGEN_RATE,
  FEVER_TIME,
  MAX_SIMULTANEOUS_TRAINING,
  CASTLE_MAX_HP,
  WeatherKind,
  WEATHER_KINDS,
} from '../src/constants.js';
import { COMMANDERS } from '../src/commanders.js';
import { getReworkConfig } from './rework-config.js';

export const ROLE_KEYS = ROLE_META.map((r) => r.key);
export const METRIC_ROLE_KEYS = [...ROLE_KEYS, 'Troll', 'Priest', 'Infantry'];

export const ROLE_ZH = Object.freeze({
  Shield: '盾兵',
  Cavalry: '骑兵',
  Bow: '弓手',
  Mage: '法师',
  DragonRider: '龙骑',
  Troll: '巨魔',
  Priest: '牧师',
  Infantry: '步兵',
});

export function getRoleLabel(key, rulesMode = 'baseline') {
  if (rulesMode && rulesMode.startsWith('rework_') && key === 'Mage') return '术士';
  return ROLE_ZH[key] || key;
}

export const COMP_ZH = Object.freeze({
  heavy_push: '重装推进',
  arrow_rain: '纯箭雨',
  cav_rush: '骑兵快攻',
  mage_sustain: '法系续航',
  sky_dragon: '制空龙骑',
  balanced: '全能均衡',
});

export const ATTR_ZH = Object.freeze({
  hp: '血量',
  dmg: '伤害',
  interval: '攻击间隔',
  spd: '移速',
  rng: '射程',
  train: '训练时间',
  pop: '人口',
});

export const WEATHER_ZH = Object.freeze({
  0: '晴天',
  1: '雨天',
  2: '雷暴',
  3: '流星雨',
  4: '暴雪',
  6: '龙卷风',
});

export const TERRAIN_ZH = Object.freeze({
  flat: '平坦原野',
  ...Object.fromEntries(TERRAIN_PROFILES),
});

export const COMMANDER_ZH = Object.freeze(
  Object.fromEntries(COMMANDERS.map((c) => [c.id, c.title ? `${c.name} · ${c.title}` : c.name]))
);

const COMMANDER_SHORT_ZH = Object.freeze(
  Object.fromEntries(COMMANDERS.map((c) => [c.id, c.name || c.id]))
);

export function formatDisplayKey(key) {
  if (!key) return '-';
  if (key === 'baseline') return '基线';
  if (ROLE_ZH[key]) return ROLE_ZH[key];
  if (COMP_ZH[key]) return COMP_ZH[key];
  if (COMMANDER_SHORT_ZH[key]) return COMMANDER_SHORT_ZH[key];
  if (key.includes('+')) {
    return key.split('+').map((p) => ROLE_ZH[p] || p).join('+');
  }
  if (key.includes(':')) {
    const [prefix, suffix] = key.split(':');
    if (COMMANDER_SHORT_ZH[prefix] && (suffix === 'passive' || suffix === 'full')) {
      return `${COMMANDER_SHORT_ZH[prefix]}·${suffix === 'passive' ? '仅被动' : '被动+主动'}`;
    }
    const rName = ROLE_ZH[prefix] || prefix;
    const match = /^([a-z]+)([+-].+)$/.exec(suffix || '');
    const pName = match ? `${ATTR_ZH[match[1]] || match[1]}${match[2]}` : suffix;
    return `${rName}·${pName}`;
  }
  return key;
}

export const SUITE_DEFS = Object.freeze([
  {
    id: 'unit_matrix',
    name: '套件一 · 兵种制衡与协同',
    desc: '去统帅干扰，5×5 纯兵种等人口对抗 + 经典 2 兵种协同组合互殴（240 场）',
    defaultChecked: true,
  },
  {
    id: 'economy_tempo',
    name: '套件二 · 人口占比与生产节奏',
    desc: '6 种典型配兵流派双循环，测量训练槽利用率、排队阻塞、人口溢出与胜负人口分布（180 场）',
    defaultChecked: true,
  },
  {
    id: 'sensitivity',
    name: '套件三 · 单属性敏感度扫描',
    desc: '对 5 兵种 7 项属性施加 ±10% / ±1 扰动，与基线换边对打测胜率弹性（默认 1680 场，每项 24 场，12左12右）',
    defaultChecked: true,
  },
  {
    id: 'commander_skills',
    name: '套件四 · 统帅被动与主动技能评估',
    desc: '固定均衡配兵对比「仅被动 vs 被动+主动 vs 无统帅」，拆分评估每位统帅的被动强度与主动技净增益（288 场）',
    defaultChecked: true,
  },
  {
    id: 'commander_rr',
    name: '套件五 · 统帅完整双循环（含全天气 / 全地形 / Boss）',
    desc: '排在最后运行：默认 10 轮共 5520 场，每位统帅 460 场，均匀覆盖全部 19 种地形与 6 种天气，按轮次分列进度',
    defaultChecked: true,
  },
]);

export const COMPOSITIONS = Object.freeze([
  { key: 'heavy_push', name: '重装推进', weights: [50, 0, 30, 20, 0] },
  { key: 'arrow_rain', name: '纯箭雨', weights: [25, 0, 65, 10, 0] },
  { key: 'cav_rush', name: '骑兵快攻', weights: [20, 60, 20, 0, 0] },
  { key: 'mage_sustain', name: '法系续航', weights: [35, 0, 15, 50, 0] },
  { key: 'sky_dragon', name: '制空龙骑', weights: [30, 0, 20, 0, 50] },
  { key: 'balanced', name: '全能均衡', weights: [25, 20, 25, 15, 15] },
]);

export const TARGETED_COMMANDER_PAIRS = Object.freeze([
  ['brokk', 'huoqu'], ['brokk', 'lance'], ['brokk', 'tesla'], ['brokk', 'liguang'],
  ['huoqu', 'tesla'], ['huoqu', 'liguang'], ['tesla', 'draco'], ['tesla', 'freya'],
].map((pair) => Object.freeze(pair)));

const SYNERGY_PAIRS = Object.freeze([
  { key: 'Shield+Bow', weights: [50, 0, 50, 0, 0] },
  { key: 'Shield+Mage', weights: [50, 0, 0, 50, 0] },
  { key: 'Cavalry+Bow', weights: [0, 50, 50, 0, 0] },
  { key: 'Cavalry+Mage', weights: [0, 50, 0, 50, 0] },
  { key: 'Shield+Dragon', weights: [50, 0, 0, 0, 50] },
  { key: 'Bow+Mage', weights: [0, 0, 50, 50, 0] },
]);

const SENSITIVITY_PROBES = Object.freeze([
  { attr: 'hp', mult: 0.9, label: 'hp-10%' },
  { attr: 'hp', mult: 1.1, label: 'hp+10%' },
  { attr: 'damage', mult: 0.9, label: 'dmg-10%' },
  { attr: 'damage', mult: 1.1, label: 'dmg+10%' },
  { attr: 'attackInterval', mult: 0.9, label: 'interval-10%' },
  { attr: 'attackInterval', mult: 1.1, label: 'interval+10%' },
  { attr: 'moveSpeed', mult: 0.9, label: 'spd-10%' },
  { attr: 'moveSpeed', mult: 1.1, label: 'spd+10%' },
  { attr: 'range', mult: 0.9, label: 'rng-10%' },
  { attr: 'range', mult: 1.1, label: 'rng+10%' },
  { attr: 'trainingTime', mult: 0.9, label: 'train-10%' },
  { attr: 'trainingTime', mult: 1.1, label: 'train+10%' },
  { attr: 'populationCost', delta: -1, label: 'pop-1' },
  { attr: 'populationCost', delta: 1, label: 'pop+1' },
]);

function hashSeed(input) {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) || 0x20040518;
}

export function buildConfigSnapshot(rulesMode = 'baseline') {
  return {
    capturedAt: new Date().toISOString(),
    rulesMode,
    reworkConfig: getReworkConfig(rulesMode),
    economy: {
      INITIAL_POOL,
      POOL_CAP,
      POOL_REGEN_RATE,
      FEVER_TIME,
      MAX_SIMULTANEOUS_TRAINING,
      CASTLE_MAX_HP,
    },
    roles: ROLE_META.map((r) => ({
      id: r.id,
      key: r.key,
      nameZh: r.nameZh,
      hp: r.hp,
      damage: r.damage,
      attackInterval: r.attackInterval,
      moveSpeed: r.moveSpeed,
      range: r.range,
      trainingTime: r.trainingTime,
      populationCost: r.populationCost,
    })),
    commanderCount: COMMANDERS.length,
    commanderIds: COMMANDERS.map((c) => c.id),
  };
}

export function buildTasksForSuites(selectedSuites, options = {}) {
  const suites = Array.isArray(selectedSuites) && selectedSuites.length > 0
    ? selectedSuites
    : SUITE_DEFS.map((s) => s.id);
  const maxBattleTime = Number(options.maxBattleTime) > 0 ? Number(options.maxBattleTime) : 240;
  const dt = Number(options.dt) > 0 ? Number(options.dt) : 0.05;
  const focusCommander = options.focusCommander || '';
  const bossMode = ['auto', 'on', 'off'].includes(options.bossMode) ? options.bossMode : 'auto';
  const heroDescentEnabled = Boolean(options.heroDescentEnabled);
  const reworkConfig = getReworkConfig(options.rulesMode);
  const rulesMode = reworkConfig?.id ?? 'baseline';
  const terrains = TERRAIN_PROFILES.map(([id]) => id);
  const tasks = [];

  const pushTask = (task) => {
    const task_index = tasks.length;
    const boss = task.boss ?? (bossMode === 'on' ? 'on' : 'off');
    const roundNum = task.roundNum ?? (boss === 'on' ? 3 : 1);
    tasks.push({
      task_index,
      dt,
      maxBattleTime,
      seed: task.seed ?? hashSeed(`${rulesMode}:${task.suite}:${task_index}:${task.left_key}:${task.right_key}:${task.terrain}`),
      ...task,
      rulesMode,
      boss,
      roundNum,
      heroDescentEnabled,
    });
  };

  // Suite 1: unit_matrix (240 games: 150 pure + 90 synergy)
  if (suites.includes('unit_matrix')) {
    const s1Terrains = ['flat', 'rolling', 'hills', 'valley', 'basin', 'plateau'];
    for (let i = 0; i < ROLE_KEYS.length; i++) {
      for (let j = i; j < ROLE_KEYS.length; j++) {
        const wA = [0, 0, 0, 0, 0];
        const wB = [0, 0, 0, 0, 0];
        wA[i] = 100;
        wB[j] = 100;
        for (const terrain of s1Terrains) {
          if (i === j) {
            pushTask({
              suite: 'unit_matrix',
              commanders: [null, null],
              terrain,
              left_key: ROLE_KEYS[i],
              right_key: ROLE_KEYS[j],
              weights: [wA, wB],
              fixedComp: true,
              overrides: null,
            });
          } else {
            pushTask({
              suite: 'unit_matrix',
              commanders: [null, null],
              terrain,
              left_key: ROLE_KEYS[i],
              right_key: ROLE_KEYS[j],
              weights: [wA, wB],
              fixedComp: true,
              overrides: null,
            });
            pushTask({
              suite: 'unit_matrix',
              commanders: [null, null],
              terrain,
              left_key: ROLE_KEYS[j],
              right_key: ROLE_KEYS[i],
              weights: [wB, wA],
              fixedComp: true,
              overrides: null,
            });
          }
        }
      }
    }

    const synRounds = [
      ['flat', 'rolling'],
      ['hills', 'valley'],
      ['basin', 'plateau'],
    ];
    for (const [t1, t2] of synRounds) {
      for (let i = 0; i < SYNERGY_PAIRS.length; i++) {
        for (let j = i + 1; j < SYNERGY_PAIRS.length; j++) {
          const a = SYNERGY_PAIRS[i];
          const b = SYNERGY_PAIRS[j];
          pushTask({
            suite: 'unit_matrix',
            commanders: [null, null],
            terrain: t1,
            left_key: a.key,
            right_key: b.key,
            weights: [a.weights, b.weights],
            fixedComp: true,
            overrides: null,
          });
          pushTask({
            suite: 'unit_matrix',
            commanders: [null, null],
            terrain: t2,
            left_key: b.key,
            right_key: a.key,
            weights: [b.weights, a.weights],
            fixedComp: true,
            overrides: null,
          });
        }
      }
    }
  }

  // Suite 2: economy_tempo (180 games: 30 pairs x 6 terrains)
  if (suites.includes('economy_tempo')) {
    const s2Terrains = ['flat', 'rolling', 'hills', 'valley', 'basin', 'plateau'];
    for (let i = 0; i < COMPOSITIONS.length; i++) {
      for (let j = 0; j < COMPOSITIONS.length; j++) {
        if (i === j) continue;
        const a = COMPOSITIONS[i];
        const b = COMPOSITIONS[j];
        for (const terrain of s2Terrains) {
          const scenario = options.pairedEconomy ? {
            weather: WeatherKind.Clear,
            seed: hashSeed(`paired:economy_tempo:${COMPOSITIONS[Math.min(i, j)].key}:${COMPOSITIONS[Math.max(i, j)].key}:${terrain}`),
          } : {};
          pushTask({
            suite: 'economy_tempo',
            commanders: [null, null],
            terrain,
            left_key: a.key,
            right_key: b.key,
            weights: [reworkConfig?.economyWeights?.[a.key] ?? a.weights, reworkConfig?.economyWeights?.[b.key] ?? b.weights],
            fixedComp: true,
            overrides: null,
            ...scenario,
          });
        }
      }
    }
  }

  // Suite 3: sensitivity (default 1680 games: 70 probes x 24 games)
  if (suites.includes('sensitivity')) {
    const balanced = COMPOSITIONS.find((c) => c.key === 'balanced').weights;
    const rawGames = Math.max(2, Math.min(40, Math.round(Number(options.sensitivityGamesPerProbe) || 24)));
    const gamesPerProbe = rawGames % 2 === 0 ? rawGames : rawGames + 1;
    const pairs = gamesPerProbe / 2;
    const s3Terrains = ['flat', 'rolling', 'hills', 'valley', 'basin', 'plateau'];

    for (let role = 0; role < ROLE_KEYS.length; role++) {
      for (const probe of SENSITIVITY_PROBES) {
        const key = `${ROLE_KEYS[role]}:${probe.label}`;
        const ov = {};
        if (probe.mult !== undefined) {
          ov[role] = { [`${probe.attr}Mult`]: probe.mult };
        } else if (probe.delta !== undefined) {
          ov[role] = { [`${probe.attr}Delta`]: probe.delta };
        }
        for (let p = 0; p < pairs; p++) {
          const terrain = s3Terrains[p % s3Terrains.length];
          pushTask({
            suite: 'sensitivity',
            commanders: [null, null],
            terrain,
            left_key: key,
            right_key: 'baseline',
            weights: [balanced, balanced],
            fixedComp: true,
            overrides: [ov, null],
          });
          pushTask({
            suite: 'sensitivity',
            commanders: [null, null],
            terrain,
            left_key: 'baseline',
            right_key: key,
            weights: [balanced, balanced],
            fixedComp: true,
            overrides: [null, ov],
          });
        }
      }
    }
  }

  // Suite 4: commander_skills (288 games: 24 commanders x 2 modes [passive, full] x 3 terrains x 2 sides)
  if (suites.includes('commander_skills')) {
    const balanced = COMPOSITIONS.find((c) => c.key === 'balanced').weights;
    const ids = COMMANDERS.map((c) => c.id);
    const skillTerrains = ['flat', 'rolling', 'hills'];
    for (const cid of ids) {
      if (focusCommander && cid !== focusCommander) continue;
      for (const terrain of skillTerrains) {
        // Passive only (active skill disabled)
        pushTask({
          suite: 'commander_skills',
          commanders: [cid, null],
          terrain,
          left_key: `${cid}:passive`,
          right_key: 'baseline',
          weights: [balanced, balanced],
          fixedComp: true,
          overrides: null,
          disableActiveSkill: [true, false],
          boss: 'off',
        });
        pushTask({
          suite: 'commander_skills',
          commanders: [null, cid],
          terrain,
          left_key: 'baseline',
          right_key: `${cid}:passive`,
          weights: [balanced, balanced],
          fixedComp: true,
          overrides: null,
          disableActiveSkill: [false, true],
          boss: 'off',
        });
        // Full (passive + active)
        pushTask({
          suite: 'commander_skills',
          commanders: [cid, null],
          terrain,
          left_key: `${cid}:full`,
          right_key: 'baseline',
          weights: [balanced, balanced],
          fixedComp: true,
          overrides: null,
          disableActiveSkill: [false, false],
          boss: 'off',
        });
        pushTask({
          suite: 'commander_skills',
          commanders: [null, cid],
          terrain,
          left_key: 'baseline',
          right_key: `${cid}:full`,
          weights: [balanced, balanced],
          fixedComp: true,
          overrides: null,
          disableActiveSkill: [false, false],
          boss: 'off',
        });
      }
    }
  }

  // Suite 5: commander_rr (always generated last; split by round commander_rr_r1..rN; covers all 19 terrains & 6 weathers)
  if (suites.includes('commander_rr')) {
    const ids = COMMANDERS.map((c) => c.id);
    const allTerrains = ['flat', ...terrains];
    const rounds = Math.max(1, Math.min(25, Math.round(Number(options.commanderRounds) || 10)));
    const paired = options.pairedCommanderRounds === true;
    const pushCommanderMatch = (suite, left, right, scenario) => {
      pushTask({
        suite,
        commanders: [left, right],
        left_key: left,
        right_key: right,
        weights: null,
        fixedComp: false,
        overrides: null,
        ...(options.recordFormationOrders ? { recordFormationOrders: true } : {}),
        ...scenario,
      });
    };
    if (options.targetedCommanderSchedule) {
      const weatherSet = [WeatherKind.Clear, WeatherKind.Storm, WeatherKind.Tornado];
      const terrainSet = ['flat', 'rolling', 'valley'];
      const pairs = options.counterplaySchedule
        ? TARGETED_COMMANDER_PAIRS.filter(([left, right]) =>
          (left === 'brokk' && (right === 'huoqu' || right === 'tesla')) || (left === 'tesla' && right === 'draco'))
        : TARGETED_COMMANDER_PAIRS;
      for (const [weatherIndex, weather] of weatherSet.entries()) {
        for (const [terrainIndex, terrain] of terrainSet.entries()) {
          const suite = `commander_rr_r${weatherIndex * terrainSet.length + terrainIndex + 1}`;
          for (const [left, right] of pairs) {
            for (const boss of ['off', 'on']) {
              const seed = hashSeed(`targeted:${left}:${right}:${terrain}:${weather}:${boss}`);
              const scenario = { weather, terrain, boss, roundNum: 3, seed, targetedSchedule: true };
              pushCommanderMatch(suite, left, right, scenario);
              pushCommanderMatch(suite, right, left, scenario);
            }
          }
        }
      }
      return tasks;
    }
    let pairIdx = 0;
    for (let r = 0; r < rounds; r++) {
      const roundSuite = `commander_rr_r${r + 1}`;
      if (paired) pairIdx = 0;
      for (let i = 0; i < ids.length; i++) {
        for (let j = paired ? i + 1 : 0; j < ids.length; j++) {
          if (i === j) continue;
          const left = ids[i];
          const right = ids[j];
          if (focusCommander && left !== focusCommander && right !== focusCommander) continue;
          const terrain = allTerrains[(pairIdx + r * 5) % allTerrains.length];
          const weather = WEATHER_KINDS[(pairIdx + r) % WEATHER_KINDS.length];
          // In paired mode each block of six rounds covers all weather; rotate Boss across those blocks.
          const bossIndex = paired ? pairIdx + Math.floor(r / WEATHER_KINDS.length) : pairIdx;
          const boss = bossMode === 'on' || (bossMode === 'auto' && bossIndex % 3 === 2) ? 'on' : 'off';
          pairIdx++;
          const scenario = { terrain, weather, boss, roundNum: boss === 'on' ? 3 : 1 };
          if (paired) scenario.seed = hashSeed(`paired:${r}:${left}:${right}:${terrain}:${weather}:${boss}`);
          pushCommanderMatch(roundSuite, left, right, scenario);
          if (paired) pushCommanderMatch(roundSuite, right, left, scenario);
        }
      }
    }
  }

  return tasks;
}
