import * as THREE from 'three';

/**
 * Builds high-detail sculpted 3D vehicles (Player Coupe, Civilian Traffic, NYPD Cruisers)
 * with beveled extruded body profiles, tinted glass greenhouses, headlights/LED taillights,
 * side mirrors, twin exhausts, and prominent deep-dish alloy wheels + brake calipers.
 */
export function buildDetailedVehicle({ color = 0x13161d, isPolice = false, isPlayer = false } = {}) {
  const grp = new THREE.Group();

  const paintMat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.22,
    metalness: 0.82
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0b111c,
    roughness: 0.08,
    metalness: 0.92
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.65, metalness: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.18, metalness: 0.92 });

  // 1. Sculpted Side Profile Extruded Body (Z = forward, Y = up)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.52, 0.34);  // front splitter
  bodyShape.lineTo(-2.56, 0.64);  // front bumper
  bodyShape.lineTo(-2.35, 0.82);  // nose
  bodyShape.lineTo(-1.05, 0.94);  // hood slope
  bodyShape.lineTo(-0.35, 1.42);  // raked windshield
  bodyShape.lineTo(0.88, 1.42);   // roof
  bodyShape.lineTo(1.78, 1.00);   // fastback rear glass
  bodyShape.lineTo(2.44, 0.96);   // rear deck
  bodyShape.lineTo(2.54, 0.68);   // rear fascia
  bodyShape.lineTo(2.44, 0.36);   // rear diffuser
  bodyShape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 2.16,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.08,
    bevelThickness: 0.10
  });
  // Orient so shape X -> -Z (forward is +Z), extrude depth -> X centered
  extrudeGeo.center();
  const bodyMesh = new THREE.Mesh(extrudeGeo, paintMat);
  bodyMesh.rotation.y = Math.PI / 2;
  bodyMesh.position.y = 0.86;
  grp.add(bodyMesh);

  // 2. Dark Underbody Skirt & Front Splitter + Rear Diffuser
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.14, 5.15), trimMat);
  skirt.position.set(0, 0.32, 0);
  grp.add(skirt);

  // 3. Tinted Glass Greenhouse (Windshield, Side Windows, Rear Glass)
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.06, 0.95), glassMat);
  windshield.position.set(0, 1.18, 0.72);
  windshield.rotation.x = 0.58;

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.06, 1.12), glassMat);
  rearGlass.position.set(0, 1.22, -1.26);
  rearGlass.rotation.x = -0.44;

  const sideWinL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.38, 1.85), glassMat);
  sideWinL.position.set(-1.12, 1.16, -0.18);
  const sideWinR = sideWinL.clone();
  sideWinR.position.x = 1.12;

  grp.add(windshield, rearGlass, sideWinL, sideWinR);

  // 4. Side Mirrors
  for (const side of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.16), paintMat);
    mirror.position.set(side * 1.24, 1.02, 0.62);
    grp.add(mirror);
  }

  // 5. Front Grille & Projectors
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.28, 0.10), trimMat);
  grille.position.set(0, 0.56, 2.61);
  grp.add(grille);

  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.10), headMat);
    hl.position.set(side * 0.82, 0.72, 2.58);
    grp.add(hl);
  }

  // 6. Signature LED Rear Lightbar Taillights + Twin Chrome Exhausts + Spoiler
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2238 });
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.10), tailMat);
  tailL.position.set(-0.72, 0.82, -2.60);
  const tailR = tailL.clone();
  tailR.position.x = 0.72;
  const tailCenter = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.08), tailMat);
  tailCenter.position.set(0, 0.82, -2.60);
  grp.add(tailL, tailR, tailCenter);

  for (const side of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.25, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(side * 0.68, 0.34, -2.62);
    grp.add(pipe);
  }

  if (isPlayer) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.08, 0.34), trimMat);
    wing.position.set(0, 1.15, -2.35);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.22), trimMat);
    strutL.position.set(-0.68, 1.04, -2.35);
    const strutR = strutL.clone();
    strutR.position.x = 0.68;
    grp.add(wing, strutL, strutR);
  }

  // 7. Prominent Deep-Dish 3D Wheels + Multi-Spoke Alloy Rims + Brake Calipers
  const wheels = [];
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x121316, roughness: 0.78 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: isPlayer ? 0xdc2626 : 0x64748b, roughness: 0.4 });
  const wheelOffsets = [
    [-1.18, 0.44, 1.56],
    [1.18, 0.44, 1.56],
    [-1.18, 0.44, -1.56],
    [1.18, 0.44, -1.56]
  ];

  for (const [wx, wy, wz] of wheelOffsets) {
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(wx, wy, wz);

    // Wheel spin group
    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.34, 20), tireMat);
    tire.rotation.z = Math.PI / 2;

    const rimDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.36, 16), chromeMat);
    rimDrum.rotation.z = Math.PI / 2;

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.38, 10), trimMat);
    hub.rotation.z = Math.PI / 2;

    spinGroup.add(tire, rimDrum, hub);
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.055, 0.52), trimMat);
      spoke.rotation.x = (s / 5) * Math.PI;
      spinGroup.add(spoke);
    }

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.14), caliperMat);
    caliper.position.set(wx < 0 ? 0.06 : -0.06, 0.10, -0.14);

    wheelPivot.add(spinGroup, caliper);
    grp.add(wheelPivot);
    wheels.push({ wheelPivot, spinGroup });
  }

  // 8. NYPD Police Cruiser Livery, Push Bar & Roof Lightbar
  let lightBarL = null;
  let lightBarR = null;
  if (isPolice) {
    const whiteDoorMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3 });
    const whiteDoors = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.56, 1.95), whiteDoorMat);
    whiteDoors.position.set(0, 0.68, -0.05);
    const whiteRoof = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.08, 1.3), whiteDoorMat);
    whiteRoof.position.set(0, 1.43, -0.2);

    const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.36, 0.18), trimMat);
    pushBar.position.set(0, 0.62, 2.72);

    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 0.34), trimMat);
    barBase.position.set(0, 1.49, -0.05);

    lightBarL = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.16, 0.36),
      new THREE.MeshBasicMaterial({ color: 0xff2a4b })
    );
    lightBarL.position.set(-0.42, 1.54, -0.05);

    lightBarR = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.16, 0.36),
      new THREE.MeshBasicMaterial({ color: 0x2484ff })
    );
    lightBarR.position.set(0.42, 1.54, -0.05);

    grp.add(whiteDoors, whiteRoof, pushBar, barBase, lightBarL, lightBarR);
  }

  return { grp, wheels, paintMat, lightBarL, lightBarR };
}
