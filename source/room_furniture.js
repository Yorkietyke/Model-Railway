// Exhibition-grade living room furniture & realistic indoor houseplants
// matching the 1:1 scale of the railway table (floor Y = -28, ~35 units = 1 m).
// Three.js r128 compatible (sRGBEncoding + convertSRGBToLinear on solid hex colors).

import { rsCore_makeCanvas, rsCore_finishTex, rsCore_mergeStaticByMaterial } from './rs_core.js';

function room_rng(seed) {
  let s = (Math.abs(Math.floor(seed * 9301)) + 49297) % 2147483647;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function room_makeFabricBumpTex() {
  const c = rsCore_makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const bright = ((x + y) / 4) % 2 === 0;
      ctx.fillStyle = bright ? '#9e9e9e' : '#646464';
      ctx.fillRect(x, y, 3, 2);
      ctx.fillStyle = bright ? '#6e6e6e' : '#949494';
      ctx.fillRect(x, y + 2, 2, 2);
    }
  }
  return rsCore_finishTex(c, 5, 5, false); // Linear bump map
}

function room_makeOakTex() {
  const c = rsCore_makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7c5634';
  ctx.fillRect(0, 0, 256, 256);
  const rnd = room_rng(19);
  for (let i = 0; i < 120; i++) {
    const x = rnd() * 256;
    const w = 1 + rnd() * 4;
    const dark = rnd() > 0.45;
    ctx.fillStyle = dark ? `rgba(54,32,14,${0.12 + rnd() * 0.22})` : `rgba(168,126,78,${0.10 + rnd() * 0.16})`;
    ctx.fillRect(x, 0, w, 256);
  }
  for (let i = 0; i < 18; i++) {
    ctx.strokeStyle = 'rgba(48,28,12,0.18)';
    ctx.lineWidth = 1.5;
    const x0 = rnd() * 256;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.bezierCurveTo(x0 + 8, 85, x0 - 10, 170, x0 + 4, 256);
    ctx.stroke();
  }
  return rsCore_finishTex(c, 2, 2, true);
}

function room_makeMonsteraLeafTex() {
  const c = rsCore_makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Heart-shaped glossy Monstera deliciosa leaf with natural fenestration splits
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 130, 118);
  grad.addColorStop(0, '#18421b');
  grad.addColorStop(0.55, '#255c27');
  grad.addColorStop(1, '#3b7c32');

  ctx.save();
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(128, 240);
  ctx.bezierCurveTo(222, 210, 246, 122, 200, 56);
  ctx.bezierCurveTo(176, 22, 142, 34, 128, 62);
  ctx.bezierCurveTo(114, 34, 80, 22, 56, 56);
  ctx.bezierCurveTo(10, 122, 34, 210, 128, 240);
  ctx.closePath();
  ctx.fill();

  // Cut authentic fenestration splits along left & right edges
  ctx.globalCompositeOperation = 'destination-out';
  const cuts = [
    [1, 102, 152, 86], [1, 136, 150, 124], [1, 170, 156, 162], [1, 200, 158, 196],
    [-1, 102, 104, 86], [-1, 136, 106, 124], [-1, 170, 100, 162], [-1, 200, 98, 196]
  ];
  for (const [side, yOut, xIn, yIn] of cuts) {
    const xOut = side > 0 ? 250 : 6;
    ctx.beginPath();
    ctx.moveTo(xOut, yOut - 10);
    ctx.quadraticCurveTo((xOut + xIn) * 0.5, yIn - 4, xIn, yIn);
    ctx.quadraticCurveTo((xOut + xIn) * 0.5, yIn + 6, xOut, yOut + 8);
    ctx.closePath();
    ctx.fill();
  }
  // Small oval interior holes
  for (const [hx, hy] of [[156, 110], [100, 112], [158, 146], [98, 148]]) {
    ctx.beginPath();
    ctx.ellipse(hx, hy, 10, 5, hx > 128 ? -0.35 : 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Central midrib & lateral veins
  ctx.strokeStyle = 'rgba(130, 190, 98, 0.52)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(128, 240); ctx.lineTo(128, 66); ctx.stroke();
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 4; i++) {
    const y = 192 - i * 30;
    ctx.beginPath(); ctx.moveTo(128, y); ctx.lineTo(205, y - 22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(128, y); ctx.lineTo(51, y - 22); ctx.stroke();
  }
  return rsCore_finishTex(c, 1, 1, true);
}

function room_makePalmFrondTex() {
  const c = rsCore_makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Central arching rachis stem
  ctx.strokeStyle = '#3a6624';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(128, 250); ctx.lineTo(128, 16); ctx.stroke();

  // Feathery pairs of slender palm leaflets
  const pairs = 15;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = 236 - t * 206;
    const len = (108 - Math.pow(Math.abs(t - 0.38) * 1.45, 1.8) * 76) * (t > 0.85 ? (1 - t) * 4.5 + 0.35 : 1);
    const col = t > 0.65 ? '#4c8233' : (i % 2 === 0 ? '#2b5e24' : '#3a702d');
    for (const side of [-1, 1]) {
      const tipX = 128 + side * Math.max(16, len);
      const tipY = y - 26 - t * 18;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(128, y + 3);
      ctx.quadraticCurveTo(128 + side * len * 0.45, y - 16, tipX, tipY);
      ctx.quadraticCurveTo(128 + side * len * 0.45, y - 2, 128, y - 4);
      ctx.closePath();
      ctx.fill();
    }
  }
  return rsCore_finishTex(c, 1, 1, true);
}

function room_makeIvyTex() {
  const c = rsCore_makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const rnd = room_rng(61);
  ctx.strokeStyle = '#334822';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(64, 4); ctx.quadraticCurveTo(50, 62, 68, 122); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const y = 12 + i * 9;
    const x = 64 + Math.sin(i * 0.9) * 20;
    const s = 12 + rnd() * 7;
    ctx.fillStyle = i % 2 === 0 ? '#244d21' : '#3c6e2f';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rnd() * Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.85, 0);
    ctx.lineTo(0, s * 0.9);
    ctx.lineTo(-s * 0.85, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  return rsCore_finishTex(c, 1, 1, true);
}

function room_makeMagazineTex() {
  const c = rsCore_makeCanvas(256, 340);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f2ead8';
  ctx.fillRect(0, 0, 256, 340);
  // Masthead banner
  ctx.fillStyle = '#9c201e';
  ctx.fillRect(0, 0, 256, 72);
  ctx.fillStyle = '#f7e6b2';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('RAILWAY', 128, 32);
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('MODELLER', 128, 60);
  // Cover scene illustration
  const sky = ctx.createLinearGradient(0, 84, 0, 250);
  sky.addColorStop(0, '#4f7ea6');
  sky.addColorStop(1, '#d9c6a0');
  ctx.fillStyle = sky;
  ctx.fillRect(16, 84, 224, 178);
  ctx.fillStyle = '#2d5c28';
  ctx.fillRect(16, 206, 224, 56);
  // Stylized green steam loco silhouette
  ctx.fillStyle = '#1d5c22';
  ctx.fillRect(48, 176, 130, 38);
  ctx.fillStyle = '#1a1c1e';
  ctx.fillRect(142, 160, 42, 54);
  ctx.fillRect(156, 140, 14, 22);
  // Steam plume
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(146, 128, 18, 0, Math.PI * 2); ctx.arc(118, 118, 22, 0, Math.PI * 2); ctx.arc(82, 112, 24, 0, Math.PI * 2); ctx.fill();
  // Caption lines
  ctx.fillStyle = '#24221e';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('OO-GAUGE LAYOUT PLANS', 128, 290);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#5c4b3a';
  ctx.fillText('4468 Mallard • Scenic Trees', 128, 314);
  return rsCore_finishTex(c, 1, 1, true);
}

function room_makeClockFaceTex() {
  const c = rsCore_makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f2ead6';
  ctx.beginPath(); ctx.arc(128, 128, 124, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3a2c18';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(128, 128, 112, 0, Math.PI * 2); ctx.stroke();
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#1e1912';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(numerals[i], 128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
  }
  // Clock hands (10:10 classic display)
  ctx.strokeStyle = '#1a1816';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(84, 96); ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(176, 86); ctx.stroke();
  ctx.fillStyle = '#b89132';
  ctx.beginPath(); ctx.arc(128, 128, 9, 0, Math.PI * 2); ctx.fill();
  return rsCore_finishTex(c, 1, 1, true);
}

function room_makeLinenShadeTex() {
  const c = rsCore_makeCanvas(256, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f5ecd8';
  ctx.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 8) {
    const g = ctx.createLinearGradient(x, 0, x + 8, 0);
    g.addColorStop(0, 'rgba(180,160,130,0.28)');
    g.addColorStop(0.5, 'rgba(255,252,244,0.22)');
    g.addColorStop(1, 'rgba(180,160,130,0.28)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 8, 128);
  }
  return rsCore_finishTex(c, 2, 1, true);
}

function room_makeBookSpineTex(bgHex) {
  const c = rsCore_makeCanvas(64, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 64, 256);
  ctx.fillStyle = '#d9b44a';
  for (const y of [22, 34, 88, 214, 226]) ctx.fillRect(4, y, 56, 5);
  ctx.fillStyle = 'rgba(255,245,215,0.75)';
  ctx.fillRect(14, 48, 36, 26);
  return rsCore_finishTex(c, 1, 1, true);
}

export function room_createAssets() {
  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  const fabricBump = room_makeFabricBumpTex();
  const oakTex = room_makeOakTex();
  const monsteraLeafTex = room_makeMonsteraLeafTex();
  const palmFrondTex = room_makePalmFrondTex();
  const ivyTex = room_makeIvyTex();
  const magazineTex = room_makeMagazineTex();
  const clockFaceTex = room_makeClockFaceTex();
  const linenShadeTex = room_makeLinenShadeTex();

  const oakMat = new THREE.MeshStandardMaterial({
    map: oakTex,
    color: lin(0xc8a986),
    roughness: 0.56,
    metalness: 0.05
  });
  const darkWalnutMat = new THREE.MeshStandardMaterial({
    map: oakTex,
    color: lin(0x5c3e26),
    roughness: 0.52,
    metalness: 0.06
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: lin(0xd6af42),
    metalness: 0.88,
    roughness: 0.24
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: lin(0x3a3228),
    metalness: 0.72,
    roughness: 0.34
  });
  const ceramicCreamMat = new THREE.MeshStandardMaterial({
    color: lin(0xe8e1d2),
    roughness: 0.32,
    metalness: 0.05
  });
  const porcelainMat = new THREE.MeshStandardMaterial({
    color: lin(0xf6f3eb),
    roughness: 0.18,
    metalness: 0.04
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: lin(0xa85538),
    roughness: 0.82,
    metalness: 0.02
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: lin(0x2e2015),
    roughness: 0.96
  });
  const monsteraMat = new THREE.MeshPhysicalMaterial({
    map: monsteraLeafTex,
    alphaTest: 0.40,
    side: THREE.DoubleSide,
    roughness: 0.34,
    metalness: 0.02,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25
  });
  const palmMat = new THREE.MeshStandardMaterial({
    map: palmFrondTex,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.62,
    metalness: 0.0
  });
  const ivyMat = new THREE.MeshStandardMaterial({
    map: ivyTex,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.72
  });
  const stemGreenMat = new THREE.MeshStandardMaterial({
    color: lin(0x2f5e24),
    roughness: 0.68
  });

  const bookColors = ['#7c2622', '#224563', '#9e7224', '#2c5434', '#5c2d44', '#384654', '#b8ab92'];
  const bookMats = bookColors.map(hex => new THREE.MeshStandardMaterial({
    map: room_makeBookSpineTex(hex),
    roughness: 0.72
  }));

  return {
    lin,
    fabricBump,
    oakMat,
    darkWalnutMat,
    brassMat,
    bronzeMat,
    ceramicCreamMat,
    porcelainMat,
    terracottaMat,
    soilMat,
    monsteraMat,
    palmMat,
    ivyMat,
    stemGreenMat,
    bookMats,
    magazineTex,
    clockFaceTex,
    linenShadeTex
  };
}

function room_makeFabricMat(hex, assets) {
  return new THREE.MeshStandardMaterial({
    color: assets.lin(hex),
    bumpMap: assets.fabricBump,
    bumpScale: 0.22,
    roughness: 0.90,
    metalness: 0.02,
    envMapIntensity: 0.22
  });
}

// Plush rounded/beveled cushion using ExtrudeGeometry for soft upholstery silhouettes
function room_makeRoundedCushion(w, h, d, r, mat) {
  const bevel = Math.min(r, h * 0.32, w * 0.16, d * 0.16);
  const hw = Math.max(0.1, w * 0.5 - bevel);
  const hd = Math.max(0.1, d * 0.5 - bevel);
  const s = new THREE.Shape();
  s.moveTo(-hw, -hd);
  s.lineTo(hw, -hd);
  s.lineTo(hw, hd);
  s.lineTo(-hw, hd);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.1, h - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3
  });
  geo.center();
  geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function room_buildSofa(x, z, assets) {
  const g = new THREE.Group();
  const fabMat = room_makeFabricMat(0x2f4659, assets);
  const cushMat = room_makeFabricMat(0x3a5469, assets);
  const buttonMat = room_makeFabricMat(0x223342, assets);
  const mustMat = room_makeFabricMat(0xb87c2d, assets);
  const terraMat = room_makeFabricMat(0xa44c3a, assets);
  const throwMat = room_makeFabricMat(0xd6cbb6, assets);

  // Tapered walnut legs with brass ferrules
  for (const [lx, lz] of [[-34, -12.5], [34, -12.5], [-34, 12.5], [34, 12.5], [0, 12.5]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.58, 4.5, 10), assets.darkWalnutMat);
    leg.position.set(lx, 2.25, lz);
    leg.castShadow = true;
    g.add(leg);
    const fer = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.56, 1.0, 10), assets.brassMat);
    fer.position.set(lx, 0.5, lz);
    g.add(fer);
  }
  // Oak plinth rail beneath upholstery
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(74.5, 1.5, 30.2), assets.darkWalnutMat);
  plinth.position.set(0, 5.2, 0);
  g.add(plinth);

  // Upholstered base deck
  const base = room_makeRoundedCushion(75, 5.6, 31, 1.4, fabMat);
  base.position.set(0, 8.2, 0);
  g.add(base);

  // 3 Plush beveled seat cushions
  for (const cx of [-21.8, 0, 21.8]) {
    const seat = room_makeRoundedCushion(21.2, 5.2, 25.2, 1.35, cushMat);
    seat.position.set(cx, 13.0, -1.8);
    g.add(seat);
  }

  // Backrest frame + 3 angled button-tufted back cushions
  const back = room_makeRoundedCushion(75, 20.4, 5.6, 1.4, fabMat);
  back.position.set(0, 20.2, 12.6);
  g.add(back);
  for (const cx of [-21.8, 0, 21.8]) {
    const bc = room_makeRoundedCushion(21.0, 16.0, 5.4, 1.45, cushMat);
    bc.position.set(cx, 21.8, 8.2);
    bc.rotation.x = 0.14;
    g.add(bc);
    // Twin color-matched recessed tufting buttons evenly positioned on front face
    for (const bx of [-4.6, 4.6]) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), buttonMat);
      btn.scale.set(1, 1, 0.42);
      btn.position.set(cx + bx, 22.8, 5.42);
      g.add(btn);
    }
  }

  // Smooth scrolled rounded armrests
  for (const sx of [-35.2, 35.2]) {
    const arm = room_makeRoundedCushion(4.8, 12.4, 30.8, 1.5, fabMat);
    arm.position.set(sx, 16.5, 0);
    g.add(arm);
    const scroll = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 30.6, 20), fabMat);
    scroll.rotation.x = Math.PI / 2;
    scroll.position.set(sx, 22.0, 0);
    scroll.castShadow = true;
    g.add(scroll);
  }

  // Plump beveled accent throw pillows nestled cleanly inside the corners
  for (const [px, rotZ, mat] of [[-26.2, -0.14, mustMat], [26.2, 0.14, terraMat]]) {
    const pil = room_makeRoundedCushion(10.2, 10.2, 3.6, 1.45, mat);
    pil.position.set(px, 20.5, 3.1);
    pil.rotation.set(0.22, px < 0 ? 0.28 : -0.28, rotZ);
    g.add(pil);
  }

  // Smooth curved folded throw blanket draped snugly over the right armrest + fringe tassels
  const bShape = new THREE.Shape();
  const rIn = 2.82;
  const rOut = 3.55;
  // Inner drop down seat side -> arc over armrest scroll -> outer drop
  bShape.moveTo(35.2 - rOut, 18.6);
  bShape.lineTo(35.2 - rOut, 22.0);
  bShape.absarc(35.2, 22.0, rOut, Math.PI, 0, true);
  bShape.lineTo(35.2 + rOut + 0.35, 11.2);
  bShape.lineTo(35.2 + rIn + 0.25, 11.2);
  bShape.lineTo(35.2 + rIn, 22.0);
  bShape.absarc(35.2, 22.0, rIn, 0, Math.PI, false);
  bShape.lineTo(35.2 - rIn, 18.6);
  bShape.closePath();
  const bGeo = new THREE.ExtrudeGeometry(bShape, {
    depth: 13.8,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.16,
    bevelSegments: 2,
    curveSegments: 16
  });
  bGeo.translate(0, 0, -6.9);
  const blanket = new THREE.Mesh(bGeo, throwMat);
  blanket.position.z = -1.5;
  blanket.castShadow = true;
  blanket.receiveShadow = true;
  g.add(blanket);
  // Subtle woven fringe tassels along bottom outer edge
  for (let i = 0; i < 11; i++) {
    const fz = -7.6 + i * 1.22;
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 1.5, 6), throwMat);
    tassel.position.set(38.75, 10.45, fz);
    g.add(tassel);
  }

  g.position.set(x, -28, z);
  rsCore_mergeStaticByMaterial(g);
  return g;
}

export function room_buildArmchair(x, z, rotY, fabricHex, assets) {
  const g = new THREE.Group();
  const fabMat = room_makeFabricMat(fabricHex, assets);
  const cushMat = room_makeFabricMat(fabricHex, assets);
  const btnCol = new THREE.Color(fabricHex).multiplyScalar(0.62);
  const buttonMat = room_makeFabricMat(btnCol.getHex(), assets);
  const pillowMat = room_makeFabricMat(0xe4dac6, assets);

  for (const [lx, lz] of [[-12.2, -11.8], [12.2, -11.8], [-12.2, 11.8], [12.2, 11.8]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.58, 4.5, 10), assets.darkWalnutMat);
    leg.position.set(lx, 2.25, lz);
    leg.castShadow = true;
    g.add(leg);
    const fer = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.56, 0.9, 10), assets.brassMat);
    fer.position.set(lx, 0.45, lz);
    g.add(fer);
  }

  const rail = new THREE.Mesh(new THREE.BoxGeometry(29.6, 1.4, 28.4), assets.darkWalnutMat);
  rail.position.set(0, 5.1, 0);
  g.add(rail);

  const deck = room_makeRoundedCushion(30, 5.4, 29, 1.2, fabMat);
  deck.position.set(0, 7.6, 0);
  g.add(deck);

  const seat = room_makeRoundedCushion(22.6, 5.4, 24.4, 1.35, cushMat);
  seat.position.set(0, 12.9, 1.4);
  g.add(seat);

  const backFrame = room_makeRoundedCushion(30, 20.4, 5.2, 1.3, fabMat);
  backFrame.position.set(0, 20.2, -11.8);
  g.add(backFrame);

  const backCush = room_makeRoundedCushion(22, 16.4, 5.2, 1.4, cushMat);
  backCush.position.set(0, 21.8, -7.8);
  backCush.rotation.x = -0.14;
  g.add(backCush);

  // Twin color-matched tufting buttons positioned cleanly above lumbar pillow
  for (const bx of [-4.6, 4.6]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), buttonMat);
    btn.scale.set(1, 1, 0.42);
    btn.position.set(bx, 24.8, -5.55);
    g.add(btn);
  }

  for (const ax of [-13.1, 13.1]) {
    const arm = room_makeRoundedCushion(4.0, 11.8, 28.5, 1.2, fabMat);
    arm.position.set(ax, 16.0, 0);
    g.add(arm);
    const armCap = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 28.3, 20), fabMat);
    armCap.rotation.x = Math.PI / 2;
    armCap.position.set(ax, 21.8, 0);
    armCap.castShadow = true;
    g.add(armCap);
  }

  const pillow = room_makeRoundedCushion(12.2, 7.6, 3.4, 1.15, pillowMat);
  pillow.position.set(0, 18.8, -4.0);
  pillow.rotation.x = -0.22;
  pillow.rotation.z = 0.04;
  g.add(pillow);

  g.position.set(x, -28, z);
  g.rotation.y = rotY;
  rsCore_mergeStaticByMaterial(g);
  return g;
}

export function room_buildSideTable(x, z, assets) {
  const g = new THREE.Group();

  // Beveled oak tabletop + apron frame + lower slatted shelf
  const top = room_makeRoundedCushion(18.6, 1.4, 18.6, 0.45, assets.oakMat);
  top.position.set(0, 18.7, 0);
  g.add(top);

  const apron = new THREE.Mesh(new THREE.BoxGeometry(15.6, 2.2, 15.6), assets.darkWalnutMat);
  apron.position.set(0, 17.0, 0);
  g.add(apron);

  for (const [lx, lz] of [[-7.2, -7.2], [7.2, -7.2], [-7.2, 7.2], [7.2, 7.2]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.48, 18.2, 10), assets.oakMat);
    leg.position.set(lx, 9.1, lz);
    leg.castShadow = true;
    g.add(leg);
    const fer = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.48, 0.9, 8), assets.brassMat);
    fer.position.set(lx, 0.45, lz);
    g.add(fer);
  }
  // Lower slatted magazine shelf
  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.55, 1.8), assets.oakMat);
    slat.position.set(0, 5.2, i * 2.75);
    g.add(slat);
  }

  // Printed "RAILWAY MODELLER" magazine
  const magMat = [
    assets.porcelainMat, assets.porcelainMat,
    new THREE.MeshStandardMaterial({ map: assets.magazineTex, roughness: 0.42 }),
    assets.porcelainMat, assets.porcelainMat, assets.porcelainMat
  ];
  const mag = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.42, 10.2), magMat);
  mag.position.set(-2.2, 19.62, 1.2);
  mag.rotation.y = 0.25;
  mag.castShadow = true;
  mag.userData.rsDynamic = true; // Multi-material mesh kept separate
  g.add(mag);

  // Coaster + Porcelain teacup & saucer with curved handle & tea
  const coaster = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.2, 16), assets.darkWalnutMat);
  coaster.position.set(4.2, 19.5, -2.5);
  g.add(coaster);
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 1.2, 0.36, 16), assets.porcelainMat);
  saucer.position.set(4.2, 19.75, -2.5);
  g.add(saucer);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 1.05, 2.1, 16), assets.porcelainMat);
  cup.position.set(4.2, 20.9, -2.5);
  cup.castShadow = true;
  g.add(cup);
  const tea = new THREE.Mesh(new THREE.CircleGeometry(1.14, 14), new THREE.MeshStandardMaterial({ color: assets.lin(0x4a2512), roughness: 0.14 }));
  tea.rotation.x = -Math.PI / 2;
  tea.position.set(4.2, 21.86, -2.5);
  g.add(tea);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.14, 6, 12, Math.PI * 1.15), assets.porcelainMat);
  handle.position.set(5.45, 20.9, -2.5);
  handle.rotation.z = -Math.PI * 0.55;
  g.add(handle);

  g.position.set(x, -28, z);
  rsCore_mergeStaticByMaterial(g);
  return g;
}

export function room_buildBookcase(x, z, assets) {
  const g = new THREE.Group();

  // Stepped plinth, back panel, uprights & moulded crown cornice
  const bkBack = new THREE.Mesh(new THREE.BoxGeometry(1.0, 66, 43), assets.darkWalnutMat);
  bkBack.position.set(-5.8, 34, 0);
  g.add(bkBack);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(13.0, 3.6, 45.0), assets.darkWalnutMat);
  plinth.position.set(0.2, 1.8, 0);
  g.add(plinth);
  const crown1 = new THREE.Mesh(new THREE.BoxGeometry(13.8, 1.8, 45.6), assets.darkWalnutMat);
  crown1.position.set(0.4, 66.2, 0);
  g.add(crown1);
  const crown2 = new THREE.Mesh(new THREE.BoxGeometry(15.0, 1.8, 47.0), assets.darkWalnutMat);
  crown2.position.set(0.8, 67.9, 0);
  crown2.castShadow = true;
  g.add(crown2);

  for (const sz of [-21.4, 21.4]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(12.6, 65, 1.4), assets.oakMat);
    side.position.set(0, 33.5, sz);
    side.castShadow = true;
    side.receiveShadow = true;
    g.add(side);
  }

  // Lower panelled cupboard doors with brass knobs
  for (const dz of [-10.2, 10.2]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 13.8, 19.6), assets.oakMat);
    door.position.set(5.6, 10.9, dz);
    g.add(door);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.35, 10.2, 15.6), assets.darkWalnutMat);
    panel.position.set(6.05, 10.9, dz);
    g.add(panel);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), assets.brassMat);
    knob.position.set(6.4, 11.2, dz > 0 ? dz - 7.2 : dz + 7.2);
    g.add(knob);
  }

  // 5 Shelves
  const shelfYs = [3.6, 18.5, 33.5, 48.5, 64.5];
  for (const sy of shelfYs) {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(12.4, 1.3, 41.6), assets.oakMat);
    sh.position.set(0, sy, 0);
    sh.castShadow = true;
    sh.receiveShadow = true;
    g.add(sh);
  }

  // Gold-banded books across shelves (varied sizes, some leaning!)
  const rnd = room_rng(42);
  for (let row = 0; row < 3; row++) {
    const baseY = shelfYs[row + 1] + 0.65;
    let zCur = -19.2;
    const maxZ = row === 2 ? 4.0 : 19.0; // leave space for clock on top shelf
    for (let i = 0; i < 15; i++) {
      const bw = 1.65 + rnd() * 1.1;
      const bh = 7.4 + rnd() * 3.4;
      const bd = 7.4 + rnd() * 1.6;
      if (zCur + bw > maxZ) break;
      const lean = (i === 6 && row === 0) || (i === 4 && row === 1);
      const book = new THREE.Mesh(new THREE.BoxGeometry(bd, bh, bw), assets.bookMats[(i + row * 2) % assets.bookMats.length]);
      book.position.set(-0.4, baseY + bh * 0.5, zCur + bw * 0.5 + (lean ? 0.6 : 0));
      if (lean) book.rotation.x = 0.22;
      book.castShadow = true;
      g.add(book);
      zCur += bw + (lean ? 1.1 : 0.25);
    }
  }

  // Antique Brass Mantel Clock with Roman-numeral dial on upper shelf
  const clockBase = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.2, 8.2), assets.darkWalnutMat);
  clockBase.position.set(0.6, shelfYs[3] + 1.25, 13.0);
  g.add(clockBase);
  const clockBody = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 3.2, 18), assets.brassMat);
  clockBody.rotation.z = Math.PI / 2;
  clockBody.position.set(0.6, shelfYs[3] + 4.8, 13.0);
  g.add(clockBody);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(2.95, 18), new THREE.MeshStandardMaterial({ map: assets.clockFaceTex, roughness: 0.35 }));
  dial.rotation.y = Math.PI / 2;
  dial.position.set(2.26, shelfYs[3] + 4.8, 13.0);
  g.add(dial);

  // Small terracotta pot of trailing English Ivy on bookcase crown
  const ivyPot = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.2, 4.6, 14), assets.terracottaMat);
  ivyPot.position.set(2.0, 71.0, -13.0);
  g.add(ivyPot);
  for (let i = 0; i < 4; i++) {
    const vine = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 12.5), assets.ivyMat);
    vine.position.set(7.6, 65.5, -13.0 + (i - 1.5) * 2.2);
    vine.rotation.y = Math.PI / 2 + (i - 1.5) * 0.24;
    vine.rotation.z = (i % 2 === 0 ? 0.14 : -0.14);
    g.add(vine);
  }

  g.position.set(x, -28, z);
  rsCore_mergeStaticByMaterial(g);
  return g;
}

export function room_buildFloorLamp(x, z, assets) {
  const g = new THREE.Group();

  // Turned stepped bronze & brass base
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 1.4, 20), assets.bronzeMat);
  base1.position.y = 0.7;
  base1.castShadow = true;
  g.add(base1);
  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.8, 1.8, 18), assets.brassMat);
  base2.position.y = 2.2;
  g.add(base2);

  // Reeded vertical stem + decorative mid-collar + pull chain
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.80, 50, 12), assets.brassMat);
  pole.position.y = 27.5;
  pole.castShadow = true;
  g.add(pole);
  const collar = new THREE.Mesh(new THREE.SphereGeometry(1.45, 12, 10), assets.bronzeMat);
  collar.position.y = 28.0;
  g.add(collar);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 5.2, 6), assets.brassMat);
  chain.position.set(1.8, 46.5, 0);
  g.add(chain);
  const pull = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), assets.brassMat);
  pull.position.set(1.8, 43.8, 0);
  g.add(pull);

  // Pleated cream linen drum shade (kept dynamic so Dusk/Night glow tinting works!)
  const shadeMat = new THREE.MeshBasicMaterial({ map: assets.linenShadeTex, color: 0xf5ebd6, side: THREE.DoubleSide });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 8.0, 10.4, 22, 1, true), shadeMat);
  shade.position.y = 53.5;
  shade.userData.rsDynamic = true;
  g.add(shade);

  for (const [ry, rr] of [[58.6, 5.65], [48.4, 8.05]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.18, 6, 22), assets.brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    g.add(ring);
  }

  const light = new THREE.PointLight(0xffcb80, 0.35, 180);
  light.position.set(0, 52.5, 0);
  light.userData.rsDynamic = true;
  g.add(light);

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(8.8, 8.8, 59, 12),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitMesh.position.y = 29.5;
  hitMesh.userData.rsDynamic = true;
  g.add(hitMesh);

  g.position.set(x, -28, z);
  rsCore_mergeStaticByMaterial(g);
  return { group: g, shadeMat, light, hitMesh };
}

export function room_buildMonsteraPlant(x, z, scale, assets) {
  const g = new THREE.Group();
  const rnd = room_rng(707);

  // Fluted stoneware ceramic planter + saucer + rolled rim + dark soil
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.4, 1.2, 18), assets.ceramicCreamMat);
  saucer.position.y = 0.6;
  g.add(saucer);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 4.8, 12.6, 18), assets.ceramicCreamMat);
  pot.position.y = 7.2;
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(6.35, 0.65, 8, 20), assets.ceramicCreamMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 13.4;
  g.add(rim);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.8, 0.8, 16), assets.soilMat);
  soil.position.y = 12.9;
  g.add(soil);

  // 24 Graceful curved stems + large glossy fenestrated Monstera leaves (ZERO dodecahedrons!)
  const leafGeo = new THREE.PlaneGeometry(11.5, 11.5, 2, 2);
  // Subtle natural outward droop curve in the leaf plane
  const lp = leafGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const lx = lp.getX(i);
    const ly = lp.getY(i);
    lp.setZ(i, (ly * ly) * 0.032 + Math.abs(lx) * 0.06);
  }
  leafGeo.computeVertexNormals();

  const stemCount = 16;
  for (let i = 0; i < stemCount; i++) {
    const a = (i / stemCount) * Math.PI * 2 + rnd() * 0.35;
    const tier = i / stemCount;
    const h = 15 + tier * 24 + rnd() * 5;
    const reach = 7 + (1 - tier * 0.5) * 11 + rnd() * 4;
    const start = new THREE.Vector3(Math.cos(a) * 1.4, 12.5, Math.sin(a) * 1.4);
    const mid = new THREE.Vector3(Math.cos(a) * reach * 0.45, 12.5 + h * 0.72, Math.sin(a) * reach * 0.45);
    const end = new THREE.Vector3(Math.cos(a) * reach, 12.5 + h, Math.sin(a) * reach);
    const curve = new THREE.CatmullRomCurve3([start, mid, end]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.30, 6, false), assets.stemGreenMat);
    stem.castShadow = true;
    g.add(stem);

    const leaf = new THREE.Mesh(leafGeo, assets.monsteraMat);
    const ls = 0.80 + rnd() * 0.42;
    leaf.scale.set(ls, ls, ls);
    leaf.position.copy(end);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = -a + Math.PI / 2;
    leaf.rotation.x = 0.85 + (1 - tier) * 0.52;
    leaf.rotation.z = (rnd() - 0.5) * 0.28;
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    g.add(leaf);
  }

  g.scale.setScalar(scale);
  g.position.set(x, -28, z);
  rsCore_mergeStaticByMaterial(g);
  return g;
}

export function room_buildPalmPlant(x, z, scale, assets) {
  const g = new THREE.Group();
  const rnd = room_rng(909);

  // Ribbed terracotta planter + saucer + soil
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.2, 1.1, 18), assets.terracottaMat);
  saucer.position.y = 0.55;
  g.add(saucer);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 4.2, 11.4, 18), assets.terracottaMat);
  pot.position.y = 6.7;
  pot.castShadow = true;
  g.add(pot);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(6.05, 0.62, 8, 20), assets.terracottaMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 12.2;
  g.add(rim);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, 0.8, 16), assets.soilMat);
  soil.position.y = 11.9;
  g.add(soil);

  // 20 Graceful arching feathery Parlour Palm fronds in 3 outward-splaying tiers
  const frondGeo = new THREE.PlaneGeometry(11.8, 23.0, 1, 5);
  const fp = frondGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const fy = fp.getY(i) + 11.5; // 0..23 from base
    fp.setY(i, fy);
    fp.setZ(i, (fy * fy) * 0.026); // Arch gracefully OUTWARD along tilt direction
  }
  frondGeo.computeVertexNormals();

  for (let i = 0; i < 20; i++) {
    const tier = i < 7 ? 0 : (i < 14 ? 1 : 2);
    const a = (i / 7) * Math.PI * 2 + tier * 0.45 + rnd() * 0.25;
    const frond = new THREE.Mesh(frondGeo, assets.palmMat);
    const fs = tier === 0 ? 1.12 : (tier === 1 ? 0.98 : 0.80);
    frond.scale.set(fs, fs, fs);
    frond.position.set(Math.cos(a) * 1.1, 11.8, Math.sin(a) * 1.1);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = -a + Math.PI / 2;
    frond.rotation.x = tier === 0 ? 0.96 : (tier === 1 ? 0.62 : 0.30);
    frond.castShadow = true;
    g.add(frond);
  }

  g.scale.setScalar(scale);
  g.position.set(x, -28, z);
  rsCore_mergeStaticByMaterial(g);
  return g;
}
