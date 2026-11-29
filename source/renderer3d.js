// True 3D WebGL Renderer (Three.js r128) + Signal Box Mini-Map

import { TABLE_WIDTH, TABLE_HEIGHT } from './track.js';

const S = 0.1; // 1200x600 -> 120x60 Three.js units
const Z_SCALE = 0.18;

export function to3D(x, y, z = 0) {
  return new THREE.Vector3((x - TABLE_WIDTH / 2) * S, z * Z_SCALE, (y - TABLE_HEIGHT / 2) * S);
}

export const MINIMAP_BOUNDS = { x: -100, y: -90, w: 1400, h: 780 };

export class RailwayRenderer3D {
  constructor(canvas, minimapCanvas, network, trainMgr) {
    this.canvas = canvas;
    this.minimap = minimapCanvas;
    this.mctx = minimapCanvas.getContext('2d');
    this.network = network;
    this.trainMgr = trainMgr;
    this.routeManager = null;

    this.isDusk = false;
    this.selectedTrainIdx = 0;
    this.hoveredItem = null;

    // 3D Camera Spherical Coordinates
    this.camState = {
      mode: 'overview',
      theta: 0.35,
      phi: 0.72,
      distance: 114,
      target: new THREE.Vector3(0, 0, 0),
      targetTheta: 0.35,
      targetPhi: 0.72,
      targetDistance: 114,
      targetLook: new THREE.Vector3(0, 0, 0)
    };

    this.interactiveMeshes = [];
    this.turnoutIndicators = new Map();
    this.signalLights = new Map();
    this.vehicleGroups = new Map();
    this.particleMeshes = [];
    this.duskLights = [];
    this.cottageWindows = [];
    this.trainLights = [];
    this.treeFoliage = [];
    this.crossingGates = [];
    this.crossingBeacons = [];
    this.riverMesh = null;
    this.rainPoints = null;
    this.roadVehicles = [];
    this.chimneyPuffs = [];
    this.fireboxLights = [];
    this.headlightCones = [];
    this.leafMaterials = [];
    this.snowRoofMats = [];
    this.lampBulbMats = [];
    this.lampHalos = [];
    this.bufferLampMats = [];
    this.clockHands = null;
    this.simMinutes = 8 * 60;
    this.spotterPos = new THREE.Vector3(-18, 2.8, 12);
    this._prevCabAngle = null;
    this._lastSnowState = null;
    this.snowPoints = null;
    this.quality = 'high';
    this.tourTimer = 0;
    this.tourStep = 0;
    this.pipEnabled = false;
    this.pipCamera = new THREE.PerspectiveCamera(48, 1.6, 0.3, 300);
    this.atmosphere = 'daylight'; // 'morning' | 'daylight' | 'dusk' | 'rainy_night' | 'winter_snow'
    this.animTime = 0;

    this._initThree();
    this._buildEnvironment();
    this._buildTracksAndStructures();
    this._buildScenery();
    this._buildInteractiveMarkers();
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe3dcd0);
    this.scene.fog = new THREE.Fog(0xe3dcd0, 210, 420);

    this.camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.5, 500);
    this.raycaster = new THREE.Raycaster();

    // Lights
    this.hemiLight = new THREE.HemisphereLight(0xfff5e4, 0x3b3026, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.05);
    this.sunLight.position.set(45, 75, 40);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const d = 135;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);
  }

  _createGrassTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4e7c38';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4500; i++) {
      const r = Math.random();
      ctx.fillStyle = r < 0.35 ? '#3e682a' : r < 0.75 ? '#5b8d42' : '#6c9f4e';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 4);
    return tex;
  }

  _createSnowGrassTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d9e3eb';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4200; i++) {
      const r = Math.random();
      ctx.fillStyle = r < 0.2 ? '#b6c7d4' : r < 0.55 ? '#edf4fa' : '#ffffff';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 4);
    return tex;
  }

  _createBallastTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#65696e';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 2400; i++) {
      const r = Math.random();
      ctx.fillStyle = r < 0.3 ? '#4c4f54' : r < 0.65 ? '#7c8085' : '#8a8275';
      ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    return tex;
  }

  _createLampHaloTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, 'rgba(255, 230, 150, 0.95)');
    g.addColorStop(0.45, 'rgba(255, 195, 95, 0.42)');
    g.addColorStop(1, 'rgba(255, 175, 65, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  _createPlaqueTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 96;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3a2b14';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#e8c45a';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 84);
    ctx.fillStyle = '#f5d97e';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OO GAUGE • OAKWORTH CLUB', 256, 48);
    return new THREE.CanvasTexture(c);
  }

  _createWoodFloorTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#b88b5a';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? '#ae8050' : '#bc905f';
      ctx.fillRect(0, y, 256, 30);
      ctx.fillStyle = '#8a623a';
      ctx.fillRect(0, y + 30, 256, 2);
      const offset = (y / 32) % 2 === 0 ? 64 : 160;
      ctx.fillRect(offset, y, 2, 32);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 8);
    return tex;
  }

  _createCarpetTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#dfd6c5';
    ctx.fillRect(0, 0, 256, 256);
    // Modern geometric diamond/border rug pattern
    ctx.strokeStyle = '#9c8e7a';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 236, 236);
    ctx.strokeStyle = '#b56345';
    ctx.lineWidth = 3;
    for (let x = 32; x < 224; x += 48) {
      for (let y = 32; y < 224; y += 48) {
        ctx.beginPath();
        ctx.moveTo(x + 24, y);
        ctx.lineTo(x + 48, y + 24);
        ctx.lineTo(x + 24, y + 48);
        ctx.lineTo(x, y + 24);
        ctx.closePath();
        ctx.stroke();
      }
    }
    return new THREE.CanvasTexture(c);
  }

  _createWallpaperTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d6ddd2'; // Soft modern sage-cream
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#cad3c5';
    for (let x = 0; x < 128; x += 16) {
      ctx.fillRect(x, 0, 4, 128);
    }
    ctx.fillStyle = 'rgba(130, 148, 126, 0.28)';
    for (let x = 8; x < 128; x += 32) {
      for (let y = 16; y < 128; y += 32) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 4);
    return tex;
  }

  _buildChair(x, z, rotY, fabricHex) {
    const g = new THREE.Group();
    const legMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.7 });
    const fabMat = new THREE.MeshStandardMaterial({ color: fabricHex, roughness: 0.85 });

    // 4 Tapered Wooden Legs
    for (const [lx, lz] of [[-4.8, -4.5], [4.8, -4.5], [-4.8, 4.5], [4.8, 4.5]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.28, 4.2, 8), legMat);
      leg.position.set(lx, 2.1, lz);
      g.add(leg);
    }
    // Seat Cushion
    const seat = new THREE.Mesh(new THREE.BoxGeometry(11, 2.8, 10.5), fabMat);
    seat.position.set(0, 5.2, 0);
    seat.castShadow = true;
    seat.receiveShadow = true;
    g.add(seat);
    // Backrest
    const back = new THREE.Mesh(new THREE.BoxGeometry(11, 8.5, 2.6), fabMat);
    back.position.set(0, 9.5, -4.2);
    back.rotation.x = -0.12;
    back.castShadow = true;
    g.add(back);
    // Armrests
    for (const ax of [-5.2, 5.2]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 4.5, 10.2), fabMat);
      arm.position.set(ax, 7.2, -0.2);
      arm.castShadow = true;
      g.add(arm);
    }
    g.position.set(x, -28, z);
    g.rotation.y = rotY;
    this.scene.add(g);
  }

  _buildEnvironment() {
    // 1. Modern Oak Hardwood Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(250, 190),
      new THREE.MeshStandardMaterial({ map: this._createWoodFloorTexture(), roughness: 0.65 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -28;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // 2. Woven Modern Area Rug / Carpet underneath the layout
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(184, 0.25, 116),
      new THREE.MeshStandardMaterial({ map: this._createCarpetTexture(), roughness: 0.95 })
    );
    rug.position.set(0, -27.85, 0);
    rug.receiveShadow = true;
    this.scene.add(rug);

    // 3. Living Room Wallpapered Walls & White Skirting Boards
    const wallMat = new THREE.MeshStandardMaterial({ map: this._createWallpaperTexture(), roughness: 0.9 });
    const skirtMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.5 });
    const wallSpecs = [
      { w: 250, h: 82, x: 0, z: -95, ry: 0 },          // North Wall
      { w: 250, h: 82, x: 0, z: 95, ry: Math.PI },     // South Wall
      { w: 190, h: 82, x: -125, z: 0, ry: Math.PI / 2 }, // West Wall
      { w: 190, h: 82, x: 125, z: 0, ry: -Math.PI / 2 }  // East Wall
    ];
    for (const ws of wallSpecs) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(ws.w, ws.h), wallMat);
      wall.position.set(ws.x, 13, ws.z);
      wall.rotation.y = ws.ry;
      wall.receiveShadow = true;
      this.scene.add(wall);

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(ws.w, 2.8, 0.6), skirtMat);
      skirt.position.set(ws.x, -26.6, ws.z);
      skirt.rotation.y = ws.ry;
      this.scene.add(skirt);
    }

    // 4. Large Picture Window & Linen Curtains (North Wall)
    this.windowGlassMat = new THREE.MeshBasicMaterial({ color: 0xaed4f2 });
    const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(46, 28), this.windowGlassMat);
    winGlass.position.set(0, 14, -94.4);
    this.scene.add(winGlass);

    // Window Frame & Mullions
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xf6f4ef });
    for (const [fx, fy, fw, fh] of [
      [0, 28.4, 48, 1.2], [0, -0.4, 48, 1.4], [-23.4, 14, 1.2, 28.8], [23.4, 14, 1.2, 28.8], [0, 14, 0.8, 28]
    ]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.9), frameMat);
      bar.position.set(fx, fy, -94.2);
      this.scene.add(bar);
    }
    const curtainMat = new THREE.MeshStandardMaterial({ color: 0xded7c8, roughness: 0.9 });
    for (const cx of [-28, 28]) {
      const curt = new THREE.Mesh(new THREE.BoxGeometry(7.5, 58, 1.6), curtainMat);
      curt.position.set(cx, 2, -93.6);
      curt.castShadow = true;
      this.scene.add(curt);
    }

    // 5. Framed Wall Art (West & East Walls)
    const artFrameMat = new THREE.MeshStandardMaterial({ color: 0x3a2c20 });
    const artCanvasMat = new THREE.MeshStandardMaterial({ color: 0xd99b52 });
    for (const [ax, ary] of [[-124.2, Math.PI / 2], [124.2, -Math.PI / 2]]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(18, 13, 0.6), artFrameMat);
      f.position.set(ax, 12, 0);
      f.rotation.y = ary;
      this.scene.add(f);
      const c = new THREE.Mesh(new THREE.BoxGeometry(15.5, 10.5, 0.7), artCanvasMat);
      c.position.set(ax, 12, 0);
      c.rotation.y = ary;
      this.scene.add(c);
    }

    // 6. Modern 3-Seater Sofa (South side facing table) & 2 Accent Armchairs
    const sofaGroup = new THREE.Group();
    const sofaFab = new THREE.MeshStandardMaterial({ color: 0x3b5266, roughness: 0.85 });
    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(36, 4.2, 13), sofaFab);
    sofaBase.position.set(0, 4.5, 0);
    sofaBase.castShadow = true;
    sofaGroup.add(sofaBase);
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(36, 9, 3), sofaFab);
    sofaBack.position.set(0, 9.5, 5.2);
    sofaBack.castShadow = true;
    sofaGroup.add(sofaBack);
    for (const sx of [-17, 17]) {
      const sArm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 6.2, 13), sofaFab);
      sArm.position.set(sx, 7.2, 0);
      sofaGroup.add(sArm);
    }
    sofaGroup.position.set(0, -28, 68);
    this.scene.add(sofaGroup);

    this._buildChair(-92, 14, Math.PI * 0.45, 0xc78938); // Mustard Armchair (West)
    this._buildChair(92, -12, -Math.PI * 0.55, 0xb55945); // Terracotta Armchair (East)

    // 7. Modern Bookshelf (West Wall)
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x5c432c, roughness: 0.7 });
    const bk = new THREE.Mesh(new THREE.BoxGeometry(7, 26, 22), shelfMat);
    bk.position.set(-119, -15, -34);
    bk.castShadow = true;
    this.scene.add(bk);
    const bookColors = [0xb83b35, 0x35698c, 0xd4a63f, 0x4b7a52, 0xe8dfd1];
    for (let i = 0; i < 10; i++) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(4, 3.6, 1.4),
        new THREE.MeshStandardMaterial({ color: bookColors[i % bookColors.length] })
      );
      book.position.set(-116.5, -18 + (i % 3) * 6, -40 + i * 1.5);
      this.scene.add(book);
    }

    // 8. Modern Floor Lamp (South-East corner, glows in Dusk mode)
    const lampPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.5, 28, 8),
      new THREE.MeshStandardMaterial({ color: 0x2b2d30, metalness: 0.6 })
    );
    lampPole.position.set(92, -14, 42);
    this.scene.add(lampPole);
    this.roomLampShadeMat = new THREE.MeshBasicMaterial({ color: 0xf5ebd6 });
    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.2, 4.8, 14, 1, true), this.roomLampShadeMat);
    lampShade.position.set(92, 1.5, 42);
    this.scene.add(lampShade);
    this.roomLampLight = new THREE.PointLight(0xffcb80, 0.35, 160);
    this.roomLampLight.position.set(92, 0, 42);
    this.scene.add(this.roomLampLight);

    // 9. Indoor Potted Plant (North-West corner)
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 2.4, 5.5, 12),
      new THREE.MeshStandardMaterial({ color: 0xe8e2d5, roughness: 0.5 })
    );
    pot.position.set(-96, -25.2, -62);
    this.scene.add(pot);
    const plantMat = new THREE.MeshStandardMaterial({ color: 0x2f6932, roughness: 0.8 });
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), plantMat);
      const a = (i / 5) * Math.PI * 2;
      leaf.position.set(-96 + Math.cos(a) * 2.2, -20 + (i % 2) * 2, -62 + Math.sin(a) * 2.2);
      this.scene.add(leaf);
    }

    // Expanded Grand Club Plywood Baseboard Rim (148 x 84)
    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(152, 2.2, 88),
      new THREE.MeshStandardMaterial({ color: 0x704c2c, roughness: 0.75 })
    );
    rim.position.y = -1.15;
    rim.castShadow = true;
    rim.receiveShadow = true;
    this.scene.add(rim);

    // Table Legs
    const legGeo = new THREE.BoxGeometry(2.5, 26, 2.5);
    const legMat = new THREE.MeshLambertMaterial({ color: 0x4a321d });
    [[-71, -39], [71, -39], [-71, 39], [71, 39]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(lx, -15, lz);
      leg.castShadow = true;
      this.scene.add(leg);
    });

    // Brass Corner Brackets
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.7, roughness: 0.3 });
    [[-75, -43], [75, -43], [-75, 43], [75, 43]].forEach(([bx, bz]) => {
      const br = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.3, 2.2), brassMat);
      br.position.set(bx, -1.1, bz);
      this.scene.add(br);
    });

    // Brass Club Plaque on Front Baseboard Fascia
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(14, 1.35, 0.22),
      [
        brassMat, brassMat, brassMat, brassMat,
        new THREE.MeshStandardMaterial({ map: this._createPlaqueTexture(), metalness: 0.45, roughness: 0.35 }),
        brassMat
      ]
    );
    plaque.position.set(0, -1.12, 44.08);
    this.scene.add(plaque);

    // Flock-Green Grass Mat (swaps to snow texture in Winter Snow mode)
    this.grassTex = this._createGrassTexture();
    this.snowGrassTex = this._createSnowGrassTexture();
    this.grassMat = new THREE.MeshStandardMaterial({ map: this.grassTex, roughness: 0.92 });
    const grass = new THREE.Mesh(new THREE.BoxGeometry(148, 0.2, 84), this.grassMat);
    grass.position.y = -0.05;
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Goods Yard Concrete Pad
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(32.5, 0.12, 14.8),
      new THREE.MeshStandardMaterial({ color: 0x7b7870, roughness: 0.85 })
    );
    pad.position.set(14.8, 0.05, 6.9);
    pad.receiveShadow = true;
    this.scene.add(pad);

    // Village Roadway (inside East loop, clear of all tracks)
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x46484c, roughness: 0.9 });
    const road1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 13.5), roadMat);
    road1.position.set(40.5, 0.04, 0);
    road1.receiveShadow = true;
    this.scene.add(road1);
  }

  _buildTracksAndStructures() {
    const ballastMat = new THREE.MeshStandardMaterial({ map: this._createBallastTexture(), roughness: 0.94 });
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x33261d, roughness: 0.85 });
    const sleeperGeo = new THREE.BoxGeometry(1.18, 0.06, 0.22);
    const railMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, metalness: 0.85, roughness: 0.18 });

    for (const seg of this.network.segments.values()) {
      if (seg.isTurntableBridge) continue;

      const pts = seg.samples;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const pA = to3D(a.x, a.y, a.z);
        const pB = to3D(b.x, b.y, b.z);
        const mid = pA.clone().add(pB).multiplyScalar(0.5);
        const len = pA.distanceTo(pB);
        if (len < 0.001) continue;

        const dir = pB.clone().sub(pA).normalize();
        const yaw = Math.atan2(dir.x, dir.z);

        // Ballast Bed
        const bal = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, len + 0.12), ballastMat);
        bal.position.copy(mid);
        bal.position.y += 0.06;
        bal.rotation.y = yaw;
        bal.receiveShadow = true;
        this.scene.add(bal);

        // Twin Nickel-Silver Rails
        const nx = Math.cos(yaw) * 0.34;
        const nz = -Math.sin(yaw) * 0.34;
        for (const sign of [-1, 1]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, len + 0.08), railMat);
          rail.position.set(mid.x + nx * sign, mid.y + 0.22, mid.z + nz * sign);
          rail.rotation.y = yaw;
          this.scene.add(rail);
        }
      }

      // Denser Sleepers every 0.45 world units
      for (let s = 2.5; s < seg.length; s += 4.5) {
        const p = seg.sampleAtDistance(s);
        const pos = to3D(p.x, p.y, p.z);
        const slp = new THREE.Mesh(sleeperGeo, sleeperMat);
        slp.position.set(pos.x, pos.y + 0.15, pos.z);
        slp.rotation.y = Math.atan2(Math.cos(p.angle), Math.sin(p.angle));
        this.scene.add(slp);
      }
    }

    // 5-Arch Stone Viaduct
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8f8473, roughness: 0.9 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(30.5, 0.6, 2.2), stoneMat);
    deck.position.set(-4.2, 3.65, -8.8);
    deck.castShadow = true;
    deck.receiveShadow = true;
    this.scene.add(deck);

    for (let i = 0; i <= 5; i++) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.8, 2.1), stoneMat);
      pier.position.set(-19 + i * 5.9, 1.85, -8.8);
      pier.castShadow = true;
      pier.receiveShadow = true;
      this.scene.add(pier);
    }

    // Graduated Incline Piers & Ramp Support Deck under via_climb_w and via_desc_e
    const inclinePierMat = new THREE.MeshStandardMaterial({ color: 0x9b9080, roughness: 0.88 });
    const rampDeckMat = new THREE.MeshStandardMaterial({ color: 0x7c7365, roughness: 0.9 });
    for (const segId of ['via_climb_w', 'via_desc_e']) {
      const incSeg = this.network.segments.get(segId);
      if (!incSeg) continue;

      // Continuous sloped concrete/stone under-deck cradling the elevated ballast
      const pts = incSeg.samples;
      for (let i = 0; i < pts.length - 1; i++) {
        const pA = to3D(pts[i].x, pts[i].y, pts[i].z);
        const pB = to3D(pts[i + 1].x, pts[i + 1].y, pts[i + 1].z);
        const mid = pA.clone().add(pB).multiplyScalar(0.5);
        if (mid.y < 0.22) continue;

        const dx = pB.x - pA.x;
        const dy = pB.y - pA.y;
        const dz = pB.z - pA.z;
        const fullLen = Math.hypot(dx, dy, dz);
        const horizLen = Math.hypot(dx, dz);
        if (fullLen < 0.001) continue;

        const yaw = Math.atan2(dx, dz);
        const pitch = Math.atan2(dy, horizLen);
        const deckGrp = new THREE.Group();
        deckGrp.position.copy(mid);
        deckGrp.rotation.order = 'YXZ';
        deckGrp.rotation.y = yaw;
        deckGrp.rotation.x = -pitch;

        const underDeck = new THREE.Mesh(
          new THREE.BoxGeometry(1.62, 0.24, fullLen + 0.14),
          rampDeckMat
        );
        underDeck.position.set(0, -0.1, 0);
        underDeck.castShadow = true;
        underDeck.receiveShadow = true;
        deckGrp.add(underDeck);
        this.scene.add(deckGrp);
      }

      // Graduated stone piers spaced along the incline down to the baseboard
      for (let s = 14; s < incSeg.length - 8; s += 16) {
        const p = incSeg.sampleAtDistance(s);
        const pos = to3D(p.x, p.y, p.z);
        if (pos.y < 0.32) continue;

        const pierH = Math.max(0.2, pos.y - 0.12);
        const pierGrp = new THREE.Group();
        pierGrp.position.set(pos.x, 0, pos.z);
        pierGrp.rotation.y = Math.atan2(Math.cos(p.angle), Math.sin(p.angle));

        const shaft = new THREE.Mesh(
          new THREE.BoxGeometry(1.48, pierH, 0.72),
          inclinePierMat
        );
        shaft.position.y = pierH / 2;
        shaft.castShadow = true;
        shaft.receiveShadow = true;
        pierGrp.add(shaft);

        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(1.74, 0.18, 0.92),
          stoneMat
        );
        cap.position.y = pierH - 0.06;
        cap.castShadow = true;
        cap.receiveShadow = true;
        pierGrp.add(cap);

        const footing = new THREE.Mesh(
          new THREE.BoxGeometry(1.72, 0.14, 0.94),
          stoneMat
        );
        footing.position.y = 0.07;
        footing.castShadow = true;
        footing.receiveShadow = true;
        pierGrp.add(footing);

        this.scene.add(pierGrp);
      }
    }

    // Hillside Tunnel with Open Bore Cutout & Stone Portals (X: 10.5..19.0, Z: -8.8)
    const hillShape = new THREE.Shape();
    hillShape.moveTo(-5.4, 0);
    hillShape.quadraticCurveTo(-4.4, 5.2, 0, 7.0);
    hillShape.quadraticCurveTo(4.4, 5.2, 5.4, 0);
    hillShape.closePath();

    const boreHole = new THREE.Path();
    boreHole.moveTo(-1.15, 0);
    boreHole.lineTo(-1.15, 4.85);
    boreHole.quadraticCurveTo(0, 5.65, 1.15, 4.85);
    boreHole.lineTo(1.15, 0);
    boreHole.closePath();
    hillShape.holes.push(boreHole);

    const hillGeo = new THREE.ExtrudeGeometry(hillShape, { depth: 8.5, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.3, bevelSegments: 2 });
    hillGeo.translate(0, 0, -4.25);
    const hill = new THREE.Mesh(
      hillGeo,
      new THREE.MeshStandardMaterial({ color: 0x456b2e, roughness: 0.95 })
    );
    hill.rotation.y = Math.PI / 2;
    hill.position.set(14.75, 0, -8.8);
    hill.castShadow = true;
    hill.receiveShadow = true;
    this.scene.add(hill);

    // Stone Tunnel Portals at West (X=10.5) & East (X=19.0) mouths
    const portalMat = new THREE.MeshStandardMaterial({ color: 0x7a7062, roughness: 0.85 });
    for (const [px, py] of [[10.5, 3.96], [19.0, 3.24]]) {
      for (const side of [-1.25, 1.25]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.65, py + 1.8, 0.65), portalMat);
        pier.position.set(px, (py + 1.8) / 2, -8.8 + side);
        pier.castShadow = true;
        this.scene.add(pier);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.75, 3.2), portalMat);
      lintel.position.set(px, py + 1.95, -8.8);
      lintel.castShadow = true;
      this.scene.add(lintel);
    }

    // 3D Rotating Turntable
    const tt = this.network.turntable;
    const ttPos = to3D(tt.cx, tt.cy, 0);
    const pit = new THREE.Mesh(
      new THREE.CylinderGeometry(4.3, 4.3, 0.15, 28),
      new THREE.MeshStandardMaterial({ color: 0x262320, roughness: 0.9 })
    );
    pit.position.set(ttPos.x, 0.04, ttPos.z);
    this.scene.add(pit);

    this.turntableGroup = new THREE.Group();
    this.turntableGroup.position.set(ttPos.x, 0.18, ttPos.z);
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 0.22, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x5e4a38, roughness: 0.8 })
    );
    bridge.castShadow = true;
    this.turntableGroup.add(bridge);
    for (const rz of [-0.34, 0.34]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.12, 0.08), railMat);
      r.position.set(0, 0.15, rz);
      this.turntableGroup.add(r);
    }
    this.scene.add(this.turntableGroup);

    // Clickable Turntable Hitbox
    const ttHit = new THREE.Mesh(
      new THREE.CylinderGeometry(4.4, 4.4, 0.8, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    ttHit.position.set(ttPos.x, 0.4, ttPos.z);
    ttHit.userData = { type: 'turntable', id: 'tt', label: 'Turntable (Click to Rotate)' };
    this.scene.add(ttHit);
    this.interactiveMeshes.push(ttHit);

    // Buffer Stops with Red Indicator Lamps
    const bufLampGeo = new THREE.SphereGeometry(0.11, 6, 6);
    for (const node of this.network.nodes.values()) {
      if (!node.isBuffer) continue;
      const p = to3D(node.x, node.y, node.z);
      const buf = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.65, 1.3),
        new THREE.MeshStandardMaterial({ color: 0xc92a24 })
      );
      buf.position.set(p.x, p.y + 0.4, p.z);
      buf.castShadow = true;
      this.scene.add(buf);

      const bLampMat = new THREE.MeshBasicMaterial({ color: 0x6b1e1a });
      const bLamp = new THREE.Mesh(bufLampGeo, bLampMat);
      bLamp.position.set(p.x, p.y + 0.8, p.z);
      this.scene.add(bLamp);
      this.bufferLampMats.push(bLampMat);
    }
  }

  _buildScenery() {
    // 1. Main Central Station Platforms
    // P1 sits between the Outer loop (Z=-21.8) and Circuit 3 (Z=-25.2). Keep it
    // inside that 3.4-unit corridor so the platform never overhangs either
    // track; the old 2.2-deep slab reached Z=-25.3 and clipped C3.
    const platMat = new THREE.MeshStandardMaterial({ color: 0x999284, roughness: 0.85 });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(36, 0.55, 1.4), platMat);
    p1.position.set(0, 0.28, -23.5);
    p1.receiveShadow = true;
    this.scene.add(p1);

    const p2 = new THREE.Mesh(new THREE.BoxGeometry(23, 0.55, 1.4), platMat);
    p2.position.set(0, 0.28, -16.6);
    p2.receiveShadow = true;
    this.scene.add(p2);

    // Station Building & Canopy. The building sits in the narrow corridor
    // between Circuit 3 (Z=-25.2) and Circuit 4 (Z=-28.6); its 1.6-unit depth
    // and 1.7-unit roof keep it clear of both ballast shoulders.
    const stBldg = new THREE.Mesh(
      new THREE.BoxGeometry(15, 2.2, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x8f4739, roughness: 0.8 })
    );
    stBldg.position.set(-0.4, 1.35, -26.9);
    stBldg.castShadow = true;
    this.scene.add(stBldg);

    const roofShape = new THREE.Shape();
    roofShape.moveTo(-0.85, 0);
    roofShape.lineTo(0.85, 0);
    roofShape.lineTo(0, 1.0);
    roofShape.closePath();
    const stRoofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 15.6, bevelEnabled: false });
    stRoofGeo.center();
    const stRoofMat = new THREE.MeshStandardMaterial({ color: 0x3e4247, roughness: 0.8 });
    this.snowRoofMats.push({ mat: stRoofMat, baseHex: 0x3e4247 });
    const stRoof = new THREE.Mesh(stRoofGeo, stRoofMat);
    stRoof.rotation.y = Math.PI / 2;
    stRoof.position.set(-0.4, 2.45 + 0.5, -26.9);
    stRoof.castShadow = true;
    this.scene.add(stRoof);

    const canopyRoofMat = new THREE.MeshStandardMaterial({ color: 0xdad2c0, roughness: 0.6 });
    this.snowRoofMats.push({ mat: canopyRoofMat, baseHex: 0xdad2c0 });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.14, 1.5), canopyRoofMat);
    canopy.position.set(-0.2, 2.05, -23.5);
    canopy.castShadow = true;
    this.scene.add(canopy);

    // Animated Oakworth Station Clock (mounted on the building's south face,
    // clear of the Circuit 3 ballast shoulder)
    const clockGrp = new THREE.Group();
    clockGrp.position.set(0, 2.15, -26.06);
    const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.14, 16), new THREE.MeshStandardMaterial({ color: 0x222528 }));
    clockRim.rotation.x = Math.PI / 2;
    clockGrp.add(clockRim);
    const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 16), new THREE.MeshBasicMaterial({ color: 0xf9f5e8 }));
    clockFace.rotation.x = Math.PI / 2;
    clockGrp.add(clockFace);
    const handMat = new THREE.MeshBasicMaterial({ color: 0x16181a });
    const hourPivot = new THREE.Group();
    hourPivot.position.z = 0.09;
    const hourBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.02), handMat);
    hourBar.position.y = 0.09;
    hourPivot.add(hourBar);
    clockGrp.add(hourPivot);
    const minPivot = new THREE.Group();
    minPivot.position.z = 0.1;
    const minBar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.3, 0.02), handMat);
    minBar.position.y = 0.13;
    minPivot.add(minBar);
    clockGrp.add(minPivot);
    this.scene.add(clockGrp);
    this.clockHands = { hour: hourPivot, minute: minPivot };

    // Lattice Footbridge (standing on Platform 1 and Platform 2/3 Island)
    const fb = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.4, 8.4),
      new THREE.MeshStandardMaterial({ color: 0xc2b8a3, roughness: 0.7 })
    );
    fb.position.set(-8.5, 2.8, -20.4);
    fb.castShadow = true;
    this.scene.add(fb);
    for (const fz of [-23.5, -16.6]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.8, 0.6), new THREE.MeshStandardMaterial({ color: 0x857d70 }));
      leg.position.set(-8.5, 1.4, fz);
      this.scene.add(leg);
    }

    // 2. Brick Engine Shed (open-front facing turntable, clear of West curve) & Water Tower
    const shedBrickMat = new THREE.MeshStandardMaterial({ color: 0x783b30, roughness: 0.85 });
    const shedBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.5, 7.2), shedBrickMat);
    shedBack.position.set(-44.6, 1.25, 4.0);
    shedBack.castShadow = true;
    this.scene.add(shedBack);

    for (const sz of [0.55, 7.45]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.5, 0.35), shedBrickMat);
      sideWall.position.set(-41.6, 1.25, sz);
      sideWall.castShadow = true;
      this.scene.add(sideWall);
    }

    const shedRoofMat = new THREE.MeshStandardMaterial({ color: 0x3a3e42, roughness: 0.8 });
    this.snowRoofMats.push({ mat: shedRoofMat, baseHex: 0x3a3e42 });
    const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.35, 7.6), shedRoofMat);
    shedRoof.position.set(-41.6, 2.65, 4.0);
    shedRoof.castShadow = true;
    this.scene.add(shedRoof);

    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 3.2, 14),
      new THREE.MeshStandardMaterial({ color: 0x454a52, roughness: 0.7 })
    );
    tower.position.set(-34.5, 1.6, -1.6);
    tower.castShadow = true;
    tower.userData = { type: 'refill', kind: 'water', label: 'Water Crane (Click to Refill Water)' };
    this.scene.add(tower);
    this.interactiveMeshes.push(tower);

    // Interactive Coal Stage / Loader near Goods Shed
    const coalTower = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 2.8, 2.1),
      new THREE.MeshStandardMaterial({ color: 0x3b3836, roughness: 0.9 })
    );
    coalTower.position.set(29.2, 1.4, -2.0);
    coalTower.castShadow = true;
    coalTower.userData = { type: 'refill', kind: 'coal', label: 'Coal Loader (Click to Refill Coal)' };
    this.scene.add(coalTower);
    this.interactiveMeshes.push(coalTower);

    const coalHeap = new THREE.Mesh(
      new THREE.ConeGeometry(1.1, 0.9, 7),
      new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.95 })
    );
    coalHeap.position.set(29.2, 3.1, -2.0);
    this.scene.add(coalHeap);

    // 3. Goods Shed
    const gshed = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 2.2, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x68736c, roughness: 0.8 })
    );
    gshed.position.set(23.1, 1.1, -2.0);
    gshed.castShadow = true;
    this.scene.add(gshed);

    // 4. Village High Street Cottages & Red Phone Box (inside East loop, clear of tracks)
    const cottages = [
      { x: 36.2, z: -3.8, w: 3.2, d: 2.5, h: 2.0, wall: 0xe8dec8, roof: 0x8f3d2e },
      { x: 36.2, z: 2.8, w: 3.4, d: 2.6, h: 2.2, wall: 0xd9c8a9, roof: 0x4a4e54 },
      { x: 44.8, z: -3.4, w: 3.4, d: 2.8, h: 2.3, wall: 0xe6d8be, roof: 0x7a3328 },
      { x: 44.8, z: 3.0, w: 3.4, d: 2.8, h: 2.4, wall: 0xc96f4b, roof: 0x3d4147 }
    ];
    for (const c of cottages) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(c.w, c.h, c.d),
        new THREE.MeshStandardMaterial({ color: c.wall, roughness: 0.85 })
      );
      box.position.set(c.x, c.h / 2, c.z);
      box.castShadow = true;
      this.scene.add(box);

      const roofMat = new THREE.MeshStandardMaterial({ color: c.roof, roughness: 0.8 });
      this.snowRoofMats.push({ mat: roofMat, baseHex: c.roof });
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(c.w, c.d) * 0.78, 1.3, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.set(c.x, c.h + 0.65, c.z);
      roof.castShadow = true;
      this.scene.add(roof);

      const winMat = new THREE.MeshBasicMaterial({ color: 0x2a2f36 });
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, c.d + 0.06), winMat);
      win.position.set(c.x, c.h * 0.45, c.z);
      this.scene.add(win);
      this.cottageWindows.push(winMat);
    }

    // Red K6 Telephone Box
    const phoneBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 1.45, 0.65),
      new THREE.MeshStandardMaterial({ color: 0xc4211d })
    );
    phoneBox.position.set(38.9, 0.72, -0.4);
    phoneBox.castShadow = true;
    this.scene.add(phoneBox);

    // 4B. THREE NEW STATIONS (South Central on C3, North Parkway on C4, Southgate on C5)
    // All platforms and buildings are strictly clear of every track (>= 0.6 units clearance)
    const newPlatMat = new THREE.MeshStandardMaterial({ color: 0xbcb6aa, roughness: 0.85 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x2d4a3a, roughness: 0.75 });
    this.snowRoofMats.push({ mat: canopyMat, baseHex: 0x2d4a3a });
    const shelterGlassMat = new THREE.MeshStandardMaterial({ color: 0xd8e8f0, roughness: 0.3, metalness: 0.1 });

    // Station 2: South Central (Island platform between Outer Z=21.8 and C3 Z=25.2 -> centered Z=23.5)
    const scPlat = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.42, 1.12), newPlatMat);
    scPlat.position.set(0, 0.21, 23.5);
    scPlat.receiveShadow = true;
    scPlat.castShadow = true;
    this.scene.add(scPlat);

    const scShelter = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.25, 0.72), shelterGlassMat);
    scShelter.position.set(0, 1.05, 23.5);
    scShelter.castShadow = true;
    this.scene.add(scShelter);

    const scRoof = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.18, 0.92), canopyMat);
    scRoof.position.set(0, 1.75, 23.5);
    scRoof.castShadow = true;
    this.scene.add(scRoof);

    // Station 3: North Parkway (Island platform between C4 Z=-28.6 and C5 Z=-32.0 -> Z=-30.3 + Brick Building outside C5 at Z=-36.4)
    const npPlat = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.42, 1.12), newPlatMat);
    npPlat.position.set(0, 0.21, -30.3);
    npPlat.receiveShadow = true;
    npPlat.castShadow = true;
    this.scene.add(npPlat);

    const npCanopy = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.18, 0.9), canopyMat);
    npCanopy.position.set(0, 1.72, -30.3);
    npCanopy.castShadow = true;
    this.scene.add(npCanopy);
    for (const px of [-4.0, 0, 4.0]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.35, 6), canopyMat);
      post.position.set(px, 1.05, -30.3);
      this.scene.add(post);
    }

    const npBldg = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 2.3, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x9c553b, roughness: 0.85 })
    );
    npBldg.position.set(0, 1.15, -36.5);
    npBldg.castShadow = true;
    npBldg.receiveShadow = true;
    this.scene.add(npBldg);

    const npRoofMat = new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.8 });
    this.snowRoofMats.push({ mat: npRoofMat, baseHex: 0x3b4046 });
    const npRoof = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.35, 3.0), npRoofMat);
    npRoof.position.set(0, 2.45, -36.5);
    npRoof.castShadow = true;
    this.scene.add(npRoof);

    // Station 4: Southgate Station (Exterior platform & modern station south of C5 Z=32.0 -> Z=34.2 & Z=36.8)
    const sgPlat = new THREE.Mesh(new THREE.BoxGeometry(23.0, 0.42, 1.75), newPlatMat);
    sgPlat.position.set(0, 0.21, 34.15);
    sgPlat.receiveShadow = true;
    sgPlat.castShadow = true;
    this.scene.add(sgPlat);

    const sgBldg = new THREE.Mesh(
      new THREE.BoxGeometry(12.0, 2.2, 2.5),
      new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.8 })
    );
    sgBldg.position.set(0, 1.1, 36.8);
    sgBldg.castShadow = true;
    sgBldg.receiveShadow = true;
    this.scene.add(sgBldg);

    const sgCanopyMat = new THREE.MeshStandardMaterial({ color: 0x1e4d7a, roughness: 0.65 });
    this.snowRoofMats.push({ mat: sgCanopyMat, baseHex: 0x1e4d7a });
    const sgCanopy = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.24, 3.6), sgCanopyMat);
    sgCanopy.position.set(0, 2.3, 35.8);
    sgCanopy.castShadow = true;
    this.scene.add(sgCanopy);

    // Platform Lamp Posts + Warm Night Halo Sprites & Trackside Relay Cabinets / Mileposts
    const haloTex = this._createLampHaloTexture();
    const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x202428, roughness: 0.5 });
    const lampPostCoords = [
      [-14, -23.8], [0, -23.8], [14, -23.8],
      [-7.5, 23.5], [7.5, 23.5],
      [-7.5, -30.3], [7.5, -30.3],
      [-8.0, 34.2], [8.0, 34.2]
    ];
    for (const [lx, lz] of lampPostCoords) {
      const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.9, 6), lampPostMat);
      lp.position.set(lx, 1.25, lz);
      this.scene.add(lp);
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0x8a8c88 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), bulbMat);
      bulb.position.set(lx, 2.25, lz);
      this.scene.add(bulb);
      this.lampBulbMats.push(bulbMat);

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: haloTex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      }));
      halo.position.set(lx, 2.25, lz);
      halo.scale.set(2.8, 2.8, 1);
      halo.visible = false;
      this.scene.add(halo);
      this.lampHalos.push(halo);
    }

    const relayMat = new THREE.MeshStandardMaterial({ color: 0x5c6369, roughness: 0.7 });
    const relayGeo = new THREE.BoxGeometry(0.85, 0.75, 0.55);
    for (const [rx, rz] of [[-24, -23.4], [24, -23.4], [-26, 20.1], [22, 16.8], [-33.0, 9.8]]) {
      const cab = new THREE.Mesh(relayGeo, relayMat);
      cab.position.set(rx, 0.38, rz);
      cab.castShadow = true;
      this.scene.add(cab);
    }

    const mileMat = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.7 });
    const mileGeo = new THREE.BoxGeometry(0.16, 0.45, 0.1);
    for (const [mx, mz] of [[-20, -14.2], [0, -12.6], [20, -14.2], [-20, 14.2], [0, 14.2], [20, 14.2]]) {
      const mp = new THREE.Mesh(mileGeo, mileMat);
      mp.position.set(mx, 0.22, mz);
      this.scene.add(mp);
    }

    // 5. Scatter-Foam Trees (all strictly clear of all 5 railway circuits)
    const treeCoords = [
      [-102, -72, 1.6], [-72, -88, 1.4], [-108, -28, 1.3],
      [1302, -72, 1.6], [1272, -88, 1.4], [1310, -24, 1.3],
      [1302, 672, 1.6], [1270, 688, 1.4], [1308, 628, 1.3],
      [-102, 672, 1.6], [-70, 688, 1.4], [-108, 628, 1.3],
      [355, 226, 1.3], [148, 185, 1.4], [955, 225, 1.3], [955, 375, 1.3]
    ];
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4f3520 });
    const leafMats = [
      new THREE.MeshStandardMaterial({ color: 0x2f5e24, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0x3b702c, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0x4a8037, roughness: 0.9 })
    ];
    this.leafMaterials = leafMats;
    treeCoords.forEach(([tx, ty, r], idx) => {
      const p = to3D(tx, ty, 0);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.4, 6), trunkMat);
      trunk.position.set(p.x, 0.7, p.z);
      this.scene.add(trunk);

      const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMats[idx % 3]);
      foliage.position.set(p.x, 1.4 + r * 0.7, p.z);
      foliage.castShadow = true;
      foliage.userData = { baseX: p.x, phase: idx * 1.1 };
      this.scene.add(foliage);
      this.treeFoliage.push(foliage);
    });

    // 5B. Rippling River under the 5-Arch Stone Viaduct
    const riverMat = new THREE.MeshStandardMaterial({
      color: 0x2a6f8f,
      roughness: 0.2,
      metalness: 0.35,
      transparent: true,
      opacity: 0.88
    });
    const river = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 17.5), riverMat);
    river.rotation.x = -Math.PI / 2;
    river.rotation.z = 0.24;
    river.position.set(-5.5, 0.08, -7.2);
    river.receiveShadow = true;
    this.scene.add(river);
    this.riverMesh = river;

    // 5C. Tiny Waiting Passengers on all 4 Station Platforms (clear of all rails)
    const coatColors = [0xc93b3b, 0x2e6ba8, 0xd49b2a, 0x3a7d56, 0x7b4c8c, 0x454a52];
    const headMat = new THREE.MeshLambertMaterial({ color: 0xf0c8a0 });
    const passengerSpots = [
      // Main Station (North & Island platforms)
      [-8, -23.5], [-4.5, -23.5], [3.2, -23.5], [9.5, -23.5], [-2, -16.6], [6.5, -16.6],
      // South Central (Circuit 3 island)
      [-5.5, 23.5], [2.2, 23.5], [7.0, 23.5],
      // North Parkway (Circuit 4 island)
      [-6.0, -30.3], [1.5, -30.3], [6.5, -30.3],
      // Southgate (Circuit 5 south platform)
      [-7.0, 34.2], [-1.0, 34.2], [5.5, 34.2]
    ];
    passengerSpots.forEach(([px, pz], i) => {
      const pGrp = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.17, 0.52, 6),
        new THREE.MeshLambertMaterial({ color: coatColors[i % coatColors.length] })
      );
      body.position.y = 0.68;
      pGrp.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), headMat);
      head.position.y = 1.04;
      pGrp.add(head);
      pGrp.position.set(px, 0, pz);
      this.scene.add(pGrp);
    });

    // 5D. Working East Level Crossing (Barriers + Flashing Red Beacons)
    const xRoad = new THREE.Mesh(
      new THREE.BoxGeometry(24, 0.08, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x43464a, roughness: 0.9 })
    );
    xRoad.position.set(59.0, 0.04, 0);
    xRoad.receiveShadow = true;
    this.scene.add(xRoad);

    const postMat = new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.6 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xd92b2b, roughness: 0.4 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.5 });

    // Two gate assemblies: inside Inner East curve (X=48.2) & outside C5 East curve (X=69.2)
    for (const [gx, dir] of [[48.2, 1], [69.2, -1]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.5, 0.32), postMat);
      post.position.set(gx, 0.75, -1.55);
      post.castShadow = true;
      this.scene.add(post);

      const pivot = new THREE.Group();
      pivot.position.set(gx, 1.05, -1.55);
      for (let s = 0; s < 5; s++) {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.56), s % 2 === 0 ? redMat : whiteMat);
        seg.position.set(0, 0, 0.32 + s * 0.56);
        pivot.add(seg);
      }
      this.scene.add(pivot);
      this.crossingGates.push({ pivot, dir });

      // Flashing Twin Red Warning Beacons
      const bPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.1, 6), postMat);
      bPost.position.set(gx, 1.05, 1.55);
      this.scene.add(bPost);
      for (const phase of [0, 1]) {
        const bMat = new THREE.MeshBasicMaterial({ color: 0x3a1010 });
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), bMat);
        lamp.position.set(gx + dir * 0.1, 1.95, 1.55 + (phase === 0 ? -0.22 : 0.22));
        this.scene.add(lamp);
        this.crossingBeacons.push({ mat: bMat, phase });
      }
    }

    // 5E. 3D Rain Particle Cloud (visible in Rainy Night mode)
    const rainCount = 450;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 155;
      rainPos[i * 3 + 1] = Math.random() * 48;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 95;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xaad4ff,
      size: 0.45,
      transparent: true,
      opacity: 0.65
    });
    this.rainPoints = new THREE.Points(rainGeo, rainMat);
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);

    // 5F. 3D Station Nameboards & Trackside Signage (strictly clear of all rails)
    const makeSignTex = (text, bg = '#1c3d28', fg = '#f6f0dc') => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 64;
      const g = c.getContext('2d');
      g.fillStyle = bg;
      g.fillRect(0, 0, 256, 64);
      g.strokeStyle = fg;
      g.lineWidth = 4;
      g.strokeRect(4, 4, 248, 56);
      g.fillStyle = fg;
      g.font = 'bold 28px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 128, 34);
      return new THREE.CanvasTexture(c);
    };
    const stationSigns = [
      { label: 'OAKWORTH', x: -12, z: -23.5, ry: 0 },
      { label: 'SOUTH CENTRAL', x: 7.5, z: 23.5, ry: 0 },
      { label: 'NORTH PARKWAY', x: 7.5, z: -30.3, ry: 0 },
      { label: 'SOUTHGATE', x: 8.5, z: 34.4, ry: 0 }
    ];
    for (const st of stationSigns) {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.55, 0.1),
        new THREE.MeshBasicMaterial({ map: makeSignTex(st.label) })
      );
      board.position.set(st.x, 1.45, st.z);
      board.rotation.y = st.ry;
      this.scene.add(board);
      for (const ox of [-1.0, 1.0]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6), postMat);
        leg.position.set(st.x + ox, 0.75, st.z);
        this.scene.add(leg);
      }
    }

    // Trackside Whistle Board ('W') before West Tunnel & Speed Limit ('25') near Crossovers
    const trackSigns = [
      { txt: 'W', x: 9.2, z: -7.1, bg: '#f4f0e4', fg: '#1a1c1a' },
      { txt: '25', x: -25.5, z: -20.1, bg: '#f4f0e4', fg: '#b82424' },
      { txt: '25', x: 24.5, z: 23.5, bg: '#f4f0e4', fg: '#b82424' }
    ];
    for (const ts of trackSigns) {
      const disc = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.65, 0.08),
        new THREE.MeshBasicMaterial({ map: makeSignTex(ts.txt, ts.bg, ts.fg) })
      );
      disc.position.set(ts.x, 1.2, ts.z);
      this.scene.add(disc);
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6), postMat);
      sp.position.set(ts.x, 0.55, ts.z);
      this.scene.add(sp);
    }

    // 5G. Village Cottage Chimneys & Gentle Rising Smoke Puffs
    const chimMat = new THREE.MeshStandardMaterial({ color: 0x6b3a2e, roughness: 0.9 });
    const puffMat = new THREE.MeshBasicMaterial({ color: 0xe6e6e2, transparent: true, opacity: 0.45 });
    for (const [cx, cy, cz] of [[36.8, 3.0, -3.5], [45.4, 3.2, 3.2]]) {
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, 0.45), chimMat);
      chim.position.set(cx, cy, cz);
      this.scene.add(chim);
      for (let k = 0; k < 3; k++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), puffMat);
        puff.position.set(cx, cy + 0.6 + k * 0.7, cz);
        puff.userData = { baseX: cx, baseY: cy + 0.5, baseZ: cz, offset: k / 3 };
        this.scene.add(puff);
        this.chimneyPuffs.push(puff);
      }
    }

    // 5H. Moving Road Traffic (Red Double-Decker Bus + 1970s Saloon Car) that stop at Level Crossing
    const busGrp = new THREE.Group();
    const busBody = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.35, 0.92), new THREE.MeshStandardMaterial({ color: 0xc92222, roughness: 0.45 }));
    busBody.position.y = 0.85;
    busBody.castShadow = true;
    busGrp.add(busBody);
    const busStripe = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.14, 0.94), new THREE.MeshStandardMaterial({ color: 0xf4ecd8 }));
    busStripe.position.y = 0.88;
    busGrp.add(busStripe);
    busGrp.position.set(44.0, 0, 0.52);
    this.scene.add(busGrp);
    this.roadVehicles.push({ mesh: busGrp, dir: 1, speed: 3.4, minX: 43.0, maxX: 72.5, stopX: 46.2 });

    const carGrp = new THREE.Group();
    const carBase = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.42, 0.78), new THREE.MeshStandardMaterial({ color: 0x2e6ba8, roughness: 0.4 }));
    carBase.position.y = 0.36;
    carBase.castShadow = true;
    carGrp.add(carBase);
    const carTop = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.34, 0.7), new THREE.MeshStandardMaterial({ color: 0xeae4d3, roughness: 0.5 }));
    carTop.position.set(-0.08, 0.72, 0);
    carGrp.add(carTop);
    carGrp.position.set(71.5, 0, -0.52);
    this.scene.add(carGrp);
    this.roadVehicles.push({ mesh: carGrp, dir: -1, speed: 4.5, minX: 43.0, maxX: 72.5, stopX: 70.8 });

    // 5I. Heritage Telegraph Poles, Drooping Wires & Wooden Post-and-Rail Lineside Fencing (strictly outside C5)
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x4d3826, roughness: 0.9 });
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0x6e553b, roughness: 0.9 });
    const insulatorMat = new THREE.MeshStandardMaterial({ color: 0xebe8dc, roughness: 0.4 });
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x1e2022, roughness: 0.7 });
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.11, 3.2, 6);
    const crossArmGeo = new THREE.BoxGeometry(0.1, 0.1, 1.0);
    const insulatorGeo = new THREE.CylinderGeometry(0.035, 0.04, 0.09, 6);
    const railGeo = new THREE.BoxGeometry(36, 0.08, 0.08);
    const fencePostGeo = new THREE.BoxGeometry(0.1, 0.75, 0.1);
    const poleXs = [-48, -36, -24, -12, 12, 24, 36, 48];
    const wireZOffsets = [-0.40, -0.16, 0.16, 0.40];

    for (const fz of [-39.4, 39.6]) {
      for (const fx of poleXs) {
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(fx, 1.6, fz);
        this.scene.add(pole);
        const crossArm = new THREE.Mesh(crossArmGeo, poleMat);
        crossArm.position.set(fx, 2.95, fz);
        this.scene.add(crossArm);
        for (const zOff of wireZOffsets) {
          const ins = new THREE.Mesh(insulatorGeo, insulatorMat);
          ins.position.set(fx, 3.04, fz + zOff);
          this.scene.add(ins);
        }
      }

      // Drooping catenary telegraph wires between consecutive poles
      const wireY = 3.06;
      for (let i = 0; i < poleXs.length - 1; i++) {
        const x0 = poleXs[i];
        const x1 = poleXs[i + 1];
        const span = x1 - x0;
        const sag = span > 16 ? 0.65 : 0.32;
        const segs = span > 16 ? 14 : 10;
        for (const zOff of wireZOffsets) {
          const wz = fz + zOff;
          const curve = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(x0, wireY, wz),
            new THREE.Vector3((x0 + x1) * 0.5, wireY - sag * 2, wz),
            new THREE.Vector3(x1, wireY, wz)
          );
          const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, 0.022, 4, false), wireMat);
          this.scene.add(wire);
        }
      }

      // Wooden post-and-rail fence spanning the full 36-unit West & East flanks (with intermediate posts)
      for (const [xStart, xEnd] of [[-48, -12], [12, 48]]) {
        const midX = (xStart + xEnd) * 0.5;
        const rail1 = new THREE.Mesh(railGeo, fenceMat);
        rail1.position.set(midX, 0.55, fz);
        this.scene.add(rail1);
        const rail2 = new THREE.Mesh(railGeo, fenceMat);
        rail2.position.set(midX, 0.30, fz);
        this.scene.add(rail2);
        for (let px = xStart + 3; px < xEnd; px += 3) {
          if (px % 12 === 0) continue;
          const fPost = new THREE.Mesh(fencePostGeo, fenceMat);
          fPost.position.set(px, 0.375, fz);
          this.scene.add(fPost);
        }
      }
    }

    // 5J. 3D Winter Snow Particle Cloud (visible in Winter Snow mode)
    const snowCount = 520;
    const snowPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPos[i * 3] = (Math.random() - 0.5) * 160;
      snowPos[i * 3 + 1] = Math.random() * 48;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * 98;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    const snowMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.62,
      transparent: true,
      opacity: 0.85
    });
    this.snowPoints = new THREE.Points(snowGeo, snowMat);
    this.snowPoints.visible = false;
    this.scene.add(this.snowPoints);

    // 6. Dusk Station & Village PointLights
    const lampCoords = [
      [-14, -23.8], [0, -23.8], [14, -23.8],
      [44, -4], [44, 4],
      [-6, 23.5], [6, 23.5],
      [-6, -34.8], [6, -34.8],
      [-6, 34.4], [6, 34.4]
    ];
    for (const [lx, lz] of lampCoords) {
      const ptLight = new THREE.PointLight(0xffb85c, 0, 18);
      ptLight.position.set(lx, 3.2, lz);
      this.scene.add(ptLight);
      this.duskLights.push(ptLight);
    }
  }

  _buildInteractiveMarkers() {
    // Turnouts
    for (const t of this.network.turnouts.values()) {
      const node = this.network.nodes.get(t.id);
      if (!node) continue;
      const p = to3D(node.x, node.y, node.z || 0);

      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.4, 0.6),
        new THREE.MeshStandardMaterial({ color: 0x181a1c })
      );
      box.position.set(p.x, p.y + 0.2, p.z + 0.9);
      this.scene.add(box);

      const indMat = new THREE.MeshBasicMaterial({ color: 0x35d461 });
      const ind = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 10), indMat);
      ind.position.set(p.x, p.y + 0.65, p.z + 0.9);
      ind.userData = { type: 'turnout', id: t.id, label: t.label };
      this.scene.add(ind);
      this.turnoutIndicators.set(t.id, indMat);
      this.interactiveMeshes.push(ind);
    }

    // Signals
    for (const sig of this.network.signals) {
      const seg = this.network.segments.get(sig.segId);
      if (!seg) continue;
      const sp = seg.sampleAtDistance(sig.dist);
      const nx = -Math.sin(sp.angle) * 12;
      const ny = Math.cos(sp.angle) * 12;
      const p = to3D(sp.x + nx, sp.y + ny, sp.z);
      sig._screenX = sp.x + nx;
      sig._screenY = sp.y + ny;

      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.14, 2.5, 8),
        new THREE.MeshStandardMaterial({ color: 0x2b2e33 })
      );
      post.position.set(p.x, p.y + 1.25, p.z);
      post.castShadow = true;
      this.scene.add(post);

      const lampMat = new THREE.MeshBasicMaterial({ color: 0x30d158 });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 10), lampMat);
      lamp.position.set(p.x, p.y + 2.5, p.z);
      lamp.userData = { type: 'signal', id: sig.id, label: sig.name };
      this.scene.add(lamp);
      this.signalLights.set(sig.id, lampMat);
      this.interactiveMeshes.push(lamp);
    }
  }

  _addWheels(g, v, L) {
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xbfc5cc, metalness: 0.75, roughness: 0.25 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x202225, roughness: 0.7 });
    const hubColor = v.kind === 'loco_a3' ? 0x3b8c36 : v.kind === 'loco_a4' ? 0xa82420 : v.kind === 'loco_08' ? 0x1f4d32 : 0x26292e;
    const hubMat = new THREE.MeshStandardMaterial({ color: hubColor, roughness: 0.5 });

    const addWheelSet = (wx, r) => {
      for (const wz of [-0.36, 0.36]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.1, 12), rimMat);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.26 + (r - 0.16) * 0.35, wz);
        g.add(w);

        const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.12, 10), hubMat);
        hub.rotation.x = Math.PI / 2;
        hub.position.copy(w.position);
        g.add(hub);
      }
    };

    g.userData.rods = [];
    if (v.kind === 'loco_a3' || v.kind === 'loco_a4') {
      // 4-6-2 Pacific: 2 front bogie wheels, 3 large driving wheels + animated coupling rod, 1 trailing wheel
      addWheelSet(L * 0.38, 0.14);
      addWheelSet(L * 0.25, 0.14);
      addWheelSet(L * 0.08, 0.26);
      addWheelSet(-L * 0.08, 0.26);
      addWheelSet(-L * 0.24, 0.26);
      addWheelSet(-L * 0.40, 0.16);
      for (const wz of [-0.43, 0.43]) {
        const rod = new THREE.Mesh(new THREE.BoxGeometry(L * 0.36, 0.06, 0.04), rimMat);
        rod.position.set(-L * 0.08, 0.28, wz);
        rod.userData = { baseX: -L * 0.08, baseY: 0.28, radius: 0.07 };
        g.add(rod);
        g.userData.rods.push(rod);
      }
      // Glowing steam firebox inside cab
      const fbMat = new THREE.MeshBasicMaterial({ color: 0xff6a1a });
      const fb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.52), fbMat);
      fb.position.set(-L * 0.24, 0.92, 0);
      g.add(fb);
      this.fireboxLights.push(fbMat);
    } else if (v.kind === 'loco_08') {
      // 0-6-0 Shunter: 3 coupled wheels + outside coupling rod
      addWheelSet(L * 0.28, 0.21);
      addWheelSet(0, 0.21);
      addWheelSet(-L * 0.28, 0.21);
      for (const wz of [-0.43, 0.43]) {
        const rod = new THREE.Mesh(new THREE.BoxGeometry(L * 0.6, 0.06, 0.04), rimMat);
        rod.position.set(0, 0.27, wz);
        rod.userData = { baseX: 0, baseY: 0.27, radius: 0.06 };
        g.add(rod);
        g.userData.rods.push(rod);
      }
    } else if (v.kind === 'loco_47' || v.kind === 'loco_55' || v.kind === 'loco_hst' || v.kind === 'coach_pullman' || v.kind === 'coach_teak' || v.kind === 'coach_br' || v.kind === 'coach_gwr' || v.kind === 'coach_hst') {
      // Twin 4-wheel bogies with dark sideframes
      for (const bx of [-L * 0.32, L * 0.32]) {
        addWheelSet(bx - 0.26, 0.16);
        addWheelSet(bx + 0.26, 0.16);
        for (const wz of [-0.42, 0.42]) {
          const sf = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.06), darkMat);
          sf.position.set(bx, 0.28, wz);
          g.add(sf);
        }
      }
    } else if (v.kind === 'tender_a3' || v.kind === 'tender_a4' || v.kind === 'tender_gwr') {
      // 6-wheel tender
      addWheelSet(L * 0.30, 0.17);
      addWheelSet(0, 0.17);
      addWheelSet(-L * 0.30, 0.17);
    } else if (v.kind === 'loco_gwr') {
      // 4-6-0 GWR King Class steam wheels & coupling rods
      addWheelSet(L * 0.37, 0.14);
      addWheelSet(L * 0.18, 0.23);
      addWheelSet(0, 0.23);
      addWheelSet(-L * 0.18, 0.23);
      for (const wz of [-0.44, 0.44]) {
        const rod = new THREE.Mesh(new THREE.BoxGeometry(L * 0.42, 0.06, 0.04), rimMat);
        rod.position.set(0, 0.28, wz);
        g.add(rod);
      }
    } else {
      // 4-wheel goods wagons & brake vans
      addWheelSet(L * 0.28, 0.16);
      addWheelSet(-L * 0.28, 0.16);
    }
  }

  _getOrCreateVehicleMesh(v, trainIdx) {
    if (this.vehicleGroups.has(v)) return this.vehicleGroups.get(v);

    const g = new THREE.Group();
    const L = v.length * S;
    const W = 1.05;

    // Chassis
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(L, 0.22, W),
      new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.7 })
    );
    chassis.position.y = 0.48;
    chassis.castShadow = true;
    g.add(chassis);

    this._addWheels(g, v, L);

    if (v.kind === 'loco_a3' || v.kind === 'loco_gwr') {
      const locoCol = v.kind === 'loco_gwr' ? 0x1d4d2c : 0x3b8c36;
      // Boiler
      const boiler = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, L * 0.65, 14),
        new THREE.MeshStandardMaterial({ color: locoCol, roughness: 0.45 })
      );
      boiler.rotation.z = Math.PI / 2;
      boiler.position.set(L * 0.08, 1.02, 0);
      boiler.castShadow = true;
      g.add(boiler);

      // Smokebox
      const smokebox = new THREE.Mesh(
        new THREE.CylinderGeometry(0.47, 0.47, L * 0.22, 14),
        new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.6 })
      );
      smokebox.rotation.z = Math.PI / 2;
      smokebox.position.set(L * 0.36, 1.02, 0);
      g.add(smokebox);

      // Chimney & Brass Dome / Safety Valve
      const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.45, 10), new THREE.MeshStandardMaterial({ color: 0x16181a }));
      chim.position.set(L * 0.36, 1.55, 0);
      g.add(chim);

      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.2 }));
      dome.position.set(L * 0.05, 1.48, 0);
      g.add(dome);

      // Cab
      const cab = new THREE.Mesh(new THREE.BoxGeometry(L * 0.26, 1.15, W), new THREE.MeshStandardMaterial({ color: locoCol }));
      cab.position.set(-L * 0.34, 1.1, 0);
      cab.castShadow = true;
      g.add(cab);
    } else if (v.kind === 'loco_47' || v.kind === 'loco_55') {
      const bodyCol = v.kind === 'loco_55' ? 0x1b5e3a : 0x1a4c8a;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(L * (v.kind === 'loco_55' ? 0.84 : 1.0), 1.1, W),
        new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.45 })
      );
      body.position.y = 1.05;
      body.castShadow = true;
      g.add(body);

      if (v.kind === 'loco_55') {
        const noseMat = new THREE.MeshStandardMaterial({ color: 0x1b5e3a, roughness: 0.45 });
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(L * 0.85, 0.18, W + 0.03), new THREE.MeshStandardMaterial({ color: 0xd9e38a }));
        stripe.position.y = 0.72;
        g.add(stripe);
        for (const sx of [-1, 1]) {
          const nose = new THREE.Mesh(new THREE.BoxGeometry(L * 0.14, 0.72, W * 0.94), noseMat);
          nose.position.set(sx * (L * 0.43), 0.86, 0);
          g.add(nose);
        }
      } else {
        const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf2c929 });
        for (const sx of [-1, 1]) {
          const end = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.05, W + 0.02), yellowMat);
          end.position.set(sx * (L * 0.48), 1.05, 0);
          g.add(end);
        }
      }
    } else if (v.kind === 'loco_hst') {
      const hstBlue = new THREE.MeshStandardMaterial({ color: 0x1b4985, roughness: 0.35 });
      const hstYellow = new THREE.MeshStandardMaterial({ color: 0xf2c929, roughness: 0.4 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(L * 0.76, 1.08, W), hstBlue);
      body.position.set(-L * 0.11, 1.04, 0);
      body.castShadow = true;
      g.add(body);

      const nose = new THREE.Mesh(new THREE.BoxGeometry(L * 0.28, 0.85, W * 0.96), hstYellow);
      nose.position.set(L * 0.35, 0.88, 0);
      nose.rotation.z = -0.32;
      nose.castShadow = true;
      g.add(nose);

      const band = new THREE.Mesh(new THREE.BoxGeometry(L * 0.77, 0.22, W + 0.02), hstYellow);
      band.position.set(-L * 0.11, 0.7, 0);
      g.add(band);
    } else if (v.kind === 'loco_a4') {
      // Streamlined LNER Class A4 "Mallard" in Garter Blue
      const garterMat = new THREE.MeshStandardMaterial({ color: 0x1e5aa8, roughness: 0.38, metalness: 0.15 });
      const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.5, L * 0.72, 14), garterMat);
      casing.rotation.z = Math.PI / 2;
      casing.position.set(L * 0.04, 1.02, 0);
      casing.castShadow = true;
      g.add(casing);

      // Iconic Wedge Streamlined Nose
      const nose = new THREE.Mesh(new THREE.BoxGeometry(L * 0.24, 0.88, W * 0.94), garterMat);
      nose.position.set(L * 0.38, 0.9, 0);
      nose.rotation.z = -0.35;
      nose.castShadow = true;
      g.add(nose);

      // Double Chimney
      const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.28, 10), new THREE.MeshStandardMaterial({ color: 0x16181a }));
      chim.position.set(L * 0.28, 1.48, 0);
      g.add(chim);

      // Cab & Red Buffer Beam
      const cab = new THREE.Mesh(new THREE.BoxGeometry(L * 0.24, 1.15, W), garterMat);
      cab.position.set(-L * 0.35, 1.1, 0);
      cab.castShadow = true;
      g.add(cab);

      const bufBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, W + 0.04), new THREE.MeshStandardMaterial({ color: 0xc92a2a }));
      bufBeam.position.set(L * 0.49, 0.46, 0);
      g.add(bufBeam);
    } else if (v.kind === 'loco_08') {
      const hood = new THREE.Mesh(new THREE.BoxGeometry(L * 0.65, 0.85, W * 0.88), new THREE.MeshStandardMaterial({ color: 0x1f4d32 }));
      hood.position.set(L * 0.14, 0.95, 0);
      hood.castShadow = true;
      g.add(hood);

      const cab = new THREE.Mesh(new THREE.BoxGeometry(L * 0.34, 1.15, W), new THREE.MeshStandardMaterial({ color: 0x1f4d32 }));
      cab.position.set(-L * 0.3, 1.1, 0);
      cab.castShadow = true;
      g.add(cab);
    } else {
      // Coaches, Tender, Wagons
      const h = v.roof ? 1.02 : 0.65;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(L, h, W),
        new THREE.MeshStandardMaterial({ color: v.color, roughness: 0.6 })
      );
      body.position.y = 0.55 + h / 2;
      body.castShadow = true;
      g.add(body);

      if (v.roof) {
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(L + 0.04, 0.18, W + 0.04),
          new THREE.MeshStandardMaterial({ color: v.roof, roughness: 0.7 })
        );
        roof.position.y = 0.55 + h + 0.08;
        g.add(roof);
      }

      // Coach illuminated interior window strips
      if (v.kind.startsWith('coach_')) {
        const winMat = new THREE.MeshBasicMaterial({ color: 0x353c45 });
        const winStrip = new THREE.Mesh(new THREE.BoxGeometry(L * 0.84, 0.34, W + 0.03), winMat);
        winStrip.position.y = 1.12;
        g.add(winStrip);
        this.trainLights.push({ mat: winMat, type: 'coach' });
      }

      // Dynamic Coal Load inside Open Coal Wagons
      if (v.kind === 'wagon_coal') {
        const coalMesh = new THREE.Mesh(
          new THREE.BoxGeometry(L * 0.86, 0.42, W * 0.84),
          new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.95 })
        );
        coalMesh.position.y = 1.1;
        g.add(coalMesh);
        g.userData.coalMesh = coalMesh;
      }
    }

    // Locomotive Headlamp & Dynamic Headlight Beam Cone
    if (v.kind.startsWith('loco_')) {
      const headMat = new THREE.MeshBasicMaterial({ color: 0xfff4c2 });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), headMat);
      lamp.position.set(L * 0.505, 0.78, 0);
      g.add(lamp);
      this.trainLights.push({ mat: headMat, type: 'head' });

      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xfff2ba,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 5.4, 10, 1, true), coneMat);
      cone.rotation.z = Math.PI / 2;
      cone.position.set(L * 0.505 + 2.7, 0.72, 0);
      cone.visible = false;
      g.add(cone);
      this.headlightCones.push(cone);
    }

    if (trainIdx >= 0) {
      chassis.userData = { type: 'train', id: trainIdx, label: `Select Train` };
      this.interactiveMeshes.push(chassis);
    }

    this.scene.add(g);
    this.vehicleGroups.set(v, g);
    return g;
  }

  setCameraPreset(mode) {
    this.camState.mode = mode;
    if (mode === 'overview') {
      this.camState.targetTheta = 0.35;
      this.camState.targetPhi = 0.72;
      this.camState.targetDistance = 114;
      this.camState.targetLook.set(0, 0, 0);
    } else if (mode === 'topdown') {
      this.camState.targetTheta = 0;
      this.camState.targetPhi = 0.06;
      this.camState.targetDistance = 98;
      this.camState.targetLook.set(0, 0, 0);
    } else if (mode === 'trackside') {
      this.camState.targetTheta = -0.55;
      this.camState.targetPhi = 1.28;
      this.camState.targetDistance = 40;
      this.camState.targetLook.set(-2, 1.5, -14);
    } else if (mode === 'station') {
      this.camState.targetTheta = 0.18;
      this.camState.targetPhi = 0.85;
      this.camState.targetDistance = 36;
      this.camState.targetLook.set(0, 1.2, -20);
    } else if (mode === 'yard') {
      this.camState.targetTheta = 0.45;
      this.camState.targetPhi = 0.82;
      this.camState.targetDistance = 34;
      this.camState.targetLook.set(14, 0.5, 8);
    } else if (mode === 'shed') {
      this.camState.targetTheta = -0.45;
      this.camState.targetPhi = 0.82;
      this.camState.targetDistance = 32;
      this.camState.targetLook.set(-38, 0.5, 5);
    } else if (mode === 'follow') {
      this.camState.targetPhi = 1.05;
      this.camState.targetDistance = 24;
    }
  }

  setQuality(q) {
    this.quality = q === 'eco' ? 'eco' : 'high';
    const isHigh = this.quality === 'high';
    this.renderer.shadowMap.enabled = isHigh;
    this.renderer.setPixelRatio(isHigh ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    if (this.sunLight) this.sunLight.castShadow = isHigh;
    this.resize();
  }

  captureSnapshot() {
    this.render();
    return this.canvas.toDataURL('image/png');
  }

  updateCamera(dt) {
    if (this.camState.mode === 'tour') {
      const tourStops = [
        { theta: 0.35, phi: 0.72, dist: 112, look: [0, 0, 0] },
        { theta: -0.55, phi: 1.24, dist: 38, look: [-4, 1.8, -10] },
        { theta: 0.18, phi: 0.85, dist: 36, look: [0, 1.2, -20] },
        { theta: 1.15, phi: 0.92, dist: 36, look: [56, 0.8, 0] },
        { theta: -0.45, phi: 0.82, dist: 32, look: [-38, 0.5, 5] }
      ];
      this.tourTimer += dt;
      if (this.tourTimer >= 6.5) {
        this.tourTimer = 0;
        this.tourStep = (this.tourStep + 1) % tourStops.length;
      }
      const st = tourStops[this.tourStep];
      this.camState.targetTheta = st.theta + Math.sin(this.animTime * 0.25) * 0.22;
      this.camState.targetPhi = st.phi;
      this.camState.targetDistance = st.dist;
      this.camState.targetLook.set(st.look[0], st.look[1], st.look[2]);
    }

    if (this.camState.mode === 'cab') {
      const t = this.trainMgr.trains[this.selectedTrainIdx];
      if (t && t.vehicles[0]) {
        const loco = t.vehicles.find(v => v.kind.startsWith('loco_')) || t.vehicles[0];
        const p = to3D(loco.x, loco.y, loco.z);
        const dirX = Math.cos(loco.angle);
        const dirZ = Math.sin(loco.angle);
        const spd = Math.abs(t.speed);
        const shakeAmp = Math.min(0.035, spd * 0.00045);
        const bobY = Math.sin(this.animTime * 28) * shakeAmp;
        const swayLat = Math.cos(this.animTime * 17) * shakeAmp * 0.7;
        const camX = p.x + dirX * 1.15 - dirZ * swayLat;
        const camY = p.y + 1.72 + bobY;
        const camZ = p.z + dirZ * 1.15 + dirX * swayLat;
        this.camera.position.set(camX, camY, camZ);
        this.camera.lookAt(camX + dirX * 14, camY - 0.55 + bobY * 0.4, camZ + dirZ * 14);
        if (this._prevCabAngle !== null) {
          let dA = loco.angle - this._prevCabAngle;
          while (dA > Math.PI) dA -= Math.PI * 2;
          while (dA < -Math.PI) dA += Math.PI * 2;
          this.camera.rotateZ(Math.max(-0.045, Math.min(0.045, -dA * Math.min(1, spd / 40) * 1.8)));
        }
        this._prevCabAngle = loco.angle;
        return;
      }
    }
    this._prevCabAngle = null;

    if (this.camState.mode === 'spotter') {
      let bestLoco = null;
      let bestDist = Infinity;
      for (const tr of this.trainMgr.trains) {
        if (tr.derailed || Math.abs(tr.speed) < 0.5 || !tr.vehicles.length) continue;
        const loco = tr.vehicles.find(v => v.kind.startsWith('loco_')) || tr.vehicles[0];
        const p = to3D(loco.x, loco.y, loco.z);
        const d = p.distanceTo(this.spotterPos);
        if (d < bestDist) {
          bestDist = d;
          bestLoco = p;
        }
      }
      if (!bestLoco) {
        const sel = this.trainMgr.trains[this.selectedTrainIdx];
        const loco = sel && (sel.vehicles.find(v => v.kind.startsWith('loco_')) || sel.vehicles[0]);
        if (loco) bestLoco = to3D(loco.x, loco.y, loco.z);
      }
      if (bestLoco) {
        this.camState.target.lerp(new THREE.Vector3(bestLoco.x, bestLoco.y + 1.0, bestLoco.z), Math.min(1, dt * 4.5));
      }
      this.camera.position.copy(this.spotterPos);
      this.camera.lookAt(this.camState.target);
      return;
    }

    if (this.camState.mode === 'follow') {
      const t = this.trainMgr.trains[this.selectedTrainIdx];
      if (t && t.vehicles[0]) {
        const loco = t.vehicles.find(v => v.kind.startsWith('loco_')) || t.vehicles[0];
        const p = to3D(loco.x, loco.y, loco.z);
        this.camState.targetLook.set(p.x, p.y + 1.2, p.z);
        this.camState.targetTheta = -loco.angle - Math.PI / 2;
      }
    }

    const lerp = Math.min(1, dt * (this.camState.mode === 'tour' ? 1.8 : 7));
    let dTheta = this.camState.targetTheta - this.camState.theta;
    while (dTheta > Math.PI) dTheta -= Math.PI * 2;
    while (dTheta < -Math.PI) dTheta += Math.PI * 2;

    this.camState.theta += dTheta * lerp;
    this.camState.phi += (this.camState.targetPhi - this.camState.phi) * lerp;
    this.camState.distance += (this.camState.targetDistance - this.camState.distance) * lerp;
    this.camState.target.lerp(this.camState.targetLook, lerp);

    const { theta, phi, distance, target } = this.camState;
    this.camera.position.set(
      target.x + distance * Math.sin(phi) * Math.sin(theta),
      target.y + distance * Math.cos(phi),
      target.z + distance * Math.sin(phi) * Math.cos(theta)
    );
    this.camera.lookAt(target);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.renderer.setSize(rect.width, rect.height, false);
    this.camera.aspect = rect.width / Math.max(1, rect.height);
    this.camera.updateProjectionMatrix();
  }

  setSpotterPosition(x, z) {
    this.spotterPos.set(
      Math.max(-70, Math.min(70, x)),
      2.8,
      Math.max(-38, Math.min(38, z))
    );
  }

  pickGroundAtScreen(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const pt = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(groundPlane, pt)) {
      pt.x = Math.max(-72, Math.min(72, pt.x));
      pt.z = Math.max(-40, Math.min(40, pt.z));
      return pt;
    }
    return null;
  }

  pickAtScreen(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactiveMeshes, false);
    if (hits.length > 0) return hits[0].object.userData;
    return null;
  }

  render(dt = 1 / 60) {
    dt = Math.max(0.001, Math.min(0.05, dt));
    this.animTime += dt;
    const atm = this.atmosphere || (this.isDusk ? 'dusk' : 'daylight');
    const isNightish = atm === 'dusk' || atm === 'rainy_night';
    const isSnow = atm === 'winter_snow';
    this.isDusk = isNightish;

    // 5 Weather & Time-of-Day Presets
    const presets = {
      morning:     { bg: 0xf2e2cc, sun: 0.92, hemi: 0.82, win: 0xffd7a8, lamp: 0.55, dusk: 0.35 },
      daylight:    { bg: 0xe3dcd0, sun: 1.05, hemi: 0.90, win: 0xaed4f2, lamp: 0.35, dusk: 0.0  },
      dusk:        { bg: 0x1b2033, sun: 0.28, hemi: 0.40, win: 0x2b3659, lamp: 1.40, dusk: 1.60 },
      rainy_night: { bg: 0x0b101c, sun: 0.14, hemi: 0.25, win: 0x10182a, lamp: 1.65, dusk: 1.95 },
      winter_snow: { bg: 0xcfdce8, sun: 0.78, hemi: 0.92, win: 0xd9e8f5, lamp: 0.95, dusk: 1.15 }
    };
    const pr = presets[atm] || presets.daylight;
    this.scene.background.setHex(pr.bg);
    this.scene.fog.color.setHex(pr.bg);
    this.sunLight.intensity = pr.sun;
    this.hemiLight.intensity = pr.hemi;
    if (this.windowGlassMat) this.windowGlassMat.color.setHex(pr.win);
    if (this.roomLampLight) this.roomLampLight.intensity = pr.lamp;
    if (this.roomLampShadeMat) this.roomLampShadeMat.color.setHex((isNightish || isSnow) ? 0xffe4a8 : 0xf5ebd6);
    for (const l of this.duskLights) l.intensity = pr.dusk;
    for (const m of this.cottageWindows) m.color.setHex((isNightish || isSnow) ? 0xffd166 : 0x2a2f36);
    for (const tl of this.trainLights) {
      if (tl.type === 'coach') tl.mat.color.setHex((isNightish || isSnow) ? 0xffe08a : 0x353c45);
      else tl.mat.color.setHex((isNightish || isSnow) ? 0xffffff : 0xfff4c2);
    }
    for (const cone of this.headlightCones) {
      cone.visible = isNightish || isSnow;
    }
    // Frost trees, ground grass & roofs in Winter Snow mode; illuminate station/buffer lamps
    const baseLeafHex = [0x2f5e24, 0x3b702c, 0x4a8037];
    const snowLeafHex = [0xcad9d4, 0xd8e4e0, 0xe4eeec];
    for (let i = 0; i < this.leafMaterials.length; i++) {
      this.leafMaterials[i].color.setHex(isSnow ? snowLeafHex[i % 3] : baseLeafHex[i % 3]);
    }
    if (this.grassMat && this._lastSnowState !== isSnow) {
      this._lastSnowState = isSnow;
      this.grassMat.map = isSnow ? this.snowGrassTex : this.grassTex;
      this.grassMat.needsUpdate = true;
      for (const r of this.snowRoofMats) {
        r.mat.color.setHex(isSnow ? 0xe8eff5 : r.baseHex);
      }
    }
    const lampsLit = isNightish || isSnow;
    for (const bm of this.lampBulbMats) bm.color.setHex(lampsLit ? 0xffe49e : 0x8a8c88);
    for (const hl of this.lampHalos) hl.visible = lampsLit;
    for (const bl of this.bufferLampMats) bl.color.setHex(lampsLit ? 0xff3b30 : 0x6b1e1a);
    if (this.clockHands) {
      this.clockHands.minute.rotation.z = -((this.simMinutes % 60) / 60) * Math.PI * 2;
      this.clockHands.hour.rotation.z = -((this.simMinutes / 60) % 12 / 12) * Math.PI * 2;
    }

    // Gentle tree sway & river ripple shimmer
    const windStrength = atm === 'rainy_night' ? 0.14 : (isSnow ? 0.08 : 0.05);
    for (const f of this.treeFoliage) {
      f.position.x = f.userData.baseX + Math.sin(this.animTime * 1.9 + f.userData.phase) * windStrength;
    }
    if (this.riverMesh) {
      this.riverMesh.material.opacity = 0.82 + Math.sin(this.animTime * 2.6) * 0.07;
    }

    // Animated 3D Rain in Rainy Night mode
    if (this.rainPoints) {
      this.rainPoints.visible = atm === 'rainy_night';
      if (this.rainPoints.visible) {
        const posArr = this.rainPoints.geometry.attributes.position.array;
        for (let i = 1; i < posArr.length; i += 3) {
          posArr[i] -= 0.72;
          if (posArr[i] < 0) posArr[i] = 48;
        }
        this.rainPoints.geometry.attributes.position.needsUpdate = true;
      }
    }

    // Animated 3D Snowflakes in Winter Snow mode
    if (this.snowPoints) {
      this.snowPoints.visible = isSnow;
      if (isSnow) {
        const posArr = this.snowPoints.geometry.attributes.position.array;
        for (let i = 0; i < posArr.length; i += 3) {
          posArr[i] += Math.sin(this.animTime + i) * 0.03;
          posArr[i + 1] -= 0.16;
          if (posArr[i + 1] < 0) posArr[i + 1] = 48;
        }
        this.snowPoints.geometry.attributes.position.needsUpdate = true;
      }
    }

    // Working Level Crossing barriers & flashing red beacons
    const lc = this.network.levelCrossing;
    if (lc) {
      const closedFrac = lc.gateAngle; // 0 = open (raised), 1 = closed (horizontal)
      for (const g of this.crossingGates) {
        g.pivot.rotation.x = -(1 - closedFrac) * (Math.PI * 0.44);
      }
      const flashing = lc.active || closedFrac > 0.05;
      const blink = Math.floor(lc.flashTimer) % 2;
      for (const b of this.crossingBeacons) {
        const lit = flashing && (b.phase === blink);
        b.mat.color.setHex(lit ? 0xff2b2b : 0x3a1010);
      }
    }

    // Update Turntable angle
    if (this.turntableGroup) {
      this.turntableGroup.rotation.y = -this.network.turntable.currentAngle;
    }

    // Update Turnout & Signal colors
    for (const t of this.network.turnouts.values()) {
      const mat = this.turnoutIndicators.get(t.id);
      if (mat) mat.color.setHex(t.state === 'normal' ? 0x35d461 : 0xf2c94c);
    }
    for (const sig of this.network.signals) {
      const mat = this.signalLights.get(sig.id);
      if (mat) {
        mat.color.setHex(sig.aspect === 'red' ? 0xff3b30 : sig.aspect === 'amber' ? 0xff9f0a : 0x30d158);
      }
    }

    // Collect active vehicles and prune stale 3D meshes (e.g. after Reset)
    const activeVehicles = new Set();
    for (const lc of this.trainMgr.looseConsists) {
      for (const v of lc.vehicles) activeVehicles.add(v);
    }
    for (const train of this.trainMgr.trains) {
      for (const v of train.vehicles) activeVehicles.add(v);
    }
    for (const [v, g] of this.vehicleGroups.entries()) {
      if (!activeVehicles.has(v)) {
        this.scene.remove(g);
        this.interactiveMeshes = this.interactiveMeshes.filter(m => m.parent !== g);
        this.vehicleGroups.delete(v);
      }
    }

    // Update Rolling Stock 3D transforms
    const syncCoalMesh = (v, g) => {
      if (!g.userData.coalMesh) return;
      const load = v.coalLoad ?? 0.8;
      g.userData.coalMesh.visible = load > 0.15;
      g.userData.coalMesh.scale.y = Math.max(0.15, load);
      g.userData.coalMesh.position.y = 0.88 + load * 0.22;
    };
    for (const lc of this.trainMgr.looseConsists) {
      for (const v of lc.vehicles) {
        const g = this._getOrCreateVehicleMesh(v, -1);
        const p = to3D(v.x + v.derailOffsetX, v.y + v.derailOffsetY, v.z);
        g.position.copy(p);
        g.rotation.set(0, -v.angle + v.derailTilt, v.derailTilt * 0.5);
        syncCoalMesh(v, g);
      }
    }
    this.trainMgr.trains.forEach((train, idx) => {
      train._crankPhase = (train._crankPhase || 0) + train.speed * dt * 0.25;
      for (const v of train.vehicles) {
        const g = this._getOrCreateVehicleMesh(v, idx);
        const p = to3D(v.x + v.derailOffsetX, v.y + v.derailOffsetY, v.z);
        g.position.copy(p);
        g.rotation.set(0, -v.angle + v.derailTilt, v.derailTilt * 0.5);
        syncCoalMesh(v, g);
        if (g.userData.rods && g.userData.rods.length > 0) {
          const cx = Math.cos(train._crankPhase);
          const cy = Math.sin(train._crankPhase);
          for (const rod of g.userData.rods) {
            rod.position.x = rod.userData.baseX + cx * rod.userData.radius;
            rod.position.y = rod.userData.baseY + cy * rod.userData.radius;
          }
        }
      }
    });

    // Flickering orange firebox glow in steam cabs
    for (let i = 0; i < this.fireboxLights.length; i++) {
      const flick = 0.7 + 0.3 * Math.sin(this.animTime * 11 + i * 2.3);
      this.fireboxLights[i].color.setRGB(
        this.isDusk ? 1.0 * flick : 0.65 * flick,
        this.isDusk ? 0.38 * flick : 0.2 * flick,
        0.04
      );
    }

    // Gentle rising smoke from village cottage chimneys
    for (const puff of this.chimneyPuffs) {
      const cycle = (this.animTime * 0.22 + puff.userData.offset) % 1;
      puff.position.set(
        puff.userData.baseX + Math.sin(this.animTime + cycle * 4) * 0.25,
        puff.userData.baseY + cycle * 2.6,
        puff.userData.baseZ
      );
      const s = 0.6 + cycle * 1.1;
      puff.scale.set(s, s, s);
    }

    // Moving Road Traffic (stops at the barrier on warning; vehicles already
    // past the barrier clear the rails promptly). Only the actual rail area
    // blocks the barriers, not the long road approach between the gates.
    const lcState = this.network.levelCrossing;
    const crossingWarn = lcState && (lcState.active || lcState.gateAngle > 0.02);
    const RAIL_ENTRY = 50.5;
    const RAIL_EXIT = 67.5;
    const GATE_WEST = 48.2;
    const GATE_EAST = 69.2;
    let anyOnTracks = false;
    for (const rv of this.roadVehicles) {
      const x = rv.mesh.position.x;
      const step = rv.speed * dt;
      const inTrackZone = x > RAIL_ENTRY && x < RAIL_EXIT;
      if (inTrackZone) anyOnTracks = true;

      // A vehicle that has already passed its gate must clear the rails. One
      // still outside the gate waits at the stop line, even if that leaves it
      // between the stop line and the barrier rather than reversing.
      const approaching = rv.dir > 0 ? x < GATE_WEST : x > GATE_EAST;
      if (crossingWarn && approaching) {
        if (rv.dir > 0 && x < rv.stopX) rv.mesh.position.x = Math.min(rv.stopX, x + step);
        else if (rv.dir < 0 && x > rv.stopX) rv.mesh.position.x = Math.max(rv.stopX, x - step);
        continue;
      }

      const mult = (crossingWarn && !approaching) ? 2.4 : 1.0;
      rv.mesh.position.x += rv.dir * rv.speed * mult * dt;
      if (rv.dir > 0 && rv.mesh.position.x > rv.maxX) rv.mesh.position.x = rv.minX;
      if (rv.dir < 0 && rv.mesh.position.x < rv.minX) rv.mesh.position.x = rv.maxX;
    }
    if (lcState) lcState.roadClear = !anyOnTracks;

    // Update 3D Steam/Spark Particles
    while (this.particleMeshes.length < this.trainMgr.particles.length) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xeeeeea, transparent: true, opacity: 0.5 })
      );
      this.scene.add(m);
      this.particleMeshes.push(m);
    }
    for (let i = 0; i < this.particleMeshes.length; i++) {
      const m = this.particleMeshes[i];
      if (i < this.trainMgr.particles.length) {
        const p = this.trainMgr.particles[i];
        m.visible = true;
        const pos = to3D(p.x, p.y, 12 + (p.maxLife - p.life) * 8);
        m.position.copy(pos);
        const sc = p.size * 0.12;
        m.scale.set(sc, sc, sc);
        m.material.color.setHex(
          p.kind === 'diesel_smoke' ? 0x464a50 : (p.kind === 'smoke' ? 0xf2f2ef : 0xffdc5a)
        );
        const baseOp = p.kind === 'diesel_smoke' ? 0.42 : (p.kind === 'smoke' ? 0.48 : 0.95);
        m.material.opacity = Math.max(0, (p.life / p.maxLife) * baseOp);
      } else {
        m.visible = false;
      }
    }

    const fullW = this.canvas.clientWidth || 1;
    const fullH = this.canvas.clientHeight || 1;
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, fullW, fullH);
    this.renderer.render(this.scene, this.camera);

    // Picture-in-Picture (PiP) Live Driver's Cab Feed in bottom-right corner
    if (this.pipEnabled && this.camState.mode !== 'cab') {
      const t = this.trainMgr.trains[this.selectedTrainIdx];
      if (t && t.vehicles[0]) {
        const loco = t.vehicles.find(v => v.kind.startsWith('loco_')) || t.vehicles[0];
        const p = to3D(loco.x, loco.y, loco.z);
        const dirX = Math.cos(loco.angle);
        const dirZ = Math.sin(loco.angle);
        const cx = p.x + dirX * 1.15;
        const cy = p.y + 1.72;
        const cz = p.z + dirZ * 1.15;
        this.pipCamera.position.set(cx, cy, cz);
        this.pipCamera.lookAt(cx + dirX * 14, cy - 0.55, cz + dirZ * 14);
        const pipW = Math.min(280, Math.floor(fullW * 0.28));
        const pipH = Math.floor(pipW * 0.6);
        const pad = 14;
        this.pipCamera.aspect = pipW / pipH;
        this.pipCamera.updateProjectionMatrix();
        this.renderer.setScissorTest(true);
        this.renderer.setViewport(fullW - pipW - pad, pad, pipW, pipH);
        this.renderer.setScissor(fullW - pipW - pad, pad, pipW, pipH);
        this.renderer.render(this.scene, this.pipCamera);
        this.renderer.setScissorTest(false);
        this.renderer.setViewport(0, 0, fullW, fullH);
      }
    }

    this.renderMinimap();
  }

  renderMinimap() {
    const ctx = this.mctx;
    const w = this.minimap.width;
    const h = this.minimap.height;
    const mx = (x) => ((x - MINIMAP_BOUNDS.x) / MINIMAP_BOUNDS.w) * w;
    const my = (y) => ((y - MINIMAP_BOUNDS.y) / MINIMAP_BOUNDS.h) * h;

    ctx.clearRect(0, 0, w, h);

    for (const seg of this.network.segments.values()) {
      const blk = this.network.blocks.get(seg.blockId);
      const occ = blk && blk.occupied;
      ctx.strokeStyle = occ ? '#e88d2a' : '#2d5940';
      ctx.lineWidth = occ ? 2.6 : 1.7;
      ctx.beginPath();
      seg.samples.forEach((p, i) => {
        if (i === 0) ctx.moveTo(mx(p.x), my(p.y));
        else ctx.lineTo(mx(p.x), my(p.y));
      });
      ctx.stroke();
    }

    // Signaller reservations: active routes in their train colour, pending in amber.
    if (this.routeManager) {
      for (const route of this.routeManager.routes.values()) {
        if (route.state === 'active') {
          ctx.strokeStyle = route.color;
          ctx.lineWidth = 3.4;
          ctx.globalAlpha = 0.9;
          ctx.setLineDash([]);
        } else if (route.state === 'pending') {
          ctx.strokeStyle = '#f2d14b';
          ctx.lineWidth = 2.4;
          ctx.globalAlpha = 0.75;
          ctx.setLineDash([5, 4]);
        } else {
          continue;
        }
        for (const sid of route.segIds) {
          if (route.releasedSegs.has(sid)) continue;
          const seg = this.network.segments.get(sid);
          if (!seg) continue;
          ctx.beginPath();
          seg.samples.forEach((p, i) => {
            if (i === 0) ctx.moveTo(mx(p.x), my(p.y));
            else ctx.lineTo(mx(p.x), my(p.y));
          });
          ctx.stroke();
        }
        const target = this.network.segments.get(route.targetSeg);
        if (target) {
          const p = target.samples[Math.floor(target.samples.length * 0.55)];
          ctx.globalAlpha = 1;
          ctx.setLineDash([]);
          ctx.fillStyle = route.state === 'active' ? route.color : '#f2d14b';
          ctx.beginPath();
          ctx.arc(mx(p.x), my(p.y), 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.setLineDash([]);
    }

    for (const t of this.network.turnouts.values()) {
      const node = this.network.nodes.get(t.id);
      if (!node) continue;
      ctx.fillStyle = t.state === 'normal' ? '#35d461' : '#f2d14b';
      ctx.fillRect(mx(node.x) - 3, my(node.y) - 3, 6, 6);
    }

    for (const sig of this.network.signals) {
      if (sig._screenX == null) continue;
      ctx.fillStyle = sig.aspect === 'red' ? '#ff3b30' : sig.aspect === 'amber' ? '#ff9f0a' : '#35d461';
      ctx.beginPath();
      ctx.arc(mx(sig._screenX), my(sig._screenY), 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    this.trainMgr.trains.forEach((t, idx) => {
      const lead = t.vehicles[0];
      ctx.fillStyle = t.derailed ? '#ff3b30' : idx === this.selectedTrainIdx ? '#fff' : '#8fd3ff';
      ctx.beginPath();
      ctx.arc(mx(lead.x), my(lead.y), 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}
