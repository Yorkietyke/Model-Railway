// BR Diesels: D3022 Class 08 shunter, 55009 Deltic "Alycidon", and 43002 InterCity 125 HST.
// Exhibition-grade OO-gauge detail: true sloped Deltic noses, cooling fan blades, wipers, handrails.

import { rsCore_makeCurvedRoof, rsCore_addSidePlaque, rsCore_addBuffers, rsCore_addBogie, rsCore_addSteamUnderframe, rsCore_addHeadlamp, rsCore_addHandrail } from './rs_core.js';

export function buildLoco08(g, v, L, W, assets, hooks) {
  const greenMat = assets.mats.brGreen08;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.22, W * 0.96), assets.chassisMat);
  chassis.position.y = 0.48;
  chassis.castShadow = true;
  g.add(chassis);

  rsCore_addSteamUnderframe(g, v, L, assets, hooks);
  rsCore_addBuffers(g, L, W, assets, { frontRed: true, rearRed: true });

  // Running-plate battery boxes, air tanks & recessed corner shunter steps
  for (const side of [-1, 1]) {
    const batBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.14), assets.chassisMat);
    batBox.position.set(L * 0.06, 0.66, side * 0.48);
    g.add(batBox);
    for (const sx of [-L * 0.40, L * 0.40]) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.036, 0.14), assets.chassisMat);
      step.position.set(sx, 0.34, side * 0.54);
      g.add(step);
    }
  }

  // Rounded engine bonnet + side access door panels + louvres
  const hood = new THREE.Mesh(new THREE.BoxGeometry(L * 0.62, 0.80, W * 0.82), greenMat);
  hood.position.set(L * 0.13, 0.98, 0);
  hood.castShadow = true;
  g.add(hood);

  const hoodRoof = new THREE.Mesh(rsCore_makeCurvedRoof(L * 0.62, W * 0.84, 0.10), assets.roofDarkMat);
  hoodRoof.position.set(L * 0.13, 1.38, 0);
  g.add(hoodRoof);

  rsCore_addSidePlaque(g, L * 0.13, 1.00, L * 0.54, 0.50, assets.plates.louvreGreen, W * 0.415);

  // Recessed slatted front radiator grille + radiator filler cap
  const rad = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, W * 0.68), assets.smokeboxMat);
  rad.position.set(L * 0.44, 1.02, 0);
  g.add(rad);
  const radFace = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.64, 0.50), new THREE.MeshStandardMaterial({ map: assets.plates.radGrille08, roughness: 0.7 }));
  radFace.rotation.y = Math.PI / 2;
  radFace.position.set(L * 0.475, 1.02, 0);
  g.add(radFace);
  const radCap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 8), assets.brassMat);
  radCap.position.set(L * 0.41, 1.48, 0);
  g.add(radCap);

  // Wasp-striped front & rear ends
  const fWasp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, W * 0.92), assets.waspMat);
  fWasp.position.set(L * 0.48, 0.64, 0);
  g.add(fWasp);
  const rWasp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, W * 0.92), assets.waspMat);
  rWasp.position.set(-L * 0.47, 0.92, 0);
  g.add(rWasp);

  // Exhaust stack on bonnet roof
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.20, 8), assets.sootMat);
  stack.position.set(L * 0.22, 1.54, 0);
  g.add(stack);

  // Rear cab with brass-rimmed windows & roof hatch
  const cab = new THREE.Mesh(new THREE.BoxGeometry(L * 0.28, 1.08, W), greenMat);
  cab.position.set(-L * 0.30, 1.12, 0);
  cab.castShadow = true;
  g.add(cab);

  const cabRoof = new THREE.Mesh(rsCore_makeCurvedRoof(L * 0.32, W + 0.08, 0.12), assets.roofDarkMat);
  cabRoof.position.set(-L * 0.30, 1.66, 0);
  g.add(cabRoof);
  const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.22), assets.chassisMat);
  hatch.position.set(-L * 0.30, 1.79, 0);
  g.add(hatch);

  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(L * 0.18, 0.34, W + 0.03), assets.darkGlassMat);
  sideWin.position.set(-L * 0.30, 1.38, 0);
  g.add(sideWin);
  const endWin = new THREE.Mesh(new THREE.BoxGeometry(L * 0.30, 0.30, W * 0.72), assets.darkGlassMat);
  endWin.position.set(-L * 0.30, 1.40, 0);
  g.add(endWin);

  // Full handrails with turned knobs along running plate & cab sides
  for (const side of [-1, 1]) {
    rsCore_addHandrail(g, -L * 0.14, 0.88, side * 0.495, L * 0.42, 0.88, side * 0.495, assets.silverTrimMat, assets.silverTrimMat, 5);
    rsCore_addHandrail(g, -L * 0.42, 1.12, side * 0.525, -L * 0.42, 0.68, side * 0.525, assets.silverTrimMat, assets.silverTrimMat, 2);
  }

  rsCore_addSidePlaque(g, -L * 0.30, 0.94, 0.44, 0.19, assets.plates.c08Num, W * 0.5 + 0.018, { transparent: true });
  rsCore_addHeadlamp(g, L * 0.49, 0.74, 0, assets, hooks, true);
}

export function buildLoco55(g, v, L, W, assets, hooks) {
  const darkMat = assets.mats.delticDark;
  const lightMat = assets.mats.delticLight;
  const limeMat = assets.mats.delticLime;
  const creamMat = assets.mats.creamTrim;
  const yellowMat = assets.mats.yellowEnd;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.20, W * 0.92), assets.chassisMat);
  chassis.position.y = 0.48;
  chassis.castShadow = true;
  g.add(chassis);

  const tanks = new THREE.Mesh(new THREE.BoxGeometry(L * 0.28, 0.22, W * 0.78), assets.bogieMat);
  tanks.position.y = 0.36;
  g.add(tanks);

  rsCore_addBogie(g, -L * 0.31, L * 0.21, 0.21, assets, { hubColor: 0x202326, isLoco: true });
  rsCore_addBogie(g, L * 0.31, L * 0.21, 0.21, assets, { hubColor: 0x202326, isLoco: true });
  rsCore_addBuffers(g, L, W, assets, { frontRed: true, rearRed: true });

  // Two-tone BR green body (lower lighter green + lime waistband + upper darker green)
  const bodyLen = L * 0.74;
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(bodyLen, 0.42, W), lightMat);
  lowerBody.position.y = 0.79;
  lowerBody.castShadow = true;
  g.add(lowerBody);

  const limeBand = new THREE.Mesh(new THREE.BoxGeometry(L * 0.95, 0.08, W + 0.025), limeMat);
  limeBand.position.y = 0.64;
  g.add(limeBand);

  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(bodyLen, 0.56, W), darkMat);
  upperBody.position.y = 1.28;
  upperBody.castShadow = true;
  g.add(upperBody);

  const roof = new THREE.Mesh(rsCore_makeCurvedRoof(bodyLen, W + 0.02, 0.16), assets.roofDarkMat);
  roof.position.y = 1.56;
  roof.castShadow = true;
  g.add(roof);

  // Twin signature raised circular Deltic roof exhaust ports with soot rings
  for (const ex of [-L * 0.10, L * 0.10]) {
    const port = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.09, 14), assets.sootMat);
    port.position.set(ex, 1.72, 0);
    g.add(port);
  }
  // 4 roof radiator fan grilles with visible fan blades
  const fanMat = new THREE.MeshStandardMaterial({ map: assets.plates.fanGrilleTex, roughness: 0.55, metalness: 0.35 });
  for (const fx of [-L * 0.28, -L * 0.20, L * 0.20, L * 0.28]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.032, 14), assets.smokeboxMat);
    ring.position.set(fx, 1.70, 0);
    g.add(ring);
    const fan = new THREE.Mesh(new THREE.CircleGeometry(0.15, 14), fanMat);
    fan.rotation.x = -Math.PI / 2;
    fan.position.set(fx, 1.718, 0);
    g.add(fan);
  }

  // Nameplates, numbers, portholes & slatted louvres
  rsCore_addSidePlaque(g, 0, 1.26, L * 0.30, 0.22, assets.plates.louvreGreen, W * 0.5 + 0.008);
  rsCore_addSidePlaque(g, 0, 0.92, 0.72, 0.13, assets.plates.delticName, W * 0.5 + 0.014);
  rsCore_addSidePlaque(g, -L * 0.24, 0.92, 0.42, 0.18, assets.plates.delticNum, W * 0.5 + 0.014, { transparent: true });
  for (const side of [-1, 1]) {
    for (const px of [-L * 0.18, L * 0.18]) {
      const ph = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 10), assets.darkGlassMat);
      ph.rotation.x = Math.PI / 2;
      ph.position.set(px, 1.32, side * (W * 0.5 + 0.01));
      g.add(ph);
    }
  }

  // True canted/sloped Deltic nose bonnets, cream cab surrounds, split screens & 1A03 headcodes
  const makeNoseGeo = () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(L * 0.145, 0);
    s.lineTo(L * 0.145, 0.52);
    s.quadraticCurveTo(L * 0.10, 0.65, 0, 0.68);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: W * 0.94, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
    geo.translate(0, 0, -W * 0.47);
    return geo;
  };
  const noseGeo = makeNoseGeo();
  const hcMat = new THREE.MeshBasicMaterial({ map: assets.plates.delticHeadcode });

  for (const sx of [-1, 1]) {
    const nose = new THREE.Mesh(noseGeo, lightMat);
    if (sx < 0) nose.rotation.y = Math.PI;
    nose.position.set(sx * (bodyLen * 0.5 - 0.02), 0.58, 0);
    nose.castShadow = true;
    g.add(nose);

    const yellowFront = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.46, W * 0.88), yellowMat);
    yellowFront.position.set(sx * (L * 0.505), 0.85, 0);
    g.add(yellowFront);

    // Cream cab surround + split windscreens + wipers
    const surround = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, W * 0.88), creamMat);
    surround.position.set(sx * (bodyLen * 0.5 + 0.01), 1.38, 0);
    g.add(surround);
    for (const wz of [-0.21, 0.21]) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.24, 0.30), assets.darkGlassMat);
      pane.position.set(sx * (bodyLen * 0.5 + 0.016), 1.38, wz);
      g.add(pane);
    }

    // Illuminated 1A03 headcode box
    const hc = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.14), hcMat);
    hc.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    hc.position.set(sx * (L * 0.528), 0.98, 0);
    g.add(hc);

    // Cab door handrails
    for (const side of [-1, 1]) {
      rsCore_addHandrail(g, sx * (bodyLen * 0.46), 1.18, side * (W * 0.5 + 0.02), sx * (bodyLen * 0.46), 0.78, side * (W * 0.5 + 0.02), assets.silverTrimMat, assets.silverTrimMat, 2);
    }
  }

  rsCore_addHeadlamp(g, L * 0.515, 0.74, 0, assets, hooks, true);
}

export function buildLocoHST(g, v, L, W, assets, hooks) {
  const blueMat = assets.mats.hstBlue;
  const yellowMat = assets.mats.yellowEnd;
  const whiteMat = assets.mats.whiteStripe;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.19, W * 0.92), assets.chassisMat);
  chassis.position.y = 0.47;
  chassis.castShadow = true;
  g.add(chassis);

  rsCore_addBogie(g, -L * 0.30, L * 0.19, 0.20, assets, { hubColor: 0x202326, isLoco: true });
  rsCore_addBogie(g, L * 0.28, L * 0.19, 0.20, assets, { hubColor: 0x202326, isLoco: true });
  rsCore_addBuffers(g, L, W, assets, { frontRed: false, rearRed: false });

  // Central BR blue body with crisp white waist stripe & INTERCITY 125 branding
  const bodyLen = L * 0.62;
  const body = new THREE.Mesh(new THREE.BoxGeometry(bodyLen, 0.98, W), blueMat);
  body.position.set(0, 1.06, 0);
  body.castShadow = true;
  g.add(body);

  const whiteStripe = new THREE.Mesh(new THREE.BoxGeometry(bodyLen + 0.02, 0.11, W + 0.022), whiteMat);
  whiteStripe.position.set(0, 0.96, 0);
  g.add(whiteStripe);

  const roof = new THREE.Mesh(rsCore_makeCurvedRoof(bodyLen, W + 0.02, 0.14), assets.roofDarkMat);
  roof.position.set(0, 1.55, 0);
  g.add(roof);

  // Roof radiator cooler grille with twin recessed cooling fans
  const cooler = new THREE.Mesh(new THREE.BoxGeometry(bodyLen * 0.48, 0.06, W * 0.66), assets.smokeboxMat);
  cooler.position.set(-0.08, 1.67, 0);
  g.add(cooler);
  const fanMat = new THREE.MeshStandardMaterial({ map: assets.plates.fanGrilleTex, roughness: 0.55, metalness: 0.35 });
  for (const fx of [-0.36, 0.20]) {
    const fan = new THREE.Mesh(new THREE.CircleGeometry(0.18, 14), fanMat);
    fan.rotation.x = -Math.PI / 2;
    fan.position.set(fx, 1.705, 0);
    g.add(fan);
  }

  rsCore_addSidePlaque(g, 0, 1.24, bodyLen * 0.78, 0.24, assets.plates.hstBrand, W * 0.5 + 0.015, { transparent: true });
  rsCore_addSidePlaque(g, -bodyLen * 0.36, 0.78, 0.46, 0.17, assets.plates.hstNum, W * 0.5 + 0.015, { transparent: true });

  // Streamlined aerodynamic yellow wedge noses at both ends with wrap-around cab visor & light clusters
  const noseLen = L * 0.20;
  const makeNoseGeo = () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(noseLen, 0.06);
    s.quadraticCurveTo(noseLen * 0.96, 0.34, noseLen * 0.22, 0.98);
    s.lineTo(0, 0.98);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: W * 0.94,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2
    });
    geo.translate(0, 0, -W * 0.47);
    return geo;
  };
  const noseGeo = makeNoseGeo();

  for (const sx of [-1, 1]) {
    const nose = new THREE.Mesh(noseGeo, yellowMat);
    if (sx < 0) nose.rotation.y = Math.PI;
    nose.position.set(sx * (bodyLen * 0.5 - 0.02), 0.57, 0);
    nose.castShadow = true;
    g.add(nose);

    // Front lower air dam valance
    const dam = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, W * 0.86), assets.chassisMat);
    dam.position.set(sx * (L * 0.475), 0.55, 0);
    g.add(dam);

    // Wrap-around dark cab glazing visor + wiper
    const wind = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.26, W * 0.82), assets.darkGlassMat);
    wind.position.set(sx * (bodyLen * 0.5 + noseLen * 0.32), 1.32, 0);
    wind.rotation.z = sx * -0.58;
    g.add(wind);
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.18, 0.015), assets.chassisMat);
    wiper.position.set(sx * (bodyLen * 0.5 + noseLen * 0.36), 1.31, 0.06);
    wiper.rotation.z = sx * -0.58;
    g.add(wiper);

    // Recessed twin light cluster bezel
    for (const lz of [-0.26, 0.26]) {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.10, 0.16), assets.chassisMat);
      bezel.position.set(sx * (L * 0.482), 0.80, lz);
      g.add(bezel);
      const ml = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), sx > 0 ? assets.markerWhiteMat : assets.tailLampMat);
      ml.position.set(sx * (L * 0.506), 0.80, lz);
      ml.userData.rsDynamic = true;
      g.add(ml);
    }
  }

  rsCore_addHeadlamp(g, L * 0.50, 0.80, 0, assets, hooks, true);
}
