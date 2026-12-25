import * as THREE from 'three';
import {
  FIELD_COLUMNS,
  GAME_WIDTH,
  ArrowKind,
  ARROW_MAGIC_ELEMENT,
  MagicElement,
  MAGIC_ELEMENT_META,
  gameToWorldX,
  gameToWorldY,
  laneToWorldZ,
} from '../constants.js';
import {
  _matCache,
  _sharedMaterials,
  _sharedGeometries,
  getBasicMat,
  getBoxGeo,
  enableShadow,
} from './voxel-primitives.js';
import { PALETTE, voxelMat } from './palette-textures.js';

// ============================================================================
// 7. Pixelated Minecraft Projectiles & Stuck Arrows
// ============================================================================

export function createProjectileMesh(kind) {
  const group = new THREE.Group();
  if (kind === ArrowKind.Boulder) {
    // Chunky Minecraft Cobblestone Boulder (clustered cubes, zero dodecahedrons)
    const cobbleMat = voxelMat(PALETTE.cobble, { tex: 'cobblestone', roughness: 0.96 });
    const darkStoneMat = voxelMat(PALETTE.stoneDark, { tex: 'crackedStoneBricks', roughness: 0.96 });
    const core = enableShadow(new THREE.Mesh(getBoxGeo(0.95, 0.95, 0.95), cobbleMat));
    const chunkA = enableShadow(new THREE.Mesh(getBoxGeo(0.55, 0.55, 0.55), darkStoneMat));
    chunkA.position.set(0.32, 0.24, 0.22);
    const chunkB = enableShadow(new THREE.Mesh(getBoxGeo(0.48, 0.48, 0.48), cobbleMat));
    chunkB.position.set(-0.28, -0.22, -0.24);
    group.add(core, chunkA, chunkB);
  } else {
    const isFire = kind === ArrowKind.Fire;
    const isIce = kind === ArrowKind.Ice;
    const isPoison = kind === ArrowKind.Poison;
    const shaft = new THREE.Mesh(
      getBoxGeo(1.75, 0.09, 0.09),
      voxelMat(isFire ? PALETTE.oakLog : PALETTE.oakPlank, { tex: isFire ? 'oakLog' : 'oakPlanks' })
    );
    group.add(shaft);

    // Stepped voxel arrowhead (flint/iron, fire, ice, or poison)
    const tipMat = isFire
      ? voxelMat(PALETTE.fireCore, { emissive: PALETTE.fireOuter, emissiveIntensity: 2.4, roughness: 0.2 })
      : isIce
        ? voxelMat(0xe0f2fe, { emissive: 0x38bdf8, emissiveIntensity: 2.0, roughness: 0.15 })
        : isPoison
          ? voxelMat(0xd9f99d, { emissive: 0x22c55e, emissiveIntensity: 2.0, roughness: 0.25 })
          : voxelMat(PALETTE.steel, { tex: 'ironBlock', metalness: 0.72, roughness: 0.35 });
    const tipBase = new THREE.Mesh(getBoxGeo(0.18, 0.22, 0.22), tipMat);
    tipBase.position.x = 0.86;
    const tipPoint = new THREE.Mesh(getBoxGeo(0.2, 0.12, 0.12), tipMat);
    tipPoint.position.x = 1.02;
    group.add(tipBase, tipPoint);

    // Crossed pixel feather fletching
    const fletchColor = isFire ? 0xf97316 : isIce ? 0x38bdf8 : isPoison ? 0x4ade80 : 0xf8fafc;
    const fletchEmissive = isFire ? 0xea580c : isIce ? 0x0ea5e9 : isPoison ? 0x16a34a : 0x000000;
    const fletchMat = voxelMat(fletchColor, {
      emissive: fletchEmissive,
      emissiveIntensity: (isFire || isIce || isPoison) ? 1.1 : 0,
      roughness: 0.9,
    });
    const fletchV = new THREE.Mesh(getBoxGeo(0.38, 0.26, 0.05), fletchMat);
    fletchV.position.x = -0.78;
    const fletchH = new THREE.Mesh(getBoxGeo(0.38, 0.05, 0.26), fletchMat);
    fletchH.position.x = -0.78;
    group.add(fletchV, fletchH);

    if (isFire || isIce || isPoison) {
      const auraColor = isFire ? 0xf97316 : isIce ? 0x7dd3fc : 0x4ade80;
      const auraMat = new THREE.MeshBasicMaterial({ color: auraColor, transparent: true, opacity: 0.72 });
      const aura1 = new THREE.Mesh(getBoxGeo(0.42, 0.34, 0.34), auraMat);
      aura1.position.x = 0.72;
      const aura2 = new THREE.Mesh(getBoxGeo(0.3, 0.24, 0.24), auraMat);
      aura2.position.x = 0.35;
      group.add(aura1, aura2);
    }
  }
  return group;
}

export function createStuckArrowMesh() {
  const group = new THREE.Group();
  const shaft = new THREE.Mesh(
    getBoxGeo(1.28, 0.08, 0.08),
    voxelMat(PALETTE.oakPlank, { tex: 'oakPlanks' })
  );
  const fletchMat = voxelMat(0xf8fafc, { roughness: 0.9 });
  const fletchV = new THREE.Mesh(getBoxGeo(0.28, 0.2, 0.04), fletchMat);
  fletchV.position.x = -0.56;
  const fletchH = new THREE.Mesh(getBoxGeo(0.28, 0.04, 0.2), fletchMat);
  fletchH.position.x = -0.56;
  group.add(shaft, fletchV, fletchH);
  return group;
}

// ============================================================================
// 8. Instanced Projectile Batch Renderer
// ============================================================================

const _projMat4 = new THREE.Matrix4();
const _projPos = new THREE.Vector3();
const _projQuat = new THREE.Quaternion();
const _projEuler = new THREE.Euler();
const _projScale = new THREE.Vector3(1, 1, 1);

function mergeColoredBoxes(specs) {
  const positions = [];
  const normals = [];
  const colors = [];
  const c = new THREE.Color();

  for (let i = 0; i < specs.length; i++) {
    const [w, h, d, ox, oy, oz, hex] = specs[i];
    const box = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    const posAttr = box.attributes.position;
    const normAttr = box.attributes.normal;
    c.setHex(hex);
    for (let v = 0; v < posAttr.count; v++) {
      positions.push(posAttr.getX(v) + ox, posAttr.getY(v) + oy, posAttr.getZ(v) + oz);
      normals.push(normAttr.getX(v), normAttr.getY(v), normAttr.getZ(v));
      colors.push(c.r, c.g, c.b);
    }
    box.dispose();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  _sharedGeometries.add(geo);
  return geo;
}

function buildArrowKindGeometry(kind) {
  if (kind === ArrowKind.Boulder) {
    return mergeColoredBoxes([
      [0.95, 0.95, 0.95, 0, 0, 0, PALETTE.cobble],
      [0.55, 0.55, 0.55, 0.32, 0.24, 0.22, PALETTE.stoneDark],
      [0.48, 0.48, 0.48, -0.28, -0.22, -0.24, PALETTE.cobble],
    ]);
  }
  const isFire = kind === ArrowKind.Fire;
  const isIce = kind === ArrowKind.Ice;
  const isPoison = kind === ArrowKind.Poison;
  const elementColor = isFire || isIce || isPoison ? undefined : MAGIC_ELEMENT_META[ARROW_MAGIC_ELEMENT[kind]]?.hex;
  const shaftHex = isFire ? PALETTE.oakLog : PALETTE.oakPlank;
  const tipHex = elementColor ?? (isFire ? PALETTE.fireCore : isIce ? 0xe0f2fe : isPoison ? 0xd9f99d : PALETTE.steel);
  const fletchHex = elementColor ?? (isFire ? 0xf97316 : isIce ? 0x38bdf8 : isPoison ? 0x4ade80 : 0xf8fafc);
  const specs = [
    [1.75, 0.09, 0.09, 0, 0, 0, shaftHex],
    [0.18, 0.22, 0.22, 0.86, 0, 0, tipHex],
    [0.2, 0.12, 0.12, 1.02, 0, 0, tipHex],
    [0.38, 0.26, 0.05, -0.78, 0, 0, fletchHex],
    [0.38, 0.05, 0.26, -0.78, 0, 0, fletchHex],
  ];
  if (isFire || isIce || isPoison || elementColor) {
    const auraHex = elementColor ?? (isFire ? 0xf97316 : isIce ? 0x7dd3fc : 0x4ade80);
    specs.push([0.36, 0.28, 0.28, 0.72, 0, 0, auraHex]);
    specs.push([0.24, 0.2, 0.2, 0.35, 0, 0, auraHex]);
  }
  return mergeColoredBoxes(specs);
}

export function createProjectileBatches(maxArrows = 256, maxStuckArrows = 160) {
  const group = new THREE.Group();
  const matMatteKey = 'proj_mat_lambert_vc';
  if (!_matCache.has(matMatteKey)) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    _matCache.set(matMatteKey, m);
    _sharedMaterials.add(m);
  }
  const matMatte = _matCache.get(matMatteKey);

  const matGlowKey = 'proj_mat_basic_vc';
  if (!_matCache.has(matGlowKey)) {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true });
    _matCache.set(matGlowKey, m);
    _sharedMaterials.add(m);
  }
  const matGlow = _matCache.get(matGlowKey);

  const kinds = [
    [ArrowKind.Normal, false],
    [ArrowKind.Fire, true],
    [ArrowKind.Ice, true],
    [ArrowKind.Poison, true],
    [ArrowKind.Thunder, true],
    [ArrowKind.Earth, true],
    [ArrowKind.Wind, true],
    [ArrowKind.Boulder, false],
  ];

  const arrowBatches = {};
  for (const [kind, isGlow] of kinds) {
    const geo = buildArrowKindGeometry(kind);
    const mesh = new THREE.InstancedMesh(geo, isGlow ? matGlow : matMatte, maxArrows);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    arrowBatches[kind] = mesh;
  }

  const stuckGeo = mergeColoredBoxes([
    [1.28, 0.08, 0.08, 0, 0, 0, PALETTE.oakPlank],
    [0.28, 0.2, 0.04, -0.56, 0, 0, 0xf8fafc],
    [0.28, 0.04, 0.2, -0.56, 0, 0, 0xf8fafc],
  ]);
  const stuckBatch = new THREE.InstancedMesh(stuckGeo, matMatte, maxStuckArrows);
  stuckBatch.count = 0;
  stuckBatch.frustumCulled = false;
  stuckBatch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(stuckBatch);

  return { group, arrowBatches, stuckBatch, maxArrows, maxStuckArrows };
}

export function updateProjectileBatches(batches, sim) {
  if (!batches || !sim) return;
  const { arrowBatches, stuckBatch, maxArrows, maxStuckArrows } = batches;
  const counts = {
    [ArrowKind.Normal]: 0,
    [ArrowKind.Fire]: 0,
    [ArrowKind.Ice]: 0,
    [ArrowKind.Poison]: 0,
    [ArrowKind.Thunder]: 0,
    [ArrowKind.Earth]: 0,
    [ArrowKind.Wind]: 0,
    [ArrowKind.Boulder]: 0,
  };

  const arrows = sim.arrows;
  if (arrows) {
    for (let i = 0; i < arrows.length; i++) {
      const a = arrows[i];
      if (!a || a.active === false) continue;
      const kind = arrowBatches[a.kind] ? a.kind : ArrowKind.Normal;
      const idx = counts[kind];
      if (idx >= maxArrows) continue;
      const wx = gameToWorldX(a.x);
      const wy = gameToWorldY(a.y);
      const wz = laneToWorldZ(a.laneOffset ?? 0);
      _projPos.set(wx, wy, wz);
      if (kind === ArrowKind.Boulder) {
        const spin = (a.age ?? 0) * 6.5;
        _projEuler.set(spin * 0.7, spin * 0.5, -spin);
        _projScale.setScalar(a.scale ?? 1);
      } else {
        const vx = a.vx ?? 1;
        const vy = -(a.vy ?? 0);
        if (a.fromSpectator) {
          const dx = vx * FIELD_COLUMNS / GAME_WIDTH;
          const dz = laneToWorldZ(a.laneSpeed);
          _projEuler.set(0, Math.atan2(-dz, dx), Math.atan2(vy * 0.2, Math.hypot(dx, dz)), 'YZX');
        } else {
          _projEuler.set(0, 0, Math.atan2(vy, vx), 'XYZ');
        }
        _projScale.setScalar(1);
      }
      _projQuat.setFromEuler(_projEuler);
      _projMat4.compose(_projPos, _projQuat, _projScale);
      arrowBatches[kind].setMatrixAt(idx, _projMat4);
      counts[kind] = idx + 1;
    }
  }

  for (const kind in arrowBatches) {
    const mesh = arrowBatches[kind];
    const count = counts[kind] | 0;
    mesh.count = count;
    if (count > 0) {
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, count * 16);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  const stuck = sim.stuckArrows;
  let stuckCount = 0;
  if (stuck) {
    for (let i = 0; i < stuck.length && stuckCount < maxStuckArrows; i++) {
      const s = stuck[i];
      if (!s) continue;
      const wx = gameToWorldX(s.x);
      const wy = gameToWorldY(s.y);
      const wz = laneToWorldZ(s.laneOffset ?? 0);
      _projPos.set(wx, wy, wz);
      _projEuler.set(0, 0, s.angle ?? 0);
      _projScale.setScalar(1);
      _projQuat.setFromEuler(_projEuler);
      _projMat4.compose(_projPos, _projQuat, _projScale);
      stuckBatch.setMatrixAt(stuckCount, _projMat4);
      stuckCount++;
    }
  }
  stuckBatch.count = stuckCount;
  if (stuckCount > 0) {
    stuckBatch.instanceMatrix.clearUpdateRanges();
    stuckBatch.instanceMatrix.addUpdateRange(0, stuckCount * 16);
    stuckBatch.instanceMatrix.needsUpdate = true;
  }
}
