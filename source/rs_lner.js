// LNER locomotives & tenders: 4472 Flying Scotsman (A3), 4468 Mallard (A4),
// tender_a3 and tender_a4 — exhibition-grade OO-gauge detail with individual coal blocks.

import { rsCore_makeCurvedRoof, rsCore_makeLoftedBoiler, rsCore_addSidePlaque, rsCore_addSplasher, rsCore_addBuffers, rsCore_addWheelset, rsCore_addSteamUnderframe, rsCore_addCoalPile, rsCore_addHandrail, rsCore_addSteamLamp } from './rs_core.js';

export function buildLocoA3(g, v, L, W, assets, hooks) {
  const greenMat = assets.mats.a3Green;

  // Heavy frames, drop-front footplate & footsteps
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.22, W * 0.88), assets.chassisMat);
  chassis.position.y = 0.48;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  g.add(chassis);

  const footplate = new THREE.Mesh(new THREE.BoxGeometry(L * 0.98, 0.08, W + 0.08), assets.chassisMat);
  footplate.position.set(0, 0.63, 0);
  footplate.castShadow = true;
  g.add(footplate);

  // Apple-green valance strip + front drop plate & steps
  const valance = new THREE.Mesh(new THREE.BoxGeometry(L * 0.95, 0.055, W + 0.095), greenMat);
  valance.position.set(0, 0.65, 0);
  g.add(valance);
  const dropFront = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, W + 0.08), assets.chassisMat);
  dropFront.position.set(L * 0.44, 0.56, 0);
  g.add(dropFront);
  for (const side of [-1, 1]) {
    for (const sx of [L * 0.44, -L * 0.44]) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.12), assets.chassisMat);
      step.position.set(sx, 0.36, side * (W * 0.5 + 0.05));
      g.add(step);
    }
  }

  rsCore_addSteamUnderframe(g, v, L, assets, hooks);
  rsCore_addBuffers(g, L, W, assets, { frontRed: true, rearRed: false });

  // Lofted apple-green boiler tapering slightly toward smokebox
  const boilerGeo = rsCore_makeLoftedBoiler([
    [0.01, -L * 0.24],
    [0.455, -L * 0.24],
    [0.465, -L * 0.14],
    [0.458, L * 0.06],
    [0.448, L * 0.24],
    [0.01, L * 0.24]
  ], 24);
  const boiler = new THREE.Mesh(boilerGeo, greenMat);
  boiler.position.set(0, 1.07, 0);
  boiler.castShadow = true;
  g.add(boiler);

  // Brass & black-lined boiler bands
  for (const bx of [-0.16, -0.05, 0.06, 0.17]) {
    const blackBand = new THREE.Mesh(new THREE.CylinderGeometry(0.467, 0.467, 0.052, 22), assets.smokeboxMat);
    blackBand.rotation.z = Math.PI / 2;
    blackBand.position.set(L * bx, 1.07, 0);
    g.add(blackBand);
    const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.470, 0.470, 0.024, 22), assets.brassMat);
    goldBand.rotation.z = Math.PI / 2;
    goldBand.position.set(L * bx, 1.07, 0);
    g.add(goldBand);
  }
  // Firebox washout plugs
  for (const side of [-1, 1]) {
    for (const [wx, wy] of [[-0.19, 1.24], [-0.19, 0.96], [-0.13, 1.26]]) {
      const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 6), assets.brassMat);
      plug.rotation.x = Math.PI / 2;
      plug.position.set(L * wx, wy, side * 0.465);
      g.add(plug);
    }
  }

  // Sooty black smokebox + parabolic door + hinge straps + dart handles + 4472 numberplate
  const smokebox = new THREE.Mesh(new THREE.CylinderGeometry(0.455, 0.46, L * 0.23, 24), assets.smokeboxMat);
  smokebox.rotation.z = Math.PI / 2;
  smokebox.position.set(L * 0.355, 1.07, 0);
  smokebox.castShadow = true;
  g.add(smokebox);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(L * 0.20, 0.28, 0.62), assets.smokeboxMat);
  saddle.position.set(L * 0.34, 0.78, 0);
  g.add(saddle);

  const sbDoor = new THREE.Mesh(new THREE.SphereGeometry(0.39, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), assets.smokeboxMat);
  sbDoor.rotation.z = -Math.PI / 2;
  sbDoor.position.set(L * 0.455, 1.07, 0);
  g.add(sbDoor);

  // Raised door hinge straps
  for (const hy of [1.20, 0.94]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.032, 0.56), assets.chassisMat);
    strap.position.set(L * 0.478, hy, 0.05);
    g.add(strap);
  }
  // Crossed brass dart handles
  const dartHub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 8), assets.brassMat);
  dartHub.rotation.z = Math.PI / 2;
  dartHub.position.set(L * 0.49, 1.07, 0);
  g.add(dartHub);
  for (const ang of [0.35, -0.55]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.16, 0.022), assets.brassMat);
    arm.position.set(L * 0.498, 1.07, 0);
    arm.rotation.x = ang;
    g.add(arm);
  }
  // Smokebox 4472 numberplate
  const sbPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.10), new THREE.MeshStandardMaterial({ map: assets.plates.num4472sb, roughness: 0.45 }));
  sbPlate.rotation.y = Math.PI / 2;
  sbPlate.position.set(L * 0.49, 1.32, 0);
  g.add(sbPlate);

  // Flared double-lip chimney
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.095, 0.34, 16), assets.smokeboxMat);
  chim.position.set(L * 0.365, 1.60, 0);
  chim.castShadow = true;
  g.add(chim);
  const chimLip = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.020, 6, 16), assets.smokeboxMat);
  chimLip.rotation.x = Math.PI / 2;
  chimLip.position.set(L * 0.365, 1.76, 0);
  g.add(chimLip);

  // Banjo dome & twin Ross pop safety valves on brass base
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10), greenMat);
  dome.scale.set(1.25, 0.92, 0.85);
  dome.position.set(L * 0.05, 1.50, 0);
  g.add(dome);
  const svBase = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.18), assets.brassMat);
  svBase.position.set(-L * 0.13, 1.50, 0);
  g.add(svBase);
  for (const vz of [-0.048, 0.048]) {
    const sv = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.14, 8), assets.brassMat);
    sv.position.set(-L * 0.13, 1.57, vz);
    g.add(sv);
  }
  // Brass chime whistle
  const whistle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.15, 8), assets.brassMat);
  whistle.position.set(-L * 0.22, 1.56, 0.12);
  g.add(whistle);

  // Handrails with turned knobs along both sides & smokebox front
  for (const side of [-1, 1]) {
    rsCore_addHandrail(g, -L * 0.22, 1.15, side * 0.49, L * 0.43, 1.15, side * 0.485, assets.brassMat, assets.brassMat, 6);
    rsCore_addHandrail(g, -L * 0.46, 1.08, side * 0.54, -L * 0.46, 0.68, side * 0.54, assets.brassMat, assets.brassMat, 2);
  }
  rsCore_addHandrail(g, L * 0.475, 1.42, -0.22, L * 0.475, 1.42, 0.22, assets.brassMat, assets.brassMat, 3);

  // Curved driving wheel splashers with flush brass beading & FLYING SCOTSMAN nameplates
  for (const sx of [L * 0.09, -L * 0.08, -L * 0.25]) {
    rsCore_addSplasher(g, sx, 0.63, 0.37, greenMat, assets.brassMat);
  }
  rsCore_addSidePlaque(g, L * 0.09, 0.78, 0.72, 0.13, assets.plates.scotsmanName, 0.542);

  // Lined cab with brass-rimmed front spectacles, side window frames, rain strips & roof vent hatch
  const cabLen = L * 0.24;
  const cabX = -L * 0.36;
  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(cabLen, 0.90, W + 0.02), greenMat);
  cabBody.position.set(cabX, 1.09, 0);
  cabBody.castShadow = true;
  g.add(cabBody);

  const cabRoof = new THREE.Mesh(rsCore_makeCurvedRoof(cabLen + 0.16, W + 0.09, 0.17), assets.smokeboxMat);
  cabRoof.position.set(cabX, 1.54, 0);
  cabRoof.castShadow = true;
  g.add(cabRoof);

  // Roof rain strips & sliding vent hatch
  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(cabLen + 0.12, 0.022, 0.022), assets.chassisMat);
    strip.position.set(cabX, 1.59, side * 0.52);
    g.add(strip);
  }
  const cabVent = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.28), assets.chassisMat);
  cabVent.position.set(cabX, 1.71, 0);
  g.add(cabVent);

  // Cab side windows & front brass spectacles
  const cabWin = new THREE.Mesh(new THREE.BoxGeometry(cabLen * 0.54, 0.34, W + 0.036), assets.darkGlassMat);
  cabWin.position.set(cabX + 0.04, 1.28, 0);
  g.add(cabWin);
  for (const sz of [-0.30, 0.30]) {
    const specRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.015, 6, 12), assets.brassMat);
    specRing.rotation.y = Math.PI / 2;
    specRing.position.set(cabX + cabLen * 0.51, 1.32, sz);
    g.add(specRing);
    const specGlass = new THREE.Mesh(new THREE.CircleGeometry(0.075, 10), assets.darkGlassMat);
    specGlass.rotation.y = Math.PI / 2;
    specGlass.position.set(cabX + cabLen * 0.512, 1.32, sz);
    g.add(specGlass);
  }

  const cabLining = new THREE.Mesh(new THREE.BoxGeometry(cabLen + 0.015, 0.045, W + 0.032), assets.brassMat);
  cabLining.position.set(cabX, 0.92, 0);
  g.add(cabLining);

  rsCore_addSidePlaque(g, cabX, 0.80, 0.44, 0.20, assets.plates.scotsmanNum, W * 0.5 + 0.022);

  // Twin authentic white British Express oil headlamps on front bufferbeam
  rsCore_addSteamLamp(g, L * 0.49, 0.72, -0.34, assets, hooks, false);
  rsCore_addSteamLamp(g, L * 0.49, 0.72, 0.34, assets, hooks, true);
}

// Evaluate Mallard's streamlined Bugatti casing profile at longitudinal X position.
function lner_a4ProfileAt(x, L, W) {
  const xBreak = L * 0.28;
  const xFront = L * 0.495;
  const bottomY = 0.62;
  const cabTop = 1.43;
  const boilerTop = 1.48;

  // Cab roof gently steps up to boiler crown between -0.30L and -0.23L
  if (x <= -L * 0.30) {
    return { halfW: W * 0.515, bottomY, shoulderY: 1.01, topY: cabTop };
  }
  if (x < -L * 0.23) {
    const ct = (x - (-L * 0.30)) / (L * 0.07);
    const blend = 0.5 - 0.5 * Math.cos(ct * Math.PI);
    const topY = cabTop + (boilerTop - cabTop) * blend;
    return { halfW: W * 0.515, bottomY, shoulderY: bottomY + (topY - bottomY) * 0.48, topY };
  }
  if (x <= xBreak) {
    return { halfW: W * 0.515, bottomY, shoulderY: 1.03, topY: boilerTop };
  }
  const t = Math.min(1, Math.max(0, (x - xBreak) / (xFront - xBreak)));
  const topY = boilerTop - 0.80 * Math.pow(t, 1.32);
  const shoulderY = Math.max(bottomY + 0.03, bottomY + (topY - bottomY) * 0.44);
  let halfW = W * 0.515;
  if (t > 0.65) {
    const wt = (t - 0.65) / 0.35;
    halfW = W * (0.515 - 0.115 * wt * wt);
  }
  return { halfW, bottomY, shoulderY, topY };
}

// Continuous smooth lofted BufferGeometry for LNER A4 streamlined casing & valances.
// Guaranteed outward triangle winding with position, normal, and uv attributes.
function lner_makeA4StreamlinedCasing(L, W) {
  const xRear = -L * 0.49;
  const xBreak = L * 0.28;
  const xFront = L * 0.495;

  const xs = [];
  // Rear cab section
  for (let i = 0; i <= 3; i++) {
    xs.push(xRear + (-L * 0.31 - xRear) * (i / 3));
  }
  // Cab-to-boiler transition curve
  for (let i = 1; i <= 6; i++) {
    xs.push(-L * 0.31 + (L * 0.09) * (i / 6));
  }
  // Level boiler section up to xBreak
  for (let i = 1; i <= 5; i++) {
    xs.push(-L * 0.22 + (xBreak - (-L * 0.22)) * (i / 5));
  }
  // Steep Bugatti wedge nose (dense stations for crisp specular reflections)
  const noseSteps = 16;
  for (let i = 1; i <= noseSteps; i++) {
    xs.push(xBreak + (xFront - xBreak) * (i / noseSteps));
  }

  const sideSegs = 2;
  const roofSegs = 14;
  const ringCount = sideSegs * 2 + roofSegs + 1;

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const p = lner_a4ProfileAt(x, L, W);
    const u = (x - xRear) / (xFront - xRear);
    const archH = Math.max(0.015, p.topY - p.shoulderY);

    // Right side (+Z): bottom -> shoulder
    for (let s = 0; s < sideSegs; s++) {
      const f = s / sideSegs;
      const y = p.bottomY + (p.shoulderY - p.bottomY) * f;
      positions.push(x, y, p.halfW);
      uvs.push(u, (y - p.bottomY) / 0.86);
    }
    // Arched roof/casing crown: right shoulder (+Z) -> top -> left shoulder (-Z)
    for (let r = 0; r <= roofSegs; r++) {
      const ang = (r / roofSegs) * Math.PI; // 0 (+Z) -> PI/2 (top) -> PI (-Z)
      const z = Math.cos(ang) * p.halfW;
      const y = p.shoulderY + Math.sin(ang) * archH;
      positions.push(x, y, z);
      uvs.push(u, (y - p.bottomY) / 0.86);
    }
    // Left side (-Z): shoulder -> bottom
    for (let s = 1; s <= sideSegs; s++) {
      const f = 1 - s / sideSegs;
      const y = p.bottomY + (p.shoulderY - p.bottomY) * f;
      positions.push(x, y, -p.halfW);
      uvs.push(u, (y - p.bottomY) / 0.86);
    }
  }

  // Side & roof quads — outward winding (+X x +Y = +Z, +X x -Z = +Y, +X x -Y = -Z)
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < ringCount - 1; j++) {
      const a = i * ringCount + j;
      const b = (i + 1) * ringCount + j;
      const c = (i + 1) * ringCount + (j + 1);
      const d = i * ringCount + (j + 1);
      indices.push(a, b, c, a, c, d);
    }
  }

  // Underside close strip between left/right bottom hems (keeps bottom solid when viewed low)
  for (let i = 0; i < xs.length - 1; i++) {
    const r0 = i * ringCount;
    const r1 = (i + 1) * ringCount;
    const l0 = i * ringCount + (ringCount - 1);
    const l1 = (i + 1) * ringCount + (ringCount - 1);
    indices.push(l0, l1, r1, l0, r1, r0);
  }

  // Rear cab end cap (normal -X)
  const pRear = lner_a4ProfileAt(xRear, L, W);
  const rearCenterIdx = positions.length / 3;
  positions.push(xRear, pRear.bottomY, 0);
  uvs.push(0, 0);
  for (let j = 0; j < ringCount - 1; j++) {
    indices.push(rearCenterIdx, j, j + 1);
  }

  // Front nose tip cap (normal +X)
  const pFront = lner_a4ProfileAt(xFront, L, W);
  const frontBase = (xs.length - 1) * ringCount;
  const frontCenterIdx = positions.length / 3;
  positions.push(xFront, pFront.bottomY, 0);
  uvs.push(1, 0);
  for (let j = 0; j < ringCount - 1; j++) {
    indices.push(frontCenterIdx, frontBase + j + 1, frontBase + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildLocoA4(g, v, L, W, assets, hooks) {
  const blueMat = assets.mats.a4Blue;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.22, W * 0.86), assets.chassisMat);
  chassis.position.y = 0.48;
  chassis.castShadow = true;
  g.add(chassis);

  rsCore_addSteamUnderframe(g, v, L, assets, hooks);
  rsCore_addBuffers(g, L, W, assets, { frontRed: true, rearRed: false });

  // Single continuous smooth Garter Blue Bugatti-style streamlined casing & valances
  const casingGeo = lner_makeA4StreamlinedCasing(L, W);
  const casing = new THREE.Mesh(casingGeo, blueMat);
  casing.castShadow = true;
  casing.receiveShadow = true;
  g.add(casing);

  // Continuous stainless-steel lower valance beading following the exact tapering nose curve
  const xRear = -L * 0.49;
  const xFront = L * 0.495;
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const x = xRear + (xFront - xRear) * (i / 16);
      const p = lner_a4ProfileAt(x, L, W);
      pts.push(new THREE.Vector3(x, 0.625, side * (p.halfW + 0.008)));
    }
    const beadCurve = new THREE.CatmullRomCurve3(pts);
    const bead = new THREE.Mesh(new THREE.TubeGeometry(beadCurve, 22, 0.015, 6, false), assets.silverTrimMat);
    g.add(bead);
  }
  // Wrap-around stainless-steel front apron trim strip
  const pNoseTip = lner_a4ProfileAt(xFront, L, W);
  const apronTrim = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.028, pNoseTip.halfW * 2.02), assets.silverTrimMat);
  apronTrim.position.set(xFront + 0.004, 0.628, 0);
  g.add(apronTrim);

  // Flush stainless-steel pin-stripe cleanly along lower body below 4468 & speed record plaque
  for (const side of [-1, 1]) {
    const waist = new THREE.Mesh(new THREE.BoxGeometry(L * 0.74, 0.015, 0.016), assets.silverTrimMat);
    waist.position.set(-L * 0.115, 0.725, side * (W * 0.517));
    g.add(waist);
  }

  // Exact tangent angle of the steep lofted wedge nose at smokebox door center (x = L * 0.408)
  const sbX = L * 0.408;
  const eps = 0.01;
  const pA = lner_a4ProfileAt(sbX - eps, L, W);
  const pB = lner_a4ProfileAt(sbX + eps, L, W);
  const sbMid = lner_a4ProfileAt(sbX, L, W);
  const slopeDyDx = (pB.topY - pA.topY) / (2 * eps); // negative
  const slopeNormalTilt = Math.atan(-slopeDyDx); // positive angle from +Y toward +X
  const sbNorm = new THREE.Vector3(-slopeDyDx, 1, 0).normalize();

  // Recessed Garter Blue smokebox door matching unified nose livery with dark seam ring
  const doorDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.026, 24), blueMat);
  doorDisk.rotation.z = -slopeNormalTilt;
  doorDisk.position.set(sbX, sbMid.topY - 0.012, 0).addScaledVector(sbNorm, 0.006);
  g.add(doorDisk);
  const doorSeamGeo = new THREE.TorusGeometry(0.220, 0.009, 6, 24);
  doorSeamGeo.rotateX(Math.PI / 2); // now lies flat in X-Z plane with normal +Y
  const doorSeam = new THREE.Mesh(doorSeamGeo, assets.sootMat);
  doorSeam.rotation.z = -slopeNormalTilt;
  doorSeam.position.set(sbX, sbMid.topY - 0.008, 0).addScaledVector(sbNorm, 0.015);
  g.add(doorSeam);
  const dart = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.044, 8), assets.silverTrimMat);
  dart.rotation.z = -slopeNormalTilt;
  dart.position.set(sbX, sbMid.topY - 0.006, 0).addScaledVector(sbNorm, 0.025);
  g.add(dart);
  // Crossed stainless-steel dart handles on smokebox door
  const dGrp = new THREE.Group();
  dGrp.position.set(sbX, sbMid.topY - 0.006, 0).addScaledVector(sbNorm, 0.036);
  dGrp.rotation.z = -slopeNormalTilt;
  for (const ang of [0.35, -0.55]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.013, 0.12), assets.silverTrimMat);
    arm.rotation.y = ang;
    dGrp.add(arm);
  }
  g.add(dGrp);

  // Smokebox front 4468 numberplate flush on upper nose slope cleanly above seam ring
  const numX = L * 0.342;
  const pNumA = lner_a4ProfileAt(numX - eps, L, W);
  const pNumB = lner_a4ProfileAt(numX + eps, L, W);
  const pNum = lner_a4ProfileAt(numX, L, W);
  const numDyDx = (pNumB.topY - pNumA.topY) / (2 * eps);
  const numTilt = Math.atan(-numDyDx);
  const numNorm = new THREE.Vector3(-numDyDx, 1, 0).normalize();
  const sbNumGeo = new THREE.PlaneGeometry(0.22, 0.082);
  sbNumGeo.rotateX(-Math.PI / 2); // face +Y in local space
  sbNumGeo.rotateY(Math.PI / 2);  // read upright facing +X
  const sbNum = new THREE.Mesh(sbNumGeo, new THREE.MeshStandardMaterial({ map: assets.plates.num4468sb, roughness: 0.42 }));
  sbNum.rotation.z = -numTilt;
  sbNum.position.set(numX, pNum.topY, 0).addScaledVector(numNorm, 0.018);
  g.add(sbNum);

  // Low sleek faired Garter Blue Kylchap double chimney flush with forward boiler crown
  const chimX = L * 0.245;
  const chimShape = new THREE.Shape();
  chimShape.moveTo(-0.19, 0);
  chimShape.quadraticCurveTo(-0.13, 0.082, 0.02, 0.082);
  chimShape.lineTo(0.11, 0.068);
  chimShape.quadraticCurveTo(0.16, 0.024, 0.17, -0.04);
  chimShape.lineTo(-0.21, -0.04);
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
  const chim = new THREE.Mesh(chimGeo, blueMat);
  chim.position.set(chimX, 1.435, 0);
  chim.castShadow = true;
  g.add(chim);
  // Twin recessed dark Kylchap blastpipe bores
  for (const bxOff of [-0.056, 0.058]) {
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.048, 0.026, 12), assets.sootMat);
    bore.position.set(chimX + bxOff, 1.522, 0);
    g.add(bore);
  }

  // Signature forward-mounted brass Crosby chime whistle right ahead of chimney fairing
  const whX = L * 0.305;
  const pWh = lner_a4ProfileAt(whX, L, W);
  const whistle = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.024, 0.095, 10), assets.brassMat);
  whistle.position.set(whX, pWh.topY + 0.035, 0);
  g.add(whistle);

  // Flush stainless-steel handrails with turned knobs along streamlined boiler sides & cab entry
  for (const side of [-1, 1]) {
    rsCore_addHandrail(g, -L * 0.26, 1.18, side * (W * 0.512), L * 0.24, 1.18, side * (W * 0.512), assets.silverTrimMat, assets.silverTrimMat, 7);
    rsCore_addHandrail(g, -L * 0.47, 1.05, side * (W * 0.53), -L * 0.47, 0.68, side * (W * 0.53), assets.silverTrimMat, assets.silverTrimMat, 2);
  }

  // Flush cab roof ventilator hatch resting on stepped-down 1.43 cab roof
  const cabX = -L * 0.38;
  const cabHatch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.032, 0.26), assets.chassisMat);
  cabHatch.position.set(cabX, 1.445, 0);
  g.add(cabHatch);

  // Twin flush streamlined cab side windows (main + quarter-light) with silver frames
  for (const side of [-1, 1]) {
    const wz = side * (W * 0.518);
    for (const [wx, ww] of [[cabX + 0.10, 0.26], [cabX - 0.16, 0.14]]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.04, 0.26, 0.016), assets.silverTrimMat);
      frame.position.set(wx, 1.13, wz);
      g.add(frame);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.21, 0.022), assets.darkGlassMat);
      glass.position.set(wx, 1.13, wz);
      g.add(glass);
    }
  }

  // MALLARD nameplate + World Speed Record 126 MPH plaque + stainless-steel 4468 cabside numerals
  rsCore_addSidePlaque(g, L * 0.13, 0.99, 0.72, 0.135, assets.plates.mallardName, W * 0.522);
  rsCore_addSidePlaque(g, L * 0.13, 0.88, 0.52, 0.072, assets.plates.mallardRecord, W * 0.523);
  rsCore_addSidePlaque(g, cabX, 0.84, 0.44, 0.20, assets.plates.mallardNum, W * 0.522, { transparent: true });

  // Twin authentic white British Express oil headlamps on front bufferbeam
  rsCore_addSteamLamp(g, L * 0.495, 0.70, -0.34, assets, hooks, false);
  rsCore_addSteamLamp(g, L * 0.495, 0.70, 0.34, assets, hooks, true);
}

export function buildLnerTender(g, v, L, W, assets) {
  const isA4 = v.kind === 'tender_a4';
  const bodyMat = isA4 ? assets.mats.a4Blue : assets.mats.a3Green;
  const hubCol = isA4 ? new THREE.Color(0x961c1a).convertSRGBToLinear().getHex() : 0x2d7a1e;
  const plateTex = isA4 ? assets.plates.lnerTenderA4 : assets.plates.lnerTenderA3;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.22, W * 0.92), assets.chassisMat);
  chassis.position.y = 0.48;
  chassis.castShadow = true;
  g.add(chassis);

  // Authentic 4-axle (8-wheel) rigid A4 tender vs. 3-axle A3 tender
  const axleXs = isA4 ? [-L * 0.36, -L * 0.12, L * 0.12, L * 0.36] : [-L * 0.33, 0, L * 0.33];
  const wheelR = isA4 ? 0.175 : 0.24;
  const axleY = 0.22 + wheelR;
  const wheelOpts = isA4 ? { tyreThick: 0.022, spokes: 8 } : {};

  for (const fx of axleXs) {
    rsCore_addWheelset(g, fx, wheelR, true, hubCol, assets, wheelOpts);
    for (const side of [-1, 1]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.08), assets.chassisMat);
      box.position.set(fx, axleY, side * 0.50);
      g.add(box);
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.065), assets.bogieMat);
      sp.position.set(fx, axleY + 0.10, side * 0.50);
      g.add(sp);
      const brake = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.042), assets.smokeboxMat);
      brake.position.set(fx + (isA4 ? 0.18 : 0.24), axleY, side * 0.44);
      g.add(brake);
    }
  }
  rsCore_addBuffers(g, L, W, assets, { frontRed: false, rearRed: true });

  // Tender tank body: streamlined inward-curving A4 profile vs. flared A3 tank
  const tShape = new THREE.Shape();
  if (isA4) {
    tShape.moveTo(-W * 0.515, 0);
    tShape.lineTo(W * 0.515, 0);
    tShape.lineTo(W * 0.515, 0.44);
    tShape.quadraticCurveTo(W * 0.515, 0.66, W * 0.40, 0.74);
    tShape.lineTo(-W * 0.40, 0.74);
    tShape.quadraticCurveTo(-W * 0.515, 0.66, -W * 0.515, 0.44);
    tShape.closePath();
  } else {
    tShape.moveTo(-W * 0.48, 0);
    tShape.lineTo(W * 0.48, 0);
    tShape.lineTo(W * 0.48, 0.54);
    tShape.lineTo(W * 0.545, 0.72);
    tShape.lineTo(-W * 0.545, 0.72);
    tShape.lineTo(-W * 0.48, 0.54);
    tShape.closePath();
  }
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
  const tank = new THREE.Mesh(tGeo, bodyMat);
  tank.position.y = 0.58;
  tank.castShadow = true;
  tank.receiveShadow = true;
  g.add(tank);

  // Stainless-steel (A4) or gold (A3) lining strips
  // Note: ExtrudeGeometry bevelSize: 0.018 pushes outer side faces out to W * 0.515 + 0.018 = 0.559!
  const liningMat = isA4 ? assets.silverTrimMat : assets.brassMat;
  if (isA4) {
    const lowerBead = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.028, W * 1.078), liningMat);
    lowerBead.position.y = 0.58;
    g.add(lowerBead);
    const midBead = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.020, W * 1.074), liningMat);
    midBead.position.y = 1.02;
    g.add(midBead);
  } else {
    for (const ly of [0.64, 1.24]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(L * 0.94, 0.032, W + 0.02), liningMat);
      line.position.y = ly;
      g.add(line);
    }
  }
  rsCore_addSidePlaque(g, 0, isA4 ? 0.83 : 0.85, L * 0.68, 0.28, plateTex, isA4 ? W * 0.541 : W * 0.50, { transparent: true });

  // ** Individual faceted coal blocks (52 lumps heaped naturally above the bunker!) **
  rsCore_addCoalPile(g, L * 0.09, isA4 ? 1.26 : 1.28, L * 0.62, isA4 ? W * 0.68 : W * 0.80, 0.28, assets, {
    count: 52,
    seed: isA4 ? 4468 : 4472,
    dynamic: false
  });

  // External coal guard rails (A3 only; A4 streamlined coaming encloses the bunker)
  if (!isA4) {
    for (const side of [-1, 1]) {
      const cRail = new THREE.Mesh(new THREE.BoxGeometry(L * 0.66, 0.026, 0.024), assets.chassisMat);
      cRail.position.set(L * 0.09, 1.40, side * 0.44);
      g.add(cRail);
      for (let si = -2; si <= 2; si++) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.022), assets.chassisMat);
        post.position.set(L * 0.09 + si * (L * 0.15), 1.34, side * 0.44);
        g.add(post);
      }
    }
  }

  // Front handbrake column
  const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), assets.brassMat);
  hb.position.set(L * 0.43, isA4 ? 1.34 : 1.36, 0.22);
  g.add(hb);

  // Hinged water filler dome & locking bar
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.095, 12), assets.smokeboxMat);
  hatch.position.set(-L * 0.34, isA4 ? 1.34 : 1.33, 0);
  g.add(hatch);
  const lockBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.03), assets.steelMat);
  lockBar.position.set(-L * 0.34, isA4 ? 1.40 : 1.39, 0);
  g.add(lockBar);

  // Rear access ladder with individual rungs + lamp iron + red tail lamp
  // (No rear corridor gangway bellows — matches NRM York Mallard's non-corridor tender 5642/5670)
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
  lens.position.set(-L * 0.54, 0.84, 0.30);
  lens.userData.rsDynamic = true;
  g.add(lens);
}
