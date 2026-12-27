import * as THREE from 'three';
import { BEACH_BOUNDS, getDistrictAt, PRISON_BOUNDS, STORES_LIST, WEAPONS_LIST } from '../data/worldData.js';
import { buildInmateRig, buildNpcRig, buildOfficerRig, buildProtagonistRig } from './CharacterBuilder.js';
import { buildDetailedVehicle } from './VehicleBuilder.js';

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
    this.scene.fog = new THREE.FogExp2(0x1f2235, 0.00115);

    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.3, 2400);
    this.camMode = 0;
    this.studioPreview = false;
    this.studioYaw = 0.25;
    this.studioManualTimer = 0;

    this.cameraOrbitYaw = 0;
    this.cameraOrbitPitch = 0.24;
    this.lastOrbitInputTime = -10;

    this.clock = new THREE.Clock();
    this.solarAngle = 0.44;

    this.playerPos = new THREE.Vector3(-415, 0, -404);
    this.carPos = new THREE.Vector3(-420, 0, -399);
    this.carHeading = 0.72;
    this.heading = 0.72;
    this.speed = 0;
    this.inVehicle = false;
    this.nitro = 100;
    this.health = 100;
    this.armor = 78;

    // Combat & Weapons State
    this.fireCooldown = 0;
    this.punchAnimTimer = 0;
    this.recoilAnimTimer = 0;
    this.bullets = [];

    // Wanted, Search Zone & Prison State
    this.wantedStars = 0;
    this.wantedState = 'none';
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
      attack: false,
      joyX: 0,
      joyY: 0
    };

    this.colliders = [];
    this.blocks = [];
    this.roads = [];
    this.traffic = [];
    this.officers = [];
    this.npcs = [];
    this.stores = [];
    this.inmates = [];
    this.stashes = [];
    this.activeStore = null;

    this._initLightsAndSky();
    this._buildTextures();
    this._buildWorldGeometry();
    this._buildBeachAndBoardwalk();
    this._buildStores();
    this._buildPrisonCompound();
    this._buildCar();
    this.rebuildCharacter(initialProfile);
    this._buildHelicopter();
    this._buildStashes();
    this._buildTrafficAndPolice();
    this._buildNpcs();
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

    this.charFillLight = new THREE.DirectionalLight(0xc7d7f0, 0.55);
    this.charFillLight.position.set(-220, 140, 260);
    this.scene.add(this.charFillLight);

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

    this.moonMat = new THREE.MeshBasicMaterial({ color: 0xe6eefc, transparent: true, opacity: 0, fog: false });
    this.moonDisc = new THREE.Mesh(new THREE.CircleGeometry(42, 24), this.moonMat);
    this.scene.add(this.moonDisc);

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
    this.starMat = new THREE.PointsMaterial({ color: 0xf8fafc, size: 3.4, transparent: true, opacity: 0, fog: false });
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

    const waterMat = new THREE.MeshStandardMaterial({ color: 0x163656, roughness: 0.16, metalness: 0.68 });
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
    this._addRoad(-420, -600, -420, 160, 24);
    this._addRoad(-420, -240, 320, -240, 28);
    this._addRoad(240, -560, 240, 330, 28);
    this._addRoad(310, -520, 310, 300, 22);
    this._addRoad(180, 260, 620, 220, 26);
    this._addRoad(-460, -10, 240, -10, 22);
    this._addRoad(-260, 360, 180, 260, 18); // Liberty Ferry Causeway
    this._addRoad(-520, -500, -320, -500, 16);
    this._addRoad(-520, -320, -320, -320, 16);
    this._addRoad(-320, -520, -320, -240, 16);
    this._addRoad(-200, -298, -200, -240, 16); // Prison gate road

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

  _buildBeachAndBoardwalk() {
    const { cx, cz, w, d } = BEACH_BOUNDS;
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xcab07d, roughness: 0.92 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.85 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6f3e, roughness: 0.72 });

    const sand = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), sandMat);
    sand.position.set(cx, 0.02, cz);
    this.scene.add(sand);

    // Timber Boardwalk running along north edge of beach
    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(w, 0.45, 8), woodMat);
    boardwalk.position.set(cx, 0.14, cz - d / 2 - 4);
    this.scene.add(boardwalk);

    // Beach Umbrellas, Towels & Palms
    const umbrellaCols = [0xe11d48, 0x0284c7, 0xf59e0b, 0x10b981, 0xf43f5e, 0x3b82f6];
    for (let i = 0; i < 8; i++) {
      const ux = cx - 95 + i * 27;
      const uz = cz + (i % 2 === 0 ? -4 : 8);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8), woodMat);
      pole.position.set(ux, 1.4, uz);
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(2.1, 0.85, 8),
        new THREE.MeshStandardMaterial({ color: umbrellaCols[i % umbrellaCols.length], roughness: 0.6, side: THREE.DoubleSide })
      );
      canopy.position.set(ux, 2.8, uz);
      const towel = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.06, 2.4),
        new THREE.MeshStandardMaterial({ color: umbrellaCols[(i + 2) % umbrellaCols.length] })
      );
      towel.position.set(ux + 1.6, 0.22, uz + 0.5);
      this.scene.add(pole, canopy, towel);
    }

    // Palm Trees along boardwalk
    for (let i = 0; i < 6; i++) {
      const px = cx - 105 + i * 42;
      const pz = cz - d / 2 - 9;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.38, 7.5, 8), trunkMat);
      trunk.position.set(px, 3.75, pz);
      trunk.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
      this.scene.add(trunk);
      for (let f = 0; f < 5; f++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.8, 3.2, 5), leafMat);
        frond.position.set(px, 7.4, pz);
        frond.rotation.z = Math.PI / 2.6;
        frond.rotation.y = (f / 5) * Math.PI * 2;
        this.scene.add(frond);
      }
    }
  }

  _buildStores() {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x262b34, roughness: 0.75 });
    const innerMat = new THREE.MeshStandardMaterial({ color: 0x323846, roughness: 0.85, side: THREE.DoubleSide });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.6 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.28, roughness: 0.1 });
    const woodCounterMat = new THREE.MeshStandardMaterial({ color: 0x3e2a1e, roughness: 0.7 });
    const rackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

    STORES_LIST.forEach((st, idx) => {
      const grp = new THREE.Group();
      const sw = 14;
      const sd = 12;
      const sh = 6.2;

      // Floor & Roof
      const floor = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.2, sd), floorMat);
      floor.position.y = 0.08;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.6, 0.6, sd + 0.6), wallMat);
      roof.position.y = sh;

      // 3 Solid Outer Walls + Open Front Entrance (+Z local is doorway!)
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.6), innerMat);
      backWall.position.set(0, sh / 2, -sd / 2);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, sh, sd), innerMat);
      leftWall.position.set(-sw / 2, sh / 2, 0);

      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, sh, sd), innerMat);
      rightWall.position.set(sw / 2, sh / 2, 0);

      // Front glass flank windows leaving a wide 7.2m open walkable entrance in the middle!
      const winL = new THREE.Mesh(new THREE.BoxGeometry(3.4, sh - 1.2, 0.25), glassMat);
      winL.position.set(-5.3, (sh - 1.2) / 2, sd / 2);
      const winR = winL.clone();
      winR.position.x = 5.3;

      // Storefront Illuminated Sign Board
      const sc = document.createElement('canvas');
      sc.width = 512;
      sc.height = 96;
      const sctx = sc.getContext('2d');
      sctx.fillStyle = '#11141c';
      sctx.fillRect(0, 0, 512, 96);
      sctx.fillStyle = st.accent;
      sctx.fillRect(0, 82, 512, 14);
      sctx.fillStyle = '#f8fafc';
      sctx.font = 'bold 34px sans-serif';
      sctx.textAlign = 'center';
      sctx.fillText(st.name.toUpperCase(), 256, 56);

      const signMesh = new THREE.Mesh(
        new THREE.BoxGeometry(sw, 1.8, 0.4),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc) })
      );
      signMesh.position.set(0, sh - 0.5, sd / 2 + 0.35);

      // Interior Lights, Shelves & Checkout Counter
      const storeLight = new THREE.PointLight(0xfff1d6, 1.6, 22);
      storeLight.position.set(0, sh - 1.0, 0);

      const counter = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.15, 1.3), woodCounterMat);
      counter.position.set(0, 0.65, -3.1);

      const register = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.55), rackMat);
      register.position.set(1.2, 1.45, -3.1);
      const regScreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.22, 0.06),
        new THREE.MeshBasicMaterial({ color: 0x34d399 })
      );
      regScreen.position.set(1.2, 1.72, -3.0);

      // Side shelves stocked with colorful items
      for (const sx of [-4.6, 4.6]) {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 6.2), rackMat);
        shelf.position.set(sx, 1.3, -0.5);
        grp.add(shelf);
      }

      // Store Clerk NPC standing behind counter!
      const clerkRig = buildNpcRig({ zone: 'clerk', seed: idx + 11 });
      clerkRig.root.position.set(0, 0, -4.4);
      clerkRig.root.rotation.y = 0;

      grp.add(floor, roof, backWall, leftWall, rightWall, winL, winR, signMesh, storeLight, counter, register, regScreen, clerkRig.root);
      grp.position.set(st.x, 0, st.z);
      grp.rotation.y = st.rotY;
      this.scene.add(grp);

      // Register outer wall colliders in world space so player walks in through the open front doorway cleanly!
      const cosR = Math.cos(st.rotY);
      const sinR = Math.sin(st.rotY);
      const toWorld = (lx, lz) => [st.x + lx * cosR + lz * sinR, st.z - lx * sinR + lz * cosR];

      const [bx, bz] = toWorld(0, -sd / 2);
      const [lx, lz] = toWorld(-sw / 2, 0);
      const [rx, rz] = toWorld(sw / 2, 0);
      const rot90 = Math.abs(sinR) > 0.7;
      this.colliders.push({ x: bx, z: bz, hw: rot90 ? 0.6 : sw / 2, hd: rot90 ? sw / 2 : 0.6 });
      this.colliders.push({ x: lx, z: lz, hw: rot90 ? sd / 2 : 0.6, hd: rot90 ? 0.6 : sd / 2 });
      this.colliders.push({ x: rx, z: rz, hw: rot90 ? sd / 2 : 0.6, hd: rot90 ? 0.6 : sd / 2 });

      this.stores.push({
        ...st,
        grp,
        clerkRig,
        robbedCooldown: 0,
        clerkHandsUp: 0
      });
    });
  }

  _buildPrisonCompound() {
    const { cx, cz, w, d } = PRISON_BOUNDS;
    const grp = new THREE.Group();
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.88 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, metalness: 0.72, roughness: 0.35 });
    const yardMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.92 });
    const bunkMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 });

    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.25, d), yardMat);
    slab.position.set(cx, 0.02, cz);
    grp.add(slab);

    const wallH = 7.2;
    const addWall = (wx, wz, ww, wd) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, wallH, wd), concreteMat);
      m.position.set(wx, wallH / 2, wz);
      grp.add(m);
      this.colliders.push({ x: wx, z: wz, hw: ww / 2 + 1.0, hd: wd / 2 + 1.0 });
    };

    addWall(cx, cz - d / 2, w, 2.2);
    addWall(cx - w / 2, cz, 2.2, d);
    addWall(cx + w / 2, cz, 2.2, d);
    addWall(cx - 24.5, cz + d / 2, 35, 2.2);
    addWall(cx + 24.5, cz + d / 2, 35, 2.2);

    const gateSign = new THREE.Mesh(new THREE.BoxGeometry(16, 1.8, 1.6), darkSteelMat);
    gateSign.position.set(cx, 7.6, cz + d / 2);
    grp.add(gateSign);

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

    const cellBlockZ = cz - 19;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(58, 0.8, 14), concreteMat);
    roof.position.set(cx, 5.4, cellBlockZ);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(58, 5.4, 1.2), concreteMat);
    backWall.position.set(cx, 2.7, cellBlockZ - 6.5);
    grp.add(roof, backWall);
    this.colliders.push({ x: cx, z: cellBlockZ - 6.5, hw: 29, hd: 1.4 });

    const cellWidth = 14;
    const startCellX = cx - 28;
    for (let i = 0; i <= 4; i++) {
      const divX = startCellX + i * cellWidth;
      const div = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 13), concreteMat);
      div.position.set(divX, 2.6, cellBlockZ);
      grp.add(div);
    }

    this.prisonCellCenter = new THREE.Vector3(cx - 7, 0, cellBlockZ);
    const barGeo = new THREE.CylinderGeometry(0.065, 0.065, 5.0, 8);

    for (let cellIdx = 0; cellIdx < 4; cellIdx++) {
      const cellCenterX = startCellX + cellIdx * cellWidth + cellWidth / 2;
      const frontZ = cellBlockZ + 6.2;

      const rail = new THREE.Mesh(new THREE.BoxGeometry(cellWidth, 0.25, 0.25), darkSteelMat);
      rail.position.set(cellCenterX, 4.9, frontZ);
      grp.add(rail);

      for (let bx = -cellWidth / 2 + 1.0; bx <= cellWidth / 2 - 1.0; bx += 1.05) {
        if (cellIdx === 1 && Math.abs(bx) < 1.2) continue;
        const bar = new THREE.Mesh(barGeo, darkSteelMat);
        bar.position.set(cellCenterX + bx, 2.5, frontZ);
        grp.add(bar);
      }

      const bunk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, 1.8), bunkMat);
      bunk.position.set(cellCenterX - 4.0, 0.55, cellBlockZ - 3.6);
      grp.add(bunk);

      const inmate = buildInmateRig(cellIdx);
      inmate.root.position.set(cellCenterX + (cellIdx === 1 ? 2.4 : 0), 0, cellBlockZ + 1.2);
      this.scene.add(inmate.root);
      this.inmates.push({ ...inmate, mode: 'cell', homeX: inmate.root.position.x, homeZ: inmate.root.position.z, phase: cellIdx * 1.4 });
    }

    [[cx - 16, cz + 6], [cx + 12, cz + 4], [cx + 22, cz - 2]].forEach(([ix, iz], idx) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.7, 1.6), darkSteelMat);
      bench.position.set(ix + 3.5, 0.35, iz);
      grp.add(bench);
      const inmate = buildInmateRig(idx + 4);
      inmate.root.position.set(ix, 0, iz);
      this.scene.add(inmate.root);
      this.inmates.push({ ...inmate, mode: 'yard', homeX: ix, homeZ: iz, phase: idx * 2.1 });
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

    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.8, 6.2, 18), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc) }));
    sign.position.set(0, 12.2, 0);
    group.add(p1, p2, beam, sign);
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    this.scene.add(group);
  }

  _buildCustomsGarage(x, z) {
    const group = new THREE.Group();
    const bay = new THREE.Mesh(new THREE.BoxGeometry(22, 9, 24), new THREE.MeshStandardMaterial({ color: 0x262b34, roughness: 0.7 }));
    bay.position.y = 4.5;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.8, 0.8), new THREE.MeshBasicMaterial({ color: 0xe8d5a8 }));
    trim.position.set(0, 8.6, 12.1);
    group.add(bay, trim);
    group.position.set(x, 0, z);
    this.scene.add(group);
    this.customsPos = new THREE.Vector3(x, 0, z + 14);
  }

  _buildBrooklynBridge(cx, cz) {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5c5357, roughness: 0.86 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 });
    const cableMat = new THREE.MeshBasicMaterial({ color: 0xd6c79c });

    // Full bridge road deck spanning East River cleanly
    const deck = new THREE.Mesh(new THREE.BoxGeometry(200, 1.4, 24), steelMat);
    deck.position.set(cx, 0.3, cz);
    this.scene.add(deck);

    for (const offset of [-64, 64]) {
      const tx = cx + offset;
      // Twin Gothic Arch Legs + Crown
      const legL = new THREE.Mesh(new THREE.BoxGeometry(8, 56, 7), stoneMat);
      legL.position.set(tx, 28, cz - 11);
      const legMid = new THREE.Mesh(new THREE.BoxGeometry(8, 56, 5), stoneMat);
      legMid.position.set(tx, 28, cz);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(8, 56, 7), stoneMat);
      legR.position.set(tx, 28, cz + 11);
      const crown = new THREE.Mesh(new THREE.BoxGeometry(9.5, 11, 30), stoneMat);
      crown.position.set(tx, 54, cz);
      this.scene.add(legL, legMid, legR, crown);
    }

    // Parabolic Catenary Suspension Cables & Vertical Suspenders
    for (const sideZ of [-11.5, 11.5]) {
      const curvePts = [];
      for (let x = -100; x <= 100; x += 10) {
        const y = x < -64
          ? 10 + ((x + 100) / 36) * 48
          : x > 64
          ? 10 + ((100 - x) / 36) * 48
          : 18 + Math.pow(x / 64, 2) * 40;
        curvePts.push(new THREE.Vector3(cx + x, y, cz + sideZ));
      }
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const mainCable = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.42, 6, false), cableMat);
      this.scene.add(mainCable);

      for (let x = -56; x <= 56; x += 14) {
        const yTop = 18 + Math.pow(x / 64, 2) * 40;
        const h = yTop - 1.0;
        const susp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, h, 4), cableMat);
        susp.position.set(cx + x, 1.0 + h / 2, cz + sideZ);
        this.scene.add(susp);
      }
    }
  }

  /**
   * Sculpted, multi-tiered 3D Statue of Liberty (Fort Wood star base, colonnade pedestal,
   * draped LatheGeometry robe, 7-ray crown, Declaration tablet & illuminated golden torch).
   */
  _buildLibertyStatue(x, z) {
    const grp = new THREE.Group();
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x2a4534, roughness: 0.92 });
    const graniteMat = new THREE.MeshStandardMaterial({ color: 0x7a7670, roughness: 0.85 });
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.88 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0x589c8a, roughness: 0.48, metalness: 0.25 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.7, metalness: 0.8 });

    // 1. Liberty Island Lawn & Seawall Promenade
    const island = new THREE.Mesh(new THREE.CylinderGeometry(44, 49, 4.2, 24), grassMat);
    island.position.y = 1.6;
    const seawall = new THREE.Mesh(new THREE.CylinderGeometry(46, 47, 2.2, 24, 1, true), darkStoneMat);
    seawall.position.y = 1.2;
    grp.add(island, seawall);

    // 2. 11-Point Star-Shaped Fort Wood Foundation (ExtrudeGeometry)
    const starShape = new THREE.Shape();
    const pts = 22;
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const r = i % 2 === 0 ? 22 : 16.2;
      const sx = Math.cos(a) * r;
      const sy = Math.sin(a) * r;
      if (i === 0) starShape.moveTo(sx, sy);
      else starShape.lineTo(sx, sy);
    }
    starShape.closePath();
    const fortGeo = new THREE.ExtrudeGeometry(starShape, { depth: 5.5, bevelEnabled: false });
    const fortMesh = new THREE.Mesh(fortGeo, darkStoneMat);
    fortMesh.rotation.x = -Math.PI / 2;
    fortMesh.position.y = 3.5;
    grp.add(fortMesh);

    // 3. Classical Stepped Granite Pedestal with Colonnade Columns
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(17, 6.5, 17), graniteMat);
    plinth.position.y = 12.2;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(12.5, 15, 12.5), graniteMat);
    shaft.position.y = 22.8;
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(15.2, 2.4, 15.2), graniteMat);
    cornice.position.y = 31.2;
    grp.add(plinth, shaft, cornice);

    // Pedestal Colonnade Pillars on all 4 sides
    for (const side of [-1, 1]) {
      for (let c = -4; c <= 4; c += 2.66) {
        const colZ = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 5.2, 8), darkStoneMat);
        colZ.position.set(c, 27.2, side * 6.5);
        const colX = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 5.2, 8), darkStoneMat);
        colX.position.set(side * 6.5, 27.2, c);
        grp.add(colZ, colX);
      }
    }

    // 4. Sculpted Lady Liberty Figure (copper patina, facing +Z / North toward Manhattan!)
    const fig = new THREE.Group();
    fig.position.y = 32.4;
    fig.rotation.y = Math.PI * 0.88; // Face Manhattan Harbor & Beach cleanly!

    const figBase = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.8, 9.2), copperMat);
    figBase.position.y = 0.9;
    fig.add(figBase);

    // Draped Classical Gown via LatheGeometry
    const gownPts = [
      new THREE.Vector2(4.1, 1.8),
      new THREE.Vector2(3.6, 8.0),
      new THREE.Vector2(3.0, 14.5),
      new THREE.Vector2(2.4, 20.0),
      new THREE.Vector2(2.9, 24.5), // waist/hip toga drape
      new THREE.Vector2(2.6, 29.0), // bust/chest
      new THREE.Vector2(2.9, 32.2), // shoulders
      new THREE.Vector2(1.05, 34.4) // neck base
    ];
    const gownMesh = new THREE.Mesh(new THREE.LatheGeometry(gownPts, 20), copperMat);
    gownMesh.scale.set(1.05, 1, 0.86);
    fig.add(gownMesh);

    // Diagonal Toga Sash Fold across chest & shoulder
    const sash = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.55, 8, 18), copperMat);
    sash.position.set(0.2, 26.5, 0.25);
    sash.rotation.set(Math.PI / 2.2, 0.45, 0);
    fig.add(sash);

    // Sculpted Neck & Head
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 2.2, 12), copperMat);
    neck.position.y = 35.2;
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.65, 16, 14), copperMat);
    head.scale.set(0.90, 1.15, 0.96);
    head.position.y = 37.5;

    // Facial Brow, Nose & Crown
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 6), copperMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 37.45, 1.55);

    const crownBand = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.22, 8, 16), copperMat);
    crownBand.rotation.x = Math.PI / 2 - 0.15;
    crownBand.position.set(0, 38.6, 0);
    fig.add(neck, head, nose, crownBand);

    // Iconic 7-Ray Crown Spikes
    for (let i = -3; i <= 3; i++) {
      const ang = i * 0.34;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 2.5, 6), copperMat);
      spike.position.set(Math.sin(ang) * 2.1, 39.7 + Math.cos(ang) * 0.6, Math.cos(ang) * 0.95);
      spike.rotation.z = -ang * 1.05;
      spike.rotation.x = 0.2;
      fig.add(spike);
    }

    // Left Arm Bent Holding Declaration Tablet
    const leftShoulder = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 10), copperMat);
    leftShoulder.position.set(-2.9, 31.6, 0);
    const leftUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.72, 6.4, 10), copperMat);
    leftUpper.position.set(-3.4, 28.4, 0.6);
    leftUpper.rotation.set(-0.35, 0, -0.15);
    const leftFore = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.56, 5.4, 10), copperMat);
    leftFore.position.set(-2.6, 26.8, 2.5);
    leftFore.rotation.set(0.95, 0, 0.3);

    const tablet = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.0, 0.65), copperMat);
    tablet.position.set(-1.9, 28.5, 2.6);
    tablet.rotation.set(-0.22, 0.35, 0.14);
    fig.add(leftShoulder, leftUpper, leftFore, tablet);

    // Raised Right Arm Holding Illuminated Golden Torch!
    const rightShoulder = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 10), copperMat);
    rightShoulder.position.set(2.9, 31.8, 0);
    const rightUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.76, 8.2, 10), copperMat);
    rightUpper.position.set(3.5, 35.8, 0.4);
    rightUpper.rotation.set(0.1, 0, -0.14);
    const rightFore = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.62, 8.8, 10), copperMat);
    rightFore.position.set(4.1, 43.2, 0.8);
    rightFore.rotation.set(0.08, 0, -0.06);

    const torchHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 4.2, 10), copperMat);
    torchHandle.position.set(4.3, 48.8, 0.9);
    const torchBalcony = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 0.85, 1.0, 12), copperMat);
    torchBalcony.position.set(4.3, 50.8, 0.9);
    const torchFlame = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.8, 10), goldMat);
    torchFlame.position.set(4.3, 52.6, 0.9);

    const torchLight = new THREE.PointLight(0xffb84d, 2.4, 95);
    torchLight.position.set(4.3, 53.5, 0.9);

    fig.add(rightShoulder, rightUpper, rightFore, torchHandle, torchBalcony, torchFlame, torchLight);
    grp.add(fig);

    grp.position.set(x, 0, z);
    this.scene.add(grp);
    this.colliders.push({ x, z, hw: 20, hd: 20 });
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

    this.nitroFlame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.25, 8), new THREE.MeshBasicMaterial({ color: 0xff9a3c }));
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
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 6.5), new THREE.MeshStandardMaterial({ color: 0x161c26, roughness: 0.4 }));
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 5.5), new THREE.MeshStandardMaterial({ color: 0x161c26 }));
    tail.position.z = -5.2;
    this.heliRotor = new THREE.Mesh(new THREE.BoxGeometry(11, 0.14, 0.45), new THREE.MeshBasicMaterial({ color: 0x94a3b8 }));
    this.heliRotor.position.y = 1.4;
    this.heliGroup.add(body, tail, this.heliRotor);
    this.scene.add(this.heliGroup);
  }

  _buildStashes() {
    const coords = [
      [-395, -385, 1500], [-450, -30, 2200], [-60, -240, 1800],
      [280, -190, 3500], [450, 238, 2800], [180, 280, 4000], [-240, 410, 3200],
      [-200, -312, 5000]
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

  _buildTrafficAndPolice() {
    const spawns = [
      { nodeIdx: 1, nextIdx: 2, cop: false, color: 0xd1d5db, spd: 18 },
      { nodeIdx: 7, nextIdx: 8, cop: false, color: 0xb45309, spd: 21 },
      { nodeIdx: 16, nextIdx: 18, cop: false, color: 0x334155, spd: 20 },
      { nodeIdx: 17, nextIdx: 19, cop: false, color: 0x7f1d1d, spd: 19 },
      { nodeIdx: 14, nextIdx: 15, cop: false, color: 0x1e3a5f, spd: 18 },
      { nodeIdx: 18, nextIdx: 21, cop: false, color: 0x9ca3af, spd: 20 },
      // 4 NYPD Cruisers, each carrying a real uniformed NYPD Officer who exits to arrest!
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

      const carObj = {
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
        lightBarR: built.lightBarR,
        driverOut: false
      };
      this.traffic.push(carObj);

      if (sp.cop) {
        const offRig = buildOfficerRig(idx);
        offRig.root.visible = false;
        this.scene.add(offRig.root);
        this.officers.push({
          id: `cruiser_off_${idx}`,
          rig: offRig,
          car: carObj,
          x: nA.x,
          z: nA.z,
          heading,
          hp: 100,
          downedTimer: 0,
          onFoot: false,
          shootCd: 0.8,
          isBeatCop: false
        });
      }
    });

    // 2 Live NYPD Sidewalk/Traffic Stop Beat Officers questioning NPCs!
    const beatSpots = [
      { x: 254, z: -210, heading: -Math.PI / 2 }, // Midtown stop
      { x: -406, z: -380, heading: Math.PI / 2 }  // Westbridge stop
    ];
    beatSpots.forEach((bs, i) => {
      const offRig = buildOfficerRig(i + 5);
      offRig.root.position.set(bs.x, 0, bs.z);
      offRig.root.rotation.y = bs.heading;
      this.scene.add(offRig.root);
      this.officers.push({
        id: `beat_off_${i}`,
        rig: offRig,
        car: null,
        homeX: bs.x,
        homeZ: bs.z,
        homeHeading: bs.heading,
        x: bs.x,
        z: bs.z,
        heading: bs.heading,
        hp: 100,
        downedTimer: 0,
        onFoot: true,
        shootCd: 0.9,
        isBeatCop: true
      });
    });
  }

  _buildNpcs() {
    const addNpc = (zone, x, z, behavior, homeHeading, seed) => {
      const rig = buildNpcRig({ zone, seed });
      rig.root.position.set(x, 0, z);
      rig.root.rotation.y = homeHeading;
      this.scene.add(rig.root);
      this.npcs.push({
        id: seed,
        zone,
        rig,
        homeX: x,
        homeZ: z,
        x,
        z,
        heading: homeHeading,
        behavior, // 'stroll' | 'phone' | 'chat' | 'sunbathe' | 'stopped_by_cop' | 'flee'
        baseBehavior: behavior,
        walkSpan: 14 + (seed % 5) * 4,
        walkAxis: seed % 2 === 0 ? 'x' : 'z',
        phase: seed * 1.15,
        hp: 100,
        downedTimer: 0,
        fleeTimer: 0
      });
    };

    let seed = 1;
    // 1. Beachgoers & Boardwalk Crowds (12 NPCs in swimwear/shorts, varied skin tones & hair)
    const bx = BEACH_BOUNDS.cx;
    const bz = BEACH_BOUNDS.cz;
    for (let i = 0; i < 12; i++) {
      const px = bx - 95 + i * 17;
      const pz = i % 3 === 0 ? (bz - 32) : (bz + (i % 2 === 0 ? -8 : 10));
      const beh = i % 3 === 0 ? 'stroll' : (i % 2 === 0 ? 'sunbathe' : 'phone');
      addNpc('beach', px, pz, beh, (i % 4) * 1.4, seed++);
    }

    // 2. Midtown & Financial District Business Crowds (14 NPCs)
    const citySpots = [
      [226, -300, 'stroll'], [254, -280, 'phone'], [226, -180, 'chat'], [254, -140, 'stroll'],
      [226, -60, 'stroll'], [254, 40, 'phone'], [226, 120, 'stroll'], [254, 210, 'chat'],
      [296, -240, 'stroll'], [324, -160, 'phone'], [296, 80, 'stroll'], [324, 180, 'stroll'],
      [188, 240, 'chat'], [252, 260, 'stroll']
    ];
    citySpots.forEach(([x, z, beh]) => addNpc('business', x, z, beh, seed * 0.7, seed++));

    // 3. Westbridge Old Town & Docks Pedestrians (14 NPCs)
    const westSpots = [
      [-434, -405, 'stroll'], [-406, -405, 'phone'], [-434, -365, 'chat'], [-406, -320, 'stroll'],
      [-370, -406, 'stroll'], [-310, -434, 'phone'], [-470, -434, 'stroll'], [-434, -120, 'stroll'],
      [-434, -25, 'chat'], [-406, 10, 'stroll'], [-310, -255, 'phone'], [-406, -225, 'stroll'],
      [-235, -255, 'stroll'], [-165, -255, 'phone']
    ];
    westSpots.forEach(([x, z, beh]) => addNpc('casual', x, z, beh, seed * 0.5, seed++));

    // 4. Two NPCs Actively Stopped & Questioned by NYPD Beat Officers!
    addNpc('business', 252.2, -210, 'stopped_by_cop', Math.PI / 2, seed++);
    addNpc('casual', -404.2, -380, 'stopped_by_cop', -Math.PI / 2, seed++);
  }

  _buildWaypointBeam() {
    const beamGeo = new THREE.CylinderGeometry(1.4, 1.4, 160, 12, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xe6c367, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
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

  // ==================== STORE INTERACTION & ROBBERY ====================
  buyFromActiveStore(action) {
    if (!this.activeStore) return null;
    if (action === 'armor') {
      this.armor = 100;
      return { cost: 450, msg: 'KEVLAR ARMOR REPLENISHED' };
    }
    if (action === 'heal') {
      this.health = 100;
      return { cost: 200, msg: 'HEALTH RESTORED' };
    }
    return null;
  }

  robActiveStore() {
    const st = this.activeStore;
    if (!st) return 0;
    if (st.robbedCooldown > 0) {
      this.callbacks.onToast(`${st.name.toUpperCase()} REGISTER EMPTY — COME BACK LATER`);
      return 0;
    }
    st.robbedCooldown = 90;
    st.clerkHandsUp = 16;
    const loot = Math.round(st.lootMin + Math.random() * (st.lootMax - st.lootMin));
    this._triggerWanted(2, `ARMED ROBBERY AT ${st.name.toUpperCase()}`);
    this._alertNearbyNpcsPanic(st.x, st.z, 35);
    return loot;
  }

  // ==================== ACTUAL COMBAT & GUN SYSTEM ====================
  triggerAttack() {
    if (this.inPrisonCustody || this.studioPreview || this.fireCooldown > 0) return;

    const weaponId = this.currentProfile?.weapon || 'unarmed';
    const wObj = WEAPONS_LIST.find((w) => w.id === weaponId) || WEAPONS_LIST[0];
    this.fireCooldown = wObj.fireRate;

    // Determine aim direction: camera look direction if armed on foot, or player/car forward
    let aimYaw = this.heading;
    if (!this.inVehicle && weaponId !== 'unarmed') {
      const camDir = new THREE.Vector3();
      this.camera.getWorldDirection(camDir);
      aimYaw = Math.atan2(camDir.x, camDir.z);
      this.heading = aimYaw;
    }

    if (weaponId === 'unarmed') {
      if (this.inVehicle) return;
      this.punchAnimTimer = 0.28;
      this._performMeleePunch(aimYaw, wObj.dmg);
      return;
    }

    // Firearm firing (on foot OR drive-by!)
    this.recoilAnimTimer = 0.14;
    const pellets = weaponId === 'shotgun' ? 5 : 1;
    const spread = weaponId === 'shotgun' ? 0.16 : weaponId === 'smg' ? 0.05 : 0.015;
    const origin = new THREE.Vector3(
      this.playerPos.x + Math.sin(aimYaw) * 0.85,
      this.inVehicle ? 1.18 : 1.38,
      this.playerPos.z + Math.cos(aimYaw) * 0.85
    );

    for (let i = 0; i < pellets; i++) {
      const shotYaw = aimYaw + (Math.random() - 0.5) * spread;
      const dir = new THREE.Vector3(Math.sin(shotYaw), (Math.random() - 0.5) * 0.02, Math.cos(shotYaw)).normalize();
      this._spawnBullet(origin, dir, wObj.dmg, false);
    }

    this._alertNearbyNpcsPanic(this.playerPos.x, this.playerPos.z, 42);

    // Intimidate store clerk if firing inside a store!
    if (this.activeStore && this.activeStore.robbedCooldown <= 0) {
      this.activeStore.clerkHandsUp = 16;
      const loot = this.robActiveStore();
      if (loot > 0) this.callbacks.onStashCollected(loot);
    } else if (this.wantedStars === 0) {
      // Check if an officer or multiple witnesses are close
      const nearCop = this.officers.some((o) => Math.hypot(o.x - this.playerPos.x, o.z - this.playerPos.z) < 65);
      if (nearCop) this._triggerWanted(1, 'DISCHARGING FIREARM');
    }
  }

  _performMeleePunch(aimYaw, dmg) {
    const fx = Math.sin(aimYaw);
    const fz = Math.cos(aimYaw);

    for (const npc of this.npcs) {
      if (npc.downedTimer > 0) continue;
      const dx = npc.x - this.playerPos.x;
      const dz = npc.z - this.playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d < 2.6 && (dx * fx + dz * fz) / (d || 1) > 0.25) {
        this._damageNpc(npc, dmg * 1.6, fx, fz);
        return;
      }
    }

    for (const off of this.officers) {
      if (!off.onFoot || off.downedTimer > 0) continue;
      const dx = off.x - this.playerPos.x;
      const dz = off.z - this.playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d < 2.6) {
        this._damageOfficer(off, dmg * 1.4, fx, fz);
        return;
      }
    }
  }

  _spawnBullet(origin, dir, dmg, isPoliceShot) {
    const tracerGeo = new THREE.BoxGeometry(0.06, 0.06, 1.35);
    const tracerMat = new THREE.MeshBasicMaterial({ color: isPoliceShot ? 0x60a5fa : 0xfde047 });
    const mesh = new THREE.Mesh(tracerGeo, tracerMat);
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(dir));
    this.scene.add(mesh);

    this.bullets.push({
      pos: origin.clone(),
      dir: dir.clone(),
      speed: isPoliceShot ? 85 : 135,
      dmg,
      life: 0.75,
      isPoliceShot,
      mesh
    });
  }

  _damageNpc(npc, dmg, dirX, dirZ) {
    npc.hp -= dmg;
    npc.x += dirX * 0.8;
    npc.z += dirZ * 0.8;
    npc.fleeTimer = 10;
    npc.behavior = 'flee';
    if (npc.hp <= 0) {
      npc.downedTimer = 18;
      npc.rig.root.rotation.x = -Math.PI / 2;
      npc.rig.root.position.y = 0.22;
      const drop = 45 + Math.floor(Math.random() * 110);
      this.callbacks.onStashCollected(drop);
      if (this.wantedStars < 2) this._triggerWanted(1, 'ASSAULT REPORTED');
    }
  }

  _damageOfficer(off, dmg, dirX, dirZ) {
    off.hp -= dmg;
    off.x += dirX * 0.6;
    off.z += dirZ * 0.6;
    this._triggerWanted(Math.min(5, Math.max(2, this.wantedStars + 1)), 'OFFICER ASSAULTED');
    if (off.hp <= 0) {
      off.downedTimer = 22;
      off.rig.root.rotation.x = -Math.PI / 2;
      off.rig.root.position.y = 0.22;
      this.callbacks.onToast('NYPD OFFICER DOWN — BACKUP DISPATCHED');
    }
  }

  _alertNearbyNpcsPanic(ox, oz, radius) {
    for (const npc of this.npcs) {
      if (npc.downedTimer > 0) continue;
      if (Math.hypot(npc.x - ox, npc.z - oz) < radius) {
        npc.behavior = 'flee';
        npc.fleeTimer = 8 + Math.random() * 5;
      }
    }
  }

  _updateBullets(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      const step = b.speed * dt;
      b.pos.addScaledVector(b.dir, step);
      b.mesh.position.copy(b.pos);

      let hit = false;

      // Building collision
      for (const c of this.colliders) {
        if (Math.abs(b.pos.x - c.x) < c.hw && Math.abs(b.pos.z - c.z) < c.hd && b.pos.y < 14) {
          hit = true;
          break;
        }
      }

      if (!hit && !b.isPoliceShot) {
        for (const npc of this.npcs) {
          if (npc.downedTimer > 0) continue;
          if (Math.hypot(b.pos.x - npc.x, b.pos.z - npc.z) < 0.75) {
            this._damageNpc(npc, b.dmg, b.dir.x, b.dir.z);
            hit = true;
            break;
          }
        }
      }

      if (!hit && !b.isPoliceShot) {
        for (const off of this.officers) {
          if (!off.onFoot || off.downedTimer > 0) continue;
          if (Math.hypot(b.pos.x - off.x, b.pos.z - off.z) < 0.8) {
            this._damageOfficer(off, b.dmg, b.dir.x, b.dir.z);
            hit = true;
            break;
          }
        }
      }

      if (!hit && b.isPoliceShot) {
        if (Math.hypot(b.pos.x - this.playerPos.x, b.pos.z - this.playerPos.z) < 0.9) {
          hit = true;
          if (this.armor > 0) this.armor = Math.max(0, this.armor - b.dmg * 0.7);
          else this.health = Math.max(10, this.health - b.dmg * 0.5);
        }
      }

      if (hit || b.life <= 0) {
        this.scene.remove(b.mesh);
        this.bullets.splice(i, 1);
      }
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
      if (this.studioManualTimer > 0) this.studioManualTimer -= dt;
      else this.studioYaw += dt * 0.35;
    } else {
      this._updateInmates(t);
      this._updateNpcs(dt, t);
      this._updateStores(dt, t);
      this._updateBullets(dt);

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
      activeStore: this.activeStore,
      district,
      wpDist: Math.round(wpDist),
      hasWaypoint: this.hasWaypoint,
      waypoint: this.waypoint,
      stashes: this.stashes,
      stores: this.stores,
      officers: this.officers,
      npcs: this.npcs,
      traffic: this.traffic,
      blocks: this.blocks,
      roads: this.roads
    });
  }

  _updateDayNightCycle(dt) {
    this.solarAngle = (this.solarAngle + dt * 0.03) % (Math.PI * 2);
    const sunY = Math.sin(this.solarAngle);
    const sunX = Math.cos(this.solarAngle) * 0.85;
    const sunDir = new THREE.Vector3(sunX, sunY, -0.52).normalize();
    this.skyUniforms.sunDir.value.copy(sunDir);
    this.sunLight.position.copy(sunDir).multiplyScalar(680);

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
      const k = THREE.MathUtils.clamp((sunY + 0.18) / 0.46, 0, 1);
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

  _updateStores(dt, t) {
    this.activeStore = null;
    for (const st of this.stores) {
      if (st.robbedCooldown > 0) st.robbedCooldown = Math.max(0, st.robbedCooldown - dt);
      if (st.clerkHandsUp > 0) {
        st.clerkHandsUp -= dt;
        st.clerkRig.armL.rotation.x = -2.6;
        st.clerkRig.armR.rotation.x = -2.6;
      } else {
        st.clerkRig.armL.rotation.x = Math.sin(t * 1.6 + st.x) * 0.08;
        st.clerkRig.armR.rotation.x = -0.25 + Math.cos(t * 1.8) * 0.1;
      }

      if (!this.inVehicle && Math.hypot(this.playerPos.x - st.x, this.playerPos.z - st.z) < 6.4) {
        this.activeStore = st;
      }
    }
  }

  _updateNpcs(dt, t) {
    for (const n of this.npcs) {
      if (n.downedTimer > 0) {
        n.downedTimer -= dt;
        if (n.downedTimer <= 0) {
          n.hp = 100;
          n.rig.root.rotation.x = 0;
          n.rig.root.position.y = 0;
          n.x = n.homeX;
          n.z = n.homeZ;
          n.behavior = n.baseBehavior;
        }
        continue;
      }

      const p = t + n.phase;
      if (n.behavior === 'flee') {
        n.fleeTimer -= dt;
        const dx = n.x - this.playerPos.x;
        const dz = n.z - this.playerPos.z;
        const len = Math.hypot(dx, dz) || 1;
        n.x += (dx / len) * 6.5 * dt;
        n.z += (dz / len) * 6.5 * dt;
        n.heading = Math.atan2(dx, dz);
        const step = Math.sin(p * 11) * 0.65;
        n.rig.legL.rotation.x = step;
        n.rig.legR.rotation.x = -step;
        n.rig.armL.rotation.x = -step;
        n.rig.armR.rotation.x = step;
        n.rig.phoneProp.visible = false;
        if (n.fleeTimer <= 0) n.behavior = n.baseBehavior;
      } else if (n.behavior === 'stroll') {
        const s = Math.sin(p * 0.35);
        const v = Math.cos(p * 0.35);
        if (n.walkAxis === 'x') {
          n.x = n.homeX + s * n.walkSpan;
          n.heading = v >= 0 ? Math.PI / 2 : -Math.PI / 2;
        } else {
          n.z = n.homeZ + s * n.walkSpan;
          n.heading = v >= 0 ? 0 : Math.PI;
        }
        const step = Math.sin(p * 5.2) * 0.42;
        n.rig.legL.rotation.x = step;
        n.rig.legR.rotation.x = -step;
        n.rig.armL.rotation.x = -step * 0.6;
        n.rig.armR.rotation.x = step * 0.6;
        n.rig.phoneProp.visible = false;
      } else if (n.behavior === 'phone') {
        n.rig.legL.rotation.x = 0;
        n.rig.legR.rotation.x = 0;
        n.rig.armL.rotation.x = 0.05;
        n.rig.armR.rotation.x = -1.05 + Math.sin(p * 2) * 0.05;
        n.rig.phoneProp.visible = true;
      } else if (n.behavior === 'stopped_by_cop') {
        // Hands raised politely during NYPD stop!
        n.rig.armL.rotation.x = -1.9 + Math.sin(p * 2) * 0.1;
        n.rig.armR.rotation.x = -1.9 - Math.sin(p * 2) * 0.1;
        n.rig.legL.rotation.x = 0;
        n.rig.legR.rotation.x = 0;
        n.rig.phoneProp.visible = false;
      } else {
        // Chatting / Sunbathing
        n.rig.armL.rotation.x = -0.35 + Math.sin(p * 3.1) * 0.25;
        n.rig.armR.rotation.x = -0.35 + Math.cos(p * 2.7) * 0.25;
        n.rig.legL.rotation.x = 0;
        n.rig.legR.rotation.x = 0;
        n.rig.phoneProp.visible = false;
      }

      n.rig.root.position.set(n.x, 0, n.z);
      n.rig.root.rotation.y = n.heading;
    }
  }

  _updateInmates(t) {
    for (const inm of this.inmates) {
      const p = t + inm.phase;
      if (inm.mode === 'cell') {
        inm.root.position.x = inm.homeX + Math.sin(p * 0.75) * 1.4;
        inm.root.rotation.y = Math.cos(p * 0.75) >= 0 ? Math.PI / 2 : -Math.PI / 2;
        const step = Math.sin(p * 4.5) * 0.35;
        inm.legL.rotation.x = step;
        inm.legR.rotation.x = -step;
        inm.armL.rotation.x = -step * 0.7;
        inm.armR.rotation.x = step * 0.7;
      } else {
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
    this.carPos.set(PRISON_BOUNDS.cx, 0, PRISON_BOUNDS.cz + PRISON_BOUNDS.d / 2 + 12);
    this.carHeading = 0;
    this.carGroup.position.copy(this.carPos);
    this.carGroup.rotation.y = this.carHeading;

    // Return cruiser officers back to cruisers
    for (const off of this.officers) {
      if (!off.isBeatCop) {
        off.onFoot = false;
        off.rig.root.visible = false;
        if (off.car) off.car.driverOut = false;
      }
    }

    this.playerPos.copy(this.prisonCellCenter);
    this.heading = 0;
    this.charRig.root.position.copy(this.playerPos);
    this.charRig.root.rotation.y = 0;
    this.callbacks.onToast('BUSTED BY NYPD — TRANSFERRED TO WESTBRIDGE CORRECTIONAL');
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
    if (this.prisonTimer <= 0) this._releaseFromPrison();
  }

  _updatePlayer(dt, t) {
    if (this.impactCooldown > 0) this.impactCooldown -= dt;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.punchAnimTimer > 0) this.punchAnimTimer -= dt;
    if (this.recoilAnimTimer > 0) this.recoilAnimTimer -= dt;

    if (this.input.attack && this.fireCooldown <= 0) {
      this.triggerAttack();
    }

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
        this.speed = joyMag * (this.input.nitro ? 14.5 : 10.2);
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

      if (accelInput > 0) this.speed += accelInput * (usingNitro ? 58 : 38) * dt;
      else if (accelInput < 0) this.speed += accelInput * 44 * dt;
      else {
        this.speed *= Math.pow(0.45, dt);
        if (Math.abs(this.speed) < 0.4) this.speed = 0;
      }
      this.speed = THREE.MathUtils.clamp(this.speed, -22, maxSpd);

      const steerFactor = Math.abs(this.speed) > 0.35 ? Math.max(0.42, Math.min(1, Math.abs(this.speed) / 10)) : 0;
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
      if (joyMag <= 0.1) this.speed = accelInput > 0 ? (this.input.nitro ? 14 : 9.5) : 0;
      const nx = this.playerPos.x + Math.sin(this.heading) * this.speed * dt;
      const nz = this.playerPos.z + Math.cos(this.heading) * this.speed * dt;
      this._applyPositionWithCollisions(nx, nz, false);

      this.charRig.root.position.copy(this.playerPos);
      this.charRig.root.rotation.y = this.heading;
      const swing = this.speed > 1 ? Math.sin(t * 10.5) * 0.55 : 0;
      this.charRig.leftLeg.rotation.x = swing;
      this.charRig.rightLeg.rotation.x = -swing;
      this.charRig.leftArm.rotation.x = -swing * 0.7;

      if (this.punchAnimTimer > 0) {
        this.charRig.rightArm.rotation.x = -1.65;
      } else if (this.recoilAnimTimer > 0) {
        this.charRig.rightArm.rotation.x = -1.45;
      } else {
        this.charRig.rightArm.rotation.x = this.charRig.hasWeapon ? -0.95 : swing * 0.7;
      }
    }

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

    const pad = isVehicle ? 1.5 : 0.45;
    for (const c of this.colliders) {
      const hw = c.hw + pad;
      const hd = c.hd + pad;
      if (Math.abs(x - c.x) < hw && Math.abs(z - c.z) < hd) {
        const dx = x - c.x;
        const dz = z - c.z;
        if (Math.abs(dx) / hw > Math.abs(dz) / hd) x = c.x + Math.sign(dx || 1) * hw;
        else z = c.z + Math.sign(dz || 1) * hd;
        this.speed *= 0.4;
      }
    }

    if (!isVehicle) {
      const dx = x - this.carPos.x;
      const dz = z - this.carPos.z;
      const dist = Math.hypot(dx, dz) || 0.01;
      if (dist < 2.2) {
        x = this.carPos.x + (dx / dist) * 2.2;
        z = this.carPos.z + (dz / dist) * 2.2;
      }
    }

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
                if (car.cop) this._triggerWanted(Math.min(5, this.wantedStars + 1), 'NYPD CRUISER RAMMED');
                else {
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
    if (!chaseTarget) return node.links[Math.floor(Math.random() * node.links.length)];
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
    this.heliGroup.position.set(320 + Math.cos(t * 0.28) * 180, 78 + Math.sin(t * 0.9) * 4, -40 + Math.sin(t * 0.28) * 180);
    this.heliGroup.rotation.y = -t * 0.28;
    this.heliRotor.rotation.y += dt * 26;

    let anyCopSeesPlayer = false;
    const flash = Math.floor(t * 6) % 2 === 0;

    // 1. Update Traffic & Cruisers (Cruisers stop when officer exits on foot!)
    for (const car of this.traffic) {
      if (!car.grp.visible) continue;
      const distToPlayer = Math.hypot(this.playerPos.x - car.x, this.playerPos.z - car.z);
      if (car.cop && this.wantedStars > 0 && distToPlayer < 115) {
        anyCopSeesPlayer = true;
      }

      if (car.cop && car.driverOut) {
        car.vx *= Math.pow(0.08, dt);
        car.vz *= Math.pow(0.08, dt);
      } else {
        const isActivePursuitCop = car.cop && this.wantedStars > 0;
        let goalX, goalZ;
        let desiredSpeed = car.baseSpeed;

        if (isActivePursuitCop && this.wantedState === 'sighted' && distToPlayer < 48) {
          goalX = this.playerPos.x;
          goalZ = this.playerPos.z;
          desiredSpeed = 24 + this.wantedStars * 4.5;
        } else {
          const tgtNode = ROAD_NODES[car.targetNode];
          if (Math.hypot(tgtNode.x - car.x, tgtNode.z - car.z) < 14) {
            const prev = car.fromNode;
            car.fromNode = car.targetNode;
            const navX = isActivePursuitCop ? (this.wantedState === 'sighted' ? this.playerPos.x : this.searchZone.x) : 0;
            const navZ = isActivePursuitCop ? (this.wantedState === 'sighted' ? this.playerPos.z : this.searchZone.z) : 0;
            car.targetNode = this._pickNextRoadNode(car.targetNode, navX, navZ, isActivePursuitCop);
            if (car.targetNode === prev && ROAD_NODES[car.fromNode].links.length > 1) {
              car.targetNode = ROAD_NODES[car.fromNode].links.find((l) => l !== prev) ?? car.targetNode;
            }
          }
          const nextNode = ROAD_NODES[car.targetNode];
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
        car.vx = THREE.MathUtils.lerp(car.vx, (dx / dist) * desiredSpeed, Math.min(1, dt * 3.2));
        car.vz = THREE.MathUtils.lerp(car.vz, (dz / dist) * desiredSpeed, Math.min(1, dt * 3.2));
      }

      car.x += car.vx * dt;
      car.z += car.vz * dt;

      for (const c of this.colliders) {
        const hw = c.hw + 1.6;
        const hd = c.hd + 1.6;
        if (Math.abs(car.x - c.x) < hw && Math.abs(car.z - c.z) < hd) {
          const cdx = car.x - c.x;
          const cdz = car.z - c.z;
          if (Math.abs(cdx) / hw > Math.abs(cdz) / hd) car.x = c.x + Math.sign(cdx || 1) * hw;
          else car.z = c.z + Math.sign(cdz || 1) * hd;
        }
      }

      const spd = Math.hypot(car.vx, car.vz);
      if (spd > 0.6) car.heading = Math.atan2(car.vx, car.vz);
      car.grp.position.set(car.x, 0, car.z);
      car.grp.rotation.y = car.heading;
      car.wheels.forEach((w) => { w.spinGroup.rotation.x += spd * dt * 1.1; });

      if (car.cop && car.lightBarL && car.lightBarR) {
        car.lightBarL.visible = this.wantedStars > 0 ? flash : true;
        car.lightBarR.visible = this.wantedStars > 0 ? !flash : true;
      }
    }

    // Separate overlapping traffic cars
    for (let i = 0; i < this.traffic.length; i++) {
      for (let j = i + 1; j < this.traffic.length; j++) {
        const a = this.traffic[i];
        const b = this.traffic[j];
        const dx = a.x - b.x;
        const dz = a.z - b.z;
        const d = Math.hypot(dx, dz);
        if (d < 4.5 && d > 0.001) {
          const push = (4.5 - d) * 0.5;
          a.x += (dx / d) * push; a.z += (dz / d) * push;
          b.x -= (dx / d) * push; b.z -= (dz / d) * push;
        }
      }
    }

    // 2. Update Real 3D NYPD Officers (Exit Cruisers, Pursue on Foot, Shoot & Physically Arrest!)
    let officerArrestingClose = false;
    for (const off of this.officers) {
      if (off.downedTimer > 0) {
        off.downedTimer -= dt;
        if (off.downedTimer <= 0) {
          off.hp = 100;
          off.rig.root.rotation.x = 0;
          off.rig.root.position.y = 0;
        }
        continue;
      }

      if (!off.isBeatCop && off.car) {
        const carDist = Math.hypot(this.playerPos.x - off.car.x, this.playerPos.z - off.car.z);
        if (this.wantedStars > 0 && !off.onFoot && carDist < 24 && (!this.inVehicle || Math.abs(this.speed) < 12)) {
          // Officer exits patrol car to apprehend suspect on foot!
          off.onFoot = true;
          off.car.driverOut = true;
          off.x = off.car.x - Math.cos(off.car.heading) * 2.1;
          off.z = off.car.z + Math.sin(off.car.heading) * 2.1;
          off.rig.root.visible = true;
          this.callbacks.onToast('NYPD OFFICER ON FOOT — EVADE OR BE BUSTED');
        } else if (off.onFoot && (this.wantedStars === 0 || Math.hypot(this.playerPos.x - off.x, this.playerPos.z - off.z) > 38)) {
          // Sprint back to cruiser if suspect sped off or wanted cleared
          const dxC = off.car.x - off.x;
          const dzC = off.car.z - off.z;
          const dC = Math.hypot(dxC, dzC);
          if (dC < 2.8) {
            off.onFoot = false;
            off.car.driverOut = false;
            off.rig.root.visible = false;
            continue;
          }
          off.x += (dxC / dC) * 8.5 * dt;
          off.z += (dzC / dC) * 8.5 * dt;
          off.heading = Math.atan2(dxC, dzC);
          const step = Math.sin(t * 9) * 0.5;
          off.rig.legL.rotation.x = step; off.rig.legR.rotation.x = -step;
          off.rig.armL.rotation.x = -step * 0.6; off.rig.armR.rotation.x = step * 0.6;
          off.rig.root.position.set(off.x, 0, off.z);
          off.rig.root.rotation.y = off.heading;
          continue;
        }
      }

      if (!off.onFoot) continue;

      const distP = Math.hypot(this.playerPos.x - off.x, this.playerPos.z - off.z);
      if (this.wantedStars > 0 && distP < 110) {
        anyCopSeesPlayer = true;
        const dx = this.playerPos.x - off.x;
        const dz = this.playerPos.z - off.z;
        off.heading = Math.atan2(dx, dz);

        if (distP > 3.2) {
          const moveSpd = 8.4;
          off.x += (dx / distP) * moveSpd * dt;
          off.z += (dz / distP) * moveSpd * dt;
          const step = Math.sin(t * 9.5) * 0.55;
          off.rig.legL.rotation.x = step; off.rig.legR.rotation.x = -step;
          off.rig.armL.rotation.x = -step * 0.6;
        } else {
          off.rig.legL.rotation.x = 0; off.rig.legR.rotation.x = 0;
        }
        // Aim sidearm at suspect!
        off.rig.armR.rotation.x = -1.45;

        // Fire warning/pursuit shots at 2+ stars
        if (this.wantedStars >= 2 && distP < 36) {
          off.shootCd -= dt;
          if (off.shootCd <= 0) {
            off.shootCd = 1.45;
            const oPos = new THREE.Vector3(off.x, 1.38, off.z);
            const oDir = new THREE.Vector3(dx, 0, dz).normalize();
            this._spawnBullet(oPos, oDir, 12, true);
          }
        }

        // Physical proximity arrest check!
        if (distP < 4.4 && (!this.inVehicle || Math.abs(this.speed) < 3.5)) {
          officerArrestingClose = true;
        }
      } else if (off.isBeatCop) {
        // Beat cop patrolling / questioning civilian NPC at stop
        off.x = THREE.MathUtils.lerp(off.x, off.homeX, dt * 2);
        off.z = THREE.MathUtils.lerp(off.z, off.homeZ, dt * 2);
        off.heading = off.homeHeading;
        off.rig.legL.rotation.x = 0; off.rig.legR.rotation.x = 0;
        off.rig.armL.rotation.x = -0.25 + Math.sin(t * 2) * 0.1;
        off.rig.armR.rotation.x = -0.45 + Math.cos(t * 2.4) * 0.12;
      }

      off.rig.root.position.set(off.x, 0, off.z);
      off.rig.root.rotation.y = off.heading;
    }

    // 3. GTA 6 Sighted vs Search Zone State Machine + Physical Arrest Timer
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

      if (officerArrestingClose) {
        this.bustedTimer += dt;
        if (this.bustedTimer >= 1.6) this._enterPrisonCustody();
      } else {
        this.bustedTimer = Math.max(0, this.bustedTimer - dt * 1.4);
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

    if (this.inVehicle && Math.abs(this.speed) > 6 && t - this.lastOrbitInputTime > 2.2) {
      this.cameraOrbitYaw = THREE.MathUtils.lerp(this.cameraOrbitYaw, 0, dt * 1.8);
    }

    const dist = this.inVehicle ? [10.8, 16.2, 6.8][this.camMode] : [4.2, 6.0, 2.7][this.camMode];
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
