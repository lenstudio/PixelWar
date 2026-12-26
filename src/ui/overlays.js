import {
  DIFFICULTY_OPTIONS,
  Role,
  RunState,
  Strategy,
  STRATEGY_META,
  TEAM_SIZE,
  TERRAIN_PROFILES,
} from '../constants.js';
import { createIcon, ROLE_ICONS, STRATEGY_ICONS, UI_ICONS } from '../icons.js';
import { COMMANDERS } from '../commanders.js';
import {
  el,
  makeBattleStats,
  makeBtn,
  makeOverlayStat,
  makeSelect,
  QUALITY_PRESETS,
  setDisabled,
  setText,
  setValue,
  settingField,
  updateBattleStats,
  WEATHER_LABELS,
} from './shared.js';

export function buildPauseOverlay(handlers) {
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
  pauseResumeBtn.addEventListener('click', () => handlers.onTogglePause?.());
  const pauseResetBtn = el('button', 'overlay-btn', '重新开始');
  pauseResetBtn.type = 'button';
  pauseResetBtn.addEventListener('click', () => handlers.onReset?.());
  const pauseSettingsBtn = el('button', 'overlay-btn', '菜单与存档');
  pauseSettingsBtn.type = 'button';
  pauseSettingsBtn.addEventListener('click', () => handlers.onOpenMenu?.());
  const pauseCodexBtn = el('button', 'overlay-btn', '统帅图鉴');
  pauseCodexBtn.type = 'button';
  pauseCodexBtn.addEventListener('click', () => handlers.onOpenCodex?.());
  pauseActions.append(pauseResumeBtn, pauseCodexBtn, pauseSettingsBtn, pauseResetBtn);
  pauseCard.append(pauseBadge, pauseTitle, pauseSubtitle, pauseActions);
  pauseOverlay.appendChild(pauseCard);
  return pauseOverlay;
}

export function buildRoundOverlay(handlers) {
  const overlay = el('div', 'hud-overlay');
  const overlayCard = el('div', 'overlay-card');
  const overlayBadge = el('div', 'overlay-badge');
  const overlayBadgeIcon = createIcon(UI_ICONS.victory, 'mc-icon overlay-badge-icon');
  overlayBadge.append(overlayBadgeIcon, document.createTextNode('PixelWar 像素攻城'));
  const overlayTitle = el('h2', 'overlay-title');
  const overlaySubtitle = el('p', 'overlay-subtitle', '');
  const overlayStats = el('div', 'overlay-stats');
  const ovRound = makeOverlayStat('回合', '1', UI_ICONS.round);
  const ovScore = makeOverlayStat('得分', '0', UI_ICONS.score);
  const ovBest = makeOverlayStat('最高', '0', UI_ICONS.best);
  overlayStats.append(ovRound.root, ovScore.root, ovBest.root);
  const overlayBtn = el('button', 'overlay-btn', '下一回合');
  overlayBtn.type = 'button';
  overlayBtn.addEventListener('click', () => handlers.onContinue?.());
  const roundBattleStats = makeBattleStats();
  overlayCard.append(overlayBadge, overlayTitle, overlaySubtitle, overlayStats, roundBattleStats.root, overlayBtn);
  overlay.appendChild(overlayCard);
  return {
    overlay,
    overlayCard,
    overlayBadgeIcon,
    overlayTitle,
    overlaySubtitle,
    overlayBtn,
    roundBattleStats,
    ovRoundVal: ovRound.val,
    ovScoreVal: ovScore.val,
    ovBestVal: ovBest.val,
  };
}

export function buildTitleOverlay(handlers) {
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
  const titleBtnRow = el('div', 'title-btn-row');
  const titleStartBtn = el('button', 'overlay-btn primary title-start-btn', '开始');
  titleStartBtn.type = 'button';
  const titleCodexBtn = el('button', 'overlay-btn title-codex-btn', '统帅图鉴');
  titleCodexBtn.type = 'button';
  titleCodexBtn.addEventListener('click', () => handlers.onOpenCodex?.());
  titleBtnRow.append(titleStartBtn, titleCodexBtn);
  const titleAudioLabel = el('label', 'title-audio-option');
  const titleAudioCheck = document.createElement('input');
  titleAudioCheck.type = 'checkbox';
  titleAudioCheck.checked = true;
  titleAudioLabel.append(titleAudioCheck, el('span', '', '开启声音（音效与音乐）'));
  titleStartBtn.addEventListener('click', () => {
    handlers.onStartGame?.(titleAudioCheck.checked);
  });
  titleActions.append(titleBtnRow, titleAudioLabel);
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

  return { titleOverlay, titleStartBtn, titleAudioCheck };
}

export function buildMenu(controls, handlers, closeMenu, onOpenCodex) {
  const dialog = el('dialog', 'settings-dialog');
  dialog.setAttribute('aria-labelledby', 'settings-title');
  const header = el('header', 'settings-header');
  const title = el('h2', '', '游戏菜单');
  title.id = 'settings-title';
  const close = makeBtn('关闭', null, '', () => closeMenu());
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
  difficulty.addEventListener('change', () => handlers.onSetDifficulty?.(difficulty.value));
  const cmdOpts = COMMANDERS.map((c) => [c.id, `${c.name} · ${c.specialtyLabel}`]);
  const playerCmd = makeSelect('左席统帅', cmdOpts);
  playerCmd.addEventListener('change', () => handlers.onSetPlayerCommander?.(playerCmd.value));
  const enemyCmd = makeSelect('右席统帅', [['random', '首局随机'], ...cmdOpts]);
  enemyCmd.addEventListener('change', () => handlers.onSetEnemyCommander?.(enemyCmd.value));
  const startCampaign = makeBtn('新战役', null, 'primary', () => {
    handlers.onStartCampaign?.(difficulty.value);
    closeMenu();
  });
  const save = makeBtn('保存战斗', null, '', () => handlers.onSaveGame?.());
  const load = makeBtn('读取存档', null, '', () => {
    if (handlers.onLoadGame?.() !== false) closeMenu();
  });
  const openCodexBtn = makeBtn('统帅图鉴', null, '', () => {
    closeMenu();
    onOpenCodex?.();
  });
  const saveRow = el('div', 'settings-actions');
  saveRow.append(startCampaign, openCodexBtn, save, load);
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
  const sandboxForm = el('div', 'settings-form');
  sandboxForm.append(settingField('左席人口', left), settingField('右席人口', right), settingField('天气', weather), settingField('地形', terrain));
  const sandboxActions = el('div', 'settings-actions');
  const startSandbox = makeBtn('开启新沙盒', null, 'primary', () => {
    const config = {
      leftCount: Math.max(5, Math.min(TEAM_SIZE, Number(left.value) || TEAM_SIZE)),
      rightCount: Math.max(5, Math.min(TEAM_SIZE, Number(right.value) || TEAM_SIZE)),
      weather: Number(weather.value),
      terrain: terrain.value,
    };
    handlers.onStartSandbox?.(config);
    closeMenu();
  });
  const stopSandbox = makeBtn('返回战役', null, '', () => {
    handlers.onStopSandbox?.();
    closeMenu();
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
  const guideText = el('p', 'settings-guide', '开启自动指挥时，左席统帅会自动招募部队并施放谋略；按 M 或点击开关可切至手动模式（整体游戏速度自动减半，方便手动操作）。军令、阵型和兵种属性可在战术面板调整。谋略点同时用于战术与升级，注意公共冷却。每回合内持续训练同一兵种会累积经验并自动晋升 Lv.2 精锐 / Lv.3 传奇（与军团升级乘算叠加，晋升奖励谋略点，Lv.3 附带限时攻速强化与专属绝技）。沙盒可自定义战场。');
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
  const stats = makeBattleStats();
  battle.appendChild(stats.root);
  const recentHeading = el('h3', 'hidden', '上一回合战报');
  const recentStats = makeBattleStats();
  recentStats.root.classList.add('hidden');
  battle.append(recentHeading, recentStats.root);
  const notice = el('div', 'menu-notice hidden');
  notice.setAttribute('role', 'status');
  dialog.append(header, body, notice);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeMenu();
    }
  });
  return { dialog, close, difficulty, playerCmd, enemyCmd, save, load, stopSandbox, left, right, weather, terrain, actualQuality, stats, recentHeading, recentStats, notice };
}

export function updateMenuState(ui, sim, uiState) {
  const menu = ui.refs.menu;
  const difficulty = sim.difficulty || 'normal';
  setDisabled(menu.load, uiState.hasSave === false);
  setDisabled(menu.stopSandbox, !sim.sandboxConfig);
  setValue(menu.difficulty, difficulty);
  if (sim.sandboxConfig !== ui._lastSandboxConfig) {
    ui._lastSandboxConfig = sim.sandboxConfig;
    if (sim.sandboxConfig) {
      setValue(menu.left, sim.sandboxConfig.leftCount);
      setValue(menu.right, sim.sandboxConfig.rightCount);
      setValue(menu.weather, sim.sandboxConfig.weather);
      setValue(menu.terrain, sim.sandboxConfig.terrain);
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
    updateBattleStats(menu.stats, sim);
    if (ui._recentRound) {
      menu.recentHeading.classList.remove('hidden');
      menu.recentStats.root.classList.remove('hidden');
      setText(menu.recentHeading, `第 ${ui._recentRound.round} 回合战报`);
      updateBattleStats(menu.recentStats, ui._recentRound);
    }
  }
}

export function updateRoundOverlay(ui, sim, generation) {
  const r = ui.refs;
  if (sim.state !== RunState.Fighting) updateBattleStats(r.roundBattleStats, sim);
  const stateKey = `${generation}:${sim.state}:${sim.commanders.join('/')}`;
  if (stateKey === ui._lastStateKey) return;
  ui._lastStateKey = stateKey;
  if (sim.state === RunState.Fighting) {
    r.overlay.classList.remove('visible');
    return;
  }
  const names = [sim.getCommanderName(0), sim.getCommanderName(1)];
  if (sim.roundStats) {
    ui._recentRound = {
      round: sim.currentRound,
      commanderNames: names,
      roundStats: sim.roundStats.map((stats) => ({ ...stats })),
    };
  }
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
