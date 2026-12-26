import { ArcherSim } from './simulation.js';
import { BattleScene3D, BATTLEFIELD_INTRO_DURATION } from './scene3d.js';
import { GameAudio } from './audio.js';
import { GameUI, RECRUIT_HOTKEYS, ROLE_BADGES, STRATEGY_HOTKEYS } from './ui.js';
import { ARROW_MAGIC_ELEMENT, MAGIC_ELEMENT_META, RunState } from './constants.js';
import { COMMANDERS } from './commanders.js';

const COMMANDER_IDS = new Set(COMMANDERS.map((c) => c.id));

function pickRandomCommanderId(excludeId = null) {
  if (!COMMANDERS.length) return 'barton';
  const pool = excludeId && COMMANDERS.length > 1
    ? COMMANDERS.filter((c) => c.id !== excludeId)
    : COMMANDERS;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx]?.id || COMMANDERS[0].id;
}

const BEST_SCORE_KEY = 'archer_duel_3d_best_score';
const QUALITY_KEY = 'archer_duel_3d_quality';
const VIEW_DISTANCE_KEY = 'archer_duel_3d_view_distance';
const AUDIO_SETTINGS_KEY = 'archer_duel_3d_audio';
const SAVE_KEY = 'archer_duel_3d_save_v1';
const SHOW_FPS_KEY = 'archer_duel_3d_show_fps';
const SETTINGS_KEY = 'archer_duel_3d_settings_v1';
const ROUND_WINS_KEY = 'archer_duel_3d_round_wins_v1';
const MAX_SUBSTEP = 1 / 60;
const MAX_FPS = 120;
const MIN_FRAME_MS = 1000 / MAX_FPS;
const HUD_INTERVAL = 1000 / 15;
const QUALITY_LEVELS = ['low', 'medium', 'high'];
const VIEW_DISTANCE_LEVELS = ['low', 'medium', 'high'];
const SPEED_LEVELS = [1, 2, 4];
const MANUAL_SPEED_SCALE = 0.5;
const CAMERA_PRESETS = ['overview', 'left', 'right', 'cinematic', 'smart', 'smart_broadcast', 'smart_steady', 'smart_cinema', 'smart_cut', 'scoreboard'];
const CAMERA_SPEEDS = [0, 1, 2];
const DIFFICULTY_LEVELS = ['easy', 'normal', 'hard', 'hell'];
const ARROW_ELEMENTS = [-1, ...Object.keys(ARROW_MAGIC_ELEMENT).map(Number)];
const MAGIC_ELEMENTS = [-1, ...MAGIC_ELEMENT_META.map(element => element.id)];
const MANUAL_ORDERS = ['auto', 'attack', 'defend', 'focus', 'retreat'];
const MANUAL_FORMATIONS = [-1, 0, 1, 2, 3];

function loadAudioSettings() {
  try {
    const raw = window.localStorage.getItem(AUDIO_SETTINGS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function saveAudioSettings(audio) {
  try {
    window.localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify({
      sfxVolume: audio.getSfxVolume(),
      sfxMuted: audio.isMuted(),
      bgmVolume: audio.getBgmVolume(),
      bgmEnabled: audio.isBgmEnabled(),
    }));
  } catch {
    // Ignore storage errors
  }
}

function loadQuality() {
  try {
    const val = window.localStorage.getItem(QUALITY_KEY);
    return QUALITY_LEVELS.includes(val) ? val : 'auto';
  } catch {
    return 'auto';
  }
}

function saveQuality(q) {
  try {
    window.localStorage.setItem(QUALITY_KEY, q);
  } catch {
    // Ignore storage errors
  }
}

function loadViewDistance() {
  try {
    const val = window.localStorage.getItem(VIEW_DISTANCE_KEY);
    return VIEW_DISTANCE_LEVELS.includes(val) ? val : 'high';
  } catch {
    return 'high';
  }
}

function saveViewDistance(v) {
  try {
    window.localStorage.setItem(VIEW_DISTANCE_KEY, v);
  } catch {
    // Ignore storage errors
  }
}

function loadBestScore() {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_KEY);
    const val = Number.parseInt(raw || '0', 10);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score) {
  try {
    window.localStorage.setItem(BEST_SCORE_KEY, String(Math.floor(score)));
  } catch {
    // Ignore storage errors (private mode / quota)
  }
}

function hasLocalSave() {
  try {
    return Boolean(window.localStorage.getItem(SAVE_KEY));
  } catch {
    return false;
  }
}

function loadShowFps() {
  try {
    return window.localStorage.getItem(SHOW_FPS_KEY) === '1';
  } catch {
    return false;
  }
}

function saveShowFps(enabled) {
  try {
    window.localStorage.setItem(SHOW_FPS_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

function loadRoundWins() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(ROUND_WINS_KEY) || 'null');
    if (Array.isArray(raw) && raw.length >= 2) {
      const b = Number(raw[0]);
      const r = Number(raw[1]);
      if (Number.isFinite(b) && b >= 0 && Number.isFinite(r) && r >= 0) {
        return [Math.floor(b), Math.floor(r)];
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [0, 0];
}

function saveRoundWins(wins) {
  try {
    window.localStorage.setItem(ROUND_WINS_KEY, JSON.stringify([
      Math.max(0, Math.floor(wins[0] || 0)),
      Math.max(0, Math.floor(wins[1] || 0)),
    ]));
  } catch {
    // Ignore storage errors
  }
}

function loadUserSettings() {
  const defaults = {
    speedMultiplier: 1,
    cameraPreset: 'smart',
    cameraSpeed: 1,
    autoAiLeft: true,
    difficulty: 'normal',
    arrowElement: -1,
    magicElement: -1,
    manualOrder: 'auto',
    manualFormation: -1,
    playerCommanderId: COMMANDERS[0]?.id || 'barton',
    enemyCommanderId: 'random',
  };
  try {
    const raw = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return defaults;
    return {
      speedMultiplier: SPEED_LEVELS.includes(raw.speedMultiplier) ? raw.speedMultiplier : defaults.speedMultiplier,
      cameraPreset: CAMERA_PRESETS.includes(raw.cameraPreset) ? raw.cameraPreset : defaults.cameraPreset,
      cameraSpeed: CAMERA_SPEEDS.includes(raw.cameraSpeed) ? raw.cameraSpeed : defaults.cameraSpeed,
      autoAiLeft: typeof raw.autoAiLeft === 'boolean' ? raw.autoAiLeft : defaults.autoAiLeft,
      difficulty: DIFFICULTY_LEVELS.includes(raw.difficulty) ? raw.difficulty : defaults.difficulty,
      arrowElement: ARROW_ELEMENTS.includes(raw.arrowElement) ? raw.arrowElement : defaults.arrowElement,
      magicElement: MAGIC_ELEMENTS.includes(raw.magicElement) ? raw.magicElement : defaults.magicElement,
      manualOrder: MANUAL_ORDERS.includes(raw.manualOrder) ? raw.manualOrder : defaults.manualOrder,
      manualFormation: MANUAL_FORMATIONS.includes(raw.manualFormation) ? raw.manualFormation : defaults.manualFormation,
      playerCommanderId: COMMANDER_IDS.has(raw.playerCommanderId) ? raw.playerCommanderId : defaults.playerCommanderId,
      enemyCommanderId: (raw.enemyCommanderId === 'random' || COMMANDER_IDS.has(raw.enemyCommanderId)) ? raw.enemyCommanderId : defaults.enemyCommanderId,
    };
  } catch {
    return defaults;
  }
}

function saveUserSettings(settings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

function initialAutoQuality() {
  const coarse = Boolean(
    window.matchMedia?.('(pointer: coarse)')?.matches ||
    window.matchMedia?.('(any-pointer: coarse)')?.matches ||
    (navigator.maxTouchPoints ?? 0) > 1
  );
  const memory = navigator.deviceMemory;
  const cores = navigator.hardwareConcurrency;
  if ((memory && memory <= 3) || (cores && cores <= 4)) return 'low';
  if (coarse || (memory && memory <= 6)) return 'medium';
  return 'high';
}

function bootstrap() {
  const canvasContainer = document.getElementById('canvas-container');
  const hudRoot = document.getElementById('hud-root');
  if (!canvasContainer || !hudRoot) {
    throw new Error('Missing #canvas-container or #hud-root in index.html');
  }

  const savedSettings = loadUserSettings();
  const urlCommander = new URLSearchParams(window.location.search).get('commander');
  let playerCommanderId = (urlCommander && COMMANDER_IDS.has(urlCommander))
    ? urlCommander
    : pickRandomCommanderId();
  let enemyAutoRandom = false;
  let enemyCommanderId = pickRandomCommanderId(playerCommanderId);
  let speedMultiplier = savedSettings.speedMultiplier;
  let cameraPreset = savedSettings.cameraPreset;
  let cameraSpeed = savedSettings.cameraSpeed;
  let titleScreenActive = true;
  let quality = loadQuality();
  let actualQuality = quality === 'auto' ? initialAutoQuality() : quality;
  let viewDistance = loadViewDistance();
  let sampleTime = 0;
  let sampleFrames = 0;
  let fastWindows = 0;
  let autoGraceUntil = performance.now() + 800;
  let autoUpgradeBlockedUntil = 0;
  let lastAutoUpgradeAt = -Infinity;
  let fpsTrackTime = 0;
  let fpsTrackFrames = 0;
  let smoothedFps = 0;
  let hasSave = hasLocalSave();
  let autoAiLeft = savedSettings.autoAiLeft;
  let hudMinimized = false;
  let showFps = loadShowFps();
  let lastSavedBest = loadBestScore();
  let lastSavedRoundWins = loadRoundWins();
  let deferredInstallPrompt = null;
  const isStandalone = Boolean(
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator.standalone === true
  );
  const isFullscreen = () => Boolean(
    document.fullscreenElement || document.webkitFullscreenElement
  );

  // Register Service Worker for local installation & offline support
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => reg.update()).catch(() => {});
  }

  let scene = null;
  let ui = null;
  let roundIntro = null;
  let battlefieldIntro = null;
  const audio = new GameAudio();
  const savedAudio = loadAudioSettings();
  if (savedAudio) {
    if (typeof savedAudio.sfxVolume === 'number' && Number.isFinite(savedAudio.sfxVolume)) {
      audio.setSfxVolume(savedAudio.sfxVolume);
    }
    if (typeof savedAudio.bgmVolume === 'number' && Number.isFinite(savedAudio.bgmVolume)) {
      audio.setBgmVolume(savedAudio.bgmVolume);
    }
    if (typeof savedAudio.sfxMuted === 'boolean') {
      audio.setMuted(savedAudio.sfxMuted);
    }
    if (typeof savedAudio.bgmEnabled === 'boolean') {
      audio.setBgmEnabled(savedAudio.bgmEnabled);
    }
  }
  const sim = new ArcherSim({
    onEvent: (type, payload) => {
      audio.handleEvent(type, payload);
      scene?.handleEvent?.(type, payload);
      if (type === 'unit_die') ui?.showUnitSoul(payload.side, payload.role, sim.roundGeneration);
      if (type === 'commander_skill' && payload.cast) ui?.showCommanderCast(sim, payload.side, payload.commanderId);
      if (type === 'role_level_up') ui?.showRoleLevelUp?.(payload, sim);
    },
  });

  scene = new BattleScene3D(canvasContainer);

  const restoreAutoAi = () => {
    sim.setAutoStrategy(0, autoAiLeft);
    sim.setAutoRecruit(0, autoAiLeft);
  };

  const applyCommanders = () => {
    sim.setCommanders(playerCommanderId, enemyCommanderId);
    sim.setAutoRandomEnemyCommander?.(enemyAutoRandom);
  };

  const syncCommanderSelection = () => {
    playerCommanderId = sim.getCommander(0) ?? playerCommanderId;
    enemyCommanderId = sim.getCommander(1) ?? enemyCommanderId;
    if (playerCommanderId === enemyCommanderId) enemyCommanderId = pickRandomCommanderId(playerCommanderId);
    ui.setCommanders(playerCommanderId, enemyCommanderId, { enemyAutoRandom });
  };

  const persistSettings = () => {
    saveUserSettings({
      speedMultiplier,
      cameraPreset,
      cameraSpeed,
      autoAiLeft,
      difficulty: sim.difficulty || 'normal',
      arrowElement: sim.arrowElementOverride?.[0] ?? -1,
      magicElement: sim.magicElementOverride?.[0] ?? -1,
      manualOrder: sim.manualOrder?.[0] || 'auto',
      manualFormation: sim.manualFormation?.[0] ?? -1,
      playerCommanderId,
      enemyCommanderId: enemyAutoRandom ? 'random' : enemyCommanderId,
    });
  };

  const getEffectiveSpeed = () => speedMultiplier * (autoAiLeft ? 1 : MANUAL_SPEED_SCALE);

  const toggleAutoAi = () => {
    autoAiLeft = !autoAiLeft;
    restoreAutoAi();
    ui.setAutoAi(autoAiLeft);
    persistSettings();
    const eff = getEffectiveSpeed();
    ui.showNotice?.(
      autoAiLeft
        ? `已开启 AI 自动指挥（当前速度 ${eff}x）`
        : `已切换手动指挥，整体游戏速度减半（当前速度 ${eff}x）`
    );
  };

  const syncRoundWins = () => {
    const b = Math.max(0, Math.floor(sim.roundWins?.[0] ?? 0));
    const r = Math.max(0, Math.floor(sim.roundWins?.[1] ?? 0));
    if (b !== lastSavedRoundWins[0] || r !== lastSavedRoundWins[1]) {
      lastSavedRoundWins = [b, r];
      saveRoundWins(lastSavedRoundWins);
    }
  };

  const restoreRoundWins = () => {
    sim.roundWins[0] = lastSavedRoundWins[0];
    sim.roundWins[1] = lastSavedRoundWins[1];
  };

  const showRoundIntro = (matchup, startRound) => {
    const duration = ui.showMatchup(matchup);
    roundIntro = { matchup, startRound, startedAt: performance.now(), duration };
  };

  const showRematch = () => {
    if (roundIntro) return;
    const matchup = sim.prepareRematch();
    if (matchup) showRoundIntro(matchup, true);
  };

  const startBattlefieldIntro = (animateMatchupExit = false) => {
    roundIntro = null;
    ui.hideMatchup({ animate: animateMatchupExit });
    battlefieldIntro = 0;
    audio.handleEvent('earth_rumble', {});
  };

  const resetRun = (options) => {
    sim.setPaused(false);
    sim.resetRun(options);
    startBattlefieldIntro();
    restoreAutoAi();
    syncRoundWins();
  };

  const activateAction = (kind, trigger) => {
    audio.unlock();
    if (trigger.call(sim)) ui.flashAction(kind);
  };

  const setActualQuality = (level, reason = 'manual') => {
    actualQuality = level;
    scene.setQuality(level);
    sampleTime = 0;
    sampleFrames = 0;
    fastWindows = 0;
    const now = performance.now();
    autoGraceUntil = now + 800;
    if (reason === 'downgrade') {
      autoUpgradeBlockedUntil = now + (now - lastAutoUpgradeAt < 20000 ? 30000 : 15000);
    } else if (reason === 'upgrade') {
      lastAutoUpgradeAt = now;
    } else {
      autoUpgradeBlockedUntil = 0;
      lastAutoUpgradeAt = -Infinity;
    }
  };

  const startFromTitle = (enableSound) => {
    if (!titleScreenActive) return;
    titleScreenActive = false;
    if (enableSound) {
      audio.setMuted(false);
      audio.setBgmEnabled(true);
      audio.unlock();
    } else {
      audio.setMuted(true);
      audio.setBgmEnabled(false);
    }
    saveAudioSettings(audio);
    ui.setSfxMuted(audio.isMuted());
    ui.setBgmEnabled(audio.isBgmEnabled());
    ui.hideTitleScreen();
    applyCommanders();
    sim.begin(lastSavedBest);
    restoreRoundWins();
    restoreAutoAi();
    syncCommanderSelection();
    persistSettings();
    const commanders = sim.commanders.slice();
    showRoundIntro({ round: sim.currentRound, winner: null, previous: null, commanders }, false);
  };

  ui = new GameUI(hudRoot, {
    onStartGame: (enableSound) => startFromTitle(enableSound),
    onStartWithCommander: (id) => {
      if (!COMMANDER_IDS.has(id)) return;
      if (id === enemyCommanderId) enemyCommanderId = pickRandomCommanderId(id);
      playerCommanderId = id;
      applyCommanders();
      ui.setCommanders?.(playerCommanderId, enemyCommanderId, { enemyAutoRandom });
      persistSettings();
      ui.closeCodex?.();
      if (titleScreenActive) {
        startFromTitle(ui.refs.titleAudioCheck?.checked ?? true);
      } else {
        audio.unlock();
        resetRun();
        ui.showNotice?.(`已由 ${sim.getCommanderName(0)} 领军重开本局`);
      }
    },
    onSetPlayerCommander: (id) => {
      if (id === 'random') id = pickRandomCommanderId(enemyCommanderId);
      if (!COMMANDER_IDS.has(id)) return false;
      if (!sim.setCommander(0, id)) {
        ui.showNotice('两席不能使用同一位统帅');
        return false;
      }
      playerCommanderId = id;
      ui.setCommanders?.(playerCommanderId, enemyCommanderId, { enemyAutoRandom });
      persistSettings();
      return true;
    },
    onSetEnemyCommander: (id) => {
      if (id === 'random') {
        enemyAutoRandom = true;
        enemyCommanderId = pickRandomCommanderId(playerCommanderId);
        sim.setCommander?.(1, enemyCommanderId);
        sim.setAutoRandomEnemyCommander?.(true);
        ui.setCommanders?.(playerCommanderId, enemyCommanderId, { enemyAutoRandom });
        persistSettings();
        return true;
      }
      if (!COMMANDER_IDS.has(id)) return false;
      if (!sim.setCommander(1, id)) {
        ui.showNotice('两席不能使用同一位统帅');
        return false;
      }
      enemyAutoRandom = false;
      enemyCommanderId = id;
      ui.setCommanders?.(playerCommanderId, enemyCommanderId, { enemyAutoRandom });
      persistSettings();
      return true;
    },
    onToggleEnemyAutoRandom: (enabled) => {
      enemyAutoRandom = Boolean(enabled);
      sim.setAutoRandomEnemyCommander?.(enemyAutoRandom);
      ui.setCommanders?.(playerCommanderId, enemyCommanderId, { enemyAutoRandom });
      persistSettings();
    },
    onRandomizeBothCommanders: () => {
      playerCommanderId = pickRandomCommanderId();
      enemyCommanderId = pickRandomCommanderId(playerCommanderId);
      applyCommanders();
      ui.setCommanders?.(playerCommanderId, enemyCommanderId, { enemyAutoRandom });
      persistSettings();
    },
    onMatchupTick: (side) => audio.playMatchupTick?.(side),
    onMatchupLock: (finalLock) => audio.playMatchupLock?.(finalLock),
    onCastCommanderSkill: () => {
      audio.unlock();
      if (sim.castCommanderSkill?.(0)) {
        ui.flashAction('commanderSkill');
      }
    },
    onVolleyBoost: () => activateAction('volley', sim.triggerVolleyBoost),
    onCastleFireRain: () => activateAction('fireRain', sim.triggerCastleFireRain),
    onGustShift: () => activateAction('gust', sim.triggerGustShift),
    onTornado: () => activateAction('tornado', sim.triggerTornado),
    onCycleWeather: () => {
      audio.unlock();
      sim.cycleWeather();
    },
    onTogglePause: () => {
      audio.unlock();
      sim.togglePause();
      ui.flashAction('pause');
    },
    onSetSpeed: (s) => {
      audio.unlock();
      speedMultiplier = s;
      ui.setSpeed(s);
      persistSettings();
    },
    onSetQuality: (q) => {
      audio.unlock();
      quality = QUALITY_LEVELS.includes(q) ? q : 'auto';
      saveQuality(quality);
      setActualQuality(quality === 'auto' ? initialAutoQuality() : quality);
      ui.setQuality(quality);
    },
    onSetViewDistance: (v) => {
      audio.unlock();
      viewDistance = VIEW_DISTANCE_LEVELS.includes(v) ? v : 'high';
      saveViewDistance(viewDistance);
      sim.setCrowdStonesEnabled(viewDistance === 'high');
      scene.setViewDistance(viewDistance);
      ui.setViewDistance(viewDistance);
    },
    onSetArrowElement: (val) => {
      audio.unlock();
      sim.setArrowElementOverride(0, val);
      ui.setArrowElement(val);
      persistSettings();
    },
    onSetMagicElement: (val) => {
      audio.unlock();
      sim.setMagicElementOverride(0, val);
      ui.setMagicElement(val);
      persistSettings();
    },
    onReset: () => {
      audio.unlock();
      resetRun();
      ui.flashAction('reset');
    },
    onCameraSpeed: (level) => {
      const idx = Math.max(0, Math.min(2, Math.round(Number(level) || 0)));
      cameraSpeed = idx;
      scene.setCameraSpeed(idx);
      ui.setCameraSpeed(idx);
      persistSettings();
    },
    onCameraPreset: (preset) => {
      audio.unlock();
      cameraPreset = preset;
      scene.setCameraPreset(preset);
      ui.setCameraPreset(preset);
      persistSettings();
    },
    onToggleSfx: () => {
      audio.setMuted(!audio.isMuted());
      ui.setSfxMuted(audio.isMuted());
      ui.setSfxVolume(audio.getSfxVolume());
      saveAudioSettings(audio);
      audio.unlock();
    },
    onSetSfxVolume: (vol) => {
      audio.setSfxVolume(vol);
      ui.setSfxVolume(audio.getSfxVolume());
      ui.setSfxMuted(audio.isMuted());
      saveAudioSettings(audio);
      audio.unlock();
    },
    onToggleBgm: () => {
      audio.setBgmEnabled(!audio.isBgmEnabled());
      ui.setBgmEnabled(audio.isBgmEnabled());
      ui.setBgmVolume(audio.getBgmVolume());
      saveAudioSettings(audio);
      audio.unlock();
    },
    onSetBgmVolume: (vol) => {
      audio.setBgmVolume(vol);
      ui.setBgmVolume(audio.getBgmVolume());
      ui.setBgmEnabled(audio.isBgmEnabled());
      saveAudioSettings(audio);
      audio.unlock();
    },
    onToggleFullscreen: async () => {
      audio.unlock();
      try {
        if (isFullscreen()) {
          const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
          if (exitFn) await exitFn.call(document);
        } else {
          const root = document.documentElement;
          const reqFn = root.requestFullscreen || root.webkitRequestFullscreen;
          if (reqFn) {
            await reqFn.call(root);
          } else {
            window.alert('当前浏览器不支持网页全屏，请使用浏览器全屏（F11）或添加到主屏幕后打开。');
          }
        }
      } catch {
        window.alert('无法切换全屏，请检查浏览器权限或尝试按 F11 切换全屏。');
      }
    },
    onMinimizeHud: () => {
      audio.unlock();
      hudMinimized = true;
      ui.setHudMode('minimized');
    },
    onRestoreHud: () => {
      audio.unlock();
      hudMinimized = false;
      ui.setHudMode('expanded');
    },
    onInstallApp: async () => {
      audio.unlock();
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice.catch(() => ({ outcome: 'dismissed' }));
        if (choice?.outcome === 'accepted') {
          deferredInstallPrompt = null;
          ui.setInstallState?.('installed');
        }
        return;
      }
      window.alert(
        '本地安装说明：\n' +
        '• 桌面端 Chrome / Edge：点击地址栏右侧的“安装”图标，或在菜单中选择“将站点作为应用安装”。\n' +
        '• iOS Safari：点击底部“分享”按钮，选择“添加到主屏幕”。\n' +
        '• Android Chrome：点击右上角菜单，选择“安装应用”或“添加到主屏幕”。'
      );
    },
    onToggleShowFps: () => {
      audio.unlock();
      showFps = !showFps;
      saveShowFps(showFps);
      ui.setShowFps(showFps);
    },
    onToggleAutoAi: () => {
      audio.unlock();
      toggleAutoAi();
    },
    onRecruitUnit: (role) => {
      audio.unlock();
      if (!autoAiLeft && sim.recruitUnit(0, role)) {
        ui.flashRecruit(role);
      }
    },
    onCancelTraining: (role) => {
      audio.unlock();
      if (!autoAiLeft) {
        sim.cancelTraining(0, role);
      }
    },
    onCancelQueue: (index) => {
      audio.unlock();
      if (!autoAiLeft) {
        sim.cancelQueuedRecruit(0, index);
      }
    },
    onCastStrategy: (strategyId) => {
      audio.unlock();
      sim.castStrategy(0, strategyId);
    },
    onSetManualOrder: (order) => { audio.unlock(); sim.setManualOrder(0, order); persistSettings(); },
    onSetRoleOrder: (side, role, order) => { audio.unlock(); sim.setRoleOrder(side, role, order); },
    onSetFormation: (doctrine) => { audio.unlock(); sim.setFormation(0, doctrine === 'auto' ? -1 : Number(doctrine)); persistSettings(); },
    onSetDifficulty: (difficulty) => {
      audio.unlock();
      sim.setDifficulty(difficulty);
      persistSettings();
    },
    onUpgrade: (kind) => {
      audio.unlock();
      if (sim.upgrade(0, kind)) ui.showNotice?.(kind === 'castle' ? '城堡升级成功' : '士兵升级成功');
    },
    onStartSandbox: (config) => {
      audio.unlock();
      sim.setPaused(false);
      sim.startSandbox(config);
      startBattlefieldIntro();
      restoreAutoAi();
      ui.showNotice?.('已开始自定义沙盒');
    },
    onStopSandbox: () => {
      audio.unlock();
      sim.setPaused(false);
      sim.stopSandbox();
      startBattlefieldIntro();
      restoreAutoAi();
      syncRoundWins();
      ui.showNotice?.('已开始战役');
    },
    onStartCampaign: (difficulty) => {
      audio.unlock();
      sim.setDifficulty(difficulty);
      sim.setPaused(false);
      if (sim.sandboxConfig) sim.stopSandbox();
      else sim.resetRun();
      startBattlefieldIntro();
      restoreAutoAi();
      persistSettings();
      syncRoundWins();
      ui.showNotice?.('已开始新战役');
    },
    onSaveGame: () => {
      try {
        const save = { version: 1, battle: sim.exportState(), autoAiLeft, speedMultiplier, cameraPreset, cameraSpeed };
        window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
        hasSave = true;
        ui.showNotice?.('战斗进度已存档');
        return true;
      } catch {
        ui.showNotice?.('存档失败，请检查浏览器存储空间');
        return false;
      }
    },
    onLoadGame: () => {
      try {
        const save = JSON.parse(window.localStorage.getItem(SAVE_KEY) || 'null');
        const savedCommanders = save?.battle?.state?.commanders;
        const sameCommander = COMMANDER_IDS.has(savedCommanders?.[0]) && savedCommanders[0] === savedCommanders[1];
        if (!save || save.version !== 1 || !sim.importState(save.battle)) throw new Error('Invalid save');
        roundIntro = null;
        ui.hideMatchup();
        battlefieldIntro = sim.state === RunState.Fighting && sim.battleTime === 0 ? 0 : null;
        autoAiLeft = typeof save.autoAiLeft === 'boolean' ? save.autoAiLeft : Boolean(sim.autoStrategy[0]);
        restoreAutoAi();
        sim.highScore = Math.max(sim.highScore, lastSavedBest);
        if ([1, 2, 4].includes(save.speedMultiplier)) speedMultiplier = save.speedMultiplier;
        if (CAMERA_PRESETS.includes(save.cameraPreset)) {
          cameraPreset = save.cameraPreset;
          scene.setCameraPreset(cameraPreset);
        }
        if ([0, 1, 2].includes(save.cameraSpeed)) {
          cameraSpeed = save.cameraSpeed;
          scene.setCameraSpeed(cameraSpeed);
        }
        ui.setSpeed(speedMultiplier);
        ui.setCameraPreset(cameraPreset);
        ui.setCameraSpeed(cameraSpeed);
        ui.setAutoAi(autoAiLeft);
        ui.setArrowElement(sim.arrowElementOverride?.[0] ?? -1);
        ui.setMagicElement(sim.magicElementOverride?.[0] ?? -1);
        enemyAutoRandom = Boolean(sim.autoRandomEnemyCommander);
        syncCommanderSelection();
        persistSettings();
        syncRoundWins();
        ui.showNotice(sameCommander ? '旧存档双方统帅相同，已更换一席并重新布阵' : '战斗进度已恢复');
        return true;
      } catch {
        ui.showNotice?.('无法读取战斗存档');
        return false;
      }
    },
    onContinue: () => {
      audio.unlock();
      showRematch();
    },
  });

  // Start simulation paused with empty battlefield behind the blurred title screen
  applyCommanders();
  sim.begin(lastSavedBest);
  restoreRoundWins();
  sim.setDifficulty(savedSettings.difficulty);
  sim.setArrowElementOverride(0, savedSettings.arrowElement);
  sim.setMagicElementOverride(0, savedSettings.magicElement);
  sim.setManualOrder(0, savedSettings.manualOrder);
  sim.setFormation(0, savedSettings.manualFormation);
  for (const u of sim.leftTeam) u.alive = false;
  for (const u of sim.rightTeam) u.alive = false;
  sim.bannerTimer = 0;
  sim.setPaused(true);
  restoreAutoAi();
  scene.setCameraPreset(cameraPreset);
  scene.setCameraSpeed(cameraSpeed);
  scene.setQuality(actualQuality);
  scene.setViewDistance(viewDistance);
  sim.setCrowdStonesEnabled(viewDistance === 'high');

  // Sync initial UI state
  ui.setSpeed(speedMultiplier);
  ui.setCameraPreset(cameraPreset);
  ui.setCameraSpeed(cameraSpeed);
  ui.setQuality(quality);
  ui.setViewDistance(viewDistance);
  ui.setSfxMuted(audio.isMuted());
  ui.setSfxVolume(audio.getSfxVolume());
  ui.setBgmEnabled(audio.isBgmEnabled());
  ui.setBgmVolume(audio.getBgmVolume());
  ui.setAutoAi(autoAiLeft);
  ui.setShowFps(showFps);
  ui.setArrowElement(savedSettings.arrowElement);
  ui.setMagicElement(savedSettings.magicElement);
  ui.setCommanders?.(playerCommanderId, enemyCommanderId, { enemyAutoRandom });
  if (urlCommander && COMMANDER_IDS.has(urlCommander)) {
    persistSettings();
  }
  if (ui.refs.titleAudioCheck) {
    ui.refs.titleAudioCheck.checked = !(audio.isMuted() && !audio.isBgmEnabled());
  }
  ui.setFullscreen?.(isFullscreen());
  ui.setInstallState?.(isStandalone ? 'installed' : 'idle');

  const onFullscreenChange = () => {
    ui.setFullscreen?.(isFullscreen());
    scene.resize();
    requestAnimationFrame(() => scene.resize());
  };
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    ui.setInstallState?.('ready');
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    ui.setInstallState?.('installed');
  });

  // Expose debug handle for verification
  window.__ARCHER_DEBUG__ = { sim, scene, audio, ui, getEffectiveSpeed };

  // Unlock audio on first user gesture (after title screen is dismissed)
  const unlockAudioOnce = () => {
    if (titleScreenActive) return;
    audio.unlock();
  };
  window.addEventListener('pointerdown', unlockAudioOnce, { once: true, passive: true });
  window.addEventListener('keydown', unlockAudioOnce, { once: true, passive: true });


  // Keyboard shortcuts
  const presetKeyMap = {
    '1': 'overview',
    '2': 'left',
    '3': 'right',
    '4': 'cinematic',
    '5': 'smart',
    '6': 'smart_broadcast',
    '7': 'smart_steady',
    '8': 'smart_cinema',
    '9': 'scoreboard',
  };

  const recruitKeyMap = {};
  RECRUIT_HOTKEYS.forEach((hk, idx) => {
    const badge = ROLE_BADGES[idx];
    if (badge) recruitKeyMap[hk.toLowerCase()] = badge.role;
  });

  const strategyKeyMap = {};
  STRATEGY_HOTKEYS.forEach((hk, idx) => {
    strategyKeyMap[hk.toLowerCase()] = idx;
  });

  const ARROW_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
  const pressedArrows = new Set();
  let shiftPressed = false;
  const syncKeyboardCamera = () => {
    scene.setKeyboardCameraInput({
      left: pressedArrows.has('ArrowLeft'),
      right: pressedArrows.has('ArrowRight'),
      up: pressedArrows.has('ArrowUp'),
      down: pressedArrows.has('ArrowDown'),
      shift: shiftPressed,
    });
  };
  const clearKeyboardCamera = () => {
    if (!pressedArrows.size && !shiftPressed) return;
    pressedArrows.clear();
    shiftPressed = false;
    syncKeyboardCamera();
  };

  window.addEventListener('keydown', (e) => {
    if (roundIntro || battlefieldIntro !== null) {
      if (!e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
      return;
    }
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable || ui.isMenuOpen?.()) return;
    if (ui.isTitleOpen?.()) {
      if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault();
        ui.refs.titleStartBtn?.click();
      }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.isComposing) return;

    if (!e.altKey && ARROW_KEYS.has(e.key)) {
      e.preventDefault();
      audio.unlock();
      pressedArrows.add(e.key);
      shiftPressed = e.shiftKey;
      syncKeyboardCamera();
      return;
    }
    if (e.key === 'Shift' && pressedArrows.size > 0) {
      shiftPressed = true;
      syncKeyboardCamera();
      return;
    }
    if (e.repeat) return;

    if (e.key === 'Escape' && hudMinimized) {
      hudMinimized = false;
      ui.setHudMode('expanded');
      return;
    }

    audio.unlock();
    const key = e.key.toLowerCase();
    if (e.altKey) {
      const preset = presetKeyMap[key] || presetKeyMap[e.code.replace(/^Digit/, '')];
      if (preset) {
        e.preventDefault();
        cameraPreset = preset;
        scene.setCameraPreset(preset);
        ui.setCameraPreset(preset);
        persistSettings();
      }
      return;
    }

    if (e.code === 'Space') {
      if (tag === 'BUTTON') return;
      e.preventDefault();
      sim.togglePause();
      ui.flashAction('pause');
      return;
    }

    if (e.shiftKey && (e.code === 'KeyT' || key === 't')) {
      e.preventDefault();
      sim.cycleWeather();
      return;
    }
    if (e.shiftKey && (e.code === 'KeyR' || key === 'r')) {
      e.preventDefault();
      resetRun();
      ui.flashAction('reset');
      return;
    }
    if (e.shiftKey) return;

    if (key === 'm') {
      toggleAutoAi();
    } else if (key === 'z') {
      activateAction('volley', sim.triggerVolleyBoost);
    } else if (key === 'x') {
      activateAction('fireRain', sim.triggerCastleFireRain);
    } else if (key === 'c') {
      activateAction('gust', sim.triggerGustShift);
    } else if (key === 'v') {
      activateAction('tornado', sim.triggerTornado);
    } else if (key === 'b') {
      audio.unlock();
      if (sim.castCommanderSkill?.(0)) ui.flashAction('commanderSkill');
    } else if (!autoAiLeft && !e.repeat && Object.prototype.hasOwnProperty.call(recruitKeyMap, key)) {
      if (sim.recruitUnit(0, recruitKeyMap[key])) {
        ui.flashRecruit(recruitKeyMap[key]);
      }
    } else if (!autoAiLeft && !e.repeat && Object.prototype.hasOwnProperty.call(strategyKeyMap, key)) {
      if (sim.castStrategy(0, strategyKeyMap[key])) {
        ui.flashStrategy?.(strategyKeyMap[key]);
      }
    } else if (presetKeyMap[e.key]) {
      const preset = presetKeyMap[e.key];
      cameraPreset = preset;
      scene.setCameraPreset(preset);
      ui.setCameraPreset(preset);
    }
  });

  window.addEventListener('keyup', (e) => {
    if (ARROW_KEYS.has(e.key)) {
      pressedArrows.delete(e.key);
      shiftPressed = e.shiftKey;
      syncKeyboardCamera();
    } else if (e.key === 'Shift') {
      shiftPressed = false;
      if (pressedArrows.size > 0) syncKeyboardCamera();
    }
  });
  window.addEventListener('blur', clearKeyboardCamera);

  // Main animation loop
  let lastTime = performance.now();
  let lastHudTime = -Infinity;
  let lastSceneTime = lastTime;
  let accumulator = 0;
  let contextLost = false;
  const resetFrameClock = () => {
    lastTime = performance.now();
    lastSceneTime = lastTime;
    accumulator = 0;
    sampleFrames = 0;
    sampleTime = 0;
    fpsTrackFrames = 0;
    fpsTrackTime = 0;
    autoGraceUntil = lastTime + 800;
  };

  document.addEventListener('visibilitychange', () => {
    clearKeyboardCamera();
    resetFrameClock();
  });
  scene.renderer.domElement.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    contextLost = true;
    ui.showNotice?.('图形环境暂时中断，正在等待恢复');
  });
  scene.renderer.domElement.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    resetFrameClock();
    ui.showNotice?.('图形环境已恢复');
  });

  const frame = (now) => {
    requestAnimationFrame(frame);

    if (document.hidden || contextLost) {
      lastTime = now;
      return;
    }
    const elapsed = Math.max(0, now - lastTime);
    if (elapsed < MIN_FRAME_MS - 0.5) return;
    const rawDt = Math.min(elapsed / 1000, 0.05);
    lastTime = now;

    const menuOpen = ui.isMenuOpen?.() ?? false;
    if (titleScreenActive || menuOpen) {
      hudMinimized = false;
      ui.setHudMode('expanded');
    } else {
      ui.setHudMode(battlefieldIntro !== null ? 'hidden' : hudMinimized ? 'minimized' : 'expanded');
    }
    if (roundIntro) {
      const introElapsed = now - roundIntro.startedAt;
      if (introElapsed >= roundIntro.duration) {
        const { matchup, startRound } = roundIntro;
        if (startRound) {
          sim.startRound(matchup.round, matchup.commanders);
          syncCommanderSelection();
        }
        sim.setPaused(false);
        restoreAutoAi();
        startBattlefieldIntro(true);
      } else ui.updateMatchup(introElapsed);
    }
    const effectiveSpeed = getEffectiveSpeed();
    const substep = Math.min(MAX_SUBSTEP, MAX_SUBSTEP * effectiveSpeed);
    const startingRound = roundIntro !== null || battlefieldIntro !== null;
    const running = !sim.paused && !menuOpen && !startingRound;
    if (running) {
      accumulator += rawDt * effectiveSpeed;
      while (accumulator + 1e-9 >= substep) {
        sim.update(substep, false);
        accumulator = Math.max(0, accumulator - substep);
      }
    } else {
      accumulator = 0;
    }
    if (!titleScreenActive && !menuOpen && sim.state !== RunState.Fighting && sim.stateTimer === 0) showRematch();

    const sampleElapsed = elapsed > 0 && elapsed <= 250 ? elapsed : 0;
    if (running && sampleElapsed > 0) {
      fpsTrackTime += sampleElapsed;
      fpsTrackFrames++;
      if (fpsTrackTime >= 800) {
        const measured = Math.min(MAX_FPS, fpsTrackFrames * 1000 / fpsTrackTime);
        smoothedFps = smoothedFps > 0 ? smoothedFps * 0.4 + measured * 0.6 : measured;
        fpsTrackTime = 0;
        fpsTrackFrames = 0;
      }
    }

    if (quality === 'auto' && running && sampleElapsed > 0 && now >= autoGraceUntil) {
      sampleTime += sampleElapsed;
      sampleFrames++;
      if (sampleTime >= 1200) {
        const fps = sampleFrames * 1000 / sampleTime;
        const index = QUALITY_LEVELS.indexOf(actualQuality);
        sampleTime = 0;
        sampleFrames = 0;
        if (fps < 32 && index > 0) {
          setActualQuality('low', 'downgrade');
        } else if (fps < 48 && index > 0) {
          setActualQuality(QUALITY_LEVELS[index - 1], 'downgrade');
        } else {
          const activeUnits = (sim.leftTeam?.length ?? 0) + (sim.rightTeam?.length ?? 0);
          const canUpgrade = index < QUALITY_LEVELS.length - 1
            && now >= autoUpgradeBlockedUntil
            && sim.state === RunState.Fighting
            && activeUnits >= 4;
          if (fps >= 57 && canUpgrade) {
            if (++fastWindows >= 5) {
              setActualQuality(QUALITY_LEVELS[index + 1], 'upgrade');
            }
          } else if (fps < 55) {
            fastWindows = 0;
          }
        }
      }
    }

    if ((sim.highScore ?? 0) > lastSavedBest) {
      lastSavedBest = sim.highScore;
      saveBestScore(lastSavedBest);
    }
    syncRoundWins();

    audio.update(sim, rawDt);
    if (running || battlefieldIntro !== null || now - lastSceneTime >= 1000 / 30) {
      const introElapsed = roundIntro && !roundIntro.startRound ? 0 : battlefieldIntro;
      const sceneDt = Math.min((now - lastSceneTime) / 1000, 0.1);
      const worldTimeScale = running ? Math.min(1, effectiveSpeed) : 1;
      scene.sync(sim, sceneDt, ui.getMatchupDisplay(), introElapsed, worldTimeScale);
      lastSceneTime = now;
      if (battlefieldIntro === BATTLEFIELD_INTRO_DURATION) {
        battlefieldIntro = null;
      } else if (battlefieldIntro !== null && !menuOpen) {
        battlefieldIntro = Math.min(BATTLEFIELD_INTRO_DURATION, battlefieldIntro + sceneDt);
      }
    }
    if (now - lastHudTime >= HUD_INTERVAL) {
      lastHudTime = now;
      ui.update(sim, {
        startingRound,
        speed: speedMultiplier,
        cameraPreset,
        cameraSpeed,
        quality,
        activeQuality: actualQuality,
        viewDistance,
        showFps,
        fps: smoothedFps > 0 ? Math.min(MAX_FPS, Math.round(smoothedFps)) : null,
        sfxMuted: audio.isMuted(),
        sfxVolume: audio.getSfxVolume(),
        bgmEnabled: audio.isBgmEnabled(),
        bgmVolume: audio.getBgmVolume(),
        autoAiLeft,
        hasSave,
      });
    }
  };

  requestAnimationFrame(frame);
}

try {
  bootstrap();
} catch (error) {
  console.error('Unable to initialize PixelWar 像素攻城:', error);
  const root = document.getElementById('hud-root');
  if (root) {
    const message = document.createElement('div');
    message.className = 'startup-error';
    message.setAttribute('role', 'alert');
    message.textContent = '无法启动 3D 战场。请启用浏览器 WebGL 和硬件加速后刷新重试。';
    root.replaceChildren(message);
  }
}
