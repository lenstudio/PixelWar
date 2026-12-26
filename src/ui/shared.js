import {
  ArrowKind,
  ELEMENTAL_TERRAIN_META,
  getRoleMasteryProgress,
  MagicElement,
  Posture,
  ROLE_MASTERY_COLORS,
  ROLE_META,
  Role,
  WeatherKind,
} from '../constants.js';
import { createIcon, ROLE_ICONS, STRATEGY_ICONS } from '../icons.js';
import { COMMANDERS, renderCommanderAvatarSvg, renderCommanderEmblemSvg } from '../commanders.js';

export const COMMANDER_BY_ID = new Map(COMMANDERS.map((c) => [c.id, c]));

export const LOCK_PASSIVE_ICON = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect x="5" y="2" width="6" height="2" fill="currentColor"/><rect x="4" y="4" width="2" height="3" fill="currentColor"/><rect x="10" y="4" width="2" height="3" fill="currentColor"/><rect x="3" y="7" width="10" height="7" fill="currentColor"/><rect x="4" y="8" width="8" height="5" fill="#0f172a" opacity="0.35"/><rect x="7" y="9" width="2" height="2" fill="#fff"/><rect x="7" y="11" width="2" height="2" fill="#fde047"/></svg>`;

export const SKILL_STAR_ICON = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect x="7" y="1" width="2" height="14" fill="currentColor"/><rect x="1" y="7" width="14" height="2" fill="currentColor"/><rect x="4" y="4" width="8" height="8" fill="currentColor"/><rect x="6" y="6" width="4" height="4" fill="#fff"/></svg>`;

export const UNIT_SOUL_ICON = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M5 1h6v2h2v2h1v6h-2v2h-2v2H8v-2H6v-2H3V5h1V3h1z"/><path fill="#24364b" d="M6 5h2v3H6zm4 0h2v3h-2z"/><path fill="#fff" opacity=".7" d="M5 3h5v1H5zm0 6h2v1H5z"/></svg>`;

export const SF_STAT_DEFS = [
  ['offense', '进攻'],
  ['defense', '防御'],
  ['tempo', '节奏'],
  ['control', '控场'],
  ['chaos', '变数'],
];

export const ROLE_BADGES = [
  { role: Role.Shield, label: '盾', title: '盾兵', cls: 'shield' },
  { role: Role.Infantry, label: '步', title: '步兵', cls: 'infantry' },
  { role: Role.Cavalry, label: '骑', title: '骑兵', cls: 'cavalry' },
  { role: Role.Bow, label: '弓', title: '弓手', cls: 'bow' },
  { role: Role.Mage, label: '术', title: '术士', cls: 'mage' },
  { role: Role.Priest, label: '牧', title: '牧师', cls: 'priest' },
  { role: Role.DragonRider, label: '龙', title: '龙骑', cls: 'dragon' },
];

export const ROLE_BADGE_BY_ROLE = new Map(ROLE_BADGES.map((b) => [b.role, b]));

export const ROLE_MASTERY_FULL_NAMES = Object.freeze({
  [Role.Shield]: '盾兵',
  [Role.Cavalry]: '骑兵',
  [Role.Bow]: '弓兵',
  [Role.Mage]: '术士',
  [Role.DragonRider]: '龙骑士',
  [Role.Infantry]: '步兵',
  [Role.Priest]: '牧师',
});

export function getRoleMasteryFullName(role) {
  const id = Number(role);
  return ROLE_MASTERY_FULL_NAMES[id] || ROLE_BADGE_BY_ROLE.get(id)?.title || ROLE_META[id]?.nameZh || '兵种';
}

export const WEATHER_LABELS = {
  [WeatherKind.Clear]: { text: '晴朗', cls: 'clear', title: '点击切换天气 (Shift+T)' },
  [WeatherKind.Rain]: { text: '阵雨', cls: 'rain', title: '点击切换天气 (Shift+T) · 削弱龙骑伤害' },
  [WeatherKind.Storm]: { text: '雷暴 · 连锁落雷', cls: 'storm', title: '点击切换天气 (Shift+T) · 随机落雷，触电会波及附近单位' },
  [WeatherKind.MeteorShower]: { text: '陨石雨 · 爆炸', cls: 'meteor', title: '点击切换天气 (Shift+T) · 随机陨石爆炸' },
  [WeatherKind.Snow]: { text: '大雪 · 降攻速', cls: 'snow', title: '点击切换天气 (Shift+T) · 降低双方攻击速度' },
  [WeatherKind.Tornado]: { text: '龙卷风 · 旋涡', cls: 'tornado', title: '点击切换天气 (Shift+T) · 随机龙卷范围伤害' },
  [WeatherKind.Dragon]: { text: '巨龙来袭', cls: 'dragon', title: '点击切换天气 (Shift+T) · 巨龙加入战场' },
  [WeatherKind.Earthquake]: { text: '地动山摇 · 地形起伏', cls: 'earthquake', title: '点击切换天气 (Shift+T) · 持续时间内地形不断随机升降变化' },
};

export const CAMERA_PRESETS = [
  { id: 'overview', key: 'Alt+1', label: '全景', title: '固定全景俯瞰' },
  { id: 'left', key: 'Alt+2', label: '左席', title: '蓝方侧翼固定视角' },
  { id: 'right', key: 'Alt+3', label: '右席', title: '红方侧翼固定视角' },
  { id: 'cinematic', key: 'Alt+4', label: '电影', title: '经典低位缓摇视角' },
  { id: 'smart', key: 'Alt+5', label: '智能·巡航', title: '高空大局巡航：视野开阔、慢速平滑巡航，兼顾全局与战线推进' },
  { id: 'smart_broadcast', key: 'Alt+6', label: '智能·直播', title: '赛事直播多机位：主看台/边线轨道/高空飞猫/城门机位，定机稳摇 + 导播切镜' },
  { id: 'smart_steady', key: 'Alt+7', label: '智能·稳健', title: '极稳大局跟拍：不硬切、极低晃动，高空平稳跟随交战前沿' },
  { id: 'smart_cinema', key: 'Alt+8', label: '智能·电影', title: '宏观电影运镜：慢速高空推摇与侧翼纵深镜头，偶尔拉近特写' },
];

export const SPEEDS = [1, 2, 4];

export const QUALITY_PRESETS = [
  { id: 'auto', label: '自动', title: '帧率优先，自动调节画质' },
  { id: 'high', label: '高', title: '高分辨率与完整阴影、粒子、场景细节' },
  { id: 'medium', label: '中', title: '平衡画质与流畅度，适中阴影与特效' },
  { id: 'low', label: '低', title: '平板/轻负载流畅优先，关闭阴影与装饰特效' },
];

export const VIEW_DISTANCE_PRESETS = [
  { id: 'high', label: '高', title: '显示全部场景、小镇、前景森林与远景彩蛋' },
  { id: 'medium', label: '中', title: '仅保留纯竞技场围合（主堡、城墙、护城河与观众）' },
  { id: 'low', label: '低', title: '极简视野：仅显示主战场、大屏幕支架与淡雾托底' },
];

export const RECRUIT_HOTKEYS = ['A', 'S', 'D', 'F', 'G', 'H', 'J'];

export const STRATEGY_HOTKEYS = [
  '1', '2', '3', '4', '5', '6', '7', '8', '9',
  'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P',
  'K', 'L', 'N', ',', '.',
];

export const ARROW_ELEMENTS = [
  { id: -1, label: '混合', cls: '' },
  { id: ArrowKind.Fire, label: '火箭', cls: 'elem-fire', effect: '提高直接伤害并灼烧敌军' },
  { id: ArrowKind.Ice, label: '冰箭', cls: 'elem-ice', effect: '冻结 3 秒，解冻后移速降低 50%，持续 3 秒' },
  { id: ArrowKind.Thunder, label: '雷箭', cls: 'elem-thunder', effect: '连锁伤害波及附近敌军' },
  { id: ArrowKind.Earth, label: '土箭', cls: 'elem-earth', effect: '命中使目标攻速降低 35%' },
  { id: ArrowKind.Poison, label: '毒箭', cls: 'elem-poison', effect: '命中施加持续中毒' },
  { id: ArrowKind.Wind, label: '风箭', cls: 'elem-wind', effect: '命中击退单个地面敌军' },
];

export const MAGIC_ELEMENTS = [
  { id: -1, label: '混合', cls: '' },
  { id: MagicElement.Fire, label: '火高伤', cls: 'elem-fire' },
  { id: MagicElement.Poison, label: '毒持续', cls: 'elem-poison' },
  { id: MagicElement.Ice, label: '冰冻结', cls: 'elem-ice', effect: '冻结 3 秒，解冻后移速降低 50%，持续 3 秒' },
  { id: MagicElement.Thunder, label: '雷连锁', cls: 'elem-thunder' },
  { id: MagicElement.Earth, label: '土降攻速', cls: 'elem-earth', effect: '命中使敌军攻速降低 35%；土系法师仍可筑掩体墙' },
  { id: MagicElement.Wind, label: '风击退', cls: 'elem-wind' },
];

export const ORDER_OPTIONS = [
  ['auto', '自动'], ['attack', '进攻'], ['defend', '防御'], ['focus', '集火'], ['retreat', '撤退'],
];

export const ROLE_ORDER_OPTIONS = [
  [Posture.Attack, '前进'], [Posture.Guard, '待机'], [Posture.Retreat, '后撤'],
];

export const ROLE_ORDER_LABELS = Object.fromEntries(ROLE_ORDER_OPTIONS);

export const STAT_FIELDS = [['kills', '击杀'], ['damage', '伤害'], ['healing', '治疗'], ['strategies', '谋略']];

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function setText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

export function setWidth(node, percent) {
  const width = `${Math.round(percent * 10) / 10}%`;
  if (node.style.width !== width) node.style.width = width;
}

export function setTitle(node, text) {
  if (node.title !== text) node.title = text;
}

export function setClassName(node, value) {
  if (node.className !== value) node.className = value;
}

export function setDisabled(node, disabled) {
  if (node.disabled !== disabled) node.disabled = disabled;
}

export function setValue(node, value) {
  value = String(value);
  if (node.value !== value && document.activeElement !== node) node.value = value;
}

export function makeSelect(label, options) {
  const select = el('select', 'settings-select');
  select.setAttribute('aria-label', label);
  for (const [value, name] of options) {
    const option = el('option', '', name);
    option.value = value;
    select.appendChild(option);
  }
  return select;
}

export function settingField(label, input) {
  const row = el('label', 'settings-field');
  row.append(el('span', '', label), input);
  return row;
}

export function makeBtn(label, kbd, extraClass, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `hud-btn${extraClass ? ` ${extraClass}` : ''}`;
  btn.appendChild(document.createTextNode(label));
  if (kbd) {
    btn.appendChild(el('span', 'kbd', kbd));
  }
  btn.addEventListener('click', onClick);
  return btn;
}

export function makeOverlayStat(label, value, iconSvg) {
  const root = el('div', 'overlay-stat');
  const k = el('div', 'k');
  if (iconSvg) k.appendChild(createIcon(iconSvg, 'mc-icon overlay-stat-icon'));
  k.appendChild(document.createTextNode(label));
  const v = el('div', 'v', value);
  root.append(k, v);
  return { root, val: v };
}

export function makeBattleStats() {
  const root = el('div', 'battle-stats');
  const table = el('table', 'battle-stats-table');
  const header = el('tr');
  for (const name of ['战报', ...STAT_FIELDS.map(([, label]) => label)]) header.appendChild(el('th', '', name));
  const head = el('thead');
  head.appendChild(header);
  const body = el('tbody');
  const sides = ['左席统帅', '右席统帅'].map((name, index) => {
    const row = el('tr', index === 0 ? 'blue-stat' : 'red-stat');
    const heading = el('th', '', name);
    row.appendChild(heading);
    const cells = STAT_FIELDS.map(() => el('td', '', '0'));
    row.append(...cells);
    body.appendChild(row);
    return { heading, cells };
  });
  table.append(head, body);
  root.appendChild(table);
  return { root, sides };
}

export function updateBattleStats(stats, sim) {
  if (!stats || !sim.roundStats) return;
  for (let side = 0; side < 2; side++) {
    const { heading, cells } = stats.sides[side];
    setText(heading, sim.commanderNames?.[side] ?? sim.getCommanderName(side));
    for (let i = 0; i < STAT_FIELDS.length; i++) {
      setText(cells[i], String(Math.round(sim.roundStats[side]?.[STAT_FIELDS[i][0]] || 0)));
    }
  }
}

export function pickRandomOther(excludeA, excludeB) {
  const pool = COMMANDERS.filter((c) => c.id !== excludeA && c.id !== excludeB);
  const list = pool.length ? pool : COMMANDERS;
  return list[Math.floor(Math.random() * list.length)]?.id || COMMANDERS[0]?.id;
}

export function buildStrategyTooltip() {
  const strategyTooltip = el('div', 'strategy-tooltip hidden');
  const ttHeader = el('div', 'strategy-tooltip-header');
  const ttTitleWrap = el('span', 'strategy-tooltip-title-wrap');
  const ttIcon = createIcon('', 'mc-icon strategy-tooltip-icon');
  const ttName = el('span', 'strategy-tooltip-name', '');
  ttTitleWrap.append(ttIcon, ttName);
  const ttCost = el('span', 'strategy-tooltip-cost', '');
  ttHeader.append(ttTitleWrap, ttCost);
  const ttEn = el('div', 'strategy-tooltip-en', '');
  const ttDesc = el('div', 'strategy-tooltip-desc', '');
  const ttMeta = el('div', 'strategy-tooltip-meta', '');
  strategyTooltip.append(ttHeader, ttEn, ttDesc, ttMeta);
  return { strategyTooltip, ttIcon, ttName, ttCost, ttEn, ttDesc, ttMeta };
}

export function positionFloatingTooltip(strategyTooltip, anchorEl, preferBelow = false) {
  if (!strategyTooltip || !anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const tipWidth = strategyTooltip.offsetWidth || 260;
  const tipHeight = strategyTooltip.offsetHeight || 110;
  const center = rect.left + rect.width / 2;
  const left = Math.max(8, Math.min(window.innerWidth - tipWidth - 8, center - tipWidth / 2));
  let top;
  if (preferBelow) {
    top = rect.bottom + 8;
    if (top + tipHeight > window.innerHeight - 8) top = Math.max(8, rect.top - tipHeight - 8);
  } else {
    top = rect.top - tipHeight - 8;
    if (top < 8) top = Math.min(window.innerHeight - tipHeight - 8, rect.bottom + 8);
  }
  strategyTooltip.style.left = `${Math.round(left)}px`;
  strategyTooltip.style.top = `${Math.round(top)}px`;
}

export function hideStrategyTooltip(strategyTooltip) {
  strategyTooltip?.classList.add('hidden');
}

export function getSafeRoleMasteryStatus(sim, side, role) {
  const fromSim = sim?.getRoleMasteryStatus?.(side, role);
  if (fromSim && typeof fromSim === 'object') return fromSim;
  const produced = Number(sim?.roleProduced?.[side]?.[role] ?? 0) || 0;
  return { side, ...getRoleMasteryProgress(role, produced) };
}

export function showStrategyTooltip(refs, meta, cardEl) {
  const { strategyTooltip, ttIcon, ttName, ttCost, ttEn, ttDesc, ttMeta } = refs;
  if (!strategyTooltip) return;
  strategyTooltip.style.removeProperty('--cmd-color');
  strategyTooltip.style.removeProperty('--mastery-color');
  strategyTooltip.classList.remove('is-commander-tip', 'is-mastery-tip', 'is-side-left', 'is-side-right');
  if (ttIcon) ttIcon.innerHTML = STRATEGY_ICONS[meta.id] || '';
  setText(ttName, `#${meta.id + 1} ${meta.nameZh}`);
  setText(ttCost, `◆${meta.cost}`);
  setText(ttEn, '');
  setText(ttDesc, meta.desc || '');
  setText(ttMeta, meta.duration ? `持续时间: ${meta.duration}秒` : '即时生效');
  strategyTooltip.classList.remove('hidden');
  positionFloatingTooltip(strategyTooltip, cardEl, false);
}

export function formatMasteryReward(rewardSp, buffSeconds) {
  const parts = [];
  const sp = Number(rewardSp) || 0;
  const buff = Number(buffSeconds) || 0;
  if (sp > 0) parts.push(`+${sp} 谋略点`);
  if (buff > 0) parts.push(`${buff}s 攻速强化`);
  return parts.join(' · ');
}

export function showRoleMasteryTooltip(refs, side, role, sim, anchorEl, preferBelow = false) {
  const { strategyTooltip, ttIcon, ttName, ttCost, ttEn, ttDesc, ttMeta } = refs;
  if (!strategyTooltip || !anchorEl) return;
  const status = getSafeRoleMasteryStatus(sim, side, role);
  const roleName = getRoleMasteryFullName(role);
  const sideLabel = side === 0 ? '蓝方' : '红方';
  const color = status.level === 2 && side === 1
    ? '#fb7185'
    : (ROLE_MASTERY_COLORS[status.level] || '#94a3b8');

  strategyTooltip.style.removeProperty('--cmd-color');
  strategyTooltip.style.setProperty('--mastery-color', color);
  strategyTooltip.classList.remove('is-commander-tip');
  strategyTooltip.classList.add('is-mastery-tip');
  strategyTooltip.classList.toggle('is-side-left', side === 0);
  strategyTooltip.classList.toggle('is-side-right', side === 1);

  if (ttIcon) ttIcon.innerHTML = ROLE_ICONS[role] || '';
  setText(ttName, `${roleName} · Lv.${status.level} ${status.title}`);
  setText(ttCost, status.isMax ? `${sideLabel} · MAX` : `${sideLabel} · ${status.produced}/${status.nextThreshold}`);
  setText(
    ttEn,
    status.isMax
      ? `已满级（本回合累计生产 ${status.produced} 名）`
      : `已生产 ${status.produced} / ${status.nextThreshold}（还差 ${status.remaining} 名晋升 Lv.${status.level + 1}）`,
  );
  const descLines = [`当前加成：${status.bonus?.summaryZh || '基础属性'}`];
  if (status.bonus?.capstoneZh) {
    descLines.push(`精英技：${status.bonus.capstoneZh}`);
  }
  if (!status.isMax && status.nextBonus?.summaryZh) {
    const nextLv = status.level + 1;
    descLines.push(`Lv.${nextLv} 预览：${status.nextBonus.summaryZh}`);
    const rewardText = formatMasteryReward(status.nextBonus?.rewardSp, status.nextBonus?.buffSeconds);
    if (rewardText) descLines.push(`晋升奖励：${rewardText}`);
    if (status.nextBonus?.capstoneZh) descLines.push(`解锁精英技：${status.nextBonus.capstoneZh}`);
  }
  setText(ttDesc, descLines.join('\n'));
  setText(ttMeta, '每回合独立累积，与军团升级乘算叠加（不含驻军与召唤）');
  strategyTooltip.classList.remove('hidden');
  positionFloatingTooltip(strategyTooltip, anchorEl, preferBelow);
}

export function showCommanderProfileTooltip(refs, cmd, anchorEl) {
  const { strategyTooltip, ttIcon, ttName, ttCost, ttEn, ttDesc, ttMeta } = refs;
  strategyTooltip.style.removeProperty('--mastery-color');
  strategyTooltip.style.setProperty('--cmd-color', cmd.color || '#facc15');
  strategyTooltip.classList.remove('is-mastery-tip', 'is-side-left', 'is-side-right');
  strategyTooltip.classList.add('is-commander-tip');
  ttIcon.innerHTML = renderCommanderEmblemSvg(cmd);
  setText(ttName, cmd.fullName);
  setText(ttCost, cmd.specialtyLabel);
  setText(ttEn, cmd.affinity?.weaponName || '');
  setText(ttDesc, cmd.bio || '');
  const weaponBonus = cmd.affinity?.weaponBonus || '';
  setText(ttMeta, `${weaponBonus}${weaponBonus ? ' · ' : ''}点击查看完整统帅档案`);
  strategyTooltip.classList.remove('hidden');
  positionFloatingTooltip(strategyTooltip, anchorEl, true);
}

export function showCommanderFormationTooltip(refs, cmd, form, hud, anchorEl) {
  const { strategyTooltip, ttIcon, ttName, ttCost, ttEn, ttDesc, ttMeta } = refs;
  if (!strategyTooltip || !form) return;
  strategyTooltip.style.removeProperty('--mastery-color');
  strategyTooltip.style.setProperty('--cmd-color', cmd?.color || '#facc15');
  strategyTooltip.classList.remove('is-mastery-tip', 'is-side-left', 'is-side-right');
  strategyTooltip.classList.add('is-commander-tip');
  if (ttIcon) ttIcon.innerHTML = cmd ? renderCommanderEmblemSvg(cmd) : '';
  setText(ttName, `🚩 ${form.nameZh}`);
  setText(ttCost, form.nameEn || '阵法');
  setText(ttEn, hud?.tacticLabel ? `当前战术：${hud.tacticLabel}` : `${cmd?.fullName || ''} · 默认阵法`);
  setText(ttDesc, form.desc || '');
  setText(
    ttMeta,
    cmd?.id === 'zero'
      ? '零可根据侦测到的敌军主力兵种动态切换 6 种克制阵法'
      : '阵法在行军与布阵阶段自动生效，手动下达军令时以手动优先'
  );
  strategyTooltip.classList.remove('hidden');
  positionFloatingTooltip(strategyTooltip, anchorEl, true);
}

export function showCommanderPassiveTooltip(refs, cmd, hud, anchorEl) {
  const { strategyTooltip, ttIcon, ttName, ttCost, ttEn, ttDesc, ttMeta } = refs;
  if (!strategyTooltip || !cmd) return;
  strategyTooltip.style.removeProperty('--mastery-color');
  strategyTooltip.style.setProperty('--cmd-color', cmd.color || '#facc15');
  strategyTooltip.classList.remove('is-mastery-tip', 'is-side-left', 'is-side-right');
  strategyTooltip.classList.add('is-commander-tip');
  if (ttIcon) ttIcon.innerHTML = renderCommanderEmblemSvg(cmd);
  setText(ttName, `🔒 ${cmd.passiveSkill?.name || '锁定技'}`);
  setText(ttCost, hud?.passiveStatus && hud.passiveStatus !== cmd.passiveSkill?.name ? hud.passiveStatus : (cmd.passiveSkill?.tag || '常驻'));
  setText(ttEn, `${cmd.fullName} · ${cmd.specialtyLabel} · ${cmd.affinity?.weaponName || ''}`);
  const spec = cmd.specialization;
  const terrain = ELEMENTAL_TERRAIN_META[cmd.startingTerrain];
  const descLines = [
    cmd.passiveSkill?.effect || '',
    terrain ? `开局地形：${terrain.name} · ${terrain.effect}` : '',
    cmd.affinity?.weaponBonus ? `武器联动：${cmd.affinity.weaponBonus}` : '',
  ].filter(Boolean);
  setText(ttDesc, descLines.join('\n'));
  const metaLines = spec
    ? `核心：${spec.core} · 联动：${spec.synergy} · 代价：${spec.tradeoff}`
    : '';
  setText(ttMeta, metaLines);
  strategyTooltip.classList.remove('hidden');
  positionFloatingTooltip(strategyTooltip, anchorEl, true);
}

export function showCommanderSkillTooltip(refs, cmd, status, anchorEl, inspect = false) {
  const { strategyTooltip, ttIcon, ttName, ttCost, ttEn, ttDesc, ttMeta } = refs;
  if (!strategyTooltip || !cmd) return;
  strategyTooltip.style.removeProperty('--mastery-color');
  strategyTooltip.style.setProperty('--cmd-color', cmd.color || '#facc15');
  strategyTooltip.classList.remove('is-mastery-tip', 'is-side-left', 'is-side-right');
  strategyTooltip.classList.add('is-commander-tip');
  if (ttIcon) ttIcon.innerHTML = renderCommanderAvatarSvg(cmd);
  setText(ttName, `★ ${cmd.commanderSkill?.name || '统帅技'}`);
  setText(ttCost, cmd.commanderSkill?.cooldown || '快捷键 B');
  setText(ttEn, `${cmd.fullName} · 个人统帅技${inspect ? '' : ' (快捷键 B)'}`);
  const descLines = [
    cmd.commanderSkill?.effect || '',
    cmd.affinity?.weaponBonus ? `武器联动：${cmd.affinity.weaponBonus}` : '',
  ].filter(Boolean);
  setText(ttDesc, descLines.join('\n'));
  const stateText = status?.active
    ? `生效中 · 剩余 ${Number(status.activeRemaining || 0).toFixed(1)}s`
    : (status?.cooldown || 0) > 0.05
      ? `冷却中 · 剩余 ${Number(status.cooldown).toFixed(1)}s`
      : status?.ready
        ? (inspect ? '已就绪' : '已就绪 · 点击卡片或按 B 释放')
        : (status?.disabledReason || '暂不可用');
  setText(ttMeta, stateText);
  strategyTooltip.classList.remove('hidden');
  positionFloatingTooltip(strategyTooltip, anchorEl, inspect);
}

export function bindCommanderHudTooltip(button, showTip, getTooltip, hideTip) {
  button.addEventListener('mouseenter', showTip);
  button.addEventListener('mouseleave', hideTip);
  button.addEventListener('focus', showTip);
  button.addEventListener('blur', hideTip);
  button.addEventListener('click', () => {
    button.focus({ preventScroll: true });
    showTip();
  });
  button.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || getTooltip().classList.contains('hidden')) return;
    event.stopPropagation();
    hideTip();
  });
}

export function pulseNode(reduceMotion, node, color, scale = 1) {
  if (reduceMotion.matches || !node.animate) return;
  node.animate([
    { transform: `scale(${scale})`, boxShadow: `inset 0 0 18px ${color}, 0 0 10px ${color}` },
    { transform: 'scale(1)' },
  ], { duration: 420, easing: 'ease-out' });
}
