// Shared rolling stock PBR materials, procedural textures, geometry helpers,
// underframes (wheels, bogies, coupling rods, valve gear), headlamps and static
// per-material mesh merging. Three.js r128 compatible (sRGBEncoding).

export function rsCore_makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function rsCore_finishTex(canvas, repeatX = 1, repeatY = 1, isSRGB = true) {
  const tex = new THREE.CanvasTexture(canvas);
  if (isSRGB && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function rsCore_createWeatheringMap(seed = 1) {
  const c = rsCore_makeCanvas(256, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(0, 0, 256, 128);
  // Subtle lower grime gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, 'rgba(18, 16, 14, 0.14)');
  grad.addColorStop(0.20, 'rgba(255, 255, 255, 0.02)');
  grad.addColorStop(0.72, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(1.0, 'rgba(24, 18, 12, 0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  let s = seed * 16807 % 2147483647;
  const rnd = () => { s = (s * 48271) % 2147483647; return (s - 1) / 2147483646; };
  for (let i = 0; i < 420; i++) {
    const x = rnd() * 256;
    const y = rnd() * 128;
    const a = 0.02 + rnd() * 0.045;
    ctx.fillStyle = rnd() > 0.5 ? `rgba(28,24,18,${a})` : `rgba(255,255,250,${a * 0.35})`;
    ctx.fillRect(x, y, 1 + rnd() * 3, 2 + rnd() * 14);
  }
  // Keep LINEAR (isSRGB = false) so Three.js r128 does NOT double-gamma-lighten base colors!
  return rsCore_finishTex(c, 1, 1, false);
}

export function rsCore_makeAlphaTextTex(text, fg = '#f2cf58', w = 512, h = 128, fontScale = 0.58) {
  const c = rsCore_makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 4;
  ctx.font = `bold ${Math.round(h * fontScale)}px Georgia, "Times New Roman", serif`;
  ctx.fillText(text, w / 2, h / 2 + 2, w - 16);
  return rsCore_finishTex(c, 1, 1, true);
}

function rsCore_createAlphaArrowTex() {
  const c = rsCore_makeCanvas(256, 128);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  ctx.strokeStyle = '#f2f1ec';
  ctx.lineWidth = 11;
  ctx.lineCap = 'square';
  ctx.beginPath(); ctx.moveTo(42, 46); ctx.lineTo(214, 46); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(42, 82); ctx.lineTo(214, 82); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(106, 22); ctx.lineTo(156, 46); ctx.lineTo(96, 82); ctx.lineTo(148, 106); ctx.stroke();
  return rsCore_finishTex(c, 1, 1, true);
}

function rsCore_createRivetBump() {
  const c = rsCore_makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle panel lines
  ctx.strokeStyle = '#5c5c5c';
  ctx.lineWidth = 2;
  for (let x = 0; x < 256; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
  }
  for (let y = 0; y < 256; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
  }
  // Rivet dots along panel seams
  ctx.fillStyle = '#b4b4b4';
  for (let y = 0; y < 256; y += 64) {
    for (let x = 8; x < 256; x += 12) {
      ctx.beginPath(); ctx.arc(x, y + 6, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, (y + 58) % 256, 1.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  return rsCore_finishTex(c, 2, 1, false);
}

function rsCore_createTimberTex() {
  const c = rsCore_makeCanvas(256, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7e5536';
  ctx.fillRect(0, 0, 256, 128);
  const plankH = 21;
  for (let p = 0; p < 6; p++) {
    const shade = (p % 2 === 0 ? 12 : -10) + ((p * 7) % 9) - 4;
    ctx.fillStyle = `rgb(${124 + shade}, ${80 + Math.round(shade * 0.7)}, ${48 + Math.round(shade * 0.5)})`;
    ctx.fillRect(0, p * plankH + 1, 256, plankH - 2);
    ctx.fillStyle = 'rgba(20,12,8,0.45)';
    ctx.fillRect(0, (p + 1) * plankH - 1, 256, 2);
    for (let g = 0; g < 10; g++) {
      ctx.fillStyle = `rgba(36,22,12,${0.08 + ((g + p) % 3) * 0.04})`;
      ctx.fillRect(0, p * plankH + 2 + g * 1.8, 256, 1);
    }
  }
  return rsCore_finishTex(c, 1, 1, true);
}

function rsCore_createWaspTex() {
  const c = rsCore_makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ebb818';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#181a18';
  for (let i = -256; i < 512; i += 44) {
    ctx.beginPath();
    ctx.moveTo(i, 256);
    ctx.lineTo(i + 22, 256);
    ctx.lineTo(i + 278, 0);
    ctx.lineTo(i + 256, 0);
    ctx.closePath();
    ctx.fill();
  }
  // Subtle grime around edges
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(0,0,0,0.08)');
  grad.addColorStop(0.85, 'rgba(0,0,0,0.02)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return rsCore_finishTex(c, 1, 1, true);
}

function rsCore_createCoalTex() {
  const c = rsCore_makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#121315';
  ctx.fillRect(0, 0, 128, 128);
  let s = 9187;
  const rnd = () => { s = (s * 48271) % 2147483647; return (s - 1) / 2147483646; };
  for (let i = 0; i < 240; i++) {
    const v = 14 + Math.floor(rnd() * 34);
    ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
    ctx.fillRect(rnd() * 128, rnd() * 128, 3 + rnd() * 7, 3 + rnd() * 6);
  }
  return rsCore_finishTex(c, 2, 2, true);
}

function rsCore_createLouvreTex(bg, slatCol) {
  const c = rsCore_makeCanvas(256, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  for (let y = 10; y < 118; y += 8) {
    ctx.fillStyle = slatCol;
    ctx.fillRect(10, y, 236, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(10, y, 236, 1);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 120);
  return rsCore_finishTex(c, 1, 1, true);
}

function rsCore_createArrowTex(bg) {
  const c = rsCore_makeCanvas(256, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#f0efe8';
  ctx.lineWidth = 10;
  ctx.lineCap = 'square';
  // Horizontal bars
  ctx.beginPath(); ctx.moveTo(42, 46); ctx.lineTo(214, 46); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(42, 82); ctx.lineTo(214, 82); ctx.stroke();
  // Diagonal chevrons (BR Double Arrow)
  ctx.beginPath(); ctx.moveTo(106, 22); ctx.lineTo(156, 46); ctx.lineTo(96, 82); ctx.lineTo(148, 106); ctx.stroke();
  return rsCore_finishTex(c, 1, 1, true);
}

function rsCore_createWagonSideTex(bg, plankBorder, label, sub) {
  const c = rsCore_makeCanvas(512, 160);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  // Horizontal planks
  for (let y = 0; y < 160; y += 32) {
    ctx.fillStyle = (Math.floor(y / 32) % 2 === 0) ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, y, 512, 30);
    ctx.fillStyle = plankBorder;
    ctx.fillRect(0, y + 30, 512, 2);
  }
  // Vertical iron strapping
  ctx.fillStyle = 'rgba(24,24,26,0.75)';
  for (const x of [14, 130, 250, 370, 486]) {
    ctx.fillRect(x, 0, 12, 160);
  }
  if (label) {
    ctx.fillStyle = '#ece6d4';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 256, 72);
  }
  if (sub) {
    ctx.fillStyle = '#d4ccb8';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sub, 256, 120);
  }
  // Bottom grime
  const grad = ctx.createLinearGradient(0, 80, 0, 160);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(18,14,10,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 80, 512, 80);
  return rsCore_finishTex(c, 1, 1, true);
}

export function rsCore_makePlateTex(text, bg = '#1a1210', fg = '#f0cc52', border = '#d8ae3a', w = 512, h = 112, fontScale = 0.56) {
  const c = rsCore_makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = Math.max(4, Math.round(h * 0.09));
    ctx.strokeRect(5, 5, w - 10, h - 10);
  }
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = Math.round(h * fontScale);
  ctx.font = `bold ${fontSize}px Georgia, "Times New Roman", serif`;
  ctx.fillText(text, w / 2, h / 2 + 2, w - 26);
  return rsCore_finishTex(c, 1, 1, true);
}

export function rsCore_makeLiveryMat(colorHex, roughness = 0.30, opts = {}) {
  const linearCol = new THREE.Color(colorHex).convertSRGBToLinear();
  const matOpts = {
    color: linearCol,
    metalness: opts.metalness !== undefined ? opts.metalness : 0.14,
    roughness,
    clearcoat: opts.clearcoat !== undefined ? opts.clearcoat : 0.65,
    clearcoatRoughness: opts.clearcoatRoughness !== undefined ? opts.clearcoatRoughness : 0.20
  };
  if (opts.map) matOpts.map = opts.map;
  if (opts.bumpMap) {
    matOpts.bumpMap = opts.bumpMap;
    matOpts.bumpScale = opts.bumpScale !== undefined ? opts.bumpScale : 0.012;
  }
  return new THREE.MeshPhysicalMaterial(matOpts);
}

export function createRSAssets() {
  const weatherMap = rsCore_createWeatheringMap(7);
  const rivetBump = rsCore_createRivetBump();
  const timberTex = rsCore_createTimberTex();
  const waspTex = rsCore_createWaspTex();
  const coalTex = rsCore_createCoalTex();

  // Shared PBR materials
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x1e2022,
    roughness: 0.72,
    metalness: 0.42,
    envMapIntensity: 0.45
  });
  const bogieMat = new THREE.MeshStandardMaterial({
    color: 0x17191b,
    roughness: 0.76,
    metalness: 0.45,
    envMapIntensity: 0.4
  });
  const smokeboxMat = new THREE.MeshStandardMaterial({
    color: 0x161719,
    roughness: 0.68,
    metalness: 0.35,
    envMapIntensity: 0.35
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9b245,
    roughness: 0.22,
    metalness: 0.90,
    envMapIntensity: 0.95
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc87442,
    roughness: 0.24,
    metalness: 0.88,
    envMapIntensity: 0.92
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcfd5dc,
    roughness: 0.26,
    metalness: 0.86,
    envMapIntensity: 0.9
  });
  const darkGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x101c28,
    roughness: 0.12,
    metalness: 0.25,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.0
  });
  const coalMat = new THREE.MeshStandardMaterial({
    map: coalTex,
    color: 0x222327,
    roughness: 0.56,
    metalness: 0.22
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: timberTex,
    bumpMap: timberTex,
    bumpScale: 0.035,
    roughness: 0.84,
    metalness: 0.04
  });
  const bufferBeamMat = rsCore_makeLiveryMat(0xa61614, 0.32, { metalness: 0.08, clearcoat: 0.55 });
  const gangwayMat = new THREE.MeshStandardMaterial({
    color: 0x1b1b1d,
    roughness: 0.92,
    metalness: 0.05
  });
  const roofDarkMat = new THREE.MeshStandardMaterial({
    color: 0x26292c,
    roughness: 0.72,
    metalness: 0.22
  });
  const roofGreyMat = new THREE.MeshStandardMaterial({
    color: 0x52575d,
    roughness: 0.68,
    metalness: 0.18
  });
  const roofCreamMat = new THREE.MeshStandardMaterial({
    color: 0xc7c1b4,
    roughness: 0.74,
    metalness: 0.08
  });
  const waspMat = new THREE.MeshStandardMaterial({
    map: waspTex,
    roughness: 0.38,
    metalness: 0.1
  });
  const tailLampMat = new THREE.MeshBasicMaterial({ color: 0xff2218 });
  const markerWhiteMat = new THREE.MeshBasicMaterial({ color: 0xfff3c8 });

  // Deeper, richer railway liveries with subtle weathering & rivets
  const mats = {
    a3Green: rsCore_makeLiveryMat(0x2d7a1e, 0.27, { map: weatherMap, bumpMap: rivetBump, bumpScale: 0.01 }),
    a4Blue: rsCore_makeLiveryMat(0x0c3c82, 0.18, { map: weatherMap, bumpMap: rivetBump, bumpScale: 0.003, clearcoat: 0.90, clearcoatRoughness: 0.12 }),
    lmsCrimson: rsCore_makeLiveryMat(0x6e141c, 0.18, { map: weatherMap, bumpMap: rivetBump, bumpScale: 0.003, clearcoat: 0.92, clearcoatRoughness: 0.12 }),
    lmsGold: rsCore_makeLiveryMat(0xe5b93a, 0.24, { metalness: 0.68, clearcoat: 0.72 }),
    tpoRed: rsCore_makeLiveryMat(0x9b181c, 0.22, { map: weatherMap, bumpMap: rivetBump, bumpScale: 0.005, clearcoat: 0.78, clearcoatRoughness: 0.16 }),
    tpoLeather: new THREE.MeshStandardMaterial({ color: new THREE.Color(0x9a6234).convertSRGBToLinear(), roughness: 0.82 }),
    gwrGreen: rsCore_makeLiveryMat(0x0d3d1e, 0.26, { map: weatherMap, bumpMap: rivetBump, bumpScale: 0.01 }),
    brGreen08: rsCore_makeLiveryMat(0x163d26, 0.34, { map: weatherMap, bumpMap: rivetBump, bumpScale: 0.012 }),
    brBlue47: rsCore_makeLiveryMat(0x123e73, 0.28, { map: weatherMap, bumpMap: rivetBump, bumpScale: 0.01 }),
    delticDark: rsCore_makeLiveryMat(0x124226, 0.26, { map: weatherMap, bumpMap: rivetBump, bumpScale: 0.01 }),
    delticLight: rsCore_makeLiveryMat(0x21633b, 0.27, { map: weatherMap, bumpMap: rivetBump, bumpScale: 0.009 }),
    delticLime: rsCore_makeLiveryMat(0xc4d966, 0.30, { clearcoat: 0.5 }),
    creamTrim: rsCore_makeLiveryMat(0xe8dec5, 0.32, { clearcoat: 0.45 }),
    yellowEnd: rsCore_makeLiveryMat(0xebb818, 0.27, { metalness: 0.08, clearcoat: 0.58 }),
    hstBlue: rsCore_makeLiveryMat(0x133c70, 0.23, { map: weatherMap, bumpMap: rivetBump, bumpScale: 0.008, clearcoat: 0.78 }),
    whiteStripe: rsCore_makeLiveryMat(0xedeae2, 0.26, { clearcoat: 0.6 }),
    redStripe: rsCore_makeLiveryMat(0xb01e1c, 0.30, { clearcoat: 0.5 }),
    // Coaches (explicit rich hex colors — fixes dark/black coaches!)
    pullmanUmber: rsCore_makeLiveryMat(0x5c361d, 0.26, { map: weatherMap, clearcoat: 0.68 }),
    pullmanCream: rsCore_makeLiveryMat(0xede0be, 0.28, { clearcoat: 0.60 }),
    teakBody: rsCore_makeLiveryMat(0x824b22, 0.28, { map: timberTex, clearcoat: 0.68 }),
    teakUpper: rsCore_makeLiveryMat(0x9a5d2e, 0.26, { map: timberTex, clearcoat: 0.65 }),
    brCoachBlue: rsCore_makeLiveryMat(0x144175, 0.26, { map: weatherMap, clearcoat: 0.65 }),
    brCoachGrey: rsCore_makeLiveryMat(0xc9ced3, 0.28, { clearcoat: 0.58 }),
    gwrChoc: rsCore_makeLiveryMat(0x4a2817, 0.27, { map: weatherMap, clearcoat: 0.65 }),
    gwrCream: rsCore_makeLiveryMat(0xebe0c3, 0.28, { clearcoat: 0.58 }),
    hstCoachBlue: rsCore_makeLiveryMat(0x143e72, 0.24, { map: weatherMap, clearcoat: 0.72 }),
    hstCoachGrey: rsCore_makeLiveryMat(0xd6dadf, 0.25, { clearcoat: 0.68 }),
    // Wagons
    plankBody: new THREE.MeshStandardMaterial({
      map: rsCore_createWagonSideTex('#7c4324', '#382218', 'NE', '12 T'),
      bumpMap: timberTex,
      bumpScale: 0.04,
      roughness: 0.85
    }),
    coalWagonBody: new THREE.MeshStandardMaterial({
      map: rsCore_createWagonSideTex('#2f3338', '#191b1e', 'B 56421', '16 T'),
      roughness: 0.88,
      metalness: 0.16
    }),
    brakeVanBody: new THREE.MeshStandardMaterial({
      map: rsCore_createWagonSideTex('#6e2c22', '#2f1512', 'B 954812', '20 T'),
      roughness: 0.84
    })
  };

  // Branded plates, headcodes & grilles
  const plates = {
    scotsmanName: rsCore_makePlateTex('FLYING SCOTSMAN', '#161110', '#f4cf58', '#d4a630', 512, 86, 0.54),
    scotsmanNum: rsCore_makePlateTex('4472', '#2d7a1e', '#f2cf58', '#d4a630', 256, 112, 0.68),
    lnerTenderA3: rsCore_makeAlphaTextTex('L  N  E  R', '#f2cf58', 512, 128, 0.62),
    mallardName: rsCore_makePlateTex('MALLARD', '#0d1522', '#e8edf2', '#c8d0da', 512, 86, 0.62),
    mallardRecord: rsCore_makePlateTex('WORLD SPEED RECORD 126 MPH', '#7a1814', '#f5dc84', '#d4af48', 512, 72, 0.42),
    mallardNum: rsCore_makeAlphaTextTex('4468', '#edf1f5', 256, 112, 0.68),
    num4472sb: rsCore_makePlateTex('4472', '#111214', '#f2efe6', '#6b6f75', 256, 92, 0.64),
    num4468sb: rsCore_makePlateTex('4468', '#111214', '#f2efe6', '#6b6f75', 256, 92, 0.64),
    num6000sb: rsCore_makePlateTex('6000', '#111214', '#f5d05a', '#c9a236', 256, 92, 0.64),
    duchessName: rsCore_makePlateTex('DUCHESS OF HAMILTON', '#5a1016', '#f7d86c', '#e5b93a', 512, 84, 0.44),
    duchessNum: rsCore_makeAlphaTextTex('6229', '#f5d25c', 256, 112, 0.68),
    num6229sb: rsCore_makePlateTex('6229', '#5a1016', '#f5d25c', '#e5b93a', 256, 92, 0.64),
    lmsTender: rsCore_makeAlphaTextTex('L  M  S', '#f5d25c', 512, 128, 0.64),
    lmsCoachLabel: rsCore_makeAlphaTextTex('L   M   S', '#f5d25c', 512, 96, 0.56),
    royalMailLabel: rsCore_makeAlphaTextTex('ROYAL  MAIL', '#f7d86c', 512, 96, 0.50),
    lnerTenderA4: rsCore_makeAlphaTextTex('L  N  E  R', '#f2f4f8', 512, 128, 0.62),
    gwrName: rsCore_makePlateTex('KING GEORGE V', '#141210', '#f5d05a', '#d8ae3a', 512, 86, 0.52),
    gwrNum: rsCore_makePlateTex('6000', '#161412', '#f5d05a', '#d8ae3a', 256, 112, 0.68),
    gwrTender: rsCore_makeAlphaTextTex('G  W  R', '#f2cf58', 512, 128, 0.60),
    c08Num: rsCore_makeAlphaTextTex('D3022', '#f2ede0', 256, 112, 0.58),
    c47Num: rsCore_makeAlphaTextTex('47401', '#f2f2ee', 256, 112, 0.58),
    c47Name: rsCore_makePlateTex('NORTH EASTERN', '#191a1c', '#f0d060', '#c8cfd6', 512, 82, 0.48),
    c47Headcode: rsCore_makePlateTex('1A01', '#0a0b0d', '#fff6d0', '#383a3e', 256, 96, 0.72),
    c47Arrow: rsCore_createAlphaArrowTex(),
    delticName: rsCore_makePlateTex('ALYCIDON', '#141414', '#f2d062', '#d4d8dc', 512, 86, 0.60),
    delticNum: rsCore_makeAlphaTextTex('55009', '#f0f0e6', 256, 112, 0.58),
    delticHeadcode: rsCore_makePlateTex('1A03', '#0a0b0d', '#fff6d0', '#383a3e', 256, 96, 0.72),
    hstBrand: rsCore_makeAlphaTextTex('INTERCITY 125', '#f5f5f2', 512, 96, 0.56),
    hstNum: rsCore_makeAlphaTextTex('43002', '#f5f5f2', 256, 112, 0.58),
    pullmanLabel: rsCore_makePlateTex('PULLMAN', '#3d2110', '#f2d26b', '#d4a630', 512, 82, 0.60),
    intercityLabel: rsCore_makeAlphaTextTex('INTERCITY', '#f2f4f7', 512, 82, 0.58),
    brCoachArrow: rsCore_createAlphaArrowTex(),
    louvreDark: rsCore_createLouvreTex('#25282c', '#141619'),
    louvreGreen: rsCore_createLouvreTex('#123620', '#0a1f12'),
    radGrille08: rsCore_createLouvreTex('#1b1f1c', '#0e110f'),
    fanGrilleTex: (() => {
      const c = rsCore_makeCanvas(128, 128);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0e1012';
      ctx.fillRect(0, 0, 128, 128);
      ctx.save();
      ctx.translate(64, 64);
      ctx.fillStyle = '#3d4248';
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.ellipse(26, 0, 22, 8, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#5c6268';
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(20,22,25,0.85)';
      ctx.lineWidth = 3;
      for (let x = 8; x < 128; x += 10) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke();
      }
      for (let y = 8; y < 128; y += 10) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(128, y); ctx.stroke();
      }
      return rsCore_finishTex(c, 1, 1, true);
    })()
  };

  const whiteLampMat = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.36, metalness: 0.10 });
  const redPipeMat = new THREE.MeshStandardMaterial({ color: 0xb01e1a, roughness: 0.42, metalness: 0.18 });
  const silverTrimMat = new THREE.MeshStandardMaterial({ color: 0xdce1e8, roughness: 0.20, metalness: 0.88, envMapIntensity: 0.95 });
  const sootMat = new THREE.MeshStandardMaterial({ color: 0x0e0f11, roughness: 0.92, metalness: 0.08 });

  // Shared reusable geometries
  const geos = {
    bufferHead: new THREE.CylinderGeometry(0.072, 0.068, 0.036, 12),
    bufferShank: new THREE.CylinderGeometry(0.032, 0.048, 0.14, 8),
    vent: new THREE.CylinderGeometry(0.072, 0.046, 0.095, 10)
  };
  geos.bufferHead.rotateZ(Math.PI / 2);
  geos.bufferShank.rotateZ(Math.PI / 2);

  return {
    weatherMap,
    rivetBump,
    timberTex,
    waspTex,
    coalTex,
    chassisMat,
    bogieMat,
    smokeboxMat,
    brassMat,
    copperMat,
    steelMat,
    darkGlassMat,
    coalMat,
    timberMat,
    bufferBeamMat,
    gangwayMat,
    roofDarkMat,
    roofGreyMat,
    roofCreamMat,
    waspMat,
    tailLampMat,
    markerWhiteMat,
    whiteLampMat,
    redPipeMat,
    silverTrimMat,
    sootMat,
    mats,
    plates,
    geos
  };
}

export function rsCore_makeCurvedRoof(length, width, archH = 0.20) {
  const hw = width * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.quadraticCurveTo(0, archH * 2, hw, 0);
  s.lineTo(hw, -0.025);
  s.quadraticCurveTo(0, archH * 2 - 0.055, -hw, -0.025);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false, curveSegments: 10 });
  geo.translate(0, 0, -length * 0.5);
  geo.rotateY(Math.PI / 2);
  return geo;
}

// Lofted boiler using LatheGeometry; profilePts are [radius, xPos] along X axis.
export function rsCore_makeLoftedBoiler(profilePts, segs = 22) {
  const pts = profilePts.map(([r, x]) => new THREE.Vector2(Math.max(0.001, r), x));
  const geo = new THREE.LatheGeometry(pts, segs);
  geo.rotateZ(-Math.PI / 2); // Lathe Y axis -> +X forward axis
  return geo;
}

export function rsCore_addSidePlaque(g, x, y, pw, ph, mapTex, zOff, matOpts = {}) {
  const isTrans = !!matOpts.transparent;
  const mat = matOpts.basic
    ? new THREE.MeshBasicMaterial({ map: mapTex, transparent: isTrans, depthWrite: !isTrans })
    : new THREE.MeshStandardMaterial({
        map: mapTex,
        transparent: isTrans,
        alphaTest: isTrans ? 0.05 : 0,
        metalness: matOpts.metalness !== undefined ? matOpts.metalness : 0.22,
        roughness: matOpts.roughness !== undefined ? matOpts.roughness : 0.34
      });
  const geo = new THREE.PlaneGeometry(pw, ph);
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, side * zOff);
    m.rotation.y = side > 0 ? 0 : Math.PI;
    g.add(m);
  }
}

// Proper X-Y plane wheel splasher arc hugging the driving wheel with flush brass bead.
export function rsCore_addSplasher(g, x, yBase, radius, bodyMat, beadMat) {
  const shape = new THREE.Shape();
  shape.moveTo(-radius, 0);
  shape.absarc(0, 0, radius, Math.PI, 0, true);
  shape.lineTo(-radius, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.11, bevelEnabled: false, curveSegments: 14 });
  for (const side of [-1, 1]) {
    const sp = new THREE.Mesh(geo, bodyMat);
    sp.position.set(x, yBase, side > 0 ? 0.42 : -0.53);
    g.add(sp);
    const bead = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.008, 0.015, 6, 14, Math.PI), beadMat);
    bead.position.set(x, yBase, side * 0.535);
    g.add(bead);
  }
}

export function rsCore_addBuffers(g, L, W, assets, opts = {}) {
  const beamY = opts.beamY !== undefined ? opts.beamY : 0.48;
  const frontMat = opts.frontRed ? assets.bufferBeamMat : assets.chassisMat;
  const rearMat = opts.rearRed ? assets.bufferBeamMat : assets.chassisMat;

  const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, W + 0.08), frontMat);
  frontBeam.position.set(L * 0.5, beamY, 0);
  g.add(frontBeam);

  const rearBeam = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, W + 0.08), rearMat);
  rearBeam.position.set(-L * 0.5, beamY, 0);
  g.add(rearBeam);

  for (const sx of [-1, 1]) {
    for (const sz of [-0.36, 0.36]) {
      // 4-bolt buffer mounting flange plate
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.14, 0.14), assets.chassisMat);
      plate.position.set(sx * (L * 0.5 + 0.058), beamY, sz);
      g.add(plate);
      // Tapered buffer stock & steel shank
      const stock = new THREE.Mesh(assets.geos.bufferShank, assets.chassisMat);
      stock.position.set(sx * (L * 0.5 + 0.11), beamY, sz);
      g.add(stock);
      // Steel plunger + slightly domed head
      const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.07, 8), assets.steelMat);
      plunger.rotation.z = Math.PI / 2;
      plunger.position.set(sx * (L * 0.5 + 0.145), beamY, sz);
      g.add(plunger);
      const head = new THREE.Mesh(assets.geos.bufferHead, assets.steelMat);
      head.position.set(sx * (L * 0.5 + 0.175), beamY, sz);
      g.add(head);
    }
    // Drawbar hook + 3-link hanging coupling chain
    const hookPlate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.10, 0.10), assets.chassisMat);
    hookPlate.position.set(sx * (L * 0.5 + 0.06), beamY, 0);
    g.add(hookPlate);
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.04), assets.steelMat);
    hook.position.set(sx * (L * 0.5 + 0.11), beamY, 0);
    g.add(hook);
    for (let li = 0; li < 3; li++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 5, 8), assets.chassisMat);
      link.position.set(sx * (L * 0.5 + 0.13 + (li % 2) * 0.008), beamY - 0.045 - li * 0.045, 0);
      if (li % 2 === 1) link.rotation.y = Math.PI / 2;
      g.add(link);
    }
    // Red-painted vacuum brake pipe stand & curved rubber hose
    const vPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.20, 7), assets.redPipeMat);
    vPipe.position.set(sx * (L * 0.5 + 0.075), beamY + 0.06, sx * 0.17);
    g.add(vPipe);
    const vCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * (L * 0.5 + 0.075), beamY - 0.02, sx * 0.17),
      new THREE.Vector3(sx * (L * 0.5 + 0.11), beamY - 0.14, sx * 0.15),
      new THREE.Vector3(sx * (L * 0.5 + 0.07), beamY - 0.20, sx * 0.09)
    ]);
    const vHose = new THREE.Mesh(new THREE.TubeGeometry(vCurve, 7, 0.019, 6, false), assets.gangwayMat);
    g.add(vHose);
    // Steam-heat / air pipe on opposite side
    const sPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.18, 6), assets.chassisMat);
    sPipe.position.set(sx * (L * 0.5 + 0.075), beamY - 0.10, -sx * 0.17);
    sPipe.rotation.z = sx * 0.26;
    g.add(sPipe);
  }
}

export function rsCore_addWheelset(g, x, radius, isSpoked, hubColor, assets, opts = {}) {
  const railTopY = 0.22;
  const wy = railTopY + radius;
  const wGrp = new THREE.Group();
  wGrp.position.set(x, wy, 0);
  wGrp.userData = {
    spinScale: 0.28 / radius,
    rsDynamic: true
  };

  const hubMat = new THREE.MeshStandardMaterial({
    color: hubColor,
    roughness: 0.42,
    metalness: 0.22
  });

  // Axle
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.86, 8), assets.chassisMat);
  axle.rotation.x = Math.PI / 2;
  wGrp.add(axle);

  const tyreThick = opts.tyreThick !== undefined ? opts.tyreThick : 0.034;
  const spokeThick = opts.tyreThick !== undefined ? 0.020 : 0.026;

  for (const side of [-1, 1]) {
    const wz = side * 0.44;
    // Steel tyre
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(radius, tyreThick, 8, 18), assets.steelMat);
    tyre.position.z = wz;
    wGrp.add(tyre);
    // Inner flange
    const flange = new THREE.Mesh(new THREE.TorusGeometry(radius + tyreThick * 0.76, tyreThick * 0.45, 6, 18), assets.steelMat);
    flange.position.z = wz - side * 0.032;
    wGrp.add(flange);

    if (isSpoked) {
      const boss = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.30, radius * 0.30, 0.055, 10), hubMat);
      boss.rotation.x = Math.PI / 2;
      boss.position.z = wz;
      wGrp.add(boss);

      const spokeCount = opts.spokes || (radius >= 0.34 ? 10 : 6);
      const spokeGeo = new THREE.BoxGeometry(radius * 1.88, spokeThick, 0.028);
      for (let i = 0; i < spokeCount / 2; i++) {
        const sp = new THREE.Mesh(spokeGeo, hubMat);
        sp.rotation.z = (i / (spokeCount / 2)) * Math.PI;
        sp.position.z = wz;
        wGrp.add(sp);
      }
      // Balance weight crescent on large driving wheels
      if (opts.hasCrankPin) {
        const wt = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.56, radius * 0.24, 0.046), hubMat);
        wt.position.set(-radius * 0.55, 0, wz);
        wGrp.add(wt);
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 8), assets.steelMat);
        pin.rotation.x = Math.PI / 2;
        pin.position.set(radius * 0.42, 0, wz + side * 0.035);
        wGrp.add(pin);
      }
    } else {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.90, radius * 0.90, 0.048, 16), hubMat);
      disc.rotation.x = Math.PI / 2;
      disc.position.z = wz;
      wGrp.add(disc);
      const boss = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.28, radius * 0.28, 0.072, 10), assets.steelMat);
      boss.rotation.x = Math.PI / 2;
      boss.position.z = wz;
      wGrp.add(boss);
    }
  }

  // Merge each wheelset's static parts (tyres, flanges, hubs, spokes) per material
  wGrp.userData.rsDynamic = false;
  rsCore_mergeStaticByMaterial(wGrp);
  wGrp.userData.rsDynamic = true;

  g.add(wGrp);
  if (!g.userData.wheels) g.userData.wheels = [];
  g.userData.wheels.push(wGrp);
  return wGrp;
}

export function rsCore_addBogie(g, cx, wheelBase, wheelR, assets, opts = {}) {
  const halfWB = wheelBase * 0.5;
  const hubCol = opts.hubColor !== undefined ? opts.hubColor : 0x222528;
  const isSpoked = !!opts.spoked;
  const railTopY = 0.22;
  const axleY = railTopY + wheelR;

  rsCore_addWheelset(g, cx - halfWB, wheelR, isSpoked, hubCol, assets);
  rsCore_addWheelset(g, cx + halfWB, wheelR, isSpoked, hubCol, assets);

  const frameLen = wheelBase + wheelR * 2.55;
  for (const side of [-1, 1]) {
    const fz = side * 0.505;
    // Main sideframe beam + lower equalizer bar
    const beam = new THREE.Mesh(new THREE.BoxGeometry(frameLen, 0.13, 0.065), assets.bogieMat);
    beam.position.set(cx, axleY + 0.06, fz);
    g.add(beam);
    const eq = new THREE.Mesh(new THREE.BoxGeometry(wheelBase + 0.10, 0.045, 0.05), assets.chassisMat);
    eq.position.set(cx, axleY - 0.06, fz + side * 0.015);
    g.add(eq);

    // Twin helical coil spring pairs beside bolster
    for (const sx of [-0.11, 0.11]) {
      const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.17, 8), assets.chassisMat);
      spring.position.set(cx + sx, axleY + 0.02, fz + side * 0.022);
      g.add(spring);
    }
    // Leaf spring pack beneath bolster
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.075), assets.bogieMat);
    leaf.position.set(cx, axleY - 0.08, fz + side * 0.02);
    g.add(leaf);

    for (const wx of [cx - halfWB, cx + halfWB]) {
      // Ribbed axlebox housing + lid
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.095), assets.chassisMat);
      box.position.set(wx, axleY, fz + side * 0.02);
      g.add(box);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.10, 0.028), assets.bogieMat);
      lid.position.set(wx, axleY, fz + side * 0.072);
      g.add(lid);
      // Brake shoes hugging inner tyre edges + hangers
      for (const bxOff of [-wheelR * 1.03, wheelR * 1.03]) {
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.135, 0.046), assets.smokeboxMat);
        shoe.position.set(wx + bxOff, axleY, side * 0.44);
        g.add(shoe);
        const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.024), assets.chassisMat);
        hanger.position.set(wx + bxOff, axleY + 0.10, side * 0.46);
        g.add(hanger);
      }
      // Sandpipes on locomotive bogies
      if (opts.isLoco) {
        const dir = wx > cx ? 1 : -1;
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5), assets.steelMat);
        sp.position.set(wx + dir * (wheelR + 0.06), axleY - 0.02, side * 0.44);
        sp.rotation.z = -dir * 0.25;
        g.add(sp);
      }
    }
  }
  // Cross bolster & cross brake beams
  const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 1.02), assets.bogieMat);
  bolster.position.set(cx, axleY + 0.11, 0);
  g.add(bolster);
  for (const bx of [cx - halfWB + wheelR * 1.02, cx + halfWB - wheelR * 1.02]) {
    const cBeam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.90), assets.chassisMat);
    cBeam.position.set(bx, axleY - 0.04, 0);
    g.add(cBeam);
  }
}

export function rsCore_addSteamUnderframe(g, v, L, assets, hooks) {
  if (!g.userData.rods) g.userData.rods = [];
  if (!g.userData.valveGear) g.userData.valveGear = [];

  const hubColor = v.kind === 'loco_a3' ? 0x2d7a1e
    : (v.kind === 'loco_a4' ? new THREE.Color(0x961c1a).convertSRGBToLinear().getHex()
    : (v.kind === 'loco_lms' ? new THREE.Color(0x6e141c).convertSRGBToLinear().getHex()
    : (v.kind === 'loco_gwr' ? 0x0d3d1e
    : (v.kind === 'loco_08' ? 0x163d26 : 0x222528))));

  const addValveGear = (cylX, drvX, drvY, radius) => {
    const isStreamlined = v.kind === 'loco_a4' || v.kind === 'loco_lms';
    const cylZMag = isStreamlined ? 0.43 : 0.50;
    const cylR = isStreamlined ? 0.105 : 0.145;
    const cylLen = isStreamlined ? 0.42 : 0.56;
    const cylY = isStreamlined ? drvY : 0.50;
    for (const side of [-1, 1]) {
      const cz = side * cylZMag;
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(cylR, cylR, cylLen, 12), assets.smokeboxMat);
      cyl.rotation.z = Math.PI / 2;
      cyl.position.set(cylX, cylY, cz);
      g.add(cyl);
      const capR = isStreamlined ? 0.082 : 0.115;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(capR, capR, 0.045, 10), assets.brassMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(cylX + cylLen * 0.5 + 0.01, cylY, cz);
      g.add(cap);

      // Cylinder drain cocks underneath cylinders
      for (const dcx of [-0.14, 0.14]) {
        const cock = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.09, 6), assets.brassMat);
        cock.position.set(cylX + dcx, isStreamlined ? cylY - 0.13 : 0.34, cz);
        g.add(cock);
      }

      // Motion bracket + expansion link
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.05), assets.chassisMat);
      bracket.position.set(cylX - 0.72, isStreamlined ? cylY + 0.04 : 0.56, side * 0.50);
      g.add(bracket);
      const expLink = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.025), assets.steelMat);
      expLink.position.set(cylX - 0.74, isStreamlined ? cylY + 0.01 : 0.52, side * 0.535);
      expLink.rotation.z = 0.22;
      g.add(expLink);

      // Slidebars
      const sbZ = side * 0.51;
      for (const sy of [cylY + 0.055, cylY - 0.055]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.024, 0.022), assets.steelMat);
        bar.position.set(cylX - 0.48, sy, sbZ);
        g.add(bar);
      }

      // Crosshead & connecting rod (animated -> rsDynamic!)
      const chBaseX = cylX - 0.46;
      const chY = cylY;
      const crosshead = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.055), assets.steelMat);
      crosshead.position.set(chBaseX, chY, side * 0.52);
      crosshead.userData.rsDynamic = true;
      g.add(crosshead);

      const rodLen = Math.max(0.55, chBaseX - drvX);
      const connRod = new THREE.Mesh(new THREE.BoxGeometry(rodLen, 0.042, 0.028), assets.steelMat);
      connRod.position.set((chBaseX + drvX) * 0.5, (chY + drvY) * 0.5, side * 0.535);
      connRod.userData.rsDynamic = true;
      g.add(connRod);

      g.userData.valveGear.push({
        crosshead,
        connRod,
        chBaseX,
        chY,
        drvX,
        drvY,
        radius
      });
    }
  };

  if (v.kind === 'loco_a3') {
    // 4-6-2 Pacific: 2 front bogie wheels, 3 large spoked driving wheels, 1 trailing wheel
    rsCore_addWheelset(g, L * 0.39, 0.19, true, hubColor, assets);
    rsCore_addWheelset(g, L * 0.25, 0.19, true, hubColor, assets);
    for (const fx of [L * 0.09, -L * 0.08, -L * 0.25]) {
      rsCore_addWheelset(g, fx, 0.36, true, hubColor, assets, { hasCrankPin: true });
      for (const side of [-1, 1]) {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 5), assets.steelMat);
        sp.position.set(fx + 0.34, 0.42, side * 0.44);
        sp.rotation.z = -0.25;
        g.add(sp);
      }
    }
    rsCore_addWheelset(g, -L * 0.41, 0.21, true, hubColor, assets);

    for (const side of [-1, 1]) {
      const rod = new THREE.Mesh(new THREE.BoxGeometry(L * 0.36, 0.052, 0.032), assets.steelMat);
      rod.position.set(-L * 0.08, 0.50, side * 0.505);
      rod.userData = { baseX: -L * 0.08, baseY: 0.50, radius: 0.09, rsDynamic: true };
      g.add(rod);
      g.userData.rods.push(rod);
    }
    addValveGear(L * 0.28, -L * 0.08, 0.50, 0.09);
  } else if (v.kind === 'loco_a4' || v.kind === 'loco_lms') {
    // Authentic non-overlapping streamlined 4-6-2 Pacific wheel spacing (for L = 4.5)
    rsCore_addWheelset(g, L * 0.40, 0.145, true, hubColor, assets, { tyreThick: 0.022, spokes: 8 });
    rsCore_addWheelset(g, L * 0.265, 0.145, true, hubColor, assets, { tyreThick: 0.022, spokes: 8 });
    for (const fx of [L * 0.105, -L * 0.055, -L * 0.215]) {
      rsCore_addWheelset(g, fx, 0.295, true, hubColor, assets, { hasCrankPin: true, tyreThick: 0.024, spokes: 12 });
      for (const side of [-1, 1]) {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.22, 5), assets.steelMat);
        sp.position.set(fx + 0.29, 0.39, side * 0.44);
        sp.rotation.z = -0.25;
        g.add(sp);
      }
    }
    rsCore_addWheelset(g, -L * 0.38, 0.165, true, hubColor, assets, { tyreThick: 0.022, spokes: 8 });

    for (const side of [-1, 1]) {
      const rod = new THREE.Mesh(new THREE.BoxGeometry(L * 0.32 + 0.08, 0.044, 0.028), assets.steelMat);
      rod.position.set(-L * 0.055, 0.515, side * 0.505);
      rod.userData = { baseX: -L * 0.055, baseY: 0.515, radius: 0.075, rsDynamic: true };
      g.add(rod);
      g.userData.rods.push(rod);
    }
    addValveGear(L * 0.31, -L * 0.055, 0.515, 0.075);
  } else if (v.kind === 'loco_gwr') {
    // 4-6-0 King Class: 2 front bogie, 3 large spoked drivers
    rsCore_addWheelset(g, L * 0.40, 0.19, true, hubColor, assets);
    rsCore_addWheelset(g, L * 0.26, 0.19, true, hubColor, assets);
    for (const fx of [L * 0.08, -L * 0.10, -L * 0.28]) {
      rsCore_addWheelset(g, fx, 0.36, true, hubColor, assets, { hasCrankPin: true });
      for (const side of [-1, 1]) {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 5), assets.steelMat);
        sp.position.set(fx + 0.34, 0.42, side * 0.44);
        sp.rotation.z = -0.25;
        g.add(sp);
      }
    }
    for (const side of [-1, 1]) {
      const rod = new THREE.Mesh(new THREE.BoxGeometry(L * 0.38, 0.052, 0.032), assets.steelMat);
      rod.position.set(-L * 0.10, 0.50, side * 0.505);
      rod.userData = { baseX: -L * 0.10, baseY: 0.50, radius: 0.085, rsDynamic: true };
      g.add(rod);
      g.userData.rods.push(rod);
    }
    addValveGear(L * 0.26, -L * 0.10, 0.50, 0.085);
  } else if (v.kind === 'loco_08') {
    // 0-6-0 Shunter: 3 spoked coupled wheels + outside counterweighted flycranks & rods
    for (const fx of [L * 0.30, 0, -L * 0.30]) {
      const wg = rsCore_addWheelset(g, fx, 0.27, true, hubColor, assets, { hasCrankPin: true });
      // Add outside counterweighted flycranks onto the rotating wheelset group
      wg.userData.rsDynamic = false;
      for (const side of [-1, 1]) {
        const fc = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.095, 0.042), assets.chassisMat);
        fc.position.set(0.07, 0, side * 0.50);
        wg.add(fc);
        const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.055, 8), assets.steelMat);
        boss.rotation.x = Math.PI / 2;
        boss.position.set(-0.04, 0, side * 0.505);
        wg.add(boss);
      }
      rsCore_mergeStaticByMaterial(wg);
      wg.userData.rsDynamic = true;
    }
    for (const side of [-1, 1]) {
      const rod = new THREE.Mesh(new THREE.BoxGeometry(L * 0.62, 0.055, 0.035), assets.steelMat);
      rod.position.set(0, 0.46, side * 0.53);
      rod.userData = { baseX: 0, baseY: 0.46, radius: 0.07, rsDynamic: true };
      g.add(rod);
      g.userData.rods.push(rod);
    }
  }

  // Flickering firebox glow + detailed copper/brass backhead & driver/fireman with caps
  if (v.kind === 'loco_a3' || v.kind === 'loco_a4' || v.kind === 'loco_gwr' || v.kind === 'loco_lms') {
    const fbMat = new THREE.MeshBasicMaterial({ color: 0xff6a1a });
    const fb = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.26), fbMat);
    fb.rotation.y = -Math.PI / 2;
    fb.position.set(-L * 0.252, 0.90, 0);
    fb.userData.rsDynamic = true;
    g.add(fb);
    if (hooks && hooks.fireboxLights) hooks.fireboxLights.push(fbMat);

    const bh = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.64), assets.copperMat);
    bh.position.set(-L * 0.26, 0.98, 0);
    g.add(bh);
    // Brass regulator lever & twin pressure gauge bezels
    const reg = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.20, 0.025), assets.brassMat);
    reg.position.set(-L * 0.29, 1.16, 0.08);
    reg.rotation.x = 0.28;
    g.add(reg);
    for (const gz of [-0.14, 0.14]) {
      const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 10), assets.brassMat);
      gauge.rotation.z = Math.PI / 2;
      gauge.position.set(-L * 0.295, 1.14, gz);
      g.add(gauge);
    }
    // Driver & fireman figures with caps
    for (const cz of [-0.26, 0.26]) {
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.084, 0.30, 7), assets.smokeboxMat);
      torso.position.set(-L * 0.36, 0.92, cz);
      g.add(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.055, 7, 7), assets.creamTrim || assets.whiteLampMat);
      head.position.set(-L * 0.36, 1.11, cz);
      g.add(head);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.056, 0.032, 8), assets.bogieMat);
      cap.position.set(-L * 0.36, 1.155, cz);
      g.add(cap);
    }
  }
}

export function rsCore_addCoalPile(g, cx, yBase, length, width, height, assets, opts = {}) {
  const target = opts.dynamic ? new THREE.Group() : g;
  const count = opts.count || 48;
  const seed0 = (opts.seed || 13) * 9301 + 49297;
  let s = seed0 % 2147483647;
  const rnd = () => { s = (s * 48271) % 2147483647; return (s - 1) / 2147483646; };

  // Sculpted dark base mound so no gaps show between individual coal lumps
  const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 1), assets.coalMat);
  base.scale.set(length * 0.96, height * 0.72, width * 0.94);
  base.position.set(opts.dynamic ? 0 : cx, opts.dynamic ? 0 : yBase + height * 0.14, 0);
  target.add(base);

  // Individual faceted coal blocks crowned naturally above the bunker/wagon
  for (let i = 0; i < count; i++) {
    const ux = (rnd() - 0.5) * 2; // -1..1
    const uz = (rnd() - 0.5) * 2; // -1..1
    // Crown height falls off near edges so blocks mound naturally
    const edge = Math.min(1, ux * ux * 0.65 + uz * uz * 0.75);
    const lumpR = 0.048 + rnd() * 0.052;
    const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(lumpR, 0), assets.coalMat);
    lump.scale.set(0.85 + rnd() * 0.65, 0.58 + rnd() * 0.55, 0.8 + rnd() * 0.55);
    lump.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI);
    const lx = (opts.dynamic ? 0 : cx) + ux * (length * 0.44);
    const lz = uz * (width * 0.42);
    const ly = (opts.dynamic ? 0 : yBase) + height * (0.48 - edge * 0.34) + rnd() * (height * 0.22);
    lump.position.set(lx, ly, lz);
    target.add(lump);
  }

  if (opts.dynamic) {
    rsCore_mergeStaticByMaterial(target);
    target.position.set(cx, yBase, 0);
    target.userData.rsDynamic = true;
    g.add(target);
    return target;
  }
  return null;
}

export function rsCore_addHandrail(g, x1, y1, z1, x2, y2, z2, mat, knobMat, knobCount = 4) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.02) return;
  const curve = new THREE.LineCurve3(new THREE.Vector3(x1, y1, z1), new THREE.Vector3(x2, y2, z2));
  const rod = new THREE.Mesh(new THREE.TubeGeometry(curve, 1, 0.012, 5, false), mat);
  g.add(rod);
  const kGeo = new THREE.SphereGeometry(0.020, 6, 6);
  for (let i = 0; i < knobCount; i++) {
    const t = knobCount === 1 ? 0.5 : i / (knobCount - 1);
    const k = new THREE.Mesh(kGeo, knobMat || mat);
    k.position.set(x1 + dx * t, y1 + dy * t, z1 + dz * t);
    g.add(k);
  }
}

export function rsCore_addSteamLamp(g, x, y, z, assets, hooks, withCone = false) {
  // Authentic British railway white-bodied oil headlamp with brass chimney cap
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.06), assets.chassisMat);
  bracket.position.set(x - 0.03, y - 0.06, z);
  g.add(bracket);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.10), assets.whiteLampMat);
  body.position.set(x, y, z);
  g.add(body);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, 0.045, 8), assets.brassMat);
  cap.position.set(x, y + 0.085, z);
  g.add(cap);

  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff5cb });
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), headMat);
  lens.position.set(x + 0.055, y, z);
  lens.userData.rsDynamic = true;
  g.add(lens);
  if (hooks && hooks.trainLights) hooks.trainLights.push({ mat: headMat, type: 'head' });

  if (withCone) {
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xffe9a3,
      transparent: true,
      opacity: 0.17,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 5.4, 10, 1, true), coneMat);
    cone.rotation.z = Math.PI / 2;
    cone.position.set(x + 2.75, y - 0.04, z);
    cone.visible = false;
    cone.userData.rsDynamic = true;
    g.add(cone);
    if (hooks && hooks.headlightCones) hooks.headlightCones.push(cone);
  }
}

export function rsCore_addHeadlamp(g, x, y, z, assets, hooks, withCone = true) {
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.12, 10), assets.chassisMat);
  housing.rotation.z = Math.PI / 2;
  housing.position.set(x, y, z);
  g.add(housing);

  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff4c2 });
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), headMat);
  lens.position.set(x + 0.05, y, z);
  lens.userData.rsDynamic = true;
  g.add(lens);
  if (hooks && hooks.trainLights) hooks.trainLights.push({ mat: headMat, type: 'head' });

  if (withCone) {
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xffe9a3,
      transparent: true,
      opacity: 0.17,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 5.4, 10, 1, true), coneMat);
    cone.rotation.z = Math.PI / 2;
    cone.position.set(x + 2.75, y - 0.04, z);
    cone.visible = false;
    cone.userData.rsDynamic = true;
    g.add(cone);
    if (hooks && hooks.headlightCones) hooks.headlightCones.push(cone);
  }
}

// Merge all static single-material meshes under `group` into one mesh per material.
// Any object (or subtree) with `userData.rsDynamic === true` is kept separate.
export function rsCore_mergeStaticByMaterial(group) {
  group.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map(); // material.uuid -> { mat, meshes: [] }

  const collect = (obj) => {
    if (obj.userData && obj.userData.rsDynamic) return;
    if (obj.isMesh && obj.geometry && obj.material && !Array.isArray(obj.material)) {
      const key = obj.material.uuid;
      if (!buckets.has(key)) buckets.set(key, { mat: obj.material, meshes: [] });
      buckets.get(key).meshes.push(obj);
    }
    if (obj.children) {
      for (let i = 0; i < obj.children.length; i++) collect(obj.children[i]);
    }
  };
  collect(group);

  const tmpMat = new THREE.Matrix4();
  for (const { mat, meshes } of buckets.values()) {
    if (meshes.length < 2) continue;
    const geos = [];
    let totalVerts = 0;
    let castShadow = false;
    let receiveShadow = false;

    for (const m of meshes) {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      tmpMat.multiplyMatrices(invRoot, m.matrixWorld);
      g.applyMatrix4(tmpMat);
      if (!g.attributes.normal) g.computeVertexNormals();
      const pos = g.attributes.position;
      if (!pos) { g.dispose(); continue; }
      geos.push(g);
      totalVerts += pos.count;
      if (m.castShadow) castShadow = true;
      if (m.receiveShadow) receiveShadow = true;
    }

    if (!geos.length || totalVerts === 0) continue;

    const mergedPos = new Float32Array(totalVerts * 3);
    const mergedNorm = new Float32Array(totalVerts * 3);
    const mergedUv = new Float32Array(totalVerts * 2);

    let vOff = 0;
    for (const g of geos) {
      const count = g.attributes.position.count;
      mergedPos.set(g.attributes.position.array, vOff * 3);
      if (g.attributes.normal) {
        mergedNorm.set(g.attributes.normal.array, vOff * 3);
      }
      if (g.attributes.uv && g.attributes.uv.array.length >= count * 2) {
        mergedUv.set(g.attributes.uv.array.subarray(0, count * 2), vOff * 2);
      }
      vOff += count;
      g.dispose();
    }

    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
    mergedGeo.setAttribute('normal', new THREE.BufferAttribute(mergedNorm, 3));
    mergedGeo.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2));

    const mergedMesh = new THREE.Mesh(mergedGeo, mat);
    mergedMesh.castShadow = castShadow;
    mergedMesh.receiveShadow = receiveShadow;

    for (const m of meshes) {
      if (m.parent) m.parent.remove(m);
    }
    group.add(mergedMesh);
  }
}
