import { ROLE_MASTERY_CONFIG, ROLE_MASTERY_TITLES, ROLE_META, STRATEGY_META, MAGIC_ELEMENT_META, ELEMENTAL_TERRAIN_META, Role } from '../constants.js';
import { ROLE_ICONS, STRATEGY_ICONS } from '../icons.js';
import {
  COMMANDER_FACTIONS,
  COMMANDERS,
  getFactionById,
  renderCommanderAvatarSvg,
  renderCommanderEmblemSvg,
} from '../commanders.js';
import { COMMANDER_AI_PROFILES, HISTORICAL_FORMATIONS } from '../commander-ai.js';
import { REWORK_V8_SHOWCASE } from '../balance-rules.js';
import { COMMANDER_SPECS } from '../commander-runtime.js';

const ROLE_ORDER = [
  Role.Shield,
  Role.Infantry,
  Role.Cavalry,
  Role.Bow,
  Role.Warlock,
  Role.Priest,
  Role.DragonRider,
];

const FRONT_CLASS_LABELS = Object.freeze({
  shield: '重盾',
  infantry: '轻步',
  mixed: '盾步',
});

const CASTER_CLASS_LABELS = Object.freeze({
  warlock: '术士',
  priest: '牧师',
  mixed: '术牧',
});

const STAT_LABELS = [
  ['offense', '进攻'],
  ['defense', '防御'],
  ['tempo', '节奏'],
  ['control', '控场'],
  ['chaos', '变数'],
];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getCommanderDefaultFormation(c) {
  const fId = COMMANDER_AI_PROFILES[c?.id]?.formation;
  return fId ? HISTORICAL_FORMATIONS[fId] || null : null;
}

function getCommanderProfile(c) {
  return REWORK_V8_SHOWCASE.commanderProfiles?.[c?.id] || null;
}

function getCommanderLiveRoleWeights(c) {
  const profile = getCommanderProfile(c);
  const raw5 = Array.isArray(profile?.weights) && profile.weights.length === 5
    ? profile.weights
    : [
      c.roleWeights?.[Role.Shield] ?? 0,
      c.roleWeights?.[Role.Cavalry] ?? 0,
      c.roleWeights?.[Role.Bow] ?? 0,
      c.roleWeights?.[Role.Mage] ?? 0,
      c.roleWeights?.[Role.DragonRider] ?? 0,
    ];
  const sClass = profile?.shieldClass || 'mixed';
  const mClass = profile?.mageClass || 'mixed';
  const shieldW = raw5[0] ?? 0;
  const mageW = raw5[3] ?? 0;
  const shieldPart = sClass === 'infantry' ? 0 : sClass === 'shield' ? shieldW : Math.round(shieldW * 0.5);
  const infantryPart = shieldW - shieldPart;
  const warlockPart = mClass === 'priest' ? 0 : mClass === 'warlock' ? mageW : Math.round(mageW * 0.5);
  const priestPart = mageW - warlockPart;
  return {
    [Role.Shield]: shieldPart,
    [Role.Infantry]: infantryPart,
    [Role.Cavalry]: raw5[1] ?? 0,
    [Role.Bow]: raw5[2] ?? 0,
    [Role.Warlock]: warlockPart,
    [Role.Priest]: priestPart,
    [Role.DragonRider]: raw5[4] ?? 0,
  };
}

function getCommanderEffectiveRoles(c) {
  if (c.specialtyRole === 'dynamic') return [];
  const profile = getCommanderProfile(c);
  const sClass = profile?.shieldClass || 'mixed';
  const mClass = profile?.mageClass || 'mixed';
  const roles = new Set();

  if (c.specialtyRole === Role.Shield) {
    if (sClass === 'infantry') roles.add(Role.Infantry);
    else if (sClass === 'shield') roles.add(Role.Shield);
    else {
      roles.add(Role.Shield);
      roles.add(Role.Infantry);
    }
  } else if (c.specialtyRole === Role.Mage) {
    if (mClass === 'priest') roles.add(Role.Priest);
    else if (mClass === 'warlock') roles.add(Role.Warlock);
    else {
      roles.add(Role.Warlock);
      roles.add(Role.Priest);
    }
  } else if (typeof c.specialtyRole === 'number') {
    roles.add(c.specialtyRole);
  }

  const liveWeights = getCommanderLiveRoleWeights(c);
  for (const r of ROLE_ORDER) {
    if ((liveWeights[r] || 0) >= 30) roles.add(r);
  }
  return Array.from(roles);
}

function getPrimaryRoleIcon(c) {
  if (c.specialtyRole === 'dynamic') return '';
  const profile = getCommanderProfile(c);
  let roleId = c.specialtyRole;
  if (roleId === Role.Shield && profile?.shieldClass === 'infantry') roleId = Role.Infantry;
  if (roleId === Role.Mage && profile?.mageClass === 'priest') roleId = Role.Priest;
  const svg = ROLE_ICONS[roleId] || ROLE_ICONS[c.specialtyRole] || '';
  return svg ? `<span class="spec-icon">${svg}</span>` : '';
}

function getEffectiveCooldownLabel(c) {
  const baseCd = COMMANDER_SPECS[c?.id]?.cooldown;
  const mult = getCommanderProfile(c)?.skillCooldownMult;
  if (typeof baseCd === 'number' && typeof mult === 'number' && mult !== 1) {
    return `冷却 ${Math.round(baseCd * mult)}s（基准 ${baseCd}s）`;
  }
  return c.commanderSkill.cooldown;
}

function formatPctDelta(mult, invertTone = false) {
  const pct = Math.round((mult - 1) * 100);
  const sign = pct > 0 ? '+' : '';
  const good = invertTone ? pct < 0 : pct > 0;
  return { text: `${sign}${pct}%`, tone: pct === 0 ? 'neutral' : good ? 'buff' : 'nerf' };
}

function getBalanceChips(c) {
  const profile = getCommanderProfile(c);
  const chips = [];
  if (profile) {
    if (typeof profile.outgoingDmgMult === 'number' && profile.outgoingDmgMult !== 1) {
      const d = formatPctDelta(profile.outgoingDmgMult, false);
      chips.push({ label: `输出 ${d.text}`, tone: d.tone });
    }
    if (typeof profile.incomingDmgMult === 'number' && profile.incomingDmgMult !== 1) {
      const d = formatPctDelta(profile.incomingDmgMult, true);
      chips.push({ label: `承伤 ${d.text}`, tone: d.tone });
    }
    if (typeof profile.trainTimeMult === 'number' && profile.trainTimeMult !== 1) {
      const d = formatPctDelta(profile.trainTimeMult, true);
      chips.push({ label: `训练 ${d.text}`, tone: d.tone });
    }
    if (typeof profile.skillCooldownMult === 'number' && profile.skillCooldownMult !== 1) {
      const d = formatPctDelta(profile.skillCooldownMult, true);
      chips.push({ label: `冷却 ${d.text}`, tone: d.tone });
    }
    if (typeof profile.trollHpMult === 'number' && profile.trollHpMult !== 1) {
      const d = formatPctDelta(profile.trollHpMult, false);
      chips.push({ label: `巨魔血量 ${d.text}`, tone: d.tone });
    }
  }
  const specOverride = REWORK_V8_SHOWCASE.commanderSpecOverrides?.[c?.id];
  if (specOverride) {
    if (typeof specOverride.trollDrMax === 'number') {
      chips.push({ label: `巨魔减伤上限 ${Math.round(specOverride.trollDrMax * 100)}%`, tone: 'neutral' });
    }
    if (typeof specOverride.skillHealShields === 'number') {
      chips.push({ label: `战吼护盾回血 +${specOverride.skillHealShields}`, tone: 'buff' });
    }
  }
  return chips;
}

function renderBalanceChips(c) {
  const chips = getBalanceChips(c);
  if (!chips.length) return '';
  return `<div class="balance-chips">${chips
    .map((chip) => `<span class="balance-chip is-${chip.tone}">${escapeHtml(chip.label)}</span>`)
    .join('')}</div>`;
}

function renderClassPills(c) {
  const profile = getCommanderProfile(c);
  if (!profile) return '';
  const sClass = profile.shieldClass || 'mixed';
  const mClass = profile.mageClass || 'mixed';
  return `
    <span class="class-pill is-${escapeHtml(sClass)}">前排：${escapeHtml(FRONT_CLASS_LABELS[sClass] || '盾步')}</span>
    <span class="class-pill is-${escapeHtml(mClass)}">法系：${escapeHtml(CASTER_CLASS_LABELS[mClass] || '术牧')}</span>
  `;
}

function getMagicMeta(commander) {
  if (commander.affinity.magicElement === 'dynamic') {
    return { nameZh: '全系动态', shortZh: '全', effectZh: '克制切换', color: '#94a3b8' };
  }
  return MAGIC_ELEMENT_META[commander.affinity.magicElement] || MAGIC_ELEMENT_META[0];
}

function renderRoleWeightsBar(commander) {
  const weights = getCommanderLiveRoleWeights(commander);
  const segments = ROLE_ORDER.filter((r) => (weights[r] || 0) > 0)
    .map((r) => {
      const meta = ROLE_META[r];
      const pct = weights[r];
      return `<div class="weights-seg" style="width:${pct}%;background:${meta.color}" title="${escapeHtml(meta.nameZh)} ${pct}%"></div>`;
    })
    .join('');

  const legend = ROLE_ORDER.filter((r) => (weights[r] || 0) > 0)
    .map((r) => {
      const meta = ROLE_META[r];
      const pct = weights[r];
      return `<span class="legend-item"><i class="legend-dot" style="background:${meta.color}"></i>${escapeHtml(meta.nameZh)} ${pct}%</span>`;
    })
    .join('');

  const headerRight = commander.dynamicRoles
    ? '动态克制（v8 基准均衡）'
    : `v8 现行配比 · ${escapeHtml(commander.doctrineLabel)} · ${escapeHtml(commander.postureLabel)}`;
  return `
    <div class="weights-block">
      <div class="weights-header">
        <span>兵种倾向（7 兵种）</span>
        <span>${headerRight}</span>
      </div>
      <div class="weights-bar">${segments}</div>
      <div class="weights-legend">${legend}</div>
    </div>
  `;
}

function renderProfileSpecialization({ plan, core, synergy, tradeoff }) {
  const cells = [
    ['核心优势', core, 'is-core'],
    ['技能联动', synergy, 'is-synergy'],
    ['战术代价', tradeoff, 'is-tradeoff'],
  ].map(([label, text, cls]) => `
    <div class="specialization-cell ${cls}">
      <dt>${label}</dt>
      <dd>${escapeHtml(text)}</dd>
    </div>
  `).join('');
  return `
    <div class="modal-panel">
      <h3 class="panel-heading">专属特化参数</h3>
      <p class="specialization-plan">${escapeHtml(plan)}</p>
      <dl class="specialization-grid">${cells}</dl>
    </div>
  `;
}

function buildModalGridMarkup() {
  return `
    <div class="codex-dialog-topbar">
      <div class="codex-dialog-heading">
        <span class="codex-brand-kicker" style="margin:0">PIXELWAR</span>
        <h2 class="codex-dialog-title">统帅图鉴 · 二十四位预设领主</h2>
        <span class="codex-dialog-sub">7 兵种 · 5 流派 · 24 领主（v8 现行规则）</span>
      </div>
      <div class="codex-dialog-actions">
        <button type="button" class="profile-close" data-codex-close autofocus>返回战场 ESC</button>
      </div>
    </div>
    <div class="codex-dialog-body">
      <details class="roles-overview-panel" data-codex-roles-panel>
        <summary class="roles-overview-summary">
          <span>七兵种基础参数与相克（v8 现行规则）</span>
          <span class="roles-overview-hint">点击展开 · 盾 · 步 · 骑 · 弓 · 术 · 牧 · 龙</span>
        </summary>
        <p class="roles-mastery-rule">兵种经验升级：每回合内完成训练的兵种将独立累积经验并依次晋升至 Lv.2 精锐 / Lv.3 传奇（实时加强在场同兵种，与军团升级乘算叠加；晋升奖励谋略点，Lv.3 额外触发限时攻速强化并解锁传奇绝技；不含城防驻军与临时召唤）。</p>
        <div class="roles-overview-grid" data-codex-roles-grid></div>
      </details>

      <section class="codex-toolbar" aria-label="统帅筛选">
        <div class="toolbar-row">
          <div class="filter-group" data-codex-faction-filters></div>
          <div class="search-wrap">
            <input class="search-input" data-codex-search type="search" placeholder="搜索名号、兵种、技能或特化…" autocomplete="off" />
            <span class="result-count" data-codex-count></span>
          </div>
        </div>
        <div class="toolbar-row">
          <div class="filter-group" data-codex-role-filters></div>
          <div class="filter-group" data-codex-element-filters></div>
        </div>
      </section>

      <main class="commanders-grid" data-codex-grid aria-live="polite"></main>
    </div>
    <p class="codex-inline-notice hidden" data-codex-notice role="status"></p>
  `;
}

function buildModalProfileMarkup() {
  return `
    <div class="profile-topbar">
      <div class="profile-topbar-left" data-codex-profile-nav>
        <span>统帅档案</span>
      </div>
      <button type="button" class="profile-close" data-codex-profile-close autofocus>关闭 ESC</button>
    </div>
    <div class="profile-layout" data-codex-profile-layout></div>
    <p class="codex-inline-notice hidden" data-codex-profile-notice role="status"></p>
  `;
}

export function createCommanderCodex(options = {}) {
  const {
    mode = 'page',
    mountEl,
    gridDialog = null,
    profileDialog,
    getAvatarRenderer = () => null,
    getAvatarStartOptions = () => ({}),
    getActiveSides = () => null,
    isTitleOpen = () => false,
    onSelectSide = null,
    onStartWithCommander = null,
    onStateChange = null,
    syncHash = mode === 'page',
  } = options;

  const isModal = mode === 'modal';
  const state = {
    faction: 'all',
    role: 'all',
    element: 'all',
    query: '',
  };

  const ownedCanvases = new Set();
  let currentProfileId = null;
  let noticeTimer = null;

  let els;
  if (isModal) {
    if (gridDialog && !gridDialog.hasChildNodes()) {
      gridDialog.innerHTML = buildModalGridMarkup();
    }
    if (profileDialog && !profileDialog.hasChildNodes()) {
      profileDialog.innerHTML = buildModalProfileMarkup();
    }
    els = {
      gridClose: gridDialog?.querySelector('[data-codex-close]') || null,
      rolesOverviewGrid: gridDialog?.querySelector('[data-codex-roles-grid]') || null,
      factionFilters: gridDialog?.querySelector('[data-codex-faction-filters]') || null,
      roleFilters: gridDialog?.querySelector('[data-codex-role-filters]') || null,
      elementFilters: gridDialog?.querySelector('[data-codex-element-filters]') || null,
      searchInput: gridDialog?.querySelector('[data-codex-search]') || null,
      resultCount: gridDialog?.querySelector('[data-codex-count]') || null,
      grid: gridDialog?.querySelector('[data-codex-grid]') || null,
      gridNotice: gridDialog?.querySelector('[data-codex-notice]') || null,
      profileNav: profileDialog?.querySelector('[data-codex-profile-nav]') || null,
      profileLayout: profileDialog?.querySelector('[data-codex-profile-layout]') || null,
      profileClose: profileDialog?.querySelector('[data-codex-profile-close]') || null,
      profileNotice: profileDialog?.querySelector('[data-codex-profile-notice]') || null,
    };
  } else {
    const scope = mountEl || document;
    els = {
      gridClose: null,
      rolesOverviewGrid: scope.querySelector('#roles-overview-grid'),
      factionFilters: scope.querySelector('#faction-filters'),
      roleFilters: scope.querySelector('#role-filters'),
      elementFilters: scope.querySelector('#element-filters'),
      searchInput: scope.querySelector('#search-input'),
      resultCount: scope.querySelector('#result-count'),
      grid: scope.querySelector('#commanders-grid'),
      gridNotice: null,
      profileNav: null,
      profileLayout: profileDialog?.querySelector('#profile-layout'),
      profileClose: profileDialog?.querySelector('#profile-close'),
      profileNotice: null,
    };
  }

  function showInlineNotice(message) {
    const text = String(message || '');
    const targets = [els.profileNotice, els.gridNotice].filter(Boolean);
    if (!targets.length) return;
    for (const target of targets) {
      target.textContent = text;
      target.classList.remove('hidden');
    }
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => {
      for (const target of targets) target.classList.add('hidden');
    }, 2400);
  }

  function detachOwnedCards() {
    const renderer = getAvatarRenderer();
    if (renderer) {
      for (const canvas of ownedCanvases) {
        renderer.detachCardCanvas(canvas);
      }
    }
    ownedCanvases.clear();
  }

  function getActiveSidesSafe() {
    if (!isModal) return null;
    return getActiveSides?.() || null;
  }

  function getSideBadgesHtml(commanderId) {
    const sides = getActiveSidesSafe();
    if (!sides) return '';
    const badges = [];
    if (sides.leftId === commanderId) badges.push('<span class="codex-side-badge is-left">1P 左席</span>');
    if (sides.rightId === commanderId) badges.push('<span class="codex-side-badge is-right">2P 右席</span>');
    return badges.join('');
  }

  function renderRolesOverview() {
    if (!els.rolesOverviewGrid) return;
    const { infantry, priest, warlock } = REWORK_V8_SHOWCASE;
    const notes = {
      [Role.Shield]: '前排承伤核心，受箭矢伤害大幅降低，但怕术士魔法。',
      [Role.Infantry]: `低费反骑主力，对骑兵 ×${infantry.vsCavalryMult.toFixed(2)}，对范围/龙骑 ×${infantry.vsAoeDragonMult.toFixed(2)}。`,
      [Role.Cavalry]: '高机动冲锋，冲锋减箭伤且对后排 ×1.45，怕轻步兵。',
      [Role.Bow]: '远程主力，防空对龙骑 ×1.45，点杀法系 ×1.35。',
      [Role.Warlock]: `纯输出法师：火/冰/雷单体 ×${warlock.singleMult.toFixed(2)}；毒/风/土 AoE（半径 ${warlock.aoeRadius}，最多 ${warlock.aoeMaxTargets} 目标）。`,
      [Role.Priest]: `纯辅助无保护罩：治疗 ${priest.healAmount}、净化异常、提供攻速/移速/射程增益。`,
      [Role.DragonRider]: '空中压制单位，对地面吐息范围灼烧；可被弓手与术士防空击落。',
    };

    els.rolesOverviewGrid.innerHTML = ROLE_ORDER.map((roleId) => {
      const meta = ROLE_META[roleId];
      const isPriest = roleId === Role.Priest;
      const atkLabel = isPriest ? `治疗 ${priest.healAmount}` : `攻击 ${meta.damage}`;
      const mCfg = ROLE_MASTERY_CONFIG?.[roleId];
      const renderRewardBadge = (b) => {
        const parts = [];
        if (b?.rewardSp > 0) parts.push(`+${b.rewardSp}谋略`);
        if (b?.buffSeconds > 0) parts.push(`${b.buffSeconds}s强化`);
        return parts.length ? `<span class="role-mastery-reward">${escapeHtml(parts.join(' · '))}</span>` : '';
      };
      const masteryHtml = mCfg
        ? `
          <div class="role-mastery-list">
            <div class="role-mastery-row lv-2">
              <div class="role-mastery-head">
                <span class="role-mastery-tag">Lv.2 ${escapeHtml(ROLE_MASTERY_TITLES?.[1] || '精锐')} (≥${mCfg.thresholds?.[0] ?? '-'})</span>
                ${renderRewardBadge(mCfg.bonuses?.[1])}
              </div>
              <span class="role-mastery-desc">${escapeHtml(mCfg.bonuses?.[1]?.summaryZh || '')}</span>
            </div>
            <div class="role-mastery-row lv-3">
              <div class="role-mastery-head">
                <span class="role-mastery-tag">Lv.3 ${escapeHtml(ROLE_MASTERY_TITLES?.[2] || '传奇')} (≥${mCfg.thresholds?.[1] ?? '-'})</span>
                ${renderRewardBadge(mCfg.bonuses?.[2])}
              </div>
              <span class="role-mastery-desc">${escapeHtml(mCfg.bonuses?.[2]?.summaryZh || '')}</span>
              ${mCfg.bonuses?.[2]?.capstoneZh ? `<span class="role-mastery-capstone">绝技：${escapeHtml(mCfg.bonuses[2].capstoneZh)}</span>` : ''}
            </div>
          </div>
        `
        : '';
      return `
        <div class="role-stat-card" style="--role-color:${meta.color}">
          <div class="role-stat-head">
            <span class="role-stat-icon">${ROLE_ICONS[roleId] || ''}</span>
            <div>
              <div class="role-stat-name">${escapeHtml(meta.nameZh)} · ${escapeHtml(meta.nameEn)}</div>
              <div class="role-stat-cost">${meta.populationCost} 人口 · ${meta.trainingTime}s 训练</div>
            </div>
          </div>
          <div class="role-stat-metrics">
            <span>HP ${meta.hp}</span>
            <span>${atkLabel}</span>
            <span>间隔 ${meta.attackInterval}s</span>
            <span>移速 ${meta.moveSpeed}</span>
            <span>射程 ${meta.range}</span>
          </div>
          <p class="role-stat-note">${escapeHtml(notes[roleId] || '')}</p>
          ${masteryHtml}
        </div>
      `;
    }).join('');
  }

  function getFilteredCommanders() {
    const q = state.query.trim().toLowerCase();
    return COMMANDERS.filter((c) => {
      if (state.faction !== 'all' && c.faction !== state.faction) return false;
      if (state.role !== 'all') {
        if (state.role === 'dynamic') {
          if (c.specialtyRole !== 'dynamic') return false;
        } else if (!getCommanderEffectiveRoles(c).includes(Number(state.role))) {
          return false;
        }
      }
      if (state.element !== 'all') {
        if (state.element === 'dynamic') {
          if (c.affinity.magicElement !== 'dynamic') return false;
        } else if (String(c.affinity.magicElement) !== state.element) {
          return false;
        }
      }
      if (!q) return true;
      const magicMeta = getMagicMeta(c);
      const haystack = [
        c.code,
        c.fullName,
        c.title,
        c.name,
        c.specialtyLabel,
        c.personality,
        c.bio,
        c.quote,
        c.colorName,
        c.emblem.name,
        c.mageFocus || '',
        ...Object.values(c.specialization),
        c.counterplay,
        magicMeta.nameZh,
        c.affinity.magicNote,
        ELEMENTAL_TERRAIN_META[c.startingTerrain]?.name || '',
        c.affinity.weaponName,
        c.affinity.weaponTag,
        c.affinity.weaponBonus,
        c.passiveSkill.name,
        c.passiveSkill.tag,
        c.passiveSkill.effect,
        c.commanderSkill.name,
        getEffectiveCooldownLabel(c),
        c.commanderSkill.effect,
        FRONT_CLASS_LABELS[getCommanderProfile(c)?.shieldClass] || '',
        CASTER_CLASS_LABELS[getCommanderProfile(c)?.mageClass] || '',
        ...getBalanceChips(c).map((chip) => chip.label),
        getCommanderDefaultFormation(c)?.nameZh || '',
        getCommanderDefaultFormation(c)?.nameEn || '',
        getCommanderDefaultFormation(c)?.desc || '',
        ...c.strategies.map((id) => STRATEGY_META[id]?.nameZh || ''),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  function renderFilters() {
    if (!els.factionFilters || !els.roleFilters) return;
    const factionBtns = [
      `<button type="button" class="filter-btn ${state.faction === 'all' ? 'is-active' : ''}" data-faction="all" style="--btn-color:#facc15">全部 (${COMMANDERS.length})</button>`,
      ...COMMANDER_FACTIONS.map((f) => {
        const count = COMMANDERS.filter((c) => c.faction === f.id).length;
        const active = state.faction === f.id ? 'is-active' : '';
        return `<button type="button" class="filter-btn ${active}" data-faction="${escapeHtml(f.id)}" style="--btn-color:${f.color}"><i class="filter-dot"></i>${escapeHtml(f.shortName)} (${count})</button>`;
      }),
    ];
    els.factionFilters.innerHTML = `<span class="filter-label">阵营</span>${factionBtns.join('')}`;

    const roleBtns = [
      `<button type="button" class="filter-btn ${state.role === 'all' ? 'is-active' : ''}" data-role="all" style="--btn-color:#facc15">全部兵种</button>`,
      ...ROLE_ORDER.map((r) => {
        const meta = ROLE_META[r];
        const active = state.role === String(r) ? 'is-active' : '';
        return `<button type="button" class="filter-btn ${active}" data-role="${r}" style="--btn-color:${meta.color}"><i class="filter-dot"></i>${escapeHtml(meta.nameZh)}</button>`;
      }),
      `<button type="button" class="filter-btn ${state.role === 'dynamic' ? 'is-active' : ''}" data-role="dynamic" style="--btn-color:#94a3b8"><i class="filter-dot"></i>动态</button>`,
    ];
    els.roleFilters.innerHTML = `<span class="filter-label">特化</span>${roleBtns.join('')}`;

    if (els.elementFilters) {
      const elBtns = [
        `<button type="button" class="filter-btn ${state.element === 'all' ? 'is-active' : ''}" data-element="all" style="--btn-color:#facc15">全部元素</button>`,
        ...MAGIC_ELEMENT_META.map((m) => {
          const active = state.element === String(m.id) ? 'is-active' : '';
          return `<button type="button" class="filter-btn ${active}" data-element="${m.id}" style="--btn-color:${m.color}"><i class="filter-dot"></i>${escapeHtml(m.shortZh)}魔法</button>`;
        }),
        `<button type="button" class="filter-btn ${state.element === 'dynamic' ? 'is-active' : ''}" data-element="dynamic" style="--btn-color:#94a3b8"><i class="filter-dot"></i>全系</button>`,
      ];
      els.elementFilters.innerHTML = `<span class="filter-label">元素</span>${elBtns.join('')}`;
    }
  }

  function renderGrid() {
    if (!els.grid) return;
    detachOwnedCards();
    const list = getFilteredCommanders();
    if (els.resultCount) els.resultCount.textContent = `显示 ${list.length} / ${COMMANDERS.length} 位统帅`;

    if (!list.length) {
      els.grid.innerHTML = `<div class="empty-state">没有找到符合条件的统帅，试试清空搜索词或切换筛选条件。</div>`;
      return;
    }

    const avatarRenderer = getAvatarRenderer();
    els.grid.innerHTML = list
      .map((c) => {
        const faction = getFactionById(c.faction);
        const magicMeta = getMagicMeta(c);
        const specIcon = getPrimaryRoleIcon(c);
        const stratChips = c.strategies
          .map((id) => {
            const meta = STRATEGY_META[id];
            if (!meta) return '';
            return `<span class="strategy-chip" title="${escapeHtml(meta.desc)}">${STRATEGY_ICONS[id] || ''}${escapeHtml(meta.nameZh)}</span>`;
          })
          .join('');
        const portraitHtml = avatarRenderer
          ? `<canvas class="avatar-3d-canvas" width="168" height="168" data-avatar-id="${escapeHtml(c.id)}" aria-label="${escapeHtml(c.fullName)} 3D形象"></canvas>`
          : renderCommanderAvatarSvg(c);
        const sideBadges = getSideBadgesHtml(c.id);

        return `
          <button type="button" class="commander-card" data-id="${escapeHtml(c.id)}" aria-haspopup="dialog" aria-controls="${escapeHtml(profileDialog?.id || 'commander-profile')}" style="--cmd-color:${c.color};--cmd-accent:${c.accent};--cmd-dark:${c.darkColor}">
            <div class="card-top">
              <div class="portrait-box">
                ${portraitHtml}
                <div class="emblem-badge" title="${escapeHtml(c.emblem.name)}">${renderCommanderEmblemSvg(c)}</div>
              </div>
              <div class="card-identity">
                <div class="card-meta-row">
                  <span class="cmd-code">#${escapeHtml(c.code)}</span>
                  <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;justify-content:flex-end">
                    ${sideBadges}
                    <span class="faction-tag">${escapeHtml(faction.shortName)}</span>
                  </div>
                </div>
                <h2 class="cmd-name">${escapeHtml(c.fullName)}</h2>
                <div class="cmd-title-sub">${escapeHtml(c.personality)}</div>
              </div>
            </div>

            <div class="badge-row">
              <span class="spec-pill">${specIcon}特化：${escapeHtml(c.specialtyLabel)}</span>
              ${getCommanderDefaultFormation(c) ? `<span class="color-pill">阵法：${escapeHtml(getCommanderDefaultFormation(c).nameZh)}</span>` : ''}
              <span class="color-pill"><i class="color-swatch"></i>${escapeHtml(c.colorName)}</span>
              <span class="color-pill">徽章：${escapeHtml(c.emblem.name)}</span>
            </div>

            <div class="affinity-strip" style="--el-color:${magicMeta.color}">
              <span class="element-pill"><i class="legend-dot" style="background:${magicMeta.color}"></i>${escapeHtml(magicMeta.nameZh)}</span>
              ${renderClassPills(c)}
              <span class="weapon-pill">${escapeHtml(c.affinity.weaponTag)} · ${escapeHtml(c.affinity.weaponName)}</span>
            </div>

            <p class="card-quote">${escapeHtml(c.quote)}</p>
            <p class="card-bio">${escapeHtml(c.bio)}</p>

            ${renderRoleWeightsBar(c)}
            ${renderBalanceChips(c)}
            <div class="card-specialization">
              <div class="specialization-lead">核心特化 · ${escapeHtml(c.specialization.core)}</div>
              <p class="specialization-plan">${escapeHtml(c.specialization.plan)}</p>
            </div>

            <div class="skills-stack">
              <div class="skill-box is-passive">
                <div class="skill-head">
                  <span class="skill-name"><span class="skill-kind-badge">被动</span>【${escapeHtml(c.passiveSkill.name)}】</span>
                  <span class="skill-type">${escapeHtml(c.passiveSkill.tag)}</span>
                </div>
                <p class="skill-effect">${escapeHtml(c.passiveSkill.effect)}</p>
              </div>
              <div class="skill-box is-ultimate">
                <div class="skill-head">
                  <span class="skill-name"><span class="skill-kind-badge">统帅技</span>【${escapeHtml(c.commanderSkill.name)}】</span>
                  <span class="skill-type">${escapeHtml(getEffectiveCooldownLabel(c))}</span>
                </div>
                <p class="skill-effect">${escapeHtml(c.commanderSkill.effect)}</p>
              </div>
            </div>

            <div class="card-footer">
              <div class="strategy-chips">${stratChips}${c.dynamicStrategies ? '<span class="strategy-chip">动态反制</span>' : ''}</div>
              <span class="detail-hint">查看档案 →</span>
            </div>
          </button>
        `;
      })
      .join('');

    if (avatarRenderer) {
      const byId = new Map(list.map((c) => [c.id, c]));
      let attached = false;
      els.grid.querySelectorAll('.avatar-3d-canvas').forEach((canvas) => {
        const commander = byId.get(canvas.dataset.avatarId);
        if (commander && avatarRenderer.attachCardCanvas(canvas, commander)) {
          ownedCanvases.add(canvas);
          attached = true;
        }
      });
      if (attached) avatarRenderer.start(getAvatarStartOptions?.() || {});
    }
  }

  function renderProfileNav(activeId) {
    if (!isModal || !els.profileNav) return;
    const sides = getActiveSidesSafe();
    const parts = ['<span>统帅档案</span>'];
    if (sides) {
      if (sides.leftId) {
        const leftName = sides.leftName || COMMANDERS.find((x) => x.id === sides.leftId)?.name || '左席';
        parts.push(`<button type="button" class="profile-nav-btn is-left ${activeId === sides.leftId ? 'is-active' : ''}" data-profile-jump="${escapeHtml(sides.leftId)}">蓝方 · ${escapeHtml(leftName)}</button>`);
      }
      if (sides.rightId) {
        const rightName = sides.rightName || COMMANDERS.find((x) => x.id === sides.rightId)?.name || '右席';
        parts.push(`<button type="button" class="profile-nav-btn is-right ${activeId === sides.rightId ? 'is-active' : ''}" data-profile-jump="${escapeHtml(sides.rightId)}">红方 · ${escapeHtml(rightName)}</button>`);
      }
    }
    parts.push(`<button type="button" class="profile-nav-btn" data-profile-open-grid>全部 ${COMMANDERS.length} 帅图鉴</button>`);
    els.profileNav.innerHTML = parts.join('');
  }

  function renderProfileActions(c) {
    if (!isModal) {
      return `<a class="codex-back-btn" href="./index.html?commander=${encodeURIComponent(c.id)}" style="margin-top:8px;display:inline-flex;align-items:center;gap:6px;">⚔ 使用此统帅开战</a>`;
    }
    const sides = getActiveSidesSafe();
    const isLeft = sides?.leftId === c.id;
    const isRight = sides?.rightId === c.id;
    const titleMode = Boolean(isTitleOpen?.());
    const startLabel = titleMode ? '⚔ 选为左席并开战' : '⚔ 以此统帅重开本局';
    return `
      <div class="profile-actions-row">
        <button type="button" class="profile-action-btn is-primary" data-profile-start="${escapeHtml(c.id)}">${startLabel}</button>
        <button type="button" class="profile-action-btn is-left" data-profile-side="0" data-profile-cmd="${escapeHtml(c.id)}" ${isLeft ? 'disabled' : ''}>${isLeft ? '当前 1P 左席' : '设为 1P 左席'}</button>
        <button type="button" class="profile-action-btn is-right" data-profile-side="1" data-profile-cmd="${escapeHtml(c.id)}" ${isRight ? 'disabled' : ''}>${isRight ? '当前 2P 右席' : '设为 2P 右席'}</button>
      </div>
    `;
  }

  function fitLandscapeProfile() {
    if (!profileDialog?.open || !window.matchMedia('(orientation: landscape)').matches) return;

    const availableWidth = window.innerWidth - 24;
    const availableHeight = window.innerHeight - 24;
    const width = Math.max(960, Math.min(1240, availableWidth));
    profileDialog.style.setProperty('--profile-width', `${width}px`);
    const scale = Math.min(1, availableWidth / width, availableHeight / Math.max(1, profileDialog.offsetHeight));
    profileDialog.style.setProperty('--profile-scale', scale);
  }

  function renderProfileContent(c) {
    const faction = getFactionById(c.faction);
    const avatarRenderer = getAvatarRenderer();

    profileDialog.style.setProperty('--cmd-color', c.color);
    profileDialog.style.setProperty('--cmd-accent', c.accent);
    profileDialog.style.setProperty('--cmd-dark', c.darkColor);

    renderProfileNav(c.id);

    const specIcon = getPrimaryRoleIcon(c);
    const statRows = STAT_LABELS.map(([key, label]) => {
      const val = c.stats[key] ?? 0;
      return `
        <div class="stat-row">
          <span>${label}</span>
          <div class="stat-track"><div class="stat-fill" style="width:${val}%"></div></div>
          <span class="stat-num">${val}</span>
        </div>
      `;
    }).join('');

    const stratItems = c.strategies
      .map((id) => {
        const meta = STRATEGY_META[id];
        if (!meta) return '';
        return `
          <div class="modal-strategy-item">
            <div class="modal-strategy-icon">${STRATEGY_ICONS[id] || ''}</div>
            <div>
              <div class="modal-strategy-name">${escapeHtml(meta.nameZh)} · ${meta.cost} 人口</div>
              <div class="modal-strategy-desc">${escapeHtml(meta.desc)}</div>
            </div>
          </div>
        `;
      })
      .join('');

    els.profileLayout.innerHTML = `
      <div class="profile-column">
        <div class="modal-hero">
          <div class="modal-visuals">
            ${avatarRenderer
              ? `<div class="modal-avatar is-3d"><canvas class="modal-avatar-canvas" data-codex-modal-canvas width="336" height="336" aria-label="${escapeHtml(c.fullName)} 3D可旋转形象"></canvas><span class="modal-drag-hint">拖动旋转 3D</span></div>`
              : `<div class="modal-avatar">${renderCommanderAvatarSvg(c)}</div>`}
            <div class="modal-emblem-card">
              <div class="modal-emblem">${renderCommanderEmblemSvg(c)}</div>
            </div>
          </div>
          <div class="modal-hero-info">
            <span class="faction-tag">${escapeHtml(faction.name)}</span>
            ${getSideBadgesHtml(c.id)}
            <h2 class="modal-name">${escapeHtml(c.fullName)}</h2>
            <div class="badge-row">
              <span class="spec-pill">${specIcon}特化：${escapeHtml(c.specialtyLabel)}</span>
              <span class="color-pill"><i class="color-swatch"></i>${escapeHtml(c.colorName)}</span>
              ${renderClassPills(c)}
            </div>
            <div class="palette-row">
              <span class="palette-swatch"><i style="background:${c.color}"></i>${escapeHtml(c.color)}</span>
              <span class="palette-swatch"><i style="background:${c.accent}"></i>${escapeHtml(c.accent)}</span>
              <span class="palette-swatch"><i style="background:${c.darkColor}"></i>${escapeHtml(c.darkColor)}</span>
            </div>
            <p class="modal-quote">${escapeHtml(c.quote)}</p>
            ${renderProfileActions(c)}
          </div>
        </div>

        <div class="modal-panel">
          <h3 class="panel-heading">人物档案与性格</h3>
          <p class="panel-text"><strong>性格人设：</strong>${escapeHtml(c.personality)}</p>
          <p class="panel-text">${escapeHtml(c.bio)}</p>
          <div class="param-kv">
            <div class="kv-item">
              <div class="kv-label">战术流派</div>
              <div class="kv-value">${escapeHtml(c.doctrineLabel)}</div>
            </div>
            <div class="kv-item">
              <div class="kv-label">默认姿态</div>
              <div class="kv-value">${escapeHtml(c.postureLabel)}</div>
            </div>
            <div class="kv-item">
              <div class="kv-label">专属徽章</div>
              <div class="kv-value">${escapeHtml(c.emblem.name)}</div>
            </div>
          </div>
          ${renderRoleWeightsBar(c)}
          <div class="modal-affinity-grid" style="--el-color:${getMagicMeta(c).color}">
            <div class="affinity-card">
              <div class="affinity-label"><i class="legend-dot" style="background:${getMagicMeta(c).color}"></i>偏爱魔法 · ${escapeHtml(getMagicMeta(c).nameZh)}（${escapeHtml(getMagicMeta(c).effectZh)}）</div>
              <div class="affinity-text">${escapeHtml(c.affinity.magicNote)}</div>
            </div>
            ${c.startingTerrain === undefined ? '' : `<div class="affinity-card">
              <div class="affinity-label">开局地形 · ${escapeHtml(ELEMENTAL_TERRAIN_META[c.startingTerrain].name)}</div>
              <div class="affinity-text">${escapeHtml(ELEMENTAL_TERRAIN_META[c.startingTerrain].effect)}</div>
            </div>`}
            <div class="affinity-card">
              <div class="affinity-label">武器特化 · ${escapeHtml(c.affinity.weaponName)} <span class="weapon-tag-mini">${escapeHtml(c.affinity.weaponTag)}</span></div>
              <div class="affinity-text">${escapeHtml(c.affinity.weaponBonus)}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="profile-column">
        ${renderProfileSpecialization(c.specialization)}

        ${(() => {
          const chips = getBalanceChips(c);
          const profile = getCommanderProfile(c);
          if (!profile && !chips.length) return '';
          return `
            <div class="modal-panel">
              <h3 class="panel-heading">现行平衡参数（v8 · 7兵种）</h3>
              <div class="modal-balance-classes">${renderClassPills(c)}</div>
              ${chips.length ? `<div class="balance-chips">${chips
                .map((chip) => `<span class="balance-chip is-${chip.tone}">${escapeHtml(chip.label)}</span>`)
                .join('')}</div>` : '<p class="panel-text">各项数值采用 v8 基准倍率。</p>'}
            </div>
          `;
        })()}

        <div class="modal-panel">
          <h3 class="panel-heading">被动技能 & 统帅技能</h3>
          <div class="modal-skill-card is-passive">
            <div class="skill-head">
              <span class="skill-name"><span class="skill-kind-badge">被动技能</span>【${escapeHtml(c.passiveSkill.name)}】</span>
              <span class="skill-type">${escapeHtml(c.passiveSkill.tag)}</span>
            </div>
            <p class="panel-text">${escapeHtml(c.passiveSkill.effect)}</p>
          </div>
          <div class="modal-skill-card is-ultimate">
            <div class="skill-head">
              <span class="skill-name"><span class="skill-kind-badge">统帅技能</span>【${escapeHtml(c.commanderSkill.name)}】</span>
              <span class="skill-type">${escapeHtml(getEffectiveCooldownLabel(c))}</span>
            </div>
            <p class="panel-text">${escapeHtml(c.commanderSkill.effect)}</p>
          </div>
          ${getCommanderDefaultFormation(c) ? `
          <div class="modal-skill-card is-formation">
            <div class="skill-head">
              <span class="skill-name"><span class="skill-kind-badge">专属阵法</span>【${escapeHtml(getCommanderDefaultFormation(c).nameZh)}】</span>
              <span class="skill-type">${escapeHtml(getCommanderDefaultFormation(c).nameEn || '')}</span>
            </div>
            <p class="panel-text">${escapeHtml(getCommanderDefaultFormation(c).desc)}${c.id === 'zero' ? '（零可根据侦测到的敌军主力兵种动态切换 6 种克制阵法。）' : ''}</p>
          </div>` : ''}
        </div>
      </div>

      <div class="profile-column">
        <div class="counter-note">
          <h3>克制思路</h3>
          <p>${escapeHtml(c.counterplay)}</p>
        </div>
        <div class="modal-panel">
          <h3 class="panel-heading">五维战术评估</h3>
          ${statRows}
        </div>
        <div class="modal-panel">
          <h3 class="panel-heading">招牌策略组合</h3>
          <div class="modal-strategy-list">
            ${stratItems}
            ${c.dynamicStrategies ? '<div class="modal-strategy-item"><div class="modal-strategy-name">动态反制</div><div class="modal-strategy-desc">会依据玩家当前兵种与策略池实时切换反制策略。</div></div>' : ''}
          </div>
        </div>
      </div>
    `;
  }

  function openProfile(commanderId) {
    const c = COMMANDERS.find((commander) => commander.id === commanderId);
    if (!c || !profileDialog || !els.profileLayout) return;

    const avatarRenderer = getAvatarRenderer();
    if (profileDialog.open) {
      avatarRenderer?.detachModalCanvas();
    }

    currentProfileId = c.id;
    renderProfileContent(c);

    if (!profileDialog.open) {
      profileDialog.showModal();
    }
    fitLandscapeProfile();
    profileDialog.scrollTop = 0;

    if (avatarRenderer) {
      const modalCanvas = els.profileLayout.querySelector('[data-codex-modal-canvas]');
      if (modalCanvas) {
        avatarRenderer.attachModalCanvas(modalCanvas, c);
        avatarRenderer.start(getAvatarStartOptions?.() || {});
      }
    }

    if (syncHash && location.hash !== `#${c.id}`) {
      history.replaceState(null, '', `#${c.id}`);
    }
    onStateChange?.();
  }

  function closeProfile() {
    currentProfileId = null;
    if (profileDialog?.open) profileDialog.close();
    getAvatarRenderer()?.detachModalCanvas();
    els.profileLayout?.replaceChildren();
    if (els.profileNotice) els.profileNotice.classList.add('hidden');
    if (syncHash && location.hash) {
      history.replaceState(null, '', location.pathname + location.search);
    }
    onStateChange?.();
  }

  function openGrid() {
    if (!isModal || !gridDialog) return;
    if (profileDialog?.open) closeProfile();
    renderRolesOverview();
    renderFilters();
    renderGrid();
    if (!gridDialog.open) {
      gridDialog.showModal();
    }
    onStateChange?.();
  }

  function closeGrid() {
    if (!isModal || !gridDialog) return;
    if (gridDialog.open) gridDialog.close();
    detachOwnedCards();
    els.grid?.replaceChildren();
    if (els.gridNotice) els.gridNotice.classList.add('hidden');
    onStateChange?.();
  }

  function closeAll() {
    if (profileDialog?.open) closeProfile();
    if (gridDialog?.open) closeGrid();
  }

  function isOpen() {
    return Boolean(profileDialog?.open || gridDialog?.open);
  }

  function refreshActiveSides() {
    if (!isModal) return;
    if (gridDialog?.open) {
      renderGrid();
    }
    if (profileDialog?.open && currentProfileId) {
      const c = COMMANDERS.find((cmd) => cmd.id === currentProfileId);
      if (c) {
        const avatarRenderer = getAvatarRenderer();
        avatarRenderer?.detachModalCanvas();
        renderProfileContent(c);
        fitLandscapeProfile();
        if (avatarRenderer) {
          const modalCanvas = els.profileLayout.querySelector('[data-codex-modal-canvas]');
          if (modalCanvas) {
            avatarRenderer.attachModalCanvas(modalCanvas, c);
            avatarRenderer.start(getAvatarStartOptions?.() || {});
          }
        }
      }
    }
  }

  function bindEvents() {
    const profileResize = new ResizeObserver(fitLandscapeProfile);
    if (els.profileLayout) profileResize.observe(els.profileLayout);
    window.addEventListener('resize', fitLandscapeProfile);

    els.factionFilters?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-faction]');
      if (!btn) return;
      state.faction = btn.dataset.faction;
      renderFilters();
      renderGrid();
    });

    els.roleFilters?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-role]');
      if (!btn) return;
      state.role = btn.dataset.role;
      renderFilters();
      renderGrid();
    });

    els.elementFilters?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-element]');
      if (!btn) return;
      state.element = btn.dataset.element;
      renderFilters();
      renderGrid();
    });

    els.searchInput?.addEventListener('input', (e) => {
      state.query = e.target.value;
      renderGrid();
    });

    els.grid?.addEventListener('click', (e) => {
      const card = e.target.closest('.commander-card');
      if (card) openProfile(card.dataset.id);
    });

    els.gridClose?.addEventListener('click', closeGrid);
    gridDialog?.addEventListener('click', (e) => {
      if (e.target === gridDialog) closeGrid();
    });
    gridDialog?.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeGrid();
    });

    els.profileClose?.addEventListener('click', closeProfile);
    profileDialog?.addEventListener('click', (e) => {
      if (e.target === profileDialog) closeProfile();
    });
    profileDialog?.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeProfile();
    });

    if (isModal) {
      els.profileNav?.addEventListener('click', (e) => {
        const jumpBtn = e.target.closest('[data-profile-jump]');
        if (jumpBtn) {
          openProfile(jumpBtn.dataset.profileJump);
          return;
        }
        if (e.target.closest('[data-profile-open-grid]')) {
          if (gridDialog?.open) {
            closeProfile();
          } else {
            openGrid();
          }
        }
      });

      els.profileLayout?.addEventListener('click', (e) => {
        const startBtn = e.target.closest('[data-profile-start]');
        if (startBtn) {
          onStartWithCommander?.(startBtn.dataset.profileStart);
          return;
        }
        const sideBtn = e.target.closest('[data-profile-side]');
        if (sideBtn) {
          const side = Number(sideBtn.dataset.profileSide);
          const id = sideBtn.dataset.profileCmd;
          const cmd = COMMANDERS.find((x) => x.id === id);
          const ok = onSelectSide?.(id, side);
          if (ok !== false) {
            refreshActiveSides();
            if (cmd) showInlineNotice(`已将「${cmd.fullName}」设为${side === 0 ? ' 1P 左席' : ' 2P 右席'}统帅`);
          }
        }
      });
    }
  }

  if (!isModal) {
    renderRolesOverview();
    renderFilters();
    renderGrid();
  }
  bindEvents();

  return {
    openGrid,
    openProfile,
    closeProfile,
    closeGrid,
    closeAll,
    isOpen,
    refreshActiveSides,
    showInlineNotice,
  };
}
