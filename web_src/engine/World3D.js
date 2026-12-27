import * as THREE from 'three';
import { getDistrictAt, PRISON_BOUNDS } from '../data/worldData.js';
import { buildInmateRig, buildProtagonistRig } from './CharacterBuilder.js';
import { buildDetailedVehicle } from './VehicleBuilder.js';

// Connected road network intersections for authentic traffic & NYPD navigation
const ROAD_NODES = [
  { id: 0, x: -520, z: -420, links: [1, 10] },
  { id: 1, x: -420, z: -420, links: [0, 2, 11, 13] },
  { id: 2, x: -320, z: -420, links: [1, 3, 12] },
  { id: 3, x: -200, z: -420, links: [2, 4] },
  { id: 4, x: 240, z: -420, links: [3, 5, 16] },
  { id: 5, x: 310, z: -420, links: [4, 17] },

  { id: 6, x: -420, z: -240, links: [1, 7, 14] },
  { id: 7, x: -320, z: -240, links: [2, 6, 8] },
  { id: 8, x: -200, z: -240, links: [7, 9] },
  { id: 9, x: 240, z: -240, links: [4, 8, 16, 18] },

  { id: 10, x: -520, z: -500, links: [0, 11] },
  { id: 11, x: -420, z: -500, links: [1, 10, 12] },
  { id: 12, x: -320, z: -500, links: [2, 11] },

  { id: 13, x: -420, z: -320, links: [1, 6, 14] },
  { id: 14, x: -420, z: -10, links: [6, 13, 15] },
  { id: 15, x: 240, z: -10, links: [14, 16, 18] },

  { id: 16, x: 240, z: -240, links: [4, 9, 15, 18] },
  { id: 17, x: 310, z: -240, links: [5, 19] },
  { id: 18, x: 240, z: 260, links: [9, 15, 20, 21] },
  { id: 19, x: 310, z: 250, links: [17, 21] },
  { id: 20, x: -260, z: 420, links: [18] },
  { id: 21, x: 560, z: 220, links: [18, 19] }
];

export class World3D {
  constructor(canvas, initialProfile, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.currentProfile = initialProfile;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x1f2235, 0.0012);

    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.3, 2400);
    this.camMode = 0; // 0: normal, 1: wide, 2: close
    this.studioPreview = false;
    this.studioYaw = 0.25;
    this.studioManualTimer = 0;

    // 360-degree touch-drag camera orbit state
    this.cameraOrbitYaw = 0;
    this.cameraOrbitPitch = 0.24;
    this.lastOrbitInputTime = -10;

    this.clock = new THREE.Clock();

    // Realistic automatic solar day/night angle (starts at bright warm afternoon)
    this.solarAngle = 0.42;

    // Player & vehicle positions
    this.playerPos = new THREE.Vector3(-415, 0, -404);
    this.carPos = new THREE.Vector3(-420, 0, -399);
    this.carHeading = 0.72;
    this.heading = 0.72;
    this.speed = 0;
    this.inVehicle = false;
    this.nitro = 100;
    this.health = 100;
    this.armor = 78;

    // GTA 6 Wanted, Search Zone & Prison State
    this.wantedStars = 0;
    this.wantedState = 'none'; // 'none' | 'sighted' | 'searching'
    this.searchZone = { x: 0, z: 0, radius: 110, cooldown: 0, maxCooldown: 16 };
    this.bustedTimer = 0;
    this.inPrisonCustody = false;
    this.prisonTimer = 0;
    this.crashHeatAccum = 0;
    this.impactCooldown = 0;
    this.trespassWarned = false;

    this.waypoint = new THREE.Vector3(280, 0, -220);
    this.hasWaypoint = true;

    this.input = {
      steer: 0,
      throttle: 0,
      brake: 0,
      nitro: false,
      joyX: 0,
      joyY: 0
    };

    this.colliders = [];
    this.blocks = [];
    this.roads = [];
    this.traffic = [];
    this.inmates = [];
    this.stashes = [];

    this._initLightsAndSky();
    this._buildTextures();
    this._buildWorldGeometry();
    this._buildPrisonCompound();
    this._buildCar();
    this.rebuildCharacter(initialProfile);
    this._buildHelicopter();
    this._buildStashes();
    this._buildTraffic();
    this._buildWaypointBeam();

    window.addEventListener('resize', () => this.onResize());
    this._animate();
  }

  _initLightsAndSky() {
    this.hemiLight = new THREE.HemisphereLight(0xc8daf0, 0x282b33, 1.0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffeed4, 1.65);
    this.sunLight.position.set(420, 320, -480);
    this.scene.add(this.sunLight);

    // Fill light so characters and car side panels stay crisp even against backlight
    this.charFillLight = new THREE.DirectionalLight(0xc7d7f0, 0.52);
    this.charFillLight.position.set(-220, 140, 260);
    this.scene.add(this.charFillLight);

    // Atmospheric Scattering Sky Dome
    const skyGeo = new THREE.SphereGeometry(1750, 32, 20);
    this.skyUniforms = {
      topColor: { value: new THREE.Color(0x235aa6) },
      midColor: { value: new THREE.Color(0x6398d4) },
      horizonColor: { value: new THREE.Color(0xd5e3f2) },
      sunDir: { value: new THREE.Vector3(0.4, 0.4, -0.8).normalize() },
      sunColor: { value: new THREE.Color(0xfff1c9) },
      sunIntensity: { value: 1.0 }
    };

    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        uniform float sunIntensity;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = max(dir.y, 0.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.25, h));
          col = mix(col, topColor, smoothstep(0.22, 0.78, h));
          float sunAmt = max(dot(dir, sunDir), 0.0);
          col += sunColor * pow(sunAmt, 8.0) * 0.24 * sunIntensity;
          col += sunColor * pow(sunAmt, 160.0) * 1.15 * sunIntensity;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    // Moon Disc (visible at night)
    this.moonMat = new THREE.MeshBasicMaterial({ color: 0xe6eefc, transparent: true, opacity: 0, fog: false });
    this.moonDisc = new THREE.Mesh(new THREE.CircleGeometry(42, 24), this.moonMat);
    this.scene.add(this.moonDisc);

    // Procedural Starfield (fades in smoothly during nightfall)
    const starCount = 650;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.12 + Math.random() * 0.88);
      const r = 1580;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 3.4,
      transparent: true,
      opacity: 0,
      fog: false
    });
    this.starField = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.starField);
  }

  _buildTextures() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#191f2b';
    ctx.fillRect(0, 0, 128, 256);
    for (let y = 8; y < 250; y += 14) {
      for (let x = 8; x < 120; x += 14) {
        const r = Math.random();
        if (r > 0.34) {
          ctx.fillStyle = r > 0.76 ? '#f4dda8' : r > 0.54 ? '#9bb8db' : '#2e384b';
          ctx.fillRect(x, y, 8, 8);
        }
      }
    }
    this.windowTex = new THREE.CanvasTexture(c);
    this.windowTex.wrapS = THREE.RepeatWrapping;
    this.windowTex.wrapT = THREE.RepeatWrapping;

    const rc = document.createElement('canvas');
    rc.width = 128;
    rc.height = 128;
    const rctx = rc.getContext('2d');
    rctx.fillStyle = '#20242d';
    rctx.fillRect(0, 0, 128, 128);
    rctx.fillStyle = '#d4a338';
    rctx.fillRect(61, 0, 2, 128);
    rctx.fillRect(65, 0, 2, 128);
    rctx.fillStyle = '#a3aab8';
    for (let y = 0; y < 128; y += 32) {
      rctx.fillRect(28, y, 2, 16);
      rctx.fillRect(98, y, 2, 16);
    }
    this.roadTex = new THREE.CanvasTexture(rc);
    this.roadTex.wrapS = THREE.RepeatWrapping;
    this.roadTex.wrapT = THREE.RepeatWrapping;
    this.roadTex.repeat.set(1, 24);
  }

  _buildWorldGeometry() {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1800, 1800),
      new THREE.MeshStandardMaterial({ color: 0x222731, roughness: 0.94, metalness: 0.04 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.15;
    this.scene.add(ground);

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x16324f,
      roughness: 0.18,
      metalness: 0.68
    });
    const hudson = new THREE.Mesh(new THREE.PlaneGeometry(150, 1600), waterMat);
    hudson.rotation.x = -Math.PI / 2;
    hudson.position.set(60, -0.05, 0);
    this.scene.add(hudson);

    const harbor = new THREE.Mesh(new THREE.PlaneGeometry(1700, 560), waterMat);
    harbor.rotation.x = -Math.PI / 2;
    harbor.position.set(0, -0.04, 490);
    this.scene.add(harbor);

    const eastRiver = new THREE.Mesh(new THREE.PlaneGeometry(160, 1300), waterMat);
    eastRiver.rotation.x = -Math.PI / 2;
    eastRiver.position.set(420, -0.04, 50);
    this.scene.add(eastRiver);

    // Road Network
    this._addRoad(-560, -420, 420, -420, 26);
    this._addRoad(-420, -600, -420, 220, 24);
    this._addRoad(-420, -240, 320, -240, 28);
    this._addRoad(240, -560, 240, 330, 28);
    this._addRoad(310, -520, 310, 300, 22);
    this._addRoad(180, 260, 620, 220, 26);
    this._addRoad(-460, -10, 240, -10, 22);
    this._addRoad(-260, 420, 180, 260, 18);
    this._addRoad(-520, -500, -320, -500, 16);
    this._addRoad(-520, -320, -320, -320, 16);
    this._addRoad(-320, -520, -320, -240, 16);
    // Prison access road connecting south gate (-200, -298) to Hudson Expressway (-200, -240)
    this._addRoad(-200, -298, -200, -240, 16);

    this._addHighwayGantry(-60, -240, 0);
    this._addHighwayGantry(120, -240, 0);
    this._buildCustomsGarage(-380, -385);

    this.skyMat = new THREE.MeshStandardMaterial({
      map: this.windowTex,
      roughness: 0.42,
      metalness: 0.38,
      emissive: new THREE.Color(0x232b3d),
      emissiveMap: this.windowTex,
      emissiveIntensity: 0.45
    });

    const towerCoords = [
      [180, -320, 34, 95, 34], [180, -160, 36, 120, 36], [285, -360, 32, 110, 32],
      [365, -280, 40, 165, 40], [365, -150, 34, 130, 34], [180, -450, 30, 88, 30],
      [365, -420, 36, 115, 36], [190, -50, 34, 92, 34], [365, -40, 34, 102, 34],
      [140, 180, 34, 140, 34], [140, 320, 38, 175, 38], [295, 160, 34, 118, 34],
      [295, 320, 36, 135, 36],
      [-485, -460, 32, 24, 32], [-365, -460, 32, 28, 32], [-485, -360, 32, 26, 32],
      [-485, -180, 36, 26, 36], [-355, -180, 36, 28, 36],
      [-520, 60, 56, 22, 34], [-520, -80, 56, 22, 34],
      [540, 140, 36, 75, 36], [540, 300, 36, 85, 36]
    ];

    for (const [x, z, w, h, d] of towerCoords) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.skyMat);
      mesh.position.set(x, h / 2, z);
      this.scene.add(mesh);
      this.colliders.push({ x, z, hw: w / 2 + 1.2, hd: d / 2 + 1.2 });
      this.blocks.push({ x, z, w, d });
    }

    const spireBase = new THREE.Mesh(new THREE.BoxGeometry(44, 195, 44), this.skyMat);
    spireBase.position.set(285, 97.5, -170);
    this.scene.add(spireBase);
    this.colliders.push({ x: 285, z: -170, hw: 23, hd: 23 });
    this.blocks.push({ x: 285, z: -170, w: 44, d: 44 });

    const spireNeedle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 5, 65, 8),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
    );
    spireNeedle.position.set(285, 227, -170);
    this.scene.add(spireNeedle);

    this._buildBrooklynBridge(420, 238);
    this._buildLibertyStatue(-260, 420);
  }

  _buildPrisonCompound() {
    const { cx, cz, w, d } = PRISON_BOUNDS; // -200, -330, 84, 64
    const grp = new THREE.Group();
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.88 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, metalness: 0.72, roughness: 0.35 });
    const yardMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.92 });
    const bunkMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 });

    // Concrete Compound Yard Slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.25, d), yardMat);
    slab.position.set(cx, 0.02, cz);
    grp.add(slab);

    // Perimeter Walls (leaving a 14m open main gate on south side z = cz + d/2)
    const wallH = 7.2;
    const addWall = (wx, wz, ww, wd, addCol = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, wallH, wd), concreteMat);
      m.position.set(wx, wallH / 2, wz);
      grp.add(m);
      if (addCol) {
        this.colliders.push({ x: wx, z: wz, hw: ww / 2 + 1.0, hd: wd / 2 + 1.0 });
      }
    };

    addWall(cx, cz - d / 2, w, 2.2); // North wall
    addWall(cx - w / 2, cz, 2.2, d); // West wall
    addWall(cx + w / 2, cz, 2.2, d); // East wall
    // South wall split for gate
    addWall(cx - 24.5, cz + d / 2, 35, 2.2);
    addWall(cx + 24.5, cz + d / 2, 35, 2.2);

    // Gate sign beam
    const gateSign = new THREE.Mesh(new THREE.BoxGeometry(16, 1.8, 1.6), darkSteelMat);
    gateSign.position.set(cx, 7.6, cz + d / 2);
    grp.add(gateSign);

    // 4 Corner Guard Towers
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const tx = cx + sx * (w / 2 - 1);
        const tz = cz + sz * (d / 2 - 1);
        const tower = new THREE.Mesh(new THREE.BoxGeometry(6, 13.5, 6), concreteMat);
        tower.position.set(tx, 6.75, tz);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.2, 7.2), darkSteelMat);
        cab.position.set(tx, 14.5, tz);
        grp.add(tower, cab);
      }
    }

    // North Cell Block Building (4 Individual Open-Front Cells with Iron Bars!)
    const cellBlockZ = cz - 19;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(58, 0.8, 14), concreteMat);
    roof.position.set(cx, 5.4, cellBlockZ);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(58, 5.4, 1.2), concreteMat);
    backWall.position.set(cx, 2.7, cellBlockZ - 6.5);
    grp.add(roof, backWall);
    this.colliders.push({ x: cx, z: cellBlockZ - 6.5, hw: 29, hd: 1.4 });

    // 5 divider walls forming 4 cells (each 14m wide, 12m deep)
    const cellWidth = 14;
    const startCellX = cx - 28;
    for (let i = 0; i <= 4; i++) {
      const divX = startCellX + i * cellWidth;
      const div = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 13), concreteMat);
      div.position.set(divX, 2.6, cellBlockZ);
      grp.add(div);
    }

    // Iron cell bars across front of each cell + bunks inside + inmate rigs
    this.prisonCellCenter = new THREE.Vector3(cx - 7, 0, cellBlockZ); // Cell #2 for player custody
    const barGeo = new THREE.CylinderGeometry(0.065, 0.065, 5.0, 8);

    for (let cellIdx = 0; cellIdx < 4; cellIdx++) {
      const cellCenterX = startCellX + cellIdx * cellWidth + cellWidth / 2;
      const frontZ = cellBlockZ + 6.2;

      // Top rail
      const rail = new THREE.Mesh(new THREE.BoxGeometry(cellWidth, 0.25, 0.25), darkSteelMat);
      rail.position.set(cellCenterX, 4.9, frontZ);
      grp.add(rail);

      // Vertical bars (leave a door gap on Cell #1 / Cell #2 if needed, bars stay closed on others)
      for (let bx = -cellWidth / 2 + 1.0; bx <= cellWidth / 2 - 1.0; bx += 1.05) {
        if (cellIdx === 1 && Math.abs(bx) < 1.2) continue; // Cell door gap for player exit
        const bar = new THREE.Mesh(barGeo, darkSteelMat);
        bar.position.set(cellCenterX + bx, 2.5, frontZ);
        grp.add(bar);
      }

      // Bunk inside cell
      const bunk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, 1.8), bunkMat);
      bunk.position.set(cellCenterX - 4.0, 0.55, cellBlockZ - 3.6);
      grp.add(bunk);

      // Populate cell with an animated inmate!
      const inmate = buildInmateRig(cellIdx);
      inmate.root.position.set(cellCenterX + (cellIdx === 1 ? 2.4 : 0), 0, cellBlockZ + 1.2);
      inmate.root.rotation.y = 0;
      this.scene.add(inmate.root);
      this.inmates.push({
        ...inmate,
        mode: 'cell',
        homeX: inmate.root.position.x,
        homeZ: inmate.root.position.z,
        phase: cellIdx * 1.4
      });
    }

    // Populate Prison Yard with 3 more walking/exercising inmates
    const yardSpots = [
      [cx - 16, cz + 6],
      [cx + 12, cz + 4],
      [cx + 22, cz - 2]
    ];
    yardSpots.forEach(([ix, iz], idx) => {
      // Yard bench
      const bench = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.7, 1.6), darkSteelMat);
      bench.position.set(ix + 3.5, 0.35, iz);
      grp.add(bench);

      const inmate = buildInmateRig(idx + 4);
      inmate.root.position.set(ix, 0, iz);
      this.scene.add(inmate.root);
      this.inmates.push({
        ...inmate,
        mode: 'yard',
        homeX: ix,
        homeZ: iz,
        phase: idx * 2.1
      });
    });

    this.scene.add(grp);
    this.blocks.push({ x: cx, z: cz, w, d });
  }

  _addRoad(x1, z1, x2, z2, width) {
    this.roads.push({ x1, z1, x2, z2, width });
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);

    const tex = this.roadTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(1, Math.max(1, len / 32));

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(width, len),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, metalness: 0.1 })
    );
    road.rotation.order = 'YXZ';
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = angle;
    road.position.set((x1 + x2) / 2, 0.04, (z1 + z2) / 2);
    this.scene.add(road);
  }

  _addHighwayGantry(x, z, rotY) {
    const group = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 15, 1.6), steelMat);
    p1.position.set(0, 7.5, -16);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 15, 1.6), steelMat);
    p2.position.set(0, 7.5, 16);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 34), steelMat);
    beam.position.set(0, 14.5, 0);

    const sc = document.createElement('canvas');
    sc.width = 256;
    sc.height = 96;
    const sctx = sc.getContext('2d');
    sctx.fillStyle = '#0f4c3a';
    sctx.fillRect(0, 0, 256, 96);
    sctx.strokeStyle = '#ffffff';
    sctx.lineWidth = 4;
    sctx.strokeRect(4, 4, 248, 88);
    sctx.fillStyle = '#ffffff';
    sctx.font = 'bold 34px sans-serif';
    sctx.textAlign = 'center';
    sctx.fillText('New York', 128, 44);
    sctx.font = 'bold 26px sans-serif';
    sctx.fillText('↓     ↓     ↓', 128, 78);

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 6.2, 18),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc) })
    );
    sign.position.set(0, 12.2, 0);

    group.add(p1, p2, beam, sign);
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    this.scene.add(group);
  }

  _buildCustomsGarage(x, z) {
    const group = new THREE.Group();
    const bay = new THREE.Mesh(
      new THREE.BoxGeometry(22, 9, 24),
      new THREE.MeshStandardMaterial({ color: 0x262b34, roughness: 0.7 })
    );
    bay.position.y = 4.5;
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(22.4, 0.8, 0.8),
      new THREE.MeshBasicMaterial({ color: 0xe8d5a8 })
    );
    trim.position.set(0, 8.6, 12.1);
    group.add(bay, trim);
    group.position.set(x, 0, z);
    this.scene.add(group);
    this.customsPos = new THREE.Vector3(x, 0, z + 14);
  }

  _buildBrooklynBridge(cx, cz) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x433e45, roughness: 0.88 });
    const cableMat = new THREE.MeshBasicMaterial({ color: 0xc2b280 });
    for (const offset of [-65, 65]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(10, 58, 28), stoneMat);
      tower.position.set(cx + offset, 29, cz);
      this.scene.add(tower);
    }
    for (const sideZ of [-12, 12]) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 190, 6), cableMat);
      cable.rotation.z = Math.PI / 2;
      cable.position.set(cx, 44, cz + sideZ);
      this.scene.add(cable);
    }
  }

  _buildLibertyStatue(x, z) {
    const island = new THREE.Mesh(
      new THREE.CylinderGeometry(42, 48, 4, 16),
      new THREE.MeshStandardMaterial({ color: 0x212c2a })
    );
    island.position.set(x, 1.5, z);
    const pedestal = new THREE.Mesh(
      new THREE.BoxGeometry(14, 24, 14),
      new THREE.MeshStandardMaterial({ color: 0x464f5e })
    );
    pedestal.position.set(x, 14, z);
    const figure = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 5, 28, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b6e64 })
    );
    figure.position.set(x, 38, z);
    const torch = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffc864 })
    );
    torch.position.set(x + 3.5, 58, z);
    this.scene.add(island, pedestal, figure, torch);
  }

  _buildCar() {
    const built = buildDetailedVehicle({ color: 0x13161d, isPolice: false, isPlayer: true });
    this.carGroup = built.grp;
    this.carBodyMat = built.paintMat;
    this.carWheels = built.wheels;

    this.headlightSpot = new THREE.SpotLight(0xfff1d2, 2.8, 70, Math.PI / 5, 0.55);
    this.headlightSpot.position.set(0, 1.1, 2.4);
    const target = new THREE.Object3D();
    target.position.set(0, 0, 22);
    this.carGroup.add(target);
    this.headlightSpot.target = target;

    this.nitroFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 1.25, 8),
      new THREE.MeshBasicMaterial({ color: 0xff9a3c })
    );
    this.nitroFlame.rotation.x = -Math.PI / 2;
    this.nitroFlame.position.set(0, 0.36, -3.1);
    this.nitroFlame.visible = false;

    this.carGroup.add(this.headlightSpot, this.nitroFlame);
    this.carGroup.position.copy(this.carPos);
    this.carGroup.rotation.y = this.carHeading;
    this.scene.add(this.carGroup);
  }

  rebuildCharacter(profile) {
    this.currentProfile = profile;
    if (this.charRig) {
      this.scene.remove(this.charRig.root);
    }
    this.charRig = buildProtagonistRig(profile);
    this.charRig.root.position.copy(this.playerPos);
    this.charRig.root.rotation.y = this.heading;
    this.charRig.root.visible = !this.inVehicle;
    this.scene.add(this.charRig.root);

    if (profile.vehicleColor && this.carBodyMat) {
      this.carBodyMat.color.set(profile.vehicleColor);
    }
  }

  _buildHelicopter() {
    this.heliGroup = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 2.2, 6.5),
      new THREE.MeshStandardMaterial({ color: 0x161c26, roughness: 0.4 })
    );
    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.7, 5.5),
      new THREE.MeshStandardMaterial({ color: 0x161c26 })
    );
    tail.position.z = -5.2;
    this.heliRotor = new THREE.Mesh(
      new THREE.BoxGeometry(11, 0.14, 0.45),
      new THREE.MeshBasicMaterial({ color: 0x94a3b8 })
    );
    this.heliRotor.position.y = 1.4;
    this.heliGroup.add(body, tail, this.heliRotor);
    this.scene.add(this.heliGroup);
  }

  _buildStashes() {
    const coords = [
      [-395, -385, 1500], [-450, -30, 2200], [-60, -240, 1800],
      [280, -190, 3500], [450, 238, 2800], [180, 280, 4000], [-240, 410, 3200],
      [-200, -312, 5000] // Prison yard high-risk stash!
    ];
    const geo = new THREE.BoxGeometry(1.5, 1.0, 0.85);
    const mat = new THREE.MeshStandardMaterial({ color: 0x2b7a52, roughness: 0.5 });
    coords.forEach(([x, z, value], i) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, 1.2, z);
      this.scene.add(mesh);
      this.stashes.push({ id: i, x, z, value, collected: false, mesh });
    });
  }

  _buildTraffic() {
    const spawns = [
      { nodeIdx: 1, nextIdx: 2, cop: false, color: 0xd1d5db, spd: 18 },
      { nodeIdx: 7, nextIdx: 8, cop: false, color: 0xb45309, spd: 21 },
      { nodeIdx: 16, nextIdx: 18, cop: false, color: 0x334155, spd: 20 },
      { nodeIdx: 17, nextIdx: 19, cop: false, color: 0x7f1d1d, spd: 19 },
      { nodeIdx: 14, nextIdx: 15, cop: false, color: 0x1e3a5f, spd: 18 },
      { nodeIdx: 18, nextIdx: 21, cop: false, color: 0x9ca3af, spd: 20 },
      // 4 NYPD Cruisers patrolling Westbridge, Expressway, Midtown, Financial
      { nodeIdx: 2, nextIdx: 3, cop: true, color: 0x111827, spd: 19 },
      { nodeIdx: 9, nextIdx: 4, cop: true, color: 0x111827, spd: 19 },
      { nodeIdx: 18, nextIdx: 15, cop: true, color: 0x111827, spd: 19 },
      { nodeIdx: 14, nextIdx: 6, cop: true, color: 0x111827, spd: 18 }
    ];

    spawns.forEach((sp, idx) => {
      const built = buildDetailedVehicle({ color: sp.color, isPolice: sp.cop, isPlayer: false });
      const nA = ROAD_NODES[sp.nodeIdx];
      const nB = ROAD_NODES[sp.nextIdx];
      const heading = Math.atan2(nB.x - nA.x, nB.z - nA.z);
      built.grp.position.set(nA.x, 0, nA.z);
      built.grp.rotation.y = heading;
      this.scene.add(built.grp);

      this.traffic.push({
        id: idx,
        x: nA.x,
        z: nA.z,
        vx: Math.sin(heading) * sp.spd,
        vz: Math.cos(heading) * sp.spd,
        heading,
        baseSpeed: sp.spd,
        cop: sp.cop,
        fromNode: sp.nodeIdx,
        targetNode: sp.nextIdx,
        grp: built.grp,
        wheels: built.wheels,
        lightBarL: built.lightBarL,
        lightBarR: built.lightBarR
      });
    });
  }

  _buildWaypointBeam() {
    const beamGeo = new THREE.CylinderGeometry(1.4, 1.4, 160, 12, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xe6c367,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide
    });
    this.waypointBeam = new THREE.Mesh(beamGeo, beamMat);
    this.waypointBeam.position.set(this.waypoint.x, 80, this.waypoint.z);
    this.scene.add(this.waypointBeam);
  }

  rotateCamera(dx, dy) {
    if (this.studioPreview) {
      this.studioYaw -= dx * 0.009;
      this.studioManualTimer = 3.0;
      return;
    }
    this.cameraOrbitYaw -= dx * 0.0065;
    this.cameraOrbitPitch = THREE.MathUtils.clamp(this.cameraOrbitPitch + dy * 0.0045, 0.06, 0.65);
    this.lastOrbitInputTime = this.clock.elapsedTime;
  }

  cycleCamera() {
    this.camMode = (this.camMode + 1) % 3;
    return ['CHASE', 'WIDE', 'CLOSE'][this.camMode];
  }

  setWaypoint(x, z) {
    this.waypoint.set(x, 0, z);
    this.hasWaypoint = true;
    this.waypointBeam.visible = true;
    this.waypointBeam.position.set(x, 80, z);
  }

  fastTravel(x, z) {
    if (this.inPrisonCustody) return;
    this.playerPos.set(x, 0, z);
    this.carPos.set(x - 4.5, 0, z + 3.5);
    this.carGroup.position.copy(this.carPos);
    this.speed = 0;
  }

  payBail() {
    if (!this.inPrisonCustody) return false;
    this.prisonTimer = 0;
    this._releaseFromPrison();
    return true;
  }

  toggleVehicle() {
    if (this.inPrisonCustody) return false;
    if (!this.inVehicle) {
      if (this.playerPos.distanceTo(this.carPos) > 16) {
        this.carPos.copy(this.playerPos);
        this.carHeading = this.heading;
      } else {
        this.playerPos.copy(this.carPos);
        this.heading = this.carHeading;
      }
      this.inVehicle = true;
      this.charRig.root.visible = false;
      this.cameraOrbitYaw = 0;
    } else {
      this.inVehicle = false;
      this.speed = 0;
      this.carPos.copy(this.playerPos);
      this.carHeading = this.heading;
      this.playerPos.set(
        this.carPos.x - Math.cos(this.carHeading) * 2.4,
        0,
        this.carPos.z + Math.sin(this.carHeading) * 2.4
      );
      this.charRig.root.visible = true;
    }
    return this.inVehicle;
  }

  setStudioPreview(active) {
    this.studioPreview = active;
    if (active) {
      this.charRig.root.visible = true;
      if (this.inVehicle) {
        this.charRig.root.position.set(this.carPos.x - 2.6, 0, this.carPos.z + 1.2);
        this.charRig.root.rotation.y = this.carHeading;
      }
    } else if (this.inVehicle) {
      this.charRig.root.visible = false;
    }
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    this._updateDayNightCycle(dt);

    if (this.studioPreview) {
      if (this.studioManualTimer > 0) {
        this.studioManualTimer -= dt;
      } else {
        this.studioYaw += dt * 0.35;
      }
    } else {
      this._updateInmates(t);
      if (this.inPrisonCustody) {
        this._updatePrisonCustody(dt);
      } else {
        this._updatePlayer(dt, t);
        this._updateTrafficAndNYPD(dt, t);
        this._updateStashes(t);
      }
    }

    this._updateCamera(dt, t);
    this.renderer.render(this.scene, this.camera);

    const district = getDistrictAt(this.playerPos.x, this.playerPos.z);
    const wpDist = this.hasWaypoint ? Math.hypot(this.waypoint.x - this.playerPos.x, this.waypoint.z - this.playerPos.z) : 0;
    this.callbacks.onTelemetry({
      x: this.playerPos.x,
      z: this.playerPos.z,
      heading: this.heading,
      mph: Math.round(Math.abs(this.speed) * 2.15),
      inVehicle: this.inVehicle,
      nitro: this.nitro,
      health: this.health,
      armor: this.armor,
      wantedStars: this.wantedStars,
      wantedState: this.wantedState,
      searchZone: this.searchZone,
      inPrisonCustody: this.inPrisonCustody,
      prisonTimer: Math.ceil(this.prisonTimer),
      district,
      wpDist: Math.round(wpDist),
      hasWaypoint: this.hasWaypoint,
      waypoint: this.waypoint,
      stashes: this.stashes,
      traffic: this.traffic,
      blocks: this.blocks,
      roads: this.roads
    });
  }

  _updateDayNightCycle(dt) {
    // Realistic continuous automatic solar cycle (~3.5 mins per 24h cycle)
    this.solarAngle = (this.solarAngle + dt * 0.03) % (Math.PI * 2);
    const sunY = Math.sin(this.solarAngle);
    const sunX = Math.cos(this.solarAngle) * 0.85;
    const sunZ = -0.52;

    const sunDir = new THREE.Vector3(sunX, sunY, sunZ).normalize();
    this.skyUniforms.sunDir.value.copy(sunDir);
    this.sunLight.position.copy(sunDir).multiplyScalar(680);

    // Moon opposite the sun
    const moonDir = sunDir.clone().negate();
    this.moonDisc.position.copy(moonDir).multiplyScalar(1420);
    this.moonDisc.lookAt(0, 0, 0);

    const dayTop = new THREE.Color(0x2158a4);
    const dayMid = new THREE.Color(0x5b92d1);
    const dayHor = new THREE.Color(0xd2e1f0);

    const duskTop = new THREE.Color(0x1b2b59);
    const duskMid = new THREE.Color(0x7c4870);
    const duskHor = new THREE.Color(0xe88f64);

    const nightTop = new THREE.Color(0x040813);
    const nightMid = new THREE.Color(0x0b152a);
    const nightHor = new THREE.Color(0x13223e);

    if (sunY > 0.28) {
      // Clear Daytime
      const k = THREE.MathUtils.clamp((sunY - 0.28) / 0.55, 0, 1);
      this.skyUniforms.topColor.value.copy(duskTop).lerp(dayTop, k);
      this.skyUniforms.midColor.value.copy(duskMid).lerp(dayMid, k);
      this.skyUniforms.horizonColor.value.copy(duskHor).lerp(dayHor, k);
      this.skyUniforms.sunColor.value.set(0xfff1c4);
      this.skyUniforms.sunIntensity.value = 1.05;

      this.scene.fog.color.copy(this.skyUniforms.horizonColor.value).multiplyScalar(0.55);
      this.sunLight.color.set(0xfff3d9);
      this.sunLight.intensity = 1.45 + k * 0.35;
      this.hemiLight.intensity = 0.95 + k * 0.25;
      this.skyMat.emissiveIntensity = 0.14;
      this.starMat.opacity = 0;
      this.moonMat.opacity = 0;
      if (this.headlightSpot) this.headlightSpot.intensity = 0.4;
    } else if (sunY > -0.18) {
      // Sunset / Sunrise Golden-Twilight Transition
      const k = THREE.MathUtils.clamp((sunY + 0.18) / 0.46, 0, 1); // 0 = twilight, 1 = golden sunset
      this.skyUniforms.topColor.value.copy(nightTop).lerp(duskTop, k);
      this.skyUniforms.midColor.value.copy(nightMid).lerp(duskMid, k);
      this.skyUniforms.horizonColor.value.copy(nightHor).lerp(duskHor, k);
      this.skyUniforms.sunColor.value.set(0xff9f68);
      this.skyUniforms.sunIntensity.value = k * 1.15;

      this.scene.fog.color.copy(this.skyUniforms.midColor.value).multiplyScalar(0.62);
      this.sunLight.color.set(0xffab78);
      this.sunLight.intensity = 0.65 + k * 0.85;
      this.hemiLight.intensity = 0.65 + k * 0.3;
      this.skyMat.emissiveIntensity = THREE.MathUtils.lerp(0.95, 0.35, k);
      this.starMat.opacity = (1 - k) * 0.65;
      this.moonMat.opacity = (1 - k) * 0.55;
      if (this.headlightSpot) this.headlightSpot.intensity = THREE.MathUtils.lerp(3.2, 1.2, k);
    } else {
      // Deep Night with Stars & Moon
      this.skyUniforms.topColor.value.copy(nightTop);
      this.skyUniforms.midColor.value.copy(nightMid);
      this.skyUniforms.horizonColor.value.copy(nightHor);
      this.skyUniforms.sunIntensity.value = 0.0;

      this.scene.fog.color.set(0x0a1324);
      this.sunLight.color.set(0x7ca2d6);
      this.sunLight.intensity = 0.65;
      this.hemiLight.intensity = 0.62;
      this.skyMat.emissiveIntensity = 1.05;
      this.starMat.opacity = 0.92;
      this.moonMat.opacity = 0.9;
      if (this.headlightSpot) this.headlightSpot.intensity = 3.6;
    }
  }

  _updateInmates(t) {
    for (const inm of this.inmates) {
      const p = t + inm.phase;
      if (inm.mode === 'cell') {
        // Pace lightly inside cell and swing arms
        inm.root.position.x = inm.homeX + Math.sin(p * 0.75) * 1.4;
        inm.root.rotation.y = Math.cos(p * 0.75) >= 0 ? Math.PI / 2 : -Math.PI / 2;
        const step = Math.sin(p * 4.5) * 0.35;
        inm.legL.rotation.x = step;
        inm.legR.rotation.x = -step;
        inm.armL.rotation.x = -step * 0.7;
        inm.armR.rotation.x = step * 0.7;
      } else {
        // Walk a small loop in the prison yard
        const ang = p * 0.42;
        const nx = inm.homeX + Math.cos(ang) * 4.5;
        const nz = inm.homeZ + Math.sin(ang) * 4.5;
        inm.root.rotation.y = Math.atan2(-Math.sin(ang), Math.cos(ang));
        inm.root.position.set(nx, 0, nz);
        const step = Math.sin(p * 6.0) * 0.45;
        inm.legL.rotation.x = step;
        inm.legR.rotation.x = -step;
        inm.armL.rotation.x = -step * 0.7;
        inm.armR.rotation.x = step * 0.7;
      }
    }
  }

  _triggerWanted(stars, reason) {
    const prev = this.wantedStars;
    this.wantedStars = Math.max(this.wantedStars, Math.min(5, stars));
    this.wantedState = 'sighted';
    this.searchZone.x = this.playerPos.x;
    this.searchZone.z = this.playerPos.z;
    this.searchZone.radius = 95 + this.wantedStars * 24;
    const baseCd = 14 + this.wantedStars * 4;
    this.searchZone.maxCooldown = this.currentProfile?.perk === 'Ghost Signal' ? baseCd * 0.65 : baseCd;
    this.searchZone.cooldown = this.searchZone.maxCooldown;
    if (this.wantedStars > prev && reason) {
      this.callbacks.onToast(`${this.wantedStars}★ WANTED: ${reason}`);
    }
  }

  _enterPrisonCustody() {
    this.inPrisonCustody = true;
    this.prisonTimer = 8.0;
    this.wantedStars = 0;
    this.wantedState = 'none';
    this.bustedTimer = 0;
    this.speed = 0;

    if (this.inVehicle) {
      this.inVehicle = false;
      this.charRig.root.visible = true;
    }
    // Impound car outside the prison gate
    this.carPos.set(PRISON_BOUNDS.cx, 0, PRISON_BOUNDS.cz + PRISON_BOUNDS.d / 2 + 12);
    this.carHeading = 0;
    this.carGroup.position.copy(this.carPos);
    this.carGroup.rotation.y = this.carHeading;

    // Place player inside Cell #2 alongside inmates
    this.playerPos.copy(this.prisonCellCenter);
    this.heading = 0;
    this.charRig.root.position.copy(this.playerPos);
    this.charRig.root.rotation.y = 0;
    this.callbacks.onToast('BUSTED — TRANSFERRED TO WESTBRIDGE CORRECTIONAL');
  }

  _releaseFromPrison() {
    this.inPrisonCustody = false;
    this.playerPos.set(PRISON_BOUNDS.cx + 3.5, 0, PRISON_BOUNDS.cz + PRISON_BOUNDS.d / 2 + 10);
    this.heading = 0;
    this.charRig.root.position.copy(this.playerPos);
    this.callbacks.onToast('RELEASED FROM WESTBRIDGE CORRECTIONAL');
  }

  _updatePrisonCustody(dt) {
    this.prisonTimer -= dt;
    if (this.prisonTimer <= 0) {
      this._releaseFromPrison();
    }
  }

  _updatePlayer(dt, t) {
    if (this.impactCooldown > 0) this.impactCooldown -= dt;

    const joyMag = Math.hypot(this.input.joyX, this.input.joyY);
    let steerInput = this.input.steer;
    let accelInput = this.input.throttle - this.input.brake;

    if (joyMag > 0.1) {
      if (this.inVehicle) {
        steerInput = -this.input.joyX;
        if (Math.abs(accelInput) < 0.05) accelInput = -this.input.joyY;
      } else {
        const camDir = new THREE.Vector3();
        this.camera.getWorldDirection(camDir);
        camDir.y = 0;
        camDir.normalize();
        const camRight = new THREE.Vector3(-camDir.z, 0, camDir.x);
        const moveVec = new THREE.Vector3()
          .addScaledVector(camRight, this.input.joyX)
          .addScaledVector(camDir, -this.input.joyY);
        this.heading = Math.atan2(moveVec.x, moveVec.z);
        const sprintBoost = this.input.nitro ? 14.5 : 10.2;
        this.speed = joyMag * sprintBoost;
      }
    }

    if (this.inVehicle) {
      const usingNitro = this.input.nitro && this.nitro > 4 && accelInput > 0;
      const maxSpd = usingNitro ? 82 : 62;
      if (usingNitro) {
        this.nitro = Math.max(0, this.nitro - 26 * dt);
        this.nitroFlame.visible = true;
        this.nitroFlame.scale.set(1, 0.8 + Math.sin(t * 40) * 0.25, 1);
      } else {
        this.nitro = Math.min(100, this.nitro + 8 * dt);
        this.nitroFlame.visible = false;
      }

      if (accelInput > 0) {
        this.speed += accelInput * (usingNitro ? 58 : 38) * dt;
      } else if (accelInput < 0) {
        this.speed += accelInput * 44 * dt;
      } else {
        this.speed *= Math.pow(0.45, dt);
        if (Math.abs(this.speed) < 0.4) this.speed = 0;
      }
      this.speed = THREE.MathUtils.clamp(this.speed, -22, maxSpd);

      // Responsive steering at all rolling speeds + visual front wheel turn even when parked
      const steerFactor = Math.abs(this.speed) > 0.35
        ? Math.max(0.42, Math.min(1, Math.abs(this.speed) / 10))
        : 0;
      const dirSign = this.speed >= -0.1 ? 1 : -1;
      this.heading += steerInput * 2.25 * steerFactor * dirSign * dt;

      const nx = this.playerPos.x + Math.sin(this.heading) * this.speed * dt;
      const nz = this.playerPos.z + Math.cos(this.heading) * this.speed * dt;
      this._applyPositionWithCollisions(nx, nz, true);

      this.carPos.copy(this.playerPos);
      this.carHeading = this.heading;
      this.carGroup.position.copy(this.carPos);
      this.carGroup.rotation.y = this.carHeading;

      this.carWheels.forEach((w, i) => {
        w.spinGroup.rotation.x += this.speed * dt * 1.1;
        if (i < 2) w.wheelPivot.rotation.y = steerInput * 0.42;
      });
    } else {
      if (joyMag <= 0.1) {
        this.speed = accelInput > 0 ? (this.input.nitro ? 14 : 9.5) : 0;
      }
      const nx = this.playerPos.x + Math.sin(this.heading) * this.speed * dt;
      const nz = this.playerPos.z + Math.cos(this.heading) * this.speed * dt;
      this._applyPositionWithCollisions(nx, nz, false);

      this.charRig.root.position.copy(this.playerPos);
      this.charRig.root.rotation.y = this.heading;
      const swing = this.speed > 1 ? Math.sin(t * 10.5) * 0.55 : 0;
      this.charRig.leftLeg.rotation.x = swing;
      this.charRig.rightLeg.rotation.x = -swing;
      this.charRig.leftArm.rotation.x = -swing * 0.7;
      this.charRig.rightArm.rotation.x = this.charRig.hasWeapon ? -0.45 : swing * 0.7;
    }

    // Prison Trespass Wanted Trigger
    const inPrisonYard =
      Math.abs(this.playerPos.x - PRISON_BOUNDS.cx) < PRISON_BOUNDS.w / 2 - 2 &&
      Math.abs(this.playerPos.z - PRISON_BOUNDS.cz) < PRISON_BOUNDS.d / 2 - 2;
    if (inPrisonYard) {
      if (!this.trespassWarned) {
        this.trespassWarned = true;
        this._triggerWanted(2, 'PRISON YARD TRESPASS');
      }
    } else {
      this.trespassWarned = false;
    }

    // Westbridge Customs Respray Clears Wanted
    if (this.wantedStars > 0 && this.customsPos && this.playerPos.distanceTo(this.customsPos) < 16) {
      this.wantedStars = 0;
      this.wantedState = 'none';
      this.bustedTimer = 0;
      this.callbacks.onClearWanted('Westbridge Customs Respray — Wanted Cleared');
    }

    if (this.hasWaypoint && this.playerPos.distanceTo(this.waypoint) < 20) {
      this.hasWaypoint = false;
      this.waypointBeam.visible = false;
      this.callbacks.onToast('GPS Destination Reached');
    }
  }

  _applyPositionWithCollisions(nx, nz, isVehicle) {
    let x = THREE.MathUtils.clamp(nx, -670, 670);
    let z = THREE.MathUtils.clamp(nz, -670, 670);

    // 1. Building & Prison Wall Colliders
    const pad = isVehicle ? 1.5 : 0.45;
    for (const c of this.colliders) {
      const hw = c.hw + pad;
      const hd = c.hd + pad;
      if (Math.abs(x - c.x) < hw && Math.abs(z - c.z) < hd) {
        const dx = x - c.x;
        const dz = z - c.z;
        if (Math.abs(dx) / hw > Math.abs(dz) / hd) {
          x = c.x + Math.sign(dx || 1) * hw;
        } else {
          z = c.z + Math.sign(dz || 1) * hd;
        }
        this.speed *= 0.4;
      }
    }

    // 2. Solid Collision against Parked Player Car (when on foot)
    if (!isVehicle) {
      const dx = x - this.carPos.x;
      const dz = z - this.carPos.z;
      const dist = Math.hypot(dx, dz) || 0.01;
      if (dist < 2.2) {
        x = this.carPos.x + (dx / dist) * 2.2;
        z = this.carPos.z + (dz / dist) * 2.2;
      }
    }

    // 3. Solid Vehicle-to-Vehicle & Player-to-Traffic Collisions (dual bumper spheres!)
    const pSin = Math.sin(this.heading);
    const pCos = Math.cos(this.heading);
    const pOffsets = isVehicle ? [-1.35, 1.35] : [0];
    const pRadius = isVehicle ? 1.28 : 0.55;

    for (const car of this.traffic) {
      if (!car.grp.visible) continue;
      const cSin = Math.sin(car.heading);
      const cCos = Math.cos(car.heading);

      for (const po of pOffsets) {
        for (const co of [-1.35, 1.35]) {
          const px = x + pSin * po;
          const pz = z + pCos * po;
          const cx = car.x + cSin * co;
          const cz = car.z + cCos * co;

          const dx = px - cx;
          const dz = pz - cz;
          const dist = Math.hypot(dx, dz);
          const minDist = pRadius + 1.28;

          if (dist < minDist) {
            const nxrm = dist > 0.001 ? dx / dist : 1;
            const nzrm = dist > 0.001 ? dz / dist : 0;
            const overlap = minDist - dist;

            // Push both apart solidly so cars NEVER phase through each other!
            if (isVehicle) {
              x += nxrm * overlap * 0.55;
              z += nzrm * overlap * 0.55;
              car.x -= nxrm * overlap * 0.45;
              car.z -= nzrm * overlap * 0.45;
              car.vx -= nxrm * Math.max(4, Math.abs(this.speed) * 0.45);
              car.vz -= nzrm * Math.max(4, Math.abs(this.speed) * 0.45);

              if (this.impactCooldown <= 0 && Math.abs(this.speed) > 6) {
                this.impactCooldown = 0.45;
                this.speed *= -0.25;
                if (car.cop) {
                  this._triggerWanted(Math.min(5, this.wantedStars + 1), 'NYPD CRUISER RAMMED');
                } else {
                  this.crashHeatAccum += 1;
                  if (this.crashHeatAccum >= 2) {
                    this.crashHeatAccum = 0;
                    this._triggerWanted(Math.min(5, this.wantedStars + 1), 'RECKLESS COLLISION');
                  }
                }
              } else {
                this.speed *= 0.6;
              }
            } else {
              x += nxrm * overlap;
              z += nzrm * overlap;
            }
          }
        }
      }
    }

    this.playerPos.x = x;
    this.playerPos.z = z;
  }

  _pickNextRoadNode(fromNodeId, targetX, targetZ, chaseTarget) {
    const node = ROAD_NODES[fromNodeId];
    if (!node || !node.links.length) return 0;
    if (!chaseTarget) {
      return node.links[Math.floor(Math.random() * node.links.length)];
    }
    let best = node.links[0];
    let bestDist = Infinity;
    for (const lid of node.links) {
      const cand = ROAD_NODES[lid];
      const d = Math.hypot(cand.x - targetX, cand.z - targetZ);
      if (d < bestDist) {
        bestDist = d;
        best = lid;
      }
    }
    return best;
  }

  _updateTrafficAndNYPD(dt, t) {
    this.heliGroup.position.set(
      320 + Math.cos(t * 0.28) * 180,
      78 + Math.sin(t * 0.9) * 4,
      -40 + Math.sin(t * 0.28) * 180
    );
    this.heliGroup.rotation.y = -t * 0.28;
    this.heliRotor.rotation.y += dt * 26;

    let anyCopSeesPlayer = false;
    let closestCopDist = Infinity;

    const flash = Math.floor(t * 6) % 2 === 0;

    for (const car of this.traffic) {
      if (!car.grp.visible) continue;

      const distToPlayer = Math.hypot(this.playerPos.x - car.x, this.playerPos.z - car.z);
      if (car.cop) {
        if (distToPlayer < closestCopDist) closestCopDist = distToPlayer;
        if (this.wantedStars > 0 && distToPlayer < 115) {
          anyCopSeesPlayer = true;
        }
      }

      // Determine steering target: road node or direct final intercept when close
      const isActivePursuitCop = car.cop && this.wantedStars > 0;
      let goalX;
      let goalZ;
      let desiredSpeed = car.baseSpeed;

      if (isActivePursuitCop && this.wantedState === 'sighted' && distToPlayer < 48) {
        goalX = this.playerPos.x;
        goalZ = this.playerPos.z;
        desiredSpeed = 24 + this.wantedStars * 4.5;
      } else {
        const tgtNode = ROAD_NODES[car.targetNode];
        const distNode = Math.hypot(tgtNode.x - car.x, tgtNode.z - car.z);
        if (distNode < 14) {
          const prev = car.fromNode;
          car.fromNode = car.targetNode;
          const navX = isActivePursuitCop
            ? (this.wantedState === 'sighted' ? this.playerPos.x : this.searchZone.x)
            : 0;
          const navZ = isActivePursuitCop
            ? (this.wantedState === 'sighted' ? this.playerPos.z : this.searchZone.z)
            : 0;
          car.targetNode = this._pickNextRoadNode(car.targetNode, navX, navZ, isActivePursuitCop);
          if (car.targetNode === prev && ROAD_NODES[car.fromNode].links.length > 1) {
            car.targetNode = ROAD_NODES[car.fromNode].links.find((l) => l !== prev) ?? car.targetNode;
          }
        }
        const nextNode = ROAD_NODES[car.targetNode];
        // Right-hand lane offset perpendicular to road vector
        const rdx = nextNode.x - car.x;
        const rdz = nextNode.z - car.z;
        const rlen = Math.hypot(rdx, rdz) || 1;
        goalX = nextNode.x - (rdz / rlen) * 3.8;
        goalZ = nextNode.z + (rdx / rlen) * 3.8;
        if (isActivePursuitCop) desiredSpeed = 22 + this.wantedStars * 3.8;
      }

      const dx = goalX - car.x;
      const dz = goalZ - car.z;
      const dist = Math.hypot(dx, dz) || 1;
      const wantVx = (dx / dist) * desiredSpeed;
      const wantVz = (dz / dist) * desiredSpeed;

      car.vx = THREE.MathUtils.lerp(car.vx, wantVx, Math.min(1, dt * 3.2));
      car.vz = THREE.MathUtils.lerp(car.vz, wantVz, Math.min(1, dt * 3.2));

      car.x += car.vx * dt;
      car.z += car.vz * dt;

      // Keep traffic/cops out of buildings & prison walls
      for (const c of this.colliders) {
        const hw = c.hw + 1.6;
        const hd = c.hd + 1.6;
        if (Math.abs(car.x - c.x) < hw && Math.abs(car.z - c.z) < hd) {
          const cdx = car.x - c.x;
          const cdz = car.z - c.z;
          if (Math.abs(cdx) / hw > Math.abs(cdz) / hd) {
            car.x = c.x + Math.sign(cdx || 1) * hw;
          } else {
            car.z = c.z + Math.sign(cdz || 1) * hd;
          }
        }
      }

      const spd = Math.hypot(car.vx, car.vz);
      if (spd > 0.5) {
        car.heading = Math.atan2(car.vx, car.vz);
      }

      car.grp.position.set(car.x, 0, car.z);
      car.grp.rotation.y = car.heading;
      car.wheels.forEach((w) => {
        w.spinGroup.rotation.x += spd * dt * 1.1;
      });

      if (car.cop && car.lightBarL && car.lightBarR) {
        car.lightBarL.visible = this.wantedStars > 0 ? flash : true;
        car.lightBarR.visible = this.wantedStars > 0 ? !flash : true;
      }
    }

    // Separate overlapping traffic cars from each other
    for (let i = 0; i < this.traffic.length; i++) {
      for (let j = i + 1; j < this.traffic.length; j++) {
        const a = this.traffic[i];
        const b = this.traffic[j];
        const dx = a.x - b.x;
        const dz = a.z - b.z;
        const d = Math.hypot(dx, dz);
        if (d < 4.5 && d > 0.001) {
          const push = (4.5 - d) * 0.5;
          a.x += (dx / d) * push;
          a.z += (dz / d) * push;
          b.x -= (dx / d) * push;
          b.z -= (dz / d) * push;
        }
      }
    }

    // GTA 6 Sighted vs Search Zone State Machine + Busted Check
    if (this.wantedStars > 0) {
      if (anyCopSeesPlayer) {
        this.wantedState = 'sighted';
        this.searchZone.x = this.playerPos.x;
        this.searchZone.z = this.playerPos.z;
        this.searchZone.cooldown = this.searchZone.maxCooldown;
      } else {
        this.wantedState = 'searching';
        const distFromZone = Math.hypot(this.playerPos.x - this.searchZone.x, this.playerPos.z - this.searchZone.z);
        const drainRate = distFromZone > this.searchZone.radius ? 2.4 : 1.0;
        this.searchZone.cooldown -= dt * drainRate;
        if (this.searchZone.cooldown <= 0) {
          this.wantedStars = 0;
          this.wantedState = 'none';
          this.bustedTimer = 0;
          this.callbacks.onClearWanted('NYPD Search Called Off — Wanted Cleared');
        }
      }

      if (closestCopDist < 11.5 && Math.abs(this.speed) < 3.5) {
        this.bustedTimer += dt;
        if (this.bustedTimer >= 2.6) {
          this._enterPrisonCustody();
        }
      } else {
        this.bustedTimer = Math.max(0, this.bustedTimer - dt * 1.5);
      }
    }
  }

  _updateStashes(t) {
    for (const s of this.stashes) {
      if (s.collected) continue;
      s.mesh.rotation.y = t * 2.0;
      s.mesh.position.y = 1.15 + Math.sin(t * 2.6 + s.id) * 0.25;
      if (Math.hypot(this.playerPos.x - s.x, this.playerPos.z - s.z) < 8) {
        s.collected = true;
        s.mesh.visible = false;
        const mult = this.currentProfile?.perk === 'State Syndicate' ? 1.25 : 1.0;
        this.callbacks.onStashCollected(Math.round(s.value * mult));
      }
    }
  }

  _updateCamera(dt, t) {
    if (this.studioPreview) {
      const target = this.charRig.root.position;
      const dist = 3.05;
      const camX = target.x + Math.sin(this.studioYaw) * dist;
      const camZ = target.z + Math.cos(this.studioYaw) * dist;
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 45, dt * 8);
      this.camera.updateProjectionMatrix();
      this.camera.position.lerp(new THREE.Vector3(camX, 1.44, camZ), 1 - Math.exp(-9 * dt));
      this.camera.lookAt(target.x + 0.52, 1.22, target.z);
      return;
    }

    if (this.inPrisonCustody) {
      const target = this.playerPos;
      this.camera.position.lerp(new THREE.Vector3(target.x + 2.8, 2.2, target.z + 10.5), 1 - Math.exp(-6 * dt));
      this.camera.lookAt(target.x, 1.25, target.z);
      return;
    }

    if (!this.callbacks.isGameplayActive()) {
      const angle = t * 0.08;
      this.camera.position.set(260 + Math.cos(angle) * 280, 95, -60 + Math.sin(angle) * 280);
      this.camera.lookAt(260, 24, -140);
      return;
    }

    const speedRatio = Math.min(1, Math.abs(this.speed) / 70);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 56 + speedRatio * 12, dt * 5);
    this.camera.updateProjectionMatrix();

    // Auto-center orbit behind car gently when accelerating if not recently dragged
    if (this.inVehicle && Math.abs(this.speed) > 6 && t - this.lastOrbitInputTime > 2.2) {
      this.cameraOrbitYaw = THREE.MathUtils.lerp(this.cameraOrbitYaw, 0, dt * 1.8);
    }

    let dist = this.inVehicle ? [10.8, 16.2, 6.8][this.camMode] : [4.2, 6.0, 2.7][this.camMode];
    const baseYaw = this.inVehicle ? (this.heading + this.cameraOrbitYaw) : this.cameraOrbitYaw;
    const horizDist = Math.cos(this.cameraOrbitPitch) * dist;
    const vertHeight = (this.inVehicle ? 1.8 : 1.5) + Math.sin(this.cameraOrbitPitch) * dist;

    const desiredPos = new THREE.Vector3(
      this.playerPos.x - Math.sin(baseYaw) * horizDist,
      vertHeight,
      this.playerPos.z - Math.cos(baseYaw) * horizDist
    );

    this.camera.position.lerp(desiredPos, 1 - Math.exp(-10 * dt));
    const lookTarget = new THREE.Vector3(
      this.playerPos.x + Math.sin(baseYaw) * (this.inVehicle ? 5.5 : 1.2),
      this.inVehicle ? 1.25 : 1.38,
      this.playerPos.z + Math.cos(baseYaw) * (this.inVehicle ? 5.5 : 1.2)
    );
    this.camera.lookAt(lookTarget);
  }
}
