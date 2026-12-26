import * as THREE from 'three';
import {
  AIRDROP_RADIUS,
  AIRDROP_DESCENT,
  FEVER_TIME,
  FOREST_SIGN_FLIGHT_TIME,
  FRONT_STANDS as FOREST_STANDS,
  GAME_WIDTH,
  RunState,
  gameToWorldX,
  gameToWorldY,
  laneToWorldZ,
} from '../constants.js';
import { voxelProp } from '../models3d.js';
import {
  CROWD_THROW_POSE_TIME,
  FOREST_CAMERA_X,
  FOREST_SIGN,
  MOAT_HALF_WIDTH,
  MOAT_BANK_Z,
  MOAT_BACK_BANK_Z,
  FOREST_POND,
  TERRAIN_HALF_Z,
  createPixelTexture,
  makePrng,
  getOutsideGroundY,
  standGroundOffset,
} from './constants.js';

export function buildArenaMoat(s, terraceY, makeBox) {
  const width = MOAT_HALF_WIDTH * 2;
  const near = MOAT_BANK_Z - 0.24;
  const far = TERRAIN_HALF_Z;
  const depth = near - far;
  const backNear = -TERRAIN_HALF_Z;
  const backFar = MOAT_BACK_BANK_Z + 0.24;
  const backDepth = backNear - backFar;
  const sideWidth = MOAT_HALF_WIDTH - 50;
  const sideZSpan = far - backFar;
  const waterY = terraceY * 0.63;

  const makeWaterStrip = (w, d, cx, cz, mat) => {
    const geo = new THREE.PlaneGeometry(w, d);
    const uvScale = Math.max(1, w / Math.max(1, d));
    for (let i = 0; i < geo.attributes.uv.count; i++) {
      geo.attributes.uv.setX(i, geo.attributes.uv.getX(i) * uvScale);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, waterY, cz);
    mesh.rotation.x = -Math.PI / 2;
    s.arenaSceneryGroup.add(mesh);
    return mesh;
  };

  const waterMat = s.mcMats.water.clone();
  waterMat.opacity = 0.66;
  // Front (+Z) moat channel
  s.moatWater = makeWaterStrip(width, depth, 0, (far + near) / 2, waterMat);
  // Back (-Z) moat channel
  makeWaterStrip(width, backDepth, 0, (backFar + backNear) / 2, waterMat);
  // Left (-X) & right (+X) moat channels connecting back to front
  for (const side of [-1, 1]) {
    makeWaterStrip(sideWidth, sideZSpan, side * (50 + sideWidth / 2), (backFar + far) / 2, waterMat);
  }

  const { cobblestone, stoneBricks } = s.mcMats;
  const stoneCount = 28;
  const section = width / stoneCount;
  for (let i = 0; i < stoneCount; i++) {
    const x = -MOAT_HALF_WIDTH + (i + 0.5) * section;
    // Front stone bank & coping
    const bank = makeBox(section, terraceY, 0.55, cobblestone);
    bank.position.set(x, terraceY / 2, MOAT_BANK_Z + 0.035);
    const coping = makeBox(section - 0.055, 0.22, 0.82, stoneBricks);
    coping.position.set(x, terraceY + 0.055, MOAT_BANK_Z + 0.015);
    // Back stone bank & coping
    const backBank = makeBox(section, terraceY, 0.55, cobblestone);
    backBank.position.set(x, terraceY / 2, MOAT_BACK_BANK_Z - 0.035);
    const backCoping = makeBox(section - 0.055, 0.22, 0.82, stoneBricks);
    backCoping.position.set(x, terraceY + 0.055, MOAT_BACK_BANK_Z - 0.015);
    s.arenaSceneryGroup.add(bank, coping, backBank, backCoping);
  }
  const fullSideSpan = near - backFar + 0.6;
  const sideCenterZ = (near + backFar) / 2;
  for (const side of [-1, 1]) {
    const endBank = makeBox(0.58, terraceY, fullSideSpan, cobblestone);
    endBank.position.set(side * (MOAT_HALF_WIDTH + 0.29), terraceY / 2, sideCenterZ);
    const endCoping = makeBox(0.84, 0.22, fullSideSpan, stoneBricks);
    endCoping.position.set(side * (MOAT_HALF_WIDTH + 0.29), terraceY + 0.055, sideCenterZ);
    s.arenaSceneryGroup.add(endBank, endCoping);
  }
  s._buildMoatWildlife();
}

export function buildMoatWildlife(s) {
  const group = new THREE.Group();
  group.position.copy(s.moatWater.position);
  s.farSceneryGroup.add(group);
  const palette = new THREE.MeshLambertMaterial();
  const ducks = [];
  const fish = [];
  const bill = 0xf8a43f, eye = 0x232b33;

  for (const [index, centerX] of [-33, 0, 33].entries()) {
    for (let i = 0; i < 2; i++) {
      const bird = new THREE.Group();
      const feathers = i ? 0xffdc77 : 0xfff4df;
      const wing = i ? 0xeeb04a : 0xdacbb5;
      const body = voxelProp([
        [feathers, 0, 0.20, 0, 1.20, 0.54, 0.73],
        [feathers, -0.56, 0.41, 0, 0.40, 0.24, 0.46],
        [feathers, 0.38, 0.59, 0, 0.37, 0.53, 0.38],
        [feathers, 0.54, 0.86, 0, 0.54, 0.47, 0.47],
        [bill, 0.90, 0.79, 0, 0.35, 0.17, 0.32],
        ...[-1, 1].flatMap(side => [
          [wing, -0.12, 0.28, side * 0.36, 0.68, 0.24, 0.16],
          [eye, 0.65, 0.92, side * 0.24, 0.10, 0.10, 0.03],
        ]),
      ], palette);
      const wake = voxelProp([-1, 1].flatMap(side => [
        [0xa3d9f4, -0.78, 0.025, side * 0.38, 0.35, 0.02, 0.07],
        [0x76b9e5, -1.17, 0.025, side * 0.52, 0.40, 0.02, 0.06],
      ]), palette);
      bird.scale.setScalar(i ? 0.62 : 1);
      bird.add(body, wake);
      group.add(bird);
      ducks.push({ bird, body, centerX, phase: index * 2.1 - i * 0.69 });
    }

    for (const [i, color] of [0xff984f, 0xf9dc83, 0x68dbca].entries()) {
      const swimmer = new THREE.Group();
      const body = voxelProp([
        [color, 0, 0, 0, 0.94, 0.30, 0.36],
        [color, 0.44, 0, 0, 0.28, 0.21, 0.27],
        [color, -0.11, 0.16, 0, 0.36, 0.15, 0.13],
        [eye, 0.43, 0.05, 0, 0.08, 0.075, 0.30],
      ], palette);
      const tail = voxelProp([
        [color, -0.12, 0, 0, 0.28, 0.14, 0.19],
        [color, -0.30, 0.025, 0, 0.18, 0.34, 0.14],
      ], palette);
      tail.position.x = -0.42;
      swimmer.add(body, tail);
      group.add(swimmer);
      fish.push({ swimmer, tail, centerX, phase: index * 2.7 + i * 1.8, index: fish.length });
    }
  }
  s.moatWildlife = { group, palette, ducks, fish };
  s._updateMoatWildlife();
}

export function updateMoatWildlife(s) {
  const { ducks, fish } = s.moatWildlife;
  for (const { bird, body, centerX, phase } of ducks) {
    const angle = s.time * 0.32 + phase;
    const x = Math.cos(angle), z = Math.sin(angle);
    bird.position.set(centerX + 8.5 * x, 0, 1.43 * z);
    bird.rotation.y = Math.atan2(-1.43 * x, -8.5 * z);
    body.position.y = Math.sin(s.time * 4 + phase) * 0.075;
    body.rotation.z = Math.sin(s.time * 4 + phase) * 0.075;
  }
  for (const { swimmer, tail, centerX, phase, index } of fish) {
    const angle = s.time * 0.68 + phase;
    const x = Math.cos(angle), z = Math.sin(angle);
    const leap = (s.time + index * 2.2) % 10 - 1.5;
    const height = 0.90 * Math.max(0, 1 - (leap / 0.47) ** 2);
    swimmer.position.set(centerX + 11 * x, -0.36 + height + 0.05 * Math.sin(angle * 2), 1.8 * z);
    swimmer.rotation.set(0, Math.atan2(-1.8 * x, -11 * z), -leap * height * 3, 'YXZ');
    tail.rotation.y = Math.sin(s.time * 12 + phase) * 0.62;
  }
}

export function buildForestVisitors(s, terraceY, makeBox) {
  const group = new THREE.Group();
  group.position.y = terraceY;
  s.farSceneryGroup.add(group);
  const palette = new THREE.MeshLambertMaterial();
  const addVoxels = (parent, parts) => {
    const mesh = voxelProp(parts, palette);
    parent.add(mesh);
    return mesh;
  };
  const plank = 0x926341, log = 0x593a2a, iron = 0x33393d;
  const people = [];
  const addPerson = (x, y, z, heading, coat, skin, hat, activity) => {
    const person = new THREE.Group();
    person.position.set(x, y, z);
    person.rotation.y = heading;
    group.add(person);
    const isCamera = activity === 'camera';
    const bodyParts = [
      [coat, 0, 0.94, 0, 0.63, 0.68, 0.38], [coat, -0.43, 0.95, 0, 0.2, 0.58, 0.24],
      [skin, -0.43, 0.63, 0, 0.19, 0.16, 0.23], [skin, 0, 1.57, 0, 0.52, 0.56, 0.49],
      [0x332e2a, -0.13, 1.6, 0.251, 0.08, 0.065, 0.018],
      [0x332e2a, 0.13, 1.6, 0.251, 0.08, 0.065, 0.018],
      [hat, 0, 1.82, 0, 0.7, 0.09, 0.64], [hat, 0, 1.94, -0.03, 0.54, 0.2, 0.49],
    ];
    const legs = [];
    for (const side of [-1, 1]) {
      if (isCamera) {
        const leg = new THREE.Group();
        leg.position.set(side * 0.16, 0.62, 0);
        addVoxels(leg, [[0x3e4651, 0, -0.27, 0, 0.27, 0.54, 0.31], [iron, 0, -0.55, 0.045, 0.28, 0.14, 0.38]]);
        person.add(leg);
        legs.push(leg);
      } else {
        bodyParts.push([0x3e4651, side * 0.16, 0.31, 0, 0.27, 0.62, 0.31]);
      }
    }
    addVoxels(person, bodyParts);
    const arm = new THREE.Group();
    arm.position.set(0.43, 1.19, 0);
    person.add(arm);
    const parts = [[coat, 0, -0.21, 0, 0.2, 0.43, 0.24], [skin, 0, -0.49, 0, 0.19, 0.15, 0.23]];
    if (activity === 'grill') parts.push([iron, 0, -0.81, 0, 0.07, 0.67, 0.10]);
    addVoxels(arm, parts);
    const actor = { arm, phase: x * 0.73, activity };
    if (isCamera) {
      Object.assign(actor, { person, legs, centerX: x, centerZ: z });
      const camera = new THREE.Group();
      camera.position.set(0.44, 1.51, 0.23);
      addVoxels(camera, [
        [iron, 0, 0, 0.08, 0.43, 0.35, 0.69], [0x4f5861, 0, 0, 0.48, 0.31, 0.29, 0.24],
        [0x84bace, 0, 0, 0.607, 0.21, 0.20, 0.025], [iron, 0, 0.23, 0.11, 0.13, 0.12, 0.42],
        [0xe36d51, 0.12, 0.183, 0.25, 0.065, 0.036, 0.09], [0x536474, -0.16, 0.055, -0.325, 0.22, 0.16, 0.13],
      ]);
      person.add(camera);
      actor.camera = camera;
    }
    people.push(actor);
    return { person, actor };
  };

  const canvas = new THREE.MeshLambertMaterial({ color: 0xd99b4c });
  const trim = new THREE.MeshLambertMaterial({ color: 0x70938b });
  for (const [x, z, material] of [[-9, 27, canvas], [-3, 31, trim]]) {
    for (const side of [-1, 1]) {
      const roof = makeBox(2.12, 0.16, 3.9, material, { cast: true });
      roof.position.set(x + side * 0.76, 0.94, z);
      roof.rotation.z = -side * 0.82;
      group.add(roof);
    }
    addVoxels(group, [[log, x, 1.63, z, 0.13, 0.13, 4.08], [0xb79868, x, 0.04, z, 3, 0.08, 3.9],
      [0x674a35, x, 0.58, z - 1.74, 1.45, 1.16, 0.15]]);
  }
  addPerson(-11.2, 0, 30.1, 0.63, 0x577e59, 0xca925c, 0x625044, 'camp');
  addPerson(-6.3, 0, 28.7, -0.64, 0x8e5449, 0xebbe91, 0xb48951, 'camp');
  addPerson(-1.5, 0, 27.3, -1.45, 0x53738a, 0x986548, 0x536b60, 'camp');
  addPerson(-FOREST_CAMERA_X, 0, MOAT_BANK_Z + 1.35, Math.PI, 0xc3944d, 0xd5a275, 0x475761, 'camera');
  addPerson(FOREST_CAMERA_X, 0, MOAT_BANK_Z + 1.65, Math.PI, 0x697e87, 0xab7656, 0x7a5044, 'camera');

  const grillX = 5.5, grillZ = 27;
  const props = [
    [iron, grillX, 0.83, grillZ, 2.4, 0.38, 1.28],
    [0xb44022, grillX, 1.03, grillZ, 1.96, 0.12, 0.96],
    [plank, 9.4, 0.95, 28, 2.1, 0.2, 1.13], [log, 9.4, 0.42, 28, 0.36, 0.86, 0.53],
    [0xe3d6bd, 9.3, 1.09, 28, 0.65, 0.08, 0.53], [0x7a4837, 9.3, 1.19, 28, 0.37, 0.14, 0.26],
    [plank, -7, 0.35, 23.8, 2.1, 0.37, 0.58], [log, -7.8, 0.13, 23.8, 0.26, 0.26, 0.54],
    [log, -6.2, 0.13, 23.8, 0.26, 0.26, 0.54],
  ];
  for (const dx of [-0.98, 0.98]) for (const dz of [-0.47, 0.47]) {
    props.push([iron, grillX + dx, 0.39, grillZ + dz, 0.16, 0.78, 0.16]);
  }
  for (let bar = -4; bar <= 4; bar++) {
    props.push([iron, grillX + bar * 0.25, 1.13, grillZ, 0.07, 0.08, 1.16]);
  }
  for (const dx of [-0.66, 0, 0.66]) {
    props.push([0xbb694b, grillX + dx, 1.23, grillZ, 0.46, 0.16, 0.43]);
  }
  addPerson(5.35, 0, 25.88, 0, 0xc29455, 0xc79062, 0xe9dbbd, 'grill');
  addPerson(7.2, 0, 28.5, -1.5, 0x8d5450, 0xe9ba86, 0x543f36, 'camp');
  addPerson(10.15, 0, 26.65, -0.44, 0x607656, 0xa57354, 0x735438, 'camp');

  const smoke = [];
  for (let i = 0; i < 4; i++) {
    const puff = addVoxels(group, [[0xa2a49f, 0, 0, 0, 1, 1, 1]]);
    smoke.push(puff);
  }

  const pond = FOREST_POND;
  const waterLevel = -0.53;
  const bank = makeBox(pond.width, terraceY - 0.78, pond.depth, s.mcMats.sand);
  bank.position.set(pond.x, -(terraceY + 0.78) / 2, pond.z);
  group.add(bank);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(pond.width, pond.depth), s.mcMats.water);
  water.rotation.x = -Math.PI / 2;
  water.position.set(pond.x, waterLevel, pond.z);
  group.add(water);
  const dockZ = pond.z + pond.depth / 2 - 0.65;
  for (let board = 0; board < 8; board++) {
    props.push([board % 2 ? plank : 0xa9774d, pond.x, 0.1, dockZ + (board - 3.5) * 0.39, 5.5, 0.23, 0.384]);
  }
  for (const dx of [-2.48, 2.48]) {
    props.push([log, pond.x + dx, -0.27, dockZ - 1.2, 0.26, 1.27, 0.26]);
  }
  for (const [dx, dz] of [[-5.7,-3.9], [-5.3,3.8], [5.65,2.1], [4.5,-4.6], [-3.2,-4.6]]) {
    props.push([0x828678, pond.x + dx, -0.17, pond.z + dz, 1.05, 0.75, 0.92]);
  }
  addVoxels(group, props);
  for (const [dx, coat, skin, hat] of [[-1.4, 0x456f85, 0xe5b281, 0xcba469], [1.45, 0x667a4c, 0xbe8559, 0xa58d61]]) {
    const dockY = 0.215;
    const { person, actor } = addPerson(pond.x + dx, dockY, dockZ - 0.6, Math.PI, coat, skin, hat, 'fish');
    addVoxels(actor.arm, [[log, 0, -0.93, 0, 0.075, 1.24, 0.075]]);
    actor.line = addVoxels(person, [[0xd4d8d5, 0, 0, 0, 0.026, 1, 0.026]]);
    actor.bobber = addVoxels(person, [[0xd45038, 0, 0, 0, 0.18, 0.12, 0.18], [0xf7e6c9, 0, 0.08, 0, 0.12, 0.06, 0.12]]);
    actor.waterY = waterLevel - dockY;
  }
  s.forestVisitors = { group, people, smoke, grillX, grillZ, water, materials: [palette, canvas, trim] };
  s._updateForestVisitors();
}

export function updateForestVisitors(s) {
  const { people, smoke, grillX, grillZ } = s.forestVisitors;
  for (const actor of people) {
    const { arm, phase, activity, line, bobber, waterY } = actor;
    const wave = Math.sin(s.time * (activity === 'grill' ? 4 : 2) + phase);
    if (activity === 'camera') {
      const { person, legs, camera, centerX, centerZ } = actor;
      const patrol = s.time * 0.36 + phase;
      const stride = Math.sin(s.time * 7 + phase) * Math.abs(Math.cos(patrol));
      person.position.set(centerX + Math.sin(patrol) * 3.2, Math.abs(stride) * 0.06, centerZ + Math.cos(patrol) * 0.7);
      person.rotation.y = Math.atan2(-person.position.x * 0.52, -person.position.z);
      legs[0].rotation.z = stride * 0.52;
      legs[1].rotation.z = -stride * 0.52;
      arm.rotation.x = -1.94;
      camera.rotation.x = -0.13 + stride * 0.035;
    } else if (activity === 'fish') {
      const angle = 1.8 + 0.16 * wave;
      arm.rotation.x = -angle;
      const tipY = arm.position.y - 1.55 * Math.cos(angle);
      const tipZ = 1.55 * Math.sin(angle);
      const bobY = waterY + 0.045 * wave;
      bobber.position.set(arm.position.x, bobY, tipZ);
      line.position.set(arm.position.x, (tipY + bobY) / 2, tipZ);
      line.scale.y = tipY - bobY;
    } else {
      arm.rotation.x = activity === 'grill' ? -1.56 + 0.19 * wave : -0.35 - 0.28 * wave;
    }
  }
  for (const [i, puff] of smoke.entries()) {
    const age = (s.time * 0.65 + i / smoke.length) % 1;
    puff.position.set(grillX + age * 0.85, 1.31 + age * 2.3, grillZ - age * 0.36);
    puff.scale.setScalar(0.48 * Math.sin(age * Math.PI));
  }
}

export function buildForestSign(s, terraceY, makeBox) {
  const sign = new THREE.Group();
  sign.position.set(FOREST_SIGN.x, terraceY + FOREST_SIGN.yOffset, FOREST_SIGN.z);
  sign.rotation.y = FOREST_SIGN.rotY;
  const { darkOakLog, sprucePlanks } = s.mcMats;
  const addBox = (mat, x, y, z, w, h, d) => {
    const piece = makeBox(w, h, d, mat, { cast: true });
    piece.position.set(x, y, z);
    sign.add(piece);
  };
  addBox(sprucePlanks, 0, 0, 0, 11.9, 3.95, 0.54);

  const drawSign = (ctx) => {
    ctx.fillStyle = '#283a33';
    ctx.fillRect(0, 0, 768, 768);
    ctx.strokeStyle = '#bb9e64';
    ctx.lineWidth = 5;
    ctx.strokeRect(15, 24, 738, 720);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#dac991';
    ctx.font = '600 54px "LocalNotoSansSC", sans-serif';
    ctx.save();
    ctx.translate(384, 258);
    ctx.scale(1, 3.25);
    ctx.fillText('Powered by', 0, 0, 680);
    ctx.restore();
    ctx.fillStyle = '#f2ead2';
    ctx.font = '700 77px "LocalNotoSansSC", sans-serif';
    ctx.save();
    ctx.translate(384, 481);
    ctx.scale(1, 3.25);
    ctx.fillText("LEN's Ai Station", 0, 0, 710);
    ctx.restore();
  };
  const map = createPixelTexture(768, drawSign);
  document.fonts?.load('700 54px "LocalNotoSansSC"').then(() => {
    const ctx = map.image?.getContext?.('2d');
    if (ctx) {
      drawSign(ctx);
      map.needsUpdate = true;
    }
  }).catch(() => {});
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(11.22, 3.48),
    new THREE.MeshStandardMaterial({ map, roughness: 0.85 }));
  plate.position.set(0, 0, 0.29);
  plate.receiveShadow = true;
  sign.add(plate);
  s.sceneryGroup.add(sign);

  const debris = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const isPost = i < 2;
    debris.add(makeBox(isPost ? 1.8 : 0.85, 0.24, isPost ? 0.36 : 0.54,
      isPost ? darkOakLog : sprucePlanks, { cast: true }));
  }
  debris.visible = false;
  s.sceneryGroup.add(debris);
  s.forestSign = { sign, plate, debris, terraceY };
}

export function updateForestSign(s, sim) {
  const { sign, debris, terraceY } = s.forestSign;
  const state = sim.forestSign;
  if (state.phase === 'forest' && s.viewDistance !== 'high') {
    sign.visible = false;
    debris.visible = false;
    return;
  }
  sign.visible = state.phase !== 'broken';
  debris.visible = state.phase === 'broken';
  if (state.phase === 'forest') {
    sign.position.set(FOREST_SIGN.x, terraceY + FOREST_SIGN.yOffset, FOREST_SIGN.z);
    sign.rotation.set(0, FOREST_SIGN.rotY, 0);
    return;
  }

  const x = gameToWorldX(state.x);
  const baseY = s.sceneryGroup.position.y;
  const ground = s.getTerrainWorldY(sim, x, 0) - baseY;
  const leftGround = s.getTerrainWorldY(sim, x - 5.2, 0) - baseY;
  const rightGround = s.getTerrainWorldY(sim, x + 5.2, 0) - baseY;
  const slopeZ = THREE.MathUtils.clamp(Math.atan2(rightGround - leftGround, 10.4), -0.18, 0.18);
  const landedY = ground + 1.72;
  if (state.phase === 'flying') {
    const t = THREE.MathUtils.clamp((sim.battleTime - state.dropAt) / FOREST_SIGN_FLIGHT_TIME, 0, 1);
    const arc = 4 * t * (1 - t);
    sign.position.set(
      THREE.MathUtils.lerp(FOREST_SIGN.x, x, t),
      THREE.MathUtils.lerp(terraceY + FOREST_SIGN.yOffset, landedY, t) + 16 * arc,
      THREE.MathUtils.lerp(FOREST_SIGN.z, 0, t),
    );
    sign.rotation.set(
      -0.55 * arc,
      FOREST_SIGN.rotY + t * (2 * Math.PI - FOREST_SIGN.rotY - 0.22),
      t * slopeZ + 0.35 * arc,
    );
    return;
  }
  sign.position.set(x, landedY, 0);
  sign.rotation.set(0, -0.22, slopeZ);

  if (!debris.visible) return;
  const age = Math.max(0, sim.battleTime - state.brokenAt);
  for (const [i, piece] of debris.children.entries()) {
    const t = Math.min(1, age / (0.56 + (i % 3) * 0.12));
    const angle = i * 2.4;
    const spread = t * (2.1 + (i % 4) * 0.65);
    const pieceX = x + Math.cos(angle) * spread;
    const pieceZ = Math.sin(angle) * spread;
    const floor = s.getTerrainWorldY(sim, pieceX, pieceZ) - baseY;
    piece.position.set(pieceX, THREE.MathUtils.lerp(ground + 3.0, floor + 0.13, t) + 6 * t * (1 - t), pieceZ);
    piece.rotation.set(Math.sin(t * Math.PI) * 1.2, angle + t * 4, Math.sin(t * Math.PI) * 0.8);
  }
}

export function buildAirdrop(s) {
  const frame = new THREE.Group();
  frame.visible = false;
  const wood = 0xb77942;
  const iron = 0x4e6377;
  const gold = 0xffd771;
  const crate = voxelProp([
    [wood, 0, 0.76, 0, 1.85, 1.48, 1.64],
    [0x735034, 0, 1.44, 0, 1.94, 0.22, 1.72],
    [iron, -0.65, 0.77, 0, 0.21, 1.54, 1.75],
    [iron, 0.65, 0.77, 0, 0.21, 1.54, 1.75],
    [gold, 0, 0.93, 0.87, 0.42, 0.36, 0.11],
    [0x76501e, 0, 0.91, 0.94, 0.09, 0.15, 0.06],
  ]);
  const canopy = voxelProp([
    [0xf1b645, 0, 5.2, 0, 3.5, 0.5, 2.5],
    [0xffdf89, 0, 5.55, 0, 2.45, 0.36, 1.9],
    [0xd98434, 0, 4.77, 0, 4.4, 0.38, 2.8],
    ...[-1, 1].flatMap(side => [
      [0xf7e4b6, side * 1.05, 3.08, 0.66, 0.07, 3.12, 0.07],
      [0xf7e4b6, side * 1.05, 3.08, -0.66, 0.07, 3.12, 0.07],
    ]),
  ]);
  const marker = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62),
    new THREE.MeshBasicMaterial({ color: gold }));
  frame.add(crate, canopy, marker);
  s.scene.add(frame);
  s.airdropView = { frame, crate, canopy, marker };
}

export function updateAirdrop(s, sim) {
  const { frame, crate, canopy, marker } = s.airdropView;
  const drop = sim.airdrop;
  frame.visible = sim.state === RunState.Fighting && Boolean(drop && drop.phase !== 'waiting');
  if (!frame.visible) return;
  const falling = drop.phase === 'falling';
  const flight = falling ? Math.max(0, drop.timer / AIRDROP_DESCENT) : 0;
  const x = gameToWorldX(drop.x);
  frame.position.set(x, s.getTerrainWorldY(sim, x) + 19 * flight, 0);
  const sway = Math.sin(sim.battleTime * 4) * flight;
  crate.rotation.z = sway * 0.12;
  canopy.rotation.z = sway * 0.12;
  canopy.visible = falling;
  marker.visible = !falling;
  marker.position.y = 2.3 + Math.sin(sim.battleTime * 4) * 0.23;
  marker.rotation.set(0.55, sim.battleTime * 1.8, Math.PI / 4);
  marker.material.color.setHex(drop.contested ? 0xffffff : drop.owner === 0 ? 0x62cfff : drop.owner === 1 ? 0xff7765 : 0xffd771);
}

export function updateCrowd(s, sim) {
  if (!s.crowdMembers || !s.crowdMembers.length || !s.crowdBodyInst) return;
  const t = s.time;
  const isFever = (sim.battleTime ?? 0) >= (sim.feverTime ?? FEVER_TIME);
  const hasDragon = Boolean(sim.dragon && sim.dragon.active);
  const hasShake = (sim.shakeFrames ?? 0) > 0;
  const hasHeroCheer = (sim.heroCheerTimer ?? 0) > 0 ||
    sim.commanderState?.[0]?.hero?.phase === 'entering' ||
    sim.commanderState?.[1]?.hero?.phase === 'entering';
  const excitement = 0.22 + (isFever ? 0.35 : 0) + (hasDragon ? 0.2 : 0) + (hasShake ? 0.25 : 0) + (hasHeroCheer ? 0.72 : 0);

  const dummy = s._dummyObj;
  const parts = s._crowdPartMatrix;
  const updateCostume = (kind, index) => {
    for (const [, x, y, z, w, h, d] of s.crowdCostumeParts[kind]) {
      parts.makeScale(w, h, d).setPosition(x, y, z).premultiply(dummy.matrix);
      s.crowdCostumes.setMatrixAt(index++, parts);
    }
  };
  for (const stone of sim.crowdStones ?? []) {
    if (!stone.active || stone.releasePoint) continue;
    const side = stone.startX < GAME_WIDTH * 0.5 ? 0 : 1;
    const fromFrontStand = stone.startZ > 0;
    const candidates = s.crowdThrowers[side].filter((m) =>
      (m.z > 0) === fromFrontStand && t - (m.throwAt ?? -Infinity) >= CROWD_THROW_POSE_TIME);
    if (!candidates.length) continue;
    const thrower = candidates[Math.floor(Math.random() * candidates.length)];
    thrower.throwAt = t;
    thrower.releasedStone = stone;
  }

  for (let i = 0; i < s.crowdMembers.length; i++) {
    const m = s.crowdMembers[i];
    const wave = Math.sin(t * m.speed + m.phase);
    const elapsed = t - (s.cheerStart[m.side] ?? -Infinity) - Math.abs(m.x)*0.021;
    const cheer = elapsed > 0 && elapsed < 1.55 ? Math.sin(elapsed*Math.PI/1.55) : 0;
    const hiddenForest = m.z > 0 && s.viewDistance !== 'high';
    const size = hiddenForest ? 0 : (m.ringside ? 1.35 : 1);
    const hop = Math.max(0, wave)**2 * m.hopAmp * (excitement + 1.35*cheer);
    const impact = s.standImpact;
    const startleAge = impact ? t - impact.time : Infinity;
    const startle = startleAge < 0.85 && Math.abs(m.z - FOREST_STANDS.z) < 3
      ? Math.max(0, 1 - Math.abs(m.x - impact.x) / 4) * Math.sin(Math.PI * startleAge / 0.85) : 0;
    const baseY = m.y + hop + startle * 0.42;
    const cosR = Math.cos(m.rotY);
    const sinR = Math.sin(m.rotY);

    // Body
    dummy.position.set(m.x, baseY + 0.43*size, m.z);
    dummy.rotation.set(-startle * 0.55, m.rotY, 0, 'YXZ');
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    s.crowdBodyInst.setMatrixAt(i, dummy.matrix);
    if (m.prop === 'drum') updateCostume('drum', m.drumIndex);

    // Head
    dummy.position.set(m.x, baseY + 1.12*size, m.z);
    dummy.rotation.set(Math.sin(t * m.speed * 0.5 + m.phase) * 0.1, m.rotY, 0);
    dummy.updateMatrix();
    s.crowdHeads[m.expression].setMatrixAt(m.headIndex, dummy.matrix);
    if (m.hat) updateCostume(m.hat, m[`${m.hat}Index`]);

    // Raised cheering arms
    const armPump = wave * 0.26;
    const lift = Math.min(1, 0.24 + excitement*0.3 + cheer + armPump + startle + (m.hasFlag ? 0.32 : 0));
    const angle = 1.87 - 1.55*lift;
    const reach = (0.36+0.31*Math.sin(angle))*size;
    const armY = baseY + (0.76+0.31*Math.cos(angle))*size;
    dummy.position.set(m.x-reach*cosR,armY,m.z+reach*sinR);
    dummy.rotation.set(0,m.rotY,angle);
    dummy.updateMatrix();
    s.crowdLeftArmInst.setMatrixAt(i, dummy.matrix);

    const rx = m.x + reach*cosR;
    const rz = m.z - reach*sinR;
    dummy.position.set(rx, armY, rz);
    dummy.rotation.set(0, m.rotY, -angle, 'YXZ');
    const throwAge = t - (m.throwAt ?? -Infinity);
    if (throwAge < CROWD_THROW_POSE_TIME) {
      const progress = throwAge / CROWD_THROW_POSE_TIME;
      const blend = 1 - progress * progress;
      const pitch = (0.9 + 1.6 * progress) * blend;
      dummy.position.set(m.x + 0.36 * size * cosR, baseY + 0.76 * size, m.z - 0.36 * size * sinR);
      dummy.rotation.set(pitch, m.rotY, -angle * (1 - blend), 'YXZ');
      dummy.translateY(0.31 * size);
      if (m.releasedStone) {
        dummy.translateY(0.31 * size);
        m.releasedStone.releasePoint = dummy.position.clone();
        dummy.translateY(-0.31 * size);
        m.releasedStone = null;
      }
    }
    dummy.updateMatrix();
    s.crowdRightArmInst.setMatrixAt(i, dummy.matrix);
    if (m.prop === 'snack') updateCostume('snack', m.snackIndex);
    if (m.prop === 'drum') {
      for (const hand of [-1, 1]) {
        const beat = Math.max(0, hand * wave);
        dummy.position.set(m.x, baseY + (0.89 + beat * 0.18) * size, m.z);
        dummy.rotation.set(-1.3 + beat * 0.52, m.rotY, hand * 0.38, 'YXZ');
        dummy.translateX(hand * 0.28 * size);
        dummy.translateY(-0.19 * size);
        dummy.updateMatrix();
        const arm = hand < 0 ? s.crowdLeftArmInst : s.crowdRightArmInst;
        arm.setMatrixAt(i, dummy.matrix);
      }
      dummy.rotation.order = 'XYZ';
    }

    // Mini cheer flag attached to raised right hand
    if (m.flagIdx >= 0) {
      const hand = 0.29*Math.sin(angle)*size;
      dummy.position.set(rx+hand*cosR,armY+size*(0.34+0.29*Math.cos(angle)),rz-hand*sinR);
      dummy.rotation.set(0,m.rotY,armPump);
      dummy.updateMatrix();
      s.crowdPoles.setMatrixAt(m.flagIdx,dummy.matrix);
      dummy.translateY(0.21*size);
      dummy.translateX(0.32*size);
      dummy.updateMatrix();
      s.crowdFlagInst.setMatrixAt(m.flagIdx, dummy.matrix);
    }
  }

  s.crowdBodyInst.instanceMatrix.needsUpdate = true;
  for (const heads of s.crowdHeads) heads.instanceMatrix.needsUpdate = true;
  s.crowdCostumes.instanceMatrix.needsUpdate = true;
  s.crowdLeftArmInst.instanceMatrix.needsUpdate = true;
  s.crowdRightArmInst.instanceMatrix.needsUpdate = true;
  s.crowdFlagInst.instanceMatrix.needsUpdate = true;
  s.crowdPoles.instanceMatrix.needsUpdate = true;
}

