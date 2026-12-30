// Exhibition-grade OO-gauge scenery builders:
// Multi-species realistic trees (Oak, Scots Pine, Silver Birch, Beech) with gnarled
// branching trunks & alpha-cutout leafy/needle canopies, bushes, dry-stone walls,
// Victorian Engine Shed, Braithwaite Water Tower + Crane, Timber Coal Loader (with
// individual coal blocks), Goods Shed with crane/crates/barrels, Passengers, Benches,
// and curved River with pebbled banks, boulders & reeds.
// Three.js r128 compatible (sRGBEncoding + convertSRGBToLinear on solid hex colors).

import { rsCore_makeCanvas, rsCore_finishTex, rsCore_addCoalPile, rsCore_mergeStaticByMaterial } from './rs_core.js';

function scenery_rng(seed) {
  let s = (Math.abs(Math.floor(seed * 9301)) + 49297) % 2147483647;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function scenery_makeBroadleafTex(palette, seed = 11, leafCount = 62, leafScale = 1.0) {
  const c = rsCore_makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  const rnd = scenery_rng(seed);

  // Subtle interior woody twigs kept well inside the leaf cluster
  ctx.strokeStyle = '#3b2b1d';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI * 0.78 + (i / 4) * Math.PI * 0.56;
    ctx.beginPath();
    ctx.moveTo(128, 178);
    ctx.quadraticCurveTo(128 + Math.cos(a) * 32, 152, 128 + Math.cos(a) * 58, 124 + Math.sin(a) * 42);
    ctx.stroke();
  }

  // Layered individual serrated/lobed leaves (dark shadowed core -> sunlit outer tips)
  for (let i = 0; i < leafCount; i++) {
    const dist = 12 + Math.pow(rnd(), 0.75) * 92;
    const ang = rnd() * Math.PI * 2;
    const lx = 128 + Math.cos(ang) * dist;
    const ly = 126 + Math.sin(ang) * dist * 0.94;
    const r = (15 + rnd() * 14) * leafScale;
    const rot = rnd() * Math.PI * 2;
    const colIdx = dist < 44 ? 0 : (dist < 76 ? 1 + (i % 2) : Math.min(palette.length - 1, 2 + (i % 2)));

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = palette[colIdx];
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.quadraticCurveTo(-r * 0.3, -r * 0.75, 0, -r * 0.62);
    ctx.quadraticCurveTo(r * 0.55, -r * 0.82, r, 0);
    ctx.quadraticCurveTo(r * 0.55, r * 0.82, 0, r * 0.62);
    ctx.quadraticCurveTo(-r * 0.3, r * 0.75, -r, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle central leaf vein
    ctx.strokeStyle = 'rgba(20, 32, 12, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, 0);
    ctx.lineTo(r * 0.75, 0);
    ctx.stroke();
    ctx.restore();
  }

  return rsCore_finishTex(c, 1, 1, true);
}

function scenery_makeBirchTex(seed = 31) {
  const c = rsCore_makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  const rnd = scenery_rng(seed);
  const cols = ['#2c5822', '#43732c', '#5e8c36', '#7ba444'];

  // Delicate dark twigs
  ctx.strokeStyle = '#332820';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI * 0.92 + (i / 7) * Math.PI * 0.84;
    ctx.beginPath();
    ctx.moveTo(128, 228);
    ctx.quadraticCurveTo(128 + Math.cos(a) * 55, 165, 128 + Math.cos(a) * 98, 92 + rnd() * 58);
    ctx.stroke();
  }

  // Airy diamond-shaped birch leaves
  for (let i = 0; i < 88; i++) {
    const dist = 10 + Math.pow(rnd(), 0.7) * 98;
    const ang = rnd() * Math.PI * 2;
    const lx = 128 + Math.cos(ang) * dist;
    const ly = 124 + Math.sin(ang) * dist * 0.96;
    const s = 9 + rnd() * 9;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rnd() * Math.PI * 2);
    ctx.fillStyle = cols[Math.min(3, Math.floor((dist / 108) * 3.4 + rnd() * 0.8))];
    ctx.beginPath();
    ctx.moveTo(-s * 1.15, 0);
    ctx.lineTo(0, -s * 0.65);
    ctx.lineTo(s * 1.05, 0);
    ctx.lineTo(0, s * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  return rsCore_finishTex(c, 1, 1, true);
}

function scenery_makeConiferTex(seed = 53) {
  const c = rsCore_makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  const rnd = scenery_rng(seed);
  const cols = ['#142e18', '#1d4023', '#27522c', '#366838'];

  // Main radiating pine shoot stem
  ctx.strokeStyle = '#402c1e';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(128, 240); ctx.lineTo(128, 28); ctx.stroke();

  // Sub-shoots and dense individual needle fans
  for (let row = 0; row < 7; row++) {
    const ry = 212 - row * 28;
    const span = (108 - row * 11) * (0.9 + rnd() * 0.2);
    for (const side of [-1, 1]) {
      const tipX = 128 + side * span;
      const tipY = ry - 18 - rnd() * 16;
      ctx.strokeStyle = '#3b291c';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(128, ry); ctx.lineTo(tipX, tipY); ctx.stroke();

      // Draw fine needle blades along each sub-shoot
      const steps = 16;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const bx = 128 + (tipX - 128) * t;
        const by = ry + (tipY - ry) * t;
        for (let n = 0; n < 4; n++) {
          const na = (side > 0 ? -0.9 : Math.PI - 0.9) + rnd() * 1.8 - 0.4;
          const nlen = 16 + rnd() * 16;
          ctx.strokeStyle = cols[Math.min(3, Math.floor(t * 2.5 + row * 0.25 + rnd() * 0.6))];
          ctx.lineWidth = 4.2;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(na) * nlen, by + Math.sin(na) * nlen);
          ctx.stroke();
        }
      }
    }
  }
  return rsCore_finishTex(c, 1, 1, true);
}

function scenery_makeBirchBarkTex() {
  const c = rsCore_makeCanvas(128, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ddd8ce';
  ctx.fillRect(0, 0, 128, 256);
  const rnd = scenery_rng(77);
  // Subtle papery vertical grain
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(130,122,108,0.16)';
    ctx.fillRect(rnd() * 128, 0, 2 + rnd() * 6, 256);
  }
  // Dark horizontal birch lenticel scars & knots
  for (let i = 0; i < 95; i++) {
    const y = rnd() * 256;
    const x = rnd() * 128;
    const w = 10 + rnd() * 34;
    const h = 2 + rnd() * 5;
    ctx.fillStyle = y > 205 ? 'rgba(32,28,24,0.75)' : `rgba(42,38,34,${0.35 + rnd() * 0.45})`;
    ctx.fillRect(x, y, w, h);
  }
  return rsCore_finishTex(c, 1, 2, true);
}

function scenery_makeGaugeTex() {
  const c = rsCore_makeCanvas(64, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f2efe6';
  ctx.fillRect(0, 0, 64, 256);
  ctx.fillStyle = '#181a1c';
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 28, 16);
    ctx.fillRect(36, y + 16, 28, 16);
  }
  ctx.strokeStyle = '#181a1c';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 60, 252);
  return rsCore_finishTex(c, 1, 1, true);
}

function scenery_makeReedTex() {
  const c = rsCore_makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const rnd = scenery_rng(109);
  for (let i = 0; i < 20; i++) {
    const bx = 20 + rnd() * 88;
    const topX = bx + (rnd() - 0.5) * 44;
    const topY = 8 + rnd() * 44;
    ctx.strokeStyle = i % 3 === 0 ? '#5c6e2f' : (i % 2 === 0 ? '#3f5a26' : '#7a7038');
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(bx, 128);
    ctx.quadraticCurveTo((bx + topX) * 0.5 + (rnd() - 0.5) * 14, 70, topX, topY);
    ctx.stroke();
    if (i % 4 === 0) {
      ctx.fillStyle = '#4f331c';
      ctx.beginPath();
      ctx.ellipse(topX, topY + 6, 3.2, 10, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return rsCore_finishTex(c, 1, 1, true);
}

export function scenery_createAssets(pbr, rsAssets) {
  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();

  const oakTex = scenery_makeBroadleafTex(['#163314', '#264d1d', '#366325', '#4f7d32'], 11, 64, 1.0);
  const beechTex = scenery_makeBroadleafTex(['#243614', '#3d5420', '#5a6d28', '#7d782d'], 23, 62, 1.02);
  const birchTex = scenery_makeBirchTex(31);
  const pineTex = scenery_makeConiferTex(53);
  const reedTex = scenery_makeReedTex();
  const birchBarkTex = scenery_makeBirchBarkTex();

  const makeLeafMat = (tex, baseHex = 0xffffff, snowHex = 0xdce8eb) => {
    const m = new THREE.MeshStandardMaterial({
      map: tex,
      color: lin(baseHex),
      alphaTest: 0.40,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.25
    });
    m.userData = { baseColor: baseHex, snowColor: snowHex };
    return m;
  };

  const oakLeafMat = makeLeafMat(oakTex, 0xffffff, 0xd8e6ea);
  const beechLeafMat = makeLeafMat(beechTex, 0xffffff, 0xe0e8e6);
  const birchLeafMat = makeLeafMat(birchTex, 0xffffff, 0xe2ecee);
  const pineLeafMat = makeLeafMat(pineTex, 0xffffff, 0xd4e2e6);

  const barkMat = new THREE.MeshStandardMaterial({
    map: pbr.bark.map,
    bumpMap: pbr.bark.bumpMap,
    bumpScale: 0.09,
    color: lin(0x8e7d6c),
    roughness: 0.94,
    metalness: 0.02
  });
  const birchBarkMat = new THREE.MeshStandardMaterial({
    map: birchBarkTex,
    roughness: 0.86,
    metalness: 0.02
  });
  const castIronMat = new THREE.MeshStandardMaterial({
    color: lin(0x23282e),
    roughness: 0.56,
    metalness: 0.65,
    envMapIntensity: 0.6
  });
  const rustIronMat = new THREE.MeshStandardMaterial({
    color: lin(0x4c362a),
    roughness: 0.78,
    metalness: 0.45
  });
  const timberDarkMat = new THREE.MeshStandardMaterial({
    map: pbr.timber.map,
    bumpMap: pbr.timber.bumpMap,
    bumpScale: 0.07,
    color: lin(0x5b422d),
    roughness: 0.88
  });
  const timberLightMat = new THREE.MeshStandardMaterial({
    map: pbr.timber.map,
    bumpMap: pbr.timber.bumpMap,
    bumpScale: 0.05,
    color: lin(0x9a754d),
    roughness: 0.84
  });
  const stoneTrimMat = new THREE.MeshStandardMaterial({
    map: pbr.stone.map,
    bumpMap: pbr.stone.bumpMap,
    bumpScale: 0.07,
    color: lin(0xc8beac),
    roughness: 0.88
  });
  const stoneWallMat = new THREE.MeshStandardMaterial({
    map: pbr.stone.map,
    bumpMap: pbr.stone.bumpMap,
    bumpScale: 0.09,
    color: lin(0x9a968b),
    roughness: 0.92
  });
  const brickMat = new THREE.MeshStandardMaterial({
    map: pbr.brick.map,
    bumpMap: pbr.brick.bumpMap,
    bumpScale: 0.08,
    color: lin(0xa45642),
    roughness: 0.88
  });
  const slateRoofMat = new THREE.MeshStandardMaterial({
    map: pbr.slate.map,
    bumpMap: pbr.slate.bumpMap,
    bumpScale: 0.08,
    color: lin(0x636c77),
    roughness: 0.76
  });
  const creamWoodMat = new THREE.MeshStandardMaterial({
    color: lin(0xe8dfc8),
    roughness: 0.62
  });
  const reedMat = new THREE.MeshStandardMaterial({
    map: reedTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.88
  });
  const gaugeTex = scenery_makeGaugeTex();
  const canvasBagMat = new THREE.MeshStandardMaterial({
    color: lin(0x4a4338),
    roughness: 0.94
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: lin(0xe6bc96),
    roughness: 0.72
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    color: lin(0x282d34),
    roughness: 0.85
  });

  return {
    oakLeafMat,
    beechLeafMat,
    birchLeafMat,
    pineLeafMat,
    leafMaterials: [oakLeafMat, beechLeafMat, birchLeafMat, pineLeafMat],
    barkMat,
    birchBarkMat,
    castIronMat,
    rustIronMat,
    timberDarkMat,
    timberLightMat,
    stoneTrimMat,
    stoneWallMat,
    brickMat,
    slateRoofMat,
    creamWoodMat,
    reedMat,
    gaugeTex,
    canvasBagMat,
    skinMat,
    trouserMat,
    coalMat: rsAssets.coalMat,
    darkGlassMat: rsAssets.darkGlassMat,
    lin
  };
}

function scenery_addBranchSegment(grp, p1, p2, r1, r2, mat) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  if (len < 0.02) return;
  const geo = new THREE.CylinderGeometry(r2, r1, len, 6);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(p1).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  grp.add(mesh);
}

function scenery_addLeafRosette(grp, pos, size, mat, rnd) {
  const cardGeo = new THREE.PlaneGeometry(size, size);
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(cardGeo, mat);
    m.position.set(
      pos.x + (rnd() - 0.5) * size * 0.22,
      pos.y + (rnd() - 0.5) * size * 0.18,
      pos.z + (rnd() - 0.5) * size * 0.22
    );
    m.rotation.set(
      (i === 2 ? Math.PI * 0.36 : 0.25) + (rnd() - 0.5) * 0.55,
      (i / 3) * Math.PI + rnd() * 0.9,
      (rnd() - 0.5) * 0.5
    );
    m.castShadow = true;
    m.receiveShadow = true;
    grp.add(m);
  }
}

export function scenery_buildTree(species, x, z, scale, seed, assets) {
  const rnd = scenery_rng(seed);
  const trunkGrp = new THREE.Group();
  const canopyGrp = new THREE.Group();

  const bMat = species === 'birch' ? assets.birchBarkMat : assets.barkMat;
  const lMat = species === 'pine' ? assets.pineLeafMat
    : (species === 'birch' ? assets.birchLeafMat
    : (species === 'beech' ? assets.beechLeafMat : assets.oakLeafMat));

  if (species === 'pine') {
    // Tall Scots Pine / Fir with straight tapering trunk, root buttresses & tiered drooping whorls
    const trunkH = 3.8 * scale;
    const baseR = 0.22 * scale;
    scenery_addBranchSegment(trunkGrp, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, trunkH * 0.55, 0), baseR, baseR * 0.58, bMat);
    scenery_addBranchSegment(trunkGrp, new THREE.Vector3(0, trunkH * 0.55, 0), new THREE.Vector3((rnd() - 0.5) * 0.12, trunkH * 0.98, (rnd() - 0.5) * 0.12), baseR * 0.58, 0.04 * scale, bMat);
    // Root flare
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rnd() * 0.4;
      scenery_addBranchSegment(trunkGrp, new THREE.Vector3(Math.cos(a) * baseR * 1.45, -0.02, Math.sin(a) * baseR * 1.45), new THREE.Vector3(0, 0.34 * scale, 0), 0.08 * scale, 0.05 * scale, bMat);
    }
    // Lower dead stubs
    for (let s = 0; s < 3; s++) {
      const a = rnd() * Math.PI * 2;
      const sy = trunkH * (0.28 + s * 0.09);
      scenery_addBranchSegment(trunkGrp, new THREE.Vector3(0, sy, 0), new THREE.Vector3(Math.cos(a) * 0.35 * scale, sy - 0.08 * scale, Math.sin(a) * 0.35 * scale), 0.04 * scale, 0.015 * scale, bMat);
    }
    // 7 tiered whorls of drooping alpha-tested needle boughs
    const tiers = 7;
    for (let t = 0; t < tiers; t++) {
      const frac = t / (tiers - 1);
      const y = trunkH * (0.34 + frac * 0.66) - trunkH * 0.58; // relative to canopyGrp origin
      const rad = (1.18 - frac * 0.88) * scale;
      const count = t < 3 ? 6 : (t < 5 ? 5 : 4);
      const cardGeo = new THREE.PlaneGeometry(rad * 1.38, rad * 1.32);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + t * 0.72 + (rnd() - 0.5) * 0.25;
        const m = new THREE.Mesh(cardGeo, lMat);
        m.position.set(Math.cos(a) * rad * 0.48, y, Math.sin(a) * rad * 0.48);
        m.rotation.order = 'YXZ';
        m.rotation.y = -a + Math.PI / 2;
        m.rotation.x = -Math.PI * 0.34 + frac * 0.22; // Drooping slightly downward, steeper near top
        m.castShadow = true;
        m.receiveShadow = true;
        canopyGrp.add(m);
      }
    }
    // Feathery crown spire cards
    const topGeo = new THREE.PlaneGeometry(0.75 * scale, 1.05 * scale);
    for (let i = 0; i < 2; i++) {
      const top = new THREE.Mesh(topGeo, lMat);
      top.position.set(0, trunkH * 0.46, 0);
      top.rotation.y = i * Math.PI * 0.5;
      top.castShadow = true;
      canopyGrp.add(top);
    }
    canopyGrp.position.set(x, trunkH * 0.58, z);
  } else if (species === 'birch') {
    // Graceful slender Silver Birch with curved white bark trunk & airy cascading foliage
    const trunkH = 3.25 * scale;
    const baseR = 0.13 * scale;
    const bendX = (rnd() - 0.5) * 0.42 * scale;
    const bendZ = (rnd() - 0.5) * 0.42 * scale;
    const p0 = new THREE.Vector3(0, 0, 0);
    const p1 = new THREE.Vector3(bendX * 0.45, trunkH * 0.42, bendZ * 0.45);
    const p2 = new THREE.Vector3(bendX, trunkH * 0.78, bendZ);
    scenery_addBranchSegment(trunkGrp, p0, p1, baseR, baseR * 0.72, bMat);
    scenery_addBranchSegment(trunkGrp, p1, p2, baseR * 0.72, baseR * 0.42, bMat);

    const canopyY = trunkH * 0.68;
    const tipCount = 5;
    for (let i = 0; i < tipCount; i++) {
      const a = (i / tipCount) * Math.PI * 2 + rnd() * 0.45;
      const start = p1.clone().lerp(p2, 0.35 + rnd() * 0.65);
      const end = new THREE.Vector3(
        start.x + Math.cos(a) * (0.65 + rnd() * 0.38) * scale,
        start.y + (0.55 + rnd() * 0.45) * scale,
        start.z + Math.sin(a) * (0.65 + rnd() * 0.38) * scale
      );
      scenery_addBranchSegment(trunkGrp, start, end, 0.055 * scale, 0.02 * scale, bMat);
      const rel = end.clone().sub(new THREE.Vector3(0, canopyY, 0));
      scenery_addLeafRosette(canopyGrp, rel, (1.05 + rnd() * 0.35) * scale, lMat, rnd);
      scenery_addLeafRosette(canopyGrp, rel.clone().add(new THREE.Vector3(0, 0.25 * scale, 0)), 0.9 * scale, lMat, rnd);
    }
    // Crown top rosette
    const apex = p2.clone().add(new THREE.Vector3(0, 0.55 * scale, 0)).sub(new THREE.Vector3(0, canopyY, 0));
    scenery_addLeafRosette(canopyGrp, apex, 1.15 * scale, lMat, rnd);
    canopyGrp.position.set(x, canopyY, z);
  } else {
    // Broadleaf English Oak / Beech: flared roots, gnarled trunk, forked primary & secondary limbs
    const isOak = species === 'oak';
    const trunkH = (isOak ? 2.55 : 2.85) * scale;
    const baseR = (isOak ? 0.27 : 0.23) * scale;
    const leanX = (rnd() - 0.5) * 0.28 * scale;
    const leanZ = (rnd() - 0.5) * 0.28 * scale;
    const p0 = new THREE.Vector3(0, 0, 0);
    const p1 = new THREE.Vector3(leanX * 0.5, trunkH * 0.42, leanZ * 0.5);
    const p2 = new THREE.Vector3(leanX, trunkH * 0.68, leanZ);
    scenery_addBranchSegment(trunkGrp, p0, p1, baseR * 1.15, baseR * 0.80, bMat);
    scenery_addBranchSegment(trunkGrp, p1, p2, baseR * 0.80, baseR * 0.58, bMat);

    // 4 root buttresses gripping ground
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rnd() * 0.5;
      scenery_addBranchSegment(
        trunkGrp,
        new THREE.Vector3(Math.cos(a) * baseR * 1.85, -0.02, Math.sin(a) * baseR * 1.85),
        new THREE.Vector3(leanX * 0.2, 0.42 * scale, leanZ * 0.2),
        0.10 * scale,
        0.06 * scale,
        bMat
      );
    }

    const canopyY = trunkH * 0.88;
    const limbCount = isOak ? 5 : 4;
    for (let i = 0; i < limbCount; i++) {
      const a = (i / limbCount) * Math.PI * 2 + rnd() * 0.38;
      const spread = (isOak ? 1.15 : 0.96) * scale * (0.85 + rnd() * 0.3);
      const lift = (isOak ? 0.72 : 0.95) * scale * (0.85 + rnd() * 0.3);
      const limbEnd = new THREE.Vector3(
        p2.x + Math.cos(a) * spread,
        p2.y + lift,
        p2.z + Math.sin(a) * spread
      );
      scenery_addBranchSegment(trunkGrp, p2, limbEnd, baseR * 0.44, baseR * 0.22, bMat);

      // 2 secondary twigs per limb
      for (const sgn of [-1, 1]) {
        const sa = a + sgn * (0.42 + rnd() * 0.25);
        const twigEnd = new THREE.Vector3(
          limbEnd.x + Math.cos(sa) * 0.55 * scale,
          limbEnd.y + (0.28 + rnd() * 0.32) * scale,
          limbEnd.z + Math.sin(sa) * 0.55 * scale
        );
        scenery_addBranchSegment(trunkGrp, limbEnd, twigEnd, baseR * 0.19, 0.03 * scale, bMat);
        scenery_addLeafRosette(canopyGrp, twigEnd.clone().sub(new THREE.Vector3(0, canopyY, 0)), (1.28 + rnd() * 0.32) * scale, lMat, rnd);
      }
      scenery_addLeafRosette(canopyGrp, limbEnd.clone().sub(new THREE.Vector3(0, canopyY, 0)), (1.42 + rnd() * 0.28) * scale, lMat, rnd);
    }
    // Full upper crown rosettes
    scenery_addLeafRosette(canopyGrp, new THREE.Vector3(leanX, trunkH * 0.28, leanZ), 1.65 * scale, lMat, rnd);
    scenery_addLeafRosette(canopyGrp, new THREE.Vector3(leanX + 0.18, trunkH * 0.44, leanZ - 0.14), 1.45 * scale, lMat, rnd);
    canopyGrp.position.set(x, canopyY, z);
  }

  trunkGrp.position.set(x, 0, z);
  rsCore_mergeStaticByMaterial(trunkGrp);
  rsCore_mergeStaticByMaterial(canopyGrp);
  canopyGrp.userData = { baseX: x, phase: seed * 1.1 };
  return { trunkGrp, canopyGrp };
}

export function scenery_buildBush(x, z, radius, seed, assets) {
  const rnd = scenery_rng(seed);
  const g = new THREE.Group();
  const mat = seed % 2 === 0 ? assets.oakLeafMat : assets.beechLeafMat;
  const count = 4;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rnd() * 0.5;
    const p = new THREE.Vector3(Math.cos(a) * radius * 0.38, radius * 0.48, Math.sin(a) * radius * 0.38);
    scenery_addLeafRosette(g, p, radius * (1.05 + rnd() * 0.25), mat, rnd);
  }
  g.position.set(x, 0, z);
  rsCore_mergeStaticByMaterial(g);
  return g;
}

export function scenery_buildDryStoneWall(x1, z1, x2, z2, assets) {
  const g = new THREE.Group();
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const ang = Math.atan2(dz, dx);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 0.56, 0.28), assets.stoneWallMat);
  wall.position.set(0, 0.28, 0);
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  // Uneven coping stones along the crest
  const stones = Math.max(3, Math.floor(len / 0.38));
  for (let i = 0; i < stones; i++) {
    const sx = -len * 0.5 + (i + 0.5) * (len / stones);
    const cope = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14 + (i % 3) * 0.03, 0.32), assets.stoneTrimMat);
    cope.position.set(sx, 0.62, 0);
    cope.castShadow = true;
    g.add(cope);
  }
  g.position.set((x1 + x2) * 0.5, 0, (z1 + z2) * 0.5);
  g.rotation.y = -ang;
  rsCore_mergeStaticByMaterial(g);
  return g;
}

export function scenery_buildEngineShed(pbr, assets, hooks) {
  const g = new THREE.Group();
  const W = 8.2; // Z width
  const D = 8.2; // X depth
  const H = 2.7;

  // Back wall & two side walls with stepped brick buttresses & glazed arched windows
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, H, W), assets.brickMat);
  back.position.set(-D * 0.5, H * 0.5, 0);
  back.castShadow = true;
  back.receiveShadow = true;
  g.add(back);

  const winMat = new THREE.MeshBasicMaterial({ color: 0x262c34 });
  if (hooks && hooks.cottageWindows) hooks.cottageWindows.push(winMat);

  for (const side of [-1, 1]) {
    const sz = side * (W * 0.5 - 0.18);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(D, H, 0.36), assets.brickMat);
    wall.position.set(0, H * 0.5, sz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);
    // Stepped brick buttresses
    for (const bx of [-D * 0.42, 0, D * 0.42]) {
      const but = new THREE.Mesh(new THREE.BoxGeometry(0.38, H * 0.85, 0.28), assets.brickMat);
      but.position.set(bx, H * 0.425, sz + side * 0.22);
      but.castShadow = true;
      g.add(but);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.32), assets.stoneTrimMat);
      cap.position.set(bx, H * 0.88, sz + side * 0.22);
      g.add(cap);
    }
    // 2 Multi-pane glazed industrial windows with stone sills & lintels
    for (const wx of [-D * 0.21, D * 0.21]) {
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.44), assets.stoneTrimMat);
      sill.position.set(wx, 0.96, sz);
      g.add(sill);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.16, 0.44), assets.stoneTrimMat);
      lintel.position.set(wx, 2.12, sz);
      g.add(lintel);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.06, 0.40), winMat);
      glass.position.set(wx, 1.54, sz);
      g.add(glass);
      // Glazing bars
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.06, 0.44), assets.creamWoodMat);
      vBar.position.set(wx, 1.54, sz);
      g.add(vBar);
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.06, 0.44), assets.creamWoodMat);
      hBar.position.set(wx, 1.54, sz);
      g.add(hBar);
    }
  }

  // Folded-open timber entrance doors at front (+X)
  for (const side of [-1, 1]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 1.45), assets.timberDarkMat);
    door.position.set(D * 0.5 + 0.55, 1.125, side * (W * 0.5 + 0.22));
    door.rotation.y = side * -0.55;
    door.castShadow = true;
    g.add(door);
  }
  const frontLintel = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, W + 0.1), assets.stoneTrimMat);
  frontLintel.position.set(D * 0.5 - 0.1, H - 0.18, 0);
  g.add(frontLintel);

  // Pitched Welsh slate roof with full-length raised smoke-extraction ridge louvre
  const shedRoofMat = assets.slateRoofMat.clone();
  if (hooks && hooks.snowRoofMats) hooks.snowRoofMats.push({ mat: shedRoofMat, baseHex: 0x636c77 });
  for (const side of [-1, 1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(D + 0.55, 0.18, W * 0.58), shedRoofMat);
    slope.position.set(0, H + 0.62, side * (W * 0.25));
    slope.rotation.x = side * 0.32;
    slope.castShadow = true;
    g.add(slope);
  }
  const ridgeVent = new THREE.Mesh(new THREE.BoxGeometry(D + 0.15, 0.48, 0.92), assets.timberDarkMat);
  ridgeVent.position.set(0, H + 1.38, 0);
  ridgeVent.castShadow = true;
  g.add(ridgeVent);
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(D + 0.3, 0.14, 1.25), shedRoofMat);
  ridgeCap.position.set(0, H + 1.66, 0);
  g.add(ridgeCap);

  // Triangular brick gable walls flush with the pitched roof slope
  const gShape = new THREE.Shape();
  const halfW = W * 0.5;
  const peakH = halfW * Math.tan(0.32) + 0.08;
  gShape.moveTo(-halfW, 0);
  gShape.lineTo(halfW, 0);
  gShape.lineTo(0, peakH);
  gShape.closePath();
  const gGeo = new THREE.ExtrudeGeometry(gShape, { depth: 0.34, bevelEnabled: false });
  gGeo.rotateY(Math.PI / 2);
  for (const gx of [-D * 0.5 - 0.17, D * 0.5 - 0.17]) {
    const gable = new THREE.Mesh(gGeo, assets.brickMat);
    gable.position.set(gx, H - 0.02, 0);
    gable.castShadow = true;
    g.add(gable);
  }

  g.position.set(-42.6, 0, 4.0);
  rsCore_mergeStaticByMaterial(g);
  return g;
}

export function scenery_buildWaterTower(pbr, assets, hooks) {
  const g = new THREE.Group();

  // Brick & stone base tower plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.1, 2.1), assets.brickMat);
  base.position.y = 1.05;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);
  const corbel = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.22, 2.45), assets.stoneTrimMat);
  corbel.position.y = 2.18;
  g.add(corbel);
  // Base timber door
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 0.72), assets.timberDarkMat);
  door.position.set(1.06, 0.65, 0);
  g.add(door);

  // Overhanging panelled cast-iron Braithwaite tank with bolted flange ribs
  const tank = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.45, 2.55), assets.castIronMat);
  tank.position.y = 3.02;
  tank.castShadow = true;
  g.add(tank);
  for (let i = -1; i <= 1; i++) {
    for (const side of [-1, 1]) {
      const vRib = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.48, 0.08), assets.rustIronMat);
      vRib.position.set(i * 0.82, 3.02, side * 1.30);
      g.add(vRib);
      const vRib2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.48, 0.07), assets.rustIronMat);
      vRib2.position.set(side * 1.30, 3.02, i * 0.82);
      g.add(vRib2);
    }
  }
  // Tank lid & vent
  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.14, 2.68), assets.castIronMat);
  lid.position.y = 3.78;
  g.add(lid);

  // Black-and-white water-level gauge board
  const gauge = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 1.25), new THREE.MeshStandardMaterial({ map: assets.gaugeTex, roughness: 0.6 }));
  gauge.position.set(0.7, 3.02, 1.34);
  g.add(gauge);

  // Iron access ladder
  for (const lz of [-0.16, 0.16]) {
    const stile = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.7, 0.05), assets.castIronMat);
    stile.position.set(-1.28, 1.85, lz);
    g.add(stile);
  }
  for (let ry = 0.4; ry <= 3.5; ry += 0.34) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.32), assets.castIronMat);
    rung.position.set(-1.28, ry, 0);
    g.add(rung);
  }

  // Swinging cast-iron water crane arm with hanging canvas water bag
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.5, 8), assets.castIronMat);
  pipe.position.set(1.65, 1.25, 0);
  g.add(pipe);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 0.18), assets.castIronMat);
  arm.position.set(2.15, 2.48, 0);
  g.add(arm);
  const bag = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.72, 8), assets.canvasBagMat);
  bag.position.set(2.68, 2.08, 0);
  g.add(bag);

  g.position.set(-34.5, 0, -1.6);
  rsCore_mergeStaticByMaterial(g);

  // Invisible click hitbox preserving Water Refill interaction
  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(2.8, 4.0, 2.8), new THREE.MeshBasicMaterial({ visible: false }));
  hitbox.position.y = 2.0;
  hitbox.userData = { type: 'refill', kind: 'water', label: 'Water Crane (Click to Refill Water)', rsDynamic: true };
  g.add(hitbox);
  if (hooks && hooks.interactiveMeshes) hooks.interactiveMeshes.push(hitbox);

  return g;
}

export function scenery_buildCoalLoader(pbr, rsAssets, assets, hooks) {
  const g = new THREE.Group();

  // Heavy creosoted timber trestle frame with diagonal X-bracing
  for (const lx of [-0.95, 0.95]) {
    for (const lz of [-0.95, 0.95]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.35, 0.18), assets.timberDarkMat);
      post.position.set(lx, 1.175, lz);
      post.castShadow = true;
      g.add(post);
    }
    const brace1 = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.6, 0.10), assets.timberDarkMat);
    brace1.position.set(lx, 1.15, 0);
    brace1.rotation.x = 0.72;
    g.add(brace1);
    const brace2 = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.6, 0.10), assets.timberDarkMat);
    brace2.position.set(lx, 1.15, 0);
    brace2.rotation.x = -0.72;
    g.add(brace2);
  }

  // Elevated timber coal hopper bin with iron corner straps
  const hopper = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.25, 2.25), assets.timberLightMat);
  hopper.position.y = 2.65;
  hopper.castShadow = true;
  g.add(hopper);
  for (const sx of [-1.14, 1.14]) {
    for (const sz of [-1.14, 1.14]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.28, 0.12), assets.rustIronMat);
      strap.position.set(sx, 2.65, sz);
      g.add(strap);
    }
  }

  // Individual faceted coal blocks inside the elevated hopper + spilled coal pile below
  rsCore_addCoalPile(g, 0, 3.24, 1.98, 1.98, 0.78, rsAssets, { count: 52, seed: 888, dynamic: false });
  rsCore_addCoalPile(g, 1.05, 0.08, 1.25, 1.10, 0.36, rsAssets, { count: 20, seed: 999, dynamic: false });

  // Iron chute & bracket-mounted hand winch wheel
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.36, 0.85), assets.rustIronMat);
  chute.position.set(1.25, 2.15, 0);
  chute.rotation.z = -0.45;
  g.add(chute);
  const wAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.22, 6), assets.castIronMat);
  wAxle.rotation.x = Math.PI / 2;
  wAxle.position.set(0.95, 1.92, 1.02);
  g.add(wAxle);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 6, 12), assets.castIronMat);
  wheel.position.set(0.95, 1.92, 1.12);
  g.add(wheel);

  // Wooden access ladder with horizontal rungs
  for (const lz of [-0.22, 0.22]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.1, 0.08), assets.timberDarkMat);
    rail.position.set(-1.35, 1.45, lz);
    rail.rotation.z = -0.22;
    g.add(rail);
  }
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.44), assets.timberLightMat);
    rung.position.set(-1.62 + t * 0.56, 0.32 + t * 2.38, 0);
    g.add(rung);
  }

  g.position.set(29.2, 0, -2.0);
  rsCore_mergeStaticByMaterial(g);

  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.8, 2.6), new THREE.MeshBasicMaterial({ visible: false }));
  hitbox.position.y = 1.9;
  hitbox.userData = { type: 'refill', kind: 'coal', label: 'Coal Loader (Click to Refill Coal)', rsDynamic: true };
  g.add(hitbox);
  if (hooks && hooks.interactiveMeshes) hooks.interactiveMeshes.push(hitbox);

  return g;
}

export function scenery_buildGoodsShed(pbr, assets, hooks) {
  const g = new THREE.Group();
  const L = 8.4;
  const W = 2.8;
  const H = 2.3;

  // Coursed Yorkshire stone main body + corner quoins
  const body = new THREE.Mesh(new THREE.BoxGeometry(L, H, W), assets.stoneWallMat);
  body.position.y = H * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  for (const qx of [-L * 0.5, L * 0.5]) {
    for (const qz of [-W * 0.5, W * 0.5]) {
      const quoin = new THREE.Mesh(new THREE.BoxGeometry(0.24, H, 0.24), assets.stoneTrimMat);
      quoin.position.set(qx, H * 0.5, qz);
      g.add(quoin);
    }
  }

  // Sliding timber freight doors on south & north faces
  for (const side of [-1, 1]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.65, 0.12), assets.timberDarkMat);
    door.position.set(0, 0.85, side * (W * 0.5 + 0.04));
    g.add(door);
  }

  // Pitched Welsh slate roof with overhanging eaves & cream timber bargeboards
  const roofMat = assets.slateRoofMat.clone();
  if (hooks && hooks.snowRoofMats) hooks.snowRoofMats.push({ mat: roofMat, baseHex: 0x636c77 });
  for (const side of [-1, 1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(L + 0.55, 0.16, W * 0.62), roofMat);
    slope.position.set(0, H + 0.34, side * (W * 0.26));
    slope.rotation.x = side * 0.42;
    slope.castShadow = true;
    g.add(slope);
  }

  // Timber loading dock platform + awning canopy
  const dock = new THREE.Mesh(new THREE.BoxGeometry(L * 0.88, 0.42, 0.95), assets.timberDarkMat);
  dock.position.set(0, 0.21, W * 0.5 + 0.48);
  dock.castShadow = true;
  dock.receiveShadow = true;
  g.add(dock);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(L * 0.65, 0.10, 1.15), roofMat);
  awning.position.set(0, 1.98, W * 0.5 + 0.52);
  awning.rotation.x = 0.20;
  g.add(awning);

  // Packing crates & barrels stacked on the dock
  for (const [cx, cz, s] of [[-2.1, W * 0.5 + 0.48, 0.44], [-1.55, W * 0.5 + 0.52, 0.36], [1.9, W * 0.5 + 0.46, 0.42]]) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), assets.timberLightMat);
    crate.position.set(cx, 0.42 + s * 0.5, cz);
    crate.rotation.y = cx * 0.4;
    crate.castShadow = true;
    g.add(crate);
  }
  for (const bx of [1.25, 2.55]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 9), assets.timberDarkMat);
    barrel.position.set(bx, 0.63, W * 0.5 + 0.52);
    g.add(barrel);
  }

  // Iron goods yard crane jib beside dock
  const cPost = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 2.1, 8), assets.castIronMat);
  cPost.position.set(-L * 0.48 - 0.65, 1.05, 0.4);
  g.add(cPost);
  const jib = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.10, 0.12), assets.rustIronMat);
  jib.position.set(-L * 0.48 - 0.05, 2.02, 0.4);
  jib.rotation.z = 0.38;
  g.add(jib);

  g.position.set(23.1, 0, -2.0);
  rsCore_mergeStaticByMaterial(g);
  return g;
}

export function scenery_buildPassenger(px, pz, idx, assets) {
  const coatHexes = [0xb02e2a, 0x24558a, 0xc28a24, 0x2b6642, 0x673d78, 0x3b4048];
  const g = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: assets.lin(coatHexes[idx % coatHexes.length]), roughness: 0.85 });

  // Legs/trousers & shoes
  for (const lx of [-0.055, 0.055]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.36, 6), assets.trouserMat);
    leg.position.set(lx, 0.58, 0);
    g.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.04, 0.11), assets.castIronMat);
    shoe.position.set(lx, 0.42, 0.025);
    g.add(shoe);
  }
  // Tailored coat/torso + shoulders & arms
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.38, 7), coatMat);
  torso.position.y = 0.84;
  torso.castShadow = true;
  g.add(torso);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.30, 5), coatMat);
    arm.position.set(sx * 0.135, 0.84, 0);
    arm.rotation.z = sx * 0.18;
    g.add(arm);
  }
  // Head & hat
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.088, 7, 7), assets.skinMat);
  head.position.y = 1.12;
  g.add(head);
  if (idx % 2 === 0) {
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 8), assets.trouserMat);
    hat.position.y = 1.20;
    g.add(hat);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.018, 8), assets.trouserMat);
    brim.position.y = 1.175;
    g.add(brim);
  }
  // Occasional leather suitcase
  if (idx % 3 === 0) {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.07), assets.timberDarkMat);
    bag.position.set(0.16, 0.54, 0);
    g.add(bag);
  }

  g.position.set(px, 0, pz);
  g.rotation.y = (idx * 1.47) % (Math.PI * 2);
  rsCore_mergeStaticByMaterial(g);
  return g;
}

export function scenery_buildBench(x, z, rotY, assets) {
  const g = new THREE.Group();
  for (const lx of [-0.52, 0.52]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.38, 0.34), assets.castIronMat);
    leg.position.set(lx, 0.56, 0);
    g.add(leg);
  }
  for (const sz of [-0.10, 0.0, 0.10]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.04, 0.08), assets.timberLightMat);
    slat.position.set(0, 0.72, sz);
    g.add(slat);
  }
  for (const by of [0.86, 0.98]) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.04), assets.timberLightMat);
    back.position.set(0, by, -0.15);
    g.add(back);
  }
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  rsCore_mergeStaticByMaterial(g);
  return g;
}

export function scenery_buildRiverAndBanks(pbr, assets) {
  const riverMat = new THREE.MeshStandardMaterial({
    color: assets.lin(0x1f5f82),
    roughness: 0.16,
    metalness: 0.38,
    transparent: true,
    opacity: 0.88
  });

  // Gently curving river channel shape
  const s = new THREE.Shape();
  s.moveTo(-2.6, -8.8);
  s.quadraticCurveTo(-3.4, -2.5, -2.4, 2.5);
  s.quadraticCurveTo(-1.8, 6.2, -2.7, 8.8);
  s.lineTo(2.7, 8.8);
  s.quadraticCurveTo(3.5, 5.2, 2.8, 1.5);
  s.quadraticCurveTo(2.2, -3.5, 3.0, -8.8);
  s.closePath();

  const riverGeo = new THREE.ShapeGeometry(s, 12);
  riverGeo.rotateX(-Math.PI / 2);
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.position.set(-5.5, 0.09, -7.2);
  riverMesh.rotation.y = 0.24;
  riverMesh.receiveShadow = true;

  // Rocky riverbank boulders & tall clumps of reeds/rushes
  const banksGrp = new THREE.Group();
  const rnd = scenery_rng(404);
  const rockGeo = new THREE.DodecahedronGeometry(0.28, 0);
  for (let i = 0; i < 24; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const bz = -7.8 + (i / 23) * 15.6;
    const bx = side * (2.65 + rnd() * 0.65) + Math.sin(bz * 0.22) * 0.4;
    const rock = new THREE.Mesh(rockGeo, assets.stoneWallMat);
    rock.scale.set(0.7 + rnd() * 1.1, 0.45 + rnd() * 0.55, 0.7 + rnd() * 0.9);
    rock.position.set(bx, 0.14, bz);
    rock.rotation.set(rnd(), rnd(), rnd());
    rock.castShadow = true;
    banksGrp.add(rock);
  }
  const reedGeo = new THREE.PlaneGeometry(0.95, 0.95);
  for (let i = 0; i < 18; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const rz = -7.5 + rnd() * 15.0;
    const rx = side * (2.45 + rnd() * 0.45) + Math.sin(rz * 0.22) * 0.35;
    for (let k = 0; k < 2; k++) {
      const reed = new THREE.Mesh(reedGeo, assets.reedMat);
      reed.position.set(rx, 0.45, rz);
      reed.rotation.y = k * Math.PI * 0.5 + rnd() * 0.5;
      banksGrp.add(reed);
    }
  }
  banksGrp.position.set(-5.5, 0, -7.2);
  banksGrp.rotation.y = 0.24;
  rsCore_mergeStaticByMaterial(banksGrp);

  return { riverMesh, banksGrp };
}

export function scenery_buildAnimatedPassenger(cfg, idx, assets) {
  if (!assets._coatMats) {
    const coatHexes = [0xb02e2a, 0x24558a, 0xc28a24, 0x2b6642, 0x673d78, 0x3b4048];
    assets._coatMats = coatHexes.map(h => new THREE.MeshStandardMaterial({ color: assets.lin(h), roughness: 0.85 }));
    assets._scarfMat = new THREE.MeshStandardMaterial({ color: assets.lin(0xd99b26), roughness: 0.82 });
  }
  const coatMat = assets._coatMats[idx % assets._coatMats.length];
  const g = new THREE.Group();
  const yBase = (cfg.platTopY ?? 0.55) - 0.40;

  // Articulated legs pivoted at hips (local y = 0.74; shoe bottoms rest flush at local y = 0.40)
  const makeLeg = (lx) => {
    const hip = new THREE.Group();
    hip.position.set(lx, 0.74, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.34, 6), assets.trouserMat);
    leg.position.set(0, -0.17, 0);
    hip.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.04, 0.11), assets.castIronMat);
    shoe.position.set(0, -0.32, 0.025);
    hip.add(shoe);
    g.add(hip);
    return hip;
  };
  const leftLeg = makeLeg(-0.055);
  const rightLeg = makeLeg(0.055);

  // Tailored coat/torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.38, 7), coatMat);
  torso.position.y = 0.88;
  torso.castShadow = true;
  g.add(torso);

  // Articulated arms pivoted at shoulders (local y = 0.99) with shoulder spheres for seamless motion
  const makeArm = (sx, withBag) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sx * 0.128, 0.99, 0);
    shoulder.add(new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), coatMat));
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.30, 5), coatMat);
    arm.position.set(sx * 0.015, -0.14, 0);
    arm.rotation.z = sx * 0.12;
    shoulder.add(arm);
    if (withBag) {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.18), assets.timberDarkMat);
      bag.position.set(sx * 0.055, -0.31, 0.01);
      bag.castShadow = true;
      shoulder.add(bag);
    }
    g.add(shoulder);
    return shoulder;
  };
  const leftArm = makeArm(-1, false);
  const rightArm = makeArm(1, idx % 3 === 0);

  // Head + optional scarf or fedora hat
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.088, 7, 7), assets.skinMat);
  head.position.y = 1.15;
  g.add(head);
  if (idx % 3 === 1) {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.022, 5, 10), assets._scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.07;
    g.add(scarf);
  }
  if (idx % 2 === 0) {
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 8), assets.trouserMat);
    hat.position.y = 1.23;
    g.add(hat);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.018, 8), assets.trouserMat);
    brim.position.y = 1.205;
    g.add(brim);
  }

  const startX = cfg.x !== undefined ? cfg.x : (cfg.minX + cfg.maxX) * 0.5;
  const startZ = cfg.strollZ;
  g.position.set(startX, yBase, startZ);
  g.rotation.y = idx % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

  return {
    group: g,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    platSegs: cfg.platSegs,
    minX: cfg.minX,
    maxX: cfg.maxX,
    strollZ: cfg.strollZ,
    boardZ: cfg.boardZ,
    boardZBySeg: cfg.boardZBySeg || null,
    faceTrackAngle: cfg.faceTrackAngle ?? 0,
    faceAngleBySeg: cfg.faceAngleBySeg || null,
    yBase,
    x: startX,
    z: startZ,
    dir: idx % 2 === 0 ? 1 : -1,
    speed: 0.45 + (idx % 4) * 0.08,
    phase: idx * 1.1,
    waitTimer: (idx % 3) * 0.8,
    mode: 'stroll'
  };
}

export function scenery_buildStationGuard(cfg, assets) {
  if (!assets._guardMats) {
    assets._guardMats = {
      navy: new THREE.MeshStandardMaterial({ color: assets.lin(0x1b2b48), roughness: 0.72 }),
      brass: new THREE.MeshStandardMaterial({ color: assets.lin(0xd4af37), metalness: 0.72, roughness: 0.28 }),
      collar: new THREE.MeshStandardMaterial({ color: assets.lin(0xf0f0ec), roughness: 0.8 }),
      tie: new THREE.MeshStandardMaterial({ color: assets.lin(0x8e1b22), roughness: 0.75 }),
      peak: new THREE.MeshStandardMaterial({ color: assets.lin(0x14171c), roughness: 0.35 }),
      silver: new THREE.MeshStandardMaterial({ color: assets.lin(0xd8dde4), metalness: 0.85, roughness: 0.25 }),
      flagGreen: new THREE.MeshStandardMaterial({
        color: assets.lin(0x0fa336),
        roughness: 0.62,
        emissive: 0x05280e,
        emissiveIntensity: 0.32,
        side: THREE.DoubleSide
      })
    };
  }
  const gm = assets._guardMats;
  const g = new THREE.Group();
  const yBase = (cfg.platTopY ?? 0.55) - 0.40;

  // Standing trousers & polished boots (boot bottoms flush at local y = 0.40)
  for (const lx of [-0.058, 0.058]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.35, 6), gm.navy);
    leg.position.set(lx, 0.59, 0);
    g.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.12), gm.peak);
    boot.position.set(lx, 0.42, 0.025);
    g.add(boot);
  }

  // Navy BR guard tunic, white collar, crimson tie, 4 brass buttons & silver pea-whistle
  const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.132, 0.40, 8), gm.navy);
  tunic.position.y = 0.88;
  tunic.castShadow = true;
  g.add(tunic);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.045, 8), gm.collar);
  collar.position.y = 1.075;
  g.add(collar);
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.018), gm.tie);
  tie.position.set(0, 0.99, 0.124);
  tie.rotation.x = -0.04;
  g.add(tie);
  for (const by of [0.99, 0.92, 0.85, 0.78]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), gm.brass);
    btn.position.set(0.028, by, 0.124 + (0.99 - by) * 0.032);
    g.add(btn);
  }
  const whistle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.045, 6), gm.silver);
  whistle.rotation.z = Math.PI * 0.4;
  whistle.position.set(-0.045, 1.02, 0.124);
  g.add(whistle);

  // Head + peaked railway cap with gold band & glossy peak
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), assets.skinMat);
  head.position.y = 1.16;
  g.add(head);
  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.096, 0.068, 10), gm.navy);
  capCrown.position.y = 1.245;
  g.add(capCrown);
  const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.099, 0.099, 0.024, 10), gm.brass);
  capBand.position.y = 1.212;
  g.add(capBand);
  const capPeak = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.016, 0.09), gm.peak);
  capPeak.position.set(0, 1.202, 0.088);
  capPeak.rotation.x = 0.16;
  g.add(capPeak);

  // Left arm (raises toward whistle during departure)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.132, 0.99, 0);
  leftArm.add(new THREE.Mesh(new THREE.SphereGeometry(0.044, 6, 6), gm.navy));
  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.30, 6), gm.navy);
  lSleeve.position.set(-0.008, -0.14, 0);
  leftArm.add(lSleeve);
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), assets.skinMat);
  lHand.position.set(-0.008, -0.29, 0.01);
  leftArm.add(lHand);
  leftArm.rotation.set(0, 0, -0.12);
  g.add(leftArm);

  // Right flagArm holding wooden staff + vivid emerald green departure flag
  const flagArm = new THREE.Group();
  flagArm.position.set(0.132, 0.99, 0);
  flagArm.add(new THREE.Mesh(new THREE.SphereGeometry(0.044, 6, 6), gm.navy));
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.30, 6), gm.navy);
  rSleeve.position.set(0.008, -0.14, 0);
  flagArm.add(rSleeve);
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), assets.skinMat);
  rHand.position.set(0.008, -0.29, 0.01);
  flagArm.add(rHand);
  // Staff & emerald green flag rigidly joined inside staffGrp anchored straight through the guard's hand
  const staffGrp = new THREE.Group();
  staffGrp.position.set(0.008, -0.29, 0.01);
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.48, 6), assets.timberLightMat);
  staff.position.set(0, -0.18, 0);
  staffGrp.add(staff);
  const flagPivot = new THREE.Group();
  flagPivot.position.set(0, -0.24, 0);
  const flagMesh = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.28, 0.34), gm.flagGreen);
  flagMesh.position.set(0, -0.04, 0.17);
  flagPivot.add(flagMesh);
  staffGrp.add(flagPivot);
  flagArm.add(staffGrp);
  flagArm.rotation.set(0.08, 0, 0.12);
  g.add(flagArm);

  const baseRotY = cfg.baseRotY ?? 0;
  g.position.set(cfg.x, yBase, cfg.z);
  g.rotation.y = baseRotY;

  return {
    group: g,
    flagArm,
    leftArm,
    flagMesh: flagPivot,
    platSegs: cfg.platSegs,
    baseRotY,
    targetRotY: baseRotY,
    faceAngleBySeg: cfg.faceAngleBySeg || null,
    waveTimer: 0,
    wavePhase: 0
  };
}

export function scenery_buildMailApparatus(assets) {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: assets.lin(0x9b181c), roughness: 0.45 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: assets.lin(0x9a6234), roughness: 0.82 });
  const netMat = new THREE.MeshStandardMaterial({
    color: assets.lin(0xc9b17e),
    roughness: 0.9,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide
  });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffaa22 });

  const makePouch = () => {
    const p = new THREE.Group();
    const bag = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.34, 10), leatherMat);
    p.add(bag);
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.104, 0.052, 10), assets.castIronMat);
    p.add(strap);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.058, 0.04), assets.brassMat);
    buckle.position.set(0, 0, 0.104);
    p.add(buckle);
    return p;
  };

  // --- PICK-UP APPARATUS at (11.5, 0, 20.50), north side of o_bot_2 (Z = 21.80) ---
  const pickupGrp = new THREE.Group();
  pickupGrp.position.set(11.5, 0, 20.50);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), assets.stoneMat);
  plinth.position.y = 0.07;
  pickupGrp.add(plinth);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.48, 0.14), assets.timberDarkMat);
  post.position.y = 0.84;
  post.castShadow = true;
  pickupGrp.add(post);
  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.55, 0.10), assets.castIronMat);
  brace.position.set(0, 0.46, 0.16);
  brace.rotation.x = 0.55;
  pickupGrp.add(brace);
  const warnLamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), lampGlowMat);
  warnLamp.position.set(0, 1.62, 0.06);
  pickupGrp.add(warnLamp);

  // Hinged delivery jib arm extending +Z toward o_bot_2 (springs upward after catch)
  const pickupArm = new THREE.Group();
  pickupArm.position.set(0, 1.24, 0.04);
  const armBar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.58), assets.castIronMat);
  armBar.position.set(0, 0, 0.29);
  pickupArm.add(armBar);
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 6), assets.brassMat);
  hook.position.set(0, -0.07, 0.52);
  pickupArm.add(hook);

  const pickupPouch = makePouch();
  pickupPouch.position.set(0, -0.26, 0.52);
  pickupArm.add(pickupPouch);
  pickupGrp.add(pickupArm);
  g.add(pickupGrp);

  // Miniature brick & slate Royal Mail Postal Hut + red pillar post-box beside pick-up stanchion
  const hut = new THREE.Group();
  hut.position.set(12.75, 0, 20.02);
  const hutBody = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 0.85), assets.brickMat);
  hutBody.position.y = 0.475;
  hutBody.castShadow = true;
  hutBody.receiveShadow = true;
  hut.add(hutBody);
  const hutRoof = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.14, 1.02), assets.slateMat);
  hutRoof.position.y = 1.01;
  hutRoof.castShadow = true;
  hut.add(hutRoof);
  const hutDoor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.04), redMat);
  hutDoor.position.set(-0.2, 0.31, 0.43);
  hut.add(hutDoor);
  const postBox = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.44, 10), redMat);
  postBox.position.set(0.46, 0.22, 0.54);
  postBox.castShadow = true;
  hut.add(postBox);
  const postBoxCap = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.05, 10), assets.castIronMat);
  postBoxCap.position.set(0.46, 0.455, 0.54);
  hut.add(postBoxCap);
  g.add(hut);

  // --- DROP-OFF RECEIVING NET at (-11.5, 0, 20.50), north side of o_bot_2 ---
  const dropGrp = new THREE.Group();
  dropGrp.position.set(-11.5, 0, 20.50);

  const dPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.58), assets.stoneMat);
  dPlinth.position.y = 0.07;
  dropGrp.add(dPlinth);
  for (const sx of [-0.42, 0.42]) {
    const dp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.28, 0.11), assets.castIronMat);
    dp.position.set(sx, 0.72, 0);
    dp.castShadow = true;
    dropGrp.add(dp);
    const armOut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.62), assets.brassMat);
    armOut.position.set(sx, 0.88, 0.31);
    dropGrp.add(armOut);
  }
  const frontBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.055, 0.055), assets.brassMat);
  frontBar.position.set(0, 0.88, 0.60);
  dropGrp.add(frontBar);
  const rearBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.055, 0.055), assets.castIronMat);
  rearBar.position.set(0, 1.22, 0.02);
  dropGrp.add(rearBar);
  // Sloped receiving net mesh angled toward approaching east-to-west trains
  const netPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.72), netMat);
  netPlane.position.set(0, 1.03, 0.30);
  netPlane.rotation.x = -0.98;
  dropGrp.add(netPlane);

  const dropoffPouch = makePouch();
  dropoffPouch.position.set(0, 0.96, 0.28);
  dropoffPouch.rotation.z = Math.PI * 0.42;
  dropoffPouch.visible = false;
  dropGrp.add(dropoffPouch);

  const dLamp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), lampGlowMat);
  dLamp.position.set(0.42, 1.40, 0);
  dropGrp.add(dLamp);
  g.add(dropGrp);

  // Wooden Royal Mail sorting chest beside the receiving net
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.44), assets.timberLightMat);
  chest.position.set(-12.55, 0.21, 20.12);
  chest.castShadow = true;
  chest.receiveShadow = true;
  g.add(chest);
  const chestBand = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.08, 0.46), redMat);
  chestBand.position.set(-12.55, 0.32, 20.12);
  g.add(chestBand);

  return { group: g, pickupArm, pickupPouch, dropoffPouch };
}


