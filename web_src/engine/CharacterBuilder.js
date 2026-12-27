import * as THREE from 'three';
import { CUSTOMIZATION_OPTIONS } from '../data/worldData.js';

function makeLimbGeo(rTop, rMid, rBot, len) {
  const pts = [
    new THREE.Vector2(rBot * 0.85, -len),
    new THREE.Vector2(rBot, -len * 0.92),
    new THREE.Vector2(rMid, -len * 0.48),
    new THREE.Vector2(rTop, -len * 0.06),
    new THREE.Vector2(rTop * 0.82, 0)
  ];
  return new THREE.LatheGeometry(pts, 14);
}

function makeTorsoGeo(isNadia) {
  const pts = isNadia
    ? [
        new THREE.Vector2(0.02, 0.0),
        new THREE.Vector2(0.155, 0.04),  // hips
        new THREE.Vector2(0.125, 0.19),  // narrow waist
        new THREE.Vector2(0.165, 0.36),  // bust/chest
        new THREE.Vector2(0.175, 0.48),  // upper chest/shoulders
        new THREE.Vector2(0.075, 0.56),  // shoulder taper
        new THREE.Vector2(0.055, 0.59)   // neck base
      ]
    : [
        new THREE.Vector2(0.02, 0.0),
        new THREE.Vector2(0.165, 0.04),  // hips
        new THREE.Vector2(0.155, 0.19),  // waist
        new THREE.Vector2(0.205, 0.40),  // chest
        new THREE.Vector2(0.220, 0.51),  // broad shoulders
        new THREE.Vector2(0.088, 0.58),  // trapezius
        new THREE.Vector2(0.068, 0.61)   // neck base
      ];
  return new THREE.LatheGeometry(pts, 18);
}

/**
 * Smooth, anatomically proportioned 3D protagonist rigs:
 * - Ethan Cole: Black male, warm brown skin, curly taper fade, goatee, open hoodie/outfits, chain, sneakers
 * - Nadia Reyes: Fair/light olive-tan white woman, dark chestnut wavy ponytail + framing bangs, hoop earrings, fitted outfits
 */
export function buildProtagonistRig(profile) {
  const root = new THREE.Group();
  const isNadia = profile.id === 'nadia';

  const skinColor = isNadia ? 0xe5b297 : 0x76452a;
  const lipColor = isNadia ? 0xbc625b : 0x5c3420;
  const hairColor = isNadia ? 0x201511 : 0x131111;

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.58, metalness: 0.03 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.82, metalness: 0.05 });
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf5f5f7 });
  const irisMat = new THREE.MeshBasicMaterial({ color: isNadia ? 0x332016 : 0x1a120d });
  const lipMat = new THREE.MeshStandardMaterial({ color: lipColor, roughness: 0.45 });

  const outfitList = CUSTOMIZATION_OPTIONS.outfits[profile.id];
  const outfit = outfitList.find((o) => o.id === profile.outfit) || outfitList[0];

  const topMat = new THREE.MeshStandardMaterial({ color: outfit.topColor, roughness: 0.64 });
  const innerMat = new THREE.MeshStandardMaterial({ color: outfit.innerColor, roughness: 0.7 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: outfit.pantsColor, roughness: 0.75 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: outfit.shoeColor, roughness: 0.48 });
  const soleMat = new THREE.MeshStandardMaterial({ color: isNadia ? 0x121216 : 0xe5e7eb, roughness: 0.6 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ec, metalness: 0.9, roughness: 0.18 });

  const accSet = new Set(profile.accessories || []);
  const hipY = 0.91;

  // ==================== SMOOTH ORGANIC TORSO & CLOTHING ====================
  const torsoGeo = makeTorsoGeo(isNadia);
  const baseTorso = new THREE.Mesh(torsoGeo, (isNadia && outfit.id === 'noir_top') ? skinMat : innerMat);
  baseTorso.scale.set(1.12, 1.0, 0.70);
  baseTorso.position.y = hipY - 0.02;
  root.add(baseTorso);

  if (!isNadia) {
    // Open hoodie / jacket shell wrapping smoothly around torso
    const jacketMat = topMat;
    const shell = new THREE.Mesh(torsoGeo, jacketMat);
    shell.scale.set(1.19, 1.01, 0.74);
    shell.position.set(0, hipY - 0.02, -0.015);
    // Open front zipper gap achieved with front inner tee chest plate
    const teeFront = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.48, 12), innerMat);
    teeFront.scale.set(0.95, 1, 0.42);
    teeFront.position.set(0, hipY + 0.29, 0.095);

    const hoodCollar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.042, 10, 18, Math.PI * 1.45), jacketMat);
    hoodCollar.rotation.x = Math.PI / 2 + 0.15;
    hoodCollar.rotation.z = -Math.PI * 0.22;
    hoodCollar.position.set(0, hipY + 0.54, -0.03);
    root.add(shell, teeFront, hoodCollar);
  } else {
    if (outfit.id === 'noir_top') {
      // Fitted sleeveless top covering mid/lower torso, bare shoulders & collarbone
      const topMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.158, 0.135, 0.34, 16),
        topMat
      );
      topMesh.scale.set(1.12, 1, 0.74);
      topMesh.position.y = hipY + 0.22;
      root.add(topMesh);
    } else {
      const jacket = new THREE.Mesh(torsoGeo, topMat);
      jacket.scale.set(1.17, 0.86, 0.76);
      jacket.position.y = hipY + 0.08;
      root.add(jacket);
    }
  }

  // Pelvis / Waistband
  const pelvis = new THREE.Mesh(
    new THREE.SphereGeometry(isNadia ? 0.165 : 0.175, 16, 12),
    pantsMat
  );
  pelvis.scale.set(1.12, 0.76, 0.76);
  pelvis.position.y = hipY - 0.01;
  root.add(pelvis);

  // Accessories: Kevlar Vest & Duffel Bag
  if (accSet.has('vest')) {
    const vestMat = new THREE.MeshStandardMaterial({ color: 0x1c2229, roughness: 0.72 });
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.38, 14), vestMat);
    vest.scale.set(1.16, 1, 0.78);
    vest.position.set(0, hipY + 0.31, 0.01);
    root.add(vest);
  }
  if (accSet.has('duffel')) {
    const bag = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.12, 0.28, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.7 })
    );
    bag.rotation.z = Math.PI / 2;
    bag.position.set(0, hipY + 0.31, -0.19);
    root.add(bag);
  }

  // ==================== NECK & SCULPTED HEAD ====================
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(isNadia ? 0.048 : 0.058, isNadia ? 0.058 : 0.068, 0.14, 12),
    skinMat
  );
  neck.position.y = hipY + 0.60;
  root.add(neck);

  if (!isNadia && accSet.has('jewelry')) {
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.013, 8, 20), silverMat);
    chain.rotation.x = Math.PI / 2 + 0.35;
    chain.position.set(0, hipY + 0.54, 0.045);
    root.add(chain);
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(0, hipY + 0.76, 0.015);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.128, 20, 16), skinMat);
  cranium.scale.set(0.90, 1.08, 0.96);
  const chin = new THREE.Mesh(
    new THREE.SphereGeometry(isNadia ? 0.072 : 0.084, 14, 12),
    skinMat
  );
  chin.scale.set(0.96, 1.05, 0.95);
  chin.position.set(0, -0.065, 0.032);
  headGroup.add(cranium, chin);

  // Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), skinMat);
    ear.scale.set(0.42, 0.88, 0.68);
    ear.position.set(side * 0.116, -0.008, -0.01);
    headGroup.add(ear);

    if (isNadia && accSet.has('jewelry')) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0045, 8, 18), silverMat);
      hoop.rotation.y = Math.PI / 2;
      hoop.position.set(side * 0.122, -0.048, -0.01);
      headGroup.add(hoop);
    }

    // Eyes + Upper Eyelid + Sculpted Brow
    const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), eyeWhiteMat);
    eyeWhite.scale.set(1.15, 0.68, 0.55);
    eyeWhite.position.set(side * 0.043, 0.014, 0.112);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.010, 8, 8), irisMat);
    iris.position.set(side * 0.043, 0.014, 0.122);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.006, 0.014), skinMat);
    lid.position.set(side * 0.043, 0.025, 0.118);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.032, 4, 6), hairMat);
    brow.rotation.z = Math.PI / 2 + side * (isNadia ? -0.14 : -0.06);
    brow.position.set(side * 0.043, 0.041, 0.117);

    headGroup.add(eyeWhite, iris, lid, brow);
  }

  // Sculpted Nose
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.032, 4, 8), skinMat);
  noseBridge.rotation.x = -0.26;
  noseBridge.position.set(0, -0.012, 0.126);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), skinMat);
  noseTip.position.set(0, -0.028, 0.132);
  headGroup.add(noseBridge, noseTip);

  // Sculpted Lips
  const upperLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.028, 4, 8), lipMat);
  upperLip.rotation.z = Math.PI / 2;
  upperLip.position.set(0, -0.062, 0.118);
  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.024, 4, 8), lipMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.set(0, -0.072, 0.116);
  headGroup.add(upperLip, lowerLip);

  if (!isNadia) {
    const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.038, 4, 6), hairMat);
    stache.rotation.z = Math.PI / 2;
    stache.position.set(0, -0.048, 0.12);
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), hairMat);
    beard.scale.set(1.0, 0.65, 0.72);
    beard.position.set(0, -0.092, 0.095);
    headGroup.add(stache, beard);
  }

  // Dark Aviators
  if (accSet.has('shades')) {
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.1, metalness: 0.92 });
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.030, 0.010), lensMat);
    lensL.position.set(-0.042, 0.016, 0.132);
    const lensR = lensL.clone();
    lensR.position.x = 0.042;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.006, 0.008), silverMat);
    bridge.position.set(0, 0.022, 0.133);
    headGroup.add(lensL, lensR, bridge);
  }

  // ==================== HAIR ====================
  if (!isNadia) {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.131, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      hairMat
    );
    cap.scale.set(0.92, 1.07, 0.98);
    headGroup.add(cap);
    if (profile.hairStyle !== 'buzz_cut') {
      const curlGeo = new THREE.SphereGeometry(0.036, 8, 8);
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -2; iz <= 2; iz++) {
          if (Math.abs(ix) + Math.abs(iz) > 3) continue;
          const puff = new THREE.Mesh(curlGeo, hairMat);
          puff.position.set(ix * 0.033, 0.125 + ((ix + iz) % 2) * 0.012, iz * 0.033);
          headGroup.add(puff);
        }
      }
    }
  } else {
    // Nadia's dark chestnut hair + smooth face-framing curves
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.134, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    cap.scale.set(0.93, 1.08, 1.0);
    cap.rotation.x = -0.22;
    headGroup.add(cap);

    // Sweeping face-framing strands using smooth Capsule curves
    for (const side of [-1, 1]) {
      const strand = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.15, 5, 8), hairMat);
      strand.position.set(side * 0.092, -0.02, 0.082);
      strand.rotation.z = side * 0.2;
      headGroup.add(strand);
    }

    if (profile.hairStyle === 'loose_waves') {
      const waves = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.155, 0.36, 14), hairMat);
      waves.scale.set(1.06, 1, 0.56);
      waves.position.set(0, -0.14, -0.08);
      headGroup.add(waves);
    } else if (profile.hairStyle === 'sleek_bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 12), hairMat);
      bun.position.set(0, 0.11, -0.12);
      headGroup.add(bun);
    } else {
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), hairMat);
      knot.position.set(0, 0.10, -0.12);
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.10, -0.12),
        new THREE.Vector3(0, 0.03, -0.19),
        new THREE.Vector3(0, -0.12, -0.21),
        new THREE.Vector3(0, -0.27, -0.16)
      ]);
      const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.045, 10, false), hairMat);
      headGroup.add(knot, tail);
    }
  }

  root.add(headGroup);

  // ==================== SMOOTH ARMS, HANDS & WEAPON ====================
  const shoulderY = hipY + 0.50;
  const shoulderX = isNadia ? 0.195 : 0.245;
  const armMat = (isNadia && outfit.id === 'noir_top') ? skinMat : topMat;

  const upperArmGeo = makeLimbGeo(isNadia ? 0.044 : 0.056, isNadia ? 0.038 : 0.048, isNadia ? 0.035 : 0.043, 0.25);
  const forearmGeo = makeLimbGeo(isNadia ? 0.035 : 0.043, isNadia ? 0.032 : 0.039, isNadia ? 0.025 : 0.030, 0.24);

  function makeArm(side) {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * shoulderX, shoulderY, 0);

    const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(isNadia ? 0.046 : 0.058, 10, 10), armMat);
    const upper = new THREE.Mesh(upperArmGeo, armMat);
    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(isNadia ? 0.036 : 0.044, 10, 10), isNadia ? skinMat : armMat);
    elbowJoint.position.y = -0.25;

    const forePivot = new THREE.Group();
    forePivot.position.y = -0.25;
    const fore = new THREE.Mesh(forearmGeo, isNadia ? skinMat : armMat);
    forePivot.add(fore);

    // Realistic Sculpted Hand + Thumb + Finger Cluster
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.25, 0);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), skinMat);
    palm.scale.set(0.85, 1.15, 0.58);
    palm.position.y = -0.025;
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.028, 4, 6), skinMat);
    thumb.position.set(-side * 0.028, -0.02, 0.02);
    thumb.rotation.z = side * 0.45;
    handGroup.add(palm, thumb);

    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.034, 4, 6), skinMat);
      finger.position.set((f - 1.5) * 0.013, -0.068, 0.004);
      handGroup.add(finger);
    }

    forePivot.add(handGroup);
    armPivot.add(shoulderJoint, upper, elbowJoint, forePivot);
    return { armPivot, forePivot, handGroup };
  }

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  root.add(leftArm.armPivot, rightArm.armPivot);

  if (profile.weapon && profile.weapon !== 'unarmed') {
    const gun = _createWeaponMesh(profile.weapon);
    gun.position.set(0, -0.04, 0.075);
    gun.rotation.x = Math.PI / 2;
    rightArm.handGroup.add(gun);
    rightArm.armPivot.rotation.x = -0.35;
    rightArm.forePivot.rotation.x = -0.35;
  }

  // ==================== SMOOTH LEGS & SHOES ====================
  const thighGeo = makeLimbGeo(isNadia ? 0.078 : 0.088, isNadia ? 0.068 : 0.076, isNadia ? 0.052 : 0.058, 0.41);
  const calfGeo = makeLimbGeo(isNadia ? 0.052 : 0.058, isNadia ? 0.050 : 0.055, isNadia ? 0.035 : 0.040, 0.40);

  function makeLeg(side) {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * (isNadia ? 0.092 : 0.105), hipY - 0.03, 0);

    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(isNadia ? 0.052 : 0.058, 10, 10), pantsMat);
    knee.position.y = -0.41;

    const calfPivot = new THREE.Group();
    calfPivot.position.y = -0.41;
    const calf = new THREE.Mesh(calfGeo, pantsMat);
    calfPivot.add(calf);

    // Contoured Sneaker / Boot
    const footGroup = new THREE.Group();
    footGroup.position.set(0, -0.42, 0.038);
    const upperShoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.11, 6, 10), shoeMat);
    upperShoe.rotation.x = Math.PI / 2;
    upperShoe.scale.set(1.0, 1.0, 0.78);
    upperShoe.position.y = 0.02;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.024, 0.21), soleMat);
    sole.position.y = -0.022;
    footGroup.add(upperShoe, sole);

    calfPivot.add(footGroup);
    legPivot.add(thigh, knee, calfPivot);
    return { legPivot, calfPivot };
  }

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  root.add(leftLeg.legPivot, rightLeg.legPivot);

  return {
    root,
    leftArm: leftArm.armPivot,
    rightArm: rightArm.armPivot,
    leftLeg: leftLeg.legPivot,
    rightLeg: rightLeg.legPivot,
    hasWeapon: profile.weapon && profile.weapon !== 'unarmed'
  };
}

/**
 * Prison Inmate Rig for populating cell blocks and yard!
 */
export function buildInmateRig(seed = 0) {
  const skinColors = [0xcfa082, 0x7a482c, 0xa87150, 0xe0b59c];
  const skin = skinColors[seed % skinColors.length];
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.62 });
  const suitMat = new THREE.MeshStandardMaterial({ color: 0xd96b27, roughness: 0.75 }); // Correctional Orange
  const teeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.85 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });

  const hipY = 0.90;
  const torso = new THREE.Mesh(makeTorsoGeo(false), suitMat);
  torso.scale.set(1.12, 1.0, 0.72);
  torso.position.y = hipY - 0.02;

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10), teeMat);
  collar.position.y = hipY + 0.56;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), skinMat);
  head.scale.set(0.92, 1.06, 0.96);
  head.position.y = hipY + 0.74;

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.128, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
  hair.position.y = hipY + 0.75;

  const armGeo = makeLimbGeo(0.052, 0.044, 0.032, 0.48);
  const legGeo = makeLimbGeo(0.082, 0.062, 0.042, 0.82);

  const armL = new THREE.Mesh(armGeo, suitMat);
  armL.position.set(-0.23, hipY + 0.50, 0);
  const armR = armL.clone();
  armR.position.x = 0.23;

  const legL = new THREE.Mesh(legGeo, suitMat);
  legL.position.set(-0.10, hipY - 0.02, 0);
  const legR = legL.clone();
  legR.position.x = 0.10;

  const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.19), bootMat);
  shoeL.position.set(-0.10, 0.04, 0.04);
  const shoeR = shoeL.clone();
  shoeR.position.x = 0.10;

  root.add(torso, collar, head, hair, armL, armR, legL, legR, shoeL, shoeR);
  return { root, armL, armR, legL, legR };
}

/**
 * Diverse Civilian NPC Rig with white/black/brown skintones, varied hairstyles,
 * and location-based clothing ('beach' | 'business' | 'casual' | 'clerk').
 */
export function buildNpcRig({ zone = 'casual', seed = 0 } = {}) {
  const skinPalette = [
    0xeac0a8, // light white
    0xdcb094, // fair-olive
    0xa96f4b, // brown
    0x8d5738, // warm brown
    0x6a3c22, // black
    0x4d2c19  // deep black
  ];
  const hairPalette = [0x141212, 0x2b1b14, 0x563522, 0x8f6239, 0xb8945a];
  const skin = skinPalette[(seed * 7 + 3) % skinPalette.length];
  const hairCol = hairPalette[(seed * 5 + 1) % hairPalette.length];
  const isFemale = seed % 2 === 1;

  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairCol, roughness: 0.82 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x16161a });

  let topCol, botCol, shoeCol;
  let bareArms = false;
  let shorts = false;

  if (zone === 'beach') {
    const tops = isFemale ? [0xd94668, 0xf59e0b, 0x2dd4bf, 0xf8fafc, 0x3b82f6] : [skin, 0xf8fafc, 0x38bdf8, 0xfacc15];
    const bots = [0x0ea5e9, 0xf43f5e, 0xfbbf24, 0x14b8a6, 0xf8fafc];
    topCol = tops[seed % tops.length];
    botCol = bots[(seed * 3) % bots.length];
    shoeCol = skin; // barefoot / sandals
    bareArms = true;
    shorts = true;
  } else if (zone === 'business') {
    const suits = [0x1e2430, 0x2d3340, 0x3a2e2e, 0x1a2634, 0x4b5563];
    topCol = suits[seed % suits.length];
    botCol = topCol;
    shoeCol = 0x111216;
  } else if (zone === 'clerk') {
    topCol = [0x1e40af, 0x991b1b, 0x166534, 0x374151][seed % 4];
    botCol = 0x181b22;
    shoeCol = 0x141518;
  } else {
    const casualTops = [0x2c3e50, 0x7f1d1d, 0x3f6212, 0xd4d4d8, 0x92400e, 0x312e81, 0xbe185d];
    const casualBots = [0x1b2436, 0x27272a, 0x334155, 0x171920];
    topCol = casualTops[seed % casualTops.length];
    botCol = casualBots[(seed * 3) % casualBots.length];
    shoeCol = seed % 3 === 0 ? 0xf1f5f9 : 0x18181b;
    bareArms = seed % 3 === 0;
  }

  const topMat = new THREE.MeshStandardMaterial({ color: topCol, roughness: 0.72 });
  const botMat = new THREE.MeshStandardMaterial({ color: botCol, roughness: 0.78 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: shoeCol, roughness: 0.6 });

  const hipY = isFemale ? 0.88 : 0.90;
  const torso = new THREE.Mesh(makeTorsoGeo(isFemale), topMat);
  torso.scale.set(isFemale ? 1.04 : 1.12, 1.0, 0.70);
  torso.position.y = hipY - 0.02;
  root.add(torso);

  // Store Clerk Apron
  if (zone === 'clerk') {
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.44, 0.04), new THREE.MeshStandardMaterial({ color: 0xf1f5f9 }));
    apron.position.set(0, hipY + 0.16, 0.12);
    root.add(apron);
  }

  // Head & Face
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.054, 0.11, 10), skinMat);
  neck.position.y = hipY + 0.61;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 12), skinMat);
  head.scale.set(0.90, 1.06, 0.95);
  head.position.y = hipY + 0.74;
  root.add(neck, head);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), eyeMat);
    eye.position.set(s * 0.042, hipY + 0.755, 0.102);
    root.add(eye);
  }

  // Diverse Hairstyles
  const hairVariant = seed % 5;
  if (isFemale) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.123, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
    cap.position.y = hipY + 0.75;
    root.add(cap);
    if (hairVariant % 2 === 0) {
      // Ponytail
      const pony = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.19, 4, 8), hairMat);
      pony.position.set(0, hipY + 0.72, -0.14);
      pony.rotation.x = 0.45;
      root.add(pony);
    } else {
      // Shoulder bob / waves
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.22, 12, 1, false, Math.PI * 0.4, Math.PI * 1.2), hairMat);
      back.position.set(0, hipY + 0.67, -0.02);
      root.add(back);
    }
  } else {
    if (hairVariant === 0) {
      // Curly afro / top
      const topH = new THREE.Mesh(new THREE.SphereGeometry(0.128, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
      topH.position.y = hipY + 0.77;
      root.add(topH);
    } else if (hairVariant === 1) {
      // Baseball cap
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.124, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), topMat);
      cap.position.y = hipY + 0.76;
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.12), topMat);
      brim.position.set(0, hipY + 0.79, 0.11);
      root.add(cap, brim);
    } else {
      // Clean fade / short cut
      const fade = new THREE.Mesh(new THREE.SphereGeometry(0.121, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), hairMat);
      fade.position.y = hipY + 0.755;
      root.add(fade);
    }
  }

  // Arms & Phone prop
  const armMat = bareArms ? skinMat : topMat;
  const upperGeo = makeLimbGeo(0.048, 0.043, 0.036, 0.25);
  const foreGeo = makeLimbGeo(0.036, 0.032, 0.024, 0.23);

  function makeNpcArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * (isFemale ? 0.195 : 0.225), hipY + 0.51, 0);
    const up = new THREE.Mesh(upperGeo, armMat);
    const fore = new THREE.Mesh(foreGeo, (bareArms || zone === 'clerk') ? skinMat : armMat);
    fore.position.y = -0.24;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), skinMat);
    hand.position.y = -0.47;
    pivot.add(up, fore, hand);
    return pivot;
  }

  const armL = makeNpcArm(-1);
  const armR = makeNpcArm(1);
  const phoneProp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.012), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  phoneProp.position.set(0, -0.48, 0.03);
  phoneProp.visible = false;
  armR.add(phoneProp);

  // Legs (Shorts show bare calves!)
  const thighGeo = makeLimbGeo(0.075, 0.062, 0.048, 0.40);
  const calfGeo = makeLimbGeo(0.048, 0.045, 0.032, 0.40);

  function makeNpcLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.098, hipY - 0.02, 0);
    const thigh = new THREE.Mesh(thighGeo, botMat);
    const calf = new THREE.Mesh(calfGeo, shorts ? skinMat : botMat);
    calf.position.y = -0.39;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.05, 0.175), shoeMat);
    shoe.position.set(0, -0.80, 0.03);
    pivot.add(thigh, calf, shoe);
    return pivot;
  }

  const legL = makeNpcLeg(-1);
  const legR = makeNpcLeg(1);
  root.add(armL, armR, legL, legR);

  return { root, armL, armR, legL, legR, phoneProp };
}

/**
 * Uniformed NYPD Officer Rig (navy uniform, peaked cap, shield badge, duty belt, pistol).
 */
export function buildOfficerRig(seed = 0) {
  const skinPalette = [0xe8beaa, 0x76452a, 0xa87150, 0xd9a78c];
  const skin = skinPalette[seed % skinPalette.length];

  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.58 });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x111e36, roughness: 0.68 });
  const darkPantsMat = new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.72 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.45 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.25 });

  const hipY = 0.91;
  const torso = new THREE.Mesh(makeTorsoGeo(false), navyMat);
  torso.scale.set(1.16, 1.0, 0.72);
  torso.position.y = hipY - 0.02;

  // Duty Belt & Gold NYPD Shield Badge
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 14), beltMat);
  belt.scale.set(1.18, 1, 0.74);
  belt.position.y = hipY + 0.04;

  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.02), goldMat);
  badge.position.set(-0.08, hipY + 0.39, 0.15);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), skinMat);
  head.scale.set(0.92, 1.06, 0.95);
  head.position.y = hipY + 0.74;

  // Peaked NYPD Cap
  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.118, 0.08, 14), navyMat);
  capCrown.position.y = hipY + 0.83;
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.018, 0.12), beltMat);
  capBrim.position.set(0, hipY + 0.80, 0.11);
  const capBadge = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.042, 0.02), goldMat);
  capBadge.position.set(0, hipY + 0.84, 0.128);

  const armGeo = makeLimbGeo(0.055, 0.046, 0.034, 0.46);
  const armL = new THREE.Group();
  armL.position.set(-0.23, hipY + 0.51, 0);
  armL.add(new THREE.Mesh(armGeo, navyMat));
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), skinMat);
  handL.position.y = -0.47;
  armL.add(handL);

  const armR = new THREE.Group();
  armR.position.set(0.23, hipY + 0.51, 0);
  armR.add(new THREE.Mesh(armGeo, navyMat));
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), skinMat);
  handR.position.y = -0.47;
  const pistol = _createWeaponMesh('pistol');
  pistol.position.set(0, -0.48, 0.08);
  pistol.rotation.x = Math.PI / 2;
  armR.add(handR, pistol);

  const legGeo = makeLimbGeo(0.082, 0.062, 0.042, 0.82);
  const legL = new THREE.Group();
  legL.position.set(-0.10, hipY - 0.02, 0);
  legL.add(new THREE.Mesh(legGeo, darkPantsMat));
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.19), beltMat);
  bootL.position.set(0, -0.83, 0.04);
  legL.add(bootL);

  const legR = new THREE.Group();
  legR.position.set(0.10, hipY - 0.02, 0);
  legR.add(new THREE.Mesh(legGeo, darkPantsMat));
  const bootR = bootL.clone();
  legR.add(bootR);

  root.add(torso, belt, badge, head, capCrown, capBrim, capBadge, armL, armR, legL, legR);
  return { root, armL, armR, legL, legR };
}

function _createWeaponMesh(weaponId) {
  const grp = new THREE.Group();
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x20242c, metalness: 0.82, roughness: 0.28 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.8 });

  if (weaponId === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.052, 0.22), gunMetal);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.05), gripMat);
    grip.position.set(0, -0.065, -0.06);
    grip.rotation.x = 0.2;
    grp.add(slide, grip);
  } else if (weaponId === 'smg') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 0.34), gunMetal);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.04), gripMat);
    mag.position.set(0, -0.1, 0.04);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.1, 0.045), gripMat);
    grip.position.set(0, -0.07, -0.09);
    grp.add(body, mag, grip);
  } else if (weaponId === 'rifle') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.56), gunMetal);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = 0.38;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.09, 0.22), gripMat);
    stock.position.set(0, -0.01, -0.32);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.15, 0.05), gripMat);
    mag.position.set(0, -0.09, 0.08);
    grp.add(receiver, barrel, stock, mag);
  } else {
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.068, 0.72), gunMetal);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.085, 0.24), new THREE.MeshStandardMaterial({ color: 0x3b261c }));
    stock.position.set(0, -0.02, -0.38);
    grp.add(barrel, stock);
  }
  return grp;
}
