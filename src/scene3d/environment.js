import * as THREE from 'three';
import {
  FIELD_COLUMNS as VOXEL_COLS,
  FIELD_ROWS as VOXEL_ROWS,
  GAME_WIDTH,
  ROAD_STRETCH,
  MagicElement,
  ELEMENTAL_TERRAIN_CENTERS,
  ELEMENTAL_TERRAIN_RADIUS,
  gameToWorldX,
  gameToWorldY,
  laneToWorldZ,
} from '../constants.js';
import { voxelProp } from '../models3d.js';
import { TERRAIN_HALF_Z, VOXEL_STEP_Y, makePrng, quantizeColumnY } from './constants.js';

export function softenBackdrop(s) {
  const materials = new Set();
  s.sceneryGroup.traverse((obj) => {
    if (!obj.isMesh) return;
    for (const mat of [].concat(obj.material)) {
      if (!mat.fog || mat.transparent || mat.isMeshBasicMaterial) continue;
      materials.add(mat);
    }
  });
  // Scenery and terrain share textures. Only haze fragments beyond the arena.
  for (const mat of materials) {
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying float vLandscapeZ;\n' + shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        vec4 local = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          local = instanceMatrix * local;
        #endif
        vLandscapeZ = (modelMatrix * local).z;`);
      shader.fragmentShader = 'varying float vLandscapeZ;\n' + shader.fragmentShader.replace('#include <fog_fragment>', `
        #include <fog_fragment>
        #ifdef USE_FOG
          float distanceFade = smoothstep(18.0, 88.0, vFogDepth);
          float mist = smoothstep(9.6, 24.0, -vLandscapeZ) * distanceFade;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 0.31 * mist);
        #endif`);
    };
  }
}

export function buildSky(s) {
  // A screen-space sky has no world-space edges for the camera to clip.
  s.skyUniforms = {
    topColor: { value: new THREE.Color(0x4389d6) },
    bottomColor: { value: new THREE.Color(0xfff2d8) },
    sunshine: { value: 1 },
    sunPosition: { value: new THREE.Vector3(50, 56, -120) },
    inverseProjection: { value: s.camera.projectionMatrixInverse },
    cameraWorld: { value: s.camera.matrixWorld },
  };
  s.scene.background = s.skyUniforms.topColor.value.clone();
  const skyGeo = new THREE.BufferGeometry();
  skyGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const skyMat = new THREE.ShaderMaterial({
    uniforms: s.skyUniforms,
    vertexShader: `
      varying vec2 vScreen;
      void main() {
        vScreen = position.xy;
        gl_Position = vec4(vScreen, 1.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      uniform float sunshine;
      uniform vec3 sunPosition;
      uniform mat4 inverseProjection;
      uniform mat4 cameraWorld;
      varying vec2 vScreen;
      void main() {
        vec3 viewRay = (inverseProjection * vec4(vScreen, 1.0, 1.0)).xyz;
        vec3 ray = normalize(mat3(cameraWorld) * viewRay);
        float h = smoothstep(-0.11, 0.43, ray.y);
        vec3 sky = mix(bottomColor, topColor, sqrt(h));
        float alignment = max(0.0, dot(ray, normalize(sunPosition - cameraPosition)));
        sky += vec3(1.0, 0.77, 0.41) * sunshine * (0.24 * pow(alignment, 42.0) + 0.6 * pow(alignment, 320.0));
        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }
    `,
    depthTest: false,
    depthWrite: false,
  });
  s.skyDome = new THREE.Mesh(skyGeo, skyMat);
  s.skyDome.frustumCulled = false;
  s.skyDome.renderOrder = -100;
  s.scene.add(s.skyDome);

  // Square pixel Minecraft Sun + outer square glow halo
  s.sunGroup = new THREE.Group();
  s.sunDisc = new THREE.Mesh(
    new THREE.BoxGeometry(13.5, 13.5, 0.4),
    new THREE.MeshBasicMaterial({ map: s.mcTex.sun, fog: false })
  );
  s.sunGlow = new THREE.Mesh(
    new THREE.BoxGeometry(19.5, 19.5, 0.2),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.26,
      fog: false,
      depthWrite: false,
    })
  );
  s.sunGlow.position.z = -0.3;
  s.sunGroup.add(s.sunDisc, s.sunGlow);
  s.sunGroup.position.copy(s.skyUniforms.sunPosition.value);
  s.sunGroup.lookAt(0, 16, 0);
  s.scene.add(s.sunGroup);

  // Square pixel Minecraft Moon (opposite side, visible in Storm / Fever dusk)
  s.moonDisc = new THREE.Mesh(
    new THREE.BoxGeometry(10.5, 10.5, 0.4),
    new THREE.MeshBasicMaterial({
      map: s.mcTex.moon,
      transparent: true,
      opacity: 0.0,
      fog: false,
    })
  );
  s.moonDisc.position.set(-54, 48, -118);
  s.moonDisc.lookAt(0, 16, 0);
  s.moonDisc.visible = false;
  s.scene.add(s.moonDisc);

  // Stack stepped lobes around a shared cloud base. The cooler undersides
  // stay readable from below even when the weather dims the sun.
  s.clouds = [];
  s.cloudMat = new THREE.MeshBasicMaterial();
  const random = makePrng(1709);
  const banks = [
    [-98,41,-113], [-68,39,-89], [-30,44,-124], [10,39,-100], [72,42,-116], [98,38,-78],
    [-82,46,-34], [-21,40,-53], [40,37,-60], [86,43,-48],
    [-65,46,44], [-12,42,67], [36,45,58], [88,42,52],
  ];
  for (const [x,y,z] of banks) {
    const blocks = [];
    const puff = (cx,cz,r,h) => {
      for (let j=0; j<h; j++) {
        const fraction = (j+0.5)/h;
        const radius = Math.round(r*Math.sqrt(1-(fraction*1.48-0.5)**2));
        const color = j===0 ? 0xc0d5eb : fraction<0.45 ? 0xddebf9 : fraction<0.7 ? 0xf3f8ff : 0xfffdf5;
        blocks.push([color,cx,j+0.5,cz, radius*2,1,radius*1.25],
          [color,cx,j+0.5,cz, radius*1.4,1,radius*1.78]);
      }
    };
    puff(-8,-1,5,4+Math.floor(random()*3));
    puff(-2,0,7,8+Math.floor(random()*4));
    puff(5,-1,5,5+Math.floor(random()*3));
    puff(9,1,4,3);
    puff(2,4,4,4);
    const cGroup = voxelProp(blocks,s.cloudMat);
    cGroup.receiveShadow = false;
    cGroup.position.set(x,y,z);
    cGroup.scale.setScalar(0.64+random()*0.57);
    cGroup.rotation.y = random()*0.75-0.38;
    s.scene.add(cGroup);
    s.clouds.push({ group: cGroup, speed: 0.4+random()*0.42 });
  }
}

export function buildLights(s) {
  s.hemiLight = new THREE.HemisphereLight(0xe1efff, 0xd0ab89, 1.32);
  s.scene.add(s.hemiLight);

  s.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.92);
  s.sunLight.position.set(44, 66, 48);
  s.sunLight.castShadow = true;
  s.sunLight.shadow.mapSize.set(2048, 2048);
  s.sunLight.shadow.camera.near = 10;
  s.sunLight.shadow.camera.far = 195;
  const d = 52;
  s.sunLight.shadow.camera.left = -d;
  s.sunLight.shadow.camera.right = d;
  s.sunLight.shadow.camera.top = 34;
  s.sunLight.shadow.camera.bottom = -20;
  s.sunLight.shadow.bias = -0.0005;
  s.sunLight.shadow.normalBias = 0.035;
  s.scene.add(s.sunLight);

  // Subtle cool sky fill from opposite angle so shadowed block faces stay readable
  s.rimLight = new THREE.DirectionalLight(0xaad7ff, 0.86);
  s.rimLight.position.set(-42, 30, -36);
  s.scene.add(s.rimLight);

  // Dynamic lightning flash light
  s.lightningLight = new THREE.PointLight(0xe0f2fe, 0, 130, 1.2);
  s.lightningLight.position.set(0, 32, 8);
  s.scene.add(s.lightningLight);
}

export function buildTerrain(s) {
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  s._voxelBoxGeo = unitBox;
  s._dummyObj = new THREE.Object3D();
  s._terrainSwapMatrix = new THREE.Matrix4();
  s._terrainColumns = Array.from({ length: VOXEL_COLS }, () => []);
  s._terrainBatches = [];

  const maxTop = VOXEL_COLS * VOXEL_ROWS;
  const maxCliff = (VOXEL_COLS * 2 + VOXEL_ROWS * 2) * 8; // generous capacity for deep craters/cliffs

  const makeInst = (mat, cap, castShadow = false) => {
    const im = new THREE.InstancedMesh(unitBox, mat, cap);
    im.count = 0;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.receiveShadow = true;
    im.castShadow = castShadow;
    im.frustumCulled = false;
    im.terrainBlocks = [];
    s._terrainBatches.push(im);
    s.scene.add(im);
    return im;
  };

  s.terrainGrassInst = makeInst(s.mcMats.grassBlock, maxTop);
  s.terrainPathInst = makeInst(s.mcMats.dirtPath, maxTop);
  s.terrainStoneBrickInst = makeInst(s.mcMats.stoneBricks, maxTop + maxCliff);
  s.terrainCobbleInst = makeInst(s.mcMats.cobblestone, maxTop + maxCliff);
  s.terrainDirtInst = makeInst(s.mcMats.dirt, maxTop + maxCliff);
  s.terrainStoneInst = makeInst(s.mcMats.stone, maxCliff * 2);
  s.terrainIvyInst = makeInst(s.mcMats.oakLeaves, VOXEL_COLS * 4);
  s.terrainSandInst = makeInst(s.mcMats.sand, maxTop);
  s.terrainSnowInst = makeInst(s.mcMats.snow, maxTop);
  s.elementalSurface = {
    [MagicElement.Ice]: s.terrainSnowInst,
    [MagicElement.Poison]: makeInst(new THREE.MeshLambertMaterial({ color: 0x658431 }), maxTop),
    [MagicElement.Thunder]: makeInst(new THREE.MeshLambertMaterial({ color: 0x7866ab }), maxTop),
    [MagicElement.Wind]: makeInst(new THREE.MeshLambertMaterial({ color: 0x599b88 }), maxTop),
  };
}

export function updateTerrain(s, terrainY, terrainBaseline = null, newRound = false, profile = 'rolling', elementalTerrain = [], rise = 1) {
  if (!terrainY || terrainY.length === 0) return false;

  let rebuildAll = !s._terrainInitialized || newRound;
  const changedColumns = [];
  const flatY = rise < 1 ? quantizeColumnY(s, gameToWorldY(Math.max(...terrainY))) - VOXEL_STEP_Y : 0;
  // 1. Sample & quantize each 1-block X column to crisp voxel half-slab steps
  let minWy = Infinity;
  for (let ix = 0; ix < VOXEL_COLS; ix++) {
    // Sample the centre of each world column on the simulation grid.
    const gameX = Math.min(GAME_WIDTH - 1, Math.floor((ix + 0.5) * (GAME_WIDTH / VOXEL_COLS)));
    const rawWy = gameToWorldY(terrainY[gameX]);
    const qy = quantizeColumnY(s, THREE.MathUtils.lerp(flatY, rawWy, rise));
    s._nextColumnTopY[ix] = qy;
    if (qy !== s._columnTopY[ix]) changedColumns.push(ix);
    if (qy < minWy) minWy = qy;
  }

  // Record initial pristine baseline heights to detect catapult craters
  if (newRound || !s._baselineTopY) {
    s._baselineTopY = new Float32Array(VOXEL_COLS);
    for (let ix = 0; ix < VOXEL_COLS; ix++) {
      const gameX = Math.min(GAME_WIDTH - 1, Math.floor((ix + 0.5) * (GAME_WIDTH / VOXEL_COLS)));
      s._baselineTopY[ix] = terrainBaseline?.length
        ? quantizeColumnY(s, gameToWorldY(terrainBaseline[gameX]))
        : s._nextColumnTopY[ix];
    }
    rebuildAll = true;
  } else if (terrainBaseline?.length) {
    const changedSet = changedColumns.length ? new Set(changedColumns) : null;
    for (let ix = 0; ix < VOXEL_COLS; ix++) {
      const gameX = Math.min(GAME_WIDTH - 1, Math.floor((ix + 0.5) * (GAME_WIDTH / VOXEL_COLS)));
      const nextBase = quantizeColumnY(s, gameToWorldY(terrainBaseline[gameX]));
      if (nextBase !== s._baselineTopY[ix]) {
        s._baselineTopY[ix] = nextBase;
        if (!changedSet?.has(ix)) changedColumns.push(ix);
      }
    }
  }

  const baseY = Math.floor(Math.max(0.5, Math.min(4.0, minWy - 2.5)));
  if (s.terrainBaseY !== baseY) rebuildAll = true;
  if (!rebuildAll && !changedColumns.length) return false;
  s.terrainBaseY = baseY;
  s._columnTopY.set(s._nextColumnTopY);
  s._terrainInitialized = true;

  const dummy = s._dummyObj;
  const changedBatches = new Set();
  const markMatrix = (inst, index) => {
    if (!rebuildAll) inst.instanceMatrix.addUpdateRange(index * 16, 16);
    changedBatches.add(inst);
  };

  // Keep the material batches dense and update only changed voxel columns. A
  // removed instance is replaced by the last one from its batch, preserving all
  // remaining records and avoiding drawing invisible holes.
  if (rebuildAll) {
    for (const inst of s._terrainBatches) {
      inst.terrainBlocks.length = 0;
      inst.count = 0;
      inst.instanceMatrix.clearUpdateRanges();
    }
    for (let ix = 0; ix < VOXEL_COLS; ix++) {
      s._terrainColumns[ix].length = 0;
    }
  } else {
    for (const ix of changedColumns) {
      const column = s._terrainColumns[ix];
      for (const block of column) {
        const { inst, index } = block;
        const batch = inst.terrainBlocks;
        const last = batch.pop();
        if (last !== block) {
          inst.getMatrixAt(last.index, s._terrainSwapMatrix);
          inst.setMatrixAt(index, s._terrainSwapMatrix);
          batch[index] = last;
          last.index = index;
          markMatrix(inst, index);
        }
        inst.count = batch.length;
      }
      column.length = 0;
    }
  }

  const pushBlock = (column, inst, x, y, z, sy = 1, sx = 1, sz = 1) => {
    const index = inst.terrainBlocks.length;
    if (index >= inst.instanceMatrix.count) return;
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    inst.setMatrixAt(index, dummy.matrix);
    const block = { inst, index };
    inst.terrainBlocks.push(block);
    column.push(block);
    inst.count = index + 1;
    markMatrix(inst, index);
  };

  // Rebuild damaged columns only, barring a fresh round or a changed terrain base.
  const columns = rebuildAll ? s._terrainColumns.keys() : changedColumns;
  for (const ix of columns) {
    const column = s._terrainColumns[ix];
    const wx = ix + 0.5 - VOXEL_COLS / 2;
    const topY = s._columnTopY[ix];
    const craterDepth = rise === 1 ? (s._baselineTopY[ix] ?? topY) - topY : 0;
    const isCastlePad = ix < 11 || ix >= VOXEL_COLS - 11;
    const gameX = (ix + 0.5) * GAME_WIDTH / VOXEL_COLS;
    const terrainSide = gameX < GAME_WIDTH / 2 ? 0 : 1;
    const elementalSurface = Math.abs(gameX - ELEMENTAL_TERRAIN_CENTERS[terrainSide]) <= ELEMENTAL_TERRAIN_RADIUS
      ? s.elementalSurface[elementalTerrain[terrainSide]] : null;

    for (let iz = 0; iz < VOXEL_ROWS; iz++) {
      const wz = -TERRAIN_HALF_Z + 0.5 + iz; // -9..+9
      const absZ = Math.abs(wz);
      const hash = ((ix * 73856093) ^ (iz * 19349663)) >>> 0;

      // Top block center is at topY - 0.5 so its top face sits at exact topY!
      const cy = topY - 0.5;

      if (elementalSurface && hash % 7 !== 0) {
        pushBlock(column, elementalSurface, wx, cy, wz);
      } else if (isCastlePad && absZ <= 4.5) {
        // Stone-brick & cobblestone foundation courtyard under Left & Right castles
        if ((hash % 3) === 0) {
          pushBlock(column, s.terrainCobbleInst, wx, cy, wz);
        } else {
          pushBlock(column, s.terrainStoneBrickInst, wx, cy, wz);
        }
      } else if (craterDepth >= 0.95 && absZ <= 5.5) {
        // Deep crater exposes cobblestone / dirt
        if ((hash % 3) === 0) {
          pushBlock(column, s.terrainCobbleInst, wx, cy, wz);
        } else {
          pushBlock(column, s.terrainDirtInst, wx, cy, wz);
        }
      } else if (craterDepth >= 0.45 && absZ <= 4.5) {
        // Shallow crater exposes dirt
        pushBlock(column, s.terrainDirtInst, wx, cy, wz);
      } else if (absZ <= 3.5) {
        // Worn sandstone lane with a small inset diamond at midfield.
        const diamond = Math.abs(wx) + absZ === 2.5;
        const path = profile === 'terraces' ? s.terrainCobbleInst : s.terrainPathInst;
        pushBlock(column, diamond ? s.terrainStoneBrickInst : path, wx, cy, wz);
      } else if (absZ <= 4.5) {
        pushBlock(column, s.terrainStoneBrickInst, wx, cy, wz);
      } else {
        let surface = s.terrainGrassInst;
        if (profile === 'dunes') surface = hash % 7 === 0 ? s.terrainDirtInst : s.terrainSandInst;
        else if (profile === 'snowfield') surface = hash % 9 === 0 ? s.terrainCobbleInst : s.terrainSnowInst;
        else if (profile === 'terraces' && hash % 4 < 3) surface = s.terrainCobbleInst;
        else if (profile === 'basin' && s._baselineTopY[ix] < 7 && hash % 4 < 3) surface = s.terrainDirtInst;
        pushBlock(column, surface, wx, cy, wz);
      }

      // Fill vertical cliff skirt below the top block on perimeter edges (front, back, left, right)
      const isEdge = iz === 0 || iz === VOXEL_ROWS - 1 || ix === 0 || ix === VOXEL_COLS - 1;
      if (isEdge) {
        const underTop = topY - 1.0;
        const depth = Math.max(0, underTop - baseY);
        // Ivy clings to the retaining wall and follows the lip after impacts.
        if (absZ === 9 && depth > 1 && Math.sin(ix * 0.73) + Math.cos(ix * 0.31) > 0.36) {
          const length = Math.min(depth, 1.1 + (hash % 8) * 0.39);
          const front = Math.sign(wz);
          pushBlock(column, s.terrainIvyInst, wx, underTop + 0.45, wz + front * 0.52, 0.84, 1, 0.42);
          pushBlock(column, s.terrainIvyInst, wx, underTop - length / 2, wz + front * 0.53, length, 0.58, 0.24);
        }
        const layers = Math.ceil(depth);
        for (let ly = 0; ly < layers; ly++) {
          const blockTop = underTop - ly;
          const h = Math.min(1, blockTop - baseY);
          if (h <= 0.02) break;
          const by = blockTop - h * 0.5;
          if (ly === 0) {
            // Sub-surface dirt layer right beneath grass/path
            pushBlock(column, s.terrainDirtInst, wx, by, wz, h);
          } else if (ly === 1 || (ix % 6 === 0 && absZ > 8)) {
            pushBlock(column, s.terrainStoneBrickInst, wx, by, wz, h);
          } else {
            pushBlock(column, s.terrainStoneInst, wx, by, wz, h);
          }
        }
      }
    }
  }

  for (const inst of changedBatches) inst.instanceMatrix.needsUpdate = true;

  if (s.sceneryGroup) {
    s.sceneryGroup.position.y = baseY;
  }
  return true;
}

export function getTerrainWorldY(s, sim, wx, wz = 0) {
  const terrainY = sim?.terrainY;
  if (!terrainY || terrainY.length === 0) return 5.5;
  const ix = Math.max(0, Math.min(VOXEL_COLS - 1, Math.floor(wx + VOXEL_COLS * 0.5)));
  if (s.lastTerrainVersion === (sim.terrainVersion ?? 0) && s._columnTopY) {
    return s._columnTopY[ix];
  }
  const gameX = Math.min(GAME_WIDTH - 1, Math.floor((ix + 0.5) * (GAME_WIDTH / VOXEL_COLS)));
  return s._quantizeColumnY(gameToWorldY(terrainY[gameX]));
}
