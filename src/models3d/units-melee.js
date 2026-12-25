import * as THREE from 'three';
import {
  getBasicMat,
  getBoxGeo,
  enableShadow,
  addVoxelDetails,
} from './voxel-primitives.js';
import {
  PALETTE,
  registerSideColorMat,
  voxelMat,
  createMinecraftHead,
} from './palette-textures.js';

// ============================================================================
// Unit Rig Builders — Melee & Ranged Core Archetypes
// (Troll, Heavy Vanguard / Shield, Infantry, Archer)
// ============================================================================

export function buildTrollRig(ctx) {
  const {
    side, c, bodyRoot, parts,
    primaryMat, secondaryMat, armorMat, ironMat, goldMat,
    crestMat, trimMat, oakMat, darkWoodMat, leatherMat, skinMat, bootsMat,
    feedbackMats, addSteveLegs, createSteveArm,
  } = ctx;
  const trollSkinMat = voxelMat(0x4d7c0f, { roughness: 0.92 });
  const trollDarkMat = voxelMat(0x365314, { roughness: 0.95 });
  const browMat = voxelMat(0x1a2e05, { roughness: 0.96 });
  const tuskMat = voxelMat(0xf8fafc, { roughness: 0.45 });
  const eyeMat = getBasicMat('troll_eye_mat', { color: 0xf97316 });
  const stoneMat = voxelMat(0x64748b, { roughness: 0.85, metalness: 0.25 });
  const fracturedMat = voxelMat(0x64748b, { tex: 'crackedStoneBricks', roughness: 0.9 });
  const mossMat = voxelMat(0x8b9a38);
  const scarMat = voxelMat(0x9aba59);
  feedbackMats.add(trollSkinMat);

  // Heavy stomping legs (2x scale Troll rig so bodyRoot.scale stays 1)
  const trollRig = new THREE.Group();
  trollRig.scale.setScalar(2.0);
  bodyRoot.add(trollRig);

  const makeTrollLeg = (zPos) => {
    const leg = new THREE.Group();
    leg.position.set(0, 1.3, zPos);
    const thigh = enableShadow(new THREE.Mesh(getBoxGeo(0.72, 0.9, 0.68), trollDarkMat));
    thigh.position.y = -0.45;
    const foot = enableShadow(new THREE.Mesh(getBoxGeo(0.92, 0.46, 0.74), stoneMat));
    foot.position.set(0.08, -1.07, 0);
    leg.add(thigh, foot);
    addVoxelDetails(leg, ironMat, [[0.15, 0.41, 0.56, 0.38, -0.7, 0], [0.16, 0.14, 0.76, 0.48, -1.12, 0]]);
    addVoxelDetails(leg, leatherMat, [[0.78, 0.12, 0.72, 0, -0.57, 0]]);
    return leg;
  };
  const legL = makeTrollLeg(0.46);
  const legR = makeTrollLeg(-0.46);
  trollRig.add(legL, legR);

  // Massive hunched torso + team sash/loincloth
  const torso = enableShadow(new THREE.Mesh(getBoxGeo(1.18, 1.72, 1.68), trollSkinMat));
  torso.position.set(0.08, 2.15, 0);
  torso.rotation.z = -0.1;
  const loin = enableShadow(new THREE.Mesh(getBoxGeo(1.26, 0.56, 1.76), primaryMat));
  loin.position.set(0.06, 1.48, 0);
  const belt = new THREE.Mesh(getBoxGeo(1.3, 0.18, 1.8), leatherMat);
  belt.position.set(0.06, 1.72, 0);
  const pauldronL = enableShadow(new THREE.Mesh(getBoxGeo(0.86, 0.56, 0.76), stoneMat));
  pauldronL.position.set(0.12, 2.86, 1.05);
  const pauldronR = pauldronL.clone();
  pauldronR.position.z = -1.05;
  trollRig.add(torso, loin, belt, pauldronL, pauldronR);
  addVoxelDetails(trollRig, crestMat, [1, -1].map(s => [0.78, 0.62, 0.08, 0.12, 2.81, s * 1.45]));
  addVoxelDetails(trollRig, trimMat, [1, -1].map(s => [0.88, 0.10, 0.82, 0.12, 3.14, s * 1.05]));
  addVoxelDetails(trollRig, fracturedMat, [
    [0.65, 0.33, 0.72, -0.35, 3.05, 0.96, 0.15, 0, -0.25],
    [0.67, 0.31, 0.51, -0.36, 2.94, -0.98, -0.15, 0, -0.2],
    [0.42, 0.36, 0.47, -0.39, 3.17, 0.52],
  ], true);
  addVoxelDetails(trollRig, mossMat, [
    [0.29, 0.12, 0.33, -0.46, 3.25, 0.98], [0.24, 0.09, 0.22, -0.32, 3.34, 0.61],
    [0.19, 0.14, 0.28, -0.62, 3.09, -0.98],
  ]);
  addVoxelDetails(trollRig, crestMat, [[0.08, 0.57, 0.55, 0.73, 1.38, 0]]);
  addVoxelDetails(trollRig, trimMat, [[0.11, 0.08, 0.6, 0.73, 1.12, 0]]);
  // The juggernaut wears a strapped stone harness with a bold team crest.
  addVoxelDetails(trollRig, leatherMat, [
    [0.14, 1.62, 0.3, 0.68, 2.26, 0.08, 0.48],
    [0.15, 1.50, 0.28, -0.51, 2.18, -0.1, -0.48],
  ]);
  addVoxelDetails(trollRig, ironMat, [
    [0.18, 0.4, 0.38, 0.72, 2.38, 0],
    [0.48, 0.25, 0.96, 0.05, 3.17, 1.05],
    [0.48, 0.25, 0.96, 0.05, 3.17, -1.05],
    [0.13, 0.26, 0.4, 0.72, 1.72, 0],
  ], true);
  addVoxelDetails(trollRig, stoneMat, [
    [0.44, 0.40, 0.33, -0.49, 2.88, 0],
    [0.38, 0.32, 0.31, -0.56, 2.57, 0],
    [0.29, 0.28, 0.23, -0.57, 2.29, 0],
  ], true);
  addVoxelDetails(trollRig, primaryMat, [[0.10, 0.30, 0.28, 0.83, 2.38, 0, Math.PI / 4]]);

  // Broad horned/tusked Troll head
  const head = new THREE.Group();
  head.position.set(0.32, 3.35, 0);
  const skull = enableShadow(new THREE.Mesh(getBoxGeo(1.06, 1.02, 1.12), trollSkinMat));
  const brow = enableShadow(new THREE.Mesh(getBoxGeo(1.14, 0.26, 1.18), browMat));
  brow.position.set(0.06, 0.34, 0);
  const eyeL = new THREE.Mesh(getBoxGeo(0.1, 0.18, 0.22), eyeMat);
  eyeL.position.set(0.54, 0.1, 0.28);
  const eyeR = eyeL.clone();
  eyeR.position.z = -0.28;
  const jaw = enableShadow(new THREE.Mesh(getBoxGeo(0.98, 0.34, 1.04), trollDarkMat));
  jaw.position.set(0.12, -0.32, 0);
  const tuskL = enableShadow(new THREE.Mesh(getBoxGeo(0.16, 0.38, 0.16), tuskMat));
  tuskL.position.set(0.58, -0.1, 0.3);
  tuskL.rotation.z = -0.22;
  const tuskR = tuskL.clone();
  tuskR.position.z = -0.3;
  head.add(skull, brow, eyeL, eyeR, jaw, tuskL, tuskR);
  addVoxelDetails(head, trollSkinMat, [[0.28, 0.28, 0.32, 0.55, 0.01, 0], [0.34, 0.29, 0.13, -0.09, 0.07, -0.61],
    [0.34, 0.29, 0.13, -0.09, 0.07, 0.61]]);
  addVoxelDetails(head, scarMat, [[0.052, 0.3, 0.075, 0.54, -0.08, 0.41, 0.29],
    [0.052, 0.17, 0.073, 0.54, -0.24, 0.35, 0.52]]);
  addVoxelDetails(head, goldMat, [[0.15, 0.22, 0.13, -0.14, -0.16, 0.69], [0.14, 0.08, 0.13, -0.24, -0.22, 0.69]]);
  addVoxelDetails(head, tuskMat, [
    [0.25, 0.24, 0.2, -0.22, 0.61, 0.42, 0.32],
    [0.25, 0.24, 0.2, -0.22, 0.61, -0.42, -0.32],
    [0.16, 0.25, 0.16, -0.32, 0.74, 0.45, 0.34],
    [0.16, 0.25, 0.16, -0.32, 0.74, -0.45, -0.34],
  ], true);
  addVoxelDetails(head, trollDarkMat, [
    [0.2, 0.34, 0.2, 0, 0.02, 0.62],
    [0.2, 0.34, 0.2, 0, 0.02, -0.62],
    [0.10, 0.13, 0.29, 0.57, -0.02, 0],
  ]);
  const chin = new THREE.Group();
  chin.position.set(0.02, -0.22, 0);
  for (const piece of [jaw, tuskL, tuskR]) {
    piece.position.sub(chin.position);
    chin.add(piece);
  }
  head.add(chin);
  trollRig.add(head);

  // Massive arms + giant spiked war club on right arm
  const armL = new THREE.Group();
  armL.position.set(0.14, 2.74, 1.16);
  const armLMesh = enableShadow(new THREE.Mesh(getBoxGeo(0.64, 1.62, 0.62), trollSkinMat));
  armLMesh.position.y = -0.78;
  armL.add(armLMesh);

  const armR = new THREE.Group();
  armR.position.set(0.14, 2.74, -1.16);
  const armRMesh = enableShadow(new THREE.Mesh(getBoxGeo(0.64, 1.62, 0.62), trollSkinMat));
  armRMesh.position.y = -0.78;
  const clubHandle = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 1.85, 0.24), oakMat));
  clubHandle.position.set(0.28, -1.25, 0);
  clubHandle.rotation.z = 0.55;
  const clubHead = enableShadow(new THREE.Mesh(getBoxGeo(0.68, 0.96, 0.68), darkWoodMat));
  clubHead.position.set(0.76, -1.96, 0);
  clubHead.rotation.z = 0.55;
  const spike1 = new THREE.Mesh(getBoxGeo(0.18, 0.18, 0.9), ironMat);
  spike1.position.set(0.76, -2.02, 0);
  spike1.rotation.z = 0.55;
  armR.add(armRMesh, clubHandle, clubHead, spike1);
  for (const arm of [armL, armR]) {
    addVoxelDetails(arm, leatherMat, [[0.72, 0.18, 0.7, 0, -1.04, 0], [0.72, 0.18, 0.7, 0, -1.28, 0]]);
    addVoxelDetails(arm, stoneMat, [[0.72, 0.38, 0.72, 0, -0.48, 0]], true);
    addVoxelDetails(arm, fracturedMat, [[0.19, 0.49, 0.51, 0.36, -0.7, 0]]);
    addVoxelDetails(arm, trimMat, [[0.12, 0.1, 0.21, 0.45, -0.65, 0]]);
  }
  addVoxelDetails(armR, ironMat, [
    [0.86, 0.16, 0.18, 0.78, -2.14, 0, 0, 0, 0.55],
    [0.18, 0.18, 0.84, 0.94, -1.72, 0, 0, 0, 0.55],
    [0.76, 0.14, 0.76, 0.99, -2.29, 0, 0, 0, 0.55],
  ], true);
  addVoxelDetails(armR, leatherMat, [[0.8, 0.12, 0.73, 0.74, -1.96, 0, 0, 0, 0.55]]);
  trollRig.add(armL, armR);

  parts.trollRig = trollRig;
  parts.legL = legL;
  parts.legR = legR;
  parts.armL = armL;
  parts.armR = armR;
  parts.head = head;
  parts.chin = chin;
}

export function buildShieldRig(ctx) {
  const {
    side, c, bodyRoot, parts,
    primaryMat, secondaryMat, armorMat, ironMat, goldMat,
    crestMat, trimMat, oakMat, darkWoodMat, leatherMat, skinMat, bootsMat,
    feedbackMats, addSteveLegs, createSteveArm,
  } = ctx;
  // MINECRAFT HEAVY VANGUARD / TOWER-SHIELD KNIGHT
  const heavyPlateMat = voxelMat(c.accent, {
    tex: c.heavyPlateTex,
    roughness: 0.44,
    metalness: 0.28,
  });
  const darkSteelMat = voxelMat(side === 0 ? 0x334155 : 0x1f171c, {
    roughness: 0.55,
    metalness: 0.65,
  });
  const shieldFaceMat = voxelMat(c.cloth, {
    tex: c.greatshieldTex,
    roughness: 0.72,
    metalness: 0.25,
  });
  const shieldBossMat = voxelMat(side === 0 ? 0x7dd3fc : 0xf59e0b, {
    roughness: 0.25,
    metalness: 0.8,
    emissive: 0x000000,
    emissiveIntensity: 0,
    unique: true,
  });
  feedbackMats.add(heavyPlateMat);

  // Heavy armored legs with cuisses, knee cops (poleyns), & sabaton boots
  function createHeavyLeg(zPos) {
    const leg = new THREE.Group();
    leg.position.set(0, 0.78, zPos);
    const core = enableShadow(new THREE.Mesh(getBoxGeo(0.33, 0.5, 0.33), darkSteelMat));
    core.position.y = -0.25;
    const cuisse = enableShadow(new THREE.Mesh(getBoxGeo(0.1, 0.26, 0.35), heavyPlateMat));
    cuisse.position.set(0.16, -0.16, 0);
    const kneeCop = enableShadow(new THREE.Mesh(getBoxGeo(0.13, 0.16, 0.38), ironMat));
    kneeCop.position.set(0.18, -0.35, 0);
    const kneeRivet = new THREE.Mesh(getBoxGeo(0.05, 0.08, 0.1), goldMat);
    kneeRivet.position.set(0.24, -0.35, 0);
    const sabaton = enableShadow(new THREE.Mesh(getBoxGeo(0.38, 0.26, 0.38), heavyPlateMat));
    sabaton.position.y = -0.65;
    const toeCap = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 0.14, 0.34), ironMat));
    toeCap.position.set(0.2, -0.71, 0);
    leg.add(core, cuisse, kneeCop, kneeRivet, sabaton, toeCap);
    return leg;
  }
  const legL = createHeavyLeg(0.19);
  const legR = createHeavyLeg(-0.19);
  bodyRoot.add(legL, legR);

  // Heavy Cuirass, Gorget, War-Belt, Tassets, Tabard & Knight Capelet
  const torso = enableShadow(new THREE.Mesh(getBoxGeo(0.44, 0.84, 0.74), darkSteelMat));
  torso.position.y = 1.19;
  const breastplate = enableShadow(new THREE.Mesh(getBoxGeo(0.54, 0.64, 0.84), heavyPlateMat));
  breastplate.position.y = 1.24;
  const sternum = enableShadow(new THREE.Mesh(getBoxGeo(0.1, 0.44, 0.44), ironMat));
  sternum.position.set(0.26, 1.28, 0);
  const chestCrest = new THREE.Mesh(getBoxGeo(0.08, 0.18, 0.18), goldMat);
  chestCrest.position.set(0.3, 1.3, 0);
  const backRibL = new THREE.Mesh(getBoxGeo(0.08, 0.54, 0.12), ironMat);
  backRibL.position.set(-0.27, 1.24, 0.22);
  const backRibR = backRibL.clone();
  backRibR.position.z = -0.22;
  const gorget = enableShadow(new THREE.Mesh(getBoxGeo(0.54, 0.14, 0.72), ironMat));
  gorget.position.y = 1.61;
  const belt = new THREE.Mesh(getBoxGeo(0.56, 0.14, 0.86), leatherMat);
  belt.position.y = 0.87;
  const beltBuckle = new THREE.Mesh(getBoxGeo(0.1, 0.16, 0.22), goldMat);
  beltBuckle.position.set(0.28, 0.87, 0);

  // Flared hip tassets
  const tassetL = enableShadow(new THREE.Mesh(getBoxGeo(0.42, 0.32, 0.1), heavyPlateMat));
  tassetL.position.set(0, 0.7, 0.45);
  tassetL.rotation.x = -0.12;
  const tassetTrimL = new THREE.Mesh(getBoxGeo(0.44, 0.06, 0.12), goldMat);
  tassetTrimL.position.set(0, 0.56, 0.47);
  tassetTrimL.rotation.x = -0.12;
  const tassetR = tassetL.clone();
  tassetR.position.z = -0.45;
  tassetR.rotation.x = 0.12;
  const tassetTrimR = tassetTrimL.clone();
  tassetTrimR.position.z = -0.47;
  tassetTrimR.rotation.x = 0.12;

  // Front heraldic tabard flap
  const tabard = enableShadow(new THREE.Mesh(getBoxGeo(0.08, 0.44, 0.32), primaryMat));
  tabard.position.set(0.26, 0.62, 0);
  const tabardHem = new THREE.Mesh(getBoxGeo(0.1, 0.07, 0.34), goldMat);
  tabardHem.position.set(0.26, 0.42, 0);

  // Short rear knight capelet
  const capeBack = new THREE.Group();
  capeBack.position.set(-0.28, 1.54, 0);
  const capeCloth = enableShadow(new THREE.Mesh(getBoxGeo(0.08, 0.74, 0.62), primaryMat));
  capeCloth.position.set(-0.06, -0.37, 0);
  capeCloth.rotation.z = -0.14;
  const capeHem = new THREE.Mesh(getBoxGeo(0.1, 0.08, 0.64), goldMat);
  capeHem.position.set(-0.11, -0.72, 0);
  capeBack.add(capeCloth, capeHem);

  bodyRoot.add(
    torso,
    breastplate,
    sternum,
    chestCrest,
    backRibL,
    backRibR,
    gorget,
    belt,
    beltBuckle,
    tassetL,
    tassetTrimL,
    tassetR,
    tassetTrimR,
    tabard,
    tabardHem,
    capeBack
  );
  // Relief along the breastplate keeps the armor readable from the side.
  addVoxelDetails(bodyRoot, heavyPlateMat, [
    [0.10, 0.26, 0.52, -0.25, 1.13, 0],
    [0.12, 0.48, 0.30, 0.18, 1.31, 0.37, 0.10],
    [0.12, 0.48, 0.30, 0.18, 1.31, -0.37, -0.10],
  ], true);
  addVoxelDetails(capeBack, goldMat, [
    [0.09, 0.28, 0.08, -0.105, -0.26, 0],
    [0.09, 0.08, 0.30, -0.105, -0.26, 0],
    [0.10, 0.52, 0.055, -0.14, -0.41, 0.29],
    [0.10, 0.52, 0.055, -0.14, -0.41, -0.29],
  ]);

  // Massive Layered Pauldrons (Shoulder Guards)
  function createPauldron(zSign) {
    const pGroup = new THREE.Group();
    pGroup.position.set(0, 1.54, zSign * 0.56);
    const dome = enableShadow(new THREE.Mesh(getBoxGeo(0.52, 0.24, 0.44), heavyPlateMat));
    dome.rotation.x = zSign * 0.14;
    const lame = enableShadow(new THREE.Mesh(getBoxGeo(0.46, 0.18, 0.36), ironMat));
    lame.position.set(0, -0.18, zSign * 0.04);
    const ridge = new THREE.Mesh(getBoxGeo(0.56, 0.08, 0.12), goldMat);
    ridge.position.set(0, 0.12, 0);
    const rivetF = new THREE.Mesh(getBoxGeo(0.07, 0.07, 0.07), goldMat);
    rivetF.position.set(0.24, -0.02, zSign * 0.14);
    const rivetB = rivetF.clone();
    rivetB.position.x = -0.24;
    pGroup.add(dome, lame, ridge, rivetF, rivetB);
    return pGroup;
  }
  bodyRoot.add(createPauldron(1), createPauldron(-1));

  // Detailed Heavy Greathelm & Stepped Crest Plume
  const head = createMinecraftHead(c.faceTex, c.hair, 0.6);
  head.position.y = 1.92;
  const helmet = new THREE.Group();
  helmet.position.y = 1.92;
  bodyRoot.add(helmet);

  const helmCrown = enableShadow(new THREE.Mesh(getBoxGeo(0.72, 0.2, 0.72), heavyPlateMat));
  helmCrown.position.set(0, 2.18, 0);
  const helmRidge = enableShadow(new THREE.Mesh(getBoxGeo(0.58, 0.1, 0.56), ironMat));
  helmRidge.position.set(0, 2.3, 0);
  const helmBrow = enableShadow(new THREE.Mesh(getBoxGeo(0.16, 0.14, 0.76), ironMat));
  helmBrow.position.set(0.32, 2.13, 0);
  const helmBrowTrim = new THREE.Mesh(getBoxGeo(0.17, 0.05, 0.78), goldMat);
  helmBrowTrim.position.set(0.32, 2.08, 0);
  const helmNoseGuard = new THREE.Mesh(getBoxGeo(0.12, 0.28, 0.12), ironMat);
  helmNoseGuard.position.set(0.34, 1.97, 0);
  const cheekL = enableShadow(new THREE.Mesh(getBoxGeo(0.38, 0.34, 0.12), heavyPlateMat));
  cheekL.position.set(0.16, 1.82, 0.32);
  const cheekR = cheekL.clone();
  cheekR.position.z = -0.32;
  const bevor = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 0.13, 0.56), ironMat));
  bevor.position.set(0.31, 1.69, 0);
  const aventail = enableShadow(new THREE.Mesh(getBoxGeo(0.16, 0.58, 0.74), heavyPlateMat));
  aventail.position.set(-0.32, 1.9, 0);
  const templeRivetL = new THREE.Mesh(getBoxGeo(0.08, 0.08, 0.08), goldMat);
  templeRivetL.position.set(0.26, 2.08, 0.36);
  const templeRivetR = templeRivetL.clone();
  templeRivetR.position.z = -0.36;

  // Stepped knight plume crest
  const crestSocket = new THREE.Mesh(getBoxGeo(0.22, 0.1, 0.18), goldMat);
  crestSocket.position.set(0.02, 2.36, 0);
  const plume1 = enableShadow(new THREE.Mesh(getBoxGeo(0.28, 0.18, 0.16), primaryMat));
  plume1.position.set(0.0, 2.46, 0);
  const plume2 = enableShadow(new THREE.Mesh(getBoxGeo(0.26, 0.18, 0.16), primaryMat));
  plume2.position.set(-0.22, 2.42, 0);
  const plume3 = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.2, 0.14), primaryMat));
  plume3.position.set(-0.4, 2.28, 0);

  const helmetParts = [
    head,
    helmCrown,
    helmRidge,
    helmBrow,
    helmBrowTrim,
    helmNoseGuard,
    cheekL,
    cheekR,
    bevor,
    aventail,
    templeRivetL,
    templeRivetR,
    crestSocket,
    plume1,
    plume2,
    plume3,
  ];
  for (const piece of helmetParts) {
    piece.position.y -= helmet.position.y;
    helmet.add(piece);
  }
  addVoxelDetails(helmet, darkSteelMat, [[0.045, 0.12, 0.58, 0.311, 0.09, 0]]);

  // Armored Gauntlet Arms helper
  function createArmoredArm(zPos) {
    const arm = new THREE.Group();
    arm.position.set(0, 1.5, zPos);
    const upper = enableShadow(new THREE.Mesh(getBoxGeo(0.3, 0.38, 0.3), darkSteelMat));
    upper.position.y = -0.19;
    const vambrace = enableShadow(new THREE.Mesh(getBoxGeo(0.34, 0.34, 0.34), heavyPlateMat));
    vambrace.position.y = -0.44;
    const wristTrim = new THREE.Mesh(getBoxGeo(0.36, 0.06, 0.36), goldMat);
    wristTrim.position.y = -0.58;
    const gauntlet = enableShadow(new THREE.Mesh(getBoxGeo(0.3, 0.24, 0.3), ironMat));
    gauntlet.position.y = -0.7;
    arm.add(upper, vambrace, wristTrim, gauntlet);
    return arm;
  }

  // Left arm gripping the Tower Greatshield
  const armL = createArmoredArm(0.54);
  armL.rotation.z = 0.58;
  bodyRoot.add(armL);

  // Imposing Multi-Layered Tower Greatshield
  const shieldPivot = new THREE.Group();
  shieldPivot.position.set(0.62, 1.16, 0.38);

  const shieldCore = enableShadow(new THREE.Mesh(getBoxGeo(0.14, 1.46, 0.94), oakMat));
  const bastionTop = enableShadow(new THREE.Mesh(getBoxGeo(0.14, 0.14, 0.76), darkSteelMat));
  bastionTop.position.y = 0.78;
  const bastionBot = enableShadow(new THREE.Mesh(getBoxGeo(0.14, 0.18, 0.7), darkSteelMat));
  bastionBot.position.y = -0.78;

  const shieldFace = new THREE.Mesh(getBoxGeo(0.06, 1.36, 0.8), shieldFaceMat);
  shieldFace.position.x = 0.06;

  // Beveled iron perimeter frame
  const shieldRimTop = new THREE.Mesh(getBoxGeo(0.2, 0.12, 1.0), ironMat);
  shieldRimTop.position.y = 0.72;
  const shieldRimBot = shieldRimTop.clone();
  shieldRimBot.position.y = -0.72;
  const shieldRimL = new THREE.Mesh(getBoxGeo(0.2, 1.46, 0.12), ironMat);
  shieldRimL.position.z = 0.46;
  const shieldRimR = shieldRimL.clone();
  shieldRimR.position.z = -0.46;

  // Upper bastion corner plates & ground-plant steel spike/shoe
  const cornerPlateL = new THREE.Mesh(getBoxGeo(0.22, 0.22, 0.22), ironMat);
  cornerPlateL.position.set(0, 0.68, 0.42);
  const cornerPlateR = cornerPlateL.clone();
  cornerPlateR.position.z = -0.42;
  const groundSpike = enableShadow(new THREE.Mesh(getBoxGeo(0.2, 0.2, 0.28), ironMat));
  groundSpike.position.y = -0.88;

  // Horizontal steel cross-bands & vertical center reinforcement spine
  const bandTop = new THREE.Mesh(getBoxGeo(0.18, 0.09, 0.96), ironMat);
  bandTop.position.y = 0.42;
  const bandBot = bandTop.clone();
  bandBot.position.y = -0.42;
  const spine = new THREE.Mesh(getBoxGeo(0.16, 1.42, 0.1), ironMat);
  spine.position.x = 0.02;

  // 8 gold corner/edge rivets
  const rivetCoords = [
    [0.72, 0.34], [0.72, -0.34],
    [-0.72, 0.34], [-0.72, -0.34],
    [0.42, 0.46], [0.42, -0.46],
    [-0.42, 0.46], [-0.42, -0.46],
  ];
  for (let i = 0; i < rivetCoords.length; i++) {
    const rv = new THREE.Mesh(getBoxGeo(0.08, 0.08, 0.08), goldMat);
    rv.position.set(0.09, rivetCoords[i][0], rivetCoords[i][1]);
    shieldPivot.add(rv);
  }

  // Layered 3D central shield boss (umbo)
  const bossFrame = new THREE.Mesh(getBoxGeo(0.08, 0.36, 0.36), goldMat);
  bossFrame.position.set(0.1, 0.04, 0);
  const bossDome = new THREE.Mesh(getBoxGeo(0.11, 0.24, 0.24), heavyPlateMat);
  bossDome.position.set(0.1, 0.04, 0);
  const bossStud = new THREE.Mesh(getBoxGeo(0.14, 0.12, 0.12), shieldBossMat);
  bossStud.position.set(0.1, 0.04, 0);

  // Rear forearm strap & iron grip handle
  const rearStrap = new THREE.Mesh(getBoxGeo(0.1, 0.38, 0.1), leatherMat);
  rearStrap.position.set(-0.1, 0, 0.16);
  const rearGrip = new THREE.Mesh(getBoxGeo(0.1, 0.34, 0.08), ironMat);
  rearGrip.position.set(-0.12, 0, -0.14);

  shieldPivot.add(
    shieldCore,
    bastionTop,
    bastionBot,
    shieldFace,
    shieldRimTop,
    shieldRimBot,
    shieldRimL,
    shieldRimR,
    cornerPlateL,
    cornerPlateR,
    groundSpike,
    bandTop,
    bandBot,
    spine,
    bossFrame,
    bossDome,
    bossStud,
    rearStrap,
    rearGrip
  );
  addVoxelDetails(shieldPivot, shieldBossMat, [
    [0.10, 0.25, 0.075, 0.12, 0.34, 0.24],
    [0.10, 0.25, 0.075, 0.12, 0.34, -0.24],
    [0.10, 0.11, 0.24, 0.12, 0.61, 0],
    [0.10, 0.11, 0.24, 0.12, -0.59, 0],
  ]);
  // Raised rim profile reads from the side even when the shield faces away.
  addVoxelDetails(shieldPivot, trimMat, side === 0 ? [
    [0.16, 0.15, 0.7, 0, 0.85, 0], [0.16, 0.13, 0.34, 0, 0.98, 0],
  ] : [-1, 0, 1].map(i => [0.18, i ? 0.21 : 0.33, 0.18, 0, 0.88, i * 0.32]));
  bodyRoot.add(shieldPivot);

  // Right arm holding upgraded Broadsword (Blue) or Heavy War-Axe (Red)
  const weaponPivot = createArmoredArm(-0.54);
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0.14, -0.68, 0);
  if (side === 0) {
    // Upgraded stepped Diamond Broadsword with pommel & wide crossguard
    const pommel = new THREE.Mesh(getBoxGeo(0.16, 0.14, 0.16), goldMat);
    pommel.position.set(-0.04, -0.14, 0);
    const hilt = new THREE.Mesh(getBoxGeo(0.12, 0.32, 0.12), darkWoodMat);
    const guard = new THREE.Mesh(getBoxGeo(0.16, 0.12, 0.48), goldMat);
    guard.position.set(0.14, 0.14, 0);
    const blade1 = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 0.24, 0.12), armorMat));
    blade1.position.set(0.32, 0.28, 0);
    const blade2 = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 0.24, 0.12), armorMat));
    blade2.position.set(0.5, 0.46, 0);
    const blade3 = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.22, 0.1), armorMat));
    blade3.position.set(0.68, 0.64, 0);
    const fuller = new THREE.Mesh(getBoxGeo(0.36, 0.08, 0.14), ironMat);
    fuller.position.set(0.46, 0.42, 0);
    fuller.rotation.z = Math.PI * 0.25;
    const tip = enableShadow(new THREE.Mesh(getBoxGeo(0.18, 0.18, 0.1), armorMat));
    tip.position.set(0.84, 0.8, 0);
    weaponGroup.add(pommel, hilt, guard, blade1, blade2, blade3, fuller, tip);
  } else {
    // Upgraded Heavy Netherite War-Axe with banded shaft, gold edge & rear spike
    const shaft = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 1.24, 0.12), darkWoodMat));
    shaft.rotation.z = -0.65;
    shaft.position.set(0.35, 0.32, 0);
    const shaftBand = new THREE.Mesh(getBoxGeo(0.15, 0.14, 0.15), goldMat);
    shaftBand.rotation.z = -0.65;
    shaftBand.position.set(0.18, 0.18, 0);
    const axeHead = enableShadow(new THREE.Mesh(getBoxGeo(0.48, 0.54, 0.14), heavyPlateMat));
    axeHead.position.set(0.72, 0.56, 0);
    axeHead.rotation.z = -0.65;
    const axeEdge = new THREE.Mesh(getBoxGeo(0.13, 0.58, 0.15), goldMat);
    axeEdge.position.set(0.93, 0.41, 0);
    axeEdge.rotation.z = -0.65;
    const rearSpike = new THREE.Mesh(getBoxGeo(0.24, 0.14, 0.1), ironMat);
    rearSpike.position.set(0.54, 0.69, 0);
    rearSpike.rotation.z = -0.65;
    weaponGroup.add(shaft, shaftBand, axeHead, axeEdge, rearSpike);
  }
  weaponPivot.add(weaponGroup);
  bodyRoot.add(weaponPivot);

  parts.legL = legL;
  parts.legR = legR;
  parts.armL = armL;
  parts.capeBack = capeBack;
  parts.shieldPivot = shieldPivot;
  parts.shieldBossMat = shieldBossMat;
  parts.weaponPivot = weaponPivot;
  parts.helmet = helmet;
}

export function buildInfantryRig(ctx) {
  const {
    side, c, bodyRoot, parts,
    primaryMat, secondaryMat, armorMat, ironMat, goldMat,
    crestMat, trimMat, oakMat, darkWoodMat, leatherMat, skinMat, bootsMat,
    feedbackMats, addSteveLegs, createSteveArm,
  } = ctx;
  // MINECRAFT LIGHT INFANTRY: Agile skirmisher, no tower shield, spear/halberd + crested steel cap
  const tunicMat = voxelMat(c.primary, { tex: c.clothTex, roughness: 0.88 });
  const lightPlateMat = voxelMat(c.accent, { tex: c.armorTex, roughness: 0.5, metalness: 0.3 });
  feedbackMats.add(tunicMat);
  feedbackMats.add(lightPlateMat);

  const { legL, legR } = addSteveLegs(leatherMat, bootsMat);

  // Lighter brigandine torso + leather belt + short sash
  const torso = enableShadow(new THREE.Mesh(getBoxGeo(0.38, 0.78, 0.66), tunicMat));
  torso.position.y = 1.18;
  const vest = enableShadow(new THREE.Mesh(getBoxGeo(0.42, 0.48, 0.7), lightPlateMat));
  vest.position.y = 1.3;
  const belt = new THREE.Mesh(getBoxGeo(0.46, 0.12, 0.74), leatherMat);
  belt.position.y = 0.86;
  const buckle = new THREE.Mesh(getBoxGeo(0.08, 0.14, 0.16), goldMat);
  buckle.position.set(0.23, 0.86, 0);
  const sash = enableShadow(new THREE.Mesh(getBoxGeo(0.08, 0.34, 0.24), primaryMat));
  sash.position.set(0.22, 0.64, 0);
  bodyRoot.add(torso, vest, belt, buckle, sash);

  // Light shoulder guard on lead side only for unmistakable agile silhouette
  const pauldron = enableShadow(new THREE.Mesh(getBoxGeo(0.34, 0.22, 0.28), ironMat));
  pauldron.position.set(0, 1.54, -0.44);
  const pauldronTrim = new THREE.Mesh(getBoxGeo(0.36, 0.06, 0.3), goldMat);
  pauldronTrim.position.set(0, 1.44, -0.44);
  bodyRoot.add(pauldron, pauldronTrim);

  // Open-face steel cap with crisp team plume crest
  const head = createMinecraftHead(c.faceTex, c.hair, 0.54);
  head.position.y = 1.9;
  const cap = enableShadow(new THREE.Mesh(getBoxGeo(0.62, 0.24, 0.62), ironMat));
  cap.position.set(0, 0.24, 0);
  const capRim = new THREE.Mesh(getBoxGeo(0.66, 0.06, 0.66), goldMat);
  capRim.position.set(0, 0.12, 0);
  const plume = enableShadow(new THREE.Mesh(getBoxGeo(0.42, 0.24, 0.12), primaryMat));
  plume.position.set(-0.08, 0.44, 0);
  const plumeTail = new THREE.Mesh(getBoxGeo(0.22, 0.18, 0.1), trimMat);
  plumeTail.position.set(-0.32, 0.36, 0);
  head.add(cap, capRim, plume, plumeTail);
  bodyRoot.add(head);

  // Agile free left arm (no heavy shield)
  const armL = new THREE.Group();
  armL.position.set(0, 1.52, 0.46);
  const sleeveL = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.36, 0.22), tunicMat));
  sleeveL.position.y = -0.18;
  const handL = enableShadow(new THREE.Mesh(getBoxGeo(0.2, 0.32, 0.2), skinMat));
  handL.position.y = -0.5;
  const bracerL = new THREE.Mesh(getBoxGeo(0.24, 0.18, 0.24), leatherMat);
  bracerL.position.y = -0.44;
  armL.add(sleeveL, handL, bracerL);
  bodyRoot.add(armL);

  // Right arm carrying long Spear / Halberd with small pennant
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, 1.52, -0.46);
  const sleeveR = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.36, 0.22), tunicMat));
  sleeveR.position.y = -0.18;
  const handR = enableShadow(new THREE.Mesh(getBoxGeo(0.2, 0.32, 0.2), skinMat));
  handR.position.y = -0.5;
  const bracerR = new THREE.Mesh(getBoxGeo(0.24, 0.18, 0.24), leatherMat);
  bracerR.position.y = -0.44;

  const spearGroup = new THREE.Group();
  spearGroup.position.set(0.18, -0.58, 0);
  spearGroup.rotation.z = -1.15;
  const shaft = enableShadow(new THREE.Mesh(getBoxGeo(0.1, 2.3, 0.1), darkWoodMat));
  shaft.position.y = 0.55;
  const ferrule = new THREE.Mesh(getBoxGeo(0.13, 0.14, 0.13), goldMat);
  ferrule.position.y = 1.62;
  const blade = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.56, 0.08), ironMat));
  blade.position.y = 1.94;
  const bladeTip = new THREE.Mesh(getBoxGeo(0.14, 0.22, 0.07), armorMat);
  bladeTip.position.y = 2.26;
  const halberdWing = new THREE.Mesh(getBoxGeo(0.28, 0.22, 0.07), ironMat);
  halberdWing.position.set(0.16, 1.84, 0);
  const pennant = new THREE.Mesh(getBoxGeo(0.32, 0.18, 0.05), primaryMat);
  pennant.position.set(0.18, 1.44, 0);
  spearGroup.add(shaft, ferrule, blade, bladeTip, halberdWing, pennant);
  weaponPivot.add(sleeveR, handR, bracerR, spearGroup);
  bodyRoot.add(weaponPivot);

  parts.legL = legL;
  parts.legR = legR;
  parts.armL = armL;
  parts.weaponPivot = weaponPivot;
  parts.head = head;
  parts.pennant = pennant;
}

export function buildArcherRig(ctx) {
  const {
    side, c, bodyRoot, parts,
    primaryMat, secondaryMat, armorMat, ironMat, goldMat,
    crestMat, trimMat, oakMat, darkWoodMat, leatherMat, skinMat, bootsMat,
    feedbackMats, addSteveLegs, createSteveArm,
  } = ctx;
  // MINECRAFT ARCHER: Leather/team tunic, voxel hood, back quiver, pixel recurve bow
  const { legL, legR } = addSteveLegs(leatherMat, bootsMat);

  const torso = enableShadow(new THREE.Mesh(getBoxGeo(0.4, 0.8, 0.68), primaryMat));
  torso.position.y = 1.18;
  const strap = new THREE.Mesh(getBoxGeo(0.44, 0.72, 0.16), leatherMat);
  strap.position.set(0, 1.2, 0);
  strap.rotation.x = 0.55;
  bodyRoot.add(torso, strap);
  const archerTrimMat = registerSideColorMat(side, voxelMat(c.trim, { roughness: 0.85 }), 'trim');
  addVoxelDetails(bodyRoot, leatherMat, [
    [0.45, 0.13, 0.74, 0, 0.84, 0],
    [0.47, 0.22, 0.22, 0, 1.51, 0.35],
    [0.47, 0.22, 0.22, 0, 1.51, -0.35],
    [0.18, 0.28, 0.30, -0.29, 0.83, 0.23],
  ], true);
  addVoxelDetails(bodyRoot, archerTrimMat, [[0.10, 0.14, 0.18, 0.26, 0.84, 0], [0.10, 0.22, 0.08, 0.23, 1.36, 0]]);

  // Steve Head + blocky leather/team archer hood
  const head = createMinecraftHead(c.faceTex, c.hair, 0.6);
  head.position.y = 1.88;
  const hoodTop = enableShadow(new THREE.Mesh(getBoxGeo(0.7, 0.18, 0.7), primaryMat));
  hoodTop.position.set(-0.02, 2.17, 0);
  const hoodBack = enableShadow(new THREE.Mesh(getBoxGeo(0.18, 0.58, 0.7), primaryMat));
  hoodBack.position.set(-0.32, 1.88, 0);
  const hoodTrimL = new THREE.Mesh(getBoxGeo(0.56, 0.5, 0.09), leatherMat);
  hoodTrimL.position.set(-0.08, 1.9, 0.32);
  const hoodTrimR = hoodTrimL.clone();
  hoodTrimR.position.z = -0.32;
  const hood = new THREE.Group();
  hood.position.y = 1.88;
  addVoxelDetails(hood, trimMat, [
    [0.42, 0.11, 0.12, -0.26, 0.42, 0.22, 0, 0, -0.5],
    [0.31, 0.1, 0.09, -0.5, 0.57, 0.22, 0, 0, -0.63],
  ]);
  addVoxelDetails(hood, primaryMat, [
    [0.58, 0.18, 0.62, -0.13, 0.42, 0],
    [0.27, 0.16, 0.52, -0.42, 0.24, 0],
  ], true);
  addVoxelDetails(hood, archerTrimMat, [[0.05, 0.08, 0.57, 0.32, 0.2, 0]]);
  for (const piece of [head, hoodTop, hoodBack, hoodTrimL, hoodTrimR]) {
    piece.position.y -= hood.position.y;
    hood.add(piece);
  }
  bodyRoot.add(hood);

  // Blocky back quiver + protruding pixel arrows
  const quiver = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 0.72, 0.28), leatherMat));
  quiver.position.set(-0.34, 1.26, -0.14);
  quiver.rotation.z = 0.32;
  const qFletch1 = new THREE.Mesh(getBoxGeo(0.14, 0.18, 0.14), voxelMat(0xf8fafc));
  qFletch1.position.set(-0.46, 1.66, -0.1);
  const qFletch2 = new THREE.Mesh(getBoxGeo(0.14, 0.18, 0.14), registerSideColorMat(side, voxelMat(c.accent), 'accent'));
  qFletch2.position.set(-0.4, 1.72, -0.2);
  bodyRoot.add(quiver, qFletch1, qFletch2);
  addVoxelDetails(bodyRoot, darkWoodMat, [[0.32, 0.12, 0.35, -0.43, 1.6, -0.14, 0, 0, 0.32], [0.29, 0.08, 0.31, -0.32, 1.11, -0.14, 0, 0, 0.32]]);
  const scarf = new THREE.Group();
  scarf.position.set(-0.24, 1.55, 0);
  addVoxelDetails(scarf, secondaryMat, [[0.1, 0.46, 0.26, -0.06, -0.23, 0.16]], true);
  addVoxelDetails(scarf, archerTrimMat, [[0.11, 0.07, 0.26, -0.06, -0.46, 0.16]]);
  bodyRoot.add(scarf);

  // Aiming arms & stepped pixel Minecraft Bow
  const bowPivot = new THREE.Group();
  bowPivot.position.set(0.26, 1.44, 0);

  // Independent forearms keep the bow hand steady and let the pulling hand move with the string.
  const aimArmL = new THREE.Group();
  aimArmL.position.set(-0.05, -0.02, 0.34);
  addVoxelDetails(aimArmL, primaryMat, [[0.43, 0.25, 0.27, 0.18, 0, 0]], true);
  addVoxelDetails(aimArmL, leatherMat, [[0.28, 0.27, 0.29, 0.44, 0, 0]], true);
  addVoxelDetails(aimArmL, skinMat, [[0.18, 0.22, 0.22, 0.62, 0, 0]], true);
  aimArmL.rotation.y = 0.48;
  const aimArmR = new THREE.Group();
  aimArmR.position.set(0.08, -0.02, -0.35);
  addVoxelDetails(aimArmR, primaryMat, [[0.34, 0.25, 0.25, 0.08, 0, 0]], true);
  addVoxelDetails(aimArmR, leatherMat, [[0.25, 0.27, 0.28, 0.32, 0, 0]], true);
  addVoxelDetails(aimArmR, skinMat, [[0.18, 0.22, 0.22, 0.51, 0, 0]], true);
  aimArmR.rotation.y = -0.54;
  bowPivot.add(aimArmL, aimArmR);

  // Pixelated stepped Minecraft bow limbs
  const bowSteps = [
    [0.62, 0.0, 0.14, 0.36],
    [0.54, 0.28, 0.14, 0.24],
    [0.42, 0.48, 0.14, 0.22],
    [0.26, 0.64, 0.18, 0.14],
    [0.54, -0.28, 0.14, 0.24],
    [0.42, -0.48, 0.14, 0.22],
    [0.26, -0.64, 0.18, 0.14],
  ];
  bowSteps.forEach(([bx, by, bw, bh]) => {
    const seg = enableShadow(new THREE.Mesh(getBoxGeo(bw, bh, 0.12), oakMat));
    seg.position.set(bx, by, 0);
    bowPivot.add(seg);
  });
  const bowStringMat = voxelMat(0xf8fafc);
  const stringTop = new THREE.Mesh(getBoxGeo(0.032, 1, 0.032), bowStringMat);
  const stringBottom = stringTop.clone();
  addVoxelDetails(bowPivot, darkWoodMat, [[0.18, 0.20, 0.15, 0.64, 0, 0], [0.16, 0.14, 0.15, 0.26, 0.65, 0], [0.16, 0.14, 0.15, 0.26, -0.65, 0]]);
  const bowInlayMat = voxelMat(side === 0 ? 0xe5e7eb : 0xfbbf24, { roughness: 0.48, metalness: 0.35 });
  addVoxelDetails(bowPivot, bowInlayMat, [
    [0.18, 0.07, 0.16, 0.59, 0.15, 0], [0.18, 0.07, 0.16, 0.59, -0.15, 0],
    [0.19, 0.06, 0.15, 0.26, 0.66, 0], [0.19, 0.06, 0.15, 0.26, -0.66, 0],
  ]);

  // Nocked pixel arrow
  const nockedArrow = new THREE.Group();
  nockedArrow.position.set(0.56, 0, 0);
  const aShaft = new THREE.Mesh(getBoxGeo(1.05, 0.08, 0.08), oakMat);
  const aTip = new THREE.Mesh(getBoxGeo(0.2, 0.16, 0.16), ironMat);
  aTip.position.x = 0.56;
  const aFletch = new THREE.Mesh(getBoxGeo(0.22, 0.2, 0.06), voxelMat(0xf8fafc));
  aFletch.position.x = -0.46;
  nockedArrow.add(aShaft, aTip, aFletch);

  bowPivot.add(stringTop, stringBottom, nockedArrow);
  bodyRoot.add(bowPivot);

  parts.legL = legL;
  parts.legR = legR;
  parts.bowPivot = bowPivot;
  parts.nockedArrow = nockedArrow;
  parts.stringTop = stringTop;
  parts.stringBottom = stringBottom;
  parts.aimArmR = aimArmR;
  parts.scarf = scarf;
  parts.hood = hood;
}
