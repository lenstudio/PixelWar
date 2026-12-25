import { createIcon } from '../icons.js';
import { COMMANDERS, getFactionById, renderCommanderAvatarSvg, renderCommanderEmblemSvg } from '../commanders.js';
import { COMMANDER_AI_PROFILES, HISTORICAL_FORMATIONS } from '../commander-ai.js';
import {
  COMMANDER_BY_ID,
  el,
  LOCK_PASSIVE_ICON,
  pickRandomOther,
  setText,
  setWidth,
  SF_STAT_DEFS,
  SKILL_STAR_ICON,
} from './shared.js';

export function makeSfFighterCard(ui, slotIndex) {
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
      ui.handlers.onToggleEnemyAutoRandom?.(!ui._sfEnemyAutoRandom);
    });
    tools.appendChild(autoRndBtn);
  }

  const rndBtn = el('button', 'sf-mini-btn sf-rnd-btn', '🎲 随机');
  rndBtn.type = 'button';
  rndBtn.title = isP1 ? '随机切换 1P 统帅' : '随机切换 2P 统帅';
  rndBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    ui._sfHoverId = null;
    const picked = pickRandomOther(ui._sfPlayerId, ui._sfEnemyId);
    if (isP1) ui.handlers.onSetPlayerCommander?.(picked);
    else ui.handlers.onSetEnemyCommander?.(picked);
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
    if (card._lastForm) ui._showCommanderFormationTooltip(card._lastCmd, card._lastForm, null, formationPill);
  };
  formationPill.addEventListener('mouseenter', showFormationTip);
  formationPill.addEventListener('focus', showFormationTip);
  formationPill.addEventListener('mouseleave', () => ui._hideStrategyTooltip());
  formationPill.addEventListener('blur', () => ui._hideStrategyTooltip());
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
    if (ui._sfActiveSlot !== slotIndex) {
      ui._sfActiveSlot = slotIndex;
      ui._sfHoverId = null;
      syncSfSelect(ui);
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

export function renderSfFighterCard(ui, card, cmd, isPreview) {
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

  ui._renderCommanderPortrait(card.portraitSvg, cmd, { headshot: true });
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

export function syncSfSelect(ui) {
  if (!ui._sfCards || ui._sfCards.length < 2) return;
  const opponent = ui._sfActiveSlot === 0 ? ui._sfEnemyId : ui._sfPlayerId;
  if (ui._sfHoverId === opponent) ui._sfHoverId = null;
  const p1Id = (ui._sfActiveSlot === 0 && ui._sfHoverId) ? ui._sfHoverId : ui._sfPlayerId;
  const p2Id = (ui._sfActiveSlot === 1 && ui._sfHoverId) ? ui._sfHoverId : ui._sfEnemyId;
  const p1Cmd = COMMANDER_BY_ID.get(p1Id) || COMMANDERS[0];
  const p2Cmd = COMMANDER_BY_ID.get(p2Id) || COMMANDERS[1] || COMMANDERS[0];

  renderSfFighterCard(ui, ui._sfCards[0], p1Cmd, ui._sfActiveSlot === 0 && Boolean(ui._sfHoverId) && ui._sfHoverId !== ui._sfPlayerId);
  renderSfFighterCard(ui, ui._sfCards[1], p2Cmd, ui._sfActiveSlot === 1 && Boolean(ui._sfHoverId) && ui._sfHoverId !== ui._sfEnemyId);

  ui._sfCards[0].root.classList.toggle('is-active', ui._sfActiveSlot === 0);
  ui._sfCards[1].root.classList.toggle('is-active', ui._sfActiveSlot === 1);
  setText(ui._sfCards[0].activePill, ui._sfActiveSlot === 0 ? '1P 选角中' : '点击切 1P');
  setText(ui._sfCards[1].activePill, ui._sfActiveSlot === 1 ? '2P 选角中' : '点击切 2P');

  if (ui._sfCards[1].autoRndBtn) {
    ui._sfCards[1].autoRndBtn.classList.toggle('active', ui._sfEnemyAutoRandom);
    setText(ui._sfCards[1].autoRndBtn, ui._sfEnemyAutoRandom ? '首局随机: 开' : '首局随机: 关');
  }

  for (const [id, entry] of ui._sfRosterTiles.entries()) {
    const isP1 = id === ui._sfPlayerId;
    const isP2 = id === ui._sfEnemyId;
    entry.tile.classList.toggle('is-p1', isP1);
    entry.tile.classList.toggle('is-p2', isP2);
    entry.tile.setAttribute('aria-disabled', String(id === opponent));
    entry.p1Badge.classList.toggle('hidden', !isP1);
    entry.p2Badge.classList.toggle('hidden', !isP2);
  }
}

export function buildMatchup() {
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

export function buildMatchupSchedule(targetId, { steps, totalMs, avoidIds = [] }) {
  const times = [];
  const ids = [];
  const pool = COMMANDERS.map((c) => c.id);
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
    let candidates = pool.filter((id) => id !== prevId);
    if (i === steps - 1) {
      const finalAvoid = new Set([prevId, targetId, ...avoidIds]);
      const filtered = pool.filter((id) => !finalAvoid.has(id));
      if (filtered.length > 0) candidates = filtered;
    }
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] || targetId;
    ids.push(chosen);
    prevId = chosen;
    acc += (weights[i] / weightSum) * totalMs;
  }
  return { times, ids, lockTime: totalMs };
}

export function showMatchup(ui, plan) {
  const matchup = ui.refs.matchup;
  if (matchup.hideTimer) {
    clearTimeout(matchup.hideTimer);
    matchup.hideTimer = null;
  }
  matchup.plan = plan;
  matchup.loser = plan.winner === null ? null : 1 - plan.winner;
  const reduced = ui._reduceMotion.matches;
  const lock0 = reduced ? 320 : 1480;
  const lock1 = reduced ? 480 : 1850;
  const freezeMs = reduced ? 720 : 900;
  const totalDuration = lock1 + freezeMs;

  matchup.schedules = [
    buildMatchupSchedule(plan.commanders[0], {
      steps: reduced ? 4 : 16,
      totalMs: lock0,
      avoidIds: [plan.commanders[1]],
    }),
    buildMatchupSchedule(plan.commanders[1], {
      steps: reduced ? 6 : 20,
      totalMs: lock1,
      avoidIds: [plan.commanders[0]],
    }),
  ];
  matchup.activeTiles = [null, null];

  matchup.root.classList.remove('hidden', 'leaving', 'locked');
  matchup.root.classList.add('drawing');
  ui._ensureMatchupRosterRendered();

  for (const tileEntry of matchup.rosterTiles.values()) {
    tileEntry.tile.classList.remove('is-p1', 'is-p2', 'is-locked');
  }

  for (const [side, fighter] of matchup.cards.entries()) {
    fighter.id = undefined;
    fighter.locked = false;
    fighter.card.classList.remove('locked', 'rolling');
    const initialId = matchup.schedules[side].ids[0] || plan.commanders[side];
    const initialCmd = COMMANDER_BY_ID.get(initialId) || COMMANDERS[side] || COMMANDERS[0];
    const attached = ui._attachMatchupPortrait(fighter.canvas, initialCmd, side);
    fighter.attached3d = attached;
    fighter.canvas.classList.toggle('hidden', !attached);
    fighter.fallback.classList.toggle('hidden', attached);
    if (!attached && initialCmd) {
      fighter.fallback.innerHTML = renderCommanderAvatarSvg(initialCmd);
    }
  }

  updateMatchup(ui, 0);
  return totalDuration;
}

export function updateMatchup(ui, elapsed) {
  const matchup = ui.refs.matchup;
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
      if (fighter.attached3d && ui._portraitRenderer) {
        ui._portraitRenderer.setCardCommander(fighter.canvas, commander, {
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
        ui.handlers.onMatchupLock?.(bothLocked);
      } else if (elapsed > 0 && !locked) {
        ui.handlers.onMatchupTick?.(side);
      }
    }

    return { name, title, status: statusText, color: commander?.accent };
  });

  matchup.display = { heading, drawing: !bothLocked, fighters };
}

export function hideMatchup(ui, { animate = false } = {}) {
  const matchup = ui.refs.matchup;
  if (matchup.hideTimer) {
    clearTimeout(matchup.hideTimer);
    matchup.hideTimer = null;
  }
  matchup.display = null;

  const finishHide = () => {
    matchup.hideTimer = null;
    for (const fighter of matchup.cards) {
      if (fighter.attached3d) {
        ui._portraitRenderer?.detachCardCanvas(fighter.canvas);
        fighter.attached3d = false;
      }
    }
    matchup.root.classList.add('hidden');
    matchup.root.classList.remove('leaving', 'locked', 'drawing');
  };

  if (animate && !ui._reduceMotion.matches && !matchup.root.classList.contains('hidden')) {
    matchup.root.classList.add('leaving');
    matchup.hideTimer = setTimeout(finishHide, 360);
  } else {
    finishHide();
  }
}
