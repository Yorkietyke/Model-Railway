// Unified rolling stock builder dispatching all 18 vehicle types to modular
// builders, attaching click hitboxes, and merging static meshes per material.

import { createRSAssets, rsCore_mergeStaticByMaterial } from './rs_core.js';
import { buildLocoA3, buildLocoA4, buildLnerTender } from './rs_lner.js';
import { buildLocoGWR, buildGwrTender, buildLocoLMS, buildLmsTender } from './rs_steam.js';
import { buildLoco47 } from './rs_diesel47.js';
import { buildLoco08, buildLoco55, buildLocoHST } from './rs_dieselbr.js';
import { buildCoach, buildWagon } from './rs_coach.js';

export function rollingStock_createAssets() {
  return createRSAssets();
}

export function buildVehicleMesh(v, trainIdx, assets, hooks) {
  const g = new THREE.Group();
  const L = v.length * 0.1;
  const W = 1.05;

  g.userData.wheels = [];
  g.userData.rods = [];
  g.userData.valveGear = [];

  switch (v.kind) {
    case 'loco_a3': buildLocoA3(g, v, L, W, assets, hooks); break;
    case 'loco_a4': buildLocoA4(g, v, L, W, assets, hooks); break;
    case 'tender_a3':
    case 'tender_a4': buildLnerTender(g, v, L, W, assets); break;
    case 'loco_gwr': buildLocoGWR(g, v, L, W, assets, hooks); break;
    case 'tender_gwr': buildGwrTender(g, v, L, W, assets); break;
    case 'loco_lms': buildLocoLMS(g, v, L, W, assets, hooks); break;
    case 'tender_lms': buildLmsTender(g, v, L, W, assets); break;
    case 'loco_47': buildLoco47(g, v, L, W, assets, hooks); break;
    case 'loco_08': buildLoco08(g, v, L, W, assets, hooks); break;
    case 'loco_55': buildLoco55(g, v, L, W, assets, hooks); break;
    case 'loco_hst': buildLocoHST(g, v, L, W, assets, hooks); break;
    case 'coach_pullman':
    case 'coach_teak':
    case 'coach_br':
    case 'coach_gwr':
    case 'coach_hst':
    case 'coach_lms':
    case 'coach_tpo': buildCoach(g, v, L, W, assets, hooks); break;
    default: buildWagon(g, v, L, W, assets); break;
  }

  // Merge all static single-material meshes into one mesh per material
  rsCore_mergeStaticByMaterial(g);

  // Invisible click hitbox so selecting a train stays fast & accurate
  if (trainIdx >= 0 && hooks && hooks.interactiveMeshes) {
    const hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(L, 1.4, W + 0.1),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.y = 0.85;
    hitbox.userData = { type: 'train', id: trainIdx, label: 'Select Train', rsDynamic: true };
    g.add(hitbox);
    hooks.interactiveMeshes.push(hitbox);
  }

  return g;
}
