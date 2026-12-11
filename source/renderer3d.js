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
    this._initTextures();
    this._initRollingStockAssets();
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
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd8cfc2);
    this.scene.fog = new THREE.Fog(0xd8cfc2, 200, 400);

    // Lightweight procedural room/attic PMREM environment map for glossy paint, brass & steel rails
    this.scene.environment = this._createProceduralEnvMap();

    this.camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.5, 500);
    this.raycaster = new THREE.Raycaster();

    // Balanced Miniature-Studio Lighting: low ambient for real shadow depth, warm key + cool rim
    this.ambientLight = new THREE.AmbientLight(0xfff1dc, 0.18);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xfff0d4, 0x2a2118, 0.48);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe9c8, 1.55);
    this.sunLight.position.set(42, 68, 36);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 15;
    this.sunLight.shadow.camera.far = 200;
    // Tight shadow frustum fitted to the 148x84 baseboard for crisp shadows
    this.sunLight.shadow.camera.left = -82;
    this.sunLight.shadow.camera.right = 82;
    this.sunLight.shadow.camera.top = 56;
    this.sunLight.shadow.camera.bottom = -56;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.035;
    this.scene.add(this.sunLight);

    // Subtle cool sky fill/rim from opposite side to sculpt locomotive curves
    this.rimLight = new THREE.DirectionalLight(0xb5d3f5, 0.28);
    this.rimLight.position.set(-55, 38, -42);
    this.scene.add(this.rimLight);
  }

  _createProceduralEnvMap() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x2c241d);

    const wallMat = new THREE.MeshBasicMaterial({ color: 0x5c4f41, side: THREE.BackSide });
    const roomBox = new THREE.Mesh(new THREE.BoxGeometry(40, 24, 40), wallMat);
    envScene.add(roomBox);

    // Warm overhead attic/room softbox panels
    const ceilingLightMat = new THREE.MeshBasicMaterial({ color: 0xfff3dc });
    const panelGeo = new THREE.PlaneGeometry(14, 7);
    for (const [px, pz] of [[-8, -5], [8, 5]]) {
      const p = new THREE.Mesh(panelGeo, ceilingLightMat);
      p.position.set(px, 11.8, pz);
      p.rotation.x = Math.PI / 2;
      envScene.add(p);
    }

    // Soft cool daylight window panel on one side for metallic rail & clearcoat highlights
    const winPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 9),
      new THREE.MeshBasicMaterial({ color: 0xd8ecff })
    );
    winPanel.position.set(0, 3, -19.8);
    envScene.add(winPanel);

    // Warm dark floor bounce
    const floorPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshBasicMaterial({ color: 0x2a1f16 })
    );
    floorPanel.position.y = -11.8;
    floorPanel.rotation.x = -Math.PI / 2;
    envScene.add(floorPanel);

    const envRT = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    roomBox.geometry.dispose();
    wallMat.dispose();
    panelGeo.dispose();
    ceilingLightMat.dispose();
    winPanel.geometry.dispose();
    winPanel.material.dispose();
    floorPanel.geometry.dispose();
    floorPanel.material.dispose();
    return envRT.texture;
  }

  _makePBRTextures(width, height, repeatX, repeatY, drawFn) {
    const diffC = document.createElement('canvas');
    diffC.width = width;
    diffC.height = height;
    const bumpC = document.createElement('canvas');
    bumpC.width = width;
    bumpC.height = height;

    drawFn(diffC.getContext('2d'), bumpC.getContext('2d'), width, height);

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy() || 1);
    const map = new THREE.CanvasTexture(diffC);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeatX, repeatY);
    map.anisotropy = maxAniso;
    map.encoding = THREE.sRGBEncoding;

    const bumpMap = new THREE.CanvasTexture(bumpC);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(repeatX, repeatY);
    bumpMap.anisotropy = maxAniso;

    return { map, bumpMap };
  }

  _initTextures() {
    // 1. Rich Mottled Static-Grass Flocking (deep English meadow greens + soil/moss)
    const grassPair = this._makePBRTextures(256, 256, 10, 6, (ctx, bctx, w, h) => {
      ctx.fillStyle = '#294818';
      ctx.fillRect(0, 0, w, h);
      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, w, h);
      // Soft earth/moss patches
      for (let i = 0; i < 45; i++) {
        const x = Math.random() * w, y = Math.random() * h, r = 10 + Math.random() * 26;
        const g = ctx.createRadialGradient(x, y, 1, x, y, r);
        const isSoil = Math.random() < 0.25;
        g.addColorStop(0, isSoil ? 'rgba(62,48,28,0.42)' : 'rgba(28,58,18,0.45)');
        g.addColorStop(1, 'rgba(41,72,24,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // Fine static-grass flocking fibres
      const tones = ['#1b350f', '#244415', '#30561c', '#3d6623', '#4b6c29', '#3f3823'];
      for (let i = 0; i < 9000; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        ctx.fillStyle = tones[Math.floor(Math.random() * tones.length)];
        ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
        const bv = 90 + Math.floor(Math.random() * 110);
        bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bctx.fillRect(x, y, 2, 2);
      }
    });
    this.grassTex = grassPair.map;
    this.grassBump = grassPair.bumpMap;

    // 2. Winter Snow Flocking
    const snowPair = this._makePBRTextures(256, 256, 10, 6, (ctx, bctx, w, h) => {
      ctx.fillStyle = '#cfdbe6';
      ctx.fillRect(0, 0, w, h);
      bctx.fillStyle = '#888888';
      bctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 6500; i++) {
        const r = Math.random();
        const x = Math.random() * w, y = Math.random() * h;
        ctx.fillStyle = r < 0.2 ? '#a9bccd' : r < 0.6 ? '#e5eef6' : '#f7fbff';
        ctx.fillRect(x, y, 2, 2);
        const bv = 110 + Math.floor(Math.random() * 90);
        bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bctx.fillRect(x, y, 2, 2);
      }
    });
    this.snowGrassTex = snowPair.map;

    // 3. Granite Ballast Gravel
    const ballastPair = this._makePBRTextures(128, 128, 1, 2, (ctx, bctx, w, h) => {
      ctx.fillStyle = '#474542';
      ctx.fillRect(0, 0, w, h);
      bctx.fillStyle = '#707070';
      bctx.fillRect(0, 0, w, h);
      const chips = ['#2a2928', '#3c3a37', '#56524c', '#6a645b', '#7d7365', '#5d4d3d'];
      for (let i = 0; i < 3600; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        const sz = 1 + Math.random() * 2.2;
        ctx.fillStyle = chips[Math.floor(Math.random() * chips.length)];
        ctx.fillRect(x, y, sz, sz);
        const bv = 60 + Math.floor(Math.random() * 175);
        bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bctx.fillRect(x, y, sz, sz);
      }
    });

    // 4. Deep Weathered Victorian Red Brick
    const brickPair = this._makePBRTextures(256, 256, 3, 2, (ctx, bctx, w, h) => {
      ctx.fillStyle = '#746c60'; // mortar
      ctx.fillRect(0, 0, w, h);
      bctx.fillStyle = '#383838'; // recessed mortar
      bctx.fillRect(0, 0, w, h);
      const bh = 16, bw = 32;
      for (let row = 0; row < h / bh; row++) {
        const offset = (row % 2) * (bw / 2);
        for (let col = -1; col <= w / bw; col++) {
          const x = col * bw + offset;
          const y = row * bh;
          const shade = (Math.random() - 0.5) * 24;
          const r = Math.min(255, Math.max(0, 122 + shade));
          const g = Math.min(255, Math.max(0, 38 + shade * 0.45));
          const b = Math.min(255, Math.max(0, 26 + shade * 0.35));
          ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
          ctx.fillRect(x + 2, y + 2, bw - 3, bh - 3);
          const bv = 185 + Math.floor(Math.random() * 45);
          bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
          bctx.fillRect(x + 2, y + 2, bw - 3, bh - 3);
        }
      }
      // Subtle coal-soot weathering near top/bottom
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = 'rgba(22,18,16,0.16)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 3, 2);
      }
    });

    // 5. Soot-Stained Coursed Yorkshire Stone Blocks (Viaduct & Tunnel Portals)
    const stonePair = this._makePBRTextures(256, 256, 4, 2, (ctx, bctx, w, h) => {
      ctx.fillStyle = '#47423b';
      ctx.fillRect(0, 0, w, h);
      bctx.fillStyle = '#2d2d2d';
      bctx.fillRect(0, 0, w, h);
      const bh = 32, bw = 48;
      for (let row = 0; row < h / bh; row++) {
        const offset = (row % 2) * (bw / 2);
        for (let col = -1; col <= w / bw + 1; col++) {
          const x = col * bw + offset;
          const y = row * bh;
          const v = 112 + (Math.random() - 0.5) * 32;
          ctx.fillStyle = `rgb(${(v * 1.05) | 0},${(v * 0.99) | 0},${(v * 0.88) | 0})`;
          ctx.fillRect(x + 2, y + 2, bw - 3, bh - 3);
          const bv = 175 + Math.floor(Math.random() * 55);
          bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
          bctx.fillRect(x + 2, y + 2, bw - 3, bh - 3);
        }
      }
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(25,22,18,0.18)' : 'rgba(180,170,150,0.1)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
      }
    });

    // 6. Welsh Slate Roof Tiles
    const slatePair = this._makePBRTextures(256, 256, 4, 3, (ctx, bctx, w, h) => {
      ctx.fillStyle = '#23282e';
      ctx.fillRect(0, 0, w, h);
      bctx.fillStyle = '#404040';
      bctx.fillRect(0, 0, w, h);
      const th = 16, tw = 24;
      for (let row = 0; row < h / th; row++) {
        const offset = (row % 2) * (tw / 2);
        for (let col = -1; col <= w / tw + 1; col++) {
          const x = col * tw + offset;
          const y = row * th;
          const s = (Math.random() - 0.5) * 18;
          ctx.fillStyle = `rgb(${(52 + s) | 0},${(58 + s) | 0},${(66 + s) | 0})`;
          ctx.fillRect(x + 1, y + 1, tw - 2, th - 2);
          bctx.fillStyle = `rgb(${(175 + s) | 0},${(175 + s) | 0},${(175 + s) | 0})`;
          bctx.fillRect(x + 1, y + 1, tw - 2, th - 2);
        }
      }
    });

    // 7. Weathered Timber / Creosoted Sleepers
    const timberPair = this._makePBRTextures(128, 128, 2, 1, (ctx, bctx, w, h) => {
      ctx.fillStyle = '#38291d';
      ctx.fillRect(0, 0, w, h);
      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        const d = (Math.random() - 0.5) * 20;
        ctx.fillStyle = `rgb(${(54 + d) | 0},${(39 + d * 0.7) | 0},${(27 + d * 0.5) | 0})`;
        ctx.fillRect(0, y, w, 2);
        const bv = 100 + Math.floor(Math.random() * 90);
        bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bctx.fillRect(0, y, w, 2);
      }
    });

    // 8. Platform Paving with Crisp White Safety Edging
    const platPair = this._makePBRTextures(256, 128, 8, 1, (ctx, bctx, w, h) => {
      ctx.fillStyle = '#8a8378';
      ctx.fillRect(0, 0, w, h);
      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, w, h);
      // Flagstone grid
      for (let x = 0; x < w; x += 32) {
        for (let y = 0; y < h; y += 32) {
          const s = (Math.random() - 0.5) * 14;
          ctx.fillStyle = `rgb(${(136 + s) | 0},${(130 + s) | 0},${(119 + s) | 0})`;
          ctx.fillRect(x + 1, y + 1, 30, 30);
          bctx.fillStyle = '#c8c8c8';
          bctx.fillRect(x + 1, y + 1, 30, 30);
        }
      }
      // Subtle tarmac/grit speckle
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(30,28,25,0.12)' : 'rgba(220,215,205,0.1)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      // White platform safety lines near both long edges
      ctx.fillStyle = '#eae5d8';
      ctx.fillRect(0, 5, w, 6);
      ctx.fillRect(0, h - 11, w, 6);
    });

    // 9. Furrowed Tree Bark
    const barkPair = this._makePBRTextures(64, 128, 2, 2, (ctx, bctx, w, h) => {
      ctx.fillStyle = '#3f2b1c';
      ctx.fillRect(0, 0, w, h);
      bctx.fillStyle = '#707070';
      bctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 3) {
        const d = (Math.random() - 0.5) * 24;
        ctx.fillStyle = `rgb(${(62 + d) | 0},${(43 + d * 0.7) | 0},${(28 + d * 0.5) | 0})`;
        ctx.fillRect(x, 0, 3, h);
        const bv = 70 + Math.floor(Math.random() * 140);
        bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bctx.fillRect(x, 0, 2, h);
      }
    });

    this.pbr = {
      ballast: ballastPair,
      brick: brickPair,
      stone: stonePair,
      slate: slatePair,
      timber: timberPair,
      platform: platPair,
      bark: barkPair
    };
  }

  _createGrassTexture() {
    return this.grassTex;
  }

  _createSnowGrassTexture() {
    return this.snowGrassTex;
  }

  _createBallastTexture() {
    return this.pbr.ballast.map;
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
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  _createWoodFloorTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#9c7146';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? '#92673e' : '#a4794d';
      ctx.fillRect(0, y, 256, 30);
      ctx.fillStyle = '#6f4c2b';
      ctx.fillRect(0, y + 30, 256, 2);
      const offset = (y / 32) % 2 === 0 ? 64 : 160;
      ctx.fillRect(offset, y, 2, 32);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 8);
    tex.encoding = THREE.sRGBEncoding;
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
    const ctex = new THREE.CanvasTexture(c);
    ctex.encoding = THREE.sRGBEncoding;
    return ctex;
  }

  _createWallpaperTexture() {
    // Rich British heritage Georgian stripe wallpaper with subtle gold pinstripe & damask diamond
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3b4a44'; // Deep heritage Brunswick slate-sage
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = '#313f39';
      ctx.fillRect(x, 0, 14, 256);
      ctx.fillStyle = 'rgba(205, 174, 108, 0.22)'; // Subtle antique gold pinstripe
      ctx.fillRect(x + 14, 0, 1.5, 256);
    }
    // Repeating subtle damask diamond motif
    ctx.strokeStyle = 'rgba(215, 190, 130, 0.16)';
    ctx.lineWidth = 1.5;
    for (let x = 23; x < 256; x += 32) {
      for (let y = 24; y < 256; y += 48) {
        ctx.beginPath();
        ctx.moveTo(x, y - 9);
        ctx.lineTo(x + 6, y);
        ctx.lineTo(x, y + 9);
        ctx.lineTo(x - 6, y);
        ctx.closePath();
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 3);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  _createPosterTexture(title, subtitle, skyTop, skyBot, accentHex) {
    // Procedural vintage British railway travel poster artwork
    const c = document.createElement('canvas');
    c.width = 320; c.height = 220;
    const ctx = c.getContext('2d');

    // Cream poster border
    ctx.fillStyle = '#ede3cc';
    ctx.fillRect(0, 0, 320, 220);

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 12, 0, 140);
    sky.addColorStop(0, skyTop);
    sky.addColorStop(1, skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(12, 12, 296, 135);

    // Sun / moon disc
    ctx.fillStyle = 'rgba(255, 232, 165, 0.85)';
    ctx.beginPath();
    ctx.arc(248, 52, 22, 0, Math.PI * 2);
    ctx.fill();

    // Rolling Yorkshire hills
    ctx.fillStyle = '#2d4d2a';
    ctx.beginPath();
    ctx.moveTo(12, 147);
    ctx.quadraticCurveTo(95, 86, 185, 128);
    ctx.quadraticCurveTo(255, 92, 308, 122);
    ctx.lineTo(308, 147);
    ctx.closePath();
    ctx.fill();

    // Silhouette 5-arch stone viaduct + express steam plume
    ctx.fillStyle = '#3a322a';
    ctx.fillRect(12, 118, 296, 10);
    for (let x = 22; x < 300; x += 48) {
      ctx.fillRect(x, 128, 12, 20);
    }
    ctx.fillStyle = '#181a1c';
    ctx.fillRect(110, 106, 95, 12); // train silhouette
    ctx.fillStyle = 'rgba(248, 244, 236, 0.82)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(105 - i * 13, 98 - i * 5, 7 + i * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Coloured title banner at bottom
    ctx.fillStyle = accentHex;
    ctx.fillRect(12, 149, 296, 59);
    ctx.fillStyle = '#f8f1dd';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 160, 176);
    ctx.fillStyle = '#f0d27a';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(subtitle, 160, 196);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  _buildChair(x, z, rotY, fabricHex) {
    const g = new THREE.Group();
    const legMat = new THREE.MeshStandardMaterial({ color: 0x4f331b, roughness: 0.6 });
    const brassFootMat = new THREE.MeshStandardMaterial({ color: 0xc9a33a, metalness: 0.75, roughness: 0.3 });
    const fabMat = new THREE.MeshStandardMaterial({ color: fabricHex, roughness: 0.88, envMapIntensity: 0.3 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: fabricHex, roughness: 0.92, envMapIntensity: 0.25 });

    // 4 Tapered Mid-Century Oak Legs (~13 cm / 4.5 units tall) with brass ferrules
    for (const [lx, lz] of [[-12.2, -11.8], [12.2, -11.8], [-12.2, 11.8], [12.2, 11.8]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.58, 4.5, 10), legMat);
      leg.position.set(lx, 2.25, lz);
      leg.castShadow = true;
      g.add(leg);
      const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.56, 0.8, 10), brassFootMat);
      ferrule.position.set(lx, 0.4, lz);
      g.add(ferrule);
    }

    // Upholstered Base Deck (Y = 4.5 to 10.2)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(30, 5.7, 29), fabMat);
    deck.position.set(0, 7.35, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    // Plush Seat Cushion (top at Y = 15.6 -> ~44 cm seat height)
    const seat = new THREE.Mesh(new THREE.BoxGeometry(22.5, 5.4, 24.5), cushionMat);
    seat.position.set(0, 12.9, 1.4);
    seat.castShadow = true;
    seat.receiveShadow = true;
    g.add(seat);

    // Structured Backrest Frame + Angled Back Cushion (top at Y = 31 -> ~89 cm)
    const backFrame = new THREE.Mesh(new THREE.BoxGeometry(30, 20.5, 5.2), fabMat);
    backFrame.position.set(0, 20.2, -11.9);
    backFrame.castShadow = true;
    backFrame.receiveShadow = true;
    g.add(backFrame);

    const backCushion = new THREE.Mesh(new THREE.BoxGeometry(22, 16.5, 5.2), cushionMat);
    backCushion.position.set(0, 21.8, -7.8);
    backCushion.rotation.x = -0.14;
    backCushion.castShadow = true;
    g.add(backCushion);

    // Padded Armrests (~62 cm / 21.8 units high)
    for (const ax of [-13.1, 13.1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(3.8, 11.6, 28.5), fabMat);
      arm.position.set(ax, 16.0, 0);
      arm.castShadow = true;
      arm.receiveShadow = true;
      g.add(arm);
      const armCap = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 28.5, 10), fabMat);
      armCap.rotation.x = Math.PI / 2;
      armCap.position.set(ax, 21.8, 0);
      armCap.castShadow = true;
      g.add(armCap);
    }

    // Small Accent Lumbar Pillow
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.9 });
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(12, 7.5, 3.2), pillowMat);
    pillow.position.set(0, 19.2, -4.4);
    pillow.rotation.x = -0.22;
    pillow.rotation.z = 0.05;
    pillow.castShadow = true;
    g.add(pillow);

    g.position.set(x, -28, z);
    g.rotation.y = rotY;
    this.scene.add(g);
  }

  _buildEnvironment() {
    // 1. Rich Oak Hardwood Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(250, 190),
      new THREE.MeshStandardMaterial({ map: this._createWoodFloorTexture(), roughness: 0.58, envMapIntensity: 0.5 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -28;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // 2. Woven Heritage Area Rug underneath the layout
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(184, 0.25, 116),
      new THREE.MeshStandardMaterial({ map: this._createCarpetTexture(), color: 0x9c8672, roughness: 0.95, envMapIntensity: 0.2 })
    );
    rug.position.set(0, -27.85, 0);
    rug.receiveShadow = true;
    this.scene.add(rug);

    // 3. Heritage Living Room Walls: Georgian Wallpaper + Oak Wainscoting, Dado Rail & Cornice
    const wallMat = new THREE.MeshStandardMaterial({ map: this._createWallpaperTexture(), roughness: 0.88, envMapIntensity: 0.25 });
    const wainscotMat = new THREE.MeshStandardMaterial({ color: 0x4b3320, roughness: 0.68, envMapIntensity: 0.35 });
    const dadoMat = new THREE.MeshStandardMaterial({ color: 0x3b2616, roughness: 0.55, envMapIntensity: 0.45 });
    const corniceMat = new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.6, envMapIntensity: 0.3 });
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

      // Lower Oak Wainscoting Panelling (from floor Y=-28 up to dado Y=-8)
      const wainscot = new THREE.Mesh(new THREE.BoxGeometry(ws.w, 20, 0.6), wainscotMat);
      wainscot.position.set(ws.x, -18, ws.z);
      wainscot.rotation.y = ws.ry;
      wainscot.receiveShadow = true;
      this.scene.add(wainscot);

      // Dark Oak Dado Rail at Y=-8
      const dado = new THREE.Mesh(new THREE.BoxGeometry(ws.w, 1.4, 1.2), dadoMat);
      dado.position.set(ws.x, -8, ws.z);
      dado.rotation.y = ws.ry;
      this.scene.add(dado);

      // Skirting Board at Floor
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(ws.w, 2.8, 1.0), dadoMat);
      skirt.position.set(ws.x, -26.6, ws.z);
      skirt.rotation.y = ws.ry;
      this.scene.add(skirt);

      // Crown Cornice Moulding along Ceiling
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(ws.w, 2.2, 1.4), corniceMat);
      cornice.position.set(ws.x, 52.8, ws.z);
      cornice.rotation.y = ws.ry;
      this.scene.add(cornice);
    }

    // 4. Large Picture Window, Sill, Radiator & Pleated Velvet Curtains (North Wall)
    this.windowGlassMat = new THREE.MeshBasicMaterial({ color: 0xaed4f2 });
    const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(50, 44), this.windowGlassMat);
    winGlass.position.set(0, 21, -94.4);
    this.scene.add(winGlass);

    // Window Frame, Transom, Mullions & Projecting Sill Ledge
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xebe4d4, roughness: 0.52 });
    for (const [fx, fy, fw, fh] of [
      [0, 43.6, 52.4, 1.4], [0, -1.4, 52.4, 1.5], [-25.5, 21, 1.4, 46.4], [25.5, 21, 1.4, 46.4],
      [0, 21, 0.9, 44], [0, 31, 50, 0.85]
    ]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 1.0), frameMat);
      bar.position.set(fx, fy, -94.1);
      this.scene.add(bar);
    }
    const winSill = new THREE.Mesh(new THREE.BoxGeometry(56, 1.2, 3.6), frameMat);
    winSill.position.set(0, -1.9, -93.0);
    winSill.castShadow = true;
    this.scene.add(winSill);

    // Classic White Column Radiator under the Window
    const radMat = new THREE.MeshStandardMaterial({ color: 0xe9e6de, roughness: 0.38, metalness: 0.15 });
    const radGroup = new THREE.Group();
    for (let i = -8; i <= 8; i++) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.5, 16.5, 2.8), radMat);
      col.position.set(i * 2.15, 8.25, 0);
      col.castShadow = true;
      radGroup.add(col);
    }
    const radTopPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 37, 8), radMat);
    radTopPipe.rotation.z = Math.PI / 2;
    radTopPipe.position.set(0, 15.6, 0);
    radGroup.add(radTopPipe);
    const radBotPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 37, 8), radMat);
    radBotPipe.rotation.z = Math.PI / 2;
    radBotPipe.position.set(0, 1.0, 0);
    radGroup.add(radBotPipe);
    radGroup.position.set(0, -24.5, -92.5);
    this.scene.add(radGroup);

    const brassRailMat = new THREE.MeshStandardMaterial({ color: 0xd9b040, metalness: 0.88, roughness: 0.22 });
    const curtainPole = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 74, 12), brassRailMat);
    curtainPole.rotation.z = Math.PI / 2;
    curtainPole.position.set(0, 46.2, -92.4);
    this.scene.add(curtainPole);
    for (const fx of [-37.6, 37.6]) {
      const finial = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 10), brassRailMat);
      finial.position.set(fx, 46.2, -92.4);
      this.scene.add(finial);
    }

    // Floor-Length Pleated Velvet Curtains (from pole Y=46.2 down to floor Y=-28)
    const curtainMat = new THREE.MeshStandardMaterial({ color: 0x6e1f24, roughness: 0.88, envMapIntensity: 0.25 });
    for (const side of [-1, 1]) {
      const cx = side * 30.5;
      for (let p = -2; p <= 2; p++) {
        const pleat = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.55, 74, 10), curtainMat);
        pleat.position.set(cx + p * 1.9, 9.0, -92.6 + (p % 2 === 0 ? 0.35 : -0.2));
        pleat.castShadow = true;
        this.scene.add(pleat);
      }
    }

    // 5. Framed Vintage British Railway Travel Posters (North, West & East Walls)
    const artFrameMat = new THREE.MeshStandardMaterial({ color: 0x2b1d12, roughness: 0.55 });
    const posterSpecs = [
      { x: -124.2, y: 14, z: 0, ry: Math.PI / 2, w: 22, h: 15, title: 'YORKSHIRE DALES', sub: 'BY RAIL TO OAKWORTH', s1: '#1e4a7a', s2: '#e6a55c', acc: '#1a5230' },
      { x: 124.2, y: 14, z: 0, ry: -Math.PI / 2, w: 22, h: 15, title: 'EAST COAST EXPRESS', sub: 'LONDON TO EDINBURGH', s1: '#122f5e', s2: '#d67e46', acc: '#7a1f24' },
      { x: -64, y: 15, z: -94.2, ry: 0, w: 20, h: 14, title: 'SCOTSMAN FLYER', sub: 'NON-STOP HERITAGE LINE', s1: '#1c4f6b', s2: '#f0c478', acc: '#1c4d2c' },
      { x: 64, y: 15, z: -94.2, ry: 0, w: 20, h: 14, title: 'WESTERN RIVIERA', sub: 'STEAM ACROSS THE VIADUCT', s1: '#263a66', s2: '#e39452', acc: '#5e2c1b' }
    ];
    for (const ps of posterSpecs) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(ps.w + 1.8, ps.h + 1.8, 0.7), artFrameMat);
      f.position.set(ps.x, ps.y, ps.z);
      f.rotation.y = ps.ry;
      f.castShadow = true;
      this.scene.add(f);

      const pTex = this._createPosterTexture(ps.title, ps.sub, ps.s1, ps.s2, ps.acc);
      const pMat = new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.45, envMapIntensity: 0.35 });
      const c = new THREE.Mesh(new THREE.BoxGeometry(ps.w, ps.h, 0.82), pMat);
      c.position.set(ps.x, ps.y, ps.z);
      c.rotation.y = ps.ry;
      this.scene.add(c);
    }

    // 6. Realistic 3-Seater Sofa (South wall facing table: ~217cm W x 91cm D x 88cm H -> 76x32x31 units)
    const sofaGroup = new THREE.Group();
    const sofaLegMat = new THREE.MeshStandardMaterial({ color: 0x4f331b, roughness: 0.6 });
    const sofaFab = new THREE.MeshStandardMaterial({ color: 0x3b5266, roughness: 0.88, envMapIntensity: 0.25 });
    const sofaCushMat = new THREE.MeshStandardMaterial({ color: 0x435d73, roughness: 0.92, envMapIntensity: 0.22 });
    // Tapered oak legs (~13cm / 4.5 units)
    for (const [lx, lz] of [[-34, -12.5], [34, -12.5], [-34, 12.5], [34, 12.5], [0, 12.5]]) {
      const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.6, 4.5, 10), sofaLegMat);
      sl.position.set(lx, 2.25, lz);
      sl.castShadow = true;
      sofaGroup.add(sl);
    }
    // Upholstered base deck (Y = 4.5 to 10.5)
    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(75, 6.0, 31), sofaFab);
    sofaBase.position.set(0, 7.5, 0);
    sofaBase.castShadow = true;
    sofaBase.receiveShadow = true;
    sofaGroup.add(sofaBase);
    // 3 individual seat cushions (top at Y = 15.6 -> ~44cm seat height)
    for (const cx of [-22, 0, 22]) {
      const seatCush = new THREE.Mesh(new THREE.BoxGeometry(21.4, 5.2, 25.5), sofaCushMat);
      seatCush.position.set(cx, 13.0, -1.8);
      seatCush.castShadow = true;
      seatCush.receiveShadow = true;
      sofaGroup.add(seatCush);
    }
    // Backrest frame + 3 angled back cushions (top at Y = 31 -> ~89cm)
    const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(75, 20.5, 5.5), sofaFab);
    sofaBack.position.set(0, 20.2, 12.6);
    sofaBack.castShadow = true;
    sofaBack.receiveShadow = true;
    sofaGroup.add(sofaBack);
    for (const cx of [-22, 0, 22]) {
      const backCush = new THREE.Mesh(new THREE.BoxGeometry(21.2, 16.2, 5.4), sofaCushMat);
      backCush.position.set(cx, 21.8, 8.2);
      backCush.rotation.x = 0.14;
      backCush.castShadow = true;
      sofaGroup.add(backCush);
    }
    // Padded armrests
    for (const sx of [-35.2, 35.2]) {
      const sArm = new THREE.Mesh(new THREE.BoxGeometry(4.6, 11.6, 30.8), sofaFab);
      sArm.position.set(sx, 16.0, 0);
      sArm.castShadow = true;
      sArm.receiveShadow = true;
      sofaGroup.add(sArm);
      const armTop = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 30.8, 10), sofaFab);
      armTop.rotation.x = Math.PI / 2;
      armTop.position.set(sx, 21.8, 0);
      armTop.castShadow = true;
      sofaGroup.add(armTop);
    }
    // Accent throw pillows
    for (const [px, rotZ, col] of [[-29, -0.18, 0xc78938], [29, 0.18, 0xb55945]]) {
      const pil = new THREE.Mesh(
        new THREE.BoxGeometry(10.5, 10.5, 3.6),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 })
      );
      pil.position.set(px, 20.0, 4.4);
      pil.rotation.set(0.24, px < 0 ? 0.35 : -0.35, rotZ);
      pil.castShadow = true;
      sofaGroup.add(pil);
    }
    sofaGroup.position.set(0, -28, 74);
    this.scene.add(sofaGroup);

    // Oak Side Table beside the Sofa (West side) with Mug & Railway Magazine
    const sideTable = new THREE.Group();
    const oakMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.62 });
    const stTop = new THREE.Mesh(new THREE.BoxGeometry(18, 1.3, 18), oakMat);
    stTop.position.set(0, 18.6, 0);
    stTop.castShadow = true;
    stTop.receiveShadow = true;
    sideTable.add(stTop);
    for (const [lx, lz] of [[-7.2, -7.2], [7.2, -7.2], [-7.2, 7.2], [7.2, 7.2]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.5, 18.2, 8), oakMat);
      leg.position.set(lx, 9.1, lz);
      leg.castShadow = true;
      sideTable.add(leg);
    }
    const mag = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.35, 9.8),
      new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.7 })
    );
    mag.position.set(-2.2, 19.45, 1.2);
    mag.rotation.y = 0.25;
    sideTable.add(mag);
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.2, 2.8, 12),
      new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.35 })
    );
    mug.position.set(4.2, 20.65, -2.5);
    mug.castShadow = true;
    sideTable.add(mug);
    sideTable.position.set(-54, -28, 72);
    this.scene.add(sideTable);

    this._buildChair(-100, 12, Math.PI * 0.45, 0xc78938); // Mustard Armchair (West)
    this._buildChair(100, -14, -Math.PI * 0.55, 0xb55945); // Terracotta Armchair (East)

    // 7. Tall Heritage Bookcase (West Wall: ~125cm W x 37cm D x 194cm H -> 44x13x68 units)
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x563c26, roughness: 0.68 });
    const bkGroup = new THREE.Group();
    // Back panel & plinth & crown
    const bkBack = new THREE.Mesh(new THREE.BoxGeometry(1.0, 66, 43), shelfMat);
    bkBack.position.set(-5.8, 34, 0);
    bkGroup.add(bkBack);
    const bkPlinth = new THREE.Mesh(new THREE.BoxGeometry(12.2, 3.2, 44), shelfMat);
    bkPlinth.position.set(0, 1.6, 0);
    bkGroup.add(bkPlinth);
    const bkCrown = new THREE.Mesh(new THREE.BoxGeometry(13.8, 2.4, 45.6), shelfMat);
    bkCrown.position.set(0.3, 66.8, 0);
    bkCrown.castShadow = true;
    bkGroup.add(bkCrown);
    // Side uprights
    for (const sz of [-21.4, 21.4]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(12.6, 65, 1.4), shelfMat);
      side.position.set(0, 33.5, sz);
      side.castShadow = true;
      side.receiveShadow = true;
      bkGroup.add(side);
    }
    // 5 Shelves
    const shelfYs = [3.6, 18.5, 33.5, 48.5, 64.5];
    for (const sy of shelfYs) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.3, 41.6), shelfMat);
      sh.position.set(0, sy, 0);
      sh.castShadow = true;
      sh.receiveShadow = true;
      bkGroup.add(sh);
    }
    // Books across shelves
    const bookColors = [0x9e3630, 0x2d5a78, 0xc49535, 0x3b6944, 0xd9cfbe, 0x6b3a54, 0x455363];
    for (let row = 0; row < 3; row++) {
      const baseY = shelfYs[row + 1] + 0.65;
      let zCur = -19.2;
      for (let i = 0; i < 14; i++) {
        const bw = 1.6 + ((i * 7 + row * 3) % 4) * 0.45;
        const bh = 7.2 + ((i * 5 + row * 2) % 5) * 0.9;
        const bd = 7.2 + (i % 3) * 0.8;
        if (zCur + bw > 19) break;
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(bd, bh, bw),
          new THREE.MeshStandardMaterial({ color: bookColors[(i + row * 2) % bookColors.length], roughness: 0.78 })
        );
        book.position.set(-0.6, baseY + bh * 0.5, zCur + bw * 0.5);
        book.castShadow = true;
        bkGroup.add(book);
        zCur += bw + 0.22;
      }
    }
    // Small Brass Mantel Clock on top-middle shelf
    const clockBody = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 2.8, 16),
      new THREE.MeshStandardMaterial({ color: 0xc9a33a, metalness: 0.75, roughness: 0.28 })
    );
    clockBody.rotation.z = Math.PI / 2;
    clockBody.position.set(0.5, shelfYs[3] + 3.9, 13.5);
    bkGroup.add(clockBody);
    bkGroup.position.set(-117.5, -28, -34);
    this.scene.add(bkGroup);

    // 8. Standard Floor Lamp (South-East corner: ~165cm / 58 units tall, glows in Dusk mode)
    const lampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(5.2, 5.8, 1.4, 18),
      new THREE.MeshStandardMaterial({ color: 0x3a3530, metalness: 0.65, roughness: 0.35 })
    );
    lampBase.position.set(98, -27.3, 48);
    lampBase.castShadow = true;
    this.scene.add(lampBase);
    const lampPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.75, 52, 10),
      new THREE.MeshStandardMaterial({ color: 0x2b2d30, metalness: 0.65, roughness: 0.35 })
    );
    lampPole.position.set(98, -1, 48);
    lampPole.castShadow = true;
    this.scene.add(lampPole);
    this.roomLampShadeMat = new THREE.MeshBasicMaterial({ color: 0xf5ebd6 });
    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 7.6, 9.6, 18, 1, true), this.roomLampShadeMat);
    lampShade.position.set(98, 25.5, 48);
    this.scene.add(lampShade);
    this.roomLampLight = new THREE.PointLight(0xffcb80, 0.35, 180);
    this.roomLampLight.position.set(98, 24.5, 48);
    this.scene.add(this.roomLampLight);

    // 9. Tall Indoor Potted Plant (North-West corner: ~145cm / 50 units tall)
    const plantGroup = new THREE.Group();
    const potMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.45 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 4.6, 12, 16), potMat);
    pot.position.set(0, 6.0, 0);
    pot.castShadow = true;
    plantGroup.add(pot);
    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.6, 0.8, 14),
      new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.95 })
    );
    soil.position.set(0, 11.4, 0);
    plantGroup.add(soil);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x5c432c, roughness: 0.85 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x2e6632, roughness: 0.75 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x3f7d40, roughness: 0.75 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const h = 24 + (i % 3) * 6.5;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, h, 7), stemMat);
      stem.position.set(Math.cos(a) * 2.5, 11 + h * 0.45, Math.sin(a) * 2.5);
      stem.rotation.z = -Math.cos(a) * 0.22;
      stem.rotation.x = Math.sin(a) * 0.22;
      plantGroup.add(stem);
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(4.8 + (i % 2) * 1.1, 1), i % 2 === 0 ? leafMat1 : leafMat2);
      leaf.scale.set(1.25, 0.65, 1.0);
      leaf.position.set(Math.cos(a) * 6.2, 11 + h * 0.9, Math.sin(a) * 6.2);
      leaf.rotation.y = a;
      leaf.castShadow = true;
      plantGroup.add(leaf);
    }
    const crownLeaf = new THREE.Mesh(new THREE.DodecahedronGeometry(5.2, 1), leafMat2);
    crownLeaf.scale.set(1.1, 0.8, 1.1);
    crownLeaf.position.set(0, 44, 0);
    crownLeaf.castShadow = true;
    plantGroup.add(crownLeaf);
    plantGroup.position.set(-100, -28, -68);
    this.scene.add(plantGroup);

    // Expanded Grand Club Plywood Baseboard Rim (148 x 84)
    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(152, 2.2, 88),
      new THREE.MeshStandardMaterial({ color: 0x704c2c, roughness: 0.75 })
    );
    rim.position.y = -1.15;
    rim.castShadow = true;
    rim.receiveShadow = true;
    this.scene.add(rim);

    // Layout Table Joinery: 6 Timber Legs, Apron Rails, Cross-Stretchers & Under-Table Shelf
    const legMat = new THREE.MeshStandardMaterial({ color: 0x4a321d, roughness: 0.68 });
    const legGeo = new THREE.BoxGeometry(3.4, 25.8, 3.4);
    for (const [lx, lz] of [[-71, -39], [0, -39], [71, -39], [-71, 39], [0, 39], [71, 39]]) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(lx, -15.1, lz);
      leg.castShadow = true;
      this.scene.add(leg);
    }
    // Under-board perimeter apron rails
    for (const az of [-39, 39]) {
      const apronFB = new THREE.Mesh(new THREE.BoxGeometry(142, 3.2, 1.8), legMat);
      apronFB.position.set(0, -3.8, az);
      this.scene.add(apronFB);
      const stretcherFB = new THREE.Mesh(new THREE.BoxGeometry(142, 1.8, 1.8), legMat);
      stretcherFB.position.set(0, -21.5, az);
      this.scene.add(stretcherFB);
    }
    for (const ax of [-71, 0, 71]) {
      const apronLR = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.2, 78), legMat);
      apronLR.position.set(ax, -3.8, 0);
      this.scene.add(apronLR);
      const stretcherLR = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 78), legMat);
      stretcherLR.position.set(ax, -21.5, 0);
      this.scene.add(stretcherLR);
    }
    // Under-table storage shelf & hobby stock boxes
    const underShelf = new THREE.Mesh(new THREE.BoxGeometry(58, 1.0, 36), legMat);
    underShelf.position.set(-35, -20.2, 0);
    underShelf.receiveShadow = true;
    this.scene.add(underShelf);
    for (const [bx, bz, bw, bh, bd, bcol] of [
      [-45, -4, 18, 6.5, 14, 0xc29b61],
      [-24, 5, 16, 5.2, 12, 0x3b5978]
    ]) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        new THREE.MeshStandardMaterial({ color: bcol, roughness: 0.8 })
      );
      box.position.set(bx, -19.7 + bh * 0.5, bz);
      box.castShadow = true;
      this.scene.add(box);
    }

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
    this.grassMat = new THREE.MeshStandardMaterial({
      map: this.grassTex,
      bumpMap: this.grassBump,
      bumpScale: 0.08,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.25
    });
    const grass = new THREE.Mesh(new THREE.BoxGeometry(148, 0.2, 84), this.grassMat);
    grass.position.y = -0.05;
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Goods Yard Concrete Pad
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(32.5, 0.12, 14.8),
      new THREE.MeshStandardMaterial({
        map: this.pbr.stone.map,
        bumpMap: this.pbr.stone.bumpMap,
        bumpScale: 0.04,
        color: 0x8e8a80,
        roughness: 0.88
      })
    );
    pad.position.set(14.8, 0.05, 6.9);
    pad.receiveShadow = true;
    this.scene.add(pad);

    // Village Roadway (inside East loop, clear of all tracks)
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x3b3d42, roughness: 0.92 });
    const road1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 13.5), roadMat);
    road1.position.set(40.5, 0.04, 0);
    road1.receiveShadow = true;
    this.scene.add(road1);
  }

  _buildTracksAndStructures() {
    const ballastMat = new THREE.MeshStandardMaterial({
      map: this.pbr.ballast.map,
      bumpMap: this.pbr.ballast.bumpMap,
      bumpScale: 0.09,
      roughness: 0.95,
      envMapIntensity: 0.25
    });
    const sleeperMat = new THREE.MeshStandardMaterial({
      map: this.pbr.timber.map,
      bumpMap: this.pbr.timber.bumpMap,
      bumpScale: 0.05,
      roughness: 0.86,
      envMapIntensity: 0.25
    });
    const sleeperGeo = new THREE.BoxGeometry(1.18, 0.06, 0.22);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xdde5ee,
      metalness: 0.92,
      roughness: 0.16,
      envMapIntensity: 1.35
    });

    // Collect transforms for InstancedMesh batching (reduces thousands of track draw calls to 3)
    const balMatrices = [];
    const railMatrices = [];
    const slpMatrices = [];
    const dummy = new THREE.Object3D();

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

        // Ballast Bed instance
        dummy.position.set(mid.x, mid.y + 0.06, mid.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, len + 0.12);
        dummy.updateMatrix();
        balMatrices.push(dummy.matrix.clone());

        // Twin Nickel-Silver Rails instances
        const nx = Math.cos(yaw) * 0.34;
        const nz = -Math.sin(yaw) * 0.34;
        for (const sign of [-1, 1]) {
          dummy.position.set(mid.x + nx * sign, mid.y + 0.22, mid.z + nz * sign);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(1, 1, len + 0.08);
          dummy.updateMatrix();
          railMatrices.push(dummy.matrix.clone());
        }
      }

      // Denser Sleepers every 0.45 world units
      for (let s = 2.5; s < seg.length; s += 4.5) {
        const p = seg.sampleAtDistance(s);
        const pos = to3D(p.x, p.y, p.z);
        dummy.position.set(pos.x, pos.y + 0.15, pos.z);
        dummy.rotation.set(0, Math.atan2(Math.cos(p.angle), Math.sin(p.angle)), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        slpMatrices.push(dummy.matrix.clone());
      }
    }

    const addInstanced = (geo, mat, matrices, receiveShadow = false) => {
      if (!matrices.length) return;
      const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
      for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i]);
      inst.instanceMatrix.needsUpdate = true;
      inst.receiveShadow = receiveShadow;
      inst.frustumCulled = false;
      this.scene.add(inst);
    };

    addInstanced(new THREE.BoxGeometry(1.5, 0.16, 1), ballastMat, balMatrices, true);
    addInstanced(new THREE.BoxGeometry(0.08, 0.12, 1), railMat, railMatrices, false);
    addInstanced(sleeperGeo, sleeperMat, slpMatrices, true);

    // 5-Arch Stone Viaduct with Extruded Semicircular Arches, Parapets & Pier Buttresses
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.pbr.stone.map,
      bumpMap: this.pbr.stone.bumpMap,
      bumpScale: 0.12,
      color: 0xb9ae9c,
      roughness: 0.9
    });
    const copingMat = new THREE.MeshStandardMaterial({
      map: this.pbr.stone.map,
      bumpMap: this.pbr.stone.bumpMap,
      bumpScale: 0.06,
      color: 0xcdc2b0,
      roughness: 0.84
    });

    // Extruded 5-arch spandrel wall spanning X: -19.6 .. +11.1 (width 30.7, height 3.92)
    const viaW = 30.7;
    const viaH = 3.92;
    const viaShape = new THREE.Shape();
    viaShape.moveTo(0, 0);
    viaShape.lineTo(0, viaH);
    viaShape.lineTo(viaW, viaH);
    viaShape.lineTo(viaW, 0);
    // Cut 5 arched bays from right to left along the bottom edge
    for (let i = 4; i >= 0; i--) {
      const cx = 0.6 + (i + 0.5) * 5.9;
      const r = 2.25;
      const springY = 1.15;
      viaShape.lineTo(cx + r, 0);
      viaShape.lineTo(cx + r, springY);
      viaShape.absarc(cx, springY, r, 0, Math.PI, false);
      viaShape.lineTo(cx - r, 0);
    }
    viaShape.closePath();

    const viaGeo = new THREE.ExtrudeGeometry(viaShape, {
      depth: 2.1,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2
    });
    const viaMesh = new THREE.Mesh(viaGeo, stoneMat);
    viaMesh.position.set(-19.6, 0, -9.85);
    viaMesh.castShadow = true;
    viaMesh.receiveShadow = true;
    this.scene.add(viaMesh);

    // Viaduct Stone Parapet Walls & Coping Stones along both sides of the track deck
    for (const side of [-1.06, 1.06]) {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(viaW + 0.2, 0.52, 0.22), stoneMat);
      parapet.position.set(-4.25, 4.18, -8.8 + side);
      parapet.castShadow = true;
      parapet.receiveShadow = true;
      this.scene.add(parapet);

      const coping = new THREE.Mesh(new THREE.BoxGeometry(viaW + 0.3, 0.12, 0.30), copingMat);
      coping.position.set(-4.25, 4.48, -8.8 + side);
      coping.castShadow = true;
      this.scene.add(coping);
    }

    // Pier Footings, Capitals & Projecting Cutwater Buttresses
    for (let i = 0; i <= 5; i++) {
      const px = -19.0 + i * 5.9;
      const footing = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.38, 2.55), copingMat);
      footing.position.set(px, 0.19, -8.8);
      footing.castShadow = true;
      footing.receiveShadow = true;
      this.scene.add(footing);

      const capital = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.22, 2.45), copingMat);
      capital.position.set(px, 1.22, -8.8);
      capital.castShadow = true;
      this.scene.add(capital);

      // Projecting vertical pilasters / buttresses on north & south faces
      for (const side of [-1.18, 1.18]) {
        const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.62, 3.85, 0.28), stoneMat);
        pilaster.position.set(px, 1.92, -8.8 + side);
        pilaster.castShadow = true;
        this.scene.add(pilaster);
      }
    }

    // Graduated Incline Piers & Ramp Support Deck under via_climb_w and via_desc_e
    const inclinePierMat = stoneMat;
    const rampDeckMat = new THREE.MeshStandardMaterial({
      map: this.pbr.stone.map,
      bumpMap: this.pbr.stone.bumpMap,
      bumpScale: 0.08,
      color: 0x998f80,
      roughness: 0.9
    });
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
          copingMat
        );
        cap.position.y = pierH - 0.06;
        cap.castShadow = true;
        cap.receiveShadow = true;
        pierGrp.add(cap);

        const footing = new THREE.Mesh(
          new THREE.BoxGeometry(1.72, 0.14, 0.94),
          copingMat
        );
        footing.position.y = 0.07;
        footing.castShadow = true;
        footing.receiveShadow = true;
        pierGrp.add(footing);

        this.scene.add(pierGrp);
      }
    }

    // Hillside Tunnel with Open Bore Cutout & Bevelled Stone Arch Portals (X: 10.5..19.0, Z: -8.8)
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
      new THREE.MeshStandardMaterial({
        map: this.grassTex,
        bumpMap: this.grassBump,
        bumpScale: 0.09,
        color: 0x8ea47d,
        roughness: 0.95
      })
    );
    hill.rotation.y = Math.PI / 2;
    hill.position.set(14.75, 0, -8.8);
    hill.castShadow = true;
    hill.receiveShadow = true;
    this.scene.add(hill);

    // Bevelled Stone Arch Tunnel Portals with Keystone & Wing Buttresses at West (X=10.5) & East (X=19.0)
    const portalMat = new THREE.MeshStandardMaterial({
      map: this.pbr.stone.map,
      bumpMap: this.pbr.stone.bumpMap,
      bumpScale: 0.14,
      color: 0x9c907e,
      roughness: 0.88
    });
    for (const [px, py] of [[10.5, 3.96], [19.0, 3.24]]) {
      const topH = py + 2.25;
      const pShape = new THREE.Shape();
      pShape.moveTo(-2.1, 0);
      pShape.lineTo(-2.1, topH);
      pShape.lineTo(2.1, topH);
      pShape.lineTo(2.1, 0);
      pShape.lineTo(1.12, 0);
      pShape.lineTo(1.12, py + 0.85);
      pShape.absarc(0, py + 0.85, 1.12, 0, Math.PI, false);
      pShape.lineTo(-1.12, 0);
      pShape.closePath();

      const pGeo = new THREE.ExtrudeGeometry(pShape, {
        depth: 0.65,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.06,
        bevelSegments: 2
      });
      pGeo.translate(0, 0, -0.325);
      const portalMesh = new THREE.Mesh(pGeo, portalMat);
      portalMesh.rotation.y = Math.PI / 2;
      portalMesh.position.set(px, 0, -8.8);
      portalMesh.castShadow = true;
      portalMesh.receiveShadow = true;
      this.scene.add(portalMesh);

      // Parapet coping & central keystone
      const coping = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 4.5), copingMat);
      coping.position.set(px, topH + 0.12, -8.8);
      coping.castShadow = true;
      this.scene.add(coping);

      const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.42, 0.36), copingMat);
      keystone.position.set(px, py + 1.98, -8.8);
      this.scene.add(keystone);

      // Stepped side buttresses
      for (const side of [-1.9, 1.9]) {
        const buttress = new THREE.Mesh(new THREE.BoxGeometry(1.1, topH * 0.82, 0.55), stoneMat);
        buttress.position.set(px, topH * 0.41, -8.8 + side);
        buttress.castShadow = true;
        this.scene.add(buttress);
      }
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
    // 1. Main Central Station Platforms (flagstone paving + white safety edging)
    // P1 sits between the Outer loop (Z=-21.8) and Circuit 3 (Z=-25.2). Keep it
    // inside that 3.4-unit corridor so the platform never overhangs either track.
    const platTopMat = new THREE.MeshStandardMaterial({
      map: this.pbr.platform.map,
      bumpMap: this.pbr.platform.bumpMap,
      bumpScale: 0.05,
      roughness: 0.86
    });
    const platSideMat = new THREE.MeshStandardMaterial({
      map: this.pbr.brick.map,
      bumpMap: this.pbr.brick.bumpMap,
      bumpScale: 0.06,
      color: 0xa09585,
      roughness: 0.9
    });
    const platMats = [platSideMat, platSideMat, platTopMat, platSideMat, platSideMat, platSideMat];

    const p1 = new THREE.Mesh(new THREE.BoxGeometry(36, 0.55, 1.4), platMats);
    p1.position.set(0, 0.28, -23.5);
    p1.castShadow = true;
    p1.receiveShadow = true;
    this.scene.add(p1);

    const p2 = new THREE.Mesh(new THREE.BoxGeometry(23, 0.55, 1.4), platMats);
    p2.position.set(0, 0.28, -16.6);
    p2.castShadow = true;
    p2.receiveShadow = true;
    this.scene.add(p2);

    // Station Building & Canopy (Victorian red brick + Welsh slate roof + cast-iron columns & benches)
    const brickMat = new THREE.MeshStandardMaterial({
      map: this.pbr.brick.map,
      bumpMap: this.pbr.brick.bumpMap,
      bumpScale: 0.09,
      roughness: 0.85
    });
    const stBldg = new THREE.Mesh(new THREE.BoxGeometry(15, 2.2, 1.6), brickMat);
    stBldg.position.set(-0.4, 1.35, -26.9);
    stBldg.castShadow = true;
    stBldg.receiveShadow = true;
    this.scene.add(stBldg);

    // Warm station building windows along south face
    const stWinMat = new THREE.MeshBasicMaterial({ color: 0x2a2f36 });
    this.cottageWindows.push(stWinMat);
    for (const wx of [-5.2, -2.6, 2.6, 5.2]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 1.66), stWinMat);
      w.position.set(wx - 0.4, 1.45, -26.9);
      this.scene.add(w);
    }

    const roofShape = new THREE.Shape();
    roofShape.moveTo(-0.92, 0);
    roofShape.lineTo(0.92, 0);
    roofShape.lineTo(0, 1.05);
    roofShape.closePath();
    const stRoofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 15.6, bevelEnabled: false });
    stRoofGeo.center();
    const stRoofMat = new THREE.MeshStandardMaterial({
      map: this.pbr.slate.map,
      bumpMap: this.pbr.slate.bumpMap,
      bumpScale: 0.08,
      color: 0xb6bec8,
      roughness: 0.78
    });
    this.snowRoofMats.push({ mat: stRoofMat, baseHex: 0xb6bec8 });
    const stRoof = new THREE.Mesh(stRoofGeo, stRoofMat);
    stRoof.rotation.y = Math.PI / 2;
    stRoof.position.set(-0.4, 2.45 + 0.52, -26.9);
    stRoof.castShadow = true;
    this.scene.add(stRoof);

    // Oakworth Platform 1 Canopy with Cast-Iron Support Columns, Valance & Wooden Benches
    const canopyRoofMat = new THREE.MeshStandardMaterial({
      map: this.pbr.slate.map,
      bumpMap: this.pbr.slate.bumpMap,
      bumpScale: 0.05,
      color: 0xd8d0be,
      roughness: 0.65
    });
    this.snowRoofMats.push({ mat: canopyRoofMat, baseHex: 0xd8d0be });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.14, 1.5), canopyRoofMat);
    canopy.position.set(-0.2, 2.08, -23.5);
    canopy.castShadow = true;
    this.scene.add(canopy);

    const ironColMat = new THREE.MeshStandardMaterial({ color: 0x264234, metalness: 0.45, roughness: 0.45 });
    const valanceMat = new THREE.MeshStandardMaterial({ color: 0xf0e8d4, roughness: 0.65 });
    for (const vz of [-0.74, 0.74]) {
      const val = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.18, 0.05), valanceMat);
      val.position.set(-0.2, 1.94, -23.5 + vz);
      this.scene.add(val);
    }
    for (const cx of [-8.8, -4.5, 0, 4.5, 8.8]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.52, 8), ironColMat);
      col.position.set(cx, 1.31, -23.5);
      col.castShadow = true;
      this.scene.add(col);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 8), ironColMat);
      base.position.set(cx, 0.64, -23.5);
      this.scene.add(base);
    }

    // Wooden Platform Benches on Oakworth P1 & P2
    const benchWoodMat = new THREE.MeshStandardMaterial({
      map: this.pbr.timber.map,
      color: 0x9c6a3e,
      roughness: 0.78
    });
    for (const [bx, bz] of [[-6.5, -23.5], [2.4, -23.5], [-4.5, -16.6], [4.2, -16.6]]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.34), benchWoodMat);
      seat.position.set(bx, 0.76, bz);
      this.scene.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.06), benchWoodMat);
      back.position.set(bx, 0.9, bz - 0.14);
      this.scene.add(back);
    }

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
    const shedBrickMat = brickMat;
    const shedBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.5, 7.2), shedBrickMat);
    shedBack.position.set(-44.6, 1.25, 4.0);
    shedBack.castShadow = true;
    shedBack.receiveShadow = true;
    this.scene.add(shedBack);

    for (const sz of [0.55, 7.45]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.5, 0.35), shedBrickMat);
      sideWall.position.set(-41.6, 1.25, sz);
      sideWall.castShadow = true;
      sideWall.receiveShadow = true;
      this.scene.add(sideWall);
    }

    const shedRoofMat = new THREE.MeshStandardMaterial({
      map: this.pbr.slate.map,
      bumpMap: this.pbr.slate.bumpMap,
      bumpScale: 0.08,
      color: 0xa4acb6,
      roughness: 0.78
    });
    this.snowRoofMats.push({ mat: shedRoofMat, baseHex: 0xa4acb6 });
    const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.35, 7.6), shedRoofMat);
    shedRoof.position.set(-41.6, 2.65, 4.0);
    shedRoof.castShadow = true;
    this.scene.add(shedRoof);

    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 3.2, 16),
      new THREE.MeshStandardMaterial({
        map: this.pbr.stone.map,
        bumpMap: this.pbr.stone.bumpMap,
        bumpScale: 0.08,
        color: 0x5d646d,
        roughness: 0.72,
        metalness: 0.2
      })
    );
    tower.position.set(-34.5, 1.6, -1.6);
    tower.castShadow = true;
    tower.userData = { type: 'refill', kind: 'water', label: 'Water Crane (Click to Refill Water)' };
    this.scene.add(tower);
    this.interactiveMeshes.push(tower);

    // Interactive Coal Stage / Loader near Goods Shed
    const coalTower = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 2.8, 2.1),
      new THREE.MeshStandardMaterial({
        map: this.pbr.timber.map,
        bumpMap: this.pbr.timber.bumpMap,
        bumpScale: 0.08,
        color: 0x4b4642,
        roughness: 0.9
      })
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

    // 3. Goods Shed (stone & slate)
    const gshed = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 2.2, 2.6),
      new THREE.MeshStandardMaterial({
        map: this.pbr.stone.map,
        bumpMap: this.pbr.stone.bumpMap,
        bumpScale: 0.08,
        color: 0x89928b,
        roughness: 0.85
      })
    );
    gshed.position.set(23.1, 1.1, -2.0);
    gshed.castShadow = true;
    gshed.receiveShadow = true;
    this.scene.add(gshed);

    // 4. Detailed Village High Street Cottages & Red K6 Phone Box (inside East loop, clear of tracks)
    const cottages = [
      { x: 36.2, z: -3.8, w: 3.3, d: 2.5, h: 2.1, style: 'stone', wall: 0xc2b69e, roof: 0x8f3e30, door: 0x1e4d30 },
      { x: 36.2, z: 2.8,  w: 3.5, d: 2.6, h: 2.3, style: 'brick', wall: 0xb88b76, roof: 0x828c96, door: 0x1a3c6b },
      { x: 44.8, z: -3.4, w: 3.5, d: 2.8, h: 2.4, style: 'render', wall: 0xdccfb4, roof: 0x7d3629, door: 0x6e1f1c },
      { x: 44.8, z: 3.0,  w: 3.5, d: 2.8, h: 2.4, style: 'brick', wall: 0xc47e62, roof: 0x7b8590, door: 0x244a2c }
    ];
    const cotPlinthMat = new THREE.MeshStandardMaterial({
      map: this.pbr.stone.map,
      bumpMap: this.pbr.stone.bumpMap,
      bumpScale: 0.06,
      color: 0x6c665d,
      roughness: 0.92
    });
    const cotTrimMat = new THREE.MeshStandardMaterial({ color: 0xede6d6, roughness: 0.65 });
    const cotRidgeMat = new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.8 });
    const cotPotMat = new THREE.MeshStandardMaterial({ color: 0x9e4c32, roughness: 0.8 });

    for (const c of cottages) {
      const wallMat = c.style === 'stone'
        ? new THREE.MeshStandardMaterial({ map: this.pbr.stone.map, bumpMap: this.pbr.stone.bumpMap, bumpScale: 0.08, color: c.wall, roughness: 0.9, envMapIntensity: 0.25 })
        : c.style === 'brick'
          ? new THREE.MeshStandardMaterial({ map: this.pbr.brick.map, bumpMap: this.pbr.brick.bumpMap, bumpScale: 0.08, color: c.wall, roughness: 0.86, envMapIntensity: 0.25 })
          : new THREE.MeshStandardMaterial({ color: c.wall, roughness: 0.88, envMapIntensity: 0.25 });

      // Stone foundation plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(c.w + 0.14, 0.28, c.d + 0.14), cotPlinthMat);
      plinth.position.set(c.x, 0.14, c.z);
      plinth.receiveShadow = true;
      this.scene.add(plinth);

      // Main Cottage Body
      const box = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), wallMat);
      box.position.set(c.x, c.h / 2 + 0.12, c.z);
      box.castShadow = true;
      box.receiveShadow = true;
      this.scene.add(box);

      // Pitched Slate Gable Roof (ExtrudeGeometry) with overhanging eaves & ridge cap
      const roofH = 1.25;
      const rShape = new THREE.Shape();
      rShape.moveTo(-(c.d * 0.5 + 0.24), 0);
      rShape.lineTo(c.d * 0.5 + 0.24, 0);
      rShape.lineTo(0, roofH);
      rShape.closePath();
      const rGeo = new THREE.ExtrudeGeometry(rShape, { depth: c.w + 0.36, bevelEnabled: false });
      rGeo.translate(0, 0, -(c.w + 0.36) * 0.5);
      rGeo.rotateY(Math.PI / 2);

      const roofMat = new THREE.MeshStandardMaterial({
        map: this.pbr.slate.map,
        bumpMap: this.pbr.slate.bumpMap,
        bumpScale: 0.07,
        color: c.roof,
        roughness: 0.78,
        envMapIntensity: 0.3
      });
      this.snowRoofMats.push({ mat: roofMat, baseHex: c.roof });
      const roof = new THREE.Mesh(rGeo, roofMat);
      roof.position.set(c.x, c.h + 0.12, c.z);
      roof.castShadow = true;
      roof.receiveShadow = true;
      this.scene.add(roof);

      const ridge = new THREE.Mesh(new THREE.BoxGeometry(c.w + 0.4, 0.12, 0.16), cotRidgeMat);
      ridge.position.set(c.x, c.h + roofH + 0.12, c.z);
      this.scene.add(ridge);

      // Brick Chimney Stack + Twin Terracotta Chimney Pots
      const chimX = c.x + c.w * 0.28;
      const chimY = c.h + roofH * 0.78 + 0.12;
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.95, 0.48), brickMat);
      chim.position.set(chimX, chimY, c.z);
      chim.castShadow = true;
      this.scene.add(chim);
      for (const pz of [-0.11, 0.11]) {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.26, 8), cotPotMat);
        pot.position.set(chimX, chimY + 0.56, c.z + pz);
        this.scene.add(pot);
      }

      // Ground & Upper-Floor Framed Paned Windows (glow warmly at dusk)
      const winMat = new THREE.MeshBasicMaterial({ color: 0x262c34 });
      this.cottageWindows.push(winMat);
      const winXs = [-c.w * 0.27, c.w * 0.27];
      const winYs = [c.h * 0.34 + 0.12, c.h * 0.74 + 0.12];
      for (const wx of winXs) {
        for (const wy of winYs) {
          const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, c.d + 0.08), cotTrimMat);
          frame.position.set(c.x + wx, wy, c.z);
          this.scene.add(frame);
          const pane = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, c.d + 0.12), winMat);
          pane.position.set(c.x + wx, wy, c.z);
          this.scene.add(pane);
          const sill = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, c.d + 0.16), cotTrimMat);
          sill.position.set(c.x + wx, wy - 0.28, c.z);
          this.scene.add(sill);
        }
      }

      // Painted Front Door & Timber Porch Canopy facing the High Street (X = 40.5)
      const faceSign = c.x < 40.5 ? 1 : -1;
      const doorX = c.x + faceSign * (c.w * 0.5 + 0.03);
      const doorMat = this._makeEnamelMat(c.door, 0.32);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.96, 0.54), doorMat);
      door.position.set(doorX, 0.64, c.z);
      this.scene.add(door);
      const porch = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.76), cotRidgeMat);
      porch.position.set(doorX + faceSign * 0.14, 1.16, c.z);
      porch.castShadow = true;
      this.scene.add(porch);
    }

    // Detailed Red K6 Telephone Box (plinth, glazed panes & domed roof)
    const k6Mat = new THREE.MeshPhysicalMaterial({ color: 0xc91410, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    const k6Plinth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.76), cotPlinthMat);
    k6Plinth.position.set(38.9, 0.08, -0.4);
    this.scene.add(k6Plinth);
    const phoneBox = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.32, 0.64), k6Mat);
    phoneBox.position.set(38.9, 0.80, -0.4);
    phoneBox.castShadow = true;
    this.scene.add(phoneBox);
    const k6Glass = new THREE.Mesh(new THREE.BoxGeometry(0.67, 0.82, 0.44), this.rs.darkGlassMat);
    k6Glass.position.set(38.9, 0.86, -0.4);
    this.scene.add(k6Glass);
    const k6Dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), k6Mat);
    k6Dome.scale.set(1, 0.52, 1);
    k6Dome.position.set(38.9, 1.44, -0.4);
    this.scene.add(k6Dome);

    // 4B. THREE NEW STATIONS (South Central on C3, North Parkway on C4, Southgate on C5)
    // All platforms and buildings are strictly clear of every track (>= 0.6 units clearance)
    const newPlatMat = platMats;
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x244233, roughness: 0.68, metalness: 0.15 });
    this.snowRoofMats.push({ mat: canopyMat, baseHex: 0x244233 });
    const shelterGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xcfe4f0,
      roughness: 0.15,
      metalness: 0.1,
      clearcoat: 0.8,
      transparent: true,
      opacity: 0.72
    });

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
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.35, 8), canopyMat);
      post.position.set(px, 1.05, -30.3);
      this.scene.add(post);
    }

    const npBldg = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.3, 2.6), brickMat);
    npBldg.position.set(0, 1.15, -36.5);
    npBldg.castShadow = true;
    npBldg.receiveShadow = true;
    this.scene.add(npBldg);

    const npRoofMat = new THREE.MeshStandardMaterial({
      map: this.pbr.slate.map,
      bumpMap: this.pbr.slate.bumpMap,
      bumpScale: 0.08,
      color: 0xa4acb6,
      roughness: 0.78
    });
    this.snowRoofMats.push({ mat: npRoofMat, baseHex: 0xa4acb6 });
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
      new THREE.MeshStandardMaterial({ color: 0xdcd5c5, roughness: 0.82 })
    );
    sgBldg.position.set(0, 1.1, 36.8);
    sgBldg.castShadow = true;
    sgBldg.receiveShadow = true;
    this.scene.add(sgBldg);

    const sgCanopyMat = new THREE.MeshStandardMaterial({ color: 0x1b456e, roughness: 0.55, metalness: 0.2 });
    this.snowRoofMats.push({ mat: sgCanopyMat, baseHex: 0x1b456e });
    const sgCanopy = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.24, 3.6), sgCanopyMat);
    sgCanopy.position.set(0, 2.3, 35.8);
    sgCanopy.castShadow = true;
    this.scene.add(sgCanopy);

    // Platform Lamp Posts + Cast-Iron Hoods & Warm Night Halo Sprites
    const haloTex = this._createLampHaloTexture();
    const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x1d2226, metalness: 0.65, roughness: 0.35 });
    const lampPostCoords = [
      [-14, -23.8], [0, -23.8], [14, -23.8],
      [-7.5, 23.5], [7.5, 23.5],
      [-7.5, -30.3], [7.5, -30.3],
      [-8.0, 34.2], [8.0, 34.2]
    ];
    for (const [lx, lz] of lampPostCoords) {
      const lpBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.35, 8), lampPostMat);
      lpBase.position.set(lx, 0.55, lz);
      this.scene.add(lpBase);

      const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.068, 1.85, 8), lampPostMat);
      lp.position.set(lx, 1.32, lz);
      lp.castShadow = true;
      this.scene.add(lp);

      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 8), lampPostMat);
      hood.position.set(lx, 2.38, lz);
      this.scene.add(hood);

      const bulbMat = new THREE.MeshBasicMaterial({ color: 0x8a8c88 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), bulbMat);
      bulb.position.set(lx, 2.23, lz);
      this.scene.add(bulb);
      this.lampBulbMats.push(bulbMat);

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: haloTex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      }));
      halo.position.set(lx, 2.23, lz);
      halo.scale.set(3.2, 3.2, 1);
      halo.visible = false;
      this.scene.add(halo);
      this.lampHalos.push(halo);
    }

    const relayMat = new THREE.MeshStandardMaterial({ color: 0x5c6369, metalness: 0.3, roughness: 0.65 });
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

    // 5. Organic Multi-Cluster Trees with Bark-Textured Trunks (strictly clear of all 5 circuits)
    const treeCoords = [
      [-102, -72, 1.6], [-72, -88, 1.4], [-108, -28, 1.3],
      [1302, -72, 1.6], [1272, -88, 1.4], [1310, -24, 1.3],
      [1302, 672, 1.6], [1270, 688, 1.4], [1308, 628, 1.3],
      [-102, 672, 1.6], [-70, 688, 1.4], [-108, 628, 1.3],
      [355, 226, 1.3], [148, 185, 1.4], [955, 225, 1.3], [955, 375, 1.3]
    ];
    const trunkMat = new THREE.MeshStandardMaterial({
      map: this.pbr.bark.map,
      bumpMap: this.pbr.bark.bumpMap,
      bumpScale: 0.08,
      roughness: 0.92
    });
    const leafMats = [
      new THREE.MeshStandardMaterial({ color: 0x264b1e, roughness: 0.92, envMapIntensity: 0.22 }),
      new THREE.MeshStandardMaterial({ color: 0x345e25, roughness: 0.90, envMapIntensity: 0.22 }),
      new THREE.MeshStandardMaterial({ color: 0x456e2f, roughness: 0.88, envMapIntensity: 0.22 })
    ];
    this.leafMaterials = leafMats;

    const clusterOffsets = [
      [0, 0.45, 0, 0.78],
      [-0.52, -0.05, 0.34, 0.64],
      [0.54, 0.02, 0.28, 0.62],
      [0.12, 0.06, -0.52, 0.66],
      [-0.28, 0.28, -0.25, 0.56]
    ];
    treeCoords.forEach(([tx, ty, r], idx) => {
      const p = to3D(tx, ty, 0);
      const trunkH = 1.35 + (idx % 3) * 0.22;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, trunkH, 8), trunkMat);
      trunk.position.set(p.x, trunkH * 0.5, p.z);
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      this.scene.add(trunk);

      // Multi-cluster organic canopy with deterministic per-tree rotation & scale jitter
      const canopyGrp = new THREE.Group();
      canopyGrp.position.set(p.x, trunkH + r * 0.52, p.z);
      canopyGrp.rotation.y = idx * 1.37;
      clusterOffsets.forEach(([ox, oy, oz, sr], ci) => {
        const subGeo = new THREE.DodecahedronGeometry(r * sr, 1);
        const leaf = new THREE.Mesh(subGeo, leafMats[(idx + ci) % 3]);
        const jx = Math.sin(idx * 3.1 + ci * 1.7) * 0.14;
        const jz = Math.cos(idx * 2.3 + ci * 2.1) * 0.14;
        leaf.position.set(ox * r + jx, oy * r, oz * r + jz);
        leaf.scale.set(
          1 + Math.sin(idx + ci) * 0.14,
          0.86 + Math.cos(idx * 1.7 + ci) * 0.12,
          1 + Math.cos(idx + ci * 1.3) * 0.14
        );
        leaf.castShadow = true;
        leaf.receiveShadow = true;
        canopyGrp.add(leaf);
      });
      canopyGrp.userData = { baseX: p.x, phase: idx * 1.1 };
      this.scene.add(canopyGrp);
      this.treeFoliage.push(canopyGrp);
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

    // 5H. Detailed Moving Road Traffic (Routemaster Double-Decker Bus + 1970s Saloon Car)
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x161719, roughness: 0.92 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6edf5, metalness: 0.92, roughness: 0.14, envMapIntensity: 1.4 });
    const headLampMat = new THREE.MeshBasicMaterial({ color: 0xfff4c2, toneMapped: false });
    const tailLampMat = new THREE.MeshBasicMaterial({ color: 0xff1414, toneMapped: false });

    const addRoadWheels = (grp, xs, zOff, r) => {
      for (const wx of xs) {
        for (const wz of [-zOff, zOff]) {
          const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.12, 12), tireMat);
          tire.rotation.x = Math.PI / 2;
          tire.position.set(wx, r, wz);
          grp.add(tire);
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.135, 10), chromeMat);
          hub.rotation.x = Math.PI / 2;
          hub.position.set(wx, r, wz);
          grp.add(hub);
        }
      }
    };

    // Classic British Red Double-Decker Bus (travels +X)
    const busGrp = new THREE.Group();
    const busRedMat = this._makeEnamelMat(0xc41614, 0.20);
    const busCreamMat = this._makeEnamelMat(0xf2e7ce, 0.28);
    const busWinMat = new THREE.MeshBasicMaterial({ color: 0x262e38 });
    this.cottageWindows.push(busWinMat);

    // Lower & Upper Decks + Curved Roof
    const busLower = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.62, 0.92), busRedMat);
    busLower.position.set(-0.08, 0.50, 0);
    busLower.castShadow = true;
    busGrp.add(busLower);

    const busUpper = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.62, 0.90), busRedMat);
    busUpper.position.set(-0.05, 1.12, 0);
    busUpper.castShadow = true;
    busGrp.add(busUpper);

    const busRoof = new THREE.Mesh(this._makeCurvedRoofGeo(2.50, 0.92, 0.14), busRedMat);
    busRoof.position.set(-0.05, 1.43, 0);
    busRoof.castShadow = true;
    busGrp.add(busRoof);

    // Cream Waistband Stripe
    const busStripe = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.11, 0.95), busCreamMat);
    busStripe.position.set(-0.06, 0.81, 0);
    busGrp.add(busStripe);

    // Front Routemaster Engine Bonnet & Chrome Radiator Grille
    const bonnet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.52), busRedMat);
    bonnet.position.set(1.26, 0.42, 0.16);
    bonnet.castShadow = true;
    busGrp.add(bonnet);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.42), chromeMat);
    grille.position.set(1.48, 0.42, 0.16);
    busGrp.add(grille);

    // Upper & Lower Deck Window Rows + Front Destination Blind
    for (const wy of [0.58, 1.18]) {
      for (let wi = 0; wi < 4; wi++) {
        const wx = -0.96 + wi * 0.58;
        const pane = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.28, 0.94), busWinMat);
        pane.position.set(wx, wy, 0);
        busGrp.add(pane);
      }
    }
    const frontUpperWin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.74), this.rs.darkGlassMat);
    frontUpperWin.position.set(1.20, 1.18, 0);
    busGrp.add(frontUpperWin);
    const destBlind = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.54), busCreamMat);
    destBlind.position.set(1.21, 0.92, 0);
    busGrp.add(destBlind);

    // Chrome Bumpers, Headlamps, Tail Lights & 4 Wheels
    for (const bx of [1.46, -1.38]) {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.98), chromeMat);
      bumper.position.set(bx, 0.22, 0);
      busGrp.add(bumper);
    }
    for (const lz of [-0.32, 0.32]) {
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), headLampMat);
      hl.position.set(1.47, 0.38, lz);
      busGrp.add(hl);
      const tl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), tailLampMat);
      tl.position.set(-1.37, 0.38, lz);
      busGrp.add(tl);
    }
    addRoadWheels(busGrp, [-0.82, 0.88], 0.44, 0.20);

    // UK drive-on-the-left: heading East (+X) uses North lane (-Z)
    busGrp.position.set(44.0, 0, -0.52);
    this.scene.add(busGrp);
    this.roadVehicles.push({ mesh: busGrp, dir: 1, speed: 3.4, minX: 43.0, maxX: 72.5, stopX: 46.2 });

    // Classic 1970s British Saloon Car (built facing +X, rotated Math.PI to travel -X)
    const carGrp = new THREE.Group();
    const carBodyMat = this._makeEnamelMat(0x14498a, 0.18);
    const carRoofMat = this._makeEnamelMat(0xeee7d5, 0.26);

    // Sculpted ExtrudeGeometry Saloon Side Profile (bonnet, sloped windscreen, cabin, boot)
    const carShape = new THREE.Shape();
    carShape.moveTo(-0.82, 0.16);
    carShape.lineTo(0.84, 0.16);
    carShape.lineTo(0.84, 0.46);
    carShape.lineTo(0.38, 0.50);
    carShape.lineTo(0.18, 0.84);
    carShape.lineTo(-0.36, 0.84);
    carShape.lineTo(-0.56, 0.50);
    carShape.lineTo(-0.82, 0.46);
    carShape.closePath();
    const carGeo = new THREE.ExtrudeGeometry(carShape, {
      depth: 0.74,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2
    });
    carGeo.translate(0, 0, -0.37);
    const carBody = new THREE.Mesh(carGeo, carBodyMat);
    carBody.castShadow = true;
    carGrp.add(carBody);

    // Contrasting Cream Roof Panel
    const carTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.70), carRoofMat);
    carTop.position.set(-0.09, 0.86, 0);
    carGrp.add(carTop);

    // Dark-Tinted Side Windows & Sloped Front/Rear Windscreens
    const carSideWin = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.24, 0.80), this.rs.darkGlassMat);
    carSideWin.position.set(-0.09, 0.66, 0);
    carGrp.add(carSideWin);
    const carFrontWin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.30, 0.66), this.rs.darkGlassMat);
    carFrontWin.position.set(0.28, 0.67, 0);
    carFrontWin.rotation.z = 0.54;
    carGrp.add(carFrontWin);
    const carRearWin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.66), this.rs.darkGlassMat);
    carRearWin.position.set(-0.46, 0.67, 0);
    carRearWin.rotation.z = -0.54;
    carGrp.add(carRearWin);

    // Chrome Grille, Bumpers, Headlamps, Tail Lights & 4 Wheels
    const carGrille = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.52), chromeMat);
    carGrille.position.set(0.86, 0.34, 0);
    carGrp.add(carGrille);
    for (const bx of [0.87, -0.85]) {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.84), chromeMat);
      bumper.position.set(bx, 0.20, 0);
      carGrp.add(bumper);
    }
    for (const lz of [-0.28, 0.28]) {
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), headLampMat);
      hl.position.set(0.87, 0.36, lz);
      carGrp.add(hl);
      const tl = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), tailLampMat);
      tl.position.set(-0.85, 0.36, lz);
      carGrp.add(tl);
    }
    addRoadWheels(carGrp, [-0.50, 0.52], 0.38, 0.16);

    // UK drive-on-the-left: heading West (-X) uses South lane (+Z)
    carGrp.position.set(71.5, 0, 0.52);
    carGrp.rotation.y = Math.PI;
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
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x111315, roughness: 0.65, metalness: 0.35 });

    // Turnouts (vivid traffic-light green / amber indicators bypassing ACES desaturation)
    for (const t of this.network.turnouts.values()) {
      const node = this.network.nodes.get(t.id);
      if (!node) continue;
      const p = to3D(node.x, node.y, node.z || 0);

      const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.4, 0.6), housingMat);
      box.position.set(p.x, p.y + 0.2, p.z + 0.9);
      this.scene.add(box);

      const indMat = new THREE.MeshBasicMaterial({ color: 0x00ee38, toneMapped: false });
      const ind = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), indMat);
      ind.position.set(p.x, p.y + 0.65, p.z + 0.9);
      ind.userData = { type: 'turnout', id: t.id, label: t.label };
      this.scene.add(ind);
      this.turnoutIndicators.set(t.id, indMat);
      this.interactiveMeshes.push(ind);
    }

    // Signals (British colour-light post + dark target head + vivid traffic-light red/amber/green lamp)
    const sigHeadGeo = new THREE.CylinderGeometry(0.54, 0.54, 0.36, 14);
    sigHeadGeo.rotateZ(Math.PI / 2); // Align flat lens faces along +X / -X (matching sp.angle = 0)
    for (const sig of this.network.signals) {
      const seg = this.network.segments.get(sig.segId);
      if (!seg) continue;
      const sp = seg.sampleAtDistance(sig.dist);
      const nx = -Math.sin(sp.angle) * 12;
      const ny = Math.cos(sp.angle) * 12;
      const p = to3D(sp.x + nx, sp.y + ny, sp.z);
      sig._screenX = sp.x + nx;
      sig._screenY = sp.y + ny;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.5, 8), housingMat);
      post.position.set(p.x, p.y + 1.25, p.z);
      post.castShadow = true;
      this.scene.add(post);

      // Matte black colour-light signal head housing facing straight along the track
      const head = new THREE.Mesh(sigHeadGeo, housingMat);
      head.rotation.y = -sp.angle;
      head.position.set(p.x, p.y + 2.52, p.z);
      head.castShadow = true;
      this.scene.add(head);

      const lampMat = new THREE.MeshBasicMaterial({ color: 0x00ee38, toneMapped: false });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.40, 12, 12), lampMat);
      lamp.position.set(p.x, p.y + 2.52, p.z);
      lamp.userData = { type: 'signal', id: sig.id, label: sig.name };
      this.scene.add(lamp);
      this.signalLights.set(sig.id, lampMat);
      this.interactiveMeshes.push(lamp);
    }
  }

  _initRollingStockAssets() {
    // Shared reusable procedural geometries & PBR materials for OO-gauge rolling stock
    // 1. Turned Steam Chimney (LatheGeometry with flared lip)
    const chimPts = [
      new THREE.Vector2(0.17, 0.0),
      new THREE.Vector2(0.15, 0.06),
      new THREE.Vector2(0.115, 0.14),
      new THREE.Vector2(0.12, 0.34),
      new THREE.Vector2(0.165, 0.42),
      new THREE.Vector2(0.155, 0.45),
      new THREE.Vector2(0.095, 0.45),
      new THREE.Vector2(0.095, 0.32)
    ];
    const chimneyGeo = new THREE.LatheGeometry(chimPts, 16);

    // 2. Turned Brass Steam Dome (LatheGeometry)
    const domePts = [
      new THREE.Vector2(0.24, 0.0),
      new THREE.Vector2(0.22, 0.06),
      new THREE.Vector2(0.19, 0.18),
      new THREE.Vector2(0.15, 0.27),
      new THREE.Vector2(0.08, 0.32),
      new THREE.Vector2(0.0, 0.34)
    ];
    const domeGeo = new THREE.LatheGeometry(domePts, 16);

    // 3. Turned Brass Safety Valve Bonnet (LatheGeometry)
    const valvePts = [
      new THREE.Vector2(0.11, 0.0),
      new THREE.Vector2(0.09, 0.08),
      new THREE.Vector2(0.075, 0.2),
      new THREE.Vector2(0.095, 0.24),
      new THREE.Vector2(0.04, 0.27),
      new THREE.Vector2(0.0, 0.27)
    ];
    const safetyValveGeo = new THREE.LatheGeometry(valvePts, 12);

    // 4. Sprung Buffer (LatheGeometry rotated along +X)
    const bufPts = [
      new THREE.Vector2(0.075, 0.0),
      new THREE.Vector2(0.065, 0.06),
      new THREE.Vector2(0.038, 0.11),
      new THREE.Vector2(0.038, 0.19),
      new THREE.Vector2(0.092, 0.205),
      new THREE.Vector2(0.092, 0.225),
      new THREE.Vector2(0.0, 0.225)
    ];
    const bufferGeo = new THREE.LatheGeometry(bufPts, 12);
    bufferGeo.rotateZ(-Math.PI / 2);

    // 5. Roof Torpedo Ventilator
    const ventGeo = new THREE.CylinderGeometry(0.07, 0.04, 0.08, 8);

    // 6. Rivet & Panel Seam Bump Map for Metallic Clearcoat Highlights
    const rCanvas = document.createElement('canvas');
    rCanvas.width = 256;
    rCanvas.height = 128;
    const rCtx = rCanvas.getContext('2d');
    rCtx.fillStyle = '#808080';
    rCtx.fillRect(0, 0, 256, 128);
    rCtx.fillStyle = '#5c5c5c';
    for (let sx = 0; sx < 256; sx += 64) {
      rCtx.fillRect(sx, 0, 2, 128);
      rCtx.fillStyle = '#aaaaaa';
      for (let ry = 8; ry < 128; ry += 12) {
        rCtx.beginPath();
        rCtx.arc(sx + 6, ry, 1.5, 0, Math.PI * 2);
        rCtx.fill();
      }
      rCtx.fillStyle = '#5c5c5c';
    }
    const rivetBump = new THREE.CanvasTexture(rCanvas);
    rivetBump.wrapS = THREE.RepeatWrapping;
    rivetBump.wrapT = THREE.RepeatWrapping;

    // 7. Shared PBR materials
    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x16181b,
      metalness: 0.48,
      roughness: 0.66
    });
    const smokeboxMat = new THREE.MeshStandardMaterial({
      color: 0x15171a,
      metalness: 0.42,
      roughness: 0.48,
      bumpMap: rivetBump,
      bumpScale: 0.015
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xdcb444,
      metalness: 0.92,
      roughness: 0.18,
      envMapIntensity: 1.4
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xd4dce4,
      metalness: 0.88,
      roughness: 0.20,
      envMapIntensity: 1.3
    });
    const bufferBeamMat = new THREE.MeshPhysicalMaterial({
      color: 0xb81f1b,
      metalness: 0.1,
      roughness: 0.28,
      clearcoat: 0.75,
      clearcoatRoughness: 0.18
    });
    const darkGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x111924,
      metalness: 0.15,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06
    });
    const gangwayMat = new THREE.MeshStandardMaterial({
      color: 0x1d1e21,
      roughness: 0.92
    });
    const coalMat = new THREE.MeshStandardMaterial({
      color: 0x141518,
      roughness: 0.94,
      metalness: 0.12
    });

    // 8. Additional OO-Gauge Micro-Details (Coupler, Vacuum Hose, Roof Horn, Lamp Iron)
    const couplerGeo = new THREE.BoxGeometry(0.18, 0.045, 0.14);
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.04, 0),
      new THREE.Vector3(0.08, -0.06, 0.03),
      new THREE.Vector3(0.05, -0.22, 0.02),
      new THREE.Vector3(0.02, -0.25, -0.02)
    ]);
    const hoseGeo = new THREE.TubeGeometry(hoseCurve, 8, 0.018, 5, false);
    const hornGeo = new THREE.CylinderGeometry(0.026, 0.014, 0.16, 8);
    hornGeo.rotateZ(Math.PI / 2);

    // 9. Procedural Crisp Livery & Nameplate CanvasTextures (cached)
    const makeTex = (w, h, drawFn, srgb = true) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      drawFn(ctx, w, h);
      const tex = new THREE.CanvasTexture(c);
      if (srgb) tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
      return tex;
    };

    const makePlate = (text, bg, fg, border = '#dcb444') => makeTex(256, 64, (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = border;
      ctx.lineWidth = 5;
      ctx.strokeRect(3, 3, w - 6, h - 6);
      ctx.fillStyle = fg;
      ctx.font = 'bold 34px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2 + 2);
    });

    const waspTex = makeTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#ecc01e';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#181a1c';
      for (let i = -h; i < w + h; i += 28) {
        ctx.beginPath();
        ctx.moveTo(i, h);
        ctx.lineTo(i + 14, h);
        ctx.lineTo(i + h + 14, 0);
        ctx.lineTo(i + h, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#181a1c';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
    });

    const makeHeadcode = (code) => makeTex(128, 48, (ctx, w, h) => {
      ctx.fillStyle = '#15181c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#c8cfd6';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.fillStyle = '#fff5cf';
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(code, w / 2, h / 2 + 1);
    });

    const makeDieselSide = (bg, accent, num, title, hasLouvers = true) => makeTex(512, 128, (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      if (accent) {
        ctx.fillStyle = accent;
        ctx.fillRect(0, h * 0.68, w, h * 0.22);
      }
      if (hasLouvers) {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        for (let gx = 120; gx < 390; gx += 7) {
          ctx.fillRect(gx, 22, 3, 52);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 2;
        ctx.strokeRect(116, 18, 278, 60);
      }
      // Number & BR Double-Arrow style emblem
      ctx.fillStyle = '#f2f0e6';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(num, 24, 102);
      ctx.textAlign = 'right';
      ctx.fillText(num, w - 24, 102);
      if (title) {
        ctx.fillStyle = '#f0d27a';
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, w / 2, 102);
      }
      // Subtle panel seams
      ctx.strokeStyle = 'rgba(0,0,0,0.32)';
      ctx.lineWidth = 2;
      for (const sx of [92, 256, 420]) {
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
        ctx.stroke();
      }
    });

    const makeTenderSide = (bg, lineCol, company, num) => makeTex(384, 128, (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#111412';
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 3;
      ctx.strokeRect(15, 15, w - 30, h - 30);
      ctx.fillStyle = lineCol;
      ctx.font = 'bold 30px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(company, w / 2, h * 0.44);
      if (num) {
        ctx.font = 'bold 22px Georgia, serif';
        ctx.fillText(num, w / 2, h * 0.74);
      }
    });

    const makeCoachLower = (bg, lineCol, label) => makeTex(512, 96, (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 3;
      ctx.strokeRect(10, 8, w - 20, h - 16);
      // Door seams
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 2;
      for (const dx of [32, 480]) {
        ctx.beginPath();
        ctx.moveTo(dx, 0);
        ctx.lineTo(dx, h);
        ctx.stroke();
      }
      if (label) {
        ctx.fillStyle = lineCol;
        ctx.font = 'bold 20px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, w / 2, h / 2);
      }
    });

    const makeWagonSide = (bg, stencil) => makeTex(256, 96, (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      for (let py = 18; py < h; py += 18) ctx.fillRect(0, py, w, 2);
      // Iron corner/end strapping
      ctx.fillStyle = '#1e2024';
      ctx.fillRect(0, 0, 12, h);
      ctx.fillRect(w - 12, 0, 12, h);
      ctx.fillRect(w / 2 - 4, 0, 8, h);
      ctx.fillStyle = '#ece8da';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(stencil, 24, 58);
      ctx.font = '14px monospace';
      ctx.fillText('16T', w - 58, 76);
    });

    const textures = {
      rivetBump,
      waspTex,
      plates: {
        scotsmanNum: makePlate('4472', '#1b6e19', '#f2cf5c'),
        scotsmanName: makePlate('FLYING SCOTSMAN', '#7a1614', '#f4d363'),
        mallardNum: makePlate('4468', '#0a3c8c', '#f2cf5c'),
        mallardName: makePlate('MALLARD', '#7a1614', '#f2f4f8', '#d4dce4'),
        kingNum: makePlate('6000', '#6d1212', '#f5d460'),
        kingName: makePlate('KING GEORGE V', '#6d1212', '#f5d460'),
        shunterNum: makePlate('D3022', '#19422a', '#f2f0e6', '#d8b44c'),
        delticName: makePlate('ALYCIDON', '#7a1614', '#f2f4f8', '#d4dce4')
      },
      headcodes: {
        c47: makeHeadcode('1A01'),
        deltic: makeHeadcode('1A03')
      },
      dieselSides: {
        c47: makeDieselSide('#0b3570', null, '47401', 'INTERCITY', true),
        deltic: makeDieselSide('#0c4524', '#cfd97c', '55009', 'ALYCIDON', true),
        hst: makeDieselSide('#164178', '#edb91a', '43002', 'INTERCITY 125', false),
        shunter: makeDieselSide('#19422a', null, 'D3022', '', true)
      },
      tenderSides: {
        tender_a3: makeTenderSide('#1b6e19', '#f2cf5c', 'L N E R', '4472'),
        tender_a4: makeTenderSide('#0a3c8c', '#d8e0e8', 'L N E R', '4468'),
        tender_gwr: makeTenderSide('#0c361a', '#f2cf5c', 'GREAT WESTERN', '6000')
      },
      coachLower: {
        coach_pullman: makeCoachLower('#5e3720', '#f0cf68', 'PULLMAN'),
        coach_teak: makeCoachLower('#854c24', '#f0cf68', 'L N E R'),
        coach_br: makeCoachLower('#14427a', '#d8dee6', 'INTERCITY'),
        coach_gwr: makeCoachLower('#4a2717', '#f0cf68', 'G W R'),
        coach_hst: makeCoachLower('#164178', '#f2f0e6', 'INTERCITY 125')
      },
      wagonSides: {
        wagon_coal: makeWagonSide('#32353a', 'NE'),
        wagon_plank: makeWagonSide('#7d4224', 'BR'),
        brake_van: makeWagonSide('#722d24', 'LMS')
      }
    };

    this.rs = {
      chimneyGeo,
      domeGeo,
      safetyValveGeo,
      bufferGeo,
      ventGeo,
      couplerGeo,
      hoseGeo,
      hornGeo,
      rivetBump,
      textures,
      chassisMat,
      smokeboxMat,
      brassMat,
      steelMat,
      bufferBeamMat,
      darkGlassMat,
      gangwayMat,
      coalMat
    };
  }

  _makeEnamelMat(colorHex, roughness = 0.26, useBump = false) {
    return new THREE.MeshPhysicalMaterial({
      color: colorHex,
      metalness: 0.12,
      roughness,
      clearcoat: 0.75,
      clearcoatRoughness: 0.18,
      ...(useBump && this.rs && this.rs.rivetBump ? { bumpMap: this.rs.rivetBump, bumpScale: 0.01 } : {})
    });
  }

  _makeCurvedRoofGeo(length, width, archH = 0.22) {
    const hw = width * 0.5;
    const s = new THREE.Shape();
    s.moveTo(-hw, 0);
    s.quadraticCurveTo(0, archH * 2, hw, 0);
    s.lineTo(hw, -0.04);
    s.lineTo(-hw, -0.04);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: length,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.02,
      bevelSegments: 2
    });
    geo.translate(0, 0, -length * 0.5);
    geo.rotateY(Math.PI / 2);
    return geo;
  }

  _addBuffers(g, L, W, { frontRed = true, rearRed = false, hasHoses = true } = {}) {
    const beamH = 0.28;
    const beamY = 0.48;
    const frontBeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, beamH, W + 0.06),
      frontRed ? this.rs.bufferBeamMat : this.rs.chassisMat
    );
    frontBeam.position.set(L * 0.5 + 0.02, beamY, 0);
    g.add(frontBeam);

    const rearBeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, beamH, W + 0.06),
      rearRed ? this.rs.bufferBeamMat : this.rs.chassisMat
    );
    rearBeam.position.set(-L * 0.5 - 0.02, beamY, 0);
    g.add(rearBeam);

    for (const sx of [-1, 1]) {
      for (const bz of [-0.34, 0.34]) {
        const buf = new THREE.Mesh(this.rs.bufferGeo, this.rs.steelMat);
        buf.position.set(sx * (L * 0.5 + 0.04), beamY, bz);
        if (sx < 0) buf.rotation.y = Math.PI;
        g.add(buf);
      }
      // OO-Gauge NEM Tension-Lock Coupler Hook
      const cpl = new THREE.Mesh(this.rs.couplerGeo, this.rs.chassisMat);
      cpl.position.set(sx * (L * 0.5 + 0.14), beamY - 0.12, 0);
      g.add(cpl);

      if (hasHoses) {
        const hose = new THREE.Mesh(this.rs.hoseGeo, this.rs.chassisMat);
        hose.position.set(sx * (L * 0.5 + 0.08), beamY - 0.04, sx * 0.14);
        if (sx < 0) hose.rotation.y = Math.PI;
        g.add(hose);
      }
    }
  }

  _addWheels(g, v, L) {
    const rimMat = this.rs.steelMat;
    const darkMat = this.rs.chassisMat;
    const hubColor =
      v.kind === 'loco_a3' ? 0x2f7a2c :
      v.kind === 'loco_a4' ? 0xa82420 :
      v.kind === 'loco_gwr' ? 0x184225 :
      v.kind === 'loco_08' ? 0x1a442b : 0x22252a;
    const hubMat = this._makeEnamelMat(hubColor, 0.35);

    g.userData.wheels = [];
    g.userData.rods = [];
    g.userData.valveGear = [];

    const addWheelSet = (wx, r, spoked = false, spokeCount = 10) => {
      for (const wz of [-0.36, 0.36]) {
        const cy = 0.26 + (r - 0.16) * 0.35;
        const wGrp = new THREE.Group();
        wGrp.position.set(wx, cy, wz);

        // Steel wheel tire
        const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.09, 16), rimMat);
        w.rotation.x = Math.PI / 2;
        wGrp.add(w);

        // Inner wheel flange (slightly larger radius on inner rail face)
        const flange = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r * 1.12, 0.025, 16), rimMat);
        flange.rotation.x = Math.PI / 2;
        flange.position.z = wz > 0 ? -0.042 : 0.042;
        wGrp.add(flange);

        if (spoked) {
          // Painted outer rim ring + central boss + radial spokes + balance weight
          const rimRing = new THREE.Mesh(new THREE.TorusGeometry(r * 0.78, r * 0.08, 6, 16), hubMat);
          rimRing.position.z = wz > 0 ? 0.04 : -0.04;
          wGrp.add(rimRing);

          const boss = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.26, r * 0.26, 0.11, 10), hubMat);
          boss.rotation.x = Math.PI / 2;
          wGrp.add(boss);

          const spokeGeo = new THREE.BoxGeometry(r * 1.52, r * 0.075, 0.045);
          for (let si = 0; si < spokeCount / 2; si++) {
            const sp = new THREE.Mesh(spokeGeo, hubMat);
            sp.rotation.z = (si / (spokeCount / 2)) * Math.PI;
            wGrp.add(sp);
          }

          // Crescent balance weight on drivers
          if (r >= 0.20) {
            const cw = new THREE.Mesh(new THREE.BoxGeometry(r * 0.56, r * 0.24, 0.065), hubMat);
            cw.position.set(0, -r * 0.52, wz > 0 ? 0.015 : -0.015);
            wGrp.add(cw);
          }
        } else {
          // Solid painted wheel centre / boss
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.11, 12), hubMat);
          hub.rotation.x = Math.PI / 2;
          wGrp.add(hub);
        }

        wGrp.userData.spinScale = 0.24 / Math.max(0.12, r);
        g.add(wGrp);
        g.userData.wheels.push(wGrp);
      }
    };

    const addSteamValveGear = (cylX, drvX, drvY) => {
      for (const side of [-1, 1]) {
        const wz = side * 0.455;
        // Steam Cylinder Block
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.56, 12), this.rs.smokeboxMat);
        cyl.rotation.z = Math.PI / 2;
        cyl.position.set(cylX, 0.34, wz * 0.94);
        cyl.castShadow = true;
        g.add(cyl);

        // Front Cylinder Brass End Cap
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 10), this.rs.brassMat);
        cap.rotation.z = Math.PI / 2;
        cap.position.set(cylX + 0.29, 0.34, wz * 0.94);
        g.add(cap);

        // Twin Steel Slidebars
        for (const dy of [-0.045, 0.045]) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.018, 0.02), rimMat);
          bar.position.set(cylX - 0.58, 0.34 + dy, wz);
          g.add(bar);
        }

        // Reciprocating Crosshead
        const crosshead = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.048), rimMat);
        const chBaseX = cylX - 0.56;
        crosshead.position.set(chBaseX, 0.34, wz);
        g.add(crosshead);

        // Main Connecting Rod linking Crosshead to Middle Driving Crankpin
        const rodLen = Math.max(0.55, chBaseX - drvX);
        const connRod = new THREE.Mesh(new THREE.BoxGeometry(rodLen, 0.042, 0.026), rimMat);
        connRod.position.set((chBaseX + drvX) * 0.5, (0.34 + drvY) * 0.5, wz + side * 0.012);
        g.add(connRod);

        g.userData.valveGear.push({
          crosshead,
          connRod,
          chBaseX,
          chY: 0.34,
          drvX,
          drvY,
          radius: 0.065
        });
      }
    };

    const addSteamCabInterior = (cabX) => {
      // Glowing steam firebox + brass backhead & driver/fireman silhouettes
      const backhead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.66), darkMat);
      backhead.position.set(cabX + 0.26, 0.96, 0);
      g.add(backhead);

      const fbMat = new THREE.MeshBasicMaterial({ color: 0xff6a1a });
      const fb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.44), fbMat);
      fb.position.set(cabX + 0.22, 0.92, 0);
      g.add(fb);
      this.fireboxLights.push(fbMat);

      for (const cz of [-0.24, 0.24]) {
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.30, 8), darkMat);
        torso.position.set(cabX - 0.12, 1.06, cz);
        g.add(torso);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), darkMat);
        head.position.set(cabX - 0.12, 1.26, cz);
        g.add(head);
      }
    };

    if (v.kind === 'loco_a3' || v.kind === 'loco_a4') {
      // 4-6-2 Pacific: 2 front bogie wheels, 3 large spoked driving wheels + valve gear, 1 trailing wheel
      addWheelSet(L * 0.38, 0.14, true, 6);
      addWheelSet(L * 0.25, 0.14, true, 6);
      addWheelSet(L * 0.08, 0.26, true, 10);
      addWheelSet(-L * 0.08, 0.26, true, 10);
      addWheelSet(-L * 0.24, 0.26, true, 10);
      addWheelSet(-L * 0.40, 0.16, true, 8);
      for (const wz of [-0.43, 0.43]) {
        const rod = new THREE.Mesh(new THREE.BoxGeometry(L * 0.36, 0.052, 0.032), rimMat);
        rod.position.set(-L * 0.08, 0.28, wz);
        rod.userData = { baseX: -L * 0.08, baseY: 0.28, radius: 0.065 };
        g.add(rod);
        g.userData.rods.push(rod);
      }
      addSteamValveGear(L * 0.32, -L * 0.08, 0.295);
      addSteamCabInterior(-L * 0.34);
    } else if (v.kind === 'loco_08') {
      // 0-6-0 Shunter: 3 spoked coupled wheels + outside coupling rod
      addWheelSet(L * 0.28, 0.21, true, 8);
      addWheelSet(0, 0.21, true, 8);
      addWheelSet(-L * 0.28, 0.21, true, 8);
      for (const wz of [-0.43, 0.43]) {
        const rod = new THREE.Mesh(new THREE.BoxGeometry(L * 0.6, 0.055, 0.035), rimMat);
        rod.position.set(0, 0.27, wz);
        rod.userData = { baseX: 0, baseY: 0.27, radius: 0.06 };
        g.add(rod);
        g.userData.rods.push(rod);
      }
    } else if (v.kind === 'loco_47' || v.kind === 'loco_55' || v.kind === 'loco_hst' || v.kind === 'coach_pullman' || v.kind === 'coach_teak' || v.kind === 'coach_br' || v.kind === 'coach_gwr' || v.kind === 'coach_hst') {
      // Twin 4-wheel bogies with spring bolsters, axlebox caps & brake shoes
      for (const bx of [-L * 0.32, L * 0.32]) {
        addWheelSet(bx - 0.26, 0.16);
        addWheelSet(bx + 0.26, 0.16);
        for (const wz of [-0.43, 0.43]) {
          const sf = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.065), darkMat);
          sf.position.set(bx, 0.29, wz);
          g.add(sf);
          // Central spring bolster
          const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.085), darkMat);
          bolster.position.set(bx, 0.27, wz);
          g.add(bolster);
          for (const ax of [-0.26, 0.26]) {
            const box = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.095), darkMat);
            box.position.set(bx + ax, 0.26, wz);
            g.add(box);
          }
        }
      }
    } else if (v.kind === 'tender_a3' || v.kind === 'tender_a4' || v.kind === 'tender_gwr') {
      // 6-wheel tender with spoked wheels & external axleboxes
      addWheelSet(L * 0.30, 0.17, true, 8);
      addWheelSet(0, 0.17, true, 8);
      addWheelSet(-L * 0.30, 0.17, true, 8);
      for (const wz of [-0.43, 0.43]) {
        for (const ax of [-L * 0.30, 0, L * 0.30]) {
          const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.09), darkMat);
          box.position.set(ax, 0.27, wz);
          g.add(box);
        }
      }
    } else if (v.kind === 'loco_gwr') {
      // 4-6-0 GWR King Class spoked steam wheels, valve gear & cab interior
      addWheelSet(L * 0.37, 0.14, true, 6);
      addWheelSet(L * 0.18, 0.23, true, 10);
      addWheelSet(0, 0.23, true, 10);
      addWheelSet(-L * 0.18, 0.23, true, 10);
      for (const wz of [-0.44, 0.44]) {
        const rod = new THREE.Mesh(new THREE.BoxGeometry(L * 0.42, 0.052, 0.032), rimMat);
        rod.position.set(0, 0.28, wz);
        rod.userData = { baseX: 0, baseY: 0.28, radius: 0.06 };
        g.add(rod);
        g.userData.rods.push(rod);
      }
      addSteamValveGear(L * 0.34, 0, 0.285);
      addSteamCabInterior(-L * 0.34);
    } else {
      // 4-wheel goods wagons & brake vans with W-iron axleboxes
      addWheelSet(L * 0.28, 0.16);
      addWheelSet(-L * 0.28, 0.16);
      for (const wz of [-0.43, 0.43]) {
        for (const ax of [-L * 0.28, L * 0.28]) {
          const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.08), darkMat);
          box.position.set(ax, 0.30, wz);
          g.add(box);
        }
      }
    }
  }

  _getOrCreateVehicleMesh(v, trainIdx) {
    if (this.vehicleGroups.has(v)) return this.vehicleGroups.get(v);

    const g = new THREE.Group();
    const L = v.length * S;
    const W = 1.05;

    // Weathered Metallic Chassis & Underframe
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(L, 0.22, W),
      this.rs.chassisMat
    );
    chassis.position.y = 0.48;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    g.add(chassis);

    this._addWheels(g, v, L);
    this._addBuffers(g, L, W, {
      frontRed: v.kind.startsWith('loco_'),
      rearRed: v.kind.startsWith('loco_47') || v.kind.startsWith('loco_55') || v.kind === 'loco_08' || v.kind.startsWith('tender_')
    });

    const tex = this.rs.textures;
    const addSidePlaque = (x, y, pw, ph, mapTex, zOff = W * 0.5 + 0.015) => {
      const mat = new THREE.MeshStandardMaterial({ map: mapTex, metalness: 0.25, roughness: 0.32 });
      const geo = new THREE.PlaneGeometry(pw, ph);
      for (const side of [-1, 1]) {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, side * zOff);
        m.rotation.y = side > 0 ? 0 : Math.PI;
        g.add(m);
      }
    };

    if (v.kind === 'loco_a3' || v.kind === 'loco_gwr') {
      const locoCol = v.kind === 'loco_gwr' ? 0x0c361a : 0x1b6e19;
      const bodyMat = this._makeEnamelMat(locoCol, 0.24, true);

      // Running Plate (Footplate) with livery lining edge
      const footplate = new THREE.Mesh(new THREE.BoxGeometry(L * 0.98, 0.08, W + 0.08), this.rs.chassisMat);
      footplate.position.set(0, 0.62, 0);
      footplate.castShadow = true;
      g.add(footplate);

      // Enamelled Cylindrical Boiler
      const boilerLen = L * 0.56;
      const boiler = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.47, boilerLen, 20),
        bodyMat
      );
      boiler.rotation.z = Math.PI / 2;
      boiler.position.set(L * 0.06, 1.06, 0);
      boiler.castShadow = true;
      g.add(boiler);

      // Brass/Gold Boiler Bands
      for (const bx of [-0.14, 0.04, 0.22]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.468, 0.468, 0.04, 20), this.rs.brassMat);
        band.rotation.z = Math.PI / 2;
        band.position.set(L * bx, 1.06, 0);
        g.add(band);
      }

      // Black Smokebox + Front Door Ring & Crossed Brass Dart Handles
      const smokebox = new THREE.Mesh(
        new THREE.CylinderGeometry(0.47, 0.47, L * 0.22, 20),
        this.rs.smokeboxMat
      );
      smokebox.rotation.z = Math.PI / 2;
      smokebox.position.set(L * 0.37, 1.06, 0);
      smokebox.castShadow = true;
      g.add(smokebox);

      const sbDoor = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), this.rs.smokeboxMat);
      sbDoor.rotation.z = -Math.PI / 2;
      sbDoor.position.set(L * 0.47, 1.06, 0);
      g.add(sbDoor);

      // Smokebox Door Brass Dart Handles & Front Numberplate
      const dartHub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 8), this.rs.brassMat);
      dartHub.rotation.z = Math.PI / 2;
      dartHub.position.set(L * 0.525, 1.06, 0);
      g.add(dartHub);
      for (const ang of [0.35, -0.55]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.025), this.rs.brassMat);
        arm.position.set(L * 0.535, 1.06, 0);
        arm.rotation.x = ang;
        g.add(arm);
      }

      const frontPlateMat = new THREE.MeshStandardMaterial({
        map: v.kind === 'loco_gwr' ? tex.plates.kingNum : tex.plates.scotsmanNum,
        metalness: 0.2,
        roughness: 0.35
      });
      const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.12), frontPlateMat);
      frontPlate.rotation.y = Math.PI / 2;
      frontPlate.position.set(L * 0.505, 0.52, 0);
      g.add(frontPlate);

      // Turned LatheGeometry Chimney, Brass Dome & Safety Valve
      const chim = new THREE.Mesh(this.rs.chimneyGeo, this.rs.smokeboxMat);
      chim.position.set(L * 0.38, 1.44, 0);
      chim.castShadow = true;
      g.add(chim);

      const dome = new THREE.Mesh(this.rs.domeGeo, v.kind === 'loco_gwr' ? this.rs.brassMat : bodyMat);
      dome.position.set(L * 0.10, 1.44, 0);
      g.add(dome);

      const valve = new THREE.Mesh(this.rs.safetyValveGeo, this.rs.brassMat);
      valve.position.set(-L * 0.12, 1.44, 0);
      g.add(valve);

      // TubeGeometry Boiler Handrails & Steam Delivery Pipes on both sides
      for (const side of [-1, 1]) {
        const railCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-L * 0.22, 1.24, side * 0.46),
          new THREE.Vector3(L * 0.12, 1.24, side * 0.46),
          new THREE.Vector3(L * 0.44, 1.24, side * 0.46),
          new THREE.Vector3(L * 0.47, 1.08, side * 0.34)
        ]);
        const handrail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 14, 0.018, 6, false), this.rs.brassMat);
        g.add(handrail);

        const pipeCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(L * 0.34, 0.96, side * 0.42),
          new THREE.Vector3(L * 0.36, 0.72, side * 0.49),
          new THREE.Vector3(L * 0.32, 0.56, side * 0.46)
        ]);
        const steamPipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 8, 0.032, 6, false), this.rs.steelMat);
        g.add(steamPipe);
      }

      // Detailed Cab with Curved Roof & Glazed Side Windows
      const cabLen = L * 0.26;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(cabLen, 1.08, W), bodyMat);
      cab.position.set(-L * 0.34, 1.12, 0);
      cab.castShadow = true;
      g.add(cab);

      const cabRoof = new THREE.Mesh(this._makeCurvedRoofGeo(cabLen + 0.16, W + 0.08, 0.18), this.rs.smokeboxMat);
      cabRoof.position.set(-L * 0.34, 1.66, 0);
      cabRoof.castShadow = true;
      g.add(cabRoof);

      const cabWin = new THREE.Mesh(new THREE.BoxGeometry(cabLen * 0.52, 0.38, W + 0.03), this.rs.darkGlassMat);
      cabWin.position.set(-L * 0.34, 1.32, 0);
      g.add(cabWin);

      // Gold Livery Lining Stripe along Cab + Cabside Numberplate & Boiler Nameplate
      const cabStripe = new THREE.Mesh(new THREE.BoxGeometry(cabLen + 0.02, 0.055, W + 0.025), this.rs.brassMat);
      cabStripe.position.set(-L * 0.34, 0.86, 0);
      g.add(cabStripe);

      addSidePlaque(-L * 0.34, 1.00, cabLen * 0.62, 0.22, v.kind === 'loco_gwr' ? tex.plates.kingNum : tex.plates.scotsmanNum);
      addSidePlaque(L * 0.02, 0.78, L * 0.24, 0.18, v.kind === 'loco_gwr' ? tex.plates.kingName : tex.plates.scotsmanName, 0.47);
    } else if (v.kind === 'loco_a4') {
      // Streamlined LNER Class A4 "Mallard" in Deep Glossy Garter Blue
      const garterMat = this._makeEnamelMat(0x0a3c8c, 0.20, true);
      const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.50, L * 0.62, 20), garterMat);
      casing.rotation.z = Math.PI / 2;
      casing.position.set(L * 0.02, 1.05, 0);
      casing.castShadow = true;
      g.add(casing);

      // Lower Valance Skirt
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(L * 0.82, 0.42, W * 0.98), garterMat);
      skirt.position.set(-L * 0.04, 0.78, 0);
      g.add(skirt);

      // Sculpted ExtrudeGeometry Streamlined Wedge Nose
      const noseLen = L * 0.28;
      const noseShape = new THREE.Shape();
      noseShape.moveTo(0, 0);
      noseShape.lineTo(noseLen, 0);
      noseShape.lineTo(noseLen, 0.18);
      noseShape.quadraticCurveTo(noseLen * 0.55, 0.82, 0, 0.96);
      noseShape.closePath();
      const noseGeo = new THREE.ExtrudeGeometry(noseShape, {
        depth: W * 0.90,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.04,
        bevelSegments: 2
      });
      noseGeo.translate(0, 0, -W * 0.45);
      const nose = new THREE.Mesh(noseGeo, garterMat);
      nose.position.set(L * 0.25, 0.58, 0);
      nose.castShadow = true;
      g.add(nose);

      // Double Kylchap Chimney (LatheGeometry)
      const chim = new THREE.Mesh(this.rs.chimneyGeo, this.rs.smokeboxMat);
      chim.scale.set(0.95, 0.62, 1.15);
      chim.position.set(L * 0.26, 1.42, 0);
      g.add(chim);

      // Stainless Steel Streamlined Handrail
      for (const side of [-1, 1]) {
        const c = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-L * 0.22, 1.18, side * 0.49),
          new THREE.Vector3(L * 0.26, 1.18, side * 0.49),
          new THREE.Vector3(L * 0.44, 0.88, side * 0.42)
        ]);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 12, 0.016, 6, false), this.rs.steelMat));
      }

      // V-Front Cab with Curved Roof & Glazed Windows
      const cabLen = L * 0.24;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(cabLen, 1.08, W), garterMat);
      cab.position.set(-L * 0.35, 1.12, 0);
      cab.castShadow = true;
      g.add(cab);

      const cabRoof = new THREE.Mesh(this._makeCurvedRoofGeo(cabLen + 0.12, W + 0.06, 0.16), garterMat);
      cabRoof.position.set(-L * 0.35, 1.66, 0);
      g.add(cabRoof);

      const cabWin = new THREE.Mesh(new THREE.BoxGeometry(cabLen * 0.5, 0.36, W + 0.03), this.rs.darkGlassMat);
      cabWin.position.set(-L * 0.35, 1.32, 0);
      g.add(cabWin);

      // Stainless Steel Waist Trim Stripe + Cabside 4468 & MALLARD Nameplates
      const trim = new THREE.Mesh(new THREE.BoxGeometry(L * 0.84, 0.05, W + 0.03), this.rs.steelMat);
      trim.position.set(-L * 0.05, 0.72, 0);
      g.add(trim);

      addSidePlaque(-L * 0.35, 1.00, cabLen * 0.62, 0.22, tex.plates.mallardNum);
      addSidePlaque(L * 0.02, 0.96, L * 0.22, 0.18, tex.plates.mallardName, W * 0.50);
    } else if (v.kind === 'loco_47' || v.kind === 'loco_55') {
      const bodyCol = v.kind === 'loco_55' ? 0x0c4524 : 0x0b3570;
      const bodyMat = this._makeEnamelMat(bodyCol, 0.25, true);
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x383c42, metalness: 0.3, roughness: 0.62 });
      const bodyLen = L * (v.kind === 'loco_55' ? 0.78 : 0.98);

      const body = new THREE.Mesh(new THREE.BoxGeometry(bodyLen, 0.98, W), bodyMat);
      body.position.y = 1.06;
      body.castShadow = true;
      g.add(body);

      // Detailed Bodyside Livery & Louvered Grille Panels
      addSidePlaque(0, 1.04, bodyLen * 0.92, 0.68, v.kind === 'loco_55' ? tex.dieselSides.deltic : tex.dieselSides.c47, W * 0.5 + 0.008);

      const roof = new THREE.Mesh(this._makeCurvedRoofGeo(bodyLen, W + 0.02, 0.15), roofMat);
      roof.position.y = 1.55;
      roof.castShadow = true;
      g.add(roof);

      // Roof Exhaust Ports, Fan Grilles & Twin-Tone Horns
      const grille = new THREE.Mesh(new THREE.BoxGeometry(bodyLen * 0.45, 0.06, W * 0.55), this.rs.chassisMat);
      grille.position.y = 1.68;
      g.add(grille);
      for (const sx of [-1, 1]) {
        for (const hz of [-0.12, 0.12]) {
          const horn = new THREE.Mesh(this.rs.hornGeo, this.rs.steelMat);
          horn.position.set(sx * (bodyLen * 0.40), 1.71, hz);
          if (sx < 0) horn.rotation.y = Math.PI;
          g.add(horn);
        }
      }

      if (v.kind === 'loco_55') {
        // Two-Tone Deltic Lime Waistband, ALYCIDON Nameplate, Twin Noses & Headcode Boxes
        const stripeMat = this._makeEnamelMat(0xcfd97c, 0.28);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(bodyLen + 0.02, 0.14, W + 0.03), stripeMat);
        stripe.position.y = 0.66;
        g.add(stripe);

        addSidePlaque(0, 1.02, L * 0.20, 0.16, tex.plates.delticName, W * 0.5 + 0.016);

        const yellowMat = this._makeEnamelMat(0xe8be20, 0.28);
        const hcMat = new THREE.MeshBasicMaterial({ map: tex.headcodes.deltic });
        for (const sx of [-1, 1]) {
          const nose = new THREE.Mesh(new THREE.BoxGeometry(L * 0.14, 0.66, W * 0.94), bodyMat);
          nose.position.set(sx * (L * 0.43), 0.90, 0);
          nose.castShadow = true;
          g.add(nose);

          const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, W * 0.88), yellowMat);
          frontPanel.position.set(sx * (L * 0.49), 0.88, 0);
          g.add(frontPanel);

          const hc = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.14), hcMat);
          hc.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
          hc.position.set(sx * (L * 0.525), 1.06, 0);
          g.add(hc);

          // Recessed Cab Windscreens
          const wind = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, W * 0.76), this.rs.darkGlassMat);
          wind.position.set(sx * (bodyLen * 0.5 + 0.01), 1.36, 0);
          g.add(wind);
        }
      } else {
        // Class 47 BR Blue with Full Yellow Ends, Headcode Boxes & Recessed Cab Windscreens
        const yellowMat = this._makeEnamelMat(0xebb91c, 0.26);
        const hcMat = new THREE.MeshBasicMaterial({ map: tex.headcodes.c47 });
        for (const sx of [-1, 1]) {
          const end = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.96, W + 0.02), yellowMat);
          end.position.set(sx * (L * 0.47), 1.06, 0);
          g.add(end);

          const hc = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.14), hcMat);
          hc.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
          hc.position.set(sx * (L * 0.515), 1.02, 0);
          g.add(hc);

          const wind = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.30, W * 0.78), this.rs.darkGlassMat);
          wind.position.set(sx * (L * 0.495), 1.32, 0);
          g.add(wind);
        }
        const sideWin = new THREE.Mesh(new THREE.BoxGeometry(L * 0.16, 0.28, W + 0.03), this.rs.darkGlassMat);
        for (const sx of [-1, 1]) {
          const sw = sideWin.clone();
          sw.position.set(sx * (L * 0.34), 1.32, 0);
          g.add(sw);
        }
      }
    } else if (v.kind === 'loco_hst') {
      // Class 43 InterCity 125 HST with ExtrudeGeometry Aerodynamic Wedge Nose & Branding
      const hstBlue = this._makeEnamelMat(0x164178, 0.22, true);
      const hstYellow = this._makeEnamelMat(0xedb91a, 0.24);
      const bodyLen = L * 0.72;

      const body = new THREE.Mesh(new THREE.BoxGeometry(bodyLen, 0.98, W), hstBlue);
      body.position.set(-L * 0.13, 1.06, 0);
      body.castShadow = true;
      g.add(body);

      addSidePlaque(-L * 0.13, 1.04, bodyLen * 0.94, 0.72, tex.dieselSides.hst, W * 0.5 + 0.008);

      const roof = new THREE.Mesh(this._makeCurvedRoofGeo(bodyLen, W + 0.02, 0.14), this.rs.chassisMat);
      roof.position.set(-L * 0.13, 1.55, 0);
      g.add(roof);

      const exhaust = new THREE.Mesh(new THREE.BoxGeometry(bodyLen * 0.42, 0.05, W * 0.52), this.rs.smokeboxMat);
      exhaust.position.set(-L * 0.10, 1.68, 0);
      g.add(exhaust);

      // Sculpted Aerodynamic HST Wedge Nose
      const noseLen = L * 0.30;
      const nShape = new THREE.Shape();
      nShape.moveTo(0, 0);
      nShape.lineTo(noseLen, 0);
      nShape.lineTo(noseLen, 0.24);
      nShape.lineTo(noseLen * 0.28, 0.96);
      nShape.lineTo(0, 0.98);
      nShape.closePath();
      const nGeo = new THREE.ExtrudeGeometry(nShape, {
        depth: W * 0.92,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.03,
        bevelSegments: 2
      });
      nGeo.translate(0, 0, -W * 0.46);
      const nose = new THREE.Mesh(nGeo, hstYellow);
      nose.position.set(L * 0.21, 0.58, 0);
      nose.castShadow = true;
      g.add(nose);

      // Sloped Recessed Cab Windscreen
      const wind = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, W * 0.76), this.rs.darkGlassMat);
      wind.position.set(L * 0.36, 1.24, 0);
      wind.rotation.z = -0.62;
      g.add(wind);

      const band = new THREE.Mesh(new THREE.BoxGeometry(bodyLen + 0.02, 0.16, W + 0.03), hstYellow);
      band.position.set(-L * 0.13, 0.68, 0);
      g.add(band);
    } else if (v.kind === 'loco_08') {
      const shunterMat = this._makeEnamelMat(0x19422a, 0.32, true);
      const hood = new THREE.Mesh(new THREE.BoxGeometry(L * 0.62, 0.80, W * 0.84), shunterMat);
      hood.position.set(L * 0.14, 0.96, 0);
      hood.castShadow = true;
      g.add(hood);

      addSidePlaque(L * 0.14, 0.96, L * 0.56, 0.56, tex.dieselSides.shunter, W * 0.42 + 0.008);

      const hoodRoof = new THREE.Mesh(this._makeCurvedRoofGeo(L * 0.62, W * 0.86, 0.10), this.rs.chassisMat);
      hoodRoof.position.set(L * 0.14, 1.36, 0);
      g.add(hoodRoof);

      // Authentic Diagonal Yellow/Black Wasp-Stripe Ends
      const waspMat = new THREE.MeshStandardMaterial({ map: tex.waspTex, roughness: 0.35, metalness: 0.1 });
      const frontWasp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, W * 0.82), waspMat);
      frontWasp.position.set(L * 0.45, 0.94, 0);
      g.add(frontWasp);

      const rearWasp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, W * 0.92), waspMat);
      rearWasp.position.set(-L * 0.47, 0.86, 0);
      g.add(rearWasp);

      const cab = new THREE.Mesh(new THREE.BoxGeometry(L * 0.34, 1.08, W), shunterMat);
      cab.position.set(-L * 0.30, 1.12, 0);
      cab.castShadow = true;
      g.add(cab);

      const cabRoof = new THREE.Mesh(this._makeCurvedRoofGeo(L * 0.38, W + 0.06, 0.14), this.rs.chassisMat);
      cabRoof.position.set(-L * 0.30, 1.66, 0);
      g.add(cabRoof);

      const cabWin = new THREE.Mesh(new THREE.BoxGeometry(L * 0.22, 0.34, W + 0.03), this.rs.darkGlassMat);
      cabWin.position.set(-L * 0.30, 1.36, 0);
      g.add(cabWin);

      addSidePlaque(-L * 0.30, 0.96, L * 0.24, 0.18, tex.plates.shunterNum);
    } else if (v.kind.startsWith('tender_')) {
      // Flared Steam Tender (ExtrudeGeometry) with Coal Bunker Heap, Lettering & Rear Ladder
      const tMat = this._makeEnamelMat(v.color, 0.26, true);
      const tShape = new THREE.Shape();
      tShape.moveTo(-W * 0.48, 0);
      tShape.lineTo(W * 0.48, 0);
      tShape.lineTo(W * 0.48, 0.56);
      tShape.lineTo(W * 0.54, 0.72);
      tShape.lineTo(-W * 0.54, 0.72);
      tShape.lineTo(-W * 0.48, 0.56);
      tShape.closePath();
      const tGeo = new THREE.ExtrudeGeometry(tShape, {
        depth: L * 0.94,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.02,
        bevelSegments: 2
      });
      tGeo.translate(0, 0, -L * 0.47);
      tGeo.rotateY(Math.PI / 2);
      const tenderBody = new THREE.Mesh(tGeo, tMat);
      tenderBody.position.y = 0.58;
      tenderBody.castShadow = true;
      g.add(tenderBody);

      if (tex.tenderSides[v.kind]) {
        addSidePlaque(0, 0.88, L * 0.82, 0.46, tex.tenderSides[v.kind], W * 0.49);
      }

      // Water Filler Hatch & Rear Access Ladder
      const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10), this.rs.smokeboxMat);
      hatch.position.set(-L * 0.36, 1.33, 0);
      g.add(hatch);

      for (const lz of [-0.12, 0.12]) {
        const stile = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.72, 0.025), this.rs.chassisMat);
        stile.position.set(-L * 0.49, 0.96, lz);
        g.add(stile);
      }

      // Mound of Coal inside Tender
      const coal = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 1), this.rs.coalMat);
      coal.scale.set(L * 0.65, 0.55, 0.82);
      coal.position.set(L * 0.04, 1.32, 0);
      g.add(coal);
    } else {
      // Coaches & Goods Wagons
      const isCoach = v.kind.startsWith('coach_');
      const h = v.roof ? 0.98 : 0.64;
      const bodyMat = isCoach
        ? this._makeEnamelMat(v.color, 0.25, true)
        : new THREE.MeshStandardMaterial({
            map: (tex.wagonSides && tex.wagonSides[v.kind]) ? tex.wagonSides[v.kind] : this.pbr.timber.map,
            bumpMap: this.pbr.timber.bumpMap,
            bumpScale: 0.05,
            color: (tex.wagonSides && tex.wagonSides[v.kind]) ? 0xffffff : v.color,
            roughness: 0.82
          });

      const body = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, h, W), bodyMat);
      body.position.y = 0.58 + h / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      if (v.roof) {
        const roofMat = new THREE.MeshStandardMaterial({ color: v.roof, roughness: 0.62, metalness: 0.08 });
        const roof = new THREE.Mesh(this._makeCurvedRoofGeo(L * 0.98, W + 0.06, 0.19), roofMat);
        roof.position.y = 0.58 + h;
        roof.castShadow = true;
        g.add(roof);

        if (isCoach) {
          // Roof Torpedo Ventilators
          for (const vx of [-L * 0.30, -L * 0.10, L * 0.10, L * 0.30]) {
            const vent = new THREE.Mesh(this.rs.ventGeo, roofMat);
            vent.position.set(vx, 0.58 + h + 0.20, 0);
            g.add(vent);
          }
        }
      }

      // Coach Recessed Glazed Windows, Livery Panelling, Brass Door Handles & Gangway Bellows
      if (isCoach) {
        // Cream / Gold upper & waist livery band
        const trimCol = v.trim || '#e8d8b0';
        const trimMat = this._makeEnamelMat(trimCol, 0.28);
        const upperBand = new THREE.Mesh(new THREE.BoxGeometry(L * 0.965, 0.38, W + 0.012), trimMat);
        upperBand.position.y = 1.18;
        g.add(upperBand);

        if (tex.coachLower[v.kind]) {
          addSidePlaque(0, 0.77, L * 0.92, 0.32, tex.coachLower[v.kind], W * 0.5 + 0.01);
        }

        const lining = new THREE.Mesh(new THREE.BoxGeometry(L * 0.968, 0.04, W + 0.018), this.rs.brassMat);
        lining.position.y = 0.96;
        g.add(lining);

        // Brass Door Handles at both ends
        for (const dx of [-L * 0.43, L * 0.43]) {
          for (const side of [-1, 1]) {
            const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.10, 0.03), this.rs.brassMat);
            handle.position.set(dx, 0.98, side * (W * 0.5 + 0.02));
            g.add(handle);
          }
        }

        // Individual recessed window bays (warm interior glow at dusk/night)
        const winMat = new THREE.MeshBasicMaterial({ color: 0x262e38 });
        const numWins = 5;
        const winW = (L * 0.78) / numWins - 0.12;
        for (let wi = 0; wi < numWins; wi++) {
          const wx = -L * 0.39 + (wi + 0.5) * ((L * 0.78) / numWins);
          const frame = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.05, 0.34, W + 0.022), this.rs.chassisMat);
          frame.position.set(wx, 1.19, 0);
          g.add(frame);
          const pane = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.28, W + 0.032), winMat);
          pane.position.set(wx, 1.19, 0);
          g.add(pane);
        }
        this.trainLights.push({ mat: winMat, type: 'coach' });

        // End Gangway Bellows
        for (const sx of [-1, 1]) {
          const gang = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.84, 0.52), this.rs.gangwayMat);
          gang.position.set(sx * (L * 0.49), 1.04, 0);
          g.add(gang);
        }
      }

      // Brake Van Tail Lamp & Verandah Handrails
      if (v.kind === 'brake_van') {
        const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2218 });
        const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.10), this.rs.chassisMat);
        tailLamp.position.set(-L * 0.49, 0.88, 0.28);
        g.add(tailLamp);
        const tailLens = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), tailMat);
        tailLens.position.set(-L * 0.535, 0.88, 0.28);
        g.add(tailLens);
      }

      // Dynamic Coal Load inside Open Coal Wagons
      if (v.kind === 'wagon_coal') {
        const coalMesh = new THREE.Mesh(
          new THREE.BoxGeometry(L * 0.86, 0.42, W * 0.84),
          this.rs.coalMat
        );
        coalMesh.position.y = 1.1;
        g.add(coalMesh);
        g.userData.coalMesh = coalMesh;
      }
    }

    // Locomotive Headlamp & Dynamic Headlight Beam Cone
    if (v.kind.startsWith('loco_')) {
      const headMat = new THREE.MeshBasicMaterial({ color: 0xfff4c2 });
      const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 10), this.rs.brassMat);
      lampHousing.rotation.z = Math.PI / 2;
      lampHousing.position.set(L * 0.49, 0.78, 0);
      g.add(lampHousing);

      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), headMat);
      lamp.position.set(L * 0.53, 0.78, 0);
      g.add(lamp);
      this.trainLights.push({ mat: headMat, type: 'head' });

      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xffe9a3,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 5.4, 10, 1, true), coneMat);
      cone.rotation.z = Math.PI / 2;
      cone.position.set(L * 0.53 + 2.7, 0.72, 0);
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

    // 5 Weather & Time-of-Day Presets (rich, deep colours under ACESFilmicToneMapping + sRGB)
    const presets = {
      morning:     { bg: 0xd9c2a3, sunHex: 0xffca8a, sun: 1.32, hemi: 0.34, amb: 0.11, rim: 0.20, exp: 0.92, win: 0xffd7a8, lamp: 0.55, dusk: 0.45 },
      daylight:    { bg: 0x2a241e, sunHex: 0xffe6be, sun: 1.48, hemi: 0.36, amb: 0.12, rim: 0.22, exp: 0.94, win: 0x8ec2eb, lamp: 0.30, dusk: 0.0  },
      dusk:        { bg: 0x121726, sunHex: 0xff8d42, sun: 0.40, hemi: 0.18, amb: 0.08, rim: 0.16, exp: 0.84, win: 0x263154, lamp: 1.55, dusk: 2.25 },
      rainy_night: { bg: 0x070b14, sunHex: 0x7090bf, sun: 0.18, hemi: 0.13, amb: 0.07, rim: 0.12, exp: 0.78, win: 0x0d1526, lamp: 1.80, dusk: 2.60 },
      winter_snow: { bg: 0xb0c3d6, sunHex: 0xe6f0ff, sun: 1.12, hemi: 0.42, amb: 0.14, rim: 0.24, exp: 0.93, win: 0xd4e5f5, lamp: 1.05, dusk: 1.40 }
    };
    const pr = presets[atm] || presets.daylight;
    const blend = Math.min(1, dt * 6);
    this.scene.background.lerp(new THREE.Color(pr.bg), blend);
    this.scene.fog.color.copy(this.scene.background);
    this.sunLight.color.lerp(new THREE.Color(pr.sunHex), blend);
    this.sunLight.intensity += (pr.sun - this.sunLight.intensity) * blend;
    this.hemiLight.intensity += (pr.hemi - this.hemiLight.intensity) * blend;
    if (this.ambientLight) this.ambientLight.intensity += (pr.amb - this.ambientLight.intensity) * blend;
    if (this.rimLight) this.rimLight.intensity += (pr.rim - this.rimLight.intensity) * blend;
    this.renderer.toneMappingExposure += (pr.exp - this.renderer.toneMappingExposure) * blend;
    if (this.windowGlassMat) this.windowGlassMat.color.setHex(pr.win);
    if (this.roomLampLight) this.roomLampLight.intensity = pr.lamp;
    if (this.roomLampShadeMat) this.roomLampShadeMat.color.setHex((isNightish || isSnow) ? 0xffe4a8 : 0xf5ebd6);
    for (const l of this.duskLights) l.intensity = pr.dusk;
    for (const m of this.cottageWindows) m.color.setHex((isNightish || isSnow) ? 0xffd166 : 0x262c34);
    for (const tl of this.trainLights) {
      if (tl.type === 'coach') tl.mat.color.setHex((isNightish || isSnow) ? 0xffd978 : 0x262e38);
      else tl.mat.color.setHex((isNightish || isSnow) ? 0xfff8dc : 0xffe8a6);
    }
    for (const cone of this.headlightCones) {
      cone.visible = isNightish || isSnow;
    }
    // Frost trees, ground grass & roofs in Winter Snow mode; illuminate station/buffer lamps
    const baseLeafHex = [0x1a3d14, 0x264e1b, 0x346122];
    const snowLeafHex = [0xc2d3ce, 0xd1dfdb, 0xdfe9e7];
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
    for (const bl of this.bufferLampMats) bl.color.setHex(lampsLit ? 0xff1212 : 0x6b1210);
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
        b.mat.color.setHex(lit ? 0xff0808 : 0x3a0c0c);
      }
    }

    // Update Turntable angle
    if (this.turntableGroup) {
      this.turntableGroup.rotation.y = -this.network.turntable.currentAngle;
    }

    // Update Turnout & Signal colors (vivid traffic-light green / amber / red)
    for (const t of this.network.turnouts.values()) {
      const mat = this.turnoutIndicators.get(t.id);
      if (mat) mat.color.setHex(t.state === 'normal' ? 0x00ee38 : 0xffaa00);
    }
    for (const sig of this.network.signals) {
      const mat = this.signalLights.get(sig.id);
      if (mat) {
        mat.color.setHex(sig.aspect === 'red' ? 0xff0808 : sig.aspect === 'amber' ? 0xffaa00 : 0x00ee38);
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
      const cx = Math.cos(train._crankPhase);
      const cy = Math.sin(train._crankPhase);
      for (const v of train.vehicles) {
        const g = this._getOrCreateVehicleMesh(v, idx);
        const p = to3D(v.x + v.derailOffsetX, v.y + v.derailOffsetY, v.z);
        g.position.copy(p);
        g.rotation.set(0, -v.angle + v.derailTilt, v.derailTilt * 0.5);
        syncCoalMesh(v, g);
        if (g.userData.wheels && g.userData.wheels.length > 0) {
          for (const w of g.userData.wheels) {
            w.rotation.z = -train._crankPhase * (w.userData.spinScale || 1);
          }
        }
        if (g.userData.rods && g.userData.rods.length > 0) {
          for (const rod of g.userData.rods) {
            rod.position.x = rod.userData.baseX + cx * rod.userData.radius;
            rod.position.y = rod.userData.baseY + cy * rod.userData.radius;
          }
        }
        if (g.userData.valveGear && g.userData.valveGear.length > 0) {
          for (const vg of g.userData.valveGear) {
            const chX = vg.chBaseX + cx * vg.radius;
            const pinX = vg.drvX + cx * vg.radius;
            const pinY = vg.drvY + cy * vg.radius;
            vg.crosshead.position.x = chX;
            vg.connRod.position.x = (chX + pinX) * 0.5;
            vg.connRod.position.y = (vg.chY + pinY) * 0.5;
            vg.connRod.rotation.z = Math.atan2(vg.chY - pinY, chX - pinX);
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
