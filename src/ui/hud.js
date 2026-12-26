import {
  CASTLE_MAX_HP,
  DOCTRINE_META,
  Posture,
  POSTURE_META,
  ROLE_MASTERY_COLORS,
  ROLE_META,
  RunState,
  STRATEGY_META,
} from '../constants.js';
import { createIcon, ROLE_ICONS, STRATEGY_ICONS } from '../icons.js';
import { renderCommanderEmblemSvg } from '../commanders.js';
import { getCommanderCastleProfile } from '../commander-castles3d.js';
import { getCommanderFormation } from '../commander-ai.js';
import { getHeroSpec } from '../commanders/hero-ai.js';
import {
  bindCommanderHudTooltip,
  COMMANDER_BY_ID,
  el,
  getSafeRoleMasteryStatus,
  LOCK_PASSIVE_ICON,
  pulseNode,
  RECRUIT_HOTKEYS,
  ROLE_BADGES,
  ROLE_ORDER_LABELS,
  setClassName,
  setText,
  setTitle,
  setWidth,
  UNIT_SOUL_ICON,
} from './shared.js';

export function buildTopHud(ctx) {
  const top = el('div', 'hud-top');
  const teams = ['left', 'right'].map((side) => makeTeamPanel(side, ctx));
  const fpsBadge = el('div', 'hud-fps-badge hidden', 'FPS --');
  fpsBadge.setAttribute('aria-live', 'off');

  const bannerWrap = el('div', 'hud-banner-wrap');
  const banner = el('div', 'hud-banner', '');
  bannerWrap.appendChild(banner);

  const masteryPromoBanner = el('div', 'mastery-promo-banner hidden');
  masteryPromoBanner.setAttribute('role', 'status');
  masteryPromoBanner.setAttribute('aria-live', 'assertive');

  const masteryLogWrap = el('div', 'mastery-log-wrap hud-interactive hidden');
  const masteryLogChip = el('button', 'mastery-log-chip');
  masteryLogChip.type = 'button';
  masteryLogChip.setAttribute('aria-expanded', 'false');
  masteryLogChip.append(
    el('span', 'mastery-log-dot'),
    el('span', 'mastery-log-label', '近期晋升'),
  );
  const masteryLogCount = el('span', 'mastery-log-count', '0');
  masteryLogChip.appendChild(masteryLogCount);
  const masteryLogPopover = el('div', 'mastery-log-popover hidden');
  const masteryLogList = el('div', 'mastery-log-list');
  masteryLogPopover.append(
    el('div', 'mastery-log-popover-title', '本回合兵种晋升记录'),
    masteryLogList,
  );
  masteryLogWrap.append(masteryLogChip, masteryLogPopover);

  const masteryToastStack = el('div', 'mastery-toast-stack');
  masteryToastStack.setAttribute('aria-live', 'polite');
  top.append(teams[0].root, teams[1].root, bannerWrap, masteryPromoBanner, masteryLogWrap, masteryToastStack, fpsBadge);

  return {
    top,
    teams,
    fpsBadge,
    banner,
    masteryPromoBanner,
    masteryLogWrap,
    masteryLogChip,
    masteryLogCount,
    masteryLogPopover,
    masteryLogList,
    masteryToastStack,
  };
}

function makeCommanderHudRow(sideClass, teamName, castleLabel, ctx) {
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

  const identity = el('span', 'commander-identity');
  identity.append(el('span', 'castle-side-label', teamName), nameEl);
  info.append(identity, castleLabel);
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

  bindCommanderHudTooltip(
    passivePill,
    () => {
      const cmd = COMMANDER_BY_ID.get(state._lastCmdId);
      if (cmd) ctx.showPassiveTooltip(cmd, state._lastHud, passivePill);
    },
    ctx.getTooltip,
    ctx.hideTooltip,
  );
  const showProfileTip = () => {
    const cmd = COMMANDER_BY_ID.get(state._lastCmdId);
    if (cmd) ctx.showProfileTooltip(cmd, root);
  };
  root.addEventListener('mouseenter', showProfileTip);
  root.addEventListener('mouseleave', ctx.hideTooltip);
  root.addEventListener('focus', showProfileTip);
  root.addEventListener('blur', ctx.hideTooltip);
  root.addEventListener('click', () => {
    ctx.hideTooltip();
    if (state._lastCmdId) ctx.onOpenCommanderProfile?.(state._lastCmdId);
  });
  root.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || ctx.getTooltip().classList.contains('hidden')) return;
    event.stopPropagation();
    ctx.hideTooltip();
  });
  return state;
}

function makeCommanderStrip(sideClass, ctx) {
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
  bindCommanderHudTooltip(
    formationBadge,
    () => {
      if (strip._lastForm) ctx.showFormationTooltip(strip._lastCmd, strip._lastForm, strip._lastHud, formationBadge);
    },
    ctx.getTooltip,
    ctx.hideTooltip,
  );
  return strip;
}

function makeTrainingCards(sideClass, ctx) {
  const sideIdx = sideClass === 'left' ? 0 : 1;
  const root = el('div', `training-strip ${sideClass} hud-interactive`);
  const cards = [];
  for (let roleIdx = 0; roleIdx < ROLE_BADGES.length; roleIdx++) {
    const def = ROLE_BADGES[roleIdx];
    const card = el(sideClass === 'left' ? 'button' : 'div', `training-card ${def.cls} idle`);
    card.dataset.masteryLevel = '1';
    if (sideClass === 'left') {
      card.type = 'button';
      card.setAttribute('aria-disabled', 'true');
    } else {
      card.tabIndex = 0;
    }
    card.setAttribute('aria-label', `${def.title} · 查看当前等级数据与技能`);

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
          ctx.onRecruitUnit?.(def.role);
        }
      });
    }
    const showTip = () => ctx.showRoleMasteryTooltip?.(sideIdx, def.role, card, true);
    const hideTip = () => ctx.hideTooltip?.();
    card.addEventListener('mouseenter', showTip);
    card.addEventListener('mouseleave', hideTip);
    card.addEventListener('focus', showTip);
    card.addEventListener('blur', hideTip);

    const state = el('span', 'training-state', '待命');
    const count = el('b', 'role-count', '0');
    const lvBadge = el('span', 'role-lv-badge lv-1', 'Lv.1');
    const command = el('span', 'hud-role-order', '待机');
    top.append(roleWrap, count);

    const expTrack = el('div', 'role-exp-track');
    const expFill = el('div', 'role-exp-fill');
    expTrack.appendChild(expFill);

    const track = el('div', 'training-track');
    const fill = el('div', 'training-fill');
    track.appendChild(fill);

    const masteryRow = el('div', 'unit-mastery-row');
    masteryRow.append(lvBadge, expTrack);
    const orders = el('div', 'unit-order-row');
    orders.append(command, state);
    card.append(top, masteryRow, orders, track);
    root.appendChild(card);
    cards.push({ role: def.role, title: def.title, card, lvBadge, command, state, expFill, fill, count, lastMasteryLevel: 1 });
  }
  return { root, cards };
}

function makeTeamPanel(side, ctx) {
  const root = el('section', `castle-panel ${side} glass-panel`);
  const teamName = side === 'left' ? '蓝方' : '红方';
  root.setAttribute('aria-label', `${teamName}战况`);
  const heading = el('header', 'castle-heading');
  const label = el('span', 'team-label');
  const level = el('small', 'castle-level', 'Lv.1');
  const name = el('span', 'team-name', '堡垒');
  label.append(name, level);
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
  const commanderHud = makeCommanderHudRow(side, teamName, label, ctx);
  heading.append(commanderHud.root);

  const castRoot = el('button', 'commander-cast hud-interactive');
  castRoot.type = 'button';
  const castEmblem = el('span', 'commander-cast-emblem');
  const castSkill = el('strong', 'commander-cast-skill');
  const castStatus = el('span', 'commander-cast-status');
  castRoot.append(castEmblem, castSkill, castStatus);
  const cast = { root: castRoot, emblem: castEmblem, skill: castSkill, status: castStatus, commanderId: null, instant: null };
  bindCommanderHudTooltip(
    castRoot,
    () => {
      const cmd = COMMANDER_BY_ID.get(cast.commanderId);
      if (cmd) ctx.showSkillTooltip(cmd, cast.skillState, castRoot, true);
    },
    ctx.getTooltip,
    ctx.hideTooltip,
  );

  const stats = el('div', 'castle-stats');
  const values = ['存活', '人口', '谋略'].map((title, i) => {
    const chip = el('span', i === 2 ? 'stat-chip sp' : 'stat-chip');
    const value = el('b');
    chip.append(el('span', 'label', title), value);
    stats.appendChild(chip);
    return value;
  });
  const commander = makeCommanderStrip(side, ctx);
  const training = makeTrainingCards(side, ctx);
  const tactics = el('div', 'castle-tactics');
  tactics.setAttribute('role', 'group');
  tactics.setAttribute('aria-label', '战术详情');
  const orders = el('div', 'castle-orders');
  orders.append(commander.root, commander.strategies);
  const skills = el('div', 'castle-skills');
  skills.append(commanderHud.passivePill, castRoot);
  tactics.append(orders, skills);
  const field = el('div', 'castle-forces');
  field.append(stats, training.root);

  const heroRoot = el('div', `hero-field-bar ${side}`);
  const heroHead = el('div', 'hero-field-head');
  const heroBadge = el('span', 'hero-field-badge', '待命');
  const heroName = el('strong', 'hero-field-name', '统帅');
  const heroRole = el('span', 'hero-field-role', '');
  const heroTimer = el('span', 'hero-field-timer', '');
  const heroHpText = el('span', 'hero-field-hp', '');
  heroHead.append(heroBadge, heroName, heroRole, heroTimer, heroHpText);
  const heroTrack = el('div', 'hero-field-track');
  const heroFill = el('div', 'hero-field-fill');
  heroTrack.appendChild(heroFill);
  const heroSkill = el('div', 'hero-field-skill');
  const heroSkillName = el('span', 'hero-field-skill-name', '战场技');
  const heroSkillStatus = el('span', 'hero-field-skill-status', '');
  heroSkill.append(heroSkillName, heroSkillStatus);
  heroRoot.append(heroHead, heroTrack, heroSkill);
  const heroField = {
    root: heroRoot,
    badge: heroBadge,
    name: heroName,
    role: heroRole,
    timer: heroTimer,
    hpText: heroHpText,
    fill: heroFill,
    skill: heroSkill,
    skillName: heroSkillName,
    skillStatus: heroSkillStatus,
  };

  root.append(heading, health, heroRoot, field, tactics);
  return { root, name, level, hpText, hpMax, fill, trail, values, commanderHud, cast, commander, training, heroField };
}

export function showCastleHit(reduceMotion, panel, side) {
  if (reduceMotion.matches || !panel.root.animate || panel.hitAnimations?.[0].playState === 'running') return;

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

export function showUnitSoul(reduceMotion, isTitleOpen, teams, side, role, generation) {
  if (reduceMotion.matches || isTitleOpen) return;
  const entry = teams[side]?.training.cards.find((card) => card.role === role);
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

export function updateCommanderCast(card, sim, commander, hud, side) {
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
  const seconds = (value) => `${(Math.ceil(value * 10) / 10).toFixed(1)}s`;
  setText(
    card.status,
    remaining > 0
      ? seconds(remaining)
      : showInstant
        ? '已施放'
        : status.cooldown > 0
          ? `冷却 ${seconds(status.cooldown)}`
          : status.ready
            ? '就绪'
            : '待命',
  );
}

export function updateCommanderHud(panel, sim, side, renderPortrait) {
  const hudRow = panel.commanderHud;
  const strip = panel.commander;
  const hud = sim.getCommanderHudState?.(side);
  const cmd = hud?.commanderId ? COMMANDER_BY_ID.get(hud.commanderId) : null;
  updateCommanderCast(panel.cast, sim, cmd, hud, side);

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
        renderPortrait(hudRow.avatarSvg, cmd, { headshot: true, size: 96 });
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

export function updateTrainingCards(cards, sim, side, reduceMotion, sameRound) {
  if (!cards) return;
  const orders = sim.training?.[side];
  const queue = sim.recruitQueue?.[side];
  const qCount = sim.recruitCount?.[side] ?? 0;

  for (let i = 0; i < cards.length; i++) {
    const entry = cards[i];
    const role = entry.role;
    const mastery = getSafeRoleMasteryStatus(sim, side, role);
    const lv = mastery.level || 1;
    if (entry.card.dataset.masteryLevel !== String(lv)) {
      entry.card.dataset.masteryLevel = String(lv);
    }
    setText(entry.lvBadge, `Lv.${lv}`);
    setClassName(entry.lvBadge, `role-lv-badge lv-${lv}`);
    setWidth(entry.expFill, mastery.isMax ? 100 : Math.max(0, Math.min(100, (mastery.progress || 0) * 100)));
    if (sameRound && lv > (entry.lastMasteryLevel ?? 1) && reduceMotion) {
      pulseNode(reduceMotion, entry.card, ROLE_MASTERY_COLORS[lv] || '#38bdf8', 1.12);
    }
    entry.lastMasteryLevel = lv;

    const posture = sim.getRolePosture(side, role);
    const command = ROLE_ORDER_LABELS[posture];
    if (entry.command.dataset.posture !== String(posture)) {
      entry.command.dataset.posture = posture;
      setText(entry.command, command);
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
    const progress = mastery.isMax ? '已满级' : `已训练 ${mastery.produced}/${mastery.nextThreshold}，还差 ${mastery.remaining} 名晋升`;
    const label = `${entry.title} ${entry.count.textContent} 名，Lv.${lv}，${progress}，${command}，${entry.state.textContent}`;
    if (entry.card.getAttribute('aria-label') !== label) entry.card.setAttribute('aria-label', label);
  }
}

export function updateTeamPanels(teams, sim, roleCounts, generation, sameRound, reduceMotion, renderPortrait) {
  for (const [side, panel] of teams.entries()) {
    const hp = Math.max(0, Math.round(sim.castleHp?.[side] ?? 0));
    const max = sim.castleMaxHp?.[side] ?? CASTLE_MAX_HP;
    const pct = Math.min(100, (hp * 100) / Math.max(1, max));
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
      showCastleHit(reduceMotion, panel, side);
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
    updateCommanderHud(panel, sim, side, renderPortrait);
    const counts = roleCounts[side];
    counts.fill(0);
    for (const u of (side ? sim.rightTeam : sim.leftTeam) ?? []) {
      if (u?.alive && u.role >= 0 && u.role < counts.length) counts[u.role]++;
    }
    for (const entry of panel.training.cards) {
      const n = counts[entry.role];
      if (sameRound && n > entry.lastCount) pulseNode(reduceMotion, entry.card, '#77ffdba6', 1.08);
      entry.lastCount = n;
      setText(entry.count, String(n));
      entry.card.classList.toggle('empty', !n);
    }
    updateTrainingCards(panel.training.cards, sim, side, reduceMotion, sameRound);
    const hf = panel.heroField;
    if (hf) {
      const hero = sim.commanderState?.[side]?.hero;
      const visible = Boolean(hero && hero.id);
      hf.root.classList.toggle('hidden', !visible);
      if (visible) {
        const hpVal = Math.max(0, Math.round(hero.hp ?? 0));
        const maxVal = Math.max(1, Math.round(hero.maxHp ?? 1));
        const hpPct = Math.min(100, (hpVal * 100) / maxVal);
        const recovering = hero.phase === 'perched' && (hero.cooldown ?? 0) > 0;
        let statusText = '亲征中';
        let timerText = '驻场';
        let hpText = `${hpVal}/${maxVal}`;
        let fillPct = hpPct;
        if (recovering) {
          statusText = '休整中';
          timerText = `冷却 ${Math.max(0, hero.cooldown).toFixed(1)}s`;
          hpText = `回血 ${hpVal}/${maxVal}`;
        } else if (hero.phase === 'perched') {
          statusText = '城头待命';
          timerText = '待出击';
          hpText = `${maxVal}/${maxVal}`;
          fillPct = 100;
        } else if (hero.phase === 'entering') {
          statusText = '降临中';
          timerText = '出击中';
          hpText = `${maxVal}/${maxVal}`;
          fillPct = 100;
        } else if (hero.phase === 'returning') {
          statusText = '回城中';
          timerText = '';
        } else if (hero.unyieldingTimer > 0) statusText = hero.id === 'barton' ? '老爹不退' : '不屈狂热';
        else if (hero.chargeActive) statusText = '破阵冲锋';
        else if (hero.id === 'jack' && hero.diceValue > 0) statusText = `命运骰·${hero.diceValue}`;
        else if (hero.entryArmorTimer > 0) statusText = '护体减伤';
        hf.root.classList.toggle('is-unyielding', hero.unyieldingTimer > 0);
        hf.root.classList.toggle('is-entering', hero.phase === 'entering');
        hf.root.classList.toggle('is-recovering', recovering);
        hf.root.classList.toggle('is-low', hero.phase === 'active' && hpPct <= 30);
        setText(hf.badge, statusText);
        setText(hf.name, sim.getCommanderName?.(side) || hero.id || '统帅');
        const heroSpec = getHeroSpec(hero.id);
        const roleLabel = ROLE_META[heroSpec?.roleProxy]?.nameZh || '';
        hf.role.classList.toggle('hidden', !roleLabel);
        setText(hf.role, roleLabel);
        setText(hf.timer, timerText);
        setText(hf.hpText, hpText);
        setWidth(hf.fill, fillPct);
        const sName = panel.cast?.skill?.textContent || '';
        const sStatus = panel.cast?.status?.textContent || '';
        hf.skill.classList.toggle('hidden', !sName);
        setText(hf.skillName, sName ? `战场技 · ${sName}` : '');
        setText(hf.skillStatus, sStatus);
      }
    }
  }
}
