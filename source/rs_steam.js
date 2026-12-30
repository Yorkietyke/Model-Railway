// GWR steam locomotive & tender: 6000 King George V and tender_gwr
// with copper-capped chimney, B&O brass bell, outside steam pipes & individual coal blocks.

import { rsCore_makeCurvedRoof, rsCore_makeLoftedBoiler, rsCore_addSidePlaque, rsCore_addSplasher, rsCore_addBuffers, rsCore_addWheelset, rsCore_addSteamUnderframe, rsCore_addCoalPile, rsCore_addHandrail, rsCore_addSteamLamp } from './rs_core.js';

export function buildLocoGWR(g, v, L, W, assets, hooks) {
  const greenMat = assets.mats.gwrGreen;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.22, W * 0.88), assets.chassisMat);
  chassis.position.y = 0.48;
  chassis.castShadow = true;
  g.add(chassis);

  const footplate = new THREE.Mesh(new THREE.BoxGeometry(L * 0.98, 0.08, W + 0.08), assets.chassisMat);
  footplate.position.set(0, 0.63, 0);
  footplate.castShadow = true;
  g.add(footplate);

  // Indian-red valance + swept front drop plate & steps
  const valance = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.055, W + 0.095), assets.bufferBeamMat);
  valance.position.set(0, 0.65, 0);
  g.add(valance);
  const dropFront = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, W + 0.08), assets.chassisMat);
  dropFront.position.set(L * 0.44, 0.56, 0);
  g.add(dropFront);

  rsCore_addSteamUnderframe(g, v, L, assets, hooks);
  rsCore_addBuffers(g, L, W, assets, { frontRed: true, rearRed: false });

  // Signature brass B&O bell on the front bufferbeam of King George V!
  const bellMount = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.09), assets.chassisMat);
  bellMount.position.set(L * 0.505, 0.68, 0);
  g.add(bellMount);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.058, 0.11, 12), assets.brassMat);
  bell.position.set(L * 0.505, 0.77, 0);
  g.add(bell);

  // Tapered Swindon boiler + Belpaire firebox
  const boilerGeo = rsCore_makeLoftedBoiler([
    [0.01, -L * 0.22],
    [0.48, -L * 0.22],
    [0.47, -L * 0.06],
    [0.44, L * 0.14],
    [0.43, L * 0.24],
    [0.01, L * 0.24]
  ], 24);
  const boiler = new THREE.Mesh(boilerGeo, greenMat);
  boiler.position.set(0, 1.07, 0);
  boiler.castShadow = true;
  g.add(boiler);

  const firebox = new THREE.Mesh(new THREE.BoxGeometry(L * 0.17, 0.44, 0.86), greenMat);
  firebox.position.set(-L * 0.16, 1.12, 0);
  firebox.castShadow = true;
  g.add(firebox);
  for (const side of [-1, 1]) {
    for (const [wx, wy] of [[-0.19, 1.28], [-0.19, 1.02]]) {
      const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 6), assets.brassMat);
      plug.rotation.x = Math.PI / 2;
      plug.position.set(L * wx, wy, side * 0.468);
      g.add(plug);
    }
  }

  // Polished brass boiler bands
  for (const bx of [-0.04, 0.09, 0.20]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.462, 0.462, 0.036, 22), assets.brassMat);
    band.rotation.z = Math.PI / 2;
    band.position.set(L * bx, 1.07, 0);
    g.add(band);
  }

  // Smokebox + saddle + door + hinge straps + dart handles + 6000 plate
  const smokebox = new THREE.Mesh(new THREE.CylinderGeometry(0.445, 0.45, L * 0.22, 24), assets.smokeboxMat);
  smokebox.rotation.z = Math.PI / 2;
  smokebox.position.set(L * 0.35, 1.07, 0);
  smokebox.castShadow = true;
  g.add(smokebox);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(L * 0.19, 0.28, 0.62), assets.smokeboxMat);
  saddle.position.set(L * 0.34, 0.78, 0);
  g.add(saddle);

  const sbDoor = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), assets.smokeboxMat);
  sbDoor.rotation.z = -Math.PI / 2;
  sbDoor.position.set(L * 0.445, 1.07, 0);
  g.add(sbDoor);

  for (const hy of [1.20, 0.94]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.032, 0.54), assets.chassisMat);
    strap.position.set(L * 0.47, hy, 0.04);
    g.add(strap);
  }
  const dart = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.06, 8), assets.brassMat);
  dart.rotation.z = Math.PI / 2;
  dart.position.set(L * 0.48, 1.07, 0);
  g.add(dart);
  const sbPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.10), new THREE.MeshStandardMaterial({ map: assets.plates.num6000sb, roughness: 0.45 }));
  sbPlate.rotation.y = Math.PI / 2;
  sbPlate.position.set(L * 0.482, 1.32, 0);
  g.add(sbPlate);

  // Signature GWR copper-capped chimney
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.096, 0.32, 16), assets.smokeboxMat);
  chim.position.set(L * 0.36, 1.58, 0);
  chim.castShadow = true;
  g.add(chim);
  const copperCap = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.114, 0.095, 16), assets.copperMat);
  copperCap.position.set(L * 0.36, 1.74, 0);
  g.add(copperCap);

  // Signature polished brass safety-valve bonnet & brass dome
  const bonnet = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.15, 0.25, 16), assets.brassMat);
  bonnet.position.set(-L * 0.12, 1.55, 0);
  g.add(bonnet);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 10), assets.brassMat);
  dome.scale.set(1.15, 0.96, 0.85);
  dome.position.set(L * 0.04, 1.49, 0);
  g.add(dome);

  // Prominent curved outside steam pipes with bolted flanges
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(L * 0.36, 1.02, side * 0.38),
      new THREE.Vector3(L * 0.36, 0.80, side * 0.51),
      new THREE.Vector3(L * 0.30, 0.58, side * 0.51)
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.038, 8, false), assets.steelMat));
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.03, 10), assets.brassMat);
    flange.position.set(L * 0.30, 0.60, side * 0.51);
    g.add(flange);
  }

  // Brass-beaded wheel splashers & KING GEORGE V nameplates
  for (const sx of [L * 0.08, -L * 0.10, -L * 0.28]) {
    rsCore_addSplasher(g, sx, 0.63, 0.37, greenMat, assets.brassMat);
  }
  rsCore_addSidePlaque(g, L * 0.08, 0.78, 0.72, 0.13, assets.plates.gwrName, 0.542);

  // Brass handrails with knobs
  for (const side of [-1, 1]) {
    rsCore_addHandrail(g, -L * 0.20, 1.15, side * 0.495, L * 0.42, 1.15, side * 0.485, assets.brassMat, assets.brassMat, 6);
    rsCore_addHandrail(g, -L * 0.45, 1.06, side * 0.54, -L * 0.45, 0.68, side * 0.54, assets.brassMat, assets.brassMat, 2);
  }

  // Lined GWR cab, brass-beaded windows, roof hatch & brass 6000 plates
  const cabLen = L * 0.23;
  const cabX = -L * 0.36;
  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(cabLen, 0.90, W + 0.02), greenMat);
  cabBody.position.set(cabX, 1.09, 0);
  cabBody.castShadow = true;
  g.add(cabBody);

  const cabRoof = new THREE.Mesh(rsCore_makeCurvedRoof(cabLen + 0.16, W + 0.08, 0.16), assets.smokeboxMat);
  cabRoof.position.set(cabX, 1.54, 0);
  cabRoof.castShadow = true;
  g.add(cabRoof);
  const cabVent = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.26), assets.chassisMat);
  cabVent.position.set(cabX, 1.70, 0);
  g.add(cabVent);

  const cabWin = new THREE.Mesh(new THREE.BoxGeometry(cabLen * 0.52, 0.34, W + 0.036), assets.darkGlassMat);
  cabWin.position.set(cabX + 0.03, 1.28, 0);
  g.add(cabWin);
  for (const sz of [-0.30, 0.30]) {
    const specRing = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.014, 6, 12), assets.brassMat);
    specRing.rotation.y = Math.PI / 2;
    specRing.position.set(cabX + cabLen * 0.51, 1.32, sz);
    g.add(specRing);
  }

  rsCore_addSidePlaque(g, cabX, 0.82, 0.44, 0.20, assets.plates.gwrNum, W * 0.5 + 0.022);

  // Twin authentic white British Express oil headlamps
  rsCore_addSteamLamp(g, L * 0.488, 0.72, -0.34, assets, hooks, false);
  rsCore_addSteamLamp(g, L * 0.488, 0.72, 0.34, assets, hooks, true);
}

export function buildGwrTender(g, v, L, W, assets) {
  const greenMat = assets.mats.gwrGreen;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.22, W * 0.92), assets.chassisMat);
  chassis.position.y = 0.48;
  chassis.castShadow = true;
  g.add(chassis);

  for (const fx of [-L * 0.33, 0, L * 0.33]) {
    rsCore_addWheelset(g, fx, 0.24, true, 0x0d3d1e, assets);
    for (const side of [-1, 1]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.08), assets.chassisMat);
      box.position.set(fx, 0.46, side * 0.50);
      g.add(box);
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.065), assets.bogieMat);
      sp.position.set(fx, 0.56, side * 0.50);
      g.add(sp);
      const brake = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.042), assets.smokeboxMat);
      brake.position.set(fx + 0.24, 0.46, side * 0.44);
      g.add(brake);
    }
  }
  rsCore_addBuffers(g, L, W, assets, { frontRed: false, rearRed: true });

  const tShape = new THREE.Shape();
  tShape.moveTo(-W * 0.48, 0);
  tShape.lineTo(W * 0.48, 0);
  tShape.lineTo(W * 0.48, 0.54);
  tShape.lineTo(W * 0.54, 0.72);
  tShape.lineTo(-W * 0.54, 0.72);
  tShape.lineTo(-W * 0.48, 0.54);
  tShape.closePath();
  const tGeo = new THREE.ExtrudeGeometry(tShape, {
    depth: L * 0.93,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2
  });
  tGeo.translate(0, 0, -L * 0.465);
  tGeo.rotateY(Math.PI / 2);
  const tank = new THREE.Mesh(tGeo, greenMat);
  tank.position.y = 0.58;
  tank.castShadow = true;
  g.add(tank);

  for (const ly of [0.64, 1.24]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(L * 0.94, 0.03, W + 0.02), assets.brassMat);
    line.position.y = ly;
    g.add(line);
  }
  rsCore_addSidePlaque(g, 0, 0.92, L * 0.68, 0.28, assets.plates.gwrTender, W * 0.50, { transparent: true });

  // ** Individual faceted coal blocks (48 lumps!) **
  rsCore_addCoalPile(g, L * 0.08, 1.28, L * 0.60, W * 0.80, 0.29, assets, {
    count: 48,
    seed: 6000,
    dynamic: false
  });
  // Coal rails with vertical stanchions
  for (const side of [-1, 1]) {
    const cRail = new THREE.Mesh(new THREE.BoxGeometry(L * 0.64, 0.026, 0.024), assets.chassisMat);
    cRail.position.set(L * 0.08, 1.40, side * 0.43);
    g.add(cRail);
    for (let si = -2; si <= 2; si++) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.022), assets.chassisMat);
      post.position.set(L * 0.08 + si * (L * 0.14), 1.34, side * 0.43);
      g.add(post);
    }
  }
  // Front toolboxes
  for (const tz of [-0.28, 0.28]) {
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.22), assets.chassisMat);
    tb.position.set(L * 0.40, 1.34, tz);
    g.add(tb);
  }

  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 12), assets.smokeboxMat);
  hatch.position.set(-L * 0.34, 1.33, 0);
  g.add(hatch);
  for (const lz of [-0.12, 0.12]) {
    const stile = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.72, 0.022), assets.chassisMat);
    stile.position.set(-L * 0.49, 0.96, lz);
    g.add(stile);
  }
  for (let ry = 0.70; ry <= 1.24; ry += 0.11) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.24), assets.chassisMat);
    rung.position.set(-L * 0.49, ry, 0);
    g.add(rung);
  }

  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.09), assets.whiteLampMat);
  lamp.position.set(-L * 0.49, 0.84, 0.28);
  g.add(lamp);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), assets.tailLampMat);
  lens.position.set(-L * 0.535, 0.84, 0.28);
  lens.userData.rsDynamic = true;
  g.add(lens);
}

// =========================================================================
// 6229 DUCHESS OF HAMILTON (LMS Coronation Class Streamlined Pacific)
// Sculpted Stanier rounded semi-ellipsoidal bullet nose + 4 gold speed stripes
// =========================================================================

function lms_coronationProfileAt(x, L, W) {
  const xBreak = L * 0.27;
  const xFront = L * 0.495;
  const bottomY = 0.62;
  const cabTop = 1.44;
  const boilerTop = 1.49;

  if (x <= -L * 0.30) {
    return { halfW: W * 0.515, bottomY, shoulderY: 1.02, topY: cabTop };
  }
  if (x < -L * 0.23) {
    const ct = (x - (-L * 0.30)) / (L * 0.07);
    const blend = 0.5 - 0.5 * Math.cos(ct * Math.PI);
    const topY = cabTop + (boilerTop - cabTop) * blend;
    return { halfW: W * 0.515, bottomY, shoulderY: bottomY + (topY - bottomY) * 0.48, topY };
  }
  if (x <= xBreak) {
    return { halfW: W * 0.515, bottomY, shoulderY: 1.04, topY: boilerTop };
  }
  // Rounded semi-ellipsoidal Stanier bullet-dome nose
  const t = Math.min(1, Math.max(0, (x - xBreak) / (xFront - xBreak)));
  const topY = 0.66 + (boilerTop - 0.66) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 1.85)));
  const shoulderY = Math.max(bottomY + 0.03, bottomY + (topY - bottomY) * 0.46);
  const halfW = W * (0.515 - 0.145 * Math.pow(t, 2.0));
  return { halfW, bottomY, shoulderY, topY };
}

function lms_makeCoronationCasing(L, W) {
  const xRear = -L * 0.49;
  const xBreak = L * 0.27;
  const xFront = L * 0.495;

  const xs = [];
  for (let i = 0; i <= 3; i++) xs.push(xRear + (-L * 0.31 - xRear) * (i / 3));
  for (let i = 1; i <= 6; i++) xs.push(-L * 0.31 + (L * 0.09) * (i / 6));
  for (let i = 1; i <= 5; i++) xs.push(-L * 0.22 + (xBreak - (-L * 0.22)) * (i / 5));
  const noseSteps = 18;
  for (let i = 1; i <= noseSteps; i++) {
    // Cluster slightly more stations near the curved bullet tip
    const u = i / noseSteps;
    const t = Math.sin(u * Math.PI * 0.5);
    xs.push(xBreak + (xFront - xBreak) * t);
  }

  const sideSegs = 2;
  const roofSegs = 14;
  const ringCount = sideSegs * 2 + roofSegs + 1;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const p = lms_coronationProfileAt(x, L, W);
    const u = (x - xRear) / (xFront - xRear);
    const archH = Math.max(0.015, p.topY - p.shoulderY);

    for (let s = 0; s < sideSegs; s++) {
      const f = s / sideSegs;
      const y = p.bottomY + (p.shoulderY - p.bottomY) * f;
      positions.push(x, y, p.halfW);
      uvs.push(u, (y - p.bottomY) / 0.87);
    }
    for (let r = 0; r <= roofSegs; r++) {
      const ang = (r / roofSegs) * Math.PI;
      const z = Math.cos(ang) * p.halfW;
      const y = p.shoulderY + Math.sin(ang) * archH;
      positions.push(x, y, z);
      uvs.push(u, (y - p.bottomY) / 0.87);
    }
    for (let s = 1; s <= sideSegs; s++) {
      const f = 1 - s / sideSegs;
      const y = p.bottomY + (p.shoulderY - p.bottomY) * f;
      positions.push(x, y, -p.halfW);
      uvs.push(u, (y - p.bottomY) / 0.87);
    }
  }

  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < ringCount - 1; j++) {
      const a = i * ringCount + j;
      const b = (i + 1) * ringCount + j;
      const c = (i + 1) * ringCount + (j + 1);
      const d = i * ringCount + (j + 1);
      indices.push(a, b, c, a, c, d);
    }
  }
  for (let i = 0; i < xs.length - 1; i++) {
    const r0 = i * ringCount;
    const r1 = (i + 1) * ringCount;
    const l0 = i * ringCount + (ringCount - 1);
    const l1 = (i + 1) * ringCount + (ringCount - 1);
    indices.push(l0, l1, r1, l0, r1, r0);
  }

  const pRear = lms_coronationProfileAt(xRear, L, W);
  const rearCenterIdx = positions.length / 3;
  positions.push(xRear, pRear.bottomY, 0);
  uvs.push(0, 0);
  for (let j = 0; j < ringCount - 1; j++) indices.push(rearCenterIdx, j, j + 1);

  const pFront = lms_coronationProfileAt(xFront, L, W);
  const frontBase = (xs.length - 1) * ringCount;
  const frontCenterIdx = positions.length / 3;
  positions.push(xFront, pFront.bottomY, 0);
  uvs.push(1, 0);
  for (let j = 0; j < ringCount - 1; j++) indices.push(frontCenterIdx, frontBase + j + 1, frontBase + j);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildLocoLMS(g, v, L, W, assets, hooks) {
  const crimMat = assets.mats.lmsCrimson;
  const goldMat = assets.mats.lmsGold;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.22, W * 0.86), assets.chassisMat);
  chassis.position.y = 0.48;
  chassis.castShadow = true;
  g.add(chassis);

  rsCore_addSteamUnderframe(g, v, L, assets, hooks);
  rsCore_addBuffers(g, L, W, assets, { frontRed: true, rearRed: false });

  // Single continuous sculpted LMS Crimson Lake streamlined casing
  const casing = new THREE.Mesh(lms_makeCoronationCasing(L, W), crimMat);
  casing.castShadow = true;
  casing.receiveShadow = true;
  g.add(casing);

  // Four iconic parallel LMS Gold speed-stripes wrapping continuously around the rounded bullet nose
  const xRear = -L * 0.49;
  const xBreak = L * 0.27;
  const xFront = L * 0.495;
  const stripeYs = [0.67, 0.72, 0.77, 0.82];
  const noseOffset = 0.011;
  for (const sy of stripeYs) {
    const tApex = Math.min(0.999, Math.max(0.1, Math.pow(Math.max(0, 1 - Math.pow((sy - 0.66) / (1.49 - 0.66), 2)), 1 / 1.85)));
    const xApex = xBreak + (xFront - xBreak) * tApex;
    const pts = [];

    // Helper: compute point on exact casing surface pushed outward along horizontal normal
    const nosePoint = (x, side) => {
      const p = lms_coronationProfileAt(x, L, W);
      let zSurf;
      if (x >= xApex - 0.0001) {
        zSurf = 0;
      } else if (sy <= p.shoulderY) {
        zSurf = p.halfW;
      } else {
        const ratio = Math.min(1, (sy - p.shoulderY) / Math.max(0.01, p.topY - p.shoulderY));
        zSurf = p.halfW * Math.sqrt(Math.max(0, 1 - ratio * ratio));
      }
      const sideZ = zSurf / Math.max(0.001, p.halfW);
      const nx = x > xBreak ? Math.sqrt(Math.max(0, 1 - sideZ * sideZ)) : 0;
      const nz = side * sideZ;
      return new THREE.Vector3(x + nx * noseOffset, sy, side * zSurf + nz * noseOffset);
    };

    // Left side rear -> nose break
    const sideSteps = 6;
    for (let i = 0; i <= sideSteps; i++) {
      const x = xRear + (xBreak - xRear) * (i / sideSteps);
      pts.push(nosePoint(x, -1));
    }
    // Left nose break -> front apex (clustered near apex for crisp curve)
    const wrapSteps = 12;
    for (let i = 1; i <= wrapSteps; i++) {
      const t = tApex * Math.sin((i / wrapSteps) * Math.PI * 0.5);
      pts.push(nosePoint(xBreak + (xFront - xBreak) * t, -1));
    }
    // Front apex -> right nose break
    for (let i = wrapSteps - 1; i >= 0; i--) {
      const t = tApex * Math.sin((i / wrapSteps) * Math.PI * 0.5);
      pts.push(nosePoint(xBreak + (xFront - xBreak) * t, 1));
    }
    // Right nose break -> rear
    for (let i = sideSteps - 1; i >= 0; i--) {
      const x = xRear + (xBreak - xRear) * (i / sideSteps);
      pts.push(nosePoint(x, 1));
    }

    const curve = new THREE.CatmullRomCurve3(pts);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.011, 5, false), goldMat));
  }

  // Low semi-streamlined crimson chimney fairing + twin recessed exhaust bores
  const chimX = L * 0.25;
  const chimShape = new THREE.Shape();
  chimShape.moveTo(-0.18, 0);
  chimShape.quadraticCurveTo(-0.12, 0.085, 0.02, 0.085);
  chimShape.lineTo(0.11, 0.070);
  chimShape.quadraticCurveTo(0.16, 0.025, 0.17, -0.04);
  chimShape.lineTo(-0.20, -0.04);
  chimShape.closePath();
  const chimGeo = new THREE.ExtrudeGeometry(chimShape, {
    depth: 0.21,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 2,
    curveSegments: 12
  });
  chimGeo.translate(0, 0, -0.105);
  const chim = new THREE.Mesh(chimGeo, crimMat);
  chim.position.set(chimX, 1.445, 0);
  chim.castShadow = true;
  g.add(chim);
  for (const bxOff of [-0.052, 0.052]) {
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.026, 12), assets.sootMat);
    bore.position.set(chimX + bxOff, 1.535, 0);
    g.add(bore);
  }

  // Brass chime whistle mounted right behind chimney fairing
  const whistle = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.024, 0.095, 10), assets.brassMat);
  whistle.position.set(chimX - 0.24, 1.52, 0.0);
  g.add(whistle);

  // Brass boiler handrails & cab grab rails
  for (const side of [-1, 1]) {
    rsCore_addHandrail(g, -L * 0.26, 1.19, side * (W * 0.514), L * 0.24, 1.19, side * (W * 0.514), assets.brassMat, assets.brassMat, 7);
    rsCore_addHandrail(g, -L * 0.47, 1.06, side * (W * 0.532), -L * 0.47, 0.68, side * (W * 0.532), assets.brassMat, assets.brassMat, 2);
  }

  // Slim cab roof hatch
  const cabX = -L * 0.38;
  const cabHatch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.032, 0.26), assets.chassisMat);
  cabHatch.position.set(cabX, 1.455, 0);
  g.add(cabHatch);

  // Flush gold-framed twin cab side windows (main + quarter-light)
  for (const side of [-1, 1]) {
    const wz = side * (W * 0.518);
    for (const [wx, ww] of [[cabX + 0.10, 0.26], [cabX - 0.16, 0.14]]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.04, 0.26, 0.016), goldMat);
      frame.position.set(wx, 1.15, wz);
      g.add(frame);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.21, 0.022), assets.darkGlassMat);
      glass.position.set(wx, 1.15, wz);
      g.add(glass);
    }
  }

  // DUCHESS OF HAMILTON nameplate + gold 6229 cabside numerals + nose numberplate
  rsCore_addSidePlaque(g, L * 0.12, 1.03, 0.86, 0.135, assets.plates.duchessName, W * 0.522);
  rsCore_addSidePlaque(g, cabX, 0.94, 0.42, 0.19, assets.plates.duchessNum, W * 0.522, { transparent: true });

  const numX = L * 0.415;
  const eps = 0.01;
  const pA = lms_coronationProfileAt(numX - eps, L, W);
  const pB = lms_coronationProfileAt(numX + eps, L, W);
  const pN = lms_coronationProfileAt(numX, L, W);
  const dyDx = (pB.topY - pA.topY) / (2 * eps);
  const tilt = Math.atan(-dyDx);
  const nVec = new THREE.Vector3(-dyDx, 1, 0).normalize();
  const sbNumGeo = new THREE.PlaneGeometry(0.24, 0.088);
  sbNumGeo.rotateX(-Math.PI / 2);
  sbNumGeo.rotateY(Math.PI / 2);
  const sbNum = new THREE.Mesh(sbNumGeo, new THREE.MeshStandardMaterial({ map: assets.plates.num6229sb, roughness: 0.36 }));
  sbNum.rotation.z = -tilt;
  sbNum.position.set(numX, pN.topY, 0).addScaledVector(nVec, 0.018);
  g.add(sbNum);

  // Twin authentic white express oil headlamps on front bufferbeam (preserves headlight cones)
  rsCore_addSteamLamp(g, L * 0.495, 0.70, -0.34, assets, hooks, false);
  rsCore_addSteamLamp(g, L * 0.495, 0.70, 0.34, assets, hooks, true);
}

export function buildLmsTender(g, v, L, W, assets) {
  const crimMat = assets.mats.lmsCrimson;
  const goldMat = assets.mats.lmsGold;
  const hubCol = new THREE.Color(0x6e141c).convertSRGBToLinear().getHex();

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.22, W * 0.92), assets.chassisMat);
  chassis.position.y = 0.48;
  chassis.castShadow = true;
  g.add(chassis);

  // Authentic 3-axle (6-wheel) LMS Stanier 4,000-gallon streamlined tender
  const wheelR = 0.19;
  const axleY = 0.22 + wheelR;
  for (const fx of [-L * 0.33, 0, L * 0.33]) {
    rsCore_addWheelset(g, fx, wheelR, true, hubCol, assets, { tyreThick: 0.022, spokes: 8 });
    for (const side of [-1, 1]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.08), assets.chassisMat);
      box.position.set(fx, axleY, side * 0.50);
      g.add(box);
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.052, 0.065), assets.bogieMat);
      sp.position.set(fx, axleY + 0.10, side * 0.50);
      g.add(sp);
      const brake = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.042), assets.smokeboxMat);
      brake.position.set(fx + 0.20, axleY, side * 0.44);
      g.add(brake);
    }
  }
  rsCore_addBuffers(g, L, W, assets, { frontRed: false, rearRed: true });

  // Streamlined inward-curving LMS crimson body matching loco contour
  const tShape = new THREE.Shape();
  tShape.moveTo(-W * 0.515, 0);
  tShape.lineTo(W * 0.515, 0);
  tShape.lineTo(W * 0.515, 0.44);
  tShape.quadraticCurveTo(W * 0.515, 0.66, W * 0.40, 0.74);
  tShape.lineTo(-W * 0.40, 0.74);
  tShape.quadraticCurveTo(-W * 0.515, 0.66, -W * 0.515, 0.44);
  tShape.closePath();
  const tGeo = new THREE.ExtrudeGeometry(tShape, {
    depth: L * 0.94,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 10
  });
  tGeo.translate(0, 0, -L * 0.47);
  tGeo.rotateY(Math.PI / 2);
  const tank = new THREE.Mesh(tGeo, crimMat);
  tank.position.y = 0.58;
  tank.castShadow = true;
  tank.receiveShadow = true;
  g.add(tank);

  // Four parallel gold speed stripes outside ExtrudeGeometry bevel (W * 0.515 + 0.018)
  for (const sy of [0.67, 0.72, 0.77, 0.82]) {
    const sLine = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.020, W * 1.078), goldMat);
    sLine.position.y = sy;
    g.add(sLine);
  }

  // Gleaming gold LMS tender lettering
  rsCore_addSidePlaque(g, 0, 0.96, L * 0.64, 0.25, assets.plates.lmsTender, W * 0.541, { transparent: true });

  // 52 individual faceted coal blocks heaped above the enclosed bunker
  rsCore_addCoalPile(g, L * 0.09, 1.26, L * 0.62, W * 0.68, 0.28, assets, {
    count: 52,
    seed: 6229,
    dynamic: false
  });

  // Brass handbrake column & rear water filler dome
  const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), assets.brassMat);
  hb.position.set(L * 0.43, 1.34, 0.22);
  g.add(hb);
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.095, 12), assets.smokeboxMat);
  hatch.position.set(-L * 0.34, 1.34, 0);
  g.add(hatch);
  const lockBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.03), assets.steelMat);
  lockBar.position.set(-L * 0.34, 1.40, 0);
  g.add(lockBar);

  // Rear access ladder + red tail lamp
  for (const lz of [-0.12, 0.12]) {
    const stile = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.72, 0.022), assets.chassisMat);
    stile.position.set(-L * 0.495, 0.96, lz);
    g.add(stile);
  }
  for (let ry = 0.70; ry <= 1.24; ry += 0.11) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.24), assets.chassisMat);
    rung.position.set(-L * 0.495, ry, 0);
    g.add(rung);
  }
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.09), assets.whiteLampMat);
  lamp.position.set(-L * 0.495, 0.84, 0.30);
  g.add(lamp);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), assets.tailLampMat);
  lens.position.set(-L * 0.495 - 0.042, 0.84, 0.30);
  lens.userData.rsDynamic = true;
  g.add(lens);
}
