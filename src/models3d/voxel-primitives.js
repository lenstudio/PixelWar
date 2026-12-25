import * as THREE from 'three';

// ============================================================================
// Shared Voxel Geometry, Material, Health-Bar & Batching Primitives
// ============================================================================

export const _matCache = new Map();
export const _geoCache = new Map();
export const _sharedMaterials = new Set();
export const _sharedGeometries = new Set();

export function getBasicMat(key, opts) {
  if (_matCache.has(key)) return _matCache.get(key);
  const mat = new THREE.MeshBasicMaterial(opts);
  _matCache.set(key, mat);
  _sharedMaterials.add(mat);
  return mat;
}

export function getLineBasicMat(key, opts) {
  if (_matCache.has(key)) return _matCache.get(key);
  const mat = new THREE.LineBasicMaterial(opts);
  _matCache.set(key, mat);
  _sharedMaterials.add(mat);
  return mat;
}

export function getPlaneGeo(w, h) {
  const key = `plane_${w}_${h}`;
  if (!_geoCache.has(key)) {
    const geo = new THREE.PlaneGeometry(w, h);
    _geoCache.set(key, geo);
    _sharedGeometries.add(geo);
  }
  return _geoCache.get(key);
}

export function getCastleBrickGeo(w, h, d, bottom = 0) {
  const key = `castleBricks_${w}_${h}_${d}_${bottom}`;
  if (!_geoCache.has(key)) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.getAttribute('uv');
    // BoxGeometry has four vertices per face: ±X, ±Y, ±Z. Use world-sized
    // bricks on each face and keep vertical courses aligned across tiers.
    for (let face = 0; face < 6; face++) {
      const horizontal = face < 2 ? d : w;
      const vertical = face === 2 || face === 3 ? d : h;
      const verticalOffset = face === 2 || face === 3 ? 0 : bottom;
      for (let i = face * 4; i < face * 4 + 4; i++) {
        uv.setXY(i, uv.getX(i) * horizontal / 2.1, (uv.getY(i) * vertical + verticalOffset) / 1.05);
      }
    }
    _geoCache.set(key, geo);
    _sharedGeometries.add(geo);
  }
  return _geoCache.get(key);
}

export function getEdgesGeo(boxGeo, key) {
  if (!_geoCache.has(key)) {
    const geo = new THREE.EdgesGeometry(boxGeo);
    _geoCache.set(key, geo);
    _sharedGeometries.add(geo);
  }
  return _geoCache.get(key);
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}


export function getBoxGeo(w, h, d, sx = 1, sy = 1, sz = 1) {
  const key = `box_${w}_${h}_${d}_${sx}_${sy}_${sz}`;
  if (!_geoCache.has(key)) {
    const geo = new THREE.BoxGeometry(w, h, d, sx, sy, sz);
    _geoCache.set(key, geo);
    _sharedGeometries.add(geo);
  }
  return _geoCache.get(key);
}

export function enableShadow(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}


export function batchUnitParts(root, parts) {
  const animatedMeshes = new Set();
  const collect = (value) => {
    if (!value || typeof value !== 'object') return;
    if (value.isObject3D || value.isMaterial) {
      if (value.isMesh) animatedMeshes.add(value);
      return;
    }
    for (const child of Object.values(value)) collect(child);
  };
  collect(parts);

  const visit = (parent) => {
    const batches = new Map();
    for (const mesh of parent.children.slice()) {
      if (!mesh.isMesh) {
        visit(mesh);
        continue;
      }
      if (mesh.isInstancedMesh || animatedMeshes.has(mesh) || !mesh.visible || mesh.children.length || Array.isArray(mesh.material) || mesh.material.transparent) continue;
      const p = mesh.geometry.parameters;
      const plainBox = mesh.geometry.type === 'BoxGeometry' && p.widthSegments === 1 && p.heightSegments === 1 && p.depthSegments === 1;
      const key = `${plainBox ? 'box' : mesh.geometry.id}:${mesh.material.id}:${mesh.castShadow}:${mesh.receiveShadow}`;
      if (!batches.has(key)) batches.set(key, { plainBox, meshes: [] });
      batches.get(key).meshes.push(mesh);
    }
    const instanceMatrix = new THREE.Matrix4();
    const dimensions = new THREE.Vector3();
    for (const { plainBox, meshes } of batches.values()) {
      if (meshes.length < 2) continue;
      const first = meshes[0];
      const combined = new THREE.InstancedMesh(plainBox ? getBoxGeo(1, 1, 1) : first.geometry, first.material, meshes.length);
      combined.castShadow = first.castShadow;
      combined.receiveShadow = first.receiveShadow;
      for (let i = 0; i < meshes.length; i++) {
        meshes[i].updateMatrix();
        instanceMatrix.copy(meshes[i].matrix);
        if (plainBox) {
          const p = meshes[i].geometry.parameters;
          instanceMatrix.scale(dimensions.set(p.width, p.height, p.depth));
        }
        combined.setMatrixAt(i, instanceMatrix);
        parent.remove(meshes[i]);
      }
      combined.instanceMatrix.needsUpdate = true;
      combined.computeBoundingSphere();
      parent.add(combined);
    }
  };
  visit(root);
}

// Small armor fittings and sculpted silhouette details share one cube geometry.
// [width, height, depth, x, y, z, pitch, yaw, roll]
export function addVoxelDetails(parent, material, details, castShadow = false) {
  for (const [width, height, depth, x, y, z, pitch = 0, yaw = 0, roll = 0] of details) {
    const mesh = enableShadow(new THREE.Mesh(getBoxGeo(1, 1, 1), material), castShadow, true);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    mesh.rotation.set(pitch, yaw, roll);
    parent.add(mesh);
  }
}

// A stepped trailing edge gives the two wing joints a readable silhouette in flight.
export function addWingWeb(parent, material, sign, chord, span, leadingX, height, steps) {
  const stripWidth = span / steps.length;
  addVoxelDetails(parent, material, steps.map((fraction, i) => {
    const width = chord * fraction;
    return [width, 0.08, stripWidth, leadingX - width / 2, height, sign * (i + 0.5) * stripWidth];
  }), true);
}


export function smoothStep(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

// Attack timers start at impact. Render a readable follow-through and recovery
// rather than swinging repeatedly for the whole duration of the flash.
export function impactPose(timer, duration = 0.24) {
  if (timer <= 0) return 0;
  return smoothStep(timer / duration);
}

// Per-unit geometry/materials can be disposed when an idle pool is full. Cached
// block geometry, textures and shared materials remain owned by the model module.
