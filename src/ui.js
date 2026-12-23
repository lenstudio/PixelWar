import {
  ArrowKind,
  CASTLE_MAX_HP,
  TERRAIN_PROFILES,
  DIFFICULTY_OPTIONS,
  TEAM_SIZE,
  DOCTRINE_META,
  MagicElement,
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

const ROLE_BADGES = [
  { role: Role.Shield, label: '盾', title: '盾兵', cls: 'shield' },
  { role: Role.Cavalry, label: '骑', title: '骑兵', cls: 'cavalry' },
  { role: Role.Bow, label: '弓', title: '弓手', cls: 'bow' },
  { role: Role.Mage, label: '法', title: '法师', cls: 'mage' },
  { role: Role.DragonRider, label: '龙', title: '龙骑', cls: 'dragon' },
];

const WEATHER_LABELS = {
  [WeatherKind.Clear]: { text: '晴朗', cls: 'clear', title: '点击切换天气 (Shift+T)' },
  [WeatherKind.Rain]: { text: '阵雨', cls: 'rain', title: '点击切换天气 (Shift+T) · 削弱龙骑伤害' },
  [WeatherKind.Storm]: { text: '雷暴 · 落雷', cls: 'storm', title: '点击切换天气 (Shift+T) · 随机落雷伤害' },
  [WeatherKind.MeteorShower]: { text: '陨石雨 · 爆炸', cls: 'meteor', title: '点击切换天气 (Shift+T) · 随机陨石爆炸' },
  [WeatherKind.Snow]: { text: '大雪 · 降攻速', cls: 'snow', title: '点击切换天气 (Shift+T) · 降低双方攻击速度' },
  [WeatherKind.Fog]: { text: '大雾 · 降移速', cls: 'fog', title: '点击切换天气 (Shift+T) · 降低行进速度' },
  [WeatherKind.Tornado]: { text: '龙卷风 · 旋涡', cls: 'tornado', title: '点击切换天气 (Shift+T) · 随机龙卷范围伤害' },
};

const CAMERA_PRESETS = [
  { id: 'overview', key: 'Alt+1', label: '全景' },
  { id: 'left', key: 'Alt+2', label: '蓝方' },
  { id: 'right', key: 'Alt+3', label: '红方' },
  { id: 'cinematic', key: 'Alt+4', label: '电影' },
  { id: 'smart', key: 'Alt+5', label: '智能运镜' },
  { id: 'scoreboard', label: '计分屏' },
];

const SPEEDS = [1, 2, 4];

const QUALITY_PRESETS = [
  { id: 'auto', label: '自动', title: '帧率优先，自动调节画质' },
  { id: 'high', label: '高', title: '高分辨率与完整阴影、粒子、场景细节' },
  { id: 'medium', label: '中', title: '平衡画质与流畅度，适中阴影与特效' },
  { id: 'low', label: '低', title: '平板/轻负载流畅优先，关闭阴影与装饰特效' },
];

export const RECRUIT_HOTKEYS = ['A', 'S', 'D', 'F', 'G'];

export const STRATEGY_HOTKEYS = [
  '1', '2', '3', '4', '5', '6', '7', '8', '9',
  'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O',
];

const ARROW_ELEMENTS = [
  { id: -1, label: '混合', cls: '' },
  { id: ArrowKind.Fire, label: '火箭', cls: 'elem-fire' },
  { id: ArrowKind.Ice, label: '冰箭', cls: 'elem-ice' },
  { id: ArrowKind.Poison, label: '毒箭', cls: 'elem-poison' },
];

const MAGIC_ELEMENTS = [
  { id: -1, label: '混合', cls: '' },
  { id: MagicElement.Fire, label: '火+攻', cls: 'elem-fire' },
  { id: MagicElement.Poison, label: '毒持续', cls: 'elem-poison' },
  { id: MagicElement.Ice, label: '冰冻结', cls: 'elem-ice' },
  { id: MagicElement.Earth, label: '土建墙', cls: 'elem-earth' },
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
    this.arrowElemButtons = new Map();
    this.magicElemButtons = new Map();

    this._lastStateKey = -1;
    this._settingStates = new Map();
    this._noticeTimer = null;
    this._roleCounts = [new Int16Array(5), new Int16Array(5)];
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
    top.append(teams[0].root, teams[1].root, fpsBadge);

    // -------- CENTER BANNER --------
    const bannerWrap = el('div', 'hud-banner-wrap');
    const banner = el('div', 'hud-banner', '');
    bannerWrap.appendChild(banner);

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
    const volleyBtn = makeAction('volley', '齐射增幅', 'Z', STRATEGY_ICONS[Strategy.StrongBow], () => this.handlers.onVolleyBoost?.());
    const fireRainBtn = makeAction('fireRain', '城堡火雨', 'X', STRATEGY_ICONS[Strategy.FireArrow], () => this.handlers.onCastleFireRain?.());
    const gustBtn = makeAction('gust', '风向突变', 'C', STRATEGY_ICONS[Strategy.Hurricane], () => this.handlers.onGustShift?.());
    const tornadoBtn = makeAction('tornado', '龙卷来袭', 'V', UI_ICONS.tornado, () => this.handlers.onTornado?.());
    const pauseBtn = this._makeBtn('暂停', 'Space', 'dock-pause', () => this.handlers.onTogglePause?.());
    const resetBtn = this._makeBtn('重置', '⇧R', 'dock-reset', () => this.handlers.onReset?.());
    resetBtn.title = '重置当前对局 (Shift+R)';
    actionsGroup.append(volleyBtn, fireRainBtn, gustBtn, tornadoBtn);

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

    // Audio & AI toggles
    const toggleGroup = el('div', 'control-group dock-shortcuts');
    const autoAiBtn = this._makeBtn('AI 自动', 'M', 'toggle-on dock-ai', () => this.handlers.onToggleAutoAi?.());
    autoAiBtn.title = '切换蓝方自动指挥 / 手动指挥 (M)';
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
    const installBtn = this._makeBtn('本地安装', null, '', () => this.handlers.onInstallApp?.());
    installBtn.title = '将游戏安装到桌面或主屏幕，支持本地快速启动与离线游玩';
    const autoHideHudBtn = this._makeBtn('30秒无操作隐藏面板: 关', null, 'toggle-off', () => this.handlers.onToggleAutoHideHud?.());
    autoHideHudBtn.title = '开启后，战斗中连续 30 秒无任何操作将自动移出隐藏上下信息面板，任意操作即移入恢复';
    autoHideHudBtn.setAttribute('aria-pressed', 'false');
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
      this.arrowElemButtons.set(item.id, btn);
      arrowElemGroup.appendChild(btn);
    }
    const magicElemGroup = el('div', 'control-group');
    magicElemGroup.appendChild(el('span', 'group-label', '属性魔法'));
    for (const item of MAGIC_ELEMENTS) {
      const btn = this._makeBtn(item.label, null, `elem-btn ${item.cls}${item.id === -1 ? ' active' : ''}`, () => {
        this.handlers.onSetMagicElement?.(item.id);
      });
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
    for (const def of ROLE_BADGES) {
      const meta = ROLE_META[def.role];
      const hotkey = RECRUIT_HOTKEYS[def.role] || '';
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
    const recruitAutoText = el('span', 'recruit-auto-state', '蓝方部队由 AI 自动生产');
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
    nav.append(tabs, tacticalBtn, cameraSelect, cameraSpeedControl, weatherBtn, fullscreenBtn);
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
    const overlayTitle = el('h2', 'overlay-title', '胜利');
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

    const menu = this._makeMenu({ camGroup, qualityGroup, sfxControl, bgmControl, installBtn, autoHideHudBtn, showFpsBtn });
    const notice = el('div', 'hud-notice hidden');
    notice.setAttribute('role', 'status');
    this.container.append(top, bannerWrap, bottom, strategyTooltip, pauseOverlay, overlay, titleOverlay, menu.dialog, notice);

    this.refs = {
      ...this.refs,
      titleOverlay,
      titleStartBtn,
      titleAudioCheck,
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
      upgradeUnits,
      upgradeCastle,
      notice,
      menu,
      roundBattleStats,
      recruitPanel,
      recruitAuto,
      manualRecruit,
      recruitQueueRow,
      queueEmptyEl,
      reserveHintVal: reserveHint.querySelector('b'),
      teams,
      leftTrainingRoot: teams[0].training.root,
      leftTrainingCards: teams[0].training.cards,

      weatherBtn,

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
      installBtn,
      autoHideHudBtn,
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
    game.append(settingField('难度', difficulty), saveRow);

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
    const left = populationInput('蓝方人口');
    const right = populationInput('红方人口');
    const weather = makeSelect('天气', [[-1, '随机'], ...Object.entries(WEATHER_LABELS).map(([id, info]) => [id, info.text])]);
    const terrain = makeSelect('地形', [['random', '随机'], ['flat', '平地'], ...TERRAIN_PROFILES]);
    const boss = makeSelect('飞龙 Boss', [['auto', '按回合出现'], ['on', '开启'], ['off', '关闭']]);
    const sandboxForm = el('div', 'settings-form');
    sandboxForm.append(settingField('蓝方人口', left), settingField('红方人口', right), settingField('天气', weather), settingField('地形', terrain), settingField('Boss', boss));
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
    vision.append(controls.camGroup, controls.qualityGroup, actualQuality, controls.sfxControl, controls.bgmControl);
    const deviceActions = el('div', 'settings-actions');
    deviceActions.append(controls.installBtn, controls.autoHideHudBtn, controls.showFpsBtn);
    vision.appendChild(deviceActions);

    const guide = section('玩法指南');
    const guideText = el('p', 'settings-guide', '左方为蓝方。自动 AI 会代为出兵及施放谋略；关闭 AI（按 M 或点击开关）后进入手动模式，并同屏展示兵种生产与谋略技能面板。军令、阵型和兵种属性可在战术面板调整。谋略点同时用于战术与升级，注意公共冷却。沙盒可自定义战场。');
    const keys = el('p', 'settings-guide', '鼠标拖动、触屏拖动或方向键旋转视角（Shift+方向键平移/缩放），滚轮或双指缩放；Alt+1~5 切换镜头（AI 模式下也可直接按 1~5），Space 暂停，M 切换 AI/手动，Z/X/C/V 使用战场技能，Shift+T 切换天气，Shift+R 重开；手动模式下 A/S/D/F/G 生产部队，1~9 与 Q~O 释放谋略。');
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
    return { dialog, close, difficulty, save, load, stopSandbox, left, right, weather, terrain, boss, actualQuality, stats, recentHeading, recentStats, notice };
  }

  _makeBattleStats() {
    const root = el('div', 'battle-stats');
    const table = el('table', 'battle-stats-table');
    const header = el('tr');
    for (const name of ['战报', ...STAT_FIELDS.map(([, name]) => name)]) header.appendChild(el('th', '', name));
    const head = el('thead');
    head.appendChild(header);
    const body = el('tbody');
    const values = ['蓝方', '红方'].map((side, index) => {
      const row = el('tr', index === 0 ? 'blue-stat' : 'red-stat');
      row.appendChild(el('th', '', side));
      const cells = STAT_FIELDS.map(() => el('td', '', '0'));
      row.append(...cells);
      body.appendChild(row);
      return cells;
    });
    table.append(head, body);
    root.appendChild(table);
    return { root, values };
  }

  _updateBattleStats(stats, sim) {
    if (!stats || !sim.roundStats) return;
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < STAT_FIELDS.length; i++) {
        setText(stats.values[side][i], String(Math.round(sim.roundStats[side]?.[STAT_FIELDS[i][0]] || 0)));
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

  _makeCommanderStrip(sideClass) {
    const root = el('div', `commander-strip ${sideClass}`);
    const doctrineBadge = el('span', 'commander-doctrine hidden', '');
    doctrineBadge.title = '统帅流派';

    const orderBadge = el('span', 'commander-order guard');
    const orderLabel = el('span', 'commander-order-label', '统帅');
    const orderText = el('b', 'commander-order-text', '防御');
    orderBadge.append(orderLabel, orderText);

    const strategySlots = [];
    for (let i = 0; i < 2; i++) {
      const chip = el('span', 'active-strategy-chip hidden');
      const icon = createIcon('', 'mc-icon active-strategy-icon');
      const name = el('span', 'active-strategy-name', '');
      const timer = el('span', 'active-strategy-timer', '');
      chip.append(icon, name, timer);
      strategySlots.push({ root: chip, icon, name, timer, _lastId: -1 });
    }

    root.append(doctrineBadge, orderBadge, strategySlots[0].root, strategySlots[1].root);
    return { root, doctrineBadge, orderBadge, orderText, strategySlots };
  }

  _updateCommanderStrip(strip, sim, side) {
    if (!strip) return;
    const doctrineName = DOCTRINE_META[sim.formation?.[side]]?.nameZh || '';
    setText(strip.doctrineBadge, doctrineName);
    strip.doctrineBadge.classList.toggle('hidden', !doctrineName);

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
      setTitle(strip.orderBadge, '统帅指令：全军压上进攻');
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
      for (let i = 0; i < STRATEGY_META.length && slotIdx < strip.strategySlots.length; i++) {
        const meta = STRATEGY_META[i];
        const t = timers[meta.id] ?? 0;
        if (t > 0.01) {
          const slot = strip.strategySlots[slotIdx++];
          slot.root.classList.remove('hidden');
          if (slot._lastId !== meta.id) {
            slot.icon.innerHTML = STRATEGY_ICONS[meta.id] || '';
            setText(slot.name, meta.nameZh);
            setTitle(slot.root, `生效谋略：${meta.nameZh} — ${meta.desc || ''}`);
            slot._lastId = meta.id;
          }
          setText(slot.timer, `${t.toFixed(1)}s`);
        }
      }
    }
    while (slotIdx < strip.strategySlots.length) {
      const slot = strip.strategySlots[slotIdx++];
      slot.root.classList.add('hidden');
      slot._lastId = -1;
    }
  }

  _makeTeamPanel(side) {
    const blue = side === 'left';
    const root = el('section', `castle-panel ${side} glass-panel`);
    const header = el('div', 'castle-header');
    const label = el('span', 'team-label');
    const level = el('small', 'castle-level', 'Lv.1');
    label.append(createIcon(blue ? UI_ICONS.castleBlue : UI_ICONS.castleRed, 'mc-icon castle-icon'),
      el('span', 'team-name', blue ? '蓝方堡垒' : '红方堡垒'), level);
    const hp = el('span', 'hp-wrap');
    const hpText = el('strong', 'hp-text');
    const hpMax = el('span', 'hp-max');
    hp.append(el('span', 'hp-heart', '♥'), hpText, hpMax);
    header.append(label, hp);
    const track = el('div', 'hp-track');
    const fill = el('div', 'hp-fill');
    const trail = el('div', 'hp-trail');
    track.append(trail, fill);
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
    root.append(header, track, stats, commander.root, training.root);
    return { root, level, hpText, hpMax, fill, trail, values, commander, training };
  }

  _pulse(node, color, scale = 1) {
    if (this._reduceMotion.matches || !node.animate) return;
    node.animate([
      { transform: `scale(${scale})`, boxShadow: `inset 0 0 18px ${color}, 0 0 10px ${color}` },
      { transform: 'scale(1)' },
    ], { duration: 420, easing: 'ease-out' });
  }

  _makeTrainingCards(sideClass) {
    const root = el('div', `training-strip ${sideClass}`);
    const cards = [];
    for (const def of ROLE_BADGES) {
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
        const hk = RECRUIT_HOTKEYS[def.role] || '';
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
      top.append(roleWrap, count);

      const track = el('div', 'training-track');
      const fill = el('div', 'training-fill');
      track.appendChild(fill);

      card.append(top, state, track);
      root.appendChild(card);
      cards.push({ role: def.role, card, state, fill, count });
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

  _showStrategyTooltip(meta, cardEl) {
    const { strategyTooltip, ttIcon, ttName, ttCost, ttEn, ttDesc, ttMeta } = this.refs;
    if (!strategyTooltip) return;
    if (ttIcon) ttIcon.innerHTML = STRATEGY_ICONS[meta.id] || '';
    setText(ttName, `#${meta.id + 1} ${meta.nameZh}`);
    setText(ttCost, `◆${meta.cost}`);
    setText(ttEn, '');
    setText(ttDesc, meta.desc || '');
    setText(ttMeta, meta.duration ? `持续时间: ${meta.duration}秒` : '即时生效');
    strategyTooltip.classList.remove('hidden');

    const cardRect = cardEl.getBoundingClientRect();
    const tipWidth = strategyTooltip.offsetWidth || 220;
    const tipHeight = strategyTooltip.offsetHeight || 96;
    const center = cardRect.left + cardRect.width / 2;
    const left = Math.max(8, Math.min(window.innerWidth - tipWidth - 8, center - tipWidth / 2));
    const top = Math.max(8, cardRect.top - tipHeight - 8);
    strategyTooltip.style.left = `${Math.round(left)}px`;
    strategyTooltip.style.top = `${Math.round(top)}px`;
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

  flashAction(name) {
    const map = {
      volley: this.refs.volleyBtn,
      fireRain: this.refs.fireRainBtn,
      gust: this.refs.gustBtn,
      tornado: this.refs.tornadoBtn,
      pause: this.refs.pauseBtn,
      reset: this.refs.resetBtn,
    };
    const btn = map[name];
    if (!btn) return;
    btn.classList.remove('flash');
    void btn.offsetWidth;
    btn.classList.add('flash');
    setTimeout(() => btn.classList.remove('flash'), 260);
  }

  isTitleOpen() {
    return Boolean(this._titleVisible);
  }

  hideTitleScreen() {
    this._titleVisible = false;
    this.refs.titleOverlay?.classList.remove('visible');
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

  setAutoHideHud(enabled) {
    enabled = Boolean(enabled);
    if (this._settingStates.get('setAutoHideHud') === enabled) return;
    this._settingStates.set('setAutoHideHud', enabled);
    const btn = this.refs.autoHideHudBtn;
    if (!btn) return;
    setText(btn, enabled ? '30秒无操作隐藏面板: 开' : '30秒无操作隐藏面板: 关');
    btn.setAttribute('aria-pressed', String(enabled));
    btn.classList.toggle('toggle-on', enabled);
    btn.classList.toggle('toggle-off', !enabled);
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

  setHudHidden(hidden) {
    hidden = Boolean(hidden);
    if (this._hudAutoHidden === hidden) return;
    this._hudAutoHidden = hidden;
    this.container.classList.toggle('hud-auto-hidden', hidden);
    if (hidden) this._hideStrategyTooltip();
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

  update(sim, uiState = {}) {
    if (!sim) return;
    const r = this.refs;

    const leftSp = Math.floor(sim.strategyPoints?.[0] ?? 0);
    setText(r.spHintVal, String(leftSp));

    for (const { kind, btn, label, status: statusEl, kbd } of this._actionSkills) {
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

    const generation = sim.roundGeneration ?? sim.currentRound ?? 1;
    const sameRound = this._hudGeneration === generation;
    this._hudGeneration = generation;
    for (const [side, panel] of r.teams.entries()) {
      const hp = Math.max(0, Math.round(sim.castleHp?.[side] ?? 0));
      const max = sim.castleMaxHp?.[side] ?? CASTLE_MAX_HP;
      const pct = Math.min(100, hp * 100 / Math.max(1, max));
      if (sameRound && hp < panel.lastHp) this._pulse(panel.root, '#ff674da6');
      panel.lastHp = hp;
      panel.root.classList.toggle('critical', pct <= 25 && hp > 0);
      panel.root.classList.toggle('fallen', hp === 0);
      setText(panel.level, `Lv.${sim.castleLevel?.[side] ?? 1}`);
      setText(panel.hpText, String(hp));
      setText(panel.hpMax, `/${max}`);
      setWidth(panel.fill, pct);
      setWidth(panel.trail, pct);
      setText(panel.values[0], String(sim.getAliveCount?.(side) ?? 0));
      setText(panel.values[1], `${sim.getUsedPopulation?.(side) ?? 0}/${sim.getPopulationBudget?.(side) ?? 0}`);
      setText(panel.values[2], String(Math.floor(sim.strategyPoints?.[side] ?? 0)));
      this._updateCommanderStrip(panel.commander, sim, side);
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
    const bannerVisible = (sim.bannerTimer ?? 0) > 0 && Boolean(sim.bannerText);
    if (bannerVisible) {
      setText(r.banner, sim.bannerText);
    }
    r.banner.classList.toggle('visible', bannerVisible);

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
          const badge = ROLE_BADGES[role];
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
    if (sim.state !== this._lastStateKey) {
      this._lastStateKey = sim.state;
      if (sim.state === RunState.Fighting) {
        r.overlay.classList.remove('visible');
      } else {
        if (sim.roundStats) this._recentRound = { round: sim.currentRound, roundStats: sim.roundStats.map((stats) => ({ ...stats })) };
        r.overlay.classList.add('visible');
        r.overlayCard.classList.remove('defeat', 'draw');
        if (sim.state === RunState.RoundWin) {
          if (r.overlayBadgeIcon) r.overlayBadgeIcon.innerHTML = UI_ICONS.victory;
          setText(r.overlayTitle, `第 ${sim.currentRound} 回合 · 胜利`);
          setText(r.overlaySubtitle, '蓝方成功攻陷敌军堡垒！');
          setText(r.overlayBtn, '进入下一回合');
        } else if (sim.state === RunState.GameOver) {
          if (r.overlayBadgeIcon) r.overlayBadgeIcon.innerHTML = UI_ICONS.defeat;
          r.overlayCard.classList.add('defeat');
          setText(r.overlayTitle, '堡垒失守 · 战败');
          setText(r.overlaySubtitle, '敌军攻破了蓝方防线，重整旗鼓再战。');
          setText(r.overlayBtn, '重新开始');
        } else {
          if (r.overlayBadgeIcon) r.overlayBadgeIcon.innerHTML = UI_ICONS.draw;
          r.overlayCard.classList.add('draw');
          setText(r.overlayTitle, '势均力敌 · 平局');
          setText(r.overlaySubtitle, '双方在激战中两败俱伤。');
          setText(r.overlayBtn, '再来一局');
        }
        setText(r.ovRoundVal, String(sim.currentRound ?? 1));
        setText(r.ovScoreVal, String(sim.currentScore ?? 0));
        setText(r.ovBestVal, String(sim.highScore ?? 0));
      }
    }
  }
}
