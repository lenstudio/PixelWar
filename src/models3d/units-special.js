import * as THREE from 'three';
import {
  getBasicMat,
  getBoxGeo,
  enableShadow,
  addVoxelDetails,
  addWingWeb,
} from './voxel-primitives.js';
import {
  PALETTE,
  registerSideColorMat,
  voxelMat,
  createMinecraftHead,
} from './palette-textures.js';

// ============================================================================
// Unit Rig Builders — Cavalry, Casters & Dragon Rider
// ============================================================================

export const DRAGON_BREATH_BLOCKS = 32;

export function buildCavalryRig(ctx) {
  const {
    side, c, bodyRoot, parts,
    primaryMat, secondaryMat, armorMat, ironMat, goldMat,
    crestMat, trimMat, oakMat, darkWoodMat, leatherMat, skinMat, bootsMat,
    feedbackMats, addSteveLegs, createSteveArm,
  } = ctx;
  // MINECRAFT BLOCKY HORSE + VOXEL KNIGHT RIDER WITH LANCE
  const horseMat = voxelMat(0xffffff, { tex: c.horseTex, roughness: 0.94 });
  const maneMat = voxelMat(side === 0 ? 0x94a3b8 : 0x18181b, { roughness: 0.95 });
  const hoofMat = voxelMat(0x1f2937, { roughness: 0.9 });

  // Rectangular Minecraft horse torso
  const horseBody = enableShadow(new THREE.Mesh(getBoxGeo(1.85, 0.88, 0.92), horseMat));
  horseBody.position.set(0, 1.26, 0);
  const saddle = enableShadow(new THREE.Mesh(getBoxGeo(0.95, 0.16, 0.98), leatherMat));
  saddle.position.set(-0.08, 1.72, 0);
  const barding = enableShadow(new THREE.Mesh(getBoxGeo(1.52, 0.54, 1.0), crestMat));
  barding.position.set(-0.05, 1.22, 0);
  const bardingTrim = new THREE.Mesh(getBoxGeo(1.56, 0.12, 1.03), trimMat);
  bardingTrim.position.set(-0.05, 0.94, 0);
  bodyRoot.add(horseBody, saddle, barding, bardingTrim);
  addVoxelDetails(bodyRoot, armorMat, [
    [0.20, 0.64, 1.02, 0.78, 1.21, 0],
    [0.31, 0.56, 1.08, -0.84, 1.27, 0],
    [0.76, 0.36, 0.10, -0.38, 1.0, 0.54],
    [0.76, 0.36, 0.10, -0.38, 1.0, -0.54],
  ], true);
  addVoxelDetails(bodyRoot, goldMat, [
    [0.84, 0.075, 0.12, -0.38, 0.78, 0.55],
    [0.84, 0.075, 0.12, -0.38, 0.78, -0.55],
    [0.1, 0.17, 0.17, 0.9, 1.23, 0],
  ]);

  // Blocky Minecraft horse neck, cubic head, snout, ears, pixel eyes, mane, tail
  const neck = enableShadow(new THREE.Mesh(getBoxGeo(0.56, 0.95, 0.52), horseMat));
  neck.position.set(0.86, 1.82, 0);
  neck.rotation.z = -0.35;
  const hHead = enableShadow(new THREE.Mesh(getBoxGeo(0.66, 0.5, 0.54), horseMat));
  hHead.position.set(1.16, 2.26, 0);
  hHead.rotation.z = -0.22;
  const snout = enableShadow(new THREE.Mesh(getBoxGeo(0.46, 0.36, 0.44), horseMat));
  snout.position.set(1.54, 2.12, 0);
  snout.rotation.z = -0.22;
  const earL = enableShadow(new THREE.Mesh(getBoxGeo(0.14, 0.28, 0.14), horseMat));
  earL.position.set(0.96, 2.6, 0.18);
  const earR = earL.clone();
  earR.position.z = -0.18;
  const hEyeMat = getBasicMat('horse_eye_mat', { color: 0x0f172a });
  const hEyeL = new THREE.Mesh(getBoxGeo(0.12, 0.12, 0.04), hEyeMat);
  hEyeL.position.set(1.26, 2.34, 0.28);
  const hEyeR = hEyeL.clone();
  hEyeR.position.z = -0.28;
  const mane = enableShadow(new THREE.Mesh(getBoxGeo(0.2, 0.92, 0.18), maneMat));
  mane.position.set(0.62, 1.98, 0);
  mane.rotation.z = -0.35;
  const tail = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.85, 0.22), maneMat));
  tail.position.set(-1.08, 1.28, 0);
  tail.rotation.z = -0.42;
  const headRig = new THREE.Group();
  headRig.position.set(0.68, 1.55, 0);
  for (const part of [neck, hHead, snout, earL, earR, hEyeL, hEyeR, mane]) {
    part.position.sub(headRig.position);
    headRig.add(part);
  }
  addVoxelDetails(headRig, leatherMat, [
    [0.20, 0.36, 0.51, 0.89, 0.51, 0, 0, 0, -0.22],
    [0.33, 0.09, 0.58, 0.49, 0.80, 0, 0, 0, -0.22],
    [0.075, 0.38, 0.075, 0.61, 0.65, 0.28, 0, 0, 0.22],
    [0.075, 0.38, 0.075, 0.61, 0.65, -0.28, 0, 0, 0.22],
  ]);
  addVoxelDetails(headRig, armorMat, [[0.40, 0.13, 0.51, 0.53, 0.96, 0, 0, 0, -0.22]], true);
  addVoxelDetails(headRig, armorMat, [[0.09, 0.28, 0.43, 0.99, 0.58, 0, 0, 0, -0.24]], true);
  addVoxelDetails(headRig, maneMat, [[0.39, 0.23, 0.23, 0.01, 0.87, 0, 0, 0, 0.64]], true);
  addVoxelDetails(headRig, hoofMat, [[0.06, 0.09, 0.09, 1.08, 0.50, 0.12], [0.06, 0.09, 0.09, 1.08, 0.50, -0.12]]);
  addVoxelDetails(headRig, ironMat, [[0.12, 0.13, 0.10, 0.92, 0.53, 0.27], [0.12, 0.13, 0.10, 0.92, 0.53, -0.27]]);
  const tailRig = new THREE.Group(); tailRig.position.set(-0.92, 1.4, 0);
  tail.position.set(-0.16, -0.12, 0);
  tailRig.add(tail);
  addVoxelDetails(tailRig, maneMat, [[0.35, 0.40, 0.24, -0.28, -0.52, 0, 0, 0, -0.48]], true);
  bodyRoot.add(headRig, tailRig);

  // 4 Blocky Minecraft Horse Legs anchored cleanly at y = 0
  const legs = [];
  const knees = [];
  [
    [0.68, 0.3],
    [0.68, -0.3],
    [-0.68, 0.3],
    [-0.68, -0.3],
  ].forEach(([lx, lz]) => {
    const hip = new THREE.Group();
    hip.position.set(lx, 0.86, lz);
    const upper = enableShadow(new THREE.Mesh(getBoxGeo(0.30, 0.46, 0.30), horseMat));
    upper.position.y = -0.23;
    const knee = new THREE.Group();
    knee.position.y = -0.46;
    const lower = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 0.28, 0.24), horseMat));
    lower.position.y = -0.14;
    const hoof = enableShadow(new THREE.Mesh(getBoxGeo(0.30, 0.14, 0.31), hoofMat));
    hoof.position.set(0.035, -0.33, 0);
    knee.add(lower, hoof);
    hip.add(upper, knee);
    bodyRoot.add(hip);
    legs.push(hip);
    knees.push(knee);
  });

  // Voxel Knight Rider seated in saddle
  const rider = new THREE.Group();
  rider.position.set(-0.1, 1.72, 0);
  const rTorso = enableShadow(new THREE.Mesh(getBoxGeo(0.4, 0.76, 0.66), primaryMat));
  rTorso.position.y = 0.42;
  const rChest = enableShadow(new THREE.Mesh(getBoxGeo(0.45, 0.56, 0.72), armorMat));
  rChest.position.y = 0.46;
  const rHead = createMinecraftHead(c.faceTex, c.hair, 0.58);
  rHead.position.y = 1.1;
  const rHelm = enableShadow(new THREE.Mesh(getBoxGeo(0.66, 0.24, 0.66), armorMat));
  rHelm.position.y = 1.36;
  const rPlume = enableShadow(new THREE.Mesh(getBoxGeo(0.68, 0.24, 0.16), primaryMat));
  rPlume.position.set(-0.14, 1.56, 0);
  const cape = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 0.92, 0.58), secondaryMat));
  cape.position.set(-0.34, 0.44, 0);
  cape.rotation.z = 0.35;
  rider.add(rTorso, rChest, rHead, rHelm, rPlume, cape);
  for (const s of [-1, 1]) {
    addVoxelDetails(rider, armorMat, [
      [0.31, 0.35, 0.28, 0, 0.04, s * 0.46, s * 0.15, 0, -0.28],
      [0.36, 0.27, 0.24, 0.14, -0.21, s * 0.48, 0, 0, -0.15],
      [0.30, 0.23, 0.29, 0, 0.64, s * 0.42],
    ], true);
    addVoxelDetails(rider, bootsMat, [[0.32, 0.16, 0.26, 0.19, -0.38, s * 0.51]]);
    addVoxelDetails(rider, goldMat, [[0.34, 0.06, 0.27, 0.18, -0.46, s * 0.53]]);
  }
  addVoxelDetails(rider, ironMat, [[0.12, 0.12, 0.63, 0.29, 1.15, 0], [0.12, 0.18, 0.14, 0.30, 1.03, 0]]);
  addVoxelDetails(rider, primaryMat, [[0.34, 0.18, 0.15, -0.54, 1.47, 0, 0, 0, 0.32]], true);

  // Blocky jousting lance + wool pennant
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.16, 0.46, 0.46);
  const lance = enableShadow(new THREE.Mesh(getBoxGeo(3.2, 0.14, 0.14), oakMat));
  lance.position.x = 1.25;
  const guard = enableShadow(new THREE.Mesh(getBoxGeo(0.34, 0.42, 0.42), armorMat));
  guard.position.x = 0.34;
  const tip = enableShadow(new THREE.Mesh(getBoxGeo(0.55, 0.22, 0.22), ironMat));
  tip.position.x = 3.05;
  const pennant = new THREE.Mesh(
    getBoxGeo(0.88, 0.4, 0.06),
    voxelMat(c.cloth, { tex: c.bannerTex, roughness: 0.9 })
  );
  pennant.position.set(2.2, -0.26, 0);
  weaponPivot.add(lance, guard, tip, pennant);
  addVoxelDetails(weaponPivot, armorMat, [[0.24, 0.25, 0.25, 0.63, 0, 0], [0.24, 0.20, 0.20, 2.66, 0, 0]]);
  addVoxelDetails(weaponPivot, skinMat, [[0.24, 0.24, 0.24, 0.02, 0, 0]]);
  rider.add(weaponPivot);

  bodyRoot.add(rider);
  parts.legs = legs;
  parts.knees = knees;
  parts.horseHead = headRig;
  parts.horseTail = tailRig;
  parts.rider = rider;
  parts.cape = cape;
  parts.weaponPivot = weaponPivot;
  parts.pennant = pennant;
}

export function buildMageRig(ctx) {
  const {
    side, c, bodyRoot, parts,
    primaryMat, secondaryMat, armorMat, ironMat, goldMat,
    crestMat, trimMat, oakMat, darkWoodMat, leatherMat, skinMat, bootsMat,
    feedbackMats, addSteveLegs, createSteveArm,
  } = ctx;
  // MINECRAFT ARCH-MAGE / WIZARD: Ornate pixel-art robes, layered shoulder mantle,
  // flowing 2-segment cape, 4-tier crooked pointed wizard hat, cradled-crystal staff, & floating grimoire
  const robeMat = voxelMat(c.primary, { tex: c.mageRobeTex, roughness: 0.9 });
  const hatMat = voxelMat(c.secondary, { tex: c.mageHatTex, roughness: 0.92 });
  const innerTunicMat = voxelMat(side === 0 ? 0x0f172a : 0x260b10, { roughness: 0.94 });
  const bookCoverMat = voxelMat(c.secondary, { tex: c.bookCoverTex, roughness: 0.85 });
  const pageMat = voxelMat(0xfef3c7, { tex: 'spellbookPages', roughness: 0.92 });
  const crystalMat = voxelMat(c.magic, {
    tex: 'enchantGlow',
    emissive: c.magic,
    emissiveIntensity: 1.8,
    roughness: 0.18,
  });
  const crystalCoreMat = getBasicMat('crystal_core_mat', { color: 0xffffff });
  const crystalShellMat = getBasicMat(`crystal_shell_${side}`, {
    color: c.magic,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  feedbackMats.add(robeMat);
  feedbackMats.add(hatMat);

  // Grounded legs tucked cleanly inside layered flared robe skirt
  const { legL, legR } = addSteveLegs(innerTunicMat, bootsMat);

  // Flared layered robe skirt panels (front split + sides + back with gold hem)
  const skirtGroup = new THREE.Group();
  const skirtBack = enableShadow(new THREE.Mesh(getBoxGeo(0.14, 0.78, 0.78), robeMat));
  skirtBack.position.set(-0.22, 0.44, 0);
  skirtBack.rotation.z = -0.14;
  const skirtSideL = enableShadow(new THREE.Mesh(getBoxGeo(0.56, 0.76, 0.12), robeMat));
  skirtSideL.position.set(0, 0.44, 0.36);
  skirtSideL.rotation.x = -0.1;
  const skirtSideR = enableShadow(new THREE.Mesh(getBoxGeo(0.56, 0.76, 0.12), robeMat));
  skirtSideR.position.set(0, 0.44, -0.36);
  skirtSideR.rotation.x = 0.1;
  const skirtFrontL = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 0.74, 0.28), robeMat));
  skirtFrontL.position.set(0.22, 0.45, 0.22);
  skirtFrontL.rotation.z = 0.1;
  const skirtFrontR = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 0.74, 0.28), robeMat));
  skirtFrontR.position.set(0.22, 0.45, -0.22);
  skirtFrontR.rotation.z = 0.1;
  const hemL = new THREE.Mesh(getBoxGeo(0.6, 0.08, 0.14), goldMat);
  hemL.position.set(0, 0.09, 0.39);
  const hemR = hemL.clone();
  hemR.position.z = -0.39;
  skirtGroup.add(skirtBack, skirtSideL, skirtSideR, skirtFrontL, skirtFrontR, hemL, hemR);
  addVoxelDetails(skirtGroup, goldMat, [
    [0.04, 0.42, 0.05, 0.294, 0.48, 0.22], [0.04, 0.42, 0.05, 0.294, 0.48, -0.22],
    [0.05, 0.05, 0.25, 0.25, 0.13, 0.22], [0.05, 0.05, 0.25, 0.25, 0.13, -0.22],
  ]);
  bodyRoot.add(skirtGroup);

  // Ornate embroidered torso + waist sash + glowing gem buckle
  const torso = enableShadow(new THREE.Mesh(getBoxGeo(0.42, 0.82, 0.68), robeMat));
  torso.position.y = 1.22;
  const belt = new THREE.Mesh(getBoxGeo(0.48, 0.13, 0.74), goldMat);
  belt.position.y = 0.88;
  const beltGem = new THREE.Mesh(getBoxGeo(0.08, 0.14, 0.14), crystalMat);
  beltGem.position.set(0.24, 0.88, 0);
  bodyRoot.add(torso, belt, beltGem);
  addVoxelDetails(bodyRoot, hatMat, [[0.11, 0.6, 0.29, 0.24, 1.23, 0]], true);
  addVoxelDetails(bodyRoot, goldMat, [[0.055, 0.32, 0.06, 0.30, 1.26, 0], [0.055, 0.06, 0.25, 0.30, 1.26, 0], [0.055, 0.09, 0.09, 0.30, 1.45, 0]]);

  // Layered shoulder mantle / pauldron capelet + raised mystic collar
  const mantle = enableShadow(new THREE.Mesh(getBoxGeo(0.54, 0.2, 0.9), hatMat));
  mantle.position.y = 1.56;
  const mantleTrim = new THREE.Mesh(getBoxGeo(0.58, 0.06, 0.94), goldMat);
  mantleTrim.position.y = 1.46;
  const collarBack = enableShadow(new THREE.Mesh(getBoxGeo(0.14, 0.34, 0.68), hatMat));
  collarBack.position.set(-0.26, 1.76, 0);
  collarBack.rotation.z = -0.18;
  const collarGold = new THREE.Mesh(getBoxGeo(0.16, 0.06, 0.7), goldMat);
  collarGold.position.set(-0.29, 1.92, 0);
  bodyRoot.add(mantle, mantleTrim, collarBack, collarGold);

  // Swaying 2-segment back cape
  const capeTop = new THREE.Group();
  capeTop.position.set(-0.24, 1.56, 0);
  const capeUpperMesh = enableShadow(new THREE.Mesh(getBoxGeo(0.1, 0.72, 0.64), hatMat));
  capeUpperMesh.position.set(-0.08, -0.36, 0);
  capeUpperMesh.rotation.z = -0.14;
  const capeBot = new THREE.Group();
  capeBot.position.set(-0.14, -0.7, 0);
  const capeLowerMesh = enableShadow(new THREE.Mesh(getBoxGeo(0.1, 0.66, 0.72), hatMat));
  capeLowerMesh.position.set(-0.06, -0.33, 0);
  capeLowerMesh.rotation.z = -0.12;
  const capeHem = new THREE.Mesh(getBoxGeo(0.12, 0.09, 0.74), goldMat);
  capeHem.position.set(-0.1, -0.64, 0);
  capeBot.add(capeLowerMesh, capeHem);
  capeTop.add(capeUpperMesh, capeBot);
  addVoxelDetails(capeTop, goldMat, [[0.05, 0.34, 0.06, -0.13, -0.27, 0], [0.05, 0.06, 0.35, -0.13, -0.27, 0]]);
  addVoxelDetails(capeBot, goldMat, [[0.05, 0.40, 0.05, -0.12, -0.3, 0.28], [0.05, 0.40, 0.05, -0.12, -0.3, -0.28]]);
  bodyRoot.add(capeTop);

  // Refined Arch-Mage Head (crisp 16x16 shaded face, glowing eyes, trimmed wizard beard — no villager nose)
  const head = createMinecraftHead(c.mageFaceTex, c.hair, 0.58);
  head.position.y = 1.94;
  bodyRoot.add(head);

  // Iconic Multi-Tiered Crooked Pointed Wizard Hat (brim + gold trim + band/buckle + 4 tapering tiers)
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 2.22, 0);
  const hatBrim = enableShadow(new THREE.Mesh(getBoxGeo(1.12, 0.1, 1.12), hatMat));
  const hatBrimTrim = new THREE.Mesh(getBoxGeo(1.16, 0.05, 1.16), goldMat);
  hatBrimTrim.position.y = -0.02;
  const hatBand = enableShadow(new THREE.Mesh(getBoxGeo(0.73, 0.2, 0.73), primaryMat));
  hatBand.position.y = 0.12;
  const hatBuckle = new THREE.Mesh(getBoxGeo(0.08, 0.18, 0.22), goldMat);
  hatBuckle.position.set(0.35, 0.12, 0);
  const hatBuckleGem = new THREE.Mesh(getBoxGeo(0.1, 0.1, 0.1), crystalMat);
  hatBuckleGem.position.set(0.36, 0.12, 0);

  const tier1 = enableShadow(new THREE.Mesh(getBoxGeo(0.58, 0.34, 0.58), hatMat));
  tier1.position.set(-0.04, 0.34, 0);
  tier1.rotation.z = 0.1;
  const tier2 = enableShadow(new THREE.Mesh(getBoxGeo(0.44, 0.34, 0.44), hatMat));
  tier2.position.set(-0.13, 0.64, 0);
  tier2.rotation.z = 0.24;
  const tier3 = enableShadow(new THREE.Mesh(getBoxGeo(0.3, 0.32, 0.3), hatMat));
  tier3.position.set(-0.26, 0.92, 0);
  tier3.rotation.z = 0.42;
  const tier4 = enableShadow(new THREE.Mesh(getBoxGeo(0.18, 0.26, 0.18), hatMat));
  tier4.position.set(-0.42, 1.12, 0);
  tier4.rotation.z = 0.68;
  const hatTipGem = new THREE.Mesh(getBoxGeo(0.19, 0.19, 0.19), crystalMat);
  hatTipGem.rotation.z = Math.PI / 4;
  hatTipGem.position.set(-0.54, 1.18, 0);

  hatGroup.add(hatBrim, hatBrimTrim, hatBand, hatBuckle, hatBuckleGem, tier1, tier2, tier3, tier4, hatTipGem);
  bodyRoot.add(hatGroup);
  addVoxelDetails(hatGroup, goldMat, [
    [0.16, 0.06, 0.07, -0.43, 0.12, 0.36], [0.07, 0.06, 0.16, -0.48, 0.12, 0.31],
    [0.16, 0.06, 0.07, -0.43, 0.12, -0.36], [0.07, 0.06, 0.16, -0.48, 0.12, -0.31],
  ]);

  // Wide cuffed wizard sleeves (Left: grimoire hand; Right: staff hand)
  function createWizardArm(zPos) {
    const arm = new THREE.Group();
    arm.position.set(0, 1.52, zPos);
    const upper = enableShadow(new THREE.Mesh(getBoxGeo(0.28, 0.38, 0.28), robeMat));
    upper.position.y = -0.19;
    const cuff = enableShadow(new THREE.Mesh(getBoxGeo(0.34, 0.28, 0.34), robeMat));
    cuff.position.y = -0.48;
    const cuffTrim = new THREE.Mesh(getBoxGeo(0.36, 0.07, 0.36), goldMat);
    cuffTrim.position.y = -0.6;
    const hand = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.2, 0.22), skinMat));
    hand.position.y = -0.7;
    arm.add(upper, cuff, cuffTrim, hand);
    return arm;
  }

  const armL = createWizardArm(0.5);
  armL.rotation.z = 0.55;
  const armR = createWizardArm(-0.5);
  armR.rotation.z = 0.42;
  bodyRoot.add(armL, armR);

  // High-Detail Enchanted Staff (Right Hand: dark oak + gold ferrules + forked cradle + levitating crystal)
  const staffPivot = new THREE.Group();
  staffPivot.position.set(0.42, 1.16, -0.5);
  const staff = enableShadow(new THREE.Mesh(getBoxGeo(0.11, 2.55, 0.11), darkWoodMat));
  staff.position.y = 0.18;
  const ferruleBot = new THREE.Mesh(getBoxGeo(0.15, 0.12, 0.15), goldMat);
  ferruleBot.position.y = -1.04;
  const ferruleMid = new THREE.Mesh(getBoxGeo(0.15, 0.1, 0.15), goldMat);
  ferruleMid.position.y = 0.32;
  const ferruleTop = new THREE.Mesh(getBoxGeo(0.17, 0.14, 0.17), goldMat);
  ferruleTop.position.y = 1.38;

  // Forked / cradled golden staff head
  const cradleBase = enableShadow(new THREE.Mesh(getBoxGeo(0.16, 0.12, 0.54), goldMat));
  cradleBase.position.y = 1.5;
  const prongL = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 0.48, 0.12), goldMat));
  prongL.position.set(0, 1.78, 0.28);
  const prongR = prongL.clone();
  prongR.position.z = -0.28;
  const prongTipL = new THREE.Mesh(getBoxGeo(0.1, 0.12, 0.16), goldMat);
  prongTipL.position.set(0, 2.04, 0.22);
  const prongTipR = prongTipL.clone();
  prongTipR.position.z = -0.22;

  // Levitating rotating crystal cube (bright inner core + enchanted middle + translucent shell)
  const crystal = new THREE.Group();
  crystal.position.y = 1.82;
  const crystalCore = new THREE.Mesh(getBoxGeo(0.18, 0.18, 0.18), crystalCoreMat);
  const crystalInner = new THREE.Mesh(getBoxGeo(0.28, 0.28, 0.28), crystalMat);
  const crystalShell = new THREE.Mesh(getBoxGeo(0.4, 0.4, 0.4), crystalShellMat);
  crystal.add(crystalCore, crystalInner, crystalShell);
  const runeHalo = new THREE.Group();
  runeHalo.position.y = 1.82;
  addVoxelDetails(runeHalo, crystalMat, [
    [0.32, 0.035, 0.045, 0, 0, 0.46], [0.32, 0.035, 0.045, 0, 0, -0.46],
    [0.045, 0.035, 0.32, 0.46, 0, 0], [0.045, 0.035, 0.32, -0.46, 0, 0],
  ]);
  runeHalo.visible = false;

  staffPivot.add(
    staff,
    ferruleBot,
    ferruleMid,
    ferruleTop,
    cradleBase,
    prongL,
    prongR,
    prongTipL,
    prongTipR,
    crystal,
    runeHalo
  );
  bodyRoot.add(staffPivot);

  // Off-Hand Floating Minecraft Enchanted Grimoire (Left Hand)
  const bookPivot = new THREE.Group();
  bookPivot.position.set(0.48, 1.24, 0.54);
  bookPivot.rotation.set(0.18, -0.35, -0.28);

  const bookSpine = enableShadow(new THREE.Mesh(getBoxGeo(0.38, 0.08, 0.12), bookCoverMat));
  const coverL = enableShadow(new THREE.Mesh(getBoxGeo(0.4, 0.06, 0.34), bookCoverMat));
  coverL.position.set(0, 0.06, 0.18);
  coverL.rotation.x = 0.32;
  const coverR = enableShadow(new THREE.Mesh(getBoxGeo(0.4, 0.06, 0.34), bookCoverMat));
  coverR.position.set(0, 0.06, -0.18);
  coverR.rotation.x = -0.32;
  const pagesL = new THREE.Mesh(getBoxGeo(0.34, 0.06, 0.28), pageMat);
  pagesL.position.set(0, 0.1, 0.16);
  pagesL.rotation.x = 0.32;
  const pagesR = new THREE.Mesh(getBoxGeo(0.34, 0.06, 0.28), pageMat);
  pagesR.position.set(0, 0.1, -0.16);
  pagesR.rotation.x = -0.32;
  const bookRune = new THREE.Mesh(getBoxGeo(0.11, 0.11, 0.11), crystalMat);
  bookRune.position.set(0, 0.28, 0);

  const bookLeft = new THREE.Group();
  const bookRight = new THREE.Group();
  bookLeft.add(coverL, pagesL);
  bookRight.add(coverR, pagesR);
  addVoxelDetails(bookLeft, goldMat, [[0.20, 0.025, 0.035, 0, 0.14, 0.19], [0.035, 0.025, 0.12, 0, 0.14, 0.19]]);
  addVoxelDetails(bookRight, crystalMat, [[0.15, 0.025, 0.035, 0, 0.14, -0.19], [0.035, 0.025, 0.12, 0, 0.14, -0.19]]);
  bookPivot.add(bookSpine, bookLeft, bookRight, bookRune);
  bodyRoot.add(bookPivot);

  // 3 Delicate Orbiting Pixel Rune Motes
  const motes = [];
  for (let i = 0; i < 3; i++) {
    const mSize = i === 0 ? 0.13 : 0.1;
    const mote = new THREE.Mesh(getBoxGeo(mSize, mSize, mSize), crystalMat);
    bodyRoot.add(mote);
    motes.push(mote);
  }

  parts.legL = legL;
  parts.legR = legR;
  parts.armL = armL;
  parts.armR = armR;
  parts.capeTop = capeTop;
  parts.capeBot = capeBot;
  parts.hatGroup = hatGroup;
  parts.staffPivot = staffPivot;
  parts.crystal = crystal;
  parts.crystalShell = crystalShell;
  parts.crystalMat = crystalMat;
  parts.runeHalo = runeHalo;
  parts.bookPivot = bookPivot;
  parts.bookRune = bookRune;
  parts.bookLeft = bookLeft;
  parts.bookRight = bookRight;
  parts.skirtGroup = skirtGroup;
  parts.head = head;
  parts.motes = motes;
}

export function buildPriestRig(ctx) {
  const {
    side, c, bodyRoot, parts,
    primaryMat, secondaryMat, armorMat, ironMat, goldMat,
    crestMat, trimMat, oakMat, darkWoodMat, leatherMat, skinMat, bootsMat,
    feedbackMats, addSteveLegs, createSteveArm,
  } = ctx;
  // MINECRAFT HOLY PRIEST: Bright ivory/white & gold robe, radiant halo, golden holy staff
  const ivoryMat = voxelMat(0xf8fafc, { roughness: 0.86 });
  const whiteTrimMat = voxelMat(0xfef9c3, { roughness: 0.72, metalness: 0.15 });
  const holyGoldMat = voxelMat(0xfde047, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.65,
  });
  const holyCrystalMat = voxelMat(0xfef9c3, {
    emissive: 0xfde047,
    emissiveIntensity: 1.9,
    roughness: 0.15,
    unique: true,
  });
  const haloMat = getBasicMat('priest_halo_mat', {
    color: 0xfde047,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  feedbackMats.add(ivoryMat);

  // Legs tucked neatly under flared ivory robe
  const { legL, legR } = addSteveLegs(ivoryMat, goldMat);

  // Flared white/gold clerical robe skirt
  const skirtGroup = new THREE.Group();
  const skirtCore = enableShadow(new THREE.Mesh(getBoxGeo(0.56, 0.78, 0.72), ivoryMat));
  skirtCore.position.y = 0.44;
  const skirtHem = new THREE.Mesh(getBoxGeo(0.6, 0.09, 0.76), goldMat);
  skirtHem.position.y = 0.09;
  const stoleFront = new THREE.Mesh(getBoxGeo(0.06, 0.72, 0.2), primaryMat);
  stoleFront.position.set(0.28, 0.46, 0);
  const stoleTrim = new THREE.Mesh(getBoxGeo(0.07, 0.08, 0.22), goldMat);
  stoleTrim.position.set(0.28, 0.12, 0);
  skirtGroup.add(skirtCore, skirtHem, stoleFront, stoleTrim);
  bodyRoot.add(skirtGroup);

  // Ivory torso + gold shoulder mantle + team stole
  const torso = enableShadow(new THREE.Mesh(getBoxGeo(0.42, 0.82, 0.68), ivoryMat));
  torso.position.y = 1.22;
  const chestStole = new THREE.Mesh(getBoxGeo(0.46, 0.76, 0.2), primaryMat);
  chestStole.position.y = 1.22;
  const belt = new THREE.Mesh(getBoxGeo(0.48, 0.12, 0.74), goldMat);
  belt.position.y = 0.88;
  const mantle = enableShadow(new THREE.Mesh(getBoxGeo(0.54, 0.2, 0.86), whiteTrimMat));
  mantle.position.y = 1.56;
  const mantleTrim = new THREE.Mesh(getBoxGeo(0.58, 0.06, 0.9), goldMat);
  mantleTrim.position.y = 1.46;
  bodyRoot.add(torso, chestStole, belt, mantle, mantleTrim);

  // Head with soft white hood/veil & radiant floating gold halo behind it
  const head = createMinecraftHead(c.faceTex, c.hair, 0.54);
  head.position.y = 1.92;
  const veil = enableShadow(new THREE.Mesh(getBoxGeo(0.58, 0.34, 0.6), ivoryMat));
  veil.position.set(-0.04, 0.18, 0);
  const circlet = new THREE.Mesh(getBoxGeo(0.62, 0.07, 0.62), goldMat);
  circlet.position.set(0, 0.18, 0);
  head.add(veil, circlet);
  bodyRoot.add(head);

  const haloGroup = new THREE.Group();
  haloGroup.position.set(-0.26, 2.08, 0);
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI * 2) / 8;
    const seg = new THREE.Mesh(getBoxGeo(0.06, 0.12, 0.12), haloMat);
    seg.position.set(0, Math.sin(ang) * 0.42, Math.cos(ang) * 0.42);
    haloGroup.add(seg);
  }
  bodyRoot.add(haloGroup);

  // Arms with wide ivory sleeves
  function createPriestArm(zPos) {
    const arm = new THREE.Group();
    arm.position.set(0, 1.52, zPos);
    const upper = enableShadow(new THREE.Mesh(getBoxGeo(0.26, 0.38, 0.26), ivoryMat));
    upper.position.y = -0.19;
    const cuff = enableShadow(new THREE.Mesh(getBoxGeo(0.32, 0.24, 0.32), whiteTrimMat));
    cuff.position.y = -0.46;
    const cuffTrim = new THREE.Mesh(getBoxGeo(0.34, 0.06, 0.34), goldMat);
    cuffTrim.position.y = -0.58;
    const hand = enableShadow(new THREE.Mesh(getBoxGeo(0.2, 0.2, 0.2), skinMat));
    hand.position.y = -0.68;
    arm.add(upper, cuff, cuffTrim, hand);
    return arm;
  }
  const armL = createPriestArm(0.46);
  const armR = createPriestArm(-0.46);
  bodyRoot.add(armL, armR);

  // Golden Holy Staff with radiant cross/sunburst crystal
  const staffPivot = new THREE.Group();
  staffPivot.position.set(0.36, 1.16, -0.48);
  const staffShaft = enableShadow(new THREE.Mesh(getBoxGeo(0.11, 2.0, 0.11), ivoryMat));
  staffShaft.position.y = 0.25;
  const staffBandTop = new THREE.Mesh(getBoxGeo(0.15, 0.12, 0.15), holyGoldMat);
  staffBandTop.position.y = 1.24;
  const crossV = new THREE.Mesh(getBoxGeo(0.1, 0.62, 0.1), holyGoldMat);
  crossV.position.y = 1.62;
  const crossH = new THREE.Mesh(getBoxGeo(0.1, 0.1, 0.48), holyGoldMat);
  crossH.position.y = 1.68;
  const crystal = new THREE.Mesh(getBoxGeo(0.2, 0.2, 0.2), holyCrystalMat);
  crystal.rotation.set(Math.PI / 4, Math.PI / 4, 0);
  crystal.position.y = 1.68;
  staffPivot.add(staffShaft, staffBandTop, crossV, crossH, crystal);
  bodyRoot.add(staffPivot);

  parts.legL = legL;
  parts.legR = legR;
  parts.armL = armL;
  parts.armR = armR;
  parts.skirtGroup = skirtGroup;
  parts.head = head;
  parts.haloGroup = haloGroup;
  parts.staffPivot = staffPivot;
  parts.crystal = crystal;
  parts.crystalMat = holyCrystalMat;
}

export function buildDragonRiderRig(ctx) {
  const {
    side, c, bodyRoot, parts,
    primaryMat, secondaryMat, armorMat, ironMat, goldMat,
    crestMat, trimMat, oakMat, darkWoodMat, leatherMat, skinMat, bootsMat,
    feedbackMats, addSteveLegs, createSteveArm,
  } = ctx;
  // MINECRAFT VOXEL DRAGON RIDER: Blocky Team Drake + Voxel Dragon Knight
  const drakeGroup = new THREE.Group();
  drakeGroup.scale.setScalar(1.18);
  bodyRoot.add(drakeGroup);

  const drakeMat = voxelMat(c.primary, { tex: c.drakeTex, roughness: 0.88 });
  const drakeDarkMat = registerSideColorMat(side, voxelMat(c.secondary, { roughness: 0.92 }), 'secondary');
  const drakeBellyMat = registerSideColorMat(side, voxelMat(side === 0 ? 0x93c5fd : 0xf59e0b, { roughness: 0.85 }), 'accent');
  const membraneMat = registerSideColorMat(side, voxelMat(side === 0 ? 0x438fff : 0xe94235, {
    roughness: 0.88,
    side: 'd',
  }), 'primary');
  const spineMat = voxelMat(PALETTE.enderSpine, { roughness: 0.85 });
  const eyeMat = voxelMat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 2.4, roughness: 0.2 });

  // Blocky drake torso + belly plates + dorsal spine cubes
  const torso = enableShadow(new THREE.Mesh(getBoxGeo(2.55, 1.05, 1.15), drakeMat));
  torso.position.set(-0.05, 0.24, 0);
  drakeGroup.add(torso);

  for (let i = 0; i < 5; i++) {
    const plate = new THREE.Mesh(getBoxGeo(0.42, 0.18, 0.86), drakeBellyMat);
    plate.position.set(0.84 - i * 0.44, -0.32, 0);
    drakeGroup.add(plate);
  }
  for (let i = 0; i < 5; i++) {
    const sp = enableShadow(new THREE.Mesh(getBoxGeo(0.28, 0.34, 0.22), spineMat));
    sp.position.set(0.85 - i * 0.45, 0.92, 0);
    drakeGroup.add(sp);
  }
  for (const s of [-1, 1]) {
    addVoxelDetails(drakeGroup, drakeDarkMat, [[0.53, 0.52, 0.16, 0.83, 0.31, s * 0.58, 0, 0, 0.15], [0.52, 0.41, 0.15, -0.84, 0.25, s * 0.58, 0, 0, -0.17]], true);
  }

  // 2-segment blocky neck + cubic head + hinged jaw
  const neck1 = new THREE.Group();
  neck1.position.set(1.18, 0.45, 0);
  const n1Mesh = enableShadow(new THREE.Mesh(getBoxGeo(0.82, 0.62, 0.62), drakeMat));
  n1Mesh.position.set(0.38, 0.16, 0);
  const n1Spine = new THREE.Mesh(getBoxGeo(0.26, 0.24, 0.2), spineMat);
  n1Spine.position.set(0.38, 0.56, 0);
  neck1.add(n1Mesh, n1Spine);

  const neck2 = new THREE.Group();
  neck2.position.set(0.76, 0.3, 0);
  const n2Mesh = enableShadow(new THREE.Mesh(getBoxGeo(0.74, 0.54, 0.56), drakeMat));
  n2Mesh.position.set(0.34, 0.08, 0);
  neck2.add(n2Mesh);

  const head = new THREE.Group();
  head.position.set(0.7, 0.12, 0);
  const skull = enableShadow(new THREE.Mesh(getBoxGeo(0.84, 0.62, 0.68), drakeMat));
  skull.position.set(0.28, 0.08, 0);
  const snout = enableShadow(new THREE.Mesh(getBoxGeo(0.68, 0.36, 0.52), drakeMat));
  snout.position.set(0.95, 0.06, 0);
  const nostrilL = new THREE.Mesh(getBoxGeo(0.14, 0.1, 0.12), drakeDarkMat);
  nostrilL.position.set(1.16, 0.28, 0.14);
  const nostrilR = nostrilL.clone();
  nostrilR.position.z = -0.14;
  const eyeL = new THREE.Mesh(getBoxGeo(0.2, 0.14, 0.06), eyeMat);
  eyeL.position.set(0.46, 0.2, 0.36);
  const eyeR = eyeL.clone();
  eyeR.position.z = -0.36;
  const hornL = enableShadow(new THREE.Mesh(getBoxGeo(0.56, 0.16, 0.16), spineMat));
  hornL.position.set(-0.18, 0.44, 0.22);
  hornL.rotation.z = 0.35;
  const hornR = hornL.clone();
  hornR.position.z = -0.22;

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0.24, -0.18, 0);
  const jawMesh = enableShadow(new THREE.Mesh(getBoxGeo(0.98, 0.2, 0.48), drakeBellyMat));
  jawMesh.position.set(0.46, -0.04, 0);
  jawPivot.add(jawMesh);

  const breathGroup = new THREE.InstancedMesh(getBoxGeo(1, 1, 1), new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }), DRAGON_BREATH_BLOCKS);
  breathGroup.position.set(1.30, -0.15, 0);
  breathGroup.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  breathGroup.frustumCulled = false;
  breathGroup.visible = false;

  head.add(skull, snout, nostrilL, nostrilR, eyeL, eyeR, hornL, hornR, jawPivot, breathGroup);
  const fangMat = voxelMat(0xe2e8f0, { roughness: 0.55 });
  for (const s of [-1, 1]) {
    addVoxelDetails(head, spineMat, [[0.28, 0.13, 0.20, 0.20, 0.31, 0.36 * s], [0.36, 0.17, 0.18, -0.02, 0.49, 0.28 * s, 0, 0, 0.48]], true);
    addVoxelDetails(head, fangMat, [[0.12, 0.18, 0.10, 0.91, -0.16, 0.23 * s], [0.12, 0.16, 0.10, 1.16, -0.13, 0.19 * s]]);
    addVoxelDetails(jawPivot, fangMat, [[0.11, 0.15, 0.10, 0.72, 0.08, 0.21 * s]]);
  }
  neck2.add(head);
  neck1.add(neck2);
  drakeGroup.add(neck1);

  // Hinged 2-joint blocky voxel wings
  function buildVoxelWing(sign) {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.42, 0.64, sign * 0.58);
    const innerBone = enableShadow(new THREE.Mesh(getBoxGeo(0.28, 0.24, 1.65), drakeDarkMat));
    innerBone.position.set(0.12, 0.04, sign * 0.82);
    shoulder.add(innerBone);
    addWingWeb(shoulder, membraneMat, sign, 1.9, 1.65, 0.15, 0, [0.65, 0.82, 1, 0.91, 0.83]);
    addVoxelDetails(shoulder, drakeDarkMat, [[0.11, 0.10, 1.56, -0.52, 0.06, sign * 0.79, 0, sign * -0.55], [0.18, 0.12, 0.28, -1.13, 0.0, sign * 1.1]]);

    const outer = new THREE.Group();
    outer.position.set(0.12, 0.04, sign * 1.64);
    const outerBone = enableShadow(new THREE.Mesh(getBoxGeo(0.22, 0.18, 2.35), drakeDarkMat));
    outerBone.position.set(0.06, 0, sign * 1.18);
    outer.add(outerBone);
    addVoxelDetails(outer, trimMat, [
      [0.24, 0.2, 0.36, 0.06, 0, sign * 1.92],
      [0.42, 0.12, 0.19, -0.23, -0.02, sign * 1.78, 0, sign * -0.48],
    ]);
    addWingWeb(outer, membraneMat, sign, 1.72, 2.38, 0.1, -0.02, [1, 0.94, 0.72, 0.77, 0.57, 0.35, 0.17]);
    addVoxelDetails(outer, drakeDarkMat, [[0.11, 0.11, 1.62, -0.55, 0.04, sign * 0.67, 0, sign * -0.58], [0.10, 0.10, 1.45, -0.28, 0.04, sign * 1.68, 0, sign * -0.38]]);
    addVoxelDetails(outer, spineMat, [[0.32, 0.16, 0.22, 0.12, 0.04, sign * 2.33, 0, sign * 0.7], [0.22, 0.14, 0.18, -1.08, 0.03, sign * 1.34]], true);
    shoulder.add(outer);
    return { shoulder, outer };
  }

  const wingL = buildVoxelWing(1);
  const wingR = buildVoxelWing(-1);
  drakeGroup.add(wingL.shoulder, wingR.shoulder);

  // 3-segment articulated blocky tail
  const tail1 = new THREE.Group();
  tail1.position.set(-1.32, 0.2, 0);
  const t1Mesh = enableShadow(new THREE.Mesh(getBoxGeo(1.0, 0.58, 0.62), drakeMat));
  t1Mesh.position.x = -0.48;
  tail1.add(t1Mesh);

  const tail2 = new THREE.Group();
  tail2.position.set(-0.98, 0, 0);
  const t2Mesh = enableShadow(new THREE.Mesh(getBoxGeo(0.95, 0.44, 0.46), drakeMat));
  t2Mesh.position.x = -0.46;
  tail2.add(t2Mesh);

  const tail3 = new THREE.Group();
  tail3.position.set(-0.94, 0, 0);
  const t3Mesh = enableShadow(new THREE.Mesh(getBoxGeo(0.85, 0.3, 0.32), drakeMat));
  t3Mesh.position.x = -0.42;
  const spade = enableShadow(new THREE.Mesh(getBoxGeo(0.55, 0.16, 0.68), drakeBellyMat));
  spade.position.x = -0.92;
  tail3.add(t3Mesh, spade);
  addVoxelDetails(tail1, spineMat, [[0.28, 0.28, 0.17, -0.47, 0.36, 0]], true);
  addVoxelDetails(tail2, spineMat, [[0.25, 0.24, 0.15, -0.43, 0.29, 0]], true);
  addVoxelDetails(tail3, drakeDarkMat, [[0.31, 0.15, 0.38, -1.18, 0.02, 0]], true);
  tail2.add(tail3);
  tail1.add(tail2);
  drakeGroup.add(tail1);

  // Tucked blocky hind legs
  const drakeLegs = [];
  [-1, 1].forEach((sz) => {
    const leg = new THREE.Group();
    leg.position.set(-0.78, -0.22, sz * 0.52);
    const thigh = enableShadow(new THREE.Mesh(getBoxGeo(0.46, 0.52, 0.28), drakeDarkMat));
    thigh.rotation.z = 0.38;
    const shin = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 0.48, 0.24), drakeMat));
    shin.position.set(-0.18, -0.36, 0);
    shin.rotation.z = -0.45;
    leg.add(thigh, shin);
    addVoxelDetails(leg, fangMat, [[0.22, 0.08, 0.075, -0.08, -0.60, -0.09], [0.24, 0.08, 0.075, -0.07, -0.60, 0.09]]);
    drakeGroup.add(leg);
    drakeLegs.push(leg);
  });

  // Voxel Dragon Knight Rider
  const saddle = enableShadow(new THREE.Mesh(getBoxGeo(0.82, 0.18, 0.78), leatherMat));
  saddle.position.set(0.02, 0.82, 0);
  drakeGroup.add(saddle);

  const rider = new THREE.Group();
  rider.position.set(0.02, 0.92, 0);
  const rTorso = enableShadow(new THREE.Mesh(getBoxGeo(0.4, 0.74, 0.66), primaryMat));
  rTorso.position.y = 0.4;
  const rChest = enableShadow(new THREE.Mesh(getBoxGeo(0.44, 0.54, 0.72), armorMat));
  rChest.position.y = 0.44;
  const rHead = createMinecraftHead(c.faceTex, c.hair, 0.56);
  rHead.position.y = 1.06;
  const rHelm = enableShadow(new THREE.Mesh(getBoxGeo(0.64, 0.22, 0.64), armorMat));
  rHelm.position.y = 1.32;
  const wingCrestL = new THREE.Mesh(getBoxGeo(0.16, 0.44, 0.12), goldMat);
  wingCrestL.position.set(-0.08, 1.48, 0.36);
  wingCrestL.rotation.x = 0.45;
  const wingCrestR = wingCrestL.clone();
  wingCrestR.position.z = -0.36;
  wingCrestR.rotation.x = -0.45;

  const cape1 = new THREE.Group();
  cape1.position.set(-0.24, 0.68, 0);
  const c1Mesh = enableShadow(new THREE.Mesh(getBoxGeo(0.72, 0.08, 0.54), secondaryMat));
  c1Mesh.position.set(-0.34, -0.04, 0);
  const cape2 = new THREE.Group();
  cape2.position.set(-0.68, -0.06, 0);
  const c2Mesh = enableShadow(new THREE.Mesh(getBoxGeo(0.68, 0.08, 0.56), secondaryMat));
  c2Mesh.position.set(-0.32, -0.04, 0);
  cape2.add(c2Mesh);
  cape1.add(c1Mesh, cape2);

  const lanceGroup = new THREE.Group();
  lanceGroup.position.set(0.2, 0.44, 0.44);
  const lance = enableShadow(new THREE.Mesh(getBoxGeo(2.7, 0.12, 0.12), oakMat));
  lance.position.x = 1.0;
  const lTip = new THREE.Mesh(getBoxGeo(0.48, 0.2, 0.2), eyeMat);
  lTip.position.x = 2.52;
  const lPennant = new THREE.Mesh(
    getBoxGeo(0.76, 0.32, 0.06),
    voxelMat(c.cloth, { tex: c.bannerTex, roughness: 0.9 })
  );
  lPennant.position.set(1.9, -0.2, 0);
  lanceGroup.add(lance, lTip, lPennant);

  rider.add(rTorso, rChest, rHead, rHelm, wingCrestL, wingCrestR, cape1, lanceGroup);
  for (const s of [-1, 1]) {
    addVoxelDetails(rider, armorMat, [[0.36, 0.24, 0.30, 0, 0.63, s * 0.42], [0.29, 0.38, 0.26, 0.05, -0.09, s * 0.42, s * 0.2]], true);
    addVoxelDetails(rider, bootsMat, [[0.32, 0.16, 0.24, 0.16, -0.31, s * 0.43]]);
  }
  addVoxelDetails(rider, goldMat, [[0.08, 0.17, 0.62, 0.32, 1.14, 0], [0.10, 0.09, 0.25, 0.34, 1.02, 0]]);
  addVoxelDetails(lanceGroup, armorMat, [[0.28, 0.30, 0.30, 0.24, 0, 0], [0.20, 0.20, 0.20, 2.18, 0, 0]]);
  drakeGroup.add(rider);

  parts.drakeGroup = drakeGroup;
  parts.wingL = wingL;
  parts.wingR = wingR;
  parts.neck1 = neck1;
  parts.neck2 = neck2;
  parts.drakeLegs = drakeLegs;
  parts.lanceGroup = lanceGroup;
  parts.jawPivot = jawPivot;
  parts.breathGroup = breathGroup;
  parts.tail1 = tail1;
  parts.tail2 = tail2;
  parts.tail3 = tail3;
  parts.cape1 = cape1;
  parts.cape2 = cape2;
  parts.lPennant = lPennant;
  parts.rider = rider;
}
