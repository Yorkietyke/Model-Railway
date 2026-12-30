// BR Class 47 Diesel (47401): rounded cantrail body, yellow wrap-around cabs,
// split windscreens with wipers, 1A01 headcodes, visible cooling fans, horns & MU jumpers.

import { rsCore_addSidePlaque, rsCore_addBuffers, rsCore_addBogie, rsCore_addHeadlamp, rsCore_addHandrail } from './rs_core.js';

function rsD47_makeBodyGeo(length, width, height) {
  const hw = width * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(hw, 0);
  s.lineTo(hw, height * 0.72);
  s.quadraticCurveTo(hw, height * 0.94, hw * 0.62, height);
  s.quadraticCurveTo(0, height + 0.10, -hw * 0.62, height);
  s.quadraticCurveTo(-hw, height * 0.94, -hw, height * 0.72);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false, curveSegments: 8 });
  geo.translate(0, 0, -length * 0.5);
  geo.rotateY(Math.PI / 2);
  return geo;
}

export function buildLoco47(g, v, L, W, assets, hooks) {
  const blueMat = assets.mats.brBlue47;
  const yellowMat = assets.mats.yellowEnd;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.20, W * 0.92), assets.chassisMat);
  chassis.position.y = 0.48;
  chassis.castShadow = true;
  g.add(chassis);

  // Underframe fuel & battery tanks
  const tanks = new THREE.Mesh(new THREE.BoxGeometry(L * 0.30, 0.24, W * 0.80), assets.bogieMat);
  tanks.position.y = 0.36;
  g.add(tanks);

  rsCore_addBogie(g, -L * 0.31, L * 0.20, 0.21, assets, { hubColor: 0x202326, isLoco: true });
  rsCore_addBogie(g, L * 0.31, L * 0.20, 0.21, assets, { hubColor: 0x202326, isLoco: true });
  rsCore_addBuffers(g, L, W, assets, { frontRed: true, rearRed: true });

  const mainBody = new THREE.Mesh(rsD47_makeBodyGeo(L * 0.82, W, 1.02), blueMat);
  mainBody.position.y = 0.58;
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  g.add(mainBody);

  // Roof centre band + visible radiator cooling fan grilles + exhaust port
  const roofStrip = new THREE.Mesh(new THREE.BoxGeometry(L * 0.84, 0.08, W * 0.72), assets.roofGreyMat);
  roofStrip.position.y = 1.63;
  g.add(roofStrip);

  const fanMat = new THREE.MeshStandardMaterial({ map: assets.plates.fanGrilleTex, roughness: 0.55, metalness: 0.35 });
  for (const fx of [-L * 0.21, L * 0.21]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.035, 16), assets.smokeboxMat);
    ring.position.set(fx, 1.68, 0);
    g.add(ring);
    const fan = new THREE.Mesh(new THREE.CircleGeometry(0.21, 16), fanMat);
    fan.rotation.x = -Math.PI / 2;
    fan.position.set(fx, 1.70, 0);
    g.add(fan);
  }
  const exhaust = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.075, 0.24), assets.sootMat);
  exhaust.position.set(-L * 0.06, 1.69, 0);
  g.add(exhaust);

  // Bodyside slatted louvres, BR double arrows, 47401 numbers & NORTH EASTERN nameplates
  rsCore_addSidePlaque(g, 0, 1.18, L * 0.40, 0.26, assets.plates.louvreDark, W * 0.5 + 0.008);
  rsCore_addSidePlaque(g, -L * 0.24, 0.96, 0.52, 0.26, assets.plates.c47Arrow, W * 0.5 + 0.012, { transparent: true });
  rsCore_addSidePlaque(g, L * 0.24, 0.96, 0.52, 0.22, assets.plates.c47Num, W * 0.5 + 0.012, { transparent: true });
  rsCore_addSidePlaque(g, 0, 0.84, 0.72, 0.12, assets.plates.c47Name, W * 0.5 + 0.016);

  // Full yellow wrap-around cabs at both ends
  const hcMat = new THREE.MeshBasicMaterial({ map: assets.plates.c47Headcode });
  for (const sx of [-1, 1]) {
    const cab = new THREE.Mesh(rsD47_makeBodyGeo(L * 0.10, W + 0.01, 1.02), yellowMat);
    cab.position.set(sx * (L * 0.445), 0.58, 0);
    cab.castShadow = true;
    g.add(cab);

    // Split windscreens with dark rubber surrounds & windscreen wipers
    for (const wz of [-0.21, 0.21]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.31, 0.35), assets.chassisMat);
      frame.position.set(sx * (L * 0.486), 1.32, wz);
      g.add(frame);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.26, 0.30), assets.darkGlassMat);
      pane.position.set(sx * (L * 0.490), 1.32, wz);
      g.add(pane);
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.19, 0.012), assets.chassisMat);
      wiper.position.set(sx * (L * 0.518), 1.29, wz + 0.04);
      wiper.rotation.x = sx * 0.22;
      g.add(wiper);
    }

    // Cab side windows with silver frames
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, W + 0.028), assets.darkGlassMat);
    sideWin.position.set(sx * (L * 0.42), 1.32, 0);
    g.add(sideWin);

    // Illuminated 1A01 headcode box
    const hcFrame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.17, 0.42), assets.chassisMat);
    hcFrame.position.set(sx * (L * 0.492), 0.99, 0);
    g.add(hcFrame);
    const hc = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.135), hcMat);
    hc.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    hc.position.set(sx * (L * 0.514), 0.99, 0);
    g.add(hc);

    // Lower marker/tail light cluster
    for (const lz of [-0.30, 0.30]) {
      const mRing = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.09), assets.chassisMat);
      mRing.position.set(sx * (L * 0.492), 0.76, lz);
      g.add(mRing);
      const ml = new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 7), sx > 0 ? assets.markerWhiteMat : assets.tailLampMat);
      ml.position.set(sx * (L * 0.514), 0.76, lz);
      ml.userData.rsDynamic = true;
      g.add(ml);
    }

    // MU jumper cable on bufferbeam
    const mu = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.20, 6), assets.gangwayMat);
    mu.position.set(sx * (L * 0.515), 0.58, -sx * 0.26);
    mu.rotation.z = sx * 0.4;
    g.add(mu);

    // Twin roof air horns
    for (const hz of [-0.14, 0.14]) {
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.016, 0.18, 6), assets.chassisMat);
      horn.rotation.z = Math.PI / 2;
      horn.position.set(sx * (L * 0.42), 1.68, hz);
      g.add(horn);
    }

    // Cab door handrails with knobs & steps
    for (const side of [-1, 1]) {
      rsCore_addHandrail(g, sx * (L * 0.40), 1.18, side * (W * 0.5 + 0.024), sx * (L * 0.40), 0.76, side * (W * 0.5 + 0.024), assets.silverTrimMat, assets.silverTrimMat, 2);
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.08), assets.chassisMat);
      step.position.set(sx * (L * 0.41), 0.40, side * (W * 0.5 + 0.02));
      g.add(step);
    }
  }

  rsCore_addHeadlamp(g, L * 0.502, 0.78, 0, assets, hooks, true);
}
