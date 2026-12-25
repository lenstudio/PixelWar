import * as THREE from 'three';
import {
  AIRDROP_RADIUS,
  DIFFICULTY_OPTIONS,
  DOCTRINE_META,
  FEVER_TIME,
  GAME_WIDTH,
  POSTURE_META,
  Role,
  TERRAIN_PROFILES,
  RunState,
  gameToWorldX,
  laneToWorldZ,
} from '../constants.js';
import { COMMANDERS } from '../commanders.js';
import { buildCommanderStanding3D, animateCommanderRig } from '../commander-avatars3d.js';
import {
  COMMANDER_BY_ID,
  ROOFTOP_SPECTATOR_GESTURES,
  SCREEN_WEATHER,
  SCOREBOARD_WIDTH,
  SCOREBOARD_HEIGHT,
  SCOREBOARD_FONT,
  makePrng,
} from './constants.js';

export function buildScoreboard(s, keep, makeBox) {
  // The castle's viewing gallery carries the display in its front wall.
  const gallery = new THREE.Group();
  gallery.position.set(0, 22.6, 3.3);
  keep.add(gallery);
  const { stoneBricks, cobblestone, blueSlate } = s.mcMats;
  const addMasonry = (mat, x, y, z, w, h, d) => {
    const mesh = makeBox(w, h, d, mat, { cast: true });
    mesh.position.set(x, y, z);
    gallery.add(mesh);
  };
  const halfWidth = SCOREBOARD_WIDTH / 2;
  const halfHeight = SCOREBOARD_HEIGHT / 2;
  addMasonry(stoneBricks, 0, 0, -0.2, SCOREBOARD_WIDTH + 1.8, SCOREBOARD_HEIGHT + 0.6, 5.4);
  addMasonry(cobblestone, 0, -halfHeight - 0.4, 0.1, SCOREBOARD_WIDTH + 2.2, 0.55, 5.9);
  addMasonry(stoneBricks, 0, -halfHeight - 0.85, -0.65, SCOREBOARD_WIDTH - 1, 0.5, 4.6);
  addMasonry(blueSlate, 0, halfHeight + 0.42, 0.05, SCOREBOARD_WIDTH + 2.8, 0.65, 6.1);
  addMasonry(blueSlate, 0, halfHeight + 0.93, -0.28, SCOREBOARD_WIDTH + 0.7, 0.45, 5.22);
  addMasonry(cobblestone, 0, halfHeight + 1.97, 0.63, SCOREBOARD_WIDTH + 0.4, 1.63, 1.45);
  addMasonry(blueSlate, 0, halfHeight + 0.22, 2.76, SCOREBOARD_WIDTH + 1.6, 0.44, 0.86);
  addMasonry(cobblestone, 0, -halfHeight - 0.22, 2.76, SCOREBOARD_WIDTH + 1.6, 0.44, 0.86);
  for (const side of [-1, 1]) {
    addMasonry(cobblestone, side * (halfWidth + 0.5), 0, 2.76, 1, SCOREBOARD_HEIGHT + 0.4, 1.1);
    const pierX = side * 11.7;
    const pierTop = -halfHeight - 0.9;
    const pierBase = -gallery.position.y;
    addMasonry(stoneBricks, pierX, (pierTop + pierBase) / 2, -1.1, 3.5, pierTop - pierBase, 5.6);
    addMasonry(cobblestone, pierX, pierBase + 0.55, -1.1, 4.7, 1.1, 6.5);
    addMasonry(stoneBricks, pierX, pierTop - 0.35, -1.1, 4.4, 1.2, 6.1);
    addMasonry(cobblestone, pierX, pierTop + 0.1, -1.1, 5.6, 0.7, 6.6);
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 768;
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(4, s.renderer.capabilities.getMaxAnisotropy());
  // A little backlight keeps the ink legible without bypassing the scene's lighting and fog.
  const display = new THREE.Mesh(new THREE.PlaneGeometry(SCOREBOARD_WIDTH, SCOREBOARD_HEIGHT),
    new THREE.MeshStandardMaterial({
      map: texture, emissiveMap: texture, emissive: 0xcbd9e6, emissiveIntensity: 0.36,
      roughness: 0.9,
    }));
  display.position.z = 2.58;
  display.receiveShadow = true;
  gallery.add(display);
  const spectators = s._buildScoreboardSpectators(gallery);
  s.scoreboard = { display, context, texture, spectators, key: '', nextRefresh: 0 };
  const screenText = COMMANDERS.map(({ name, title }) => name + title).join('') +
    TERRAIN_PROFILES.map(([, label]) => label).join('') + '战场实况蓝方红方城堡存活击杀伤害总比分时间累计最高天气地形空投进攻防御撤退';
  Promise.allSettled([
    document.fonts?.load('700 88px "DSEG7Classic"'),
    document.fonts?.load('700 36px "LocalNotoSansSC"', screenText),
    document.fonts?.load('700 36px "LocalNotoSansSCHud"', screenText),
  ]).then(() => {
    if (s.scoreboard) {
      s.scoreboard.key = '';
      s.scoreboard.nextRefresh = 0;
    }
  });
}

export function buildScoreboardSpectators(s, gallery) {
  // Keep the character rigs off the render tree. Their articulated boxes share
  // two instanced draws across the entire roof, even on low graphics quality.
  const counts = [0, 0];
  const roster = COMMANDERS.map((commander) => {
    const { id } = commander;
    const group = buildCommanderStanding3D(commander, { includeAuraRing: false, castShadow: false });
    group.scale.setScalar(0.94);
    const parts = [];
    group.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const { material } = mesh;
      const { width, height, depth } = mesh.geometry.parameters;
      const color = new THREE.Color(material.userData.voxelColor ?? material.color);
      const batch = material.isMeshBasicMaterial || material.emissiveIntensity >= 0.5 ? 1 : 0;
      counts[batch]++;
      parts.push({ mesh, dimensions: new THREE.Vector3(width, height, depth), color, batch, index: -1 });
    });
    return { id, group, rig: group.userData.commanderRig, parts, gesture: ROOFTOP_SPECTATOR_GESTURES[id] };
  });
  const materials = [new THREE.MeshStandardMaterial({ roughness: 0.85 }), new THREE.MeshBasicMaterial()];
  const batches = counts.map((count, index) => {
    const batch = new THREE.InstancedMesh(s._voxelBoxGeo, materials[index], count);
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, SCOREBOARD_HEIGHT / 2 + 2.75, 1), SCOREBOARD_WIDTH / 2 + 2);
    batch.count = 0;
    gallery.add(batch);
    return batch;
  });
  return { roster, seated: [], batches, matrix: new THREE.Matrix4(), lineup: '', nextUpdate: 0, reactionAt: -Infinity };
}

export function updateScoreboardSpectators(s, sim) {
  if (s.viewDistance === 'low') return;
  const crowd = s.scoreboard.spectators;
  const lineup = `${sim.roundGeneration}:${sim.commanders.join('/')}`;
  if (crowd.lineup !== lineup) {
    crowd.lineup = lineup;
    crowd.nextUpdate = 0;
    crowd.seated = crowd.roster.filter(({ id }) => !sim.commanders.includes(id));
    for (let i = crowd.seated.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [crowd.seated[i], crowd.seated[j]] = [crowd.seated[j], crowd.seated[i]];
    }

    const frontCount = Math.ceil(crowd.seated.length / 2);
    const counts = [0, 0];
    for (const [seat, entry] of crowd.seated.entries()) {
      const rear = seat >= frontCount;
      const column = rear ? seat - frontCount : seat;
      const rowCount = rear ? crowd.seated.length - frontCount : frontCount;
      const x = (column - (rowCount - 1) / 2) * 2.4 + (rear ? 0.35 : -0.35);
      entry.group.position.set(x, SCOREBOARD_HEIGHT / 2 + (rear ? 2.785 : 1.155), rear ? 0.68 : 2.02);
      for (const part of entry.parts) {
        part.index = counts[part.batch]++;
        crowd.batches[part.batch].setColorAt(part.index, part.color);
      }
    }
    for (const [index, batch] of crowd.batches.entries()) {
      batch.count = counts[index];
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    }
  }

  if (s.time < crowd.nextUpdate) return;
  crowd.nextUpdate = s.time + (s.quality === 'low' ? 0.08 : 0.032);
  for (const { group, rig, parts, gesture } of crowd.seated) {
    const beat = s.time * (0.82 + rig.seed * 0.059) + rig.seed * 1.8;
    const elapsed = s.time - crowd.reactionAt - Math.abs(group.position.x) * 0.033;
    const reaction = elapsed > 0 && elapsed < 1.45 ? Math.sin(elapsed * Math.PI / 1.45) : 0;
    const lift = Math.max(Math.max(0, Math.sin(beat)) ** 2, reaction);
    animateCommanderRig(rig, s.time, reaction * 0.4, -group.position.x * 0.032, 0);
    gesture(rig, lift, beat);
    group.updateMatrixWorld(true);
    for (const { mesh, dimensions, batch, index } of parts) {
      crowd.batches[batch].setMatrixAt(index, crowd.matrix.copy(mesh.matrixWorld).scale(dimensions));
    }
  }
  for (const batch of crowd.batches) batch.instanceMatrix.needsUpdate = true;
}

export function updateScoreboard(s, sim, matchup) {
  const board = s.scoreboard;
  const view = matchup ? (matchup.drawing ? 'draw' : 'matchup') : `${sim.roundGeneration}:${sim.state}:${sim.commanders.join('/')}`;
  if (view === board.view && s.time < board.nextRefresh) return;
  const boardInterval = matchup ? 0.13 : s.presetName === 'scoreboard'
    ? (s.quality === 'low' ? 0.4 : s.quality === 'medium' ? 0.25 : 0.2)
    : (s.quality === 'low' ? 2.5 : s.quality === 'medium' ? 1.5 : 1.0);
  board.nextRefresh = s.time + boardInterval;
  if (board.display) {
    s._scoreboardProjScreenMatrix.multiplyMatrices(
      s.camera.projectionMatrix,
      s.camera.matrixWorldInverse
    );
    s._scoreboardFrustum.setFromProjectionMatrix(s._scoreboardProjScreenMatrix);
    if (!s._scoreboardFrustum.intersectsObject(board.display)) return;
  }
  board.view = view;
  const { context: ctx, texture } = board;
  const round = sim.currentRound ?? 1;
  const seriesScore = sim.roundWins.join(':');
  const seconds = Math.floor(sim.battleTime ?? 0);
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  const names = [sim.getCommanderName(0), sim.getCommanderName(1)];
  const winner = sim.getRoundWinner();
  let state = '对战中';
  if (winner !== null) state = `${names[winner]} 获胜`;
  else if (sim.state === RunState.Draw) state = '双方战平';
  else if (s._inBattlefieldIntro) state = '开局准备';
  else if (sim.paused) state = '暂停';
  const weather = SCREEN_WEATHER[sim.weather] ?? '晴朗';
  const wind = sim.getBattleWind();
  const windLabel = Math.abs(wind) <= 0.08 ? '无风' : `${wind > 0 ? '东' : '西'}风 ${Math.abs(wind).toFixed(1)}`;
  const mode = sim.sandboxConfig ? '沙盒' : `战役 · ${DIFFICULTY_OPTIONS.find(([id]) => id === sim.difficulty)?.[1] ?? '普通'}`;
  const total = sim.currentScore ?? 0;
  const best = sim.highScore ?? 0;
  const feverTime = sim.feverTime ?? FEVER_TIME;
  const buff = sim.getBuffTag() || '';
  const fever = feverTime > 0 && seconds >= feverTime ? '激战' : '';
  const terrain = TERRAIN_PROFILES.find(([id]) => id === sim.terrainProfile)?.[1] ?? '平地';
  const drop = sim.airdrop;
  const activeDrop = sim.state === RunState.Fighting && drop?.phase !== 'waiting' ? drop : null;
  let supply = '等待投放';
  if (activeDrop) {
    supply = drop.phase === 'falling' ? '降落中' : drop.contested ? '争夺中' : drop.owner < 0
      ? '待占领' : `${names[drop.owner]} ${Math.floor(drop.progress * 100)}%`;
  } else if (sim.state !== RunState.Fighting) supply = '本局已结束';
  const teams = [0, 1].map(side => {
    const stats = sim.roundStats?.[side];
    const commander = COMMANDER_BY_ID.get(sim.getCommander(side));
    return {
      name: names[side], title: commander?.title, accent: commander?.accent,
      troops: sim.getAliveCount(side), kills: stats?.kills ?? 0, damage: Math.round(stats?.damage ?? 0),
      hp: Math.max(0, Math.round(sim.castleHp?.[side] ?? 0)), maxHp: sim.castleMaxHp?.[side] ?? 1,
      orders: [DOCTRINE_META[sim.formation[side]]?.nameZh, POSTURE_META[sim.posture[side]]?.nameZh].filter(Boolean).join('  /  '),
    };
  });
  const mapTick = s.presetName === 'scoreboard' ? Math.floor(sim.battleTime * 4) : seconds;
  const key = JSON.stringify(matchup ?? [sim.roundGeneration, round, seriesScore, mapTick, state, weather, windLabel,
    supply, terrain, mode, total, best, buff, fever, teams]);
  if (board.key === key) return;
  board.key = key;

  const rect = (color, x, y, width, height) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };
  const text = (value, x, y, size, color, maxWidth, font = SCOREBOARD_FONT) => {
    ctx.fillStyle = color;
    ctx.font = `700 ${size}px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y, maxWidth);
  };
  const label = '#a7bcd0';
  const white = '#f1f6ff';
  const gold = '#ffd887';
  const digits = '"DSEG7Classic", monospace';
  rect('#091422', 0, 0, ctx.canvas.width, ctx.canvas.height);
  rect('#293e52', 12, 12, 1512, 744);
  rect('#0b1828', 16, 16, 1504, 736);
  rect('#13283a', 40, 36, 1456, 72);
  rect('#e6b663', 40, 36, 7, 72);
  text(matchup?.heading || '战场实况', 768, 71, 49, white, 820);
  text(mode, 1320, 72, 28, label, 330);

  if (matchup) {
    for (const [side, fighter] of matchup.fighters.entries()) {
      const x = side === 0 ? 40 : 989;
      const cx = x + 253.5;
      const color = fighter.color || label;
      rect(side === 0 ? '#112e43' : '#39202c', x, 152, 507, 522);
      rect(color, x, 152, 507, 6);
      text(fighter.status || (side === 0 ? '蓝方' : '红方'), cx, 250, 44, color, 440);
      rect('#ffffff27', x + 42, 318, 423, 2);
      text(fighter.name, cx, 408, 88, white, 440);
      text(fighter.title, cx, 510, 40, color, 440);
    }
    text('VS', 768, 390, 112, matchup.drawing ? label : gold, 290, '"Silkscreen", monospace');
    text(`总比分  ${seriesScore}`, 768, 521, 40, white, 350);
    texture.needsUpdate = true;
    return;
  }

  for (const [side, team] of teams.entries()) {
    const blue = side === 0;
    const x = blue ? 40 : 989;
    const cx = x + 253.5;
    const color = blue ? '#82d5ff' : '#ff9d9d';
    rect(blue ? '#102c41' : '#36202b', x, 126, 507, 358);
    rect(color, x, 126, 507, 6);
    text(blue ? '蓝方' : '红方', x + 62, 166, 29, color, 105);
    text(team.title || '', x + 315, 166, 29, team.accent || color, 340);
    text(team.name, cx, 226, 61, white, 450);
    rect('#ffffff27', x + 26, 269, 455, 2);
    text('城堡', x + 67, 305, 31, label, 94);
    text(`${team.hp} / ${team.maxHp}`, x + 333, 305, 37, white, 284);
    rect('#060e19', x + 26, 335, 455, 14);
    rect(color, x + 26, 335, 455 * Math.min(1, team.hp / Math.max(1, team.maxHp)), 14);
    const metrics = [['存活', team.troops], ['击杀', team.kills], ['伤害', team.damage]];
    for (const [i, [name, value]] of metrics.entries()) {
      const metricX = x + 90 + i * 164;
      text(name, metricX, 381, 29, label, 145);
      text(value, metricX, 423, 41, white, 145, digits);
    }
    text(team.orders, cx, 462, 27, color, 455);
  }
  rect('#132135', 563, 126, 410, 358);
  text(`第 ${round} 回合`, 768, 162, 34, label, 350);
  text('总比分', 768, 210, 25, label, 350);
  text(seriesScore, 768, 277, 96, gold, 355, digits);
  text(clock, 768, 363, 54, white, 356, digits);
  const status = sim.state === RunState.Fighting && fever ? `${state} · ${fever}` : state;
  text(status, 768, 423, 33, '#a2edce', 370);
  text(`累计 ${total}  ·  最高 ${best}`, 768, 462, 23, label, 370);

  const fieldInfo = [
    ['天气 / 风向', `${weather} · ${windLabel}`],
    ['战场地形', [terrain, buff].filter(Boolean).join(' · ')],
    ['空投补给', supply],
  ];
  for (const [i, [name, value]] of fieldInfo.entries()) {
    const x = 40 + i * 490;
    rect('#142638', x, 500, 476, 84);
    text(name, x + 238, 522, 24, label, 420);
    text(value, x + 238, 556, 34, i === 2 && activeDrop ? gold : white, 420);
  }
  text('战场分布', 768, 609, 27, label, 360);
  s._drawScoreboardMinimap(ctx, sim, activeDrop);
  texture.needsUpdate = true;
}

export function drawScoreboardMinimap(s, ctx, sim, drop) {
  const left = 40, width = 1456, top = 631, height = 99;
  const mapX = x => left + Math.round(x / GAME_WIDTH * width);
  ctx.fillStyle = '#123147'; ctx.fillRect(left, top, width / 2, height);
  ctx.fillStyle = '#392431'; ctx.fillRect(left + width / 2, top, width / 2, height);
  ctx.fillStyle = '#ffffff55'; ctx.fillRect(left + width / 2 - 1, top, 2, height);
  if (drop) {
    ctx.fillStyle = '#ffe18c40';
    ctx.fillRect(mapX(drop.x - AIRDROP_RADIUS), top, width * AIRDROP_RADIUS * 2 / GAME_WIDTH, height);
    ctx.fillStyle = '#ffe18c'; ctx.fillRect(mapX(drop.x) - 8, top + 31, 16, 16);
  }
  ctx.beginPath();
  ctx.strokeStyle = '#b7aa8fb0';
  ctx.lineWidth = 2;
  for (let x = 0; x < GAME_WIDTH; x += 4) {
    const y = top + 73 + ((sim.terrainY[x] ?? 242) - 242) * 0.46;
    if (x === 0) ctx.moveTo(mapX(x), y);
    else ctx.lineTo(mapX(x), y);
  }
  ctx.stroke();
  for (const [side, team] of [sim.leftTeam, sim.rightTeam].entries()) {
    ctx.fillStyle = side === 0 ? '#82d5ff' : '#ff9d9d';
    const castle = mapX(sim.getCastleX(side === 0));
    ctx.fillRect(castle - 11, top + 35, 22, 38);
    for (const unit of team) {
      if (!unit.alive) continue;
      const size = unit.isTroll || unit.role === Role.DragonRider ? 13 : 8;
      const y = top + 48 + Math.max(-24, Math.min(24, (unit.laneOffset + unit.tornado.drift) * 2.1));
      ctx.fillRect(mapX(unit.x) - size / 2, y, size, size);
    }
  }
  if (sim.dragon?.alive) {
    ctx.fillStyle = '#ecc4f8';
    ctx.fillRect(mapX(sim.dragon.x) - 8, top + 11, 16, 13);
  }
}

