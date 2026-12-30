// Coaches & freight wagons with tumblehome profiles, explicit non-black liveries,
// sliding vent transoms, truss rods, brake gear & dynamic 38-block coal pile on coal wagons.

import { rsCore_makeCurvedRoof, rsCore_addSidePlaque, rsCore_addBuffers, rsCore_addWheelset, rsCore_addBogie, rsCore_addCoalPile } from './rs_core.js';

function rsCoach_makeTumblehomeBody(len, w, h) {
  const hw = w * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hw * 0.94, 0);
  s.lineTo(hw * 0.94, 0);
  s.quadraticCurveTo(hw * 1.02, h * 0.35, hw, h);
  s.lineTo(-hw, h);
  s.quadraticCurveTo(-hw * 1.02, h * 0.35, -hw * 0.94, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 6 });
  geo.translate(0, 0, -len * 0.5);
  geo.rotateY(Math.PI / 2);
  return geo;
}

export function buildCoach(g, v, L, W, assets, hooks) {
  const palettes = {
    coach_pullman: { lower: assets.mats.pullmanUmber, upper: assets.mats.pullmanCream, roof: assets.roofCreamMat, line: assets.brassMat, label: assets.plates.pullmanLabel },
    coach_teak:    { lower: assets.mats.teakBody,     upper: assets.mats.teakUpper,    roof: assets.roofCreamMat, line: assets.brassMat, label: null },
    coach_br:      { lower: assets.mats.brCoachBlue,  upper: assets.mats.brCoachGrey,  roof: assets.roofGreyMat,  line: assets.silverTrimMat, label: assets.plates.brCoachArrow },
    coach_gwr:     { lower: assets.mats.gwrChoc,      upper: assets.mats.gwrCream,     roof: assets.roofCreamMat, line: assets.brassMat, label: null },
    coach_hst:     { lower: assets.mats.hstCoachBlue, upper: assets.mats.hstCoachGrey, roof: assets.roofGreyMat,  line: assets.mats.redStripe, label: assets.plates.intercityLabel },
    coach_lms:     { lower: assets.mats.lmsCrimson,   upper: assets.mats.lmsCrimson,   roof: assets.roofGreyMat,  line: assets.mats.lmsGold, label: assets.plates.lmsCoachLabel },
    coach_tpo:     { lower: assets.mats.tpoRed,       upper: assets.mats.tpoRed,       roof: assets.roofGreyMat,  line: assets.mats.lmsGold, label: assets.plates.royalMailLabel }
  };
  const pal = palettes[v.kind] || palettes.coach_br;

  // Underframe, truss rods, battery box, vacuum cylinder & dynamo
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.17, W * 0.92), assets.chassisMat);
  chassis.position.y = 0.47;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  g.add(chassis);

  const batteryBox = new THREE.Mesh(new THREE.BoxGeometry(L * 0.22, 0.18, W * 0.72), assets.bogieMat);
  batteryBox.position.set(-L * 0.08, 0.35, 0);
  g.add(batteryBox);
  const vacCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.26, 10), assets.chassisMat);
  vacCyl.rotation.z = Math.PI / 2;
  vacCyl.position.set(L * 0.12, 0.36, 0.16);
  g.add(vacCyl);
  for (const side of [-1, 1]) {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(L * 0.46, 0.025, 0.022), assets.chassisMat);
    truss.position.set(0, 0.30, side * 0.42);
    g.add(truss);
  }

  rsCore_addBogie(g, -L * 0.32, L * 0.18, 0.19, assets, { hubColor: 0x202326 });
  rsCore_addBogie(g, L * 0.32, L * 0.18, 0.19, assets, { hubColor: 0x202326 });
  rsCore_addBuffers(g, L, W, assets, { frontRed: false, rearRed: false });

  // Tumblehome lower body panel + waist lining + upper window band
  const lower = new THREE.Mesh(rsCoach_makeTumblehomeBody(L * 0.95, W, 0.47), pal.lower);
  lower.position.y = 0.56;
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  const line = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.045, W + 0.024), pal.line);
  line.position.y = 1.03;
  g.add(line);

  if (v.kind === 'coach_lms' || v.kind === 'coach_tpo') {
    const extraYs = v.kind === 'coach_tpo' ? [0.64, 0.97] : [0.64, 0.70, 0.97];
    for (const sy of extraYs) {
      const sLine = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.024, W + 0.026), assets.mats.lmsGold);
      sLine.position.y = sy;
      g.add(sLine);
    }
  }

  const upper = new THREE.Mesh(new THREE.BoxGeometry(L * 0.95, 0.50, W), pal.upper);
  upper.position.y = 1.29;
  upper.castShadow = true;
  upper.receiveShadow = true;
  g.add(upper);

  if (pal.label) {
    const isAlpha = (v.kind === 'coach_br' || v.kind === 'coach_hst' || v.kind === 'coach_lms' || v.kind === 'coach_tpo');
    const lblX = v.kind === 'coach_tpo' ? -L * 0.12 : 0;
    const lblY = (v.kind === 'coach_lms' || v.kind === 'coach_tpo') ? 0.84 : 0.79;
    const lblW = v.kind === 'coach_br' ? 0.52 : (v.kind === 'coach_tpo' ? 1.18 : 1.04);
    rsCore_addSidePlaque(g, lblX, lblY, lblW, 0.22, pal.label, W * 0.5 + 0.016, { transparent: isAlpha });
  }

  // Curved roof, rain strips & torpedo ventilators
  const roof = new THREE.Mesh(rsCore_makeCurvedRoof(L * 0.98, W + 0.06, 0.18), pal.roof);
  roof.position.y = 1.54;
  roof.castShadow = true;
  g.add(roof);

  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.020, 0.022), assets.chassisMat);
    strip.position.set(0, 1.57, side * (W * 0.5 + 0.025));
    g.add(strip);
  }
  for (const vx of [-L * 0.30, -L * 0.10, L * 0.10, L * 0.30]) {
    const vent = new THREE.Mesh(assets.geos.vent, assets.roofDarkMat);
    vent.position.set(vx, 1.72, 0);
    g.add(vent);
  }

  // Door seams, brass handles & grab rails at coach ends
  for (const dx of [-L * 0.43, L * 0.43]) {
    for (const side of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.095, 0.03), assets.brassMat);
      h.position.set(dx, 0.98, side * (W * 0.5 + 0.02));
      g.add(h);
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.34, 5), assets.brassMat);
      rail.position.set(dx + (dx > 0 ? -0.055 : 0.055), 1.06, side * (W * 0.5 + 0.022));
      g.add(rail);
    }
  }

  // Recessed glazed window bays (smaller high-level sorting windows for coach_tpo)
  // (all panes share `winMat` so rsCore_mergeStaticByMaterial collapses them to 1 draw call!)
  const winMat = new THREE.MeshBasicMaterial({ color: 0x262e38 });
  const isTpo = v.kind === 'coach_tpo';
  const numWins = isTpo ? 4 : 5;
  const span = isTpo ? L * 0.54 : L * 0.78;
  const spanCenterX = isTpo ? -L * 0.12 : 0;
  const step = span / numWins;
  const winW = isTpo ? step - 0.18 : step - 0.12;
  const winH = isTpo ? 0.16 : 0.27;
  const winY = isTpo ? 1.38 : 1.29;
  for (let i = 0; i < numWins; i++) {
    const wx = spanCenterX - span * 0.5 + (i + 0.5) * step;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.045, winH + 0.07, W + 0.024), assets.chassisMat);
    frame.position.set(wx, winY, 0);
    g.add(frame);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, W + 0.034), winMat);
    pane.position.set(wx, winY, 0);
    g.add(pane);
    if (!isTpo) {
      const transom = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.01, 0.022, W + 0.040), assets.chassisMat);
      transom.position.set(wx, 1.36, 0);
      g.add(transom);
    }
  }
  if (hooks && hooks.trainLights) hooks.trainLights.push({ mat: winMat, type: 'coach' });

  // Deployable brass catch net & caught leather mail pouch on Royal Mail TPO coach
  if (isTpo) {
    const netPivot = new THREE.Group();
    netPivot.position.set(L * 0.22, 0.80, W * 0.5 + 0.02);
    netPivot.userData.rsDynamic = true;

    // Hinged brass U-frame that folds flush (rotX=0) and swings out (+Z) when deployed (rotX=PI*0.44)
    const armLen = 0.56;
    const netW = 0.54;
    for (const sx of [-netW * 0.5, netW * 0.5]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.026, armLen, 0.026), assets.brassMat);
      arm.position.set(sx, armLen * 0.5, 0.015);
      netPivot.add(arm);
    }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(netW + 0.03, 0.028, 0.028), assets.brassMat);
    topBar.position.set(0, armLen, 0.015);
    netPivot.add(topBar);
    const hingeBar = new THREE.Mesh(new THREE.BoxGeometry(netW + 0.08, 0.032, 0.032), assets.chassisMat);
    hingeBar.position.set(0, 0.01, 0.015);
    netPivot.add(hingeBar);

    const netWebMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xc9b17e).convertSRGBToLinear(),
      roughness: 0.9,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide
    });
    const netWeb = new THREE.Mesh(new THREE.PlaneGeometry(netW, armLen - 0.04), netWebMat);
    netWeb.position.set(0, armLen * 0.5, 0.012);
    netPivot.add(netWeb);

    // Caught tan leather mail pouch resting inside the net cradle (toggled by v.hasMailBag)
    const tpoPouch = new THREE.Group();
    tpoPouch.position.set(0, armLen * 0.56, -0.055);
    tpoPouch.visible = false;
    tpoPouch.userData.rsDynamic = true;
    const bagBody = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.28, 10), assets.mats.tpoLeather);
    bagBody.rotation.z = Math.PI * 0.5;
    tpoPouch.add(bagBody);
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.048, 10), assets.chassisMat);
    strap.rotation.z = Math.PI * 0.5;
    tpoPouch.add(strap);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.042, 0.04), assets.brassMat);
    buckle.position.set(0, 0.082, 0.036);
    tpoPouch.add(buckle);
    netPivot.add(tpoPouch);

    g.add(netPivot);
    g.userData.tpoNet = netPivot;
    g.userData.tpoPouch = tpoPouch;

    // Small brass sorting-van side door seam
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.92, 0.022), assets.chassisMat);
    doorFrame.position.set(L * 0.22, 1.06, W * 0.5 + 0.008);
    g.add(doorFrame);
  }

  // End gangway bellows
  for (const sx of [-1, 1]) {
    const gang = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.86, 0.52), assets.gangwayMat);
    gang.position.set(sx * (L * 0.49), 1.06, 0);
    g.add(gang);
  }
}

export function buildWagon(g, v, L, W, assets) {
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(L * 0.96, 0.20, W * 0.92), assets.chassisMat);
  chassis.position.y = 0.47;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  g.add(chassis);

  // 4 spoked wheels + W-iron axleboxes + leaf springs + handbrake lever
  for (const fx of [-L * 0.30, L * 0.30]) {
    rsCore_addWheelset(g, fx, 0.20, true, 0x26292c, assets);
    for (const side of [-1, 1]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, 0.08), assets.bogieMat);
      box.position.set(fx, 0.42, side * 0.50);
      g.add(box);
      const spring = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.055), assets.chassisMat);
      spring.position.set(fx, 0.52, side * 0.49);
      g.add(spring);
    }
  }
  const brakeLever = new THREE.Mesh(new THREE.BoxGeometry(L * 0.46, 0.03, 0.025), assets.steelMat);
  brakeLever.position.set(0.08, 0.38, 0.50);
  brakeLever.rotation.z = -0.14;
  g.add(brakeLever);

  rsCore_addBuffers(g, L, W, assets, { frontRed: false, rearRed: false });

  if (v.kind === 'wagon_plank') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(L * 0.92, 0.56, W), assets.mats.plankBody);
    body.position.y = 0.84;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    // 3D raised iron corner & door strapping
    for (const sx of [-L * 0.45, -L * 0.12, L * 0.12, L * 0.45]) {
      for (const side of [-1, 1]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.58, 0.024), assets.chassisMat);
        strap.position.set(sx, 0.84, side * (W * 0.5 + 0.008));
        g.add(strap);
      }
    }
    // Timber plank cargo
    for (const [lx, ly, lz] of [[-0.22, 1.16, -0.18], [0.22, 1.16, 0.18], [0, 1.24, 0]]) {
      const log = new THREE.Mesh(new THREE.BoxGeometry(L * 0.42, 0.14, 0.28), assets.timberMat);
      log.position.set(lx, ly, lz);
      log.castShadow = true;
      g.add(log);
    }
  } else if (v.kind === 'wagon_coal') {
    // Open mineral wagon walls with raised vertical side ribs
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(L * 0.92, 0.58, 0.08), assets.mats.coalWagonBody);
      wall.position.set(0, 0.86, side * (W * 0.46));
      wall.castShadow = true;
      g.add(wall);
      for (const rx of [-L * 0.36, -L * 0.12, L * 0.12, L * 0.36]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.58, 0.032), assets.chassisMat);
        rib.position.set(rx, 0.86, side * (W * 0.5 + 0.006));
        g.add(rib);
      }
    }
    for (const sx of [-1, 1]) {
      const end = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, W), assets.mats.coalWagonBody);
      end.position.set(sx * (L * 0.44), 0.86, 0);
      end.castShadow = true;
      g.add(end);
    }
    const floor = new THREE.Mesh(new THREE.BoxGeometry(L * 0.90, 0.08, W * 0.90), assets.bogieMat);
    floor.position.y = 0.60;
    g.add(floor);

    // ** Dynamic 38-block faceted coal pile merged into g.userData.coalMesh! **
    const coalMesh = rsCore_addCoalPile(g, 0, 0.96, L * 0.84, W * 0.80, 0.34, assets, {
      count: 38,
      seed: 56421,
      dynamic: true
    });
    g.userData.coalMesh = coalMesh;
  } else if (v.kind === 'brake_van') {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(L * 0.56, 0.88, W), assets.mats.brakeVanBody);
    cabin.position.y = 1.00;
    cabin.castShadow = true;
    g.add(cabin);

    // Full-length footboard
    for (const side of [-1, 1]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(L * 0.92, 0.035, 0.14), assets.timberMat);
      board.position.set(0, 0.42, side * (W * 0.5 + 0.06));
      g.add(board);
    }

    // Glazed side ducket lookout boxes
    const ducket = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, W + 0.18), assets.mats.brakeVanBody);
    ducket.position.set(0, 1.06, 0);
    g.add(ducket);
    const dWin = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, W + 0.14), assets.darkGlassMat);
    dWin.position.set(0, 1.12, 0);
    g.add(dWin);

    const roof = new THREE.Mesh(rsCore_makeCurvedRoof(L * 0.94, W + 0.08, 0.16), assets.roofCreamMat);
    roof.position.y = 1.44;
    roof.castShadow = true;
    g.add(roof);

    const stove = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 8), assets.sootMat);
    stove.position.set(0.28, 1.66, 0.16);
    g.add(stove);

    // Verandah corner stanchions, safety rails & end waistboards
    for (const sx of [-1, 1]) {
      const endBoard = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, W), assets.mats.brakeVanBody);
      endBoard.position.set(sx * (L * 0.45), 0.78, 0);
      g.add(endBoard);
      for (const sz of [-W * 0.46, W * 0.46]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.88, 6), assets.chassisMat);
        post.position.set(sx * (L * 0.45), 1.00, sz);
        g.add(post);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.024, W * 0.92), assets.chassisMat);
      rail.position.set(sx * (L * 0.45), 1.04, 0);
      g.add(rail);
    }

    const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.10), assets.whiteLampMat);
    tailLamp.position.set(-L * 0.48, 0.88, 0.28);
    g.add(tailLamp);
    const tailLens = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), assets.tailLampMat);
    tailLens.position.set(-L * 0.525, 0.88, 0.28);
    tailLens.userData.rsDynamic = true;
    g.add(tailLens);
  }
}
