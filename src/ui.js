import {
  ROLE_MASTERY_COLORS,
  ROLE_MASTERY_CONFIG,
  RunState,
  WeatherKind,
} from './constants.js';
import { createIcon, ROLE_ICONS } from './icons.js';
import { COMMANDERS, renderCommanderAvatarSvg } from './commanders.js';
import { CommanderAvatarRenderer3D } from './commander-avatars3d.js';
import {
  buildStrategyTooltip,
  COMMANDER_BY_ID,
  el,
  formatMasteryReward,
  getRoleMasteryFullName,
  hideStrategyTooltip,
  pulseNode,
  RECRUIT_HOTKEYS,
  ROLE_BADGES,
  setClassName,
  setText,
  setTitle,
  setValue,
  setWidth,
  showCommanderFormationTooltip,
  showCommanderPassiveTooltip,
  showCommanderProfileTooltip,
  showCommanderSkillTooltip,
  showRoleMasteryTooltip,
  showStrategyTooltip,
  STRATEGY_HOTKEYS,
  WEATHER_LABELS,
} from './ui/shared.js';
import {
  buildTopHud,
  showUnitSoul as showHudUnitSoul,
  updateCommanderCast,
  updateTeamPanels,
} from './ui/hud.js';
import {
  buildBottomDock,
  updateActionSkills,
  updateCommandControls,
  updateRecruitPanel,
  updateStrategyPanel,
} from './ui/dock.js';
import {
  buildMatchup,
  hideMatchup as hideMatchupOverlay,
  makeSfFighterCard,
  renderSfFighterCard,
  showMatchup as showMatchupOverlay,
  syncSfSelect,
  updateMatchup as updateMatchupOverlay,
} from './ui/commander-select.js';
import {
  buildMenu,
  buildPauseOverlay,
  buildRoundOverlay,
  buildTitleOverlay,
  updateMenuState,
  updateRoundOverlay,
} from './ui/overlays.js';
import { createCommanderCodex } from './ui/codex.js';

export { RECRUIT_HOTKEYS, ROLE_BADGES, STRATEGY_HOTKEYS };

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
    this._promoQueue = [];
    this._promoActive = false;
    this._promoTimer = null;
    this._promoFadeTimer = null;
    this._recentPromotions = [];
    this._promoGeneration = null;
    this._build();
  }

  _build() {
    this.container.innerHTML = '';
    this._reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const tooltip = buildStrategyTooltip();
    const hudCtx = {
      onRecruitUnit: (role) => this.handlers.onRecruitUnit?.(role),
      onOpenCommanderProfile: (cmdId) => this.openCommanderProfile(cmdId),
      getTooltip: () => this.refs.strategyTooltip,
      hideTooltip: () => this._hideStrategyTooltip(),
      showPassiveTooltip: (cmd, hud, anchor) => this._showCommanderPassiveTooltip(cmd, hud, anchor),
      showProfileTooltip: (cmd, anchor) => this._showCommanderProfileTooltip(cmd, anchor),
      showFormationTooltip: (cmd, form, hud, anchor) => this._showCommanderFormationTooltip(cmd, form, hud, anchor),
      showSkillTooltip: (cmd, status, anchor, inspect) => this._showCommanderSkillTooltip(cmd, status, anchor, inspect),
      showRoleMasteryTooltip: (side, role, anchor, preferBelow) => this._showRoleMasteryTooltip(side, role, anchor, preferBelow),
    };
    const topHud = buildTopHud(hudCtx);

    const dockCtx = {
      handlers: this.handlers,
      onToggleTactics: () => this.setTacticsExpanded(!this._tacticsExpanded),
      onOpenMenu: () => this.openMenu(),
      onOpenCodex: () => this.openCodex(),
      onSelectTacticalTab: (id) => {
        const active = this._tacticsExpanded && (
          this._isDualManualTab() ? (id === 'strategy' || id === 'recruit') : this._tacticsTab === id
        );
        this.setTacticalTab(id, !active);
      },
      showCommanderSkillCardTip: (anchor) => {
        const cmd = COMMANDER_BY_ID.get(this._lastCommanderSkillId || this._sfPlayerId);
        if (cmd) this._showCommanderSkillTooltip(cmd, this._lastCommanderSkillStatus, anchor);
      },
      showStrategyTooltip: (meta, card) => this._showStrategyTooltip(meta, card),
      showRoleMasteryTooltip: (side, role, anchor, preferBelow) => this._showRoleMasteryTooltip(side, role, anchor, preferBelow),
      hideTooltip: () => this._hideStrategyTooltip(),
    };
    const dock = buildBottomDock(dockCtx);
    this._actionSkills = dock.actionSkills;
    this.speedButtons = dock.speedButtons;
    this.cameraButtons = dock.cameraButtons;
    this.qualityButtons = dock.qualityButtons;
    this.viewDistanceButtons = dock.viewDistanceButtons;
    this.arrowElemButtons = dock.arrowElemButtons;
    this.magicElemButtons = dock.magicElemButtons;
    this.strategyCards = dock.strategyCards;
    this.recruitCards = dock.recruitCards;
    this.trainingQueueSlots = dock.trainingQueueSlots;
    this.waitingQueueSlots = dock.waitingQueueSlots;

    const pauseOverlay = buildPauseOverlay({
      onTogglePause: () => this.handlers.onTogglePause?.(),
      onReset: () => this.handlers.onReset?.(),
      onOpenMenu: () => this.openMenu(),
      onOpenCodex: () => this.openCodex(),
    });
    const round = buildRoundOverlay(this.handlers);
    const title = buildTitleOverlay({
      ...this.handlers,
      onOpenCodex: () => this.openCodex(),
    });
    const menu = buildMenu(dock.menuControls, this.handlers, () => this.closeMenu(), () => this.openCodex());
    const notice = el('div', 'hud-notice hidden');
    notice.setAttribute('role', 'status');
    const matchup = buildMatchup();

    const codexDialog = el('dialog', 'codex-root codex-dialog');
    codexDialog.setAttribute('aria-label', '统帅图鉴');
    const codexProfileDialog = el('dialog', 'codex-root commander-profile');
    codexProfileDialog.id = 'ingame-commander-profile';
    codexProfileDialog.setAttribute('aria-label', '统帅档案');

    this.container.append(
      topHud.top,
      dock.bottom,
      tooltip.strategyTooltip,
      pauseOverlay,
      round.overlay,
      matchup.root,
      title.titleOverlay,
      menu.dialog,
      codexDialog,
      codexProfileDialog,
      notice,
      dock.refs.restoreHudBtn,
    );

    this._codex = createCommanderCodex({
      mode: 'modal',
      gridDialog: codexDialog,
      profileDialog: codexProfileDialog,
      getAvatarRenderer: () => this._getPortraitRenderer(),
      getAvatarStartOptions: () => ({ frameInterval: 1000 / 30, reducedMotion: this._reduceMotion }),
      getActiveSides: () => ({
        leftId: this._sfPlayerId,
        rightId: this._sfEnemyId,
        leftName: COMMANDER_BY_ID.get(this._sfPlayerId)?.name || '左席',
        rightName: COMMANDER_BY_ID.get(this._sfEnemyId)?.name || '右席',
      }),
      isTitleOpen: () => this.isTitleOpen(),
      onSelectSide: (id, side) => {
        const res = side === 0
          ? this.handlers.onSetPlayerCommander?.(id)
          : this.handlers.onSetEnemyCommander?.(id);
        if (res === false) {
          this._codex?.showInlineNotice('两席不能使用同一位统帅');
          return false;
        }
        return true;
      },
      onStartWithCommander: (id) => this.handlers.onStartWithCommander?.(id),
      syncHash: false,
    });

    this.commanderSkillCard = dock.refs.commanderSkillCard;
    this.refs = {
      ...this.refs,
      ...dock.refs,
      ...tooltip,
      ...round,
      top: topHud.top,
      teams: topHud.teams,
      leftTrainingRoot: topHud.teams[0].training.root,
      leftTrainingCards: topHud.teams[0].training.cards,
      fpsBadge: topHud.fpsBadge,
      banner: topHud.banner,
      masteryPromoBanner: topHud.masteryPromoBanner,
      masteryLogWrap: topHud.masteryLogWrap,
      masteryLogChip: topHud.masteryLogChip,
      masteryLogCount: topHud.masteryLogCount,
      masteryLogPopover: topHud.masteryLogPopover,
      masteryLogList: topHud.masteryLogList,
      masteryToastStack: topHud.masteryToastStack,
      titleOverlay: title.titleOverlay,
      titleStartBtn: title.titleStartBtn,
      titleAudioCheck: title.titleAudioCheck,
      matchup,
      notice,
      menu,
      pauseOverlay,
    };
    this.setTacticalTab('strategy', false);

    topHud.masteryLogChip?.addEventListener('click', () => {
      const pop = this.refs.masteryLogPopover;
      if (!pop) return;
      const open = pop.classList.toggle('hidden') === false;
      topHud.masteryLogChip.setAttribute('aria-expanded', String(open));
    });
  }

  _showStrategyTooltip(meta, cardEl) {
    showStrategyTooltip(this.refs, meta, cardEl);
  }

  _showRoleMasteryTooltip(side, role, anchorEl, preferBelow = false) {
    showRoleMasteryTooltip(this.refs, side, role, this._lastSim, anchorEl, preferBelow);
  }

  _showCommanderProfileTooltip(cmd, anchorEl) {
    showCommanderProfileTooltip(this.refs, cmd, anchorEl);
  }

  _showCommanderFormationTooltip(cmd, form, hud, anchorEl) {
    showCommanderFormationTooltip(this.refs, cmd, form, hud, anchorEl);
  }

  _showCommanderPassiveTooltip(cmd, hud, anchorEl) {
    showCommanderPassiveTooltip(this.refs, cmd, hud, anchorEl);
  }

  _showCommanderSkillTooltip(cmd, status, anchorEl, inspect = false) {
    showCommanderSkillTooltip(this.refs, cmd, status, anchorEl, inspect);
  }

  _hideStrategyTooltip() {
    hideStrategyTooltip(this.refs.strategyTooltip);
  }

  _makeSfFighterCard(slotIndex) {
    return makeSfFighterCard(this, slotIndex);
  }

  _renderSfFighterCard(card, cmd, isPreview) {
    return renderSfFighterCard(this, card, cmd, isPreview);
  }

  _syncSfSelect() {
    return syncSfSelect(this);
  }

  _getPortraitRenderer() {
    if (this._portraitRenderer !== undefined) return this._portraitRenderer;
    try {
      this._portraitRenderer = new CommanderAvatarRenderer3D();
    } catch {
      this._portraitRenderer = null;
    }
    return this._portraitRenderer;
  }

  _renderCommanderPortrait(container, commander, { headshot = false, size = 168 } = {}) {
    const previous = container.querySelector('canvas');
    if (previous) this._portraitRenderer?.detachCardCanvas(previous);
    if (!commander) {
      container.replaceChildren();
      return;
    }

    try {
      const renderer = this._getPortraitRenderer();
      if (renderer) {
        const canvas = el('canvas', 'commander-portrait-canvas');
        canvas.width = size;
        canvas.height = size;
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `${commander.fullName}的 3D 形象`);
        container.replaceChildren(canvas);
        if (headshot) {
          if (renderer.attachCardCanvas(canvas, commander, { headshot })) {
            renderer.start({ frameInterval: 1000 / 30, reducedMotion: this._reduceMotion });
            return;
          }
        } else if (renderer.drawPortrait(canvas, commander)) {
          return;
        }
      }
    } catch {
      this._portraitRenderer?.dispose();
      this._portraitRenderer = null;
    }

    container.innerHTML = renderCommanderAvatarSvg(commander);
  }

  _attachMatchupPortrait(canvas, commander, side) {
    let attached = false;
    try {
      const renderer = this._getPortraitRenderer();
      if (renderer) {
        renderer.detachCardCanvas(canvas);
        attached = renderer.attachCardCanvas(canvas, commander, {
          headshot: false,
          facing: side === 0 ? 1 : -1,
        });
        if (attached) {
          renderer.start({ frameInterval: 1000 / 30, reducedMotion: this._reduceMotion });
        }
      }
    } catch {
      this._portraitRenderer?.dispose();
      this._portraitRenderer = null;
    }
    return attached;
  }

  _ensureMatchupRosterRendered() {
    const matchup = this.refs.matchup;
    if (matchup.rosterRendered) return;
    matchup.rosterRendered = true;
    for (const entry of matchup.rosterTiles.values()) {
      let drawn = false;
      try {
        const renderer = this._getPortraitRenderer();
        if (renderer) {
          drawn = renderer.drawPortrait(entry.canvas, entry.cmd, { headshot: true });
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

  isCodexOpen() {
    return Boolean(this._codex?.isOpen());
  }

  openCodex() {
    this._hideStrategyTooltip();
    if (this.refs.menu?.dialog.open) this.closeMenu();
    this._codex?.openGrid();
  }

  openCommanderProfile(commanderId) {
    if (!commanderId) return;
    this._hideStrategyTooltip();
    if (this.refs.menu?.dialog.open) this.closeMenu();
    this._codex?.openProfile(commanderId);
  }

  closeCodex() {
    this._codex?.closeAll();
  }

  isMenuOpen() {
    return Boolean(this.refs.menu?.dialog.open || this.isCodexOpen());
  }

  openMenu() {
    const menu = this.refs.menu;
    if (!menu || menu.dialog.open) return;
    this._hideStrategyTooltip();
    this.closeCodex();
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

  showUnitSoul(side, role, generation) {
    showHudUnitSoul(this._reduceMotion, this.isTitleOpen(), this.refs.teams, side, role, generation);
  }

  _resetMasteryNotifications() {
    clearTimeout(this._promoTimer);
    clearTimeout(this._promoFadeTimer);
    this._promoQueue = [];
    this._promoActive = false;
    this._recentPromotions = [];
    this.refs.masteryPromoBanner?.classList.add('hidden');
    this.refs.masteryPromoBanner?.classList.remove('is-leaving', 'lv-2', 'lv-3');
    this.refs.masteryLogWrap?.classList.add('hidden');
    this.refs.masteryLogPopover?.classList.add('hidden');
    this.refs.masteryLogChip?.setAttribute('aria-expanded', 'false');
    if (this.refs.masteryLogCount) setText(this.refs.masteryLogCount, '0');
    this.refs.masteryLogList?.replaceChildren();
    this.refs.masteryToastStack?.replaceChildren();
  }

  _flashMasteryCard(elNode, lv, side = 0) {
    if (!elNode) return;
    const cls = lv >= 3 ? 'mastery-flash-lv3' : 'mastery-flash-lv2';
    elNode.classList.remove('mastery-flash-lv2', 'mastery-flash-lv3', 'is-side-left', 'is-side-right');
    void elNode.offsetWidth;
    elNode.classList.add(cls, side === 1 ? 'is-side-right' : 'is-side-left');
    setTimeout(() => elNode.classList.remove(cls, 'is-side-left', 'is-side-right'), 720);
    const pulseColor = lv >= 3 ? (ROLE_MASTERY_COLORS[3] || '#fbbf24') : (side === 1 ? '#fb7185' : '#38bdf8');
    pulseNode(this._reduceMotion, elNode, pulseColor, lv >= 3 ? 1.15 : 1.1);
  }

  _recordRecentPromotion(payload, lv, rewardText, capstoneZh) {
    const side = payload.side === 1 ? 1 : 0;
    const role = Number(payload.role);
    this._recentPromotions.unshift({
      side,
      role,
      roleNameZh: getRoleMasteryFullName(role),
      lv,
      title: payload.title || (lv >= 3 ? '传奇' : '精锐'),
      summaryZh: payload.summaryZh || '',
      rewardText,
      capstoneZh,
    });
    if (this._recentPromotions.length > 8) this._recentPromotions.length = 8;

    const { masteryLogWrap, masteryLogCount, masteryLogList } = this.refs;
    if (!masteryLogWrap || !masteryLogList) return;
    masteryLogWrap.classList.remove('hidden');
    if (masteryLogCount) setText(masteryLogCount, String(this._recentPromotions.length));
    const frag = document.createDocumentFragment();
    for (const item of this._recentPromotions) {
      const row = el('div', `mastery-log-item ${item.side === 0 ? 'is-left' : 'is-right'} lv-${item.lv}`);
      row.append(
        createIcon(ROLE_ICONS[item.role] || '', 'mc-icon mastery-log-item-icon'),
        el('span', 'mastery-log-item-side', item.side === 0 ? '蓝' : '红'),
        el('span', 'mastery-log-item-text', `${item.roleNameZh} Lv.${item.lv} ${item.title}`),
      );
      if (item.rewardText) {
        row.appendChild(el('span', 'mastery-log-item-reward', item.rewardText));
      }
      frag.appendChild(row);
    }
    masteryLogList.replaceChildren(frag);
  }

  _drainPromotionQueue() {
    if (this._promoActive || !this._promoQueue.length) return;
    const banner = this.refs.masteryPromoBanner;
    if (!banner) return;

    const entry = this._promoQueue.shift();
    this._promoActive = true;

    const { role, side = 0, roleNameZh, lv, title, summaryZh, rewardText, capstoneZh } = entry;
    const isRight = side === 1;
    banner.replaceChildren();
    banner.className = `mastery-promo-banner ${isRight ? 'is-right' : 'is-left'} lv-${lv}`;

    const iconWrap = el('div', 'mastery-promo-icon-wrap');
    iconWrap.appendChild(createIcon(ROLE_ICONS[role] || '', 'mc-icon mastery-promo-icon'));

    const content = el('div', 'mastery-promo-content');
    const sideName = isRight ? '红方' : '蓝方';
    const kicker = el('div', 'mastery-promo-kicker', lv >= 3 ? `★ ${sideName}传奇晋升 ★` : `${sideName}精锐晋升`);
    const heading = el('div', 'mastery-promo-title', `${roleNameZh}晋升 ${title} Lv.${lv}`);
    const bonusEl = el('div', 'mastery-promo-summary', summaryZh || '兵种实力获得提升');
    content.append(kicker, heading, bonusEl);

    if (rewardText || capstoneZh) {
      const perks = el('div', 'mastery-promo-perks');
      if (rewardText) perks.appendChild(el('span', 'mastery-promo-reward', `奖励：${rewardText}`));
      if (capstoneZh) perks.appendChild(el('span', 'mastery-promo-capstone', `绝技：${capstoneZh}`));
      content.appendChild(perks);
    }

    const timerBar = el('div', 'mastery-promo-timer');
    banner.append(iconWrap, content, timerBar);

    const dismiss = () => {
      clearTimeout(this._promoTimer);
      clearTimeout(this._promoFadeTimer);
      banner.classList.add('hidden');
      banner.classList.remove('is-leaving');
      this._promoActive = false;
      this._drainPromotionQueue();
    };
    banner.onclick = dismiss;
    this._promoFadeTimer = setTimeout(() => banner.classList.add('is-leaving'), 2680);
    this._promoTimer = setTimeout(dismiss, 3000);
  }

  showRoleLevelUp(payload, sim) {
    if (!payload || this._titleVisible) return;
    if (sim) this._lastSim = sim;

    const side = payload.side === 1 ? 1 : 0;
    const lv = Math.max(2, Math.min(3, Number(payload.level) || 2));
    const role = Number(payload.role);
    const bonusCfg = ROLE_MASTERY_CONFIG?.[role]?.bonuses?.[lv - 1];
    const rewardSp = payload.rewardSp ?? bonusCfg?.rewardSp ?? 0;
    const buffSeconds = payload.buffSeconds ?? bonusCfg?.buffSeconds ?? 0;
    const rewardText = formatMasteryReward(rewardSp, buffSeconds);
    const capstoneZh = payload.capstoneZh ?? bonusCfg?.capstoneZh ?? '';
    const title = payload.title || (lv >= 3 ? '传奇' : '精锐');
    const roleNameZh = getRoleMasteryFullName(role);

    // Record in persistent recent promotions chip
    this._recordRecentPromotion(payload, lv, rewardText, capstoneZh);

    // Flash and pulse matching top HUD training card and (for player side) recruit card
    const cardEntry = this.refs.teams?.[side]?.training?.cards?.find((c) => c.role === role);
    this._flashMasteryCard(cardEntry?.card, lv, side);
    if (side === 0) {
      const recruitEntry = this.recruitCards?.find((c) => c.role === role);
      this._flashMasteryCard(recruitEntry?.card, lv, 0);
    }

    // Both blue (0) and red (1) sides show the large centered queued promotion banner (3s)
    this._promoQueue.push({
      role,
      side,
      roleNameZh,
      lv,
      title,
      summaryZh: payload.summaryZh || bonusCfg?.summaryZh || '兵种实力获得提升',
      rewardText,
      capstoneZh,
    });
    this._drainPromotionQueue();
    toast.addEventListener('pointerdown', () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
      toast.remove();
    });
  }

  showMatchup(plan) {
    return showMatchupOverlay(this, plan);
  }

  updateMatchup(elapsed) {
    updateMatchupOverlay(this, elapsed);
  }

  getMatchupDisplay() {
    return this.refs.matchup.display;
  }

  hideMatchup(opts = {}) {
    hideMatchupOverlay(this, opts);
  }

  showCommanderCast(sim, side, commanderId) {
    const card = this.refs.teams[side]?.cast;
    const commander = COMMANDER_BY_ID.get(commanderId);
    if (!card || !commander || this._titleVisible) return;
    const hud = sim.getCommanderHudState(side);
    if (hud.activeRemaining === 0) {
      card.instant = { commanderId, generation: sim.roundGeneration, until: sim.battleTime + 1.65 };
    }
    updateCommanderCast(card, sim, commander, hud, side);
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
    this._codex?.refreshActiveSides();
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
    const speedScale = enabled ? 1 : 0.5;
    for (const [s, btn] of this.speedButtons.entries()) {
      const effective = s * speedScale;
      setText(btn, `${effective}x`);
      setTitle(btn, enabled ? `战斗速度 ${effective}x` : `手动模式已降速（实际 ${effective}x）`);
    }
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
      for (const entry of this.refs.leftTrainingCards) {
        entry.card.disabled = false;
        entry.card.setAttribute('aria-disabled', enabled ? 'true' : 'false');
      }
      this.refs.leftTrainingRoot.classList.add('hud-interactive');
    }
  }

  update(sim, uiState = {}) {
    if (!sim) return;
    this._lastSim = sim;
    const r = this.refs;

    const leftSp = Math.floor(sim.strategyPoints?.[0] ?? 0);
    setText(r.spHintVal, String(leftSp));

    updateActionSkills(this, sim);
    updateCommandControls(r, sim, this._tacticsExpanded, this._tacticsTab);
    updateMenuState(this, sim, uiState);
    setText(r.recruitAutoText, `${sim.getCommanderName(0)}正在调度部队并自动招募`);
    setTitle(r.autoAiBtn, `切换${sim.getCommanderName(0)}的自动 / 手动指挥 (M)`);

    const generation = sim.roundGeneration ?? sim.currentRound ?? 1;
    const sameRound = this._hudGeneration === generation;
    this._hudGeneration = generation;
    if (!sameRound) {
      this._resetMasteryNotifications();
    }
    updateTeamPanels(
      r.teams,
      sim,
      this._roleCounts,
      generation,
      sameRound,
      this._reduceMotion,
      (container, cmd, opts) => this._renderCommanderPortrait(container, cmd, opts),
    );

    const wInfo = WEATHER_LABELS[sim.weather] ?? WEATHER_LABELS[WeatherKind.Clear];
    setClassName(r.weatherBtn, `hud-btn dock-weather weather-badge ${wInfo.cls}`);
    setTitle(r.weatherBtn, `${wInfo.text} · ${wInfo.title}`);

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
        pulseNode(this._reduceMotion, r.dragonBuffBadge, '#fbbf24b8', 1.06);
        pulseNode(this._reduceMotion, r.teams[slayer.side].root, '#fbbf24b8', 1.03);
      }
    } else {
      r.dragonBuffBadge.style.display = 'none';
    }
    this._slayerWasActive = slayerActive;
    r.teams[0].root.classList.toggle('dragon-slayer-active', slayerActive && slayer.side === 0);
    r.teams[1].root.classList.toggle('dragon-slayer-active', slayerActive && slayer.side === 1);

    const paused = Boolean(sim.paused);
    const pauseLabel = paused ? '继续' : '暂停';
    if (r.pauseBtn.firstChild?.nodeValue !== pauseLabel) {
      r.pauseBtn.firstChild.nodeValue = pauseLabel;
    }
    r.pauseBtn.classList.toggle('active', paused);
    r.pauseOverlay?.classList.toggle('visible', paused && !this._titleVisible && sim.state === RunState.Fighting);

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

    const bannerVisible = !uiState.startingRound && (sim.bannerTimer ?? 0) > 0 && Boolean(sim.bannerText);
    if (bannerVisible) {
      setText(r.banner, sim.bannerText);
    }
    const isSlayerBanner = bannerVisible && (sim.bannerText.includes('龙血觉醒') || sim.bannerText.includes('巨龙已斩') || sim.bannerText.includes('亲自下场') || sim.bannerText.includes('亲自出城'));
    r.banner.classList.toggle('visible', bannerVisible);
    r.banner.classList.toggle('dragon-slayer', isSlayerBanner);

    const dualManual = this._tacticsExpanded && this._isDualManualTab();
    if (this._tacticsExpanded && (dualManual || this._tacticsTab === 'recruit') && uiState.autoAiLeft !== true) {
      updateRecruitPanel(this, sim);
    }

    const sharedCooldown = Number(sim.strategyCooldown?.[0]) || 0;
    setText(r.strategyCooldown, sharedCooldown > 0.05 ? `公共冷却 ${sharedCooldown.toFixed(1)}s` : '公共冷却就绪');
    if (this._tacticsExpanded && (dualManual || this._tacticsTab === 'strategy')) {
      updateStrategyPanel(this.strategyCards, sim, leftSp);
    }

    updateRoundOverlay(this, sim, generation);
  }
}
