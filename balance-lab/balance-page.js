import {
  SUITE_DEFS,
  ROLE_KEYS,
  METRIC_ROLE_KEYS,
  ROLE_ZH,
  getRoleLabel,
  WEATHER_ZH,
  TERRAIN_ZH,
  COMMANDER_ZH,
  formatDisplayKey,
  buildConfigSnapshot,
  buildTasksForSuites,
} from './suites.js';
import { BROKK_V8_MODES, NEXT_ROUND_MODES, COUNTERPLAY_MODES } from './rework-config.js';

const STATUS_ZH = {
  running: '运行中',
  paused: '已暂停',
  completed: '已完成',
};

function fmtStatus(s) {
  return STATUS_ZH[s] || s || '-';
}

const API = './api.php';
const autoPage = Boolean(document.getElementById('auto-run-list'));
const autoPlanParam = autoPage ? new URLSearchParams(location.search).get('plan') : null;
const counterplayPage = autoPlanParam === 'counterplay';
const heroDescentPage = autoPlanParam === 'hero_descent';
const LS_CLIENT_ID = heroDescentPage ? 'bl_hero_descent_client_id' : counterplayPage ? 'bl_counterplay_client_id' : autoPage ? 'bl_auto_client_id' : 'bl_client_id';
const LS_PENDING = heroDescentPage ? 'bl_hero_descent_pending_submissions' : counterplayPage ? 'bl_counterplay_pending_submissions' : autoPage ? 'bl_auto_pending_submissions' : 'bl_pending_submissions';
const LS_AUTO_QUEUE = heroDescentPage ? 'bl_hero_descent_queue' : counterplayPage ? 'bl_counterplay_queue' : 'bl_auto_queue';
const autoPlan = heroDescentPage ? [
  {
    label: '对照 · 关闭统帅亲征',
    options: {
      rulesMode: 'rework_v6', focusCommander: '', commanderRounds: 4,
      bossMode: 'auto', pairedCommanderRounds: true, recordFormationOrders: false,
      targetedCommanderSchedule: false, counterplaySchedule: false,
      heroDescentEnabled: false,
    },
  },
  {
    label: '实验 · 开启统帅亲征（24 统帅全测）',
    options: {
      rulesMode: 'rework_v6', focusCommander: '', commanderRounds: 4,
      bossMode: 'auto', pairedCommanderRounds: true, recordFormationOrders: false,
      targetedCommanderSchedule: false, counterplaySchedule: false,
      heroDescentEnabled: true,
    },
  },
] : (counterplayPage ? [
  { id: 'rework_v8_formation', label: 'A/A · 对照一', targeted: true },
  { id: 'rework_v8_formation', label: 'A/A · 对照二', targeted: true },
  ...COUNTERPLAY_MODES.map(({ id, label }) => ({ id, label, targeted: true })),
] : [
  { id: 'rework_v8_showcase', label: '阵法对照' },
  { id: 'rework_v8_formation', label: '阵法实验' },
  ...NEXT_ROUND_MODES.map(({ id, label }) => ({ id, label, targeted: true })),
]).map(({ id, label, targeted = false }) => ({
  label,
  options: {
    rulesMode: id, focusCommander: targeted ? '' : 'brokk', commanderRounds: 18,
    bossMode: 'auto', pairedCommanderRounds: true, recordFormationOrders: true,
    targetedCommanderSchedule: targeted, counterplaySchedule: counterplayPage,
  },
}));
const autoSuites = ['commander_rr'];
let autoQueue = null;
let autoBusy = false;
let releaseAutoQueue;

const state = {
  clientId: getOrCreateClientId(),
  meta: null,
  runs: [],
  activeRun: null,
  isRunning: false,
  isPaused: false,
  workers: [],
  workerCount: Math.max(1, Math.min(12, (navigator.hardwareConcurrency || 4) - 1)),
  workerStatus: [],
  inFlight: new Map(), // task_index -> workerIdx
  localQueue: [], // claimed tasks waiting for worker
  pendingBuffer: loadPendingBuffer(), // results waiting for server submit
  flushing: false,
  claiming: false,
  retryDelayMs: 2000,
  retryTimer: null,
  startedAt: 0,
  sessionDone: 0,
  selectedSummaryRunId: null,
  currentSummary: null,
};

function getOrCreateClientId() {
  try {
    let id = localStorage.getItem(LS_CLIENT_ID);
    if (!id) {
      id = `cli_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      localStorage.setItem(LS_CLIENT_ID, id);
    }
    return id;
  } catch {
    return `cli_${Math.random().toString(36).slice(2, 9)}`;
  }
}

function loadPendingBuffer() {
  try {
    const raw = localStorage.getItem(LS_PENDING);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function savePendingBuffer() {
  try {
    localStorage.setItem(LS_PENDING, JSON.stringify(state.pendingBuffer));
  } catch {
    // Ignore storage quota errors
  }
}

function $(id) {
  return document.getElementById(id);
}

function log(msg) {
  const box = $('log-box');
  if (!box) return;
  const ts = new Date().toLocaleTimeString();
  const line = document.createElement('div');
  line.textContent = `[${ts}] ${msg}`;
  box.appendChild(line);
  while (box.children.length > 60) box.removeChild(box.firstChild);
  box.scrollTop = box.scrollHeight;
}

function setNetStatus(text, kind = 'ok') {
  const el = $('net-pill-text');
  const dot = $('net-dot');
  if (el) el.textContent = text;
  if (dot) {
    dot.className = 'dot' + (kind === 'warn' ? ' warn' : kind === 'danger' ? ' danger' : kind === 'idle' ? ' idle' : '');
  }
}

function formatDuration(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '--';
  const s = Math.round(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}m ${String(r).padStart(2, '0')}s` : `${r}s`;
}

function fmtPct(v, digits = 1) {
  if (!Number.isFinite(v)) return '--';
  return `${(v * 100).toFixed(digits)}%`;
}

function fmtSignedPct(v, digits = 1) {
  if (!Number.isFinite(v)) return '--';
  const p = (v * 100).toFixed(digits);
  return `${v >= 0 ? '+' : ''}${p}%`;
}

async function apiGet(action, params = {}) {
  const qs = new URLSearchParams({ action, ...params }).toString();
  const res = await fetch(`${API}?${qs}`, { cache: 'no-store' });
  const json = await res.json();
  if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
  return json;
}

async function apiPost(action, body = {}) {
  const res = await fetch(`${API}?action=${encodeURIComponent(action)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
  return json;
}

function renderSuiteCheckboxes() {
  const wrap = $('suite-list');
  wrap.innerHTML = '';
  for (const s of SUITE_DEFS) {
    const label = document.createElement('label');
    label.className = 'suite-item';
    label.innerHTML = `
      <input type="checkbox" name="suite" value="${s.id}" ${s.defaultChecked ? 'checked' : ''} />
      <div>
        <div class="name">${s.name}</div>
        <div class="desc">${s.desc}</div>
      </div>
    `;
    wrap.appendChild(label);
  }
}

function getSelectedSuites() {
  return [...document.querySelectorAll('input[name="suite"]:checked')].map((el) => el.value);
}

function renderRunProgress() {
  if (autoPage) {
    renderAutoProgress();
    return;
  }
  const run = state.activeRun;
  const total = run?.total_tasks || 0;
  const done = run?.completed_tasks || 0;
  const pct = total > 0 ? Math.min(100, (done / total) * 100) : 0;

  $('progress-text').textContent = run
    ? `${run.id} · ${done} / ${total} (${pct.toFixed(1)}%) · 状态: ${fmtStatus(run.status)}`
    : '尚未开始';
  $('progress-fill').style.width = `${pct}%`;

  const bySuite = run?.by_suite || {};
  const bars = $('suite-bars');
  bars.innerHTML = '';

  const addBar = (label, doneCount, totalCount, indent = false) => {
    const spct = totalCount > 0 ? (doneCount / totalCount) * 100 : 0;
    const row = document.createElement('div');
    row.className = 'sbar-row';
    row.innerHTML = `
      <div style="${indent ? 'padding-left:14px;color:var(--muted);' : ''}">${label}</div>
      <div class="sbar-track"><div class="sbar-fill" style="width:${spct.toFixed(1)}%"></div></div>
      <div class="mono" style="text-align:right">${doneCount}/${totalCount}</div>
    `;
    bars.appendChild(row);
  };

  for (const s of SUITE_DEFS) {
    if (s.id === 'commander_rr') continue;
    const st = bySuite[s.id];
    if (!st) continue;
    addBar(s.name.split('·')[1]?.trim() || s.id, st.done, st.total);
  }

  // Commander round-robin: show legacy single bar OR total + per-round split bars
  const roundEntries = Object.keys(bySuite)
    .filter((k) => /^commander_rr_r\d+$/.test(k))
    .sort((a, b) => Number(a.replace('commander_rr_r', '')) - Number(b.replace('commander_rr_r', '')));

  if (roundEntries.length > 0) {
    let sumDone = 0;
    let sumTotal = 0;
    for (const k of roundEntries) {
      sumDone += bySuite[k].done || 0;
      sumTotal += bySuite[k].total || 0;
    }
    addBar('统帅双循环（总计）', sumDone, sumTotal);
    for (const k of roundEntries) {
      const rNum = k.replace('commander_rr_r', '');
      addBar(`└ 第 ${rNum} 轮`, bySuite[k].done, bySuite[k].total, true);
    }
  } else if (bySuite.commander_rr) {
    addBar('统帅完整双循环', bySuite.commander_rr.done, bySuite.commander_rr.total);
  }

  const elapsed = state.startedAt > 0 ? (Date.now() - state.startedAt) / 1000 : 0;
  const rate = elapsed > 1 ? state.sessionDone / elapsed : 0;
  const remain = total - done;
  const eta = rate > 0.01 ? remain / rate : NaN;

  $('kpi-rate').textContent = rate > 0 ? `${rate.toFixed(2)}/s` : '--';
  $('kpi-elapsed').textContent = formatDuration(elapsed);
  $('kpi-eta').textContent = state.isRunning && remain > 0 ? formatDuration(eta) : (remain === 0 && total > 0 ? '已完成' : '--');
  $('kpi-buffer').textContent = `${state.pendingBuffer.length}`;

  const wWrap = $('worker-chips');
  wWrap.innerHTML = '';
  for (let i = 0; i < state.workerStatus.length; i++) {
    const st = state.workerStatus[i];
    const chip = document.createElement('span');
    chip.className = `wchip ${st.busy ? 'busy' : ''}`;
    chip.textContent = `线程${i + 1}: ${st.label}`;
    wWrap.appendChild(chip);
  }

  $('btn-start').disabled = state.isRunning;
  $('btn-pause').disabled = !state.isRunning;
  $('btn-resume').disabled = state.isRunning || !run || run.status === 'completed';
}

function renderHistoryRuns() {
  const tbody = $('history-tbody');
  tbody.innerHTML = '';
  for (const r of state.runs) {
    const tr = document.createElement('tr');
    const pct = r.total_tasks > 0 ? ((r.completed_tasks / r.total_tasks) * 100).toFixed(1) : '0.0';
    tr.innerHTML = `
      <td class="mono">${r.id}</td>
      <td>${r.label || '<span class="muted">-</span>'}</td>
      <td class="mono">${r.config_hash}</td>
      <td>${fmtStatus(r.status)}</td>
      <td class="num">${r.completed_tasks}/${r.total_tasks} (${pct}%)</td>
      <td class="muted">${new Date(r.updated_at * 1000).toLocaleString()}</td>
      <td>
        <button class="small" data-view="${r.id}">查看报告</button>
        ${r.status !== 'completed' ? `<button class="small success" data-resume="${r.id}">恢复</button>` : ''}
        <button class="small danger" data-del="${r.id}">删除</button>
      </td>
    `;
    tbody.appendChild(tr);
  }

  tbody.querySelectorAll('[data-view]').forEach((btn) => {
    btn.onclick = () => loadSummary(btn.dataset.view);
  });
  tbody.querySelectorAll('[data-resume]').forEach((btn) => {
    btn.onclick = () => resumeRunById(btn.dataset.resume);
  });
  tbody.querySelectorAll('[data-del]').forEach((btn) => {
    btn.onclick = async () => {
      if (!confirm(`确定删除压测记录 ${btn.dataset.del} 吗？`)) return;
      await apiPost('delete_run', { run_id: btn.dataset.del });
      if (state.activeRun?.id === btn.dataset.del) state.activeRun = null;
      await refreshMetaAndRuns();
    };
  });

  // Auto-show recovery banner if any incomplete run exists
  const incomplete = state.runs.find((r) => r.status !== 'completed' && r.completed_tasks < r.total_tasks);
  const banner = $('recovery-banner');
  if (incomplete && !state.isRunning) {
    banner.classList.add('show');
    $('recovery-text').textContent = `检测到未完成的压测 ${incomplete.id}（已完成 ${incomplete.completed_tasks}/${incomplete.total_tasks}），可直接断点恢复。`;
    $('btn-banner-resume').onclick = () => resumeRunById(incomplete.id);
  } else {
    banner.classList.remove('show');
  }
}

function heatColor(winRate) {
  if (!Number.isFinite(winRate)) return 'transparent';
  const clamped = Math.max(0, Math.min(1, winRate));
  if (clamped >= 0.5) {
    const a = (clamped - 0.5) * 2 * 0.55;
    return `rgba(34, 197, 94, ${a.toFixed(2)})`;
  }
  const a = (0.5 - clamped) * 2 * 0.55;
  return `rgba(239, 68, 68, ${a.toFixed(2)})`;
}

function renderSummary(summary) {
  state.currentSummary = summary;
  const run = summary.run;
  const rulesMode = summary.config_snapshot?.rulesMode || 'baseline';
  const rulesVersion = /^rework_(v\d+)$/.exec(rulesMode)?.[1];
  const v8Label = [...BROKK_V8_MODES, ...NEXT_ROUND_MODES, ...COUNTERPLAY_MODES].find(({ id }) => id === rulesMode)?.label;
  const rulesLabel = v8Label ?? (rulesVersion ? `实验方案 ${rulesVersion}` : '正式服基线');
  state.selectedSummaryRunId = run.id;
  $('summary-run-id').textContent = `${run.id} · ${rulesLabel} (hash: ${run.config_hash})`;
  $('agent-cmd').textContent = `php balance-lab/export_for_agent.php summary ${run.id}`;

  // Role causal metrics table (5 standard roles + Troll + Priest)
  const rBody = $('role-metrics-tbody');
  rBody.innerHTML = '';
  for (const rk of METRIC_ROLE_KEYS) {
    const m = summary.role_causal_metrics?.[rk];
    if (!m) continue;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${getRoleLabel(rk, rulesMode)}</strong></td>
      <td class="num">${m.recruited}</td>
      <td class="num">${m.damagePerPop}</td>
      <td class="num">${m.damagePerTrainSec}</td>
      <td class="num">${m.avgLifetime}s</td>
      <td class="num">${m.ehp}</td>
      <td class="num">${fmtPct(m.quickDeathRate)}</td>
      <td class="num">${fmtPct(m.overkillRatio)}</td>
      <td class="num">${m.avgFirstDamageTime ?? '--'}s</td>
      <td class="num">${fmtPct(m.zeroDamageDeathRate)}</td>
      <td class="num">${m.outRangePokeDamage}</td>
      <td class="num">${m.actualVsTheoryAttackRate}</td>
      <td class="num">${m.shieldBlockCount}/${m.chargeHits}/${m.headshots}/${Math.round(m.healDone)}/${m.dragonBreathHits}</td>
    `;
    rBody.appendChild(tr);
  }

  // Boss (neutral dragon) stats
  const bBody = $('boss-tbody');
  if (bBody) {
    const b = summary.boss || {};
    if (!b.spawnedMatches) {
      bBody.innerHTML = '<tr><td colspan="9" class="muted">本批次未启用中立 Boss（巨龙）</td></tr>';
    } else {
      bBody.innerHTML = `
        <tr>
          <td class="num">${b.spawnedMatches}</td>
          <td class="num">${fmtPct(b.killRate)}</td>
          <td class="num">${b.avgLifetime}s</td>
          <td class="num">${b.avgDamageTaken}</td>
          <td class="num">${b.avgDamageDealt}（左 ${b.avgDamageToLeft} / 右 ${b.avgDamageToRight}）</td>
          <td class="num">${b.avgKillsDealt}</td>
          <td class="num">${b.avgGrabs} / ${b.avgBreaths}</td>
          <td class="num">${b.avgMatchDurationWithBoss}s</td>
          <td class="num">${b.avgMatchDurationWithoutBoss}s</td>
        </tr>
      `;
    }
  }

  // Suite 1: 5x5 pure matrix
  const mWrap = $('matrix-wrap');
  const pure = summary.unit_matrix?.pure || {};
  let html = '<table><thead><tr><th>左方 \\ 右方</th>' + ROLE_KEYS.map((k) => `<th class="num">${getRoleLabel(k, rulesMode)}</th>`).join('') + '</tr></thead><tbody>';
  for (const rk of ROLE_KEYS) {
    html += `<tr><td><strong>${getRoleLabel(rk, rulesMode)}</strong></td>`;
    for (const ck of ROLE_KEYS) {
      const cell = pure[rk]?.[ck];
      if (!cell) {
        html += '<td class="heat-cell muted">-</td>';
      } else {
        html += `<td class="heat-cell" style="background:${heatColor(cell.winRate)}" title="局数:${cell.games} 城血差:${cell.avgHpMargin} 时长:${cell.avgDuration}s">${fmtPct(cell.winRate, 0)}</td>`;
      }
    }
    html += '</tr>';
  }
  html += '</tbody></table>';
  mWrap.innerHTML = html;

  // Suite 3: Sensitivity
  const sBody = $('sens-tbody');
  sBody.innerHTML = '';
  const sens = (summary.sensitivity || []).slice(0, 20);
  if (sens.length === 0) {
    sBody.innerHTML = '<tr><td colspan="4" class="muted">本批次未包含套件三数据</td></tr>';
  } else {
    for (const item of sens) {
      const cls = item.deltaWinRate > 0 ? 'pos' : item.deltaWinRate < 0 ? 'neg' : '';
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${formatDisplayKey(item.key)}</td>
        <td class="num">${item.games}</td>
        <td class="num ${cls}">${fmtSignedPct(item.deltaWinRate)}</td>
        <td class="num">${item.avgHpMargin}</td>
      `;
      sBody.appendChild(tr);
    }
  }

  // Suite 4: Commander skills (passive vs full)
  const skBody = $('cmd-skills-tbody');
  if (skBody) {
    const list = summary.commander_skills || [];
    if (list.length === 0) {
      skBody.innerHTML = '<tr><td colspan="7" class="muted">本批次未包含套件四（统帅被动与主动技能评估）数据</td></tr>';
    } else {
      skBody.innerHTML = list.map((c) => {
        const gCls = c.activeGainWinRate > 0 ? 'pos' : c.activeGainWinRate < 0 ? 'neg' : '';
        return `
          <tr>
            <td><strong>${COMMANDER_ZH[c.id] || c.id}</strong></td>
            <td class="num">${fmtPct(c.passiveWinRate)}</td>
            <td class="num">${c.passiveHpMargin >= 0 ? '+' : ''}${c.passiveHpMargin}</td>
            <td class="num">${fmtPct(c.fullWinRate)}</td>
            <td class="num ${gCls}">${fmtSignedPct(c.activeGainWinRate)}</td>
            <td class="num ${gCls}">${c.activeGainHpMargin >= 0 ? '+' : ''}${c.activeGainHpMargin}</td>
            <td class="num">${c.avgSkillCasts}</td>
          </tr>
        `;
      }).join('');
    }
  }

  // Suite 5: Weather impact
  const wBody = $('weather-tbody');
  if (wBody) {
    const list = summary.weather_impact || [];
    if (list.length === 0) {
      wBody.innerHTML = '<tr><td colspan="6" class="muted">本批次未包含套件五（天气影响）数据</td></tr>';
    } else {
      wBody.innerHTML = list.map((w) => {
        const comps = w.compositions || [];
        const best = comps[0] ? `${formatDisplayKey(comps[0].key)} (${fmtPct(comps[0].winRate, 0)})` : '-';
        const worst = comps.length > 0 ? `${formatDisplayKey(comps[comps.length - 1].key)} (${fmtPct(comps[comps.length - 1].winRate, 0)})` : '-';
        const detail = comps.slice(0, 5).map((c) => `${formatDisplayKey(c.key)} ${fmtPct(c.winRate, 0)}`).join(' · ');
        return `
          <tr>
            <td><strong>${WEATHER_ZH[w.weather] || `天气#${w.weather}`}</strong></td>
            <td class="num">${w.games}</td>
            <td class="num">${w.avgDuration}s</td>
            <td class="num">${fmtPct(w.feverRate)}</td>
            <td><span class="pos">${best}</span> / <span class="neg">${worst}</span></td>
            <td class="muted" style="white-space:normal;">${detail}</td>
          </tr>
        `;
      }).join('');
    }
  }

  // Suite 6: Terrain impact
  const tBody = $('terrain-tbody');
  if (tBody) {
    const list = summary.terrain_impact || [];
    if (list.length === 0) {
      tBody.innerHTML = '<tr><td colspan="6" class="muted">本批次未包含套件六（地形影响）数据</td></tr>';
    } else {
      tBody.innerHTML = list.map((t) => {
        const comps = t.compositions || [];
        const best = comps[0] ? `${formatDisplayKey(comps[0].key)} (${fmtPct(comps[0].winRate, 0)})` : '-';
        const worst = comps.length > 0 ? `${formatDisplayKey(comps[comps.length - 1].key)} (${fmtPct(comps[comps.length - 1].winRate, 0)})` : '-';
        const detail = comps.slice(0, 5).map((c) => `${formatDisplayKey(c.key)} ${fmtPct(c.winRate, 0)}`).join(' · ');
        return `
          <tr>
            <td><strong>${TERRAIN_ZH[t.terrain] || t.terrain}</strong></td>
            <td class="num">${t.games}</td>
            <td class="num">${t.avgDuration}s</td>
            <td class="num">${fmtPct(t.feverRate)}</td>
            <td><span class="pos">${best}</span> / <span class="neg">${worst}</span></td>
            <td class="muted" style="white-space:normal;">${detail}</td>
          </tr>
        `;
      }).join('');
    }
  }

  // Suite 4: Commanders
  const cBody = $('cmd-tbody');
  cBody.innerHTML = '';
  const cmds = summary.commander_rr?.commanders || [];
  if (cmds.length === 0) {
    cBody.innerHTML = '<tr><td colspan="7" class="muted">本批次未包含套件五数据</td></tr>';
  } else {
    for (const c of cmds) {
      const best = (c.bestMatchups || []).map((m) => `${formatDisplayKey(m.id)}(${fmtPct(m.winRate, 0)})`).join(' ');
      const worst = (c.worstMatchups || []).map((m) => `${formatDisplayKey(m.id)}(${fmtPct(m.winRate, 0)})`).join(' ');
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${COMMANDER_ZH[c.id] || c.id}</strong></td>
        <td class="num">${c.games}</td>
        <td class="num">${fmtPct(c.winRate)}</td>
        <td class="num">${fmtSignedPct(c.sideBias)}</td>
        <td class="num">${c.avgDuration}s</td>
        <td class="num">${fmtPct(c.feverRate)}</td>
        <td class="muted" style="white-space:normal;"><span class="pos">${best || '-'}</span> / <span class="neg">${worst || '-'}</span></td>
      `;
      cBody.appendChild(tr);
    }
  }
  const formationCounts = summary.commander_rr?.formationOrderCounts || {};
  const formationBody = $('formation-order-tbody');
  const roleNames = ['盾兵 / 步兵', '骑兵', '弓手', '法师槽', '龙骑'];
  formationBody.replaceChildren();
  for (const [id, roles] of Object.entries(formationCounts)) {
    for (const [role, counts] of Object.entries(roles)) {
      const total = counts.reduce((sum, count) => sum + count, 0);
      const row = formationBody.insertRow();
      const values = [COMMANDER_ZH[id] || id, roleNames[role], total.toLocaleString(), ...counts.map((count) => fmtPct(count / total))];
      for (const [index, value] of values.entries()) {
        const cell = row.insertCell();
        if (index >= 2) cell.className = 'num';
        cell.textContent = value;
      }
    }
  }
  $('formation-order-summary').hidden = !formationBody.rows.length;
  const targeted = summary.commander_rr?.targetedMetrics;
  $('targeted-summary').hidden = !targeted;
  const resourceBody = $('targeted-resource-tbody');
  const counterplay = targeted?.counterplay;
  const counterplayLine = $('counterplay-triggers');
  counterplayLine.hidden = !counterplay;
  if (counterplay) {
    counterplayLine.textContent = `骑弓：${counterplay.huoquMarks} 次标记，发射 ${counterplay.huoquVolleyArrows} 支技能齐射箭，对标记目标造成伤害 ${counterplay.huoquVolleyHits} 次。雷击：命中受盾护巨魔 ${counterplay.teslaSupportedHits} 次，${counterplay.teslaSeparations}/${counterplay.teslaWindows} 个观察窗口在 3 秒后仍存活且脱离盾护。`;
  }
  resourceBody.replaceChildren();
  if (targeted) {
    $('targeted-triggers').textContent = `本批：正面架盾 ${targeted.shieldBraces} 次；压制巨魔自愈 ${targeted.trollSuppressionHits} 次；火毒箭压盾 ${targeted.shieldElementalHits} 次。`;
    for (const [id, metrics] of Object.entries(targeted.resources)) {
      const values = [COMMANDER_ZH[id] || id, metrics.games, ...['atStrategyCapSec', 'atPopulationCapSec', 'strategyOverflow'].map((key) => (metrics[key] / metrics.games).toFixed(1))];
      const row = resourceBody.insertRow();
      for (const value of values) row.insertCell().textContent = value;
    }
  }
}

async function loadSummary(runId = 'latest') {
  try {
    const res = await apiGet('summary', { run_id: runId });
    renderSummary(res.summary);
    log(`已加载报告: ${res.summary.run.id}`);
  } catch (err) {
    log(`加载报告失败: ${err.message}`);
  }
}

async function refreshMetaAndRuns() {
  try {
    const [metaRes, runsRes] = await Promise.all([apiGet('meta'), apiGet('list_runs')]);
    state.meta = metaRes.data;
    state.runs = runsRes.runs || [];
    $('config-hash-pill').textContent = `参数指纹: ${state.meta.config_hash}`;
    setNetStatus('服务端在线', 'ok');
    renderHistoryRuns();
    if (!state.selectedSummaryRunId && state.runs.length > 0) {
      await loadSummary(state.runs[0].id);
    }
  } catch (err) {
    setNetStatus(`连接失败: ${err.message}`, 'danger');
    log(`无法连接服务端: ${err.message}`);
  }
}

function stopWorkers() {
  for (const w of state.workers) {
    try { w.terminate(); } catch {}
  }
  state.workers = [];
  state.workerStatus = [];
  state.inFlight.clear();
  state.localQueue = [];
}

function initWorkers() {
  stopWorkers();
  const count = Math.max(1, Math.min(16, Number($('worker-count').value) || state.workerCount));
  state.workerCount = count;
  const workerVersion = state.meta?.worker_mtime || Date.now();
  const workerUrl = `./api.php?action=mod&f=balance-worker.js&v=${workerVersion}`;
  for (let i = 0; i < count; i++) {
    const w = new Worker(workerUrl, { type: 'module' });
    state.workerStatus.push({ busy: false, label: '空闲' });
    w.onmessage = (ev) => onWorkerMessage(i, ev.data);
    w.onerror = (err) => {
      const detail = err?.message || (err?.filename ? `${err.filename}:${err.lineno}` : (err?.type || '未知错误'));
      log(`线程 #${i + 1} 异常: ${detail}`);
      if (autoPage) {
        void pauseActiveRun();
        return;
      }
      state.workerStatus[i] = { busy: false, label: '异常' };
      for (const [taskIndex, wIdx] of state.inFlight.entries()) {
        if (wIdx === i) {
          state.inFlight.delete(taskIndex);
        }
      }
      renderRunProgress();
    };
    state.workers.push(w);
  }
}

function onWorkerMessage(workerIdx, msg) {
  state.workerStatus[workerIdx] = { busy: false, label: '空闲' };
  state.inFlight.delete(msg.task_index);

  if (msg.ok && msg.data) {
    state.pendingBuffer.push({
      run_id: state.activeRun?.id,
      ...msg.data,
    });
    state.sessionDone++;
    savePendingBuffer();
    if (state.pendingBuffer.length >= 6) {
      flushPendingBuffer();
    }
  } else {
    log(`任务 #${msg.task_index} 失败: ${msg.error}`);
    if (autoPage) {
      void pauseActiveRun();
      return;
    }
  }

  dispatchToWorkers();
  renderRunProgress();
}

function dispatchToWorkers() {
  if (!state.isRunning) return;
  for (let i = 0; i < state.workers.length; i++) {
    if (state.workerStatus[i].busy) continue;
    const nextTask = state.localQueue.shift();
    if (!nextTask) break;
    state.workerStatus[i] = {
      busy: true,
      label: `${formatDisplayKey(nextTask.left_key)} 对 ${formatDisplayKey(nextTask.right_key)}`.slice(0, 18),
    };
    state.inFlight.set(nextTask.task_index, i);
    state.workers[i].postMessage({ task: nextTask });
  }

  if (state.localQueue.length < state.workerCount * 2) {
    claimMoreTasks();
  }
}

async function claimMoreTasks() {
  if (!state.isRunning || !state.activeRun || state.claiming) return;
  state.claiming = true;
  try {
    const batchSize = Math.max(4, Math.min(24, state.workerCount * 2));
    const res = await apiPost('claim', {
      run_id: state.activeRun.id,
      client_id: state.clientId,
      batch_size: batchSize,
    });
    if (!state.isRunning) return;
    state.activeRun = res.run;
    setNetStatus('服务端在线', 'ok');
    state.retryDelayMs = 2000;

    if (res.tasks && res.tasks.length > 0) {
      state.localQueue.push(...res.tasks);
      dispatchToWorkers();
    } else if (state.inFlight.size === 0 && state.localQueue.length === 0) {
      await flushPendingBuffer();
      if (!state.isRunning) return;
      if (state.activeRun.completed_tasks >= state.activeRun.total_tasks) {
        state.isRunning = false;
        stopWorkers();
        log(`压测完成: ${state.activeRun.id}`);
        if (autoPage) {
          finishAutoBatch();
        } else {
          await refreshMetaAndRuns();
          await loadSummary(state.activeRun.id);
        }
      } else {
        // Wait briefly for expired leases to reclaim
        setTimeout(() => { if (state.isRunning) claimMoreTasks(); }, 3000);
      }
    }
  } catch (err) {
    setNetStatus(`断线重试中 (${state.retryDelayMs / 1000}s)`, 'warn');
    log(`领取任务失败，将自动重试: ${err.message}`);
    scheduleRetry();
  } finally {
    state.claiming = false;
    renderRunProgress();
  }
}

async function flushPendingBuffer() {
  if (state.flushing || state.pendingBuffer.length === 0) return;
  state.flushing = true;
  try {
    const groups = new Map();
    for (const item of state.pendingBuffer) {
      const rid = item.run_id || state.activeRun?.id;
      if (!rid) continue;
      if (!groups.has(rid)) groups.set(rid, []);
      groups.get(rid).push(item);
    }

    const submittedKeys = new Set();
    for (const [rid, items] of groups.entries()) {
      const chunk = items.slice(0, 20);
      const res = await apiPost('submit', {
        run_id: rid,
        client_id: state.clientId,
        results: chunk,
      });
      for (const it of chunk) {
        submittedKeys.add(`${rid}:${it.task_index}`);
      }
      if (state.activeRun?.id === rid) {
        state.activeRun = res.run;
      }
    }

    state.pendingBuffer = state.pendingBuffer.filter(
      (it) => !submittedKeys.has(`${it.run_id || state.activeRun?.id}:${it.task_index}`)
    );
    savePendingBuffer();
    setNetStatus('服务端在线', 'ok');
    state.retryDelayMs = 2000;
  } catch (err) {
    setNetStatus(`断线暂存 ${state.pendingBuffer.length} 场`, 'warn');
    log(`提交失败（已本地暂存，待恢复）: ${err.message}`);
    scheduleRetry();
  } finally {
    state.flushing = false;
    renderRunProgress();
  }
}

function scheduleRetry() {
  if (state.retryTimer) return;
  const delay = state.retryDelayMs;
  state.retryDelayMs = Math.min(15000, state.retryDelayMs * 2);
  state.retryTimer = setTimeout(async () => {
    state.retryTimer = null;
    await flushPendingBuffer();
    if (state.isRunning) claimMoreTasks();
  }, delay);
}

function getRunOptions() {
  const focusCommander = $('focus-commander')?.value.trim() || '';
  const sensitivityGamesPerProbe = Math.max(2, Math.min(40, Number($('sens-games')?.value) || 24));
  const commanderRounds = Math.max(1, Math.min(25, Math.round(Number($('cmd-rounds')?.value) || 10)));
  const bossMode = $('boss-mode')?.value || 'auto';
  const rulesMode = $('rules-mode')?.value || 'rework_v6';
  const pairedCommanderRounds = $('paired-commander-rounds').checked;
  const recordFormationOrders = $('record-formation-orders').checked;
  const targetedCommanderSchedule = $('targeted-schedule').checked;
  const heroDescentEnabled = Boolean($('hero-descent-enabled')?.checked);
  return { focusCommander, sensitivityGamesPerProbe, commanderRounds, bossMode, rulesMode, pairedCommanderRounds, pairedEconomy: pairedCommanderRounds, recordFormationOrders, targetedCommanderSchedule, heroDescentEnabled };
}

function loadBrokkTemplate(rulesMode, label, { includeEconomy = false, recordFormationOrders = false, targeted = false } = {}) {
  for (const el of document.querySelectorAll('input[name="suite"]')) {
    el.checked = el.value === 'commander_rr' || (includeEconomy && el.value === 'economy_tempo');
  }
  $('run-label').value = label;
  $('focus-commander').value = targeted ? '' : 'brokk';
  $('cmd-rounds').value = '18';
  $('rules-mode').value = rulesMode;
  $('boss-mode').value = 'auto';
  $('paired-commander-rounds').checked = true;
  $('record-formation-orders').checked = recordFormationOrders;
  $('targeted-schedule').checked = targeted;
  updateScheduleControls();
  updateEstimatedCount();
}

function updateScheduleControls() {
  const targeted = $('targeted-schedule').checked;
  for (const id of ['focus-commander', 'cmd-rounds', 'boss-mode', 'paired-commander-rounds']) {
    $(id).disabled = targeted;
  }
}

function updateEstimatedCount() {
  const el = $('est-total');
  if (!el) return;
  const suites = getSelectedSuites();
  if (suites.length === 0) {
    el.textContent = '预计 0 场';
    return;
  }
  const tasks = buildTasksForSuites(suites, getRunOptions());
  el.textContent = `预计 ${tasks.length.toLocaleString()} 场`;
}

function buildRunRequest(suites, label, opts) {
  const tasks = buildTasksForSuites(suites, opts);
  const configSnapshot = buildConfigSnapshot(opts.rulesMode);
  if (opts.targetedCommanderSchedule && suites.includes('commander_rr')) {
    configSnapshot.commanderSchedule = { pairedSides: true, targeted: true, ...(opts.counterplaySchedule ? { focus: 'counterplay' } : {}), scenariosPerPair: 18 };
  } else if (opts.pairedCommanderRounds && suites.includes('commander_rr')) {
    configSnapshot.commanderSchedule = {
      pairedSides: true,
      focusCommander: opts.focusCommander,
      rounds: opts.commanderRounds,
      bossMode: opts.bossMode,
    };
  }
  if (opts.recordFormationOrders && suites.includes('commander_rr')) {
    configSnapshot.recordFormationOrders = true;
  }
  if (opts.pairedEconomy && suites.includes('economy_tempo')) {
    configSnapshot.economySchedule = { pairedSides: true, weather: 'clear', bossMode: opts.bossMode };
  }

  return { label, suites, configSnapshot, tasks };
}

function activateRun(run) {
  state.activeRun = run;
  state.startedAt = Date.now();
  state.sessionDone = 0;
  initWorkers();
  state.isRunning = true;
  state.isPaused = false;
  renderRunProgress();
}

async function startNewRun() {
  const suites = getSelectedSuites();
  if (suites.length === 0) {
    alert('请至少选择一个压测套件');
    return;
  }
  const request = buildRunRequest(suites, $('run-label').value.trim(), getRunOptions());
  log(`正在创建压测批次 (${request.tasks.length} 场)...`);
  try {
    const res = await apiPost('create_run', request);
    activateRun(res.run);
    log(`已创建 ${res.run_id}，启动 ${state.workerCount} 个 Worker 并行跑测`);
    await refreshMetaAndRuns();
    claimMoreTasks();
  } catch (err) {
    alert(`创建压测失败: ${err.message}`);
    log(`创建失败: ${err.message}`);
  }
}

async function resumeRunById(runId) {
  try {
    await flushPendingBuffer();
    const res = await apiPost('set_status', { run_id: runId, status: 'running' });
    activateRun(res.run);
    log(`已恢复压测 ${runId} (${res.run.completed_tasks}/${res.run.total_tasks})`);
    renderRunProgress();
    claimMoreTasks();
  } catch (err) {
    alert(`恢复失败: ${err.message}`);
  }
}

async function pauseActiveRun() {
  state.isRunning = false;
  state.isPaused = true;
  stopWorkers();
  await flushPendingBuffer();
  let savedPause = true;
  if (state.activeRun && state.activeRun.status !== 'completed') {
    try {
      const res = await apiPost('set_status', { run_id: state.activeRun.id, status: 'paused' });
      state.activeRun = res.run;
    } catch (err) {
      savedPause = false;
      log(`本页已停止跑测，服务端暂停状态未更新：${err.message}`);
    }
  }
  if (savedPause) log('已暂停；已提交进度可继续使用');
  renderRunProgress();
  if (autoPage) releaseAutoQueue?.();
  else await refreshMetaAndRuns();
}

function downloadCurrentSummary() {
  if (!state.currentSummary) return;
  const blob = new Blob([JSON.stringify(state.currentSummary, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${state.currentSummary.run.id}_summary.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function readAutoQueue() {
  try {
    const queue = JSON.parse(localStorage.getItem(LS_AUTO_QUEUE));
    if (/^[\da-f]{32}$/.test(queue?.id) && Number.isInteger(queue.next) &&
        queue.next >= 0 && queue.next <= autoPlan.length) return queue;
  } catch {}
  return null;
}

function autoRequestId(index) {
  return `${autoQueue.id}_${index + 1}`;
}

function renderAutoProgress() {
  const next = autoQueue?.next ?? 0;
  const allDone = next === autoPlan.length;
  const current = state.activeRun;
  let done = 0;
  let total = 0;
  for (const [index, batch] of autoPlan.entries()) {
    const batchDone = index < next;
    const runId = autoQueue && `run_auto_${autoRequestId(index)}`;
    const run = current?.id === runId ? current : null;
    const completed = batchDone ? batch.games : run?.completed_tasks ?? 0;
    done += completed;
    total += batch.games;
    const status = batchDone ? '已完成' : run ? fmtStatus(run.status) : '待运行';
    batch.progressCell.textContent = `${completed} / ${batch.games} · ${status}`;
    batch.reportLink.hidden = !batchDone;
    if (batchDone) batch.reportLink.href = `./index.html?run_id=${encodeURIComponent(runId)}`;
  }
  $('auto-progress').max = total;
  $('auto-progress').value = done;
  $('auto-count').textContent = `${next} / ${autoPlan.length} 批 · ${done.toLocaleString()} / ${total.toLocaleString()} 场`;
  $('btn-auto-start').textContent = allDone ? '重新跑一轮' : autoQueue ? '继续压测' : '开始全部测试';
  $('btn-auto-start').disabled = autoBusy || state.claiming || state.flushing;
  $('btn-pause').disabled = !state.isRunning;
}

async function startAutoBatch() {
  try {
    const index = autoQueue.next;
    const batch = autoPlan[index];
    const request = buildRunRequest(autoSuites, `一键压测 · ${batch.label}`, batch.options);
    const { run } = await apiPost('create_run', { ...request, request_id: autoRequestId(index) });
    state.activeRun = run;
    if (run.status === 'completed') {
      finishAutoBatch();
      return;
    }
    const ready = run.status === 'paused'
      ? (await apiPost('set_status', { run_id: run.id, status: 'running' })).run : run;
    activateRun(ready);
    setNetStatus('服务端在线');
    log(`第 ${index + 1} 批：${batch.label}（${ready.completed_tasks}/${ready.total_tasks}）`);
    claimMoreTasks();
  } catch (err) {
    stopWorkers();
    setNetStatus('启动失败，可点击「继续压测」重试', 'danger');
    log(`未能启动批次：${err.message}。可点击「继续压测」重试。`);
    releaseAutoQueue?.();
  }
}

function finishAutoBatch() {
  const updated = { ...autoQueue, next: autoQueue.next + 1 };
  try {
    localStorage.setItem(LS_AUTO_QUEUE, JSON.stringify(updated));
    autoQueue = updated;
  } catch (err) {
    setNetStatus('无法保存队列进度', 'danger');
    log(`无法保存队列进度：${err.message}`);
    releaseAutoQueue?.();
    return;
  }
  renderAutoProgress();
  if (autoQueue.next < autoPlan.length) {
    void startAutoBatch();
  } else {
    log('本轮全部批次已完成。');
    releaseAutoQueue?.();
  }
}

async function runAutoQueue() {
  if (autoBusy || state.claiming || state.flushing) return;
  const requestedQueue = autoQueue;
  autoBusy = true;
  renderAutoProgress();
  const run = async (lock) => {
    if (!lock) {
      setNetStatus('另一个标签页正在压测', 'warn');
      log('另一个标签页正在压测，请在那个标签页操作。');
      return;
    }
    autoQueue = readAutoQueue();
    if (autoQueue?.next === autoPlan.length && requestedQueue?.next !== autoPlan.length) return;
    if (!autoQueue || autoQueue.next === autoPlan.length) {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
      const queue = { id, next: 0 };
      localStorage.setItem(LS_AUTO_QUEUE, JSON.stringify(queue));
      autoQueue = queue;
    }
    state.meta = (await apiGet('meta')).data;
    await flushPendingBuffer();
    await new Promise((resolve) => {
      releaseAutoQueue = resolve;
      void startAutoBatch();
    });
  };
  try {
    if (navigator.locks) {
      await navigator.locks.request(LS_AUTO_QUEUE, { ifAvailable: true }, run);
    } else {
      await run(true);
    }
  } catch (err) {
    setNetStatus('无法连接或保存队列，请查看运行日志', 'danger');
    log(`未能启动压测：${err.message}`);
  } finally {
    releaseAutoQueue = null;
    autoBusy = false;
    autoQueue = readAutoQueue();
    renderAutoProgress();
  }
}

function initAutoPage() {
  autoQueue = readAutoQueue();
  if (counterplayPage) {
    $('auto-title').textContent = 'PixelWar · 反制专项复测';
    $('auto-subtitle').textContent = '先跑同规则 A/A，再测骑弓接齐射和雷击脱队 · 每组 108 场';
    $('auto-plan-link').href = './auto-test.html';
    $('auto-plan-link').textContent = '返回首轮一键压测';
  }
  const list = $('auto-run-list');
  for (const batch of autoPlan) {
    batch.games = buildTasksForSuites(autoSuites, batch.options).length;
    const row = list.insertRow();
    row.insertCell().textContent = batch.label;
    batch.progressCell = row.insertCell();
    const link = document.createElement('a');
    link.textContent = '查看报告';
    row.insertCell().appendChild(link);
    batch.reportLink = link;
  }
  $('worker-count').value = String(state.workerCount);
  $('btn-auto-start').onclick = runAutoQueue;
  $('btn-pause').onclick = pauseActiveRun;
  window.addEventListener('storage', (event) => {
    if (event.key === LS_AUTO_QUEUE && !autoBusy) {
      autoQueue = readAutoQueue();
      renderAutoProgress();
    }
  });
  renderRunProgress();
  initRunnerRecovery();
}

function init() {
  renderSuiteCheckboxes();
  const brokkMode = $('brokk-v8-mode');
  for (const { id, label } of BROKK_V8_MODES) {
    brokkMode.add(new Option(label, id));
    $('rules-mode').add(new Option(label, id));
  }
  const nextMode = $('next-round-mode');
  for (const { id, label } of NEXT_ROUND_MODES) {
    nextMode.add(new Option(label, id));
    if (id !== 'rework_v8_formation') $('rules-mode').add(new Option(label, id));
  }
  $('worker-count').value = String(state.workerCount);
  $('client-pill').textContent = `客户端: ${state.clientId.slice(-8)}`;

  $('btn-start').onclick = startNewRun;
  $('btn-pause').onclick = pauseActiveRun;
  $('btn-resume').onclick = () => {
    if (state.activeRun) resumeRunById(state.activeRun.id);
  };
  $('btn-refresh').onclick = refreshMetaAndRuns;
  $('btn-brokk-control').onclick = () => loadBrokkTemplate('rework_v6', 'Brokk 配对对照 · v6');
  $('btn-brokk-candidate').onclick = () => loadBrokkTemplate('rework_v7', 'Brokk 巨魔血量候选 · v7');
  $('btn-brokk-v8').onclick = () => loadBrokkTemplate(
    brokkMode.value,
    `Brokk · ${brokkMode.selectedOptions[0].text}`,
    {
      includeEconomy: brokkMode.value === 'rework_v8_showcase',
      recordFormationOrders: brokkMode.value === 'rework_v8_formation',
    },
  );
  $('btn-v8-showcase-control').onclick = () => loadBrokkTemplate('rework_v8', 'v8 观赏性配对对照', { includeEconomy: true });
  $('btn-v8-formation-control').onclick = () => loadBrokkTemplate('rework_v8_showcase', 'v8 阵法配对对照', { recordFormationOrders: true });
  $('btn-next-round').onclick = () => loadBrokkTemplate(nextMode.value, nextMode.selectedOptions[0].text, { targeted: true, recordFormationOrders: true });
  $('targeted-schedule').addEventListener('change', () => {
    updateScheduleControls();
    updateEstimatedCount();
  });
  $('btn-download').onclick = downloadCurrentSummary;
  $('suite-list').addEventListener('change', updateEstimatedCount);
  $('sens-games')?.addEventListener('input', updateEstimatedCount);
  $('cmd-rounds')?.addEventListener('input', updateEstimatedCount);
  $('boss-mode')?.addEventListener('change', updateEstimatedCount);
  $('focus-commander')?.addEventListener('input', updateEstimatedCount);
  updateScheduleControls();
  updateEstimatedCount();
  $('btn-copy-cmd').onclick = async () => {
    const text = $('agent-cmd').textContent;
    try {
      await navigator.clipboard.writeText(text);
      log('已复制 Agent 读取命令');
    } catch {
      log('复制失败，请手动复制');
    }
  };

  const reportRunId = new URLSearchParams(location.search).get('run_id');
  if (reportRunId) state.selectedSummaryRunId = reportRunId;
  initRunnerRecovery();
  renderRunProgress();
  refreshMetaAndRuns().then(() => {
    if (reportRunId) loadSummary(reportRunId);
    if (state.pendingBuffer.length > 0) {
      log(`发现 ${state.pendingBuffer.length} 条上次未提交的本地缓存，正在补交...`);
      flushPendingBuffer();
    }
  });
}

function initRunnerRecovery() {
  window.addEventListener('online', () => {
    log('网络已恢复，正在补交本地缓存结果...');
    flushPendingBuffer().then(() => {
      if (state.isRunning) claimMoreTasks();
    });
  });
  window.addEventListener('offline', () => {
    setNetStatus('离线（结果将本地暂存）', 'warn');
  });

  setInterval(() => {
    if (state.pendingBuffer.length > 0) flushPendingBuffer();
    if (state.isRunning) renderRunProgress();
  }, 2500);

}

if (autoPage) initAutoPage();
else init();
