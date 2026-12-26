import {
  DOCTRINE_META,
  POOL_CAP,
  RECRUIT_QUEUE_SIZE,
  Role,
  ROLE_META,
  RunState,
  Strategy,
  STRATEGY_META,
} from '../constants.js';
import { createIcon, ROLE_ICONS, STRATEGY_ICONS, UI_ICONS } from '../icons.js';
import { renderCommanderEmblemSvg } from '../commanders.js';
import {
  ARROW_ELEMENTS,
  CAMERA_PRESETS,
  COMMANDER_BY_ID,
  el,
  getSafeRoleMasteryStatus,
  MAGIC_ELEMENTS,
  makeBtn,
  makeSelect,
  ORDER_OPTIONS,
  QUALITY_PRESETS,
  RECRUIT_HOTKEYS,
  ROLE_BADGE_BY_ROLE,
  ROLE_BADGES,
  ROLE_ORDER_LABELS,
  ROLE_ORDER_OPTIONS,
  setClassName,
  setDisabled,
  setText,
  setTitle,
  setValue,
  setWidth,
  settingField,
  SPEEDS,
  STRATEGY_HOTKEYS,
  VIEW_DISTANCE_PRESETS,
} from './shared.js';

export function buildBottomDock(ctx) {
  const { handlers } = ctx;
  const speedButtons = new Map();
  const cameraButtons = new Map();
  const qualityButtons = new Map();
  const viewDistanceButtons = new Map();
  const arrowElemButtons = new Map();
  const magicElemButtons = new Map();
  const strategyCards = [];
  const recruitCards = [];
  const trainingQueueSlots = [];
  const waitingQueueSlots = [];

  const bottom = el('div', 'hud-bottom');
  const controlsBar = el('div', 'controls-bar battle-console glass-panel hud-interactive');

  const actionsGroup = el('div', 'control-group dock-skills');
  actionsGroup.setAttribute('aria-label', '战场技能');
  const actionSkills = [];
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
    actionSkills.push({ kind, btn, label, status, kbd });
    return btn;
  };
  const commanderSkillBtn = makeAction('commanderSkill', '统帅技', 'B', UI_ICONS.strategy, () => handlers.onCastCommanderSkill?.());
  commanderSkillBtn.classList.add('dock-skill-commander');
  const volleyBtn = makeAction('volley', '齐射增幅', 'Z', STRATEGY_ICONS[Strategy.StrongBow], () => handlers.onVolleyBoost?.());
  const fireRainBtn = makeAction('fireRain', '城堡火雨', 'X', STRATEGY_ICONS[Strategy.FireArrow], () => handlers.onCastleFireRain?.());
  const gustBtn = makeAction('gust', '风向突变', 'C', STRATEGY_ICONS[Strategy.Hurricane], () => handlers.onGustShift?.());
  const tornadoBtn = makeAction('tornado', '龙卷来袭', 'V', UI_ICONS.tornado, () => handlers.onTornado?.());
  const pauseBtn = makeBtn('暂停', 'Space', 'dock-pause', () => handlers.onTogglePause?.());
  const resetBtn = makeBtn('重置', '⇧R', 'dock-reset', () => handlers.onReset?.());
  resetBtn.title = '重置当前对局 (Shift+R)';
  actionsGroup.append(commanderSkillBtn, volleyBtn, fireRainBtn, gustBtn, tornadoBtn);

  const speedGroup = el('div', 'control-group dock-speed');
  speedGroup.setAttribute('aria-label', '战斗速度');
  speedGroup.appendChild(el('span', 'group-label', '速度'));
  for (const s of SPEEDS) {
    const btn = makeBtn(`${s}x`, null, s === 1 ? 'active' : '', () => handlers.onSetSpeed?.(s));
    btn.setAttribute('aria-pressed', String(s === 1));
    speedButtons.set(s, btn);
    speedGroup.appendChild(btn);
  }

  const camGroup = el('div', 'control-group');
  camGroup.appendChild(el('span', 'group-label', '视角'));
  for (const p of CAMERA_PRESETS) {
    const btn = makeBtn(p.label, p.key, p.id === 'smart' ? 'active' : '', () => {
      handlers.onCameraPreset?.(p.id);
    });
    if (p.title) btn.title = p.title;
    cameraButtons.set(p.id, btn);
    camGroup.appendChild(btn);
  }

  const qualityGroup = el('div', 'control-group');
  qualityGroup.appendChild(el('span', 'group-label', '画质'));
  for (const q of QUALITY_PRESETS) {
    const btn = makeBtn(q.label, null, q.id === 'high' ? 'active' : '', () => {
      handlers.onSetQuality?.(q.id);
    });
    if (q.title) btn.title = q.title;
    qualityButtons.set(q.id, btn);
    qualityGroup.appendChild(btn);
  }

  const viewDistanceGroup = el('div', 'control-group');
  viewDistanceGroup.appendChild(el('span', 'group-label', '视野'));
  for (const v of VIEW_DISTANCE_PRESETS) {
    const btn = makeBtn(v.label, null, v.id === 'high' ? 'active' : '', () => {
      handlers.onSetViewDistance?.(v.id);
    });
    if (v.title) btn.title = v.title;
    viewDistanceButtons.set(v.id, btn);
    viewDistanceGroup.appendChild(btn);
  }

  const toggleGroup = el('div', 'control-group dock-shortcuts');
  const autoAiBtn = makeBtn('AI 自动', 'M', 'toggle-on dock-ai', () => handlers.onToggleAutoAi?.());
  autoAiBtn.title = '切换左席自动指挥 / 手动指挥 (M)';
  autoAiBtn.setAttribute('aria-pressed', 'true');

  const sfxControl = el('div', 'audio-control');
  const sfxBtn = makeBtn('音效: 开', null, 'toggle-on', () => handlers.onToggleSfx?.());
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
  sfxSlider.addEventListener('input', (e) => handlers.onSetSfxVolume?.(Number(e.target.value) / 100));
  sfxControl.append(sfxBtn, sfxSlider, sfxVolVal);

  const bgmControl = el('div', 'audio-control');
  const bgmBtn = makeBtn('BGM: 关', null, 'toggle-off', () => handlers.onToggleBgm?.());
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
  bgmSlider.addEventListener('input', (e) => handlers.onSetBgmVolume?.(Number(e.target.value) / 100));
  bgmControl.append(bgmBtn, bgmSlider, bgmVolVal);

  const fullscreenBtn = makeBtn('全屏', null, 'dock-fullscreen', () => handlers.onToggleFullscreen?.());
  fullscreenBtn.title = '切换网页全屏显示';
  const minimizeHudBtn = document.createElement('button');
  minimizeHudBtn.type = 'button';
  minimizeHudBtn.className = 'hud-btn dock-minimize';
  minimizeHudBtn.setAttribute('aria-label', '最小化信息面板');
  minimizeHudBtn.title = '最小化：仅显示双方战况摘要';
  minimizeHudBtn.appendChild(createIcon(UI_ICONS.minimize, 'mc-icon dock-minimize-icon'));
  minimizeHudBtn.addEventListener('click', () => handlers.onMinimizeHud?.());
  const restoreHudBtn = document.createElement('button');
  restoreHudBtn.type = 'button';
  restoreHudBtn.className = 'hud-btn hud-restore-btn';
  restoreHudBtn.setAttribute('aria-label', '展开信息面板');
  restoreHudBtn.title = '展开所有信息面板';
  restoreHudBtn.inert = true;
  restoreHudBtn.appendChild(createIcon(UI_ICONS.restore, 'mc-icon'));
  restoreHudBtn.addEventListener('click', () => handlers.onRestoreHud?.());
  const installBtn = makeBtn('本地安装', null, '', () => handlers.onInstallApp?.());
  installBtn.title = '将游戏安装到桌面或主屏幕，支持本地快速启动与离线游玩';
  const showFpsBtn = makeBtn('显示 FPS: 关', null, 'toggle-off', () => handlers.onToggleShowFps?.());
  showFpsBtn.title = '开启后，在屏幕右上方信息栏下方显示当前 FPS';
  showFpsBtn.setAttribute('aria-pressed', 'false');
  const tacticalBtn = makeBtn('展开', null, 'dock-collapse', () => ctx.onToggleTactics?.());
  tacticalBtn.setAttribute('aria-controls', 'tactical-dock');
  tacticalBtn.title = '展开或收起战术面板';
  const codexBtn = makeBtn('图鉴', null, 'dock-codex', () => ctx.onOpenCodex?.());
  codexBtn.title = '打开统帅图鉴与七兵种相克参数';
  const settingsBtn = makeBtn('菜单', null, 'dock-menu', () => ctx.onOpenMenu?.());

  const cameraSelect = makeSelect('战场视角', CAMERA_PRESETS.map((p) => [p.id, p.label]));
  cameraSelect.classList.add('dock-camera-select');
  cameraSelect.value = 'smart';
  cameraSelect.addEventListener('change', () => handlers.onCameraPreset?.(cameraSelect.value));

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
  cameraSpeedSlider.addEventListener('input', (e) => handlers.onCameraSpeed?.(Number(e.target.value)));
  const cameraSpeedTicks = el('div', 'dock-camera-speed-ticks');
  ['慢', '中', '快'].forEach((label, idx) => {
    const tick = el('span', idx === 1 ? 'active' : '', label);
    tick.addEventListener('click', () => handlers.onCameraSpeed?.(idx));
    cameraSpeedTicks.appendChild(tick);
  });
  cameraSpeedControl.append(cameraSpeedSlider, cameraSpeedTicks);

  const weatherBtn = makeBtn('天气', '⇧T', 'dock-weather weather-badge clear', () => handlers.onCycleWeather?.());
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

  toggleGroup.append(autoAiBtn, resetBtn, codexBtn, settingsBtn);
  const transportGroup = el('div', 'control-group dock-transport');
  transportGroup.append(pauseBtn, speedGroup);
  const primaryRow = el('div', 'dock-action-row');
  primaryRow.append(actionsGroup, transportGroup, toggleGroup);
  controlsBar.append(primaryRow);

  const elementBar = el('div', 'element-bar glass-panel hud-interactive');
  const arrowElemGroup = el('div', 'control-group');
  arrowElemGroup.appendChild(el('span', 'group-label', '属性箭'));
  for (const item of ARROW_ELEMENTS) {
    const btn = makeBtn(item.label, null, `elem-btn ${item.cls}${item.id === -1 ? ' active' : ''}`, () => {
      handlers.onSetArrowElement?.(item.id);
    });
    if (item.effect) btn.title = item.effect;
    arrowElemButtons.set(item.id, btn);
    arrowElemGroup.appendChild(btn);
  }
  const magicElemGroup = el('div', 'control-group');
  magicElemGroup.appendChild(el('span', 'group-label', '属性魔法'));
  for (const item of MAGIC_ELEMENTS) {
    const btn = makeBtn(item.label, null, `elem-btn ${item.cls}${item.id === -1 ? ' active' : ''}`, () => {
      handlers.onSetMagicElement?.(item.id);
    });
    if (item.effect) btn.title = item.effect;
    magicElemButtons.set(item.id, btn);
    magicElemGroup.appendChild(btn);
  }
  elementBar.append(arrowElemGroup, magicElemGroup);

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

  const strategyGrid = el('div', 'strategy-grid');

  const commanderSkillCardEl = document.createElement('button');
  commanderSkillCardEl.type = 'button';
  commanderSkillCardEl.className = 'strategy-card commander-skill-card locked';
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
  commanderSkillCardEl.append(cmdCardTop, cmdCardMain, cmdCardEffect, cmdCardStatus, cmdCardHotkey, cmdCardBar);
  commanderSkillCardEl.addEventListener('click', () => handlers.onCastCommanderSkill?.());
  const showCmdCardTip = () => ctx.showCommanderSkillCardTip?.(commanderSkillCardEl);
  const hideCmdCardTip = () => ctx.hideTooltip?.();
  commanderSkillCardEl.addEventListener('mouseenter', showCmdCardTip);
  commanderSkillCardEl.addEventListener('mouseleave', hideCmdCardTip);
  commanderSkillCardEl.addEventListener('focus', showCmdCardTip);
  commanderSkillCardEl.addEventListener('blur', hideCmdCardTip);
  strategyGrid.appendChild(commanderSkillCardEl);
  const commanderSkillCard = {
    card: commanderSkillCardEl,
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
    card.addEventListener('click', () => handlers.onCastStrategy?.(meta.id));
    const showTip = () => ctx.showStrategyTooltip?.(meta, card);
    const hideTip = () => ctx.hideTooltip?.();
    card.addEventListener('mouseenter', showTip);
    card.addEventListener('mouseleave', hideTip);
    card.addEventListener('focus', showTip);
    card.addEventListener('blur', hideTip);

    strategyGrid.appendChild(card);
    strategyCards.push({ meta, card, statusSpan, activeBar });
  }
  strategyPanel.append(strategyHeader, strategyGrid);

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
    card.dataset.masteryLevel = '1';
    card.title = `${def.title} (${hotkey}) · 人口 ${meta.populationCost} · 训练 ${meta.trainingTime}s`;

    const topRow = el('div', 'recruit-top');
    const roleWrap = el('span', 'recruit-role-wrap');
    roleWrap.append(
      createIcon(ROLE_ICONS[def.role], 'mc-icon recruit-icon'),
      el('span', 'recruit-name', def.title),
    );
    const lvBadge = el('span', 'recruit-lv-badge lv-1', 'Lv.1');
    const hotkeySpan = el('span', 'recruit-hotkey', hotkey);
    topRow.append(roleWrap, lvBadge, hotkeySpan);

    const metaRow = el('div', 'recruit-meta');
    const costSpan = el('span', 'recruit-cost', `人口 ${meta.populationCost}`);
    const countSpan = el('span', 'recruit-count', '0/0');
    metaRow.append(costSpan, countSpan);

    const expRow = el('div', 'recruit-exp-row');
    const expText = el('span', 'recruit-exp-text', '经验 0/0');
    const expTrack = el('div', 'recruit-exp-track');
    const expFill = el('div', 'recruit-exp-fill');
    expTrack.appendChild(expFill);
    expRow.append(expText, expTrack);

    const statusSpan = el('div', 'recruit-status', '待命');
    const progressBar = el('div', 'recruit-progress-bar');

    card.append(topRow, metaRow, expRow, statusSpan, progressBar);
    card.addEventListener('click', () => handlers.onRecruitUnit?.(def.role));
    const showTip = () => ctx.showRoleMasteryTooltip?.(0, def.role, card, false);
    const hideTip = () => ctx.hideTooltip?.();
    card.addEventListener('mouseenter', showTip);
    card.addEventListener('mouseleave', hideTip);
    card.addEventListener('focus', showTip);
    card.addEventListener('blur', hideTip);
    recruitGrid.appendChild(card);
    recruitCards.push({ role: def.role, card, lvBadge, expText, expFill, countSpan, statusSpan, progressBar });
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
    btn.addEventListener('click', () => handlers.onCancelTraining?.(def.role));
    recruitQueueList.appendChild(btn);
    trainingQueueSlots.push({ role: def.role, btn, timeSpan, progressBar });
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
    btn.addEventListener('click', () => handlers.onCancelQueue?.(i));
    recruitQueueList.appendChild(btn);
    waitingQueueSlots.push({ index: i, btn, iconSpan, labelSpan, _lastRole: -1 });
  }

  const queueEmptyEl = el('span', 'recruit-queue-empty', '暂无生产任务');
  recruitQueueList.appendChild(queueEmptyEl);
  recruitQueueRow.append(recruitQueueLabel, recruitQueueList);

  const recruitAuto = el('div', 'recruit-auto-notice');
  const recruitAutoText = el('span', 'recruit-auto-state', '部队由统帅自动招募');
  const switchManualBtn = makeBtn('切换手动', null, 'primary', () => handlers.onToggleAutoAi?.());
  recruitAuto.append(createIcon(STRATEGY_ICONS[Strategy.Recruit], 'mc-icon recruit-auto-icon'), recruitAutoText, switchManualBtn);
  const manualRecruit = el('div', 'recruit-manual-controls hidden');
  manualRecruit.append(recruitHeader, recruitGrid, recruitQueueRow);
  recruitPanel.append(recruitAuto, manualRecruit);

  const commandBar = el('div', 'command-bar glass-panel hud-interactive');
  const orderSelect = makeSelect('军令', ORDER_OPTIONS);
  orderSelect.addEventListener('change', () => handlers.onSetManualOrder?.(orderSelect.value));
  const formationSelect = makeSelect('阵型', [['auto', '自动'], ...DOCTRINE_META.map((m) => [m.id, m.nameZh])]);
  formationSelect.addEventListener('change', () => handlers.onSetFormation?.(formationSelect.value === 'auto' ? 'auto' : Number(formationSelect.value)));
  const upgradeUnits = makeBtn('军团 Lv.1', null, '', () => handlers.onUpgrade?.('units'));
  const upgradeCastle = makeBtn('城堡 Lv.1', null, '', () => handlers.onUpgrade?.('castle'));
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
      select.addEventListener('change', () => handlers.onSetRoleOrder?.(side, role, Number(select.value)));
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
    tab.addEventListener('click', () => ctx.onSelectTacticalTab?.(id));
    entry.tab = tab;
    tabs.appendChild(tab);
    tacticalDock.appendChild(entry.pane);
  }
  nav.append(tabs, tacticalBtn, cameraSelect, cameraSpeedControl, weatherBtn, dragonBuffBadge, fullscreenBtn, minimizeHudBtn);
  controlsBar.prepend(nav);
  bottom.append(tacticalDock, controlsBar);

  return {
    bottom,
    actionSkills,
    speedButtons,
    cameraButtons,
    qualityButtons,
    viewDistanceButtons,
    arrowElemButtons,
    magicElemButtons,
    strategyCards,
    recruitCards,
    trainingQueueSlots,
    waitingQueueSlots,
    menuControls: { camGroup, qualityGroup, viewDistanceGroup, sfxControl, bgmControl, installBtn, showFpsBtn },
    refs: {
      bottom,
      commanderSkillBtn,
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
      recruitPanel,
      recruitAuto,
      recruitAutoText,
      manualRecruit,
      recruitQueueRow,
      queueEmptyEl,
      reserveHintVal: reserveHint.querySelector('b'),
      weatherBtn,
      dragonBuffBadge,
      dragonBuffTitle,
      dragonBuffTimer,
      dragonBuffFill,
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
      spHintVal: spHint.querySelector('b'),
    },
  };
}

export function updateCommanderSkillCard(entry, cs, cmd, renderPortrait) {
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
    renderPortrait(avatar, cmd);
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

export function updateActionSkills(ui, sim) {
  for (const { kind, btn, label, status: statusEl, kbd } of ui._actionSkills) {
    if (kind === 'commanderSkill') {
      const cs = sim.getCommanderSkillStatus?.(0);
      ui._lastCommanderSkillStatus = cs || null;
      if (!cs) {
        setDisabled(btn, true);
        setText(statusEl, '未选统帅');
        updateCommanderSkillCard(ui.commanderSkillCard, null, null, (c, cmd, o) => ui._renderCommanderPortrait(c, cmd, o));
        continue;
      }
      const cmd = COMMANDER_BY_ID.get(cs.commanderId);
      const cooling = (cs.cooldown || 0) > 0.05;
      const canCast = Boolean(cs.ready);
      setDisabled(btn, !canCast);
      const nameEl = btn.querySelector('.dock-skill-name');
      if (nameEl) setText(nameEl, cs.skillName || '统帅技');
      if (cmd && ui._lastCommanderSkillId !== cmd.id) {
        ui._lastCommanderSkillId = cmd.id;
        const iconEl = btn.querySelector('.dock-skill-icon');
        if (iconEl) iconEl.innerHTML = renderCommanderEmblemSvg(cmd);
      }
      setText(
        statusEl,
        cs.active
          ? `生效 ${Number(cs.activeRemaining || 0).toFixed(1)}s`
          : cooling
            ? `${Number(cs.cooldown).toFixed(1)}s`
            : canCast ? '就绪' : '不可用',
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
      updateCommanderSkillCard(ui.commanderSkillCard, cs, cmd, (c, m, o) => ui._renderCommanderPortrait(c, m, o));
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
    const remaining = status.duration > 0 ? Math.max(0, Math.min(100, (100 * status.cooldown) / status.duration)) : 0;
    const progress = `${Math.round(remaining)}%`;
    if (btn.style.getPropertyValue('--cooldown-pct') !== progress) btn.style.setProperty('--cooldown-pct', progress);
  }
}

export function updateCommandControls(refs, sim, tacticsExpanded, tacticsTab) {
  setValue(refs.orderSelect, sim.manualOrder?.[0] || 'auto');
  const formation = sim.manualFormation?.[0];
  setValue(refs.formationSelect, formation >= 0 ? formation : 'auto');
  if (tacticsExpanded && tacticsTab === 'command') {
    refs.roleCommandControls.forEach(({ row, heading, controls }, side) => {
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
  for (const [kind, button, label] of [['units', refs.upgradeUnits, '军团'], ['castle', refs.upgradeCastle, '城堡']]) {
    const status = sim.getUpgradeStatus?.(0, kind);
    if (!status) continue;
    setText(button, `${label} Lv.${status.level}${status.level < 3 ? ` · ◆${status.cost}` : ' · 满级'}`);
    setDisabled(button, !status.canUpgrade);
    setTitle(button, status.canUpgrade ? `消耗 ${status.cost} 谋略点升级` : status.reason || '暂不可升级');
  }
}

export function updateRecruitPanel(ui, sim) {
  const r = ui.refs;
  if (r.reserveHintVal) {
    setText(r.reserveHintVal, `${sim.getReservePopulation?.(0) ?? 0}/${POOL_CAP}`);
  }
  const leftOrders = sim.training?.[0];
  for (let i = 0; i < ui.recruitCards.length; i++) {
    const entry = ui.recruitCards[i];
    const mastery = getSafeRoleMasteryStatus(sim, 0, entry.role);
    const lv = mastery.level || 1;
    if (entry.card.dataset.masteryLevel !== String(lv)) {
      entry.card.dataset.masteryLevel = String(lv);
    }
    setText(entry.lvBadge, `Lv.${lv}`);
    setClassName(entry.lvBadge, `recruit-lv-badge lv-${lv}`);
    setText(entry.expText, mastery.isMax ? 'MAX' : `经验 ${mastery.produced}/${mastery.nextThreshold}`);
    setWidth(entry.expFill, mastery.isMax ? 100 : Math.max(0, Math.min(100, (mastery.progress || 0) * 100)));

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

  let activeTrainingCount = 0;
  for (let i = 0; i < ui.trainingQueueSlots.length; i++) {
    const slot = ui.trainingQueueSlots[i];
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
  for (let i = 0; i < ui.waitingQueueSlots.length; i++) {
    const slot = ui.waitingQueueSlots[i];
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

export function updateStrategyPanel(strategyCards, sim, leftSp) {
  const leftTimers = sim.strategyTimer?.[0];
  for (let i = 0; i < strategyCards.length; i++) {
    const entry = strategyCards[i];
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
