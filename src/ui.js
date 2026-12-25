import {
  ArrowKind,
  CASTLE_MAX_HP,
  TERRAIN_PROFILES,
  DIFFICULTY_OPTIONS,
  TEAM_SIZE,
  DOCTRINE_META,
  MagicElement,
  ELEMENTAL_TERRAIN_META,
  POOL_CAP,
  Posture,
  POSTURE_META,
  RECRUIT_QUEUE_SIZE,
  Role,
  ROLE_META,
  RunState,
  Strategy,
  STRATEGY_META,
  WeatherKind,
} from './constants.js';
import { createIcon, ROLE_ICONS, STRATEGY_ICONS, UI_ICONS } from './icons.js';
import { COMMANDERS, getFactionById, renderCommanderAvatarSvg, renderCommanderEmblemSvg } from './commanders.js';
import { CommanderAvatarRenderer3D } from './commander-avatars3d.js';
import { getCommanderCastleProfile } from './commander-castles3d.js';
import { COMMANDER_AI_PROFILES, HISTORICAL_FORMATIONS, getCommanderFormation } from './commander-ai.js';

const COMMANDER_BY_ID = new Map(COMMANDERS.map((c) => [c.id, c]));

const LOCK_PASSIVE_ICON = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect x="5" y="2" width="6" height="2" fill="currentColor"/><rect x="4" y="4" width="2" height="3" fill="currentColor"/><rect x="10" y="4" width="2" height="3" fill="currentColor"/><rect x="3" y="7" width="10" height="7" fill="currentColor"/><rect x="4" y="8" width="8" height="5" fill="#0f172a" opacity="0.35"/><rect x="7" y="9" width="2" height="2" fill="#fff"/><rect x="7" y="11" width="2" height="2" fill="#fde047"/></svg>`;

const SKILL_STAR_ICON = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect x="7" y="1" width="2" height="14" fill="currentColor"/><rect x="1" y="7" width="14" height="2" fill="currentColor"/><rect x="4" y="4" width="8" height="8" fill="currentColor"/><rect x="6" y="6" width="4" height="4" fill="#fff"/></svg>`;

const UNIT_SOUL_ICON = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M5 1h6v2h2v2h1v6h-2v2h-2v2H8v-2H6v-2H3V5h1V3h1z"/><path fill="#24364b" d="M6 5h2v3H6zm4 0h2v3h-2z"/><path fill="#fff" opacity=".7" d="M5 3h5v1H5zm0 6h2v1H5z"/></svg>`;

const SF_STAT_DEFS = [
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

const ROLE_BADGE_BY_ROLE = new Map(ROLE_BADGES.map((b) => [b.role, b]));

const WEATHER_LABELS = {
  [WeatherKind.Clear]: { text: '晴朗', cls: 'clear', title: '点击切换天气 (Shift+T)' },
  [WeatherKind.Rain]: { text: '阵雨', cls: 'rain', title: '点击切换天气 (Shift+T) · 削弱龙骑伤害' },
  [WeatherKind.Storm]: { text: '雷暴 · 连锁落雷', cls: 'storm', title: '点击切换天气 (Shift+T) · 随机落雷，触电会波及附近单位' },
  [WeatherKind.MeteorShower]: { text: '陨石雨 · 爆炸', cls: 'meteor', title: '点击切换天气 (Shift+T) · 随机陨石爆炸' },
  [WeatherKind.Snow]: { text: '大雪 · 降攻速', cls: 'snow', title: '点击切换天气 (Shift+T) · 降低双方攻击速度' },
  [WeatherKind.Tornado]: { text: '龙卷风 · 旋涡', cls: 'tornado', title: '点击切换天气 (Shift+T) · 随机龙卷范围伤害' },
  [WeatherKind.Dragon]: { text: '巨龙来袭', cls: 'dragon', title: '点击切换天气 (Shift+T) · 巨龙加入战场' },
  [WeatherKind.Earthquake]: { text: '地动山摇 · 地形起伏', cls: 'earthquake', title: '点击切换天气 (Shift+T) · 持续时间内地形不断随机升降变化' },
};

const CAMERA_PRESETS = [
  { id: 'overview', key: 'Alt+1', label: '全景' },
  { id: 'left', key: 'Alt+2', label: '左席' },
  { id: 'right', key: 'Alt+3', label: '右席' },
  { id: 'cinematic', key: 'Alt+4', label: '电影' },
  { id: 'smart', key: 'Alt+5', label: '智能运镜' },
];

const SPEEDS = [1, 2, 4];

const QUALITY_PRESETS = [
  { id: 'auto', label: '自动', title: '帧率优先，自动调节画质' },
  { id: 'high', label: '高', title: '高分辨率与完整阴影、粒子、场景细节' },
  { id: 'medium', label: '中', title: '平衡画质与流畅度，适中阴影与特效' },
  { id: 'low', label: '低', title: '平板/轻负载流畅优先，关闭阴影与装饰特效' },
];

const VIEW_DISTANCE_PRESETS = [
  { id: 'high', label: '高', title: '显示全部场景、小镇、前景森林与远景彩蛋' },
  { id: 'medium', label: '中', title: '仅保留纯竞技场围合（主堡、城墙、护城河与观众）' },
  { id: 'low', label: '低', title: '极简视野：仅显示主战场、大屏幕支架与淡雾托底' },
];

export const RECRUIT_HOTKEYS = ['A', 'S', 'D', 'F', 'G', 'H', 'J'];

export const STRATEGY_HOTKEYS = [
  '1', '2', '3', '4', '5', '6', '7', '8', '9',
  'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P',
  'K', 'L', 'N',
];

const ARROW_ELEMENTS = [
  { id: -1, label: '混合', cls: '' },
  { id: ArrowKind.Fire, label: '火箭', cls: 'elem-fire', effect: '提高直接伤害并灼烧敌军' },
  { id: ArrowKind.Ice, label: '冰箭', cls: 'elem-ice', effect: '冻结 3 秒，解冻后移速降低 50%，持续 3 秒' },
  { id: ArrowKind.Thunder, label: '雷箭', cls: 'elem-thunder', effect: '连锁伤害波及附近敌军' },
  { id: ArrowKind.Earth, label: '土箭', cls: 'elem-earth', effect: '命中使目标攻速降低 35%' },
  { id: ArrowKind.Poison, label: '毒箭', cls: 'elem-poison', effect: '命中施加持续中毒' },
  { id: ArrowKind.Wind, label: '风箭', cls: 'elem-wind', effect: '命中击退单个地面敌军' },
];

const MAGIC_ELEMENTS = [
  { id: -1, label: '混合', cls: '' },
  { id: MagicElement.Fire, label: '火高伤', cls: 'elem-fire' },
  { id: MagicElement.Poison, label: '毒持续', cls: 'elem-poison' },
  { id: MagicElement.Ice, label: '冰冻结', cls: 'elem-ice', effect: '冻结 3 秒，解冻后移速降低 50%，持续 3 秒' },
  { id: MagicElement.Thunder, label: '雷连锁', cls: 'elem-thunder' },
  { id: MagicElement.Earth, label: '土降攻速', cls: 'elem-earth', effect: '命中使敌军攻速降低 35%；土系法师仍可筑掩体墙' },
  { id: MagicElement.Wind, label: '风击退', cls: 'elem-wind' },
];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

function setWidth(node, percent) {
  const width = `${Math.round(percent * 10) / 10}%`;
  if (node.style.width !== width) node.style.width = width;
}

function setTitle(node, text) {
  if (node.title !== text) node.title = text;
}

function setClassName(node, value) {
  if (node.className !== value) node.className = value;
}

function setDisabled(node, disabled) {
  if (node.disabled !== disabled) node.disabled = disabled;
}

function setValue(node, value) {
  value = String(value);
  if (node.value !== value && document.activeElement !== node) node.value = value;
}

function makeSelect(label, options) {
  const select = el('select', 'settings-select');
  select.setAttribute('aria-label', label);
  for (const [value, name] of options) {
    const option = el('option', '', name);
    option.value = value;
    select.appendChild(option);
  }
  return select;
}

function settingField(label, input) {
  const row = el('label', 'settings-field');
  row.append(el('span', '', label), input);
  return row;
}

const ORDER_OPTIONS = [
  ['auto', '自动'], ['attack', '进攻'], ['defend', '防御'], ['focus', '集火'], ['retreat', '撤退'],
];
const ROLE_ORDER_OPTIONS = [
  [Posture.Attack, '前进'], [Posture.Guard, '待机'], [Posture.Retreat, '后撤'],
];
const ROLE_ORDER_LABELS = Object.fromEntries(ROLE_ORDER_OPTIONS);
const STAT_FIELDS = [['kills', '击杀'], ['damage', '伤害'], ['healing', '治疗'], ['strategies', '谋略']];

export class GameUI {
  constructor(containerEl, handlers = {}) {
    this.container = containerEl;
    this.handlers = handlers;

    this.refs = {};
    this._titleVisible = true;
    this._autoAi = true;
    this.strategyCards = [];
    this.recruitCards = [];
    this.trainingQueueSlots = [];
    this.waitingQueueSlots = [];
    this.speedButtons = new Map();
    this.cameraButtons = new Map();
    this.qualityButtons = new Map();
    this.viewDistanceButtons = new Map();
    this.arrowElemButtons = new Map();
    this.magicElemButtons = new Map();

    this._lastStateKey = -1;
    this._settingStates = new Map();
    this._noticeTimer = null;
    this._roleCounts = [new Int16Array(7), new Int16Array(7)];
    this._sfPlayerId = COMMANDERS[0]?.id || 'barton';
    this._sfEnemyId = COMMANDERS[1]?.id || 'clara';
    this._sfEnemyAutoRandom = false;
    this._sfActiveSlot = 0;
    this._sfHoverId = null;
    this._sfRosterTiles = new Map();
    this._sfCards = [];
    this._lastCommanderSkillId = '';
    this._lastCommanderSkillStatus = null;
    this._build();
  }

  _build() {
    this.container.innerHTML = '';

    // -------- TOP HUD --------
    const top = el('div', 'hud-top');

    const teams = ['left', 'right'].map(side => this._makeTeamPanel(side));
    this._reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const fpsBadge = el('div', 'hud-fps-badge hidden', 'FPS --');
    fpsBadge.setAttribute('aria-live', 'off');
    // -------- CENTER BANNER --------
    const bannerWrap = el('div', 'hud-banner-wrap');
    const banner = el('div', 'hud-banner', '');
    bannerWrap.appendChild(banner);
    top.append(teams[0].root, teams[1].root, bannerWrap, fpsBadge);

    // -------- BOTTOM DOCK --------
    const bottom = el('div', 'hud-bottom');

    // Primary battle controls, kept visible independently of the tactical drawer.
    const controlsBar = el('div', 'controls-bar battle-console glass-panel hud-interactive');

    const actionsGroup = el('div', 'control-group dock-skills');
    actionsGroup.setAttribute('aria-label', '战场技能');
    this._actionSkills = [];
    const makeAction = (kind, label, kbd, icon, onClick) => {
      const btn = el('button', `hud-btn primary dock-skill skill-${kind}`);
      btn.type = 'button';
      const skillIcon = createIcon(icon, 'mc-icon dock-skill-icon');
      const info = el('span', 'dock-skill-info');
      const name = el('span', 'dock-skill-name', label);
      const status = el('span', 'dock-skill-status', '就绪');
      info.append(name, status);
      btn.append(skillIcon, info, el('span', 'kbd', kbd));
      btn.addEventListener('click', onClick);
      this._actionSkills.push({ kind, btn, label, status, kbd });
      return btn;
    };
    const commanderSkillBtn = makeAction('commanderSkill', '统帅技', 'B', UI_ICONS.strategy, () => this.handlers.onCastCommanderSkill?.());
    commanderSkillBtn.classList.add('dock-skill-commander');
    const volleyBtn = makeAction('volley', '齐射增幅', 'Z', STRATEGY_ICONS[Strategy.StrongBow], () => this.handlers.onVolleyBoost?.());
    const fireRainBtn = makeAction('fireRain', '城堡火雨', 'X', STRATEGY_ICONS[Strategy.FireArrow], () => this.handlers.onCastleFireRain?.());
    const gustBtn = makeAction('gust', '风向突变', 'C', STRATEGY_ICONS[Strategy.Hurricane], () => this.handlers.onGustShift?.());
    const tornadoBtn = makeAction('tornado', '龙卷来袭', 'V', UI_ICONS.tornado, () => this.handlers.onTornado?.());
    const pauseBtn = this._makeBtn('暂停', 'Space', 'dock-pause', () => this.handlers.onTogglePause?.());
    const resetBtn = this._makeBtn('重置', '⇧R', 'dock-reset', () => this.handlers.onReset?.());
    resetBtn.title = '重置当前对局 (Shift+R)';
    actionsGroup.append(commanderSkillBtn, volleyBtn, fireRainBtn, gustBtn, tornadoBtn);

    // Speed buttons
    const speedGroup = el('div', 'control-group dock-speed');
    speedGroup.setAttribute('aria-label', '战斗速度');
    speedGroup.appendChild(el('span', 'group-label', '速度'));
    for (const s of SPEEDS) {
      const btn = this._makeBtn(`${s}x`, null, s === 1 ? 'active' : '', () => this.handlers.onSetSpeed?.(s));
      btn.setAttribute('aria-pressed', String(s === 1));
      this.speedButtons.set(s, btn);
      speedGroup.appendChild(btn);
    }

    // Camera preset buttons
    const camGroup = el('div', 'control-group');
    camGroup.appendChild(el('span', 'group-label', '视角'));
    for (const p of CAMERA_PRESETS) {
      const btn = this._makeBtn(p.label, p.key, p.id === 'smart' ? 'active' : '', () => {
        this.handlers.onCameraPreset?.(p.id);
      });
      this.cameraButtons.set(p.id, btn);
      camGroup.appendChild(btn);
    }

    // Quality preset buttons
    const qualityGroup = el('div', 'control-group');
    qualityGroup.appendChild(el('span', 'group-label', '画质'));
    for (const q of QUALITY_PRESETS) {
      const btn = this._makeBtn(q.label, null, q.id === 'high' ? 'active' : '', () => {
        this.handlers.onSetQuality?.(q.id);
      });
      if (q.title) btn.title = q.title;
      this.qualityButtons.set(q.id, btn);
      qualityGroup.appendChild(btn);
    }

    // View distance preset buttons
    const viewDistanceGroup = el('div', 'control-group');
    viewDistanceGroup.appendChild(el('span', 'group-label', '视野'));
    for (const v of VIEW_DISTANCE_PRESETS) {
      const btn = this._makeBtn(v.label, null, v.id === 'high' ? 'active' : '', () => {
        this.handlers.onSetViewDistance?.(v.id);
      });
      if (v.title) btn.title = v.title;
      this.viewDistanceButtons.set(v.id, btn);
      viewDistanceGroup.appendChild(btn);
    }

    // Audio & AI toggles
    const toggleGroup = el('div', 'control-group dock-shortcuts');
    const autoAiBtn = this._makeBtn('AI 自动', 'M', 'toggle-on dock-ai', () => this.handlers.onToggleAutoAi?.());
    autoAiBtn.title = '切换左席自动指挥 / 手动指挥 (M)';
    autoAiBtn.setAttribute('aria-pressed', 'true');

    const sfxControl = el('div', 'audio-control');
    const sfxBtn = this._makeBtn('音效: 开', null, 'toggle-on', () => this.handlers.onToggleSfx?.());
    const sfxSlider = document.createElement('input');
    sfxSlider.type = 'range';
    sfxSlider.min = '0';
    sfxSlider.max = '100';
    sfxSlider.step = '1';
    sfxSlider.value = '100';
    sfxSlider.className = 'hud-slider';
    sfxSlider.setAttribute('aria-label', '音效音量');
    sfxSlider.title = '调节音效音量';
    sfxSlider.style.setProperty('--vol-pct', '100%');
    const sfxVolVal = el('span', 'audio-vol-val', '100%');
    sfxSlider.addEventListener('input', (e) => this.handlers.onSetSfxVolume?.(Number(e.target.value) / 100));
    sfxControl.append(sfxBtn, sfxSlider, sfxVolVal);

    const bgmControl = el('div', 'audio-control');
    const bgmBtn = this._makeBtn('BGM: 关', null, 'toggle-off', () => this.handlers.onToggleBgm?.());
    const bgmSlider = document.createElement('input');
    bgmSlider.type = 'range';
    bgmSlider.min = '0';
    bgmSlider.max = '100';
    bgmSlider.step = '1';
    bgmSlider.value = '65';
    bgmSlider.className = 'hud-slider';
    bgmSlider.setAttribute('aria-label', 'BGM音量');
    bgmSlider.title = '调节BGM音量';
    bgmSlider.style.setProperty('--vol-pct', '65%');
    const bgmVolVal = el('span', 'audio-vol-val', '65%');
    bgmSlider.addEventListener('input', (e) => this.handlers.onSetBgmVolume?.(Number(e.target.value) / 100));
    bgmControl.append(bgmBtn, bgmSlider, bgmVolVal);

    const fullscreenBtn = this._makeBtn('全屏', null, 'dock-fullscreen', () => this.handlers.onToggleFullscreen?.());
    fullscreenBtn.title = '切换网页全屏显示';
    const minimizeHudBtn = document.createElement('button');
    minimizeHudBtn.type = 'button';
    minimizeHudBtn.className = 'hud-btn dock-minimize';
    minimizeHudBtn.setAttribute('aria-label', '最小化信息面板');
    minimizeHudBtn.title = '最小化：仅显示双方战况摘要';
    minimizeHudBtn.appendChild(createIcon(UI_ICONS.minimize, 'mc-icon dock-minimize-icon'));
    minimizeHudBtn.addEventListener('click', () => this.handlers.onMinimizeHud?.());
    const restoreHudBtn = document.createElement('button');
    restoreHudBtn.type = 'button';
    restoreHudBtn.className = 'hud-btn hud-restore-btn';
    restoreHudBtn.setAttribute('aria-label', '展开信息面板');
    restoreHudBtn.title = '展开所有信息面板';
    restoreHudBtn.inert = true;
    restoreHudBtn.appendChild(createIcon(UI_ICONS.restore, 'mc-icon'));
    restoreHudBtn.addEventListener('click', () => this.handlers.onRestoreHud?.());
    const installBtn = this._makeBtn('本地安装', null, '', () => this.handlers.onInstallApp?.());
    installBtn.title = '将游戏安装到桌面或主屏幕，支持本地快速启动与离线游玩';
    const showFpsBtn = this._makeBtn('显示 FPS: 关', null, 'toggle-off', () => this.handlers.onToggleShowFps?.());
    showFpsBtn.title = '开启后，在屏幕右上方信息栏下方显示当前 FPS';
    showFpsBtn.setAttribute('aria-pressed', 'false');
    const tacticalBtn = this._makeBtn('展开', null, 'dock-collapse', () => this.setTacticsExpanded(!this._tacticsExpanded));
    tacticalBtn.setAttribute('aria-controls', 'tactical-dock');
    tacticalBtn.title = '展开或收起战术面板';
    const settingsBtn = this._makeBtn('菜单', null, 'dock-menu', () => this.openMenu());
    const cameraSelect = makeSelect('战场视角', CAMERA_PRESETS.map(p => [p.id, p.label]));
    cameraSelect.classList.add('dock-camera-select');
    cameraSelect.value = 'smart';
    cameraSelect.addEventListener('change', () => this.handlers.onCameraPreset?.(cameraSelect.value));
    const cameraSpeedControl = el('div', 'dock-camera-speed');
    cameraSpeedControl.title = '运镜速度：慢 / 中 / 快';
    const cameraSpeedSlider = document.createElement('input');
    cameraSpeedSlider.type = 'range';
    cameraSpeedSlider.min = '0';
    cameraSpeedSlider.max = '2';
    cameraSpeedSlider.step = '1';
    cameraSpeedSlider.value = '1';
    cameraSpeedSlider.className = 'hud-slider dock-camera-speed-slider';
    cameraSpeedSlider.setAttribute('aria-label', '运镜速度');
    cameraSpeedSlider.style.setProperty('--vol-pct', '50%');
    cameraSpeedSlider.addEventListener('input', (e) => this.handlers.onCameraSpeed?.(Number(e.target.value)));
    const cameraSpeedTicks = el('div', 'dock-camera-speed-ticks');
    ['慢', '中', '快'].forEach((label, idx) => {
      const tick = el('span', idx === 1 ? 'active' : '', label);
      tick.addEventListener('click', () => this.handlers.onCameraSpeed?.(idx));
      cameraSpeedTicks.appendChild(tick);
    });
    cameraSpeedControl.append(cameraSpeedSlider, cameraSpeedTicks);
    const weatherBtn = this._makeBtn('天气', '⇧T', 'dock-weather weather-badge clear', () => this.handlers.onCycleWeather?.());
    const dragonBuffBadge = el('div', 'hud-btn dock-weather dragon-buff-badge', '');
    dragonBuffBadge.style.display = 'none';
    dragonBuffBadge.style.pointerEvents = 'none';
    const dragonBuffIcon = createIcon(STRATEGY_ICONS[Strategy.DragonRage], 'mc-icon dragon-buff-icon');
    const dragonBuffContent = el('span', 'dragon-buff-content');
    const dragonBuffTitle = el('span', 'dragon-buff-title', '龙血觉醒');
    const dragonBuffStats = el('span', 'dragon-buff-stats', '攻+15% 速+10%');
    const dragonBuffTimer = el('span', 'dragon-buff-timer', '90s');
    dragonBuffContent.append(dragonBuffTitle, dragonBuffStats, dragonBuffTimer);
    const dragonBuffTrack = el('span', 'dragon-buff-track');
    const dragonBuffFill = el('span', 'dragon-buff-fill');
    dragonBuffTrack.appendChild(dragonBuffFill);
    dragonBuffBadge.append(dragonBuffIcon, dragonBuffContent, dragonBuffTrack);
    toggleGroup.append(autoAiBtn, resetBtn, settingsBtn);
    const transportGroup = el('div', 'control-group dock-transport');
    transportGroup.append(pauseBtn, speedGroup);
    const primaryRow = el('div', 'dock-action-row');
    primaryRow.append(actionsGroup, transportGroup, toggleGroup);
    controlsBar.append(primaryRow);

    // Elemental selector bar (left team)
    const elementBar = el('div', 'element-bar glass-panel hud-interactive');
    const arrowElemGroup = el('div', 'control-group');
    arrowElemGroup.appendChild(el('span', 'group-label', '属性箭'));
    for (const item of ARROW_ELEMENTS) {
      const btn = this._makeBtn(item.label, null, `elem-btn ${item.cls}${item.id === -1 ? ' active' : ''}`, () => {
        this.handlers.onSetArrowElement?.(item.id);
      });
      if (item.effect) btn.title = item.effect;
      this.arrowElemButtons.set(item.id, btn);
      arrowElemGroup.appendChild(btn);
    }
    const magicElemGroup = el('div', 'control-group');
    magicElemGroup.appendChild(el('span', 'group-label', '属性魔法'));
    for (const item of MAGIC_ELEMENTS) {
      const btn = this._makeBtn(item.label, null, `elem-btn ${item.cls}${item.id === -1 ? ' active' : ''}`, () => {
        this.handlers.onSetMagicElement?.(item.id);
      });
      if (item.effect) btn.title = item.effect;
      this.magicElemButtons.set(item.id, btn);
      magicElemGroup.appendChild(btn);
    }
    elementBar.append(arrowElemGroup, magicElemGroup);

    // Strategy panel (all 17 strategies)
    const strategyPanel = el('div', 'strategy-panel glass-panel hud-interactive');
    const strategyHeader = el('div', 'strategy-header');
    const strategyHeaderLeft = el('div', 'strategy-header-left');
    strategyHeaderLeft.append(
      createIcon(UI_ICONS.strategy, 'mc-icon strategy-header-icon'),
      el('span', 'strategy-title', '谋略指令'),
      el('span', 'strategy-hint', '快捷键 1~9 / Q~O'),
    );
    const spHint = el('span', 'stat-chip sp');
    spHint.innerHTML = `<span class="label">当前谋略点</span><b>0</b>`;
    const strategyCooldown = el('span', 'strategy-cooldown', '');
    strategyHeader.append(strategyHeaderLeft, strategyCooldown, spHint);

    // Floating strategy tooltip (avoids overflow clipping in strategy grid)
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

    const strategyGrid = el('div', 'strategy-grid');

    // Featured signature card: Personal Commander Active Skill (pinned first in the card panel)
    const commanderSkillCard = document.createElement('button');
    commanderSkillCard.type = 'button';
    commanderSkillCard.className = 'strategy-card commander-skill-card locked';
    const cmdCardTop = el('div', 'strategy-top');
    const cmdCardTag = el('span', 'commander-card-tag', '统帅技');
    const cmdCardCd = el('span', 'strategy-cost commander-card-cd', 'CD --');
    cmdCardTop.append(cmdCardTag, cmdCardCd);
    const cmdCardMain = el('div', 'strategy-main');
    const cmdCardAvatar = el('span', 'commander-card-avatar');
    const cmdCardName = el('span', 'strategy-name commander-card-name', '统帅技');
    cmdCardMain.append(cmdCardAvatar, cmdCardName);
    const cmdCardEffect = el('div', 'commander-card-effect', '');
    const cmdCardStatus = el('div', 'strategy-status', '未选统帅');
    const cmdCardHotkey = el('div', 'strategy-hotkey commander-card-hotkey', 'B');
    const cmdCardBar = el('div', 'active-bar');
    commanderSkillCard.append(cmdCardTop, cmdCardMain, cmdCardEffect, cmdCardStatus, cmdCardHotkey, cmdCardBar);
    commanderSkillCard.addEventListener('click', () => this.handlers.onCastCommanderSkill?.());
    const showCmdCardTip = () => {
      const cmd = COMMANDER_BY_ID.get(this._lastCommanderSkillId || this._sfPlayerId);
      if (cmd) this._showCommanderSkillTooltip(cmd, this._lastCommanderSkillStatus, commanderSkillCard);
    };
    const hideCmdCardTip = () => this._hideStrategyTooltip();
    commanderSkillCard.addEventListener('mouseenter', showCmdCardTip);
    commanderSkillCard.addEventListener('mouseleave', hideCmdCardTip);
    commanderSkillCard.addEventListener('focus', showCmdCardTip);
    commanderSkillCard.addEventListener('blur', hideCmdCardTip);
    strategyGrid.appendChild(commanderSkillCard);
    this.commanderSkillCard = {
      card: commanderSkillCard,
      tag: cmdCardTag,
      cd: cmdCardCd,
      avatar: cmdCardAvatar,
      name: cmdCardName,
      effect: cmdCardEffect,
      statusSpan: cmdCardStatus,
      activeBar: cmdCardBar,
    };

    for (const meta of STRATEGY_META) {
      const hotkeyLabel = STRATEGY_HOTKEYS[meta.id] || '';
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'strategy-card locked';
      card.title = `${meta.nameZh} (${hotkeyLabel}) — ${meta.desc || ''}\n消耗: ${meta.cost}${meta.duration ? ` · 持续: ${meta.duration}秒` : ''}`;

      const topRow = el('div', 'strategy-top');
      const keySpan = el('span', 'strategy-key', `#${meta.id + 1}`);
      const costSpan = el('span', 'strategy-cost', `◆${meta.cost}`);
      topRow.append(keySpan, costSpan);

      const mainRow = el('div', 'strategy-main');
      mainRow.append(
        createIcon(STRATEGY_ICONS[meta.id], 'mc-icon strategy-icon'),
        el('span', 'strategy-name', meta.nameZh),
      );
      const statusSpan = el('div', 'strategy-status', '谋略不足');
      const hotkeySpan = el('div', 'strategy-hotkey', hotkeyLabel);
      const activeBar = el('div', 'active-bar');

      card.append(topRow, mainRow, statusSpan, hotkeySpan, activeBar);
      card.addEventListener('click', () => this.handlers.onCastStrategy?.(meta.id));
      const showTip = () => this._showStrategyTooltip(meta, card);
      const hideTip = () => this._hideStrategyTooltip();
      card.addEventListener('mouseenter', showTip);
      card.addEventListener('mouseleave', hideTip);
      card.addEventListener('focus', showTip);
      card.addEventListener('blur', hideTip);

      strategyGrid.appendChild(card);
      this.strategyCards.push({ meta, card, statusSpan, activeBar });
    }

    // Recruit controls remain discoverable when AI is managing production.
    const recruitPanel = el('div', 'recruit-panel glass-panel hud-interactive hidden');
    const recruitHeader = el('div', 'recruit-header');
    const recruitHeaderLeft = el('div', 'recruit-header-left');
    recruitHeaderLeft.append(
      el('span', 'recruit-title', '部队生产'),
      el('span', 'recruit-hint', '快捷键 A / S / D / F / G 或点击生产'),
    );
    const reserveHint = el('span', 'stat-chip');
    reserveHint.innerHTML = `<span class="label">兵源</span><b>0/${POOL_CAP}</b>`;
    recruitHeader.append(recruitHeaderLeft, reserveHint);

    const recruitGrid = el('div', 'recruit-grid');
    for (let roleIdx = 0; roleIdx < ROLE_BADGES.length; roleIdx++) {
      const def = ROLE_BADGES[roleIdx];
      const meta = ROLE_META[def.role];
      const hotkey = RECRUIT_HOTKEYS[roleIdx] || '';
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `recruit-card ${def.cls} locked`;
      card.title = `${def.title} (${hotkey}) · 人口 ${meta.populationCost} · 训练 ${meta.trainingTime}s`;

      const topRow = el('div', 'recruit-top');
      const roleWrap = el('span', 'recruit-role-wrap');
      roleWrap.append(
        createIcon(ROLE_ICONS[def.role], 'mc-icon recruit-icon'),
        el('span', 'recruit-name', def.title),
      );
      const hotkeySpan = el('span', 'recruit-hotkey', hotkey);
      topRow.append(roleWrap, hotkeySpan);

      const metaRow = el('div', 'recruit-meta');
      const costSpan = el('span', 'recruit-cost', `人口 ${meta.populationCost}`);
      const countSpan = el('span', 'recruit-count', '0/0');
      metaRow.append(costSpan, countSpan);

      const statusSpan = el('div', 'recruit-status', '待命');
      const progressBar = el('div', 'recruit-progress-bar');

      card.append(topRow, metaRow, statusSpan, progressBar);
      card.addEventListener('click', () => this.handlers.onRecruitUnit?.(def.role));
      recruitGrid.appendChild(card);
      this.recruitCards.push({ role: def.role, card, countSpan, statusSpan, progressBar });
    }
    const recruitQueueRow = el('div', 'recruit-queue-row is-empty');
    const recruitQueueLabel = el('span', 'recruit-queue-label', '生产队列');
    const recruitQueueList = el('div', 'recruit-queue-list');

    for (const def of ROLE_BADGES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `queue-item training ${def.cls} hidden`;
      btn.title = `点击取消训练 ${def.title}（退还兵源）`;
      btn.append(
        createIcon(ROLE_ICONS[def.role], 'mc-icon queue-icon'),
        el('span', 'queue-label', def.label),
      );
      const timeSpan = el('span', 'queue-time', '0.0s');
      const cancelSpan = el('span', 'queue-cancel', '×');
      const progressBar = el('div', 'queue-progress');
      btn.append(timeSpan, cancelSpan, progressBar);
      btn.addEventListener('click', () => this.handlers.onCancelTraining?.(def.role));
      recruitQueueList.appendChild(btn);
      this.trainingQueueSlots.push({ role: def.role, btn, timeSpan, progressBar });
    }

    for (let i = 0; i < RECRUIT_QUEUE_SIZE; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'queue-item queued hidden';
      btn.title = '点击取消排队';
      const posSpan = el('span', 'queue-pos', `#${i + 1}`);
      const iconSpan = createIcon('', 'mc-icon queue-icon');
      const labelSpan = el('span', 'queue-label', '');
      const cancelSpan = el('span', 'queue-cancel', '×');
      btn.append(posSpan, iconSpan, labelSpan, cancelSpan);
      btn.addEventListener('click', () => this.handlers.onCancelQueue?.(i));
      recruitQueueList.appendChild(btn);
      this.waitingQueueSlots.push({ index: i, btn, iconSpan, labelSpan, _lastRole: -1 });
    }

    const queueEmptyEl = el('span', 'recruit-queue-empty', '暂无生产任务');
    recruitQueueList.appendChild(queueEmptyEl);
    recruitQueueRow.append(recruitQueueLabel, recruitQueueList);

    const recruitAuto = el('div', 'recruit-auto-notice');
    const recruitAutoText = el('span', 'recruit-auto-state', '部队由统帅自动招募');
    const switchManualBtn = this._makeBtn('切换手动', null, 'primary', () => this.handlers.onToggleAutoAi?.());
    recruitAuto.append(createIcon(STRATEGY_ICONS[Strategy.Recruit], 'mc-icon recruit-auto-icon'), recruitAutoText, switchManualBtn);
    const manualRecruit = el('div', 'recruit-manual-controls hidden');
    manualRecruit.append(recruitHeader, recruitGrid, recruitQueueRow);
    recruitPanel.append(recruitAuto, manualRecruit);

    strategyPanel.append(strategyHeader, strategyGrid);

    const commandBar = el('div', 'command-bar glass-panel hud-interactive');
    const orderSelect = makeSelect('军令', ORDER_OPTIONS);
    orderSelect.addEventListener('change', () => this.handlers.onSetManualOrder?.(orderSelect.value));
    const formationSelect = makeSelect('阵型', [['auto', '自动'], ...DOCTRINE_META.map((m) => [m.id, m.nameZh])]);
    formationSelect.addEventListener('change', () => this.handlers.onSetFormation?.(formationSelect.value === 'auto' ? 'auto' : Number(formationSelect.value)));
    const upgradeUnits = this._makeBtn('军团 Lv.1', null, '', () => this.handlers.onUpgrade?.('units'));
    const upgradeCastle = this._makeBtn('城堡 Lv.1', null, '', () => this.handlers.onUpgrade?.('castle'));
    commandBar.append(settingField('军令', orderSelect), settingField('阵型', formationSelect), upgradeUnits, upgradeCastle);
    const roleCommandPanel = el('div', 'role-command-panel');
    roleCommandPanel.append(el('div', 'role-command-hint', '兵种军令优先于整军军令；都选「自动」时由统帅临场调度。城防驻军和统帅技可有固定行动。'));
    const roleCommandControls = ['左席统帅', '右席统帅'].map((name, side) => {
      const row = el('fieldset', 'role-command-team');
      const heading = el('legend', '', name);
      row.append(heading);
      roleCommandPanel.append(row);
      const controls = ROLE_BADGES.map(({ role, title }) => {
        const select = makeSelect(`${name}${title}军令`, [[-1, '自动'], ...ROLE_ORDER_OPTIONS]);
        select.addEventListener('change', () => this.handlers.onSetRoleOrder?.(side, role, Number(select.value)));
        const current = el('small', 'role-command-current', '待机');
        const field = settingField(title, select);
        field.append(current);
        row.append(field);
        return { role, title, select, current };
      });
      return { row, heading, controls };
    });
    commandBar.append(roleCommandPanel);

    const tacticalDock = el('div', 'tactical-dock');
    tacticalDock.id = 'tactical-dock';
    const nav = el('nav', 'dock-navigation');
    nav.setAttribute('aria-label', '战术控制');
    const tabs = el('div', 'dock-tabs');
    const tacticalPanels = new Map([
      ['strategy', { pane: strategyPanel, label: '谋略', icon: UI_ICONS.strategy }],
      ['recruit', { pane: recruitPanel, label: '部队', icon: ROLE_ICONS[Role.Shield] }],
      ['command', { pane: commandBar, label: '军令', icon: UI_ICONS.round }],
      ['element', { pane: elementBar, label: '属性', icon: STRATEGY_ICONS[Strategy.Thunder] }],
    ]);
    for (const [id, entry] of tacticalPanels) {
      entry.pane.id = `dock-panel-${id}`;
      const tab = el('button', 'dock-tab');
      tab.type = 'button';
      tab.append(createIcon(entry.icon, 'mc-icon dock-tab-icon'), el('span', '', entry.label));
      tab.setAttribute('aria-controls', entry.pane.id);
      tab.setAttribute('aria-expanded', 'false');
      tab.addEventListener('click', () => {
        const active = this._tacticsExpanded && (
          this._isDualManualTab() ? (id === 'strategy' || id === 'recruit') : this._tacticsTab === id
        );
        this.setTacticalTab(id, !active);
      });
      entry.tab = tab;
      tabs.appendChild(tab);
      tacticalDock.appendChild(entry.pane);
    }
    nav.append(tabs, tacticalBtn, cameraSelect, cameraSpeedControl, weatherBtn, dragonBuffBadge, fullscreenBtn, minimizeHudBtn);
    controlsBar.prepend(nav);
    bottom.append(tacticalDock, controlsBar);

    // -------- PAUSE OVERLAY --------
    const pauseOverlay = el('div', 'hud-overlay pause-overlay');
    const pauseCard = el('div', 'overlay-card pause-card');
    const pauseBadge = el('div', 'overlay-badge');
    pauseBadge.append(
      createIcon(UI_ICONS.pause, 'mc-icon overlay-badge-icon'),
      document.createTextNode('方块世界 · 暂停菜单'),
    );
    const pauseTitle = el('h2', 'overlay-title', '游戏已暂停');
    const pauseSubtitle = el('p', 'overlay-subtitle', '按 Space 或点击下方按钮继续战斗');
    const pauseActions = el('div', 'overlay-actions');
    const pauseResumeBtn = el('button', 'overlay-btn primary', '继续游戏');
    pauseResumeBtn.type = 'button';
    pauseResumeBtn.addEventListener('click', () => this.handlers.onTogglePause?.());
    const pauseResetBtn = el('button', 'overlay-btn', '重新开始');
    pauseResetBtn.type = 'button';
    pauseResetBtn.addEventListener('click', () => this.handlers.onReset?.());
    const pauseSettingsBtn = el('button', 'overlay-btn', '菜单与存档');
    pauseSettingsBtn.type = 'button';
    pauseSettingsBtn.addEventListener('click', () => this.openMenu());
    pauseActions.append(pauseResumeBtn, pauseSettingsBtn, pauseResetBtn);
    pauseCard.append(pauseBadge, pauseTitle, pauseSubtitle, pauseActions);
    pauseOverlay.appendChild(pauseCard);

    // -------- ROUND END OVERLAY --------
    const overlay = el('div', 'hud-overlay');
    const overlayCard = el('div', 'overlay-card');
    const overlayBadge = el('div', 'overlay-badge');
    const overlayBadgeIcon = createIcon(UI_ICONS.victory, 'mc-icon overlay-badge-icon');
    overlayBadge.append(overlayBadgeIcon, document.createTextNode('PixelWar 像素攻城'));
    const overlayTitle = el('h2', 'overlay-title');
    const overlaySubtitle = el('p', 'overlay-subtitle', '');
    const overlayStats = el('div', 'overlay-stats');
    const ovRound = this._makeOverlayStat('回合', '1', UI_ICONS.round);
    const ovScore = this._makeOverlayStat('得分', '0', UI_ICONS.score);
    const ovBest = this._makeOverlayStat('最高', '0', UI_ICONS.best);
    overlayStats.append(ovRound.root, ovScore.root, ovBest.root);
    const overlayBtn = el('button', 'overlay-btn', '下一回合');
    overlayBtn.type = 'button';
    overlayBtn.addEventListener('click', () => this.handlers.onContinue?.());
    const roundBattleStats = this._makeBattleStats();
    overlayCard.append(overlayBadge, overlayTitle, overlaySubtitle, overlayStats, roundBattleStats.root, overlayBtn);
    overlay.appendChild(overlayCard);

    const titleOverlay = el('div', 'hud-overlay title-overlay visible');
    const titleParticles = el('div', 'title-particles');
    titleParticles.setAttribute('aria-hidden', 'true');
    const particleSpecs = [
      { x: 10, delay: 0, dur: 8.5, size: 6, color: '#60c6ff' },
      { x: 19, delay: -3.2, dur: 9.4, size: 5, color: '#ffdf85' },
      { x: 28, delay: -1.4, dur: 7.8, size: 4, color: '#60c6ff' },
      { x: 37, delay: -5.1, dur: 10.2, size: 6, color: '#80ff20' },
      { x: 46, delay: -2.0, dur: 8.2, size: 5, color: '#ffff55' },
      { x: 56, delay: -6.4, dur: 9.8, size: 4, color: '#ffdf85' },
      { x: 66, delay: -0.9, dur: 8.6, size: 6, color: '#ff8a8a' },
      { x: 75, delay: -4.2, dur: 9.0, size: 5, color: '#ff5555' },
      { x: 84, delay: -2.6, dur: 7.6, size: 4, color: '#ffdf85' },
      { x: 92, delay: -5.7, dur: 10.5, size: 6, color: '#ff8a8a' },
    ];
    for (const p of particleSpecs) {
      const dot = el('span', 'title-particle');
      dot.style.setProperty('--x', `${p.x}%`);
      dot.style.setProperty('--delay', `${p.delay}s`);
      dot.style.setProperty('--dur', `${p.dur}s`);
      dot.style.setProperty('--size', `${p.size}px`);
      dot.style.setProperty('--color', p.color);
      titleParticles.appendChild(dot);
    }

    const titleStage = el('div', 'title-stage');
    const titleCard = el('div', 'overlay-card title-card');
    const titleDecorPool = [
      { icon: UI_ICONS.castleBlue, building: true },
      { icon: UI_ICONS.castleRed, building: true },
      { icon: STRATEGY_ICONS[Strategy.IronWall], building: true },
      { icon: ROLE_ICONS[Role.Shield], building: false },
      { icon: ROLE_ICONS[Role.Cavalry], building: false },
      { icon: ROLE_ICONS[Role.Bow], building: false },
      { icon: ROLE_ICONS[Role.Mage], building: false },
      { icon: ROLE_ICONS[Role.DragonRider], building: false },
      { icon: STRATEGY_ICONS[Strategy.SummonTroll], building: false },
      { icon: STRATEGY_ICONS[Strategy.DragonRage], building: false },
    ];
    const leftIdx = Math.floor(Math.random() * titleDecorPool.length);
    let rightIdx = Math.floor(Math.random() * (titleDecorPool.length - 1));
    if (rightIdx >= leftIdx) rightIdx += 1;
    const makeCrest = (decor, side) => {
      const crest = el('div', `title-crest ${side}${decor.building ? '' : ' is-unit'}`);
      crest.setAttribute('aria-hidden', 'true');
      crest.appendChild(createIcon(decor.icon, 'mc-icon title-crest-icon'));
      return crest;
    };
    const titleBadge = el('div', 'overlay-badge', '3D VOXEL BATTLE');
    const titleLogo = el('h1', 'title-logo', 'PixelWar');
    const titleSub = el('p', 'title-sub', '像素攻城');
    const titleDivider = el('div', 'title-divider');
    titleDivider.setAttribute('aria-hidden', 'true');
    titleDivider.append(el('span', 'title-team blue', 'BLUE'), el('i', 'title-divider-gem'), el('span', 'title-team red', 'RED'));
    const titleRoster = el('div', 'title-roster');
    titleRoster.setAttribute('aria-hidden', 'true');
    for (const role of [Role.Shield, Role.Cavalry, Role.Bow, Role.Mage, Role.DragonRider]) {
      const slot = el('span', 'title-roster-slot');
      slot.appendChild(createIcon(ROLE_ICONS[role], 'mc-icon title-roster-icon'));
      titleRoster.appendChild(slot);
    }
    const titleActions = el('div', 'title-actions');
    const titleStartBtn = el('button', 'overlay-btn primary title-start-btn', '开始');
    titleStartBtn.type = 'button';
    const titleAudioLabel = el('label', 'title-audio-option');
    const titleAudioCheck = document.createElement('input');
    titleAudioCheck.type = 'checkbox';
    titleAudioCheck.checked = true;
    titleAudioLabel.append(titleAudioCheck, el('span', '', '开启声音（音效与音乐）'));
    titleStartBtn.addEventListener('click', () => {
      this.handlers.onStartGame?.(titleAudioCheck.checked);
    });
    titleActions.append(titleStartBtn, titleAudioLabel);
    titleCard.append(
      makeCrest(titleDecorPool[leftIdx], 'left'),
      makeCrest(titleDecorPool[rightIdx], 'right'),
      titleBadge,
      titleLogo,
      titleSub,
      titleDivider,
      titleRoster,
      titleActions,
    );
    const titleCopyright = el('p', 'title-copyright', "Copyright(C) 2026-2027  Powered by LEN's Ai Station");
    titleStage.append(titleCard);
    titleOverlay.append(titleParticles, titleStage, titleCopyright);

    const menu = this._makeMenu({ camGroup, qualityGroup, viewDistanceGroup, sfxControl, bgmControl, installBtn, showFpsBtn });
    const notice = el('div', 'hud-notice hidden');
    notice.setAttribute('role', 'status');
    const matchup = this._makeMatchup();
    this.container.append(top, bottom, strategyTooltip, pauseOverlay, overlay, matchup.root, titleOverlay, menu.dialog, notice, restoreHudBtn);

    this.refs = {
      ...this.refs,
      top,
      bottom,
      titleOverlay,
      titleStartBtn,
      titleAudioCheck,
      commanderSkillBtn,
      matchup,
      commanderSkillCard,
      strategyPanel,
      strategyCooldown,
      tacticalDock,
      tacticalBtn,
      tacticalPanels,
      cameraSelect,
      cameraSpeedSlider,
      cameraSpeedTicks,
      orderSelect,
      formationSelect,
      roleCommandControls,
      upgradeUnits,
      upgradeCastle,
      notice,
      menu,
      roundBattleStats,
      recruitPanel,
      recruitAuto,
      recruitAutoText,
      manualRecruit,
      recruitQueueRow,
      queueEmptyEl,
      reserveHintVal: reserveHint.querySelector('b'),
      teams,
      leftTrainingRoot: teams[0].training.root,
      leftTrainingCards: teams[0].training.cards,

      weatherBtn,
      dragonBuffBadge,
      dragonBuffTitle,
      dragonBuffTimer,
      dragonBuffFill,

      banner,

      volleyBtn,
      fireRainBtn,
      gustBtn,
      tornadoBtn,
      pauseBtn,
      resetBtn,
      autoAiBtn,
      sfxControl,
      sfxBtn,
      sfxSlider,
      sfxVolVal,
      bgmControl,
      bgmBtn,
      bgmSlider,
      bgmVolVal,
      fullscreenBtn,
      minimizeHudBtn,
      restoreHudBtn,
      installBtn,
      showFpsBtn,
      fpsBadge,
      spHintVal: spHint.querySelector('b'),

      strategyTooltip,
      ttIcon,
      ttName,
      ttCost,
      ttEn,
      ttDesc,
      ttMeta,

      pauseOverlay,
      overlay,
      overlayCard,
      overlayBadgeIcon,
      overlayTitle,
      overlaySubtitle,
      overlayBtn,
      ovRoundVal: ovRound.val,
      ovScoreVal: ovScore.val,
      ovBestVal: ovBest.val,
    };
    this.setTacticalTab('strategy', false);
  }

  _makeMenu(controls) {
    const dialog = el('dialog', 'settings-dialog');
    dialog.setAttribute('aria-labelledby', 'settings-title');
    const header = el('header', 'settings-header');
    const title = el('h2', '', '游戏菜单');
    title.id = 'settings-title';
    const close = this._makeBtn('关闭', null, '', () => this.closeMenu());
    header.append(title, close);

    const body = el('div', 'settings-content');
    const section = (titleText) => {
      const box = el('section', 'settings-section');
      box.appendChild(el('h3', '', titleText));
      body.appendChild(box);
      return box;
    };
    const game = section('战役与存档');
    const difficulty = makeSelect('战役难度', DIFFICULTY_OPTIONS);
    difficulty.value = 'normal';
    difficulty.addEventListener('change', () => this.handlers.onSetDifficulty?.(difficulty.value));
    const cmdOpts = COMMANDERS.map((c) => [c.id, `${c.name} · ${c.specialtyLabel}`]);
    const playerCmd = makeSelect('左席统帅', cmdOpts);
    playerCmd.addEventListener('change', () => this.handlers.onSetPlayerCommander?.(playerCmd.value));
    const enemyCmd = makeSelect('右席统帅', [['random', '首局随机'], ...cmdOpts]);
    enemyCmd.addEventListener('change', () => this.handlers.onSetEnemyCommander?.(enemyCmd.value));
    const startCampaign = this._makeBtn('新战役', null, 'primary', () => {
      this.handlers.onStartCampaign?.(difficulty.value);
      this.closeMenu();
    });
    const save = this._makeBtn('保存战斗', null, '', () => this.handlers.onSaveGame?.());
    const load = this._makeBtn('读取存档', null, '', () => {
      if (this.handlers.onLoadGame?.() !== false) this.closeMenu();
    });
    const saveRow = el('div', 'settings-actions');
    saveRow.append(startCampaign, save, load);
    game.append(settingField('难度', difficulty), settingField('左席统帅', playerCmd), settingField('右席统帅', enemyCmd), saveRow);

    const sandbox = section('自定义沙盒');
    const populationInput = (label) => {
      const input = el('input', 'settings-select');
      input.type = 'number';
      input.min = '5';
      input.max = String(TEAM_SIZE);
      input.value = String(TEAM_SIZE);
      input.setAttribute('aria-label', label);
      return input;
    };
    const left = populationInput('左席人口');
    const right = populationInput('右席人口');
    const weather = makeSelect('天气', [[-1, '随机'], ...Object.entries(WEATHER_LABELS).map(([id, info]) => [id, info.text])]);
    const terrain = makeSelect('地形', [['random', '随机'], ['flat', '平地'], ...TERRAIN_PROFILES]);
    const boss = makeSelect('飞龙 Boss', [['auto', '按回合出现'], ['on', '开启'], ['off', '关闭']]);
    const sandboxForm = el('div', 'settings-form');
    sandboxForm.append(settingField('左席人口', left), settingField('右席人口', right), settingField('天气', weather), settingField('地形', terrain), settingField('Boss', boss));
    const sandboxActions = el('div', 'settings-actions');
    const startSandbox = this._makeBtn('开启新沙盒', null, 'primary', () => {
      const config = {
        leftCount: Math.max(5, Math.min(TEAM_SIZE, Number(left.value) || TEAM_SIZE)),
        rightCount: Math.max(5, Math.min(TEAM_SIZE, Number(right.value) || TEAM_SIZE)),
        weather: Number(weather.value), terrain: terrain.value, boss: boss.value,
      };
      this.handlers.onStartSandbox?.(config);
      this.closeMenu();
    });
    const stopSandbox = this._makeBtn('返回战役', null, '', () => {
      this.handlers.onStopSandbox?.();
      this.closeMenu();
    });
    sandboxActions.append(startSandbox, stopSandbox);
    sandbox.append(sandboxForm, sandboxActions);

    const vision = section('画面与声音');
    const actualQuality = el('span', 'settings-quality-status', '');
    vision.append(controls.camGroup, controls.qualityGroup, actualQuality, controls.viewDistanceGroup, controls.sfxControl, controls.bgmControl);
    const deviceActions = el('div', 'settings-actions');
    deviceActions.append(controls.installBtn, controls.showFpsBtn);
    vision.appendChild(deviceActions);

    const guide = section('玩法指南');
    const guideText = el('p', 'settings-guide', '开启自动指挥时，左席统帅会自动招募部队并施放谋略；按 M 或点击开关可切至手动模式。军令、阵型和兵种属性可在战术面板调整。谋略点同时用于战术与升级，注意公共冷却。沙盒可自定义战场。');
    const keys = el('p', 'settings-guide', '鼠标拖动、触屏拖动或方向键旋转视角（Shift+方向键平移/缩放），滚轮或双指缩放；Alt+1~5 切换镜头（AI 模式下也可直接按 1~5），Space 暂停，M 切换 AI/手动，Z/X/C/V 使用战场技能，Shift+T 切换天气，Shift+R 重开；手动模式下 A/S/D/F/G 生产部队，1~9、Q~P、K/L/N 释放谋略。');
    const reference = el('details', 'guide-reference');
    reference.appendChild(el('summary', '', '查看所有谋略说明'));
    const referenceList = el('dl', 'strategy-reference');
    for (const meta of STRATEGY_META) {
      const name = el('dt', '', `${meta.nameZh} · ◆${meta.cost}${meta.duration ? ` · ${meta.duration}秒` : ''}`);
      referenceList.append(name, el('dd', '', meta.desc || '即时生效'));
    }
    reference.appendChild(referenceList);
    guide.append(guideText, keys, reference);

    const battle = section('本回合统计');
    const stats = this._makeBattleStats();
    battle.appendChild(stats.root);
    const recentHeading = el('h3', 'hidden', '上一回合战报');
    const recentStats = this._makeBattleStats();
    recentStats.root.classList.add('hidden');
    battle.append(recentHeading, recentStats.root);
    const notice = el('div', 'menu-notice hidden');
    notice.setAttribute('role', 'status');
    dialog.append(header, body, notice);
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) {
        const rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) this.closeMenu();
      }
    });
    return { dialog, close, difficulty, playerCmd, enemyCmd, save, load, stopSandbox, left, right, weather, terrain, boss, actualQuality, stats, recentHeading, recentStats, notice };
  }

  _makeBattleStats() {
    const root = el('div', 'battle-stats');
    const table = el('table', 'battle-stats-table');
    const header = el('tr');
    for (const name of ['战报', ...STAT_FIELDS.map(([, name]) => name)]) header.appendChild(el('th', '', name));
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

  _updateBattleStats(stats, sim) {
    if (!stats || !sim.roundStats) return;
    for (let side = 0; side < 2; side++) {
      const { heading, cells } = stats.sides[side];
      setText(heading, sim.commanderNames?.[side] ?? sim.getCommanderName(side));
      for (let i = 0; i < STAT_FIELDS.length; i++) {
        setText(cells[i], String(Math.round(sim.roundStats[side]?.[STAT_FIELDS[i][0]] || 0)));
      }
    }
  }

  isMenuOpen() {
    return Boolean(this.refs.menu?.dialog.open);
  }

  openMenu() {
    const menu = this.refs.menu;
    if (!menu || menu.dialog.open) return;
    this._hideStrategyTooltip();
    if (typeof menu.dialog.showModal === 'function') menu.dialog.showModal();
    else menu.dialog.setAttribute('open', '');
    menu.close.focus();
  }

  closeMenu() {
    const dialog = this.refs.menu?.dialog;
    if (!dialog?.open) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  showNotice(message) {
    const notice = this.refs.notice;
    if (!notice) return;
    const notices = [notice, this.refs.menu.notice];
    for (const item of notices) {
      setText(item, String(message));
      item.classList.remove('hidden');
    }
    clearTimeout(this._noticeTimer);
    this._noticeTimer = setTimeout(() => {
      for (const item of notices) item.classList.add('hidden');
    }, 2600);
  }

  _isDualManualTab(id = this._tacticsTab) {
    return !this._autoAi && (id === 'strategy' || id === 'recruit');
  }

  setTacticsExpanded(expanded) {
    this.setTacticalTab(this._tacticsTab || 'strategy', expanded);
  }

  setTacticalTab(id, expanded = true) {
    if (!this.refs.tacticalPanels.has(id)) return;
    this._tacticsTab = id;
    this._tacticsExpanded = Boolean(expanded);
    const dualManual = this._tacticsExpanded && this._isDualManualTab(id);
    this.refs.tacticalDock.classList.toggle('hidden', !expanded);
    this.refs.tacticalDock.classList.toggle('dual-manual', dualManual);
    for (const [key, { pane, tab }] of this.refs.tacticalPanels) {
      const active = this._tacticsExpanded && (
        dualManual ? (key === 'strategy' || key === 'recruit') : key === id
      );
      pane.classList.toggle('hidden', !active);
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-expanded', String(active));
    }
    setText(this.refs.tacticalBtn, expanded ? '收起 ▾' : '展开 ▴');
    this.refs.tacticalBtn.setAttribute('aria-expanded', String(expanded));
    if (!expanded || (!dualManual && id !== 'strategy')) this._hideStrategyTooltip();
  }

  _updateCommands(sim, uiState) {
    const r = this.refs;
    const difficulty = sim.difficulty || 'normal';
    setValue(r.orderSelect, sim.manualOrder?.[0] || 'auto');
    // Use the explicit override when the simulation exposes it, keeping AI as an available choice.
    const formation = sim.manualFormation?.[0];
    setValue(r.formationSelect, formation >= 0 ? formation : 'auto');
    if (this._tacticsExpanded && this._tacticsTab === 'command') {
      r.roleCommandControls.forEach(({ row, heading, controls }, side) => {
        const name = sim.getCommanderName(side);
        const commander = COMMANDER_BY_ID.get(sim.getCommander(side));
        if (heading.textContent !== name) {
          setText(heading, name);
          for (const { title, select } of controls) select.setAttribute('aria-label', `${name}：${title}军令`);
        }
        if (commander?.accent) row.style.setProperty('--commander-accent', commander.accent);
        else row.style.removeProperty('--commander-accent');
        for (const { role, select, current } of controls) {
          setValue(select, sim.manualRoleOrders[side][role]);
          setText(current, ROLE_ORDER_LABELS[sim.getRolePosture(side, role)]);
        }
      });
    }
    for (const [kind, button, label] of [['units', r.upgradeUnits, '军团'], ['castle', r.upgradeCastle, '城堡']]) {
      const status = sim.getUpgradeStatus?.(0, kind);
      if (!status) continue;
      setText(button, `${label} Lv.${status.level}${status.level < 3 ? ` · ◆${status.cost}` : ' · 满级'}`);
      setDisabled(button, !status.canUpgrade);
      setTitle(button, status.canUpgrade ? `消耗 ${status.cost} 谋略点升级` : status.reason || '暂不可升级');
    }
    const menu = r.menu;
    setDisabled(menu.load, uiState.hasSave === false);
    setDisabled(menu.stopSandbox, !sim.sandboxConfig);
    setValue(menu.difficulty, difficulty);
    if (sim.sandboxConfig !== this._lastSandboxConfig) {
      this._lastSandboxConfig = sim.sandboxConfig;
      if (sim.sandboxConfig) {
        setValue(menu.left, sim.sandboxConfig.leftCount);
        setValue(menu.right, sim.sandboxConfig.rightCount);
        setValue(menu.weather, sim.sandboxConfig.weather);
        setValue(menu.terrain, sim.sandboxConfig.terrain);
        setValue(menu.boss, sim.sandboxConfig.boss);
      }
    }
    const activeQuality = uiState.activeQuality || uiState.effectiveQuality;
    if (activeQuality) {
      const label = QUALITY_PRESETS.find(({ id }) => id === activeQuality)?.label || activeQuality;
      const fpsText = Number.isFinite(uiState.fps) && uiState.fps > 0 ? ` · ${uiState.fps} FPS` : '';
      const prefix = uiState.quality === 'auto' ? `自动 → ${label}` : `当前画质 ${label}`;
      setText(menu.actualQuality, `${prefix}${fpsText}`);
    }
    if (menu.dialog.open) {
      this._updateBattleStats(menu.stats, sim);
      if (this._recentRound) {
        menu.recentHeading.classList.remove('hidden');
        menu.recentStats.root.classList.remove('hidden');
        setText(menu.recentHeading, `第 ${this._recentRound.round} 回合战报`);
        this._updateBattleStats(menu.recentStats, this._recentRound);
      }
    }
  }

  _makeBtn(label, kbd, extraClass, onClick) {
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

  _pickRandomOther(excludeA, excludeB) {
    const pool = COMMANDERS.filter((c) => c.id !== excludeA && c.id !== excludeB);
    const list = pool.length ? pool : COMMANDERS;
    return list[Math.floor(Math.random() * list.length)]?.id || COMMANDERS[0]?.id;
  }

  _makeSfFighterCard(slotIndex) {
    const isP1 = slotIndex === 0;
    const root = el('section', `sf-fighter-card ${isP1 ? 'p1' : 'p2'}`);
    const card = { root };
    root.tabIndex = 0;
    root.setAttribute('role', 'region');
    root.setAttribute('aria-label', isP1 ? '1P 左席统帅' : '2P 右席统帅');

    const head = el('div', 'sf-card-head');
    const sideLabel = el('span', 'sf-side-tag', isP1 ? '1P · 左席' : '2P · 右席');
    const activePill = el('span', 'sf-slot-indicator', isP1 ? '1P 选角中' : '点击切 2P');
    const tools = el('div', 'sf-card-tools');

    let autoRndBtn = null;
    if (!isP1) {
      autoRndBtn = el('button', 'sf-mini-btn sf-auto-rnd-btn', '首局随机: 关');
      autoRndBtn.type = 'button';
      autoRndBtn.title = '开启后，首局的右席统帅随机抽取；后续由获胜统帅守擂';
      autoRndBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.handlers.onToggleEnemyAutoRandom?.(!this._sfEnemyAutoRandom);
      });
      tools.appendChild(autoRndBtn);
    }

    const rndBtn = el('button', 'sf-mini-btn sf-rnd-btn', '🎲 随机');
    rndBtn.type = 'button';
    rndBtn.title = isP1 ? '随机切换 1P 统帅' : '随机切换 2P 统帅';
    rndBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this._sfHoverId = null;
      const picked = this._pickRandomOther(this._sfPlayerId, this._sfEnemyId);
      if (isP1) this.handlers.onSetPlayerCommander?.(picked);
      else this.handlers.onSetEnemyCommander?.(picked);
    });
    tools.appendChild(rndBtn);
    head.append(sideLabel, activePill, tools);

    const hero = el('div', 'sf-fighter-hero');
    const portraitFrame = el('div', 'sf-portrait-frame');
    const portraitSvg = el('div', 'sf-portrait-svg');
    const emblemPip = el('span', 'sf-emblem-pip');
    const previewTag = el('span', 'sf-preview-tag hidden', '预览');
    portraitFrame.append(portraitSvg, emblemPip, previewTag);

    const meta = el('div', 'sf-fighter-meta');
    const titleEl = el('div', 'sf-fighter-title', '');
    const nameEl = el('div', 'sf-fighter-name', '');
    const tagsRow = el('div', 'sf-fighter-tags');
    const factionPill = el('span', 'sf-tag sf-faction-pill', '');
    const rolePill = el('span', 'sf-tag sf-role-pill', '');
    const formationPill = el('span', 'sf-tag sf-formation-pill', '');
    formationPill.tabIndex = 0;
    const showFormationTip = () => {
      if (card._lastForm) this._showCommanderFormationTooltip(card._lastCmd, card._lastForm, null, formationPill);
    };
    formationPill.addEventListener('mouseenter', showFormationTip);
    formationPill.addEventListener('focus', showFormationTip);
    formationPill.addEventListener('mouseleave', () => this._hideStrategyTooltip());
    formationPill.addEventListener('blur', () => this._hideStrategyTooltip());
    formationPill.addEventListener('click', (e) => {
      e.stopPropagation();
      showFormationTip();
    });
    const weaponPill = el('span', 'sf-tag sf-weapon-pill', '');
    tagsRow.append(factionPill, rolePill, formationPill, weaponPill);
    meta.append(titleEl, nameEl, tagsRow);
    hero.append(portraitFrame, meta);

    const statsGrid = el('div', 'sf-stats-grid');
    const statBars = {};
    for (const [key, label] of SF_STAT_DEFS) {
      const row = el('div', 'sf-stat-row');
      const lbl = el('span', 'sf-stat-label', label);
      const track = el('div', 'sf-stat-track');
      const fill = el('div', 'sf-stat-fill');
      track.appendChild(fill);
      const val = el('span', 'sf-stat-val', '0');
      row.append(lbl, track, val);
      statsGrid.appendChild(row);
      statBars[key] = { fill, val };
    }

    const skillsBox = el('div', 'sf-skills-box');

    const passiveRow = el('div', 'sf-skill-row passive');
    const passiveHead = el('div', 'sf-skill-head');
    const passiveLockIcon = createIcon(LOCK_PASSIVE_ICON, 'mc-icon sf-skill-icon');
    const passiveTag = el('span', 'sf-skill-type lock', '锁定技');
    const passiveName = el('span', 'sf-skill-name', '');
    const passiveSub = el('span', 'sf-skill-meta', '');
    passiveHead.append(passiveLockIcon, passiveTag, passiveName, passiveSub);
    const passiveEffect = el('div', 'sf-skill-effect', '');
    passiveRow.append(passiveHead, passiveEffect);

    const activeRow = el('div', 'sf-skill-row active');
    const activeHead = el('div', 'sf-skill-head');
    const activeStarIcon = createIcon(SKILL_STAR_ICON, 'mc-icon sf-skill-icon');
    const activeTag = el('span', 'sf-skill-type burst', '统帅技');
    const activeName = el('span', 'sf-skill-name', '');
    const activeCd = el('span', 'sf-skill-meta', '');
    activeHead.append(activeStarIcon, activeTag, activeName, activeCd);
    const activeEffect = el('div', 'sf-skill-effect', '');
    activeRow.append(activeHead, activeEffect);

    skillsBox.append(passiveRow, activeRow);
    root.append(head, hero, statsGrid, skillsBox);

    root.addEventListener('click', () => {
      if (this._sfActiveSlot !== slotIndex) {
        this._sfActiveSlot = slotIndex;
        this._sfHoverId = null;
        this._syncSfSelect();
      }
    });

    return Object.assign(card, {
      slotIndex,
      activePill,
      autoRndBtn,
      portraitSvg,
      emblemPip,
      previewTag,
      titleEl,
      nameEl,
      factionPill,
      rolePill,
      formationPill,
      weaponPill,
      statBars,
      passiveName,
      passiveSub,
      passiveEffect,
      activeName,
      activeCd,
      activeEffect,
      _lastRenderedId: '',
    });
  }

  _renderCommanderPortrait(container, commander, { headshot = false, size = 168 } = {}) {
    const previous = container.querySelector('canvas');
    if (previous) this._portraitRenderer?.detachCardCanvas(previous);
    if (!commander) {
      container.replaceChildren();
      return;
    }

    try {
      if (this._portraitRenderer === undefined) this._portraitRenderer = new CommanderAvatarRenderer3D();
      if (this._portraitRenderer) {
        const canvas = el('canvas', 'commander-portrait-canvas');
        canvas.width = size;
        canvas.height = size;
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `${commander.fullName}的 3D 形象`);
        container.replaceChildren(canvas);
        if (headshot) {
          if (this._portraitRenderer.attachCardCanvas(canvas, commander, { headshot })) {
            this._portraitRenderer.start({ frameInterval: 1000 / 30, reducedMotion: this._reduceMotion });
            return;
          }
        } else if (this._portraitRenderer.drawPortrait(canvas, commander)) {
          return;
        }
      }
    } catch {
      this._portraitRenderer?.dispose();
      this._portraitRenderer = null;
    }

    container.innerHTML = renderCommanderAvatarSvg(commander);
  }

  _renderSfFighterCard(card, cmd, isPreview) {
    if (!card || !cmd) return;
    card.previewTag.classList.toggle('hidden', !isPreview);
    card.root.classList.toggle('is-preview', Boolean(isPreview));
    if (card._lastRenderedId === cmd.id) return;
    card._lastRenderedId = cmd.id;

    const faction = getFactionById(cmd.faction);
    card.root.style.setProperty('--cmd-color', cmd.color || '#facc15');
    card.root.style.setProperty('--cmd-accent', cmd.accent || '#fef08a');
    card.root.style.setProperty('--cmd-dark', cmd.darkColor || '#1e293b');
    card.root.style.setProperty('--faction-color', faction?.color || cmd.color || '#facc15');

    this._renderCommanderPortrait(card.portraitSvg, cmd, { headshot: true });
    card.emblemPip.innerHTML = renderCommanderEmblemSvg(cmd);
    setText(card.titleEl, cmd.title || '');
    setText(card.nameEl, cmd.name || '');
    setText(card.factionPill, faction?.shortName || cmd.faction || '');
    setText(card.rolePill, cmd.specialtyLabel || '');
    const defaultForm = HISTORICAL_FORMATIONS[COMMANDER_AI_PROFILES[cmd.id]?.formation] || null;
    card._lastCmd = cmd;
    card._lastForm = defaultForm;
    setText(card.formationPill, defaultForm?.nameZh || '');
    card.formationPill.classList.toggle('hidden', !defaultForm?.nameZh);
    setText(card.weaponPill, cmd.affinity?.weaponTag || cmd.doctrineLabel || '');

    for (const [key] of SF_STAT_DEFS) {
      const val = Math.max(0, Math.min(100, Number(cmd.stats?.[key]) || 0));
      setWidth(card.statBars[key].fill, val);
      setText(card.statBars[key].val, String(val));
    }

    setText(card.passiveName, cmd.passiveSkill?.name || '');
    setText(card.passiveSub, cmd.passiveSkill?.tag || '被动');
    setText(card.passiveEffect, cmd.passiveSkill?.effect || '');

    setText(card.activeName, cmd.commanderSkill?.name || '');
    setText(card.activeCd, cmd.commanderSkill?.cooldown || '');
    setText(card.activeEffect, cmd.commanderSkill?.effect || '');
  }

  _syncSfSelect() {
    if (!this._sfCards || this._sfCards.length < 2) return;
    const opponent = this._sfActiveSlot === 0 ? this._sfEnemyId : this._sfPlayerId;
    if (this._sfHoverId === opponent) this._sfHoverId = null;
    const p1Id = (this._sfActiveSlot === 0 && this._sfHoverId) ? this._sfHoverId : this._sfPlayerId;
    const p2Id = (this._sfActiveSlot === 1 && this._sfHoverId) ? this._sfHoverId : this._sfEnemyId;
    const p1Cmd = COMMANDER_BY_ID.get(p1Id) || COMMANDERS[0];
    const p2Cmd = COMMANDER_BY_ID.get(p2Id) || COMMANDERS[1] || COMMANDERS[0];

    this._renderSfFighterCard(this._sfCards[0], p1Cmd, this._sfActiveSlot === 0 && Boolean(this._sfHoverId) && this._sfHoverId !== this._sfPlayerId);
    this._renderSfFighterCard(this._sfCards[1], p2Cmd, this._sfActiveSlot === 1 && Boolean(this._sfHoverId) && this._sfHoverId !== this._sfEnemyId);

    this._sfCards[0].root.classList.toggle('is-active', this._sfActiveSlot === 0);
    this._sfCards[1].root.classList.toggle('is-active', this._sfActiveSlot === 1);
    setText(this._sfCards[0].activePill, this._sfActiveSlot === 0 ? '1P 选角中' : '点击切 1P');
    setText(this._sfCards[1].activePill, this._sfActiveSlot === 1 ? '2P 选角中' : '点击切 2P');

    if (this._sfCards[1].autoRndBtn) {
      this._sfCards[1].autoRndBtn.classList.toggle('active', this._sfEnemyAutoRandom);
      setText(this._sfCards[1].autoRndBtn, this._sfEnemyAutoRandom ? '首局随机: 开' : '首局随机: 关');
    }

    for (const [id, entry] of this._sfRosterTiles.entries()) {
      const isP1 = id === this._sfPlayerId;
      const isP2 = id === this._sfEnemyId;
      entry.tile.classList.toggle('is-p1', isP1);
      entry.tile.classList.toggle('is-p2', isP2);
      entry.tile.setAttribute('aria-disabled', String(id === opponent));
      entry.p1Badge.classList.toggle('hidden', !isP1);
      entry.p2Badge.classList.toggle('hidden', !isP2);
    }
  }

  _makeCommanderHudRow(sideClass, castleLabel) {
    const root = el('button', `commander-hud-row ${sideClass} hud-interactive hidden`);
    root.type = 'button';
    root.setAttribute('aria-label', '查看统帅介绍');
    const avatarFrame = el('span', 'commander-avatar-frame');
    const avatarSvg = el('span', 'commander-avatar-svg');
    const emblemPip = el('span', 'commander-avatar-emblem');
    avatarFrame.append(avatarSvg, emblemPip);

    const info = el('span', 'commander-hud-info');
    const nameEl = el('span', 'commander-hud-name', '');

    const passivePill = el('button', 'commander-passive-pill hud-interactive hidden');
    passivePill.type = 'button';
    const lockIcon = createIcon(LOCK_PASSIVE_ICON, 'mc-icon commander-passive-lock');
    const passiveName = el('span', 'commander-passive-name', '');
    const passiveStatus = el('span', 'commander-passive-status', '');
    passivePill.append(lockIcon, passiveName, passiveStatus);

    info.append(nameEl, castleLabel);
    root.append(avatarFrame, info);

    const state = {
      root,
      avatarFrame,
      avatarSvg,
      emblemPip,
      nameEl,
      passivePill,
      passiveName,
      passiveStatus,
      _lastCmdId: '',
      _lastHud: null,
    };

    this._bindCommanderHudTooltip(passivePill, () => {
      const cmd = COMMANDER_BY_ID.get(state._lastCmdId);
      if (cmd) this._showCommanderPassiveTooltip(cmd, state._lastHud, passivePill);
    });
    this._bindCommanderHudTooltip(root, () => {
      const cmd = COMMANDER_BY_ID.get(state._lastCmdId);
      if (cmd) this._showCommanderProfileTooltip(cmd, root);
    });
    return state;
  }

  _bindCommanderHudTooltip(button, showTip) {
    button.addEventListener('mouseenter', showTip);
    button.addEventListener('mouseleave', () => this._hideStrategyTooltip());
    button.addEventListener('focus', showTip);
    button.addEventListener('blur', () => this._hideStrategyTooltip());
    button.addEventListener('click', () => {
      button.focus({ preventScroll: true });
      showTip();
    });
    button.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || this.refs.strategyTooltip.classList.contains('hidden')) return;
      event.stopPropagation();
      this._hideStrategyTooltip();
    });
  }

  _makeCommanderStrip(sideClass) {
    const root = el('div', `commander-strip ${sideClass}`);
    const doctrineBadge = el('span', 'commander-doctrine hidden', '');
    doctrineBadge.title = '统帅流派';

    const orderBadge = el('span', 'commander-order guard');
    const orderLabel = el('span', 'commander-order-label', '军令');
    const orderText = el('b', 'commander-order-text', '防御');
    orderBadge.append(orderLabel, orderText);

    const formationBadge = el('button', 'commander-formation-badge hud-interactive hidden');
    formationBadge.type = 'button';
    const formationLabel = el('span', 'commander-formation-label', '阵法');
    const formationText = el('b', 'commander-formation-text', '');
    formationBadge.append(formationLabel, formationText);

    const strategies = el('div', `active-strategy-list ${sideClass}`);
    strategies.classList.add('hidden');
    strategies.append(el('span', 'active-strategy-label', '生效谋略'));

    root.append(orderBadge, doctrineBadge, formationBadge);
    const strip = {
      root,
      doctrineBadge,
      formationBadge,
      formationText,
      orderBadge,
      orderText,
      strategies,
      strategySlots: [],
      _lastForm: null,
      _lastCmd: null,
      _lastHud: null,
    };
    this._bindCommanderHudTooltip(formationBadge, () => {
      if (strip._lastForm) this._showCommanderFormationTooltip(strip._lastCmd, strip._lastForm, strip._lastHud, formationBadge);
    });
    return strip;
  }

  _updateCommanderHud(panel, sim, side) {
    const hudRow = panel.commanderHud;
    const strip = panel.commander;
    const hud = sim.getCommanderHudState?.(side);
    const cmd = hud?.commanderId ? COMMANDER_BY_ID.get(hud.commanderId) : null;
    this._updateCommanderCast(panel.cast, sim, cmd, hud, side);

    if (hudRow) {
      hudRow.passivePill.classList.toggle('hidden', !cmd);
      if (cmd) {
        hudRow.root.classList.remove('hidden');
        hudRow._lastHud = hud;
        if (hudRow._lastCmdId !== cmd.id) {
          hudRow._lastCmdId = cmd.id;
          panel.root.style.setProperty('--cmd-color', cmd.color || '#facc15');
          panel.root.style.setProperty('--cmd-accent', cmd.accent || '#fef08a');
          panel.root.style.setProperty('--cmd-dark', cmd.darkColor || '#1e293b');
          this._renderCommanderPortrait(hudRow.avatarSvg, cmd, { headshot: true, size: 96 });
          hudRow.emblemPip.innerHTML = renderCommanderEmblemSvg(cmd);
          setText(hudRow.nameEl, cmd.name || '');
          hudRow.root.setAttribute('aria-label', `查看${cmd.fullName}的介绍`);
          setText(hudRow.passiveName, cmd.passiveSkill?.name || '');
        }
        const rawStatus = hud?.passiveStatus || (hud?.stacks > 0 ? `${hud.stacks}层` : '');
        const pText = rawStatus && rawStatus !== cmd.passiveSkill?.name ? rawStatus : '常驻';
        setText(hudRow.passiveStatus, pText);
      } else {
        hudRow.root.classList.add('hidden');
      }
    }

    if (!strip) return;

    const doctrineName = DOCTRINE_META[sim.formation?.[side]]?.nameZh || '';
    setText(strip.doctrineBadge, doctrineName);
    strip.doctrineBadge.classList.toggle('hidden', !doctrineName);

    const form = getCommanderFormation(sim, side);
    strip._lastForm = form;
    strip._lastCmd = cmd;
    strip._lastHud = hud;
    if (form?.nameZh) {
      strip.formationBadge.classList.remove('hidden');
      setText(strip.formationText, form.nameZh);
      strip.formationBadge.setAttribute('aria-label', `查看${form.nameZh}阵法简介`);
    } else {
      strip.formationBadge.classList.add('hidden');
    }

    const rallying = Boolean(sim.rallying?.[side]);
    const posture = sim.posture?.[side] ?? Posture.Guard;
    const pTimer = sim.postureTimer?.[side] ?? 0;

    if (rallying) {
      setClassName(strip.orderBadge, 'commander-order rally');
      const usedPop = sim.getUsedPopulation?.(side) ?? 0;
      const budget = sim.getPopulationBudget?.(side) ?? 0;
      const target = Math.min(budget, (sim.rallyThreshold?.[side] ?? 13) * 4);
      setText(strip.orderText, target > 0 ? `集结 ${usedPop}/${target}` : '集结');
      setTitle(strip.orderBadge, '统帅指令：部队正在阵前集结，达到目标人口后发起进攻');
    } else if (posture === Posture.Attack) {
      setClassName(strip.orderBadge, 'commander-order attack');
      setText(strip.orderText, POSTURE_META[Posture.Attack]?.nameZh || '进攻');
      setTitle(strip.orderBadge, '整军指令：进攻。各兵种以卡片上的军令为准');
    } else if (posture === Posture.Retreat) {
      setClassName(strip.orderBadge, 'commander-order retreat');
      const base = POSTURE_META[Posture.Retreat]?.nameZh || '撤退';
      setText(strip.orderText, pTimer > 0.05 ? `${base} ${pTimer.toFixed(1)}s` : base);
      setTitle(strip.orderBadge, '统帅指令：前排失守，暂避锋芒撤退重整');
    } else {
      setClassName(strip.orderBadge, 'commander-order guard');
      const base = POSTURE_META[Posture.Guard]?.nameZh || '防御';
      setText(strip.orderText, pTimer > 0.05 ? `${base} ${pTimer.toFixed(1)}s` : base);
      setTitle(strip.orderBadge, '统帅指令：列阵防御敌军攻势');
    }

    const timers = sim.strategyTimer?.[side];
    let slotIdx = 0;
    if (timers) {
      for (const meta of STRATEGY_META) {
        const t = timers[meta.id] ?? 0;
        if (t <= 0) continue;
        let slot = strip.strategySlots[slotIdx++];
        if (!slot) {
          const root = el('span', 'active-strategy-chip');
          const icon = createIcon('', 'mc-icon active-strategy-icon');
          const name = el('span', 'active-strategy-name');
          const timer = el('span', 'active-strategy-timer');
          root.append(icon, name, timer);
          strip.strategies.append(root);
          slot = { root, icon, name, timer, _lastId: -1 };
          strip.strategySlots.push(slot);
        }
        slot.root.classList.remove('hidden');
        if (slot._lastId !== meta.id) {
          slot.icon.innerHTML = STRATEGY_ICONS[meta.id] || '';
          setText(slot.name, meta.nameZh);
          setTitle(slot.root, `生效谋略：${meta.nameZh} — ${meta.desc || ''}`);
          slot._lastId = meta.id;
        }
        setText(slot.timer, `${(Math.ceil(t * 10) / 10).toFixed(1)}s`);
      }
    }
    strip.strategies.classList.toggle('hidden', slotIdx === 0);
    while (slotIdx < strip.strategySlots.length) {
      const slot = strip.strategySlots[slotIdx++];
      slot.root.classList.add('hidden');
      slot._lastId = -1;
    }
  }

  _makeTeamPanel(side) {
    const root = el('section', `castle-panel ${side} glass-panel`);
    const teamName = side === 'left' ? '蓝方' : '红方';
    root.setAttribute('aria-label', `${teamName}战况`);
    const heading = el('header', 'castle-heading');
    const label = el('span', 'team-label');
    const level = el('small', 'castle-level', 'Lv.1');
    const name = el('span', 'team-name', '堡垒');
    label.append(name);
    const health = el('div', 'castle-health');
    const hp = el('span', 'hp-wrap');
    const hpText = el('strong', 'hp-text');
    const hpMax = el('span', 'hp-max');
    hp.append(hpText, hpMax);
    const track = el('div', 'hp-track');
    const fill = el('div', 'hp-fill');
    const trail = el('div', 'hp-trail');
    track.append(trail, fill);
    const healthLine = el('div', 'castle-health-line');
    healthLine.append(el('span', 'castle-health-label', '城防'), hp);
    health.append(healthLine, track);
    const commanderHud = this._makeCommanderHudRow(side, label);
    const badge = el('div', 'castle-heading-badge');
    badge.append(el('span', 'castle-side-label', teamName), level);
    heading.append(commanderHud.root, badge);
    const castRoot = el('button', 'commander-cast hud-interactive');
    castRoot.type = 'button';
    const castEmblem = el('span', 'commander-cast-emblem');
    const castSkill = el('strong', 'commander-cast-skill');
    const castStatus = el('span', 'commander-cast-status');
    castRoot.append(castEmblem, castSkill, castStatus);
    const cast = { root: castRoot, emblem: castEmblem, skill: castSkill, status: castStatus, commanderId: null, instant: null };
    this._bindCommanderHudTooltip(castRoot, () => {
      const cmd = COMMANDER_BY_ID.get(cast.commanderId);
      if (cmd) this._showCommanderSkillTooltip(cmd, cast.skillState, castRoot, true);
    });
    const stats = el('div', 'castle-stats');
    const values = ['存活', '人口', '谋略'].map((title, i) => {
      const chip = el('span', i === 2 ? 'stat-chip sp' : 'stat-chip');
      const value = el('b');
      chip.append(el('span', 'label', title), value);
      stats.append(chip);
      return value;
    });
    const commander = this._makeCommanderStrip(side);
    const training = this._makeTrainingCards(side);
    const tactics = el('div', 'castle-tactics');
    tactics.setAttribute('role', 'group');
    tactics.setAttribute('aria-label', '战术详情');
    tactics.append(commander.root, commanderHud.passivePill, castRoot, commander.strategies);
    const field = el('div', 'castle-forces');
    field.append(stats, training.root);
    root.append(heading, health, field, tactics);
    return { root, name, level, hpText, hpMax, fill, trail, values, commanderHud, cast, commander, training };
  }

  _pulse(node, color, scale = 1) {
    if (this._reduceMotion.matches || !node.animate) return;
    node.animate([
      { transform: `scale(${scale})`, boxShadow: `inset 0 0 18px ${color}, 0 0 10px ${color}` },
      { transform: 'scale(1)' },
    ], { duration: 420, easing: 'ease-out' });
  }

  _showCastleHit(panel, side) {
    if (this._reduceMotion.matches || !panel.root.animate || panel.hitAnimations?.[0].playState === 'running') return;

    const direction = side === 0 ? -1 : 1;
    const shake = panel.root.animate([
      { transform: 'translateX(0)', boxShadow: 'inset 0 0 16px #ff674d90' },
      { transform: `translateX(${4 * direction}px)`, offset: 0.17 },
      { transform: `translateX(${-3 * direction}px)`, offset: 0.36 },
      { transform: `translateX(${2 * direction}px)`, offset: 0.57 },
      { transform: 'translateX(0)' },
    ], { duration: 290, easing: 'ease-out' });
    const flash = panel.commanderHud.avatarFrame.animate([
      { filter: 'brightness(1.8) saturate(1.25)', boxShadow: '0 0 10px #ff674db0' },
      { filter: 'brightness(1)' },
    ], { duration: 260, easing: 'ease-out' });
    panel.hitAnimations = [shake, flash];
  }

  showUnitSoul(side, role, generation) {
    if (this._reduceMotion.matches || this.isTitleOpen()) return;
    const entry = this.refs.teams[side]?.training.cards.find(card => card.role === role);
    if (!entry?.card.animate) return;

    const active = entry.card.querySelectorAll('.unit-card-soul').length;
    if (active >= 3) return;
    const drift = [0, -13, 13][active];
    const soul = createIcon(UNIT_SOUL_ICON, 'unit-card-soul');
    soul.dataset.roundGeneration = generation;
    entry.card.append(soul);
    const rise = soul.animate([
      { transform: 'translate(-50%, 4px) scale(.6)', opacity: 0 },
      { transform: `translate(calc(-50% + ${drift / 2}px), -10px) scale(1)`, opacity: 1, offset: 0.24 },
      { transform: `translate(calc(-50% + ${drift}px), -56px) scale(.72)`, opacity: 0 },
    ], { duration: 850, easing: 'ease-out' });
    rise.onfinish = rise.oncancel = () => soul.remove();
  }

  _makeTrainingCards(sideClass) {
    const root = el('div', `training-strip ${sideClass}`);
    const cards = [];
    for (let roleIdx = 0; roleIdx < ROLE_BADGES.length; roleIdx++) {
      const def = ROLE_BADGES[roleIdx];
      const card = el(sideClass === 'left' ? 'button' : 'div', `training-card ${def.cls} idle`);
      if (sideClass === 'left') { card.type = 'button'; card.disabled = true; }
      setTitle(card, `${def.title} · 在场数量与训练进度`);
      card.setAttribute('aria-label', def.title);

      const top = el('div', 'training-card-top');
      const roleWrap = el('span', 'training-role-wrap');
      roleWrap.append(
        createIcon(ROLE_ICONS[def.role], 'mc-icon training-icon'),
        el('span', 'training-role', def.label),
      );
      if (sideClass === 'left') {
        const hk = RECRUIT_HOTKEYS[roleIdx] || '';
        if (hk) {
          roleWrap.appendChild(el('span', 'training-hotkey', hk));
        }
        card.addEventListener('click', () => {
          if (root.classList.contains('manual-mode')) {
            this.handlers.onRecruitUnit?.(def.role);
          }
        });
      }
      const state = el('span', 'training-state', '待命');
      const count = el('b', 'role-count', '0');
      const command = el('span', 'hud-role-order', '待机');
      top.append(roleWrap, count);

      const track = el('div', 'training-track');
      const fill = el('div', 'training-fill');
      track.appendChild(fill);

      card.append(top, command, state, track);
      root.appendChild(card);
      cards.push({ role: def.role, title: def.title, card, command, state, fill, count });
    }
    return { root, cards };
  }

  _updateTrainingCards(cards, sim, side) {
    if (!cards) return;
    const orders = sim.training?.[side];
    const queue = sim.recruitQueue?.[side];
    const qCount = sim.recruitCount?.[side] ?? 0;

    for (let i = 0; i < cards.length; i++) {
      const entry = cards[i];
      const role = entry.role;
      const posture = sim.getRolePosture(side, role);
      const command = ROLE_ORDER_LABELS[posture];
      if (entry.command.dataset.posture !== String(posture)) {
        entry.command.dataset.posture = posture;
        setText(entry.command, command);
        setTitle(entry.card, `${entry.title} · ${command} · 在场数量与训练进度`);
        entry.card.setAttribute('aria-label', `${entry.title}：${command}`);
      }
      const order = orders?.[role];
      const total = Math.max(0.1, ROLE_META[role]?.trainingTime ?? 1.0);

      if (order && order.active) {
        const rem = Math.max(0, order.remaining ?? 0);
        const pct = Math.max(0, Math.min(100, ((total - rem) / total) * 100));
        entry.card.classList.add('active');
        entry.card.classList.remove('queued', 'idle');
        setText(entry.state, `${rem.toFixed(1)}s`);
        setWidth(entry.fill, pct);
      } else {
        let queuePos = -1;
        if (queue && qCount > 0) {
          for (let q = 0; q < qCount; q++) {
            if (queue[q] === role) {
              queuePos = q + 1;
              break;
            }
          }
        }
        entry.card.classList.remove('active');
        setWidth(entry.fill, 0);
        if (queuePos > 0) {
          entry.card.classList.add('queued');
          entry.card.classList.remove('idle');
          setText(entry.state, `排#${queuePos}`);
        } else {
          entry.card.classList.remove('queued');
          entry.card.classList.add('idle');
          setText(entry.state, '待命');
        }
      }
    }
  }

  _positionFloatingTooltip(anchorEl, preferBelow = false) {
    const { strategyTooltip } = this.refs;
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

  _showStrategyTooltip(meta, cardEl) {
    const { strategyTooltip, ttIcon, ttName, ttCost, ttEn, ttDesc, ttMeta } = this.refs;
    if (!strategyTooltip) return;
    strategyTooltip.style.removeProperty('--cmd-color');
    strategyTooltip.classList.remove('is-commander-tip');
    if (ttIcon) ttIcon.innerHTML = STRATEGY_ICONS[meta.id] || '';
    setText(ttName, `#${meta.id + 1} ${meta.nameZh}`);
    setText(ttCost, `◆${meta.cost}`);
    setText(ttEn, '');
    setText(ttDesc, meta.desc || '');
    setText(ttMeta, meta.duration ? `持续时间: ${meta.duration}秒` : '即时生效');
    strategyTooltip.classList.remove('hidden');
    this._positionFloatingTooltip(cardEl, false);
  }

  _showCommanderProfileTooltip(cmd, anchorEl) {
    const { strategyTooltip, ttIcon, ttName, ttCost, ttEn, ttDesc, ttMeta } = this.refs;
    strategyTooltip.style.setProperty('--cmd-color', cmd.color || '#facc15');
    strategyTooltip.classList.add('is-commander-tip');
    ttIcon.innerHTML = renderCommanderEmblemSvg(cmd);
    setText(ttName, cmd.fullName);
    setText(ttCost, cmd.specialtyLabel);
    setText(ttEn, cmd.affinity?.weaponName || '');
    setText(ttDesc, cmd.bio || '');
    setText(ttMeta, cmd.affinity?.weaponBonus || '');
    strategyTooltip.classList.remove('hidden');
    this._positionFloatingTooltip(anchorEl, true);
  }

  _showCommanderFormationTooltip(cmd, form, hud, anchorEl) {
    const { strategyTooltip, ttIcon, ttName, ttCost, ttEn, ttDesc, ttMeta } = this.refs;
    if (!strategyTooltip || !form) return;
    strategyTooltip.style.setProperty('--cmd-color', cmd?.color || '#facc15');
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
    this._positionFloatingTooltip(anchorEl, true);
  }

  _showCommanderPassiveTooltip(cmd, hud, anchorEl) {
    const { strategyTooltip, ttIcon, ttName, ttCost, ttEn, ttDesc, ttMeta } = this.refs;
    if (!strategyTooltip || !cmd) return;
    strategyTooltip.style.setProperty('--cmd-color', cmd.color || '#facc15');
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
    this._positionFloatingTooltip(anchorEl, true);
  }

  _showCommanderSkillTooltip(cmd, status, anchorEl, inspect = false) {
    const { strategyTooltip, ttIcon, ttName, ttCost, ttEn, ttDesc, ttMeta } = this.refs;
    if (!strategyTooltip || !cmd) return;
    strategyTooltip.style.setProperty('--cmd-color', cmd.color || '#facc15');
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
    this._positionFloatingTooltip(anchorEl, inspect);
  }

  _hideStrategyTooltip() {
    this.refs.strategyTooltip?.classList.add('hidden');
  }

  _makeOverlayStat(label, value, iconSvg) {
    const root = el('div', 'overlay-stat');
    const k = el('div', 'k');
    if (iconSvg) k.appendChild(createIcon(iconSvg, 'mc-icon overlay-stat-icon'));
    k.appendChild(document.createTextNode(label));
    const v = el('div', 'v', value);
    root.append(k, v);
    return { root, val: v };
  }

  _makeMatchup() {
    const root = el('section', 'matchup-overlay hidden');
    root.setAttribute('aria-label', '回合对阵');
    const header = el('div', 'matchup-header');
    const heading = el('h2', 'matchup-heading');
    header.append(heading);

    const stage = el('div', 'matchup-stage');
    const makeFighter = (side, team, tagText) => {
      const card = el('div', `matchup-fighter ${side === 0 ? 'side-p1' : 'side-p2'}`);
      const topRow = el('div', 'matchup-fighter-top');
      const playerTag = el('span', `matchup-player-tag ${side === 0 ? 'p1' : 'p2'}`, tagText);
      const status = el('span', 'matchup-side', team);
      topRow.append(playerTag, status);
      const name = el('strong', 'matchup-name');
      const title = el('span', 'matchup-title');
      const portrait = el('div', 'matchup-portrait');
      const canvas = document.createElement('canvas');
      canvas.className = 'matchup-model-canvas';
      canvas.width = 280;
      canvas.height = 280;
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `${tagText} 统帅 3D 模型`);
      const fallback = el('div', 'matchup-fallback hidden');
      portrait.append(canvas, fallback);
      card.append(topRow, name, title, portrait);
      return {
        side,
        team,
        tagText,
        card,
        playerTag,
        status,
        name,
        title,
        portrait,
        canvas,
        fallback,
        attached3d: false,
        id: undefined,
        locked: false,
      };
    };

    const cards = [makeFighter(0, '左席', '1P'), makeFighter(1, '右席', '2P')];

    const center = el('div', 'matchup-center');
    const vs = el('strong', 'matchup-vs', 'VS');
    const rosterFrame = el('div', 'matchup-roster-frame');
    const rosterGrid = el('div', 'matchup-roster-grid');
    const rosterTiles = new Map();

    for (const cmd of COMMANDERS) {
      const tile = el('div', 'matchup-roster-tile');
      tile.dataset.id = cmd.id;
      tile.style.setProperty('--tile-color', cmd.color);
      const tileCanvas = document.createElement('canvas');
      tileCanvas.className = 'matchup-tile-canvas';
      tileCanvas.width = 88;
      tileCanvas.height = 88;
      tileCanvas.setAttribute('aria-hidden', 'true');
      const tileFallback = el('div', 'matchup-tile-fallback hidden');
      const tileName = el('span', 'matchup-tile-name', cmd.name);
      const p1Tag = el('span', 'matchup-cursor-tag p1', '1P');
      const p2Tag = el('span', 'matchup-cursor-tag p2', '2P');
      tile.append(tileCanvas, tileFallback, tileName, p1Tag, p2Tag);
      rosterGrid.appendChild(tile);
      rosterTiles.set(cmd.id, { tile, canvas: tileCanvas, fallback: tileFallback, cmd });
    }

    rosterFrame.appendChild(rosterGrid);
    center.append(vs, rosterFrame);
    stage.append(cards[0].card, center, cards[1].card);
    root.append(header, stage);
    return {
      root,
      heading,
      vs,
      cards,
      rosterTiles,
      rosterRendered: false,
      hideTimer: null,
      schedules: null,
      activeTiles: [null, null],
      display: null,
    };
  }

  _buildMatchupSchedule(targetId, { steps, totalMs, avoidIds = [] }) {
    const times = [];
    const ids = [];
    const pool = COMMANDERS.map(c => c.id);
    if (pool.length === 0) return { times: [0], ids: [targetId], lockTime: totalMs };

    let weightSum = 0;
    const weights = [];
    for (let i = 0; i < steps; i++) {
      const t = i / Math.max(1, steps - 1);
      const w = 0.62 + t * t * 1.65;
      weights.push(w);
      weightSum += w;
    }

    let acc = 0;
    let prevId = null;
    for (let i = 0; i < steps; i++) {
      times.push(acc);
      let candidates = pool.filter(id => id !== prevId);
      if (i === steps - 1) {
        const finalAvoid = new Set([prevId, targetId, ...avoidIds]);
        const filtered = pool.filter(id => !finalAvoid.has(id));
        if (filtered.length > 0) candidates = filtered;
      }
      const chosen = candidates[Math.floor(Math.random() * candidates.length)] || targetId;
      ids.push(chosen);
      prevId = chosen;
      acc += (weights[i] / weightSum) * totalMs;
    }
    return { times, ids, lockTime: totalMs };
  }

  _ensureMatchupRosterRendered() {
    const matchup = this.refs.matchup;
    if (matchup.rosterRendered) return;
    matchup.rosterRendered = true;
    for (const entry of matchup.rosterTiles.values()) {
      let drawn = false;
      try {
        if (this._portraitRenderer === undefined) this._portraitRenderer = new CommanderAvatarRenderer3D();
        if (this._portraitRenderer) {
          drawn = this._portraitRenderer.drawPortrait(entry.canvas, entry.cmd, { headshot: true });
        }
      } catch {
        this._portraitRenderer?.dispose();
        this._portraitRenderer = null;
      }
      if (drawn) {
        entry.canvas.classList.remove('hidden');
        entry.fallback.classList.add('hidden');
      } else {
        entry.canvas.classList.add('hidden');
        entry.fallback.classList.remove('hidden');
        entry.fallback.innerHTML = renderCommanderAvatarSvg(entry.cmd);
      }
    }
  }

  showMatchup(plan) {
    const matchup = this.refs.matchup;
    if (matchup.hideTimer) {
      clearTimeout(matchup.hideTimer);
      matchup.hideTimer = null;
    }
    matchup.plan = plan;
    matchup.loser = plan.winner === null ? null : 1 - plan.winner;
    const reduced = this._reduceMotion.matches;
    const lock0 = reduced ? 320 : 1480;
    const lock1 = reduced ? 480 : 1850;
    const freezeMs = reduced ? 720 : 900;
    const totalDuration = lock1 + freezeMs;

    matchup.schedules = [
      this._buildMatchupSchedule(plan.commanders[0], {
        steps: reduced ? 4 : 16,
        totalMs: lock0,
        avoidIds: [plan.commanders[1]],
      }),
      this._buildMatchupSchedule(plan.commanders[1], {
        steps: reduced ? 6 : 20,
        totalMs: lock1,
        avoidIds: [plan.commanders[0]],
      }),
    ];
    matchup.activeTiles = [null, null];

    matchup.root.classList.remove('hidden', 'leaving', 'locked');
    matchup.root.classList.add('drawing');
    this._ensureMatchupRosterRendered();

    for (const tileEntry of matchup.rosterTiles.values()) {
      tileEntry.tile.classList.remove('is-p1', 'is-p2', 'is-locked');
    }

    for (const [side, fighter] of matchup.cards.entries()) {
      fighter.id = undefined;
      fighter.locked = false;
      fighter.card.classList.remove('locked', 'rolling');
      const initialId = matchup.schedules[side].ids[0] || plan.commanders[side];
      const initialCmd = COMMANDER_BY_ID.get(initialId) || COMMANDERS[side] || COMMANDERS[0];
      let attached = false;
      try {
        if (this._portraitRenderer === undefined) this._portraitRenderer = new CommanderAvatarRenderer3D();
        if (this._portraitRenderer) {
          this._portraitRenderer.detachCardCanvas(fighter.canvas);
          attached = this._portraitRenderer.attachCardCanvas(fighter.canvas, initialCmd, {
            headshot: false,
            facing: side === 0 ? 1 : -1,
          });
          if (attached) {
            this._portraitRenderer.start({ frameInterval: 1000 / 30, reducedMotion: this._reduceMotion });
          }
        }
      } catch {
        this._portraitRenderer?.dispose();
        this._portraitRenderer = null;
      }
      fighter.attached3d = attached;
      fighter.canvas.classList.toggle('hidden', !attached);
      fighter.fallback.classList.toggle('hidden', attached);
      if (!attached && initialCmd) {
        fighter.fallback.innerHTML = renderCommanderAvatarSvg(initialCmd);
      }
    }

    this.updateMatchup(0);
    return totalDuration;
  }

  updateMatchup(elapsed) {
    const matchup = this.refs.matchup;
    const { plan, schedules } = matchup;
    if (!plan || !schedules) return;

    const states = [0, 1].map((side) => {
      const sched = schedules[side];
      const locked = elapsed >= sched.lockTime;
      let id = plan.commanders[side];
      if (!locked) {
        let idx = 0;
        for (let i = 1; i < sched.times.length; i++) {
          if (elapsed >= sched.times[i]) idx = i;
          else break;
        }
        id = sched.ids[idx] || id;
      }
      return { id, locked };
    });

    const bothLocked = states[0].locked && states[1].locked;
    matchup.root.classList.toggle('drawing', !bothLocked);
    matchup.root.classList.toggle('locked', bothLocked);
    const heading = `第 ${plan.round} 回合 · ${bothLocked ? '对阵锁定' : '随机抽取对阵'}`;
    setText(matchup.heading, heading);

    const fighters = matchup.cards.map((fighter, side) => {
      const { id, locked } = states[side];
      const commander = COMMANDER_BY_ID.get(id) || COMMANDERS[side] || COMMANDERS[0];
      const justLocked = locked && !fighter.locked;
      const changed = fighter.id !== commander.id;

      fighter.card.classList.toggle('rolling', !locked);
      fighter.card.classList.toggle('locked', locked);

      let statusText = side === 0 ? '1P 蓝方' : '2P 红方';
      if (plan.winner !== null) {
        if (side === plan.winner) statusText = '守擂';
        else statusText = locked ? '新挑战者' : '抽取中';
      } else if (!locked) {
        statusText = '抽取中';
      }

      const name = commander?.name || `${fighter.team}统帅`;
      const title = commander?.title || '';
      setText(fighter.status, statusText);
      setText(fighter.name, name);
      setText(fighter.title, title);

      if (changed || justLocked) {
        fighter.id = commander.id;
        fighter.locked = locked;
        fighter.card.style.setProperty('--fighter-color', commander.color || '#aab8cd');
        fighter.canvas.setAttribute('aria-label', `${commander.fullName}的 3D 模型`);
        if (fighter.attached3d && this._portraitRenderer) {
          this._portraitRenderer.setCardCommander(fighter.canvas, commander, {
            boost: justLocked ? 0.9 : 0.25,
          });
        } else {
          fighter.fallback.innerHTML = renderCommanderAvatarSvg(commander);
        }

        const tileClass = side === 0 ? 'is-p1' : 'is-p2';
        const prevTileId = matchup.activeTiles[side];
        if (prevTileId && prevTileId !== commander.id) {
          matchup.rosterTiles.get(prevTileId)?.tile.classList.remove(tileClass, 'is-locked');
        }
        const nextTile = matchup.rosterTiles.get(commander.id)?.tile;
        if (nextTile) {
          nextTile.classList.add(tileClass);
          nextTile.classList.toggle('is-locked', locked);
        }
        matchup.activeTiles[side] = commander.id;

        if (justLocked) {
          this.handlers.onMatchupLock?.(bothLocked);
        } else if (elapsed > 0 && !locked) {
          this.handlers.onMatchupTick?.(side);
        }
      }

      return { name, title, status: statusText, color: commander?.accent };
    });

    matchup.display = { heading, drawing: !bothLocked, fighters };
  }

  getMatchupDisplay() {
    return this.refs.matchup.display;
  }

  hideMatchup({ animate = false } = {}) {
    const matchup = this.refs.matchup;
    if (matchup.hideTimer) {
      clearTimeout(matchup.hideTimer);
      matchup.hideTimer = null;
    }
    matchup.display = null;

    const finishHide = () => {
      matchup.hideTimer = null;
      for (const fighter of matchup.cards) {
        if (fighter.attached3d) {
          this._portraitRenderer?.detachCardCanvas(fighter.canvas);
          fighter.attached3d = false;
        }
      }
      matchup.root.classList.add('hidden');
      matchup.root.classList.remove('leaving', 'locked', 'drawing');
    };

    if (animate && !this._reduceMotion.matches && !matchup.root.classList.contains('hidden')) {
      matchup.root.classList.add('leaving');
      matchup.hideTimer = setTimeout(finishHide, 360);
    } else {
      finishHide();
    }
  }

  showCommanderCast(sim, side, commanderId) {
    const card = this.refs.teams[side]?.cast;
    const commander = COMMANDER_BY_ID.get(commanderId);
    if (!card || !commander || this._titleVisible) return;
    const hud = sim.getCommanderHudState(side);
    if (hud.activeRemaining === 0) {
      card.instant = { commanderId, generation: sim.roundGeneration, until: sim.battleTime + 1.65 };
    }
    this._updateCommanderCast(card, sim, commander, hud, side);
  }

  _updateCommanderCast(card, sim, commander, hud, side) {
    const remaining = hud?.activeRemaining ?? 0;
    const instant = card.instant;
    const showInstant = sim.state === RunState.Fighting && instant && instant.commanderId === commander?.id &&
      instant.generation === sim.roundGeneration && sim.battleTime < instant.until;
    if (!showInstant) card.instant = null;
    card.root.classList.toggle('is-visible', Boolean(commander));
    card.root.classList.toggle('is-active', Boolean(commander && (remaining > 0 || showInstant)));
    if (!commander) return;
    const status = sim.getCommanderSkillStatus(side);
    card.skillState = status;

    if (card.commanderId !== commander.id) {
      card.commanderId = commander.id;
      card.root.style.setProperty('--skill-color', commander.color);
      card.emblem.innerHTML = renderCommanderEmblemSvg(commander);
      setText(card.skill, hud.activeSkillName);
      card.root.setAttribute('aria-label', `查看${commander.name}的统帅技「${hud.activeSkillName}」`);
    }
    const seconds = value => `${(Math.ceil(value * 10) / 10).toFixed(1)}s`;
    setText(card.status, remaining > 0 ? seconds(remaining) : showInstant ? '已施放'
      : status.cooldown > 0 ? `冷却 ${seconds(status.cooldown)}` : status.ready ? '就绪' : '待命');
  }

  flashAction(name) {
    const map = {
      commanderSkill: [this.refs.commanderSkillBtn, this.refs.commanderSkillCard],
      volley: [this.refs.volleyBtn],
      fireRain: [this.refs.fireRainBtn],
      gust: [this.refs.gustBtn],
      tornado: [this.refs.tornadoBtn],
      pause: [this.refs.pauseBtn],
      reset: [this.refs.resetBtn],
    };
    const targets = map[name];
    if (!targets) return;
    for (const btn of targets) {
      if (!btn) continue;
      btn.classList.remove('flash');
      void btn.offsetWidth;
      btn.classList.add('flash');
      setTimeout(() => btn.classList.remove('flash'), 260);
    }
  }

  isTitleOpen() {
    return Boolean(this._titleVisible);
  }

  hideTitleScreen() {
    this._titleVisible = false;
    this.refs.titleOverlay?.classList.remove('visible');
  }

  setCommanders(playerId, enemyId, opts = {}) {
    if (playerId && COMMANDER_BY_ID.has(playerId)) {
      this._sfPlayerId = playerId;
      if (this.refs.menu?.playerCmd) setValue(this.refs.menu.playerCmd, playerId);
    }
    if (typeof opts.enemyAutoRandom === 'boolean') {
      this._sfEnemyAutoRandom = opts.enemyAutoRandom;
    }
    if (enemyId && COMMANDER_BY_ID.has(enemyId)) {
      this._sfEnemyId = enemyId;
    }
    if (this.refs.menu?.enemyCmd) {
      setValue(this.refs.menu.enemyCmd, this._sfEnemyAutoRandom ? 'random' : this._sfEnemyId);
    }
    if (this.refs.menu) {
      for (const option of this.refs.menu.playerCmd.options) option.disabled = option.value === this._sfEnemyId;
      for (const option of this.refs.menu.enemyCmd.options) option.disabled = option.value === this._sfPlayerId;
    }
    this._syncSfSelect();
  }

  setCameraSpeed(level) {
    const idx = Math.max(0, Math.min(2, Math.round(Number(level) || 0)));
    if (this._settingStates.get('setCameraSpeed') === idx) return;
    this._settingStates.set('setCameraSpeed', idx);
    if (this.refs.cameraSpeedSlider) {
      this.refs.cameraSpeedSlider.value = String(idx);
      this.refs.cameraSpeedSlider.style.setProperty('--vol-pct', `${idx * 50}%`);
    }
    if (this.refs.cameraSpeedTicks) {
      [...this.refs.cameraSpeedTicks.children].forEach((node, i) => {
        node.classList.toggle('active', i === idx);
      });
    }
  }

  setCameraPreset(preset) {
    if (this._settingStates.get('setCameraPreset') === preset) return;
    this._settingStates.set('setCameraPreset', preset);
    this.container.classList.toggle('scoreboard-view', preset === 'scoreboard');
    if (preset !== 'scoreboard') this._lastBattleCameraPreset = preset;
    for (const [id, btn] of this.cameraButtons.entries()) {
      btn.classList.toggle('active', id === preset);
    }
    this.refs.cameraSelect.value = preset;
  }

  setSpeed(speed) {
    if (this._settingStates.get('setSpeed') === speed) return;
    this._settingStates.set('setSpeed', speed);
    for (const [s, btn] of this.speedButtons.entries()) {
      btn.classList.toggle('active', s === speed);
      btn.setAttribute('aria-pressed', String(s === speed));
    }
  }

  setQuality(level) {
    if (this._settingStates.get('setQuality') === level) return;
    this._settingStates.set('setQuality', level);
    for (const [id, btn] of this.qualityButtons.entries()) {
      btn.classList.toggle('active', id === level);
    }
  }

  setViewDistance(level) {
    if (this._settingStates.get('setViewDistance') === level) return;
    this._settingStates.set('setViewDistance', level);
    for (const [id, btn] of this.viewDistanceButtons.entries()) {
      btn.classList.toggle('active', id === level);
    }
  }

  setArrowElement(val) {
    if (this._settingStates.get('setArrowElement') === val) return;
    this._settingStates.set('setArrowElement', val);
    for (const [id, btn] of this.arrowElemButtons.entries()) {
      btn.classList.toggle('active', id === val);
    }
  }

  setMagicElement(val) {
    if (this._settingStates.get('setMagicElement') === val) return;
    this._settingStates.set('setMagicElement', val);
    for (const [id, btn] of this.magicElemButtons.entries()) {
      btn.classList.toggle('active', id === val);
    }
  }

  setSfxMuted(muted) {
    if (this._settingStates.get('setSfxMuted') === muted) return;
    this._settingStates.set('setSfxMuted', muted);
    const btn = this.refs.sfxBtn;
    setText(btn, muted ? '音效: 关' : '音效: 开');
    btn.classList.toggle('toggle-on', !muted);
    btn.classList.toggle('toggle-off', muted);
    this.refs.sfxControl?.classList.toggle('muted', Boolean(muted));
  }

  setSfxVolume(vol) {
    const pct = Math.round(Math.max(0, Math.min(1, Number(vol) || 0)) * 100);
    const slider = this.refs.sfxSlider;
    const valEl = this.refs.sfxVolVal;
    if (slider) {
      if (Number(slider.value) !== pct && document.activeElement !== slider) {
        slider.value = String(pct);
      }
      if (slider.style.getPropertyValue('--vol-pct') !== `${pct}%`) slider.style.setProperty('--vol-pct', `${pct}%`);
    }
    if (valEl && valEl.textContent !== `${pct}%`) {
      setText(valEl, `${pct}%`);
    }
  }

  setBgmEnabled(enabled) {
    if (this._settingStates.get('setBgmEnabled') === enabled) return;
    this._settingStates.set('setBgmEnabled', enabled);
    const btn = this.refs.bgmBtn;
    setText(btn, enabled ? 'BGM: 开' : 'BGM: 关');
    btn.classList.toggle('toggle-on', enabled);
    btn.classList.toggle('toggle-off', !enabled);
    this.refs.bgmControl?.classList.toggle('muted', !enabled);
  }

  setBgmVolume(vol) {
    const pct = Math.round(Math.max(0, Math.min(1, Number(vol) || 0)) * 100);
    const slider = this.refs.bgmSlider;
    const valEl = this.refs.bgmVolVal;
    if (slider) {
      if (Number(slider.value) !== pct && document.activeElement !== slider) {
        slider.value = String(pct);
      }
      if (slider.style.getPropertyValue('--vol-pct') !== `${pct}%`) slider.style.setProperty('--vol-pct', `${pct}%`);
    }
    if (valEl && valEl.textContent !== `${pct}%`) {
      setText(valEl, `${pct}%`);
    }
  }

  setFullscreen(active) {
    const btn = this.refs.fullscreenBtn;
    if (!btn) return;
    setText(btn, active ? '退出全屏' : '全屏');
    btn.classList.toggle('toggle-on', Boolean(active));
  }

  setInstallState(state) {
    const btn = this.refs.installBtn;
    if (!btn) return;
    if (state === 'installed') {
      btn.classList.add('hidden');
      btn.classList.remove('toggle-on');
      return;
    }
    btn.classList.remove('hidden');
    if (state === 'ready') {
      setText(btn, '安装到本地');
      btn.classList.add('toggle-on');
    } else {
      setText(btn, '本地安装');
      btn.classList.remove('toggle-on');
    }
  }

  setShowFps(enabled) {
    enabled = Boolean(enabled);
    if (this._settingStates.get('setShowFps') === enabled) return;
    this._settingStates.set('setShowFps', enabled);
    const btn = this.refs.showFpsBtn;
    if (btn) {
      setText(btn, enabled ? '显示 FPS: 开' : '显示 FPS: 关');
      btn.setAttribute('aria-pressed', String(enabled));
      btn.classList.toggle('toggle-on', enabled);
      btn.classList.toggle('toggle-off', !enabled);
    }
    this.refs.fpsBadge?.classList.toggle('hidden', !enabled);
  }

  setHudMode(mode) {
    if (this._hudMode === mode) return;
    this._hudMode = mode;
    const hidden = mode === 'hidden';
    const minimized = mode === 'minimized';
    const { top, bottom, minimizeHudBtn, restoreHudBtn } = this.refs;
    const focused = document.activeElement;
    this.container.classList.toggle('hud-hidden', hidden);
    this.container.classList.toggle('hud-minimized', minimized);
    top.inert = hidden;
    bottom.inert = mode !== 'expanded';
    restoreHudBtn.inert = !minimized;
    if (mode !== 'expanded') this._hideStrategyTooltip();
    if (minimized && focused === minimizeHudBtn) restoreHudBtn.focus({ preventScroll: true });
    if (mode === 'expanded' && focused === restoreHudBtn) minimizeHudBtn.focus({ preventScroll: true });
  }

  flashRecruit(role) {
    const rc = this.recruitCards[role]?.card;
    const tc = this.refs.leftTrainingCards?.[role]?.card;
    for (const elNode of [rc, tc]) {
      if (!elNode) continue;
      elNode.classList.remove('flash');
      void elNode.offsetWidth;
      elNode.classList.add('flash');
      setTimeout(() => elNode.classList.remove('flash'), 240);
    }
  }

  flashStrategy(strategyId) {
    const card = this.strategyCards[strategyId]?.card;
    if (!card) return;
    card.classList.remove('flash');
    void card.offsetWidth;
    card.classList.add('flash');
    setTimeout(() => card.classList.remove('flash'), 240);
  }

  setAutoAi(enabled) {
    if (this._settingStates.get('setAutoAi') === enabled) return;
    this._settingStates.set('setAutoAi', enabled);
    this._autoAi = Boolean(enabled);
    const btn = this.refs.autoAiBtn;
    const aiLabel = enabled ? 'AI 自动' : '手动指挥';
    if (btn.firstChild?.nodeValue !== aiLabel) {
      btn.firstChild.nodeValue = aiLabel;
    }
    btn.setAttribute('aria-pressed', String(enabled));
    btn.classList.toggle('toggle-on', enabled);
    btn.classList.toggle('toggle-off', !enabled);
    if (this.refs.strategyPanel) {
      this.refs.strategyPanel.classList.toggle('manual-mode', !enabled);
    }
    this.refs.recruitAuto.classList.toggle('hidden', !enabled);
    this.refs.manualRecruit.classList.toggle('hidden', enabled);
    if (!enabled) {
      this.setTacticalTab('strategy', true);
    } else if (this._tacticsExpanded) {
      this.setTacticalTab(this._tacticsTab || 'strategy', true);
    }
    if (this.refs.leftTrainingRoot) {
      this.refs.leftTrainingRoot.classList.toggle('manual-mode', !enabled);
      for (const entry of this.refs.leftTrainingCards) entry.card.disabled = enabled;
      this.refs.leftTrainingRoot.classList.toggle('hud-interactive', !enabled);
    }
  }

  _updateCommanderSkillCard(cs, cmd) {
    const entry = this.commanderSkillCard;
    if (!entry) return;
    const { card, cd, avatar, name, effect, statusSpan, activeBar } = entry;
    if (!cs || !cmd) {
      setDisabled(card, true);
      card.classList.add('locked');
      card.classList.remove('ready', 'active', 'cooling');
      setText(name, '统帅技');
      setText(cd, 'CD --');
      setText(effect, '');
      setText(statusSpan, '未选统帅');
      setWidth(activeBar, 0);
      return;
    }

    if (entry._lastCmdId !== cmd.id) {
      entry._lastCmdId = cmd.id;
      card.style.setProperty('--cmd-color', cmd.color || '#facc15');
      card.style.setProperty('--cmd-accent', cmd.accent || '#fef08a');
      card.style.setProperty('--cmd-dark', cmd.darkColor || '#1e293b');
      this._renderCommanderPortrait(avatar, cmd);
      setText(name, cmd.commanderSkill?.name || cs.skillName || '统帅技');
      setText(cd, (cmd.commanderSkill?.cooldown || '').replace('冷却 ', 'CD ') || `${Math.round(cs.maxCooldown || 0)}s`);
      setText(effect, cmd.commanderSkill?.effect || '');
      setTitle(card, `【统帅技】${cmd.commanderSkill?.name || cs.skillName} (B)\n${cmd.commanderSkill?.effect || ''}`);
    }

    const cooling = (cs.cooldown || 0) > 0.05;
    const canCast = Boolean(cs.ready);
    const isActive = Boolean(cs.active);

    setDisabled(card, !canCast);
    card.classList.toggle('active', isActive);
    card.classList.toggle('ready', !isActive && canCast);
    card.classList.toggle('cooling', !isActive && cooling);
    card.classList.toggle('locked', !isActive && !canCast);

    if (isActive) {
      setText(statusSpan, `生效 ${Number(cs.activeRemaining || 0).toFixed(1)}s`);
      const activeDur = Math.max(0.1, Number(cs.activeRemaining || 0), 5);
      const pct = Math.max(0, Math.min(100, (Number(cs.activeRemaining || 0) / activeDur) * 100));
      setWidth(activeBar, pct);
    } else if (cooling) {
      const maxCd = Math.max(0.1, cs.maxCooldown || 1);
      const pct = Math.max(0, Math.min(100, ((maxCd - (cs.cooldown || 0)) / maxCd) * 100));
      setText(statusSpan, `冷却 ${Number(cs.cooldown).toFixed(1)}s`);
      setWidth(activeBar, pct);
    } else if (canCast) {
      setText(statusSpan, '已就绪 · B');
      setWidth(activeBar, 100);
    } else {
      setText(statusSpan, cs.disabledReason || '不可用');
      setWidth(activeBar, 0);
    }
  }

  update(sim, uiState = {}) {
    if (!sim) return;
    const r = this.refs;

    const leftSp = Math.floor(sim.strategyPoints?.[0] ?? 0);
    setText(r.spHintVal, String(leftSp));

    for (const { kind, btn, label, status: statusEl, kbd } of this._actionSkills) {
      if (kind === 'commanderSkill') {
        const cs = sim.getCommanderSkillStatus?.(0);
        this._lastCommanderSkillStatus = cs || null;
        if (!cs) {
          setDisabled(btn, true);
          setText(statusEl, '未选统帅');
          this._updateCommanderSkillCard(null);
          continue;
        }
        const cmd = COMMANDER_BY_ID.get(cs.commanderId);
        const cooling = (cs.cooldown || 0) > 0.05;
        const canCast = Boolean(cs.ready);
        setDisabled(btn, !canCast);
        const nameEl = btn.querySelector('.dock-skill-name');
        if (nameEl) setText(nameEl, cs.skillName || '统帅技');
        if (cmd && this._lastCommanderSkillId !== cmd.id) {
          this._lastCommanderSkillId = cmd.id;
          const iconEl = btn.querySelector('.dock-skill-icon');
          if (iconEl) iconEl.innerHTML = renderCommanderEmblemSvg(cmd);
        }
        setText(
          statusEl,
          cs.active
            ? `生效 ${Number(cs.activeRemaining || 0).toFixed(1)}s`
            : cooling
              ? `${Number(cs.cooldown).toFixed(1)}s`
              : canCast ? '就绪' : '不可用'
        );
        setTitle(btn, `${cs.skillName || '统帅技'} (${kbd})${canCast ? '' : cs.disabledReason ? ` · ${cs.disabledReason}` : ' · 冷却中'}`);
        btn.classList.toggle('ready', canCast);
        btn.classList.toggle('active', Boolean(cs.active));
        btn.classList.toggle('cooling', cooling);
        if (cs.color) btn.style.setProperty('--cmd-color', cs.color);
        const maxCd = Math.max(0.1, cs.maxCooldown || 1);
        const pct = Math.max(0, Math.min(100, (100 * (cs.cooldown || 0)) / maxCd));
        const progress = `${Math.round(pct)}%`;
        if (btn.style.getPropertyValue('--cooldown-pct') !== progress) btn.style.setProperty('--cooldown-pct', progress);
        this._updateCommanderSkillCard(cs, cmd);
        continue;
      }
      const status = sim.getActionStatus?.(kind);
      if (!status || !btn) continue;
      setDisabled(btn, !status.canCast);
      const cooling = status.cooldown > 0.05;
      setText(statusEl, cooling ? `${status.cooldown.toFixed(1)}s` : status.canCast ? '就绪' : '不可用');
      setTitle(btn, `${label} (${kbd})${status.canCast ? '' : ` · ${status.reason || '冷却中'}`}`);
      btn.classList.toggle('ready', status.canCast);
      btn.classList.toggle('cooling', cooling);
      const remaining = status.duration > 0 ? Math.max(0, Math.min(100, 100 * status.cooldown / status.duration)) : 0;
      const progress = `${Math.round(remaining)}%`;
      if (btn.style.getPropertyValue('--cooldown-pct') !== progress) btn.style.setProperty('--cooldown-pct', progress);
    }
    this._updateCommands(sim, uiState);
    setText(r.recruitAutoText, `${sim.getCommanderName(0)}正在调度部队并自动招募`);
    setTitle(r.autoAiBtn, `切换${sim.getCommanderName(0)}的自动 / 手动指挥 (M)`);

    const generation = sim.roundGeneration ?? sim.currentRound ?? 1;
    const sameRound = this._hudGeneration === generation;
    this._hudGeneration = generation;
    for (const [side, panel] of r.teams.entries()) {
      const hp = Math.max(0, Math.round(sim.castleHp?.[side] ?? 0));
      const max = sim.castleMaxHp?.[side] ?? CASTLE_MAX_HP;
      const pct = Math.min(100, hp * 100 / Math.max(1, max));
      if (!sameRound) {
        for (const animation of panel.hitAnimations ?? []) animation.cancel();
        panel.hitAnimations = null;
        for (const soul of panel.training.root.querySelectorAll('.unit-card-soul')) {
          if (soul.dataset.roundGeneration !== String(generation)) {
            for (const animation of soul.getAnimations()) animation.cancel();
            soul.remove();
          }
        }
      } else if (hp < panel.lastHp) {
        this._showCastleHit(panel, side);
      }
      panel.lastHp = hp;
      panel.root.classList.toggle('critical', pct <= 25 && hp > 0);
      panel.root.classList.toggle('fallen', hp === 0);
      const castleName = getCommanderCastleProfile(sim.getCommander(side))?.name || '堡垒';
      setText(panel.name, castleName);
      setTitle(panel.name, `${sim.getCommanderName(side)} · ${castleName}`);
      setText(panel.level, `Lv.${sim.castleLevel?.[side] ?? 1}`);
      setText(panel.hpText, String(hp));
      setText(panel.hpMax, `/${max}`);
      setWidth(panel.fill, pct);
      setWidth(panel.trail, pct);
      setText(panel.values[0], String(sim.getAliveCount?.(side) ?? 0));
      setText(panel.values[1], `${sim.getUsedPopulation?.(side) ?? 0}/${sim.getPopulationBudget?.(side) ?? 0}`);
      setText(panel.values[2], String(Math.floor(sim.strategyPoints?.[side] ?? 0)));
      this._updateCommanderHud(panel, sim, side);
      const counts = this._roleCounts[side];
      counts.fill(0);
      for (const u of (side ? sim.rightTeam : sim.leftTeam) ?? []) {
        if (u?.alive && u.role >= 0 && u.role < counts.length) counts[u.role]++;
      }
      for (const entry of panel.training.cards) {
        const n = counts[entry.role];
        if (sameRound && n > entry.lastCount) this._pulse(entry.card, '#77ffdba6', 1.08);
        entry.lastCount = n;
        setText(entry.count, String(n));
        entry.card.classList.toggle('empty', !n);
      }
      this._updateTrainingCards(panel.training.cards, sim, side);
    }

    const wInfo = WEATHER_LABELS[sim.weather] ?? WEATHER_LABELS[WeatherKind.Clear];
    setClassName(r.weatherBtn, `hud-btn dock-weather weather-badge ${wInfo.cls}`);
    setTitle(r.weatherBtn, `${wInfo.text} · ${wInfo.title}`);

    // 屠龙 buff 倒计时徽章 + 顶部阵营面板流光
    const slayer = sim.dragonSlayerBuff;
    const slayerActive = Boolean(slayer && slayer.timer > 0 && (slayer.side === 0 || slayer.side === 1));
    if (slayerActive) {
      const secs = Math.max(0, Math.ceil(slayer.timer));
      const pct = Math.max(0, Math.min(100, (slayer.timer / 90) * 100));
      const sideCls = slayer.side === 0 ? 'side-left' : 'side-right';
      const expiring = slayer.timer <= 10;
      r.dragonBuffBadge.style.display = '';
      setClassName(r.dragonBuffBadge, `hud-btn dock-weather dragon-buff-badge ${sideCls}${expiring ? ' expiring' : ''}`);
      setText(r.dragonBuffTitle, `${slayer.side === 0 ? '蓝方' : '红方'}·龙血觉醒`);
      setText(r.dragonBuffTimer, `${secs}s`);
      setWidth(r.dragonBuffFill, pct);
      if (!this._slayerWasActive) {
        this._pulse(r.dragonBuffBadge, '#fbbf24b8', 1.06);
        this._pulse(r.teams[slayer.side].root, '#fbbf24b8', 1.03);
      }
    } else {
      r.dragonBuffBadge.style.display = 'none';
    }
    this._slayerWasActive = slayerActive;
    r.teams[0].root.classList.toggle('dragon-slayer-active', slayerActive && slayer.side === 0);
    r.teams[1].root.classList.toggle('dragon-slayer-active', slayerActive && slayer.side === 1);

    // Pause button text & Minecraft pause modal
    const paused = Boolean(sim.paused);
    const pauseLabel = paused ? '继续' : '暂停';
    if (r.pauseBtn.firstChild?.nodeValue !== pauseLabel) {
      r.pauseBtn.firstChild.nodeValue = pauseLabel;
    }
    r.pauseBtn.classList.toggle('active', paused);
    r.pauseOverlay?.classList.toggle('visible', paused && !this._titleVisible && sim.state === RunState.Fighting);

    // Optional synced toggle states
    if (uiState.speed !== undefined) this.setSpeed(uiState.speed);
    if (uiState.quality !== undefined) this.setQuality(uiState.quality);
    if (uiState.viewDistance !== undefined) this.setViewDistance(uiState.viewDistance);
    if (uiState.cameraPreset !== undefined) this.setCameraPreset(uiState.cameraPreset);
    if (uiState.cameraSpeed !== undefined) this.setCameraSpeed(uiState.cameraSpeed);
    if (uiState.sfxMuted !== undefined) this.setSfxMuted(uiState.sfxMuted);
    if (uiState.sfxVolume !== undefined) this.setSfxVolume(uiState.sfxVolume);
    if (uiState.bgmEnabled !== undefined) this.setBgmEnabled(uiState.bgmEnabled);
    if (uiState.bgmVolume !== undefined) this.setBgmVolume(uiState.bgmVolume);
    if (uiState.autoAiLeft !== undefined) this.setAutoAi(uiState.autoAiLeft);
    if (uiState.showFps !== undefined) this.setShowFps(uiState.showFps);
    if (r.fpsBadge && !r.fpsBadge.classList.contains('hidden')) {
      if (Number.isFinite(uiState.fps) && uiState.fps > 0) {
        setText(r.fpsBadge, `FPS ${uiState.fps}`);
        r.fpsBadge.classList.toggle('fps-low', uiState.fps < 32);
        r.fpsBadge.classList.toggle('fps-warn', uiState.fps >= 32 && uiState.fps < 50);
      } else {
        setText(r.fpsBadge, 'FPS --');
        r.fpsBadge.classList.remove('fps-low', 'fps-warn');
      }
    }
    if (sim.arrowElementOverride?.[0] !== undefined) this.setArrowElement(sim.arrowElementOverride[0]);
    if (sim.magicElementOverride?.[0] !== undefined) this.setMagicElement(sim.magicElementOverride[0]);

    // Center banner
    const bannerVisible = !uiState.startingRound && (sim.bannerTimer ?? 0) > 0 && Boolean(sim.bannerText);
    if (bannerVisible) {
      setText(r.banner, sim.bannerText);
    }
    const isSlayerBanner = bannerVisible && (sim.bannerText.includes('龙血觉醒') || sim.bannerText.includes('巨龙已斩'));
    r.banner.classList.toggle('visible', bannerVisible);
    r.banner.classList.toggle('dragon-slayer', isSlayerBanner);

    // Manual recruit panel
    const dualManual = this._tacticsExpanded && this._isDualManualTab();
    if (this._tacticsExpanded && (dualManual || this._tacticsTab === 'recruit') && uiState.autoAiLeft !== true) {
      if (r.reserveHintVal) {
        setText(r.reserveHintVal, `${sim.getReservePopulation?.(0) ?? 0}/${POOL_CAP}`);
      }
      const leftOrders = sim.training?.[0];
      for (let i = 0; i < this.recruitCards.length; i++) {
        const entry = this.recruitCards[i];
        const status = sim.getRecruitStatus?.(0, entry.role);
        if (!status) continue;
        const order = leftOrders?.[entry.role];
        const totalTime = Math.max(0.1, ROLE_META[entry.role]?.trainingTime ?? 1.0);
        const isTraining = Boolean(order && order.active);
        const canAct = status.canStartNow || status.canQueue;

        entry.card.classList.toggle('active', isTraining);
        entry.card.classList.toggle('ready', !isTraining && status.canStartNow);
        entry.card.classList.toggle('queued', !isTraining && !status.canStartNow && status.queuedCount > 0);
        entry.card.classList.toggle('locked', !isTraining && !canAct);
        setDisabled(entry.card, !canAct);

        setText(entry.countSpan, `${status.count}/${status.limit}`);
        if (isTraining) {
          const rem = Math.max(0, order.remaining ?? 0);
          const pct = Math.max(0, Math.min(100, ((totalTime - rem) / totalTime) * 100));
          setText(entry.statusSpan, `训练 ${rem.toFixed(1)}s${status.queuedCount > 0 ? ` +${status.queuedCount}` : ''}`);
          setWidth(entry.progressBar, pct);
        } else {
          setWidth(entry.progressBar, 0);
          if (status.atLimit) {
            setText(entry.statusSpan, '已达上限');
          } else if (status.canStartNow) {
            setText(entry.statusSpan, '可生产');
          } else if (status.queuedCount > 0) {
            setText(entry.statusSpan, `排队 ×${status.queuedCount}`);
          } else if (status.queueFull) {
            setText(entry.statusSpan, '队列已满');
          } else {
            setText(entry.statusSpan, '待兵源');
          }
        }
      }

      // Production queue strip (active training + waiting queue, clickable to cancel)
      let activeTrainingCount = 0;
      for (let i = 0; i < this.trainingQueueSlots.length; i++) {
        const slot = this.trainingQueueSlots[i];
        const order = leftOrders?.[slot.role];
        if (order && order.active) {
          activeTrainingCount++;
          const totalTime = Math.max(0.1, ROLE_META[slot.role]?.trainingTime ?? 1.0);
          const rem = Math.max(0, order.remaining ?? 0);
          const pct = Math.max(0, Math.min(100, ((totalTime - rem) / totalTime) * 100));
          slot.btn.classList.remove('hidden');
          setText(slot.timeSpan, `${rem.toFixed(1)}s`);
          setWidth(slot.progressBar, pct);
        } else {
          slot.btn.classList.add('hidden');
        }
      }

      const leftQueue = sim.recruitQueue?.[0];
      const leftQCount = sim.recruitCount?.[0] ?? 0;
      for (let i = 0; i < this.waitingQueueSlots.length; i++) {
        const slot = this.waitingQueueSlots[i];
        if (i < leftQCount && leftQueue) {
          const role = leftQueue[i];
          const badge = ROLE_BADGE_BY_ROLE.get(role);
          if (badge) {
            setClassName(slot.btn, `queue-item queued ${badge.cls}`);
            setTitle(slot.btn, `点击取消排队 #${i + 1} ${badge.title}`);
            if (slot._lastRole !== role) {
              slot.iconSpan.innerHTML = ROLE_ICONS[role] || '';
              setText(slot.labelSpan, badge.label);
              slot._lastRole = role;
            }
          }
        } else {
          slot.btn.classList.add('hidden');
          slot._lastRole = -1;
        }
      }

      const hasQueueTasks = activeTrainingCount + leftQCount > 0;
      r.queueEmptyEl?.classList.toggle('hidden', hasQueueTasks);
      r.recruitQueueRow?.classList.toggle('is-empty', !hasQueueTasks);
    }

    // Strategy cards
    const sharedCooldown = Number(sim.strategyCooldown?.[0]) || 0;
    setText(r.strategyCooldown, sharedCooldown > 0.05 ? `公共冷却 ${sharedCooldown.toFixed(1)}s` : '公共冷却就绪');
    if (this._tacticsExpanded && (dualManual || this._tacticsTab === 'strategy')) {
      const leftTimers = sim.strategyTimer?.[0];
      for (let i = 0; i < this.strategyCards.length; i++) {
        const entry = this.strategyCards[i];
        const meta = entry.meta;
        const timer = leftTimers ? (leftTimers[meta.id] ?? 0) : 0;
        const canAfford = leftSp >= meta.cost;
        const isActive = timer > 0.01;
        const status = sim.getStrategyStatus?.(0, meta.id);
        const canCast = status ? status.canCast : canAfford && sim.state === RunState.Fighting;

        entry.card.classList.toggle('active', isActive);
        entry.card.classList.toggle('ready', !isActive && canCast);
        entry.card.classList.toggle('locked', !isActive && !canCast);
        setDisabled(entry.card, !canCast);

        if (isActive) {
          const dur = Math.max(0.1, meta.duration || timer);
          const pct = Math.max(0, Math.min(100, (timer / dur) * 100));
          setText(entry.statusSpan, `生效 ${timer.toFixed(1)}s`);
          setWidth(entry.activeBar, pct);
        } else {
          setWidth(entry.activeBar, 0);
          const reason = status?.reason || '';
          const label = canCast ? '可释放' : reason.startsWith('需要') ? `需 ${meta.cost}` : reason || `需 ${meta.cost}`;
          setText(entry.statusSpan, label);
        }
      }

    }

    // Round end overlay
    if (sim.state !== RunState.Fighting) this._updateBattleStats(r.roundBattleStats, sim);
    const stateKey = `${generation}:${sim.state}:${sim.commanders.join('/')}`;
    if (stateKey !== this._lastStateKey) {
      this._lastStateKey = stateKey;
      if (sim.state === RunState.Fighting) {
        r.overlay.classList.remove('visible');
      } else {
        const names = [sim.getCommanderName(0), sim.getCommanderName(1)];
        if (sim.roundStats) this._recentRound = {
          round: sim.currentRound,
          commanderNames: names,
          roundStats: sim.roundStats.map((stats) => ({ ...stats })),
        };
        r.overlay.classList.add('visible');
        r.overlayCard.classList.remove('defeat', 'draw');
        const winner = sim.getRoundWinner();
        if (winner !== null) {
          const loser = 1 - winner;
          if (r.overlayBadgeIcon) r.overlayBadgeIcon.innerHTML = UI_ICONS.victory;
          setText(r.overlayTitle, `${names[winner]}胜 · ${names[loser]}负`);
          setText(r.overlaySubtitle, `${names[winner]}继续守擂，下一局将抽取新挑战者。`);
          setText(r.overlayBtn, '抽取下一局对手');
        } else {
          if (r.overlayBadgeIcon) r.overlayBadgeIcon.innerHTML = UI_ICONS.draw;
          r.overlayCard.classList.add('draw');
          setText(r.overlayTitle, `${names[0]}与${names[1]}战平`);
          setText(r.overlaySubtitle, '双方保留原统帅，进入重赛。');
          setText(r.overlayBtn, '原阵容重赛');
        }
        setText(r.ovRoundVal, String(sim.currentRound ?? 1));
        setText(r.ovScoreVal, String(sim.currentScore ?? 0));
        setText(r.ovBestVal, String(sim.highScore ?? 0));
      }
    }
  }
}
