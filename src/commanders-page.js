import { ROLE_META, STRATEGY_META, MAGIC_ELEMENT_META, ELEMENTAL_TERRAIN_META, Role } from './constants.js';
import { ROLE_ICONS, STRATEGY_ICONS } from './icons.js';
import {
  COMMANDER_FACTIONS,
  COMMANDERS,
  getFactionById,
  renderCommanderAvatarSvg,
  renderCommanderEmblemSvg,
} from './commanders.js';
import { CommanderAvatarRenderer3D } from './commander-avatars3d.js';
import { COMMANDER_AI_PROFILES, HISTORICAL_FORMATIONS } from './commander-ai.js';
import { REWORK_V8_SHOWCASE } from './balance-rules.js';
import { COMMANDER_SPECS } from './commander-runtime.js';

function getCommanderDefaultFormation(c) {
  const fId = COMMANDER_AI_PROFILES[c?.id]?.formation;
  return fId ? HISTORICAL_FORMATIONS[fId] || null : null;
}

let avatarRenderer = null;
try {
  avatarRenderer = new CommanderAvatarRenderer3D();
  avatarRenderer.start();
} catch (err) {
  console.warn('3D commander avatars unavailable, falling back to pixel SVG:', err);
  avatarRenderer = null;
}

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

const STAT_LABELS = [
  ['offense', '进攻'],
  ['defense', '防御'],
  ['tempo', '节奏'],
  ['control', '控场'],
  ['chaos', '变数'],
];

const state = {
  faction: 'all',
  role: 'all',
  element: 'all',
  query: '',
};

const els = {
  rolesOverviewGrid: document.getElementById('roles-overview-grid'),
  factionFilters: document.getElementById('faction-filters'),
  roleFilters: document.getElementById('role-filters'),
  elementFilters: document.getElementById('element-filters'),
  searchInput: document.getElementById('search-input'),
  resultCount: document.getElementById('result-count'),
  grid: document.getElementById('commanders-grid'),
  profile: document.getElementById('commander-profile'),
  profileLayout: document.getElementById('profile-layout'),
  profileClose: document.getElementById('profile-close'),
};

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
      </div>
    `;
  }).join('');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getMagicMeta(commander) {
  if (commander.affinity.magicElement === 'dynamic') {
    return { nameZh: '全系动态', shortZh: '全', effectZh: '克制切换', color: '#94a3b8' };
  }
  return MAGIC_ELEMENT_META[commander.affinity.magicElement] || MAGIC_ELEMENT_META[0];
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

  const headerRight = commander.dynamicRoles ? '动态克制（v8 基准均衡）' : `v8 现行配比 · ${escapeHtml(commander.doctrineLabel)} · ${escapeHtml(commander.postureLabel)}`;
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

function renderFilters() {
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

function renderMageFocusPill(commander) {
  if (!commander.mageFocus) return '';
  const cls = commander.mageFocus === '回复系'
    ? 'is-heal'
    : commander.mageFocus === '防御系'
      ? 'is-def'
      : commander.mageFocus === '攻击系'
        ? 'is-atk'
        : 'is-adapt';
  return `<span class="mage-focus-pill ${cls}">法师：${escapeHtml(commander.mageFocus)}</span>`;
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

function renderGrid() {
  avatarRenderer?.detachAllCards();
  const list = getFilteredCommanders();
  els.resultCount.textContent = `显示 ${list.length} / ${COMMANDERS.length} 位统帅`;

  if (!list.length) {
    els.grid.innerHTML = `<div class="empty-state">没有找到符合条件的统帅，试试清空搜索词或切换筛选条件。</div>`;
    return;
  }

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

      return `
        <button type="button" class="commander-card" data-id="${escapeHtml(c.id)}" aria-haspopup="dialog" aria-controls="commander-profile" style="--cmd-color:${c.color};--cmd-accent:${c.accent};--cmd-dark:${c.darkColor}">
          <div class="card-top">
            <div class="portrait-box">
              ${portraitHtml}
              <div class="emblem-badge" title="${escapeHtml(c.emblem.name)}">${renderCommanderEmblemSvg(c)}</div>
            </div>
            <div class="card-identity">
              <div class="card-meta-row">
                <span class="cmd-code">#${escapeHtml(c.code)}</span>
                <span class="faction-tag">${escapeHtml(faction.shortName)}</span>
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
    els.grid.querySelectorAll('.avatar-3d-canvas').forEach((canvas) => {
      const commander = byId.get(canvas.dataset.avatarId);
      if (commander) avatarRenderer.attachCardCanvas(canvas, commander);
    });
  }
}

function fitLandscapeProfile() {
  if (!els.profile.open || !window.matchMedia('(orientation: landscape)').matches) return;

  const availableWidth = window.innerWidth - 24;
  const availableHeight = window.innerHeight - 24;
  // Keep three readable columns at their natural size before fitting short screens.
  const width = Math.max(960, Math.min(1240, availableWidth));
  els.profile.style.setProperty('--profile-width', `${width}px`);
  const scale = Math.min(1, availableWidth / width, availableHeight / els.profile.offsetHeight);
  els.profile.style.setProperty('--profile-scale', scale);
}

function openProfile(commanderId) {
  const c = COMMANDERS.find((commander) => commander.id === commanderId);
  if (!c || els.profile.open) return;
  const faction = getFactionById(c.faction);

  els.profile.style.setProperty('--cmd-color', c.color);
  els.profile.style.setProperty('--cmd-accent', c.accent);
  els.profile.style.setProperty('--cmd-dark', c.darkColor);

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
            ? `<div class="modal-avatar is-3d"><canvas id="modal-avatar-canvas" class="modal-avatar-canvas" width="336" height="336" aria-label="${escapeHtml(c.fullName)} 3D可旋转形象"></canvas><span class="modal-drag-hint">拖动旋转 3D</span></div>`
            : `<div class="modal-avatar">${renderCommanderAvatarSvg(c)}</div>`}
          <div class="modal-emblem-card">
            <div class="modal-emblem">${renderCommanderEmblemSvg(c)}</div>
          </div>
        </div>
        <div class="modal-hero-info">
          <span class="faction-tag">${escapeHtml(faction.name)}</span>
          <h2 id="profile-name" class="modal-name">${escapeHtml(c.fullName)}</h2>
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
          <a class="codex-back-btn" href="./index.html?commander=${encodeURIComponent(c.id)}" style="margin-top:8px;display:inline-flex;align-items:center;gap:6px;">⚔ 使用此统帅开战</a>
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

  els.profile.showModal();
  fitLandscapeProfile();
  els.profile.scrollTop = 0;
  if (avatarRenderer) {
    const modalCanvas = document.getElementById('modal-avatar-canvas');
    if (modalCanvas) avatarRenderer.attachModalCanvas(modalCanvas, c);
  }
  if (location.hash !== `#${c.id}`) {
    history.replaceState(null, '', `#${c.id}`);
  }
}

function closeProfile() {
  if (els.profile.open) els.profile.close();
  avatarRenderer?.detachModalCanvas();
  els.profileLayout.replaceChildren();
  if (location.hash) {
    history.replaceState(null, '', location.pathname + location.search);
  }
}

function bindEvents() {
  const profileResize = new ResizeObserver(fitLandscapeProfile);
  profileResize.observe(els.profileLayout);
  window.addEventListener('resize', fitLandscapeProfile);

  els.factionFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-faction]');
    if (!btn) return;
    state.faction = btn.dataset.faction;
    renderFilters();
    renderGrid();
  });

  els.roleFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-role]');
    if (!btn) return;
    state.role = btn.dataset.role;
    renderFilters();
    renderGrid();
  });

  if (els.elementFilters) {
    els.elementFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-element]');
      if (!btn) return;
      state.element = btn.dataset.element;
      renderFilters();
      renderGrid();
    });
  }

  els.searchInput.addEventListener('input', (e) => {
    state.query = e.target.value;
    renderGrid();
  });

  els.grid.addEventListener('click', (e) => {
    const card = e.target.closest('.commander-card');
    if (card) openProfile(card.dataset.id);
  });

  els.profileClose.addEventListener('click', closeProfile);
  els.profile.addEventListener('click', (e) => {
    if (e.target === els.profile) closeProfile();
  });
  els.profile.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeProfile();
  });
}

renderRolesOverview();
renderFilters();
renderGrid();
bindEvents();

openProfile(location.hash.slice(1));
