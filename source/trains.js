// Rolling Stock, Bogie Spline Math, Coupling/Uncoupling, Derailment & Particles

export function stepAlongTrack(network, segId, dist, segDir, delta, resolveOpts = {}) {
  let curSegId = segId;
  let curDist = dist;
  let curDir = segDir;
  let remaining = delta;

  for (let iter = 0; iter < 10; iter++) {
    const seg = network.segments.get(curSegId);
    if (!seg) return { segId: curSegId, dist: curDist, segDir: curDir, hitBuffer: true };

    const stepSigned = remaining * curDir;
    const nextDist = curDist + stepSigned;

    if (nextDist >= 0 && nextDist <= seg.length) {
      return { segId: curSegId, dist: nextDist, segDir: curDir, derailReason: null, hitBuffer: false };
    }

    // Crossed a node boundary
    const exitingB = nextDist > seg.length;
    const overshoot = exitingB ? nextDist - seg.length : -nextDist;
    const exitNodeId = exitingB ? seg.nodeB : seg.nodeA;

    const res = network.resolveTransition(curSegId, exitNodeId, resolveOpts);
    if (res.derailReason) {
      return {
        segId: curSegId,
        dist: exitingB ? seg.length : 0,
        segDir: curDir,
        derailReason: res.derailReason,
        hitBuffer: false
      };
    }
    if (res.isBuffer || !res.segId) {
      return {
        segId: curSegId,
        dist: exitingB ? seg.length : 0,
        segDir: curDir,
        derailReason: null,
        hitBuffer: true
      };
    }

    const nextSeg = network.segments.get(res.segId);
    const movingForwardOnNext = res.enterAtEnd === 'A';
    const signOfTravel = remaining >= 0 ? 1 : -1;

    curSegId = res.segId;
    curDist = movingForwardOnNext ? 0 : nextSeg.length;
    curDir = movingForwardOnNext ? signOfTravel : -signOfTravel;
    remaining = overshoot * signOfTravel;
  }

  return { segId: curSegId, dist: curDist, segDir: curDir, derailReason: null, hitBuffer: false };
}

function sampleWorldPoint(network, segId, dist) {
  const seg = network.segments.get(segId);
  if (!seg) return { x: 0, y: 0, z: 0, angle: 0 };
  const p = seg.sampleAtDistance(Math.max(0, Math.min(seg.length, dist)));
  if (seg.isTurntableBridge && network.turntable && Math.abs(network.turntable.currentAngle) > 1e-5) {
    const tt = network.turntable;
    const dx = p.x - tt.cx;
    const dy = p.y - tt.cy;
    const cosD = Math.cos(tt.currentAngle);
    const sinD = Math.sin(tt.currentAngle);
    return {
      x: tt.cx + dx * cosD - dy * sinD,
      y: tt.cy + dx * sinD + dy * cosD,
      z: p.z,
      angle: p.angle + tt.currentAngle
    };
  }
  return p;
}

export function getVehicleTransform(network, vehicle) {
  const seg = network.segments.get(vehicle.segId);
  if (!seg) return { x: 0, y: 0, z: 0, angle: 0, slope: 0 };

  const halfWb = vehicle.wheelbase * 0.5;
  const front = stepAlongTrack(network, vehicle.segId, vehicle.dist, vehicle.segDir, halfWb);
  const rear = stepAlongTrack(network, vehicle.segId, vehicle.dist, vehicle.segDir, -halfWb);

  if (seg.isTurntableBridge && network.turntable && (front.hitBuffer || rear.hitBuffer)) {
    const p = sampleWorldPoint(network, vehicle.segId, vehicle.dist);
    const angle = vehicle.segDir >= 0 ? p.angle : p.angle + Math.PI;
    return { x: p.x, y: p.y, z: p.z, angle, slope: 0 };
  }

  const pf = sampleWorldPoint(network, front.segId, front.dist);
  const pr = sampleWorldPoint(network, rear.segId, rear.dist);

  const x = (pf.x + pr.x) * 0.5;
  const y = (pf.y + pr.y) * 0.5;
  const z = (pf.z + pr.z) * 0.5;
  const angle = Math.atan2(pf.y - pr.y, pf.x - pr.x);
  const horiz = Math.hypot(pf.x - pr.x, pf.y - pr.y);
  const slope = horiz > 1e-4 ? (pf.z - pr.z) / horiz : 0;

  return { x, y, z, angle, slope };
}

export function createVehicle(kind, label) {
  const specs = {
    loco_a3:       { length: 34, wheelbase: 22, color: '#3b8c36', trim: '#d4af37', roof: '#1c1f1d' },
    tender_a3:     { length: 22, wheelbase: 14, color: '#3b8c36', trim: '#d4af37', roof: '#1c1f1d' },
    loco_a4:       { length: 45, wheelbase: 28, color: '#1e5aa8', trim: '#d4af37', roof: '#182436' },
    tender_a4:     { length: 24, wheelbase: 15, color: '#1e5aa8', trim: '#d4af37', roof: '#182436' },
    coach_pullman: { length: 36, wheelbase: 24, color: '#6b4226', trim: '#f2e4c4', roof: '#d8d4c8' },
    coach_teak:    { length: 34, wheelbase: 22, color: '#8c552b', trim: '#e6c89c', roof: '#cfc9bc' },
    loco_08:       { length: 23, wheelbase: 14, color: '#1f4d32', trim: '#e6c229', roof: '#222624' },
    wagon_plank:   { length: 19, wheelbase: 11, color: '#8a4b2a', trim: '#40342c', roof: null },
    wagon_coal:    { length: 19, wheelbase: 11, color: '#3b3e42', trim: '#222426', roof: null },
    brake_van:     { length: 21, wheelbase: 12, color: '#7a3328', trim: '#e8e0cc', roof: '#b5b0a4' },
    loco_47:       { length: 38, wheelbase: 25, color: '#1a4c8a', trim: '#f2c929', roof: '#3c4045' },
    coach_br:      { length: 36, wheelbase: 24, color: '#1a4c8a', trim: '#d9d9d9', roof: '#696e73' },
    loco_55:       { length: 39, wheelbase: 26, color: '#1b5e3a', trim: '#d9e38a', roof: '#2f3532' },
    loco_gwr:      { length: 35, wheelbase: 22, color: '#1d4d2c', trim: '#d4af37', roof: '#1a1c1a' },
    tender_gwr:    { length: 22, wheelbase: 14, color: '#1d4d2c', trim: '#d4af37', roof: '#1a1c1a' },
    coach_gwr:     { length: 35, wheelbase: 23, color: '#4d2b1a', trim: '#f2e4c4', roof: '#c8c4b8' },
    loco_hst:      { length: 38, wheelbase: 25, color: '#1b4985', trim: '#f2c929', roof: '#2d3238' },
    coach_hst:     { length: 36, wheelbase: 24, color: '#1b4985', trim: '#f2f0e6', roof: '#5a6066' },
    loco_lms:      { length: 45, wheelbase: 28, color: '#6e141c', trim: '#e5b93a', roof: '#4a0f14' },
    tender_lms:    { length: 24, wheelbase: 15, color: '#6e141c', trim: '#e5b93a', roof: '#4a0f14' },
    coach_lms:     { length: 34, wheelbase: 22, color: '#6e141c', trim: '#e5b93a', roof: '#696e73' },
    coach_tpo:     { length: 34, wheelbase: 22, color: '#9b181c', trim: '#f5d25c', roof: '#696e73' }
  };
  const safeKind = (typeof kind === 'string' && Object.hasOwn(specs, kind)) ? kind : 'wagon_plank';
  const s = specs[safeKind];
  return {
    kind: safeKind,
    label: String(label ?? 'Vehicle').slice(0, 48),
    length: s.length,
    wheelbase: s.wheelbase,
    color: s.color,
    trim: s.trim,
    roof: s.roof,
    coalLoad: safeKind === 'wagon_coal' ? 0.8 : 0,
    segId: null,
    dist: 0,
    segDir: 1,
    derailTilt: 0,
    derailOffsetX: 0,
    derailOffsetY: 0,
    x: 0,
    y: 0,
    z: 0,
    angle: 0,
    slope: 0
  };
}

function vehiclesOverlap2D(a, b) {
  if (Math.abs(a.z - b.z) >= 8) return false;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const hla = a.length * 0.5;
  const hlb = b.length * 0.5;
  const hw = 5.2;
  // Quick broadphase reject
  if (dx * dx + dy * dy > (hla + hlb + 12) * (hla + hlb + 12)) return false;

  const ca = Math.cos(a.angle);
  const sa = Math.sin(a.angle);
  const cb = Math.cos(b.angle);
  const sb = Math.sin(b.angle);

  const cc = Math.abs(ca * cb + sa * sb);
  const cs = Math.abs(-sa * cb + ca * sb);
  const sc = Math.abs(ca * sb - sa * cb);
  const ss = Math.abs(sa * sb + ca * cb);

  if (Math.abs(dx * ca + dy * sa) > hla + hlb * cc + hw * sc) return false;
  if (Math.abs(-dx * sa + dy * ca) > hw + hlb * cs + hw * ss) return false;
  if (Math.abs(dx * cb + dy * sb) > hlb + hla * cc + hw * cs) return false;
  if (Math.abs(-dx * sb + dy * cb) > hw + hla * sc + hw * ss) return false;
  return true;
}

export class TrainManager {
  constructor(network, audio) {
    this.network = network;
    this.audio = audio;
    this.trains = [];
    this.looseConsists = [];
    this.particles = [];
    this.smokeTimer = 0;
    this.atpEnabled = false;
    this.overspeedEnabled = false;

    this.resetAll();
  }

  resetAll() {
    this.particles = [];
    this.mailApparatus = {
      pickup: { segId: 'o_bot_2', dist: 95, hasPouch: true, cooldown: 0 },
      dropoff: { segId: 'o_bot_2', dist: 325, hasDroppedPouch: false, clearTimer: 0 },
      collected: 0,
      delivered: 0
    };
    this.trains = [
      // 0: 4472 Flying Scotsman + Tender + 3 Pullman Coaches (on Outer Mainline near Station P1)
      {
        id: 'scotsman',
        name: '4472 Flying Scotsman',
        type: 'steam',
        hornType: 'steam',
        throttle: 0,
        dir: 0, // -1, 0, 1
        speed: 0,
        maxSpeed: 85,
        derailed: false,
        derailReason: '',
        initialPlacement: { segId: 'o_station', dist: 240, segDir: 1 },
        vehicles: [
          createVehicle('loco_a3', '4472'),
          createVehicle('tender_a3', 'Tender'),
          createVehicle('coach_pullman', 'Pullman 1'),
          createVehicle('coach_pullman', 'Pullman 2'),
          createVehicle('coach_pullman', 'Pullman 3')
        ]
      },
      // 1: D3022 Class 08 Shunter + Plank Wagon + Brake Van (on Goods Yard Siding 2)
      {
        id: 'shunter',
        name: 'D3022 Class 08',
        type: 'shunter',
        hornType: 'shunter',
        throttle: 0,
        dir: 0,
        speed: 0,
        maxSpeed: 46,
        derailed: false,
        derailReason: '',
        initialPlacement: { segId: 'yd_s2', dist: 85, segDir: -1 },
        vehicles: [
          createVehicle('loco_08', 'D3022'),
          createVehicle('wagon_plank', 'Plank Wagon'),
          createVehicle('brake_van', 'Brake Van')
        ]
      },
      // 2: 47401 Class 47 + 2 BR Blue/Grey Coaches (on Inner Mainline South)
      {
        id: 'class47',
        name: '47401 Class 47',
        type: 'diesel',
        hornType: 'diesel',
        throttle: 0,
        dir: 0,
        speed: 0,
        maxSpeed: 78,
        derailed: false,
        derailReason: '',
        initialPlacement: { segId: 'i_bot_2', dist: 120, segDir: -1 },
        vehicles: [
          createVehicle('loco_47', '47401'),
          createVehicle('coach_br', 'BR Mk2 1'),
          createVehicle('coach_br', 'BR Mk2 2')
        ]
      },
      // 3: 4468 Mallard (LNER Class A4 Streamlined) + Tender + 2 LNER Teak Coaches (on Station P3)
      {
        id: 'mallard',
        name: '4468 Mallard',
        type: 'steam',
        hornType: 'steam',
        throttle: 0,
        dir: 0,
        speed: 0,
        maxSpeed: 95,
        derailed: false,
        derailReason: '',
        initialPlacement: { segId: 'p3_plat', dist: 175, segDir: 1 },
        vehicles: [
          createVehicle('loco_a4', '4468'),
          createVehicle('tender_a4', 'A4 Tender'),
          createVehicle('coach_teak', 'LNER Teak 1'),
          createVehicle('coach_teak', 'LNER Teak 2')
        ]
      },
      // 4: 55009 Alycidon (BR Class 55 Deltic) + 2 BR Coaches (on Circuit 3 South Central)
      {
        id: 'deltic',
        name: '55009 Alycidon',
        type: 'diesel',
        hornType: 'diesel',
        throttle: 0,
        dir: 0,
        speed: 0,
        maxSpeed: 88,
        derailed: false,
        derailReason: '',
        initialPlacement: { segId: 'c3_station', dist: 195, segDir: 1 },
        vehicles: [
          createVehicle('loco_55', '55009'),
          createVehicle('coach_br', 'BR Mk2 3'),
          createVehicle('coach_br', 'BR Mk2 4')
        ]
      },
      // 5: 6000 King George V (GWR King Class Steam) + Tender + 2 GWR Coaches (on Circuit 4 North Parkway)
      {
        id: 'king',
        name: '6000 King George V',
        type: 'steam',
        hornType: 'steam',
        throttle: 0,
        dir: 0,
        speed: 0,
        maxSpeed: 84,
        derailed: false,
        derailReason: '',
        initialPlacement: { segId: 'c4_station', dist: 195, segDir: 1 },
        vehicles: [
          createVehicle('loco_gwr', '6000'),
          createVehicle('tender_gwr', 'GWR Tender'),
          createVehicle('coach_gwr', 'GWR Coach 1'),
          createVehicle('coach_gwr', 'GWR Coach 2')
        ]
      },
      // 6: 43002 InterCity 125 (BR Class 43 HST) + 2 InterCity Coaches (on Circuit 5 Southgate)
      {
        id: 'hst125',
        name: '43002 InterCity 125',
        type: 'diesel',
        hornType: 'diesel',
        throttle: 0,
        dir: 0,
        speed: 0,
        maxSpeed: 98,
        derailed: false,
        derailReason: '',
        initialPlacement: { segId: 'c5_station', dist: 195, segDir: 1 },
        vehicles: [
          createVehicle('loco_hst', '43002'),
          createVehicle('coach_hst', 'IC Mk3 1'),
          createVehicle('coach_hst', 'IC Mk3 2')
        ]
      },
      // 7: 6229 Duchess of Hamilton (LMS Coronation Class Streamlined) light engine in Shed Bay 1
      {
        id: 'duchess',
        name: '6229 Duchess of Hamilton',
        type: 'steam',
        hornType: 'steam',
        throttle: 0,
        dir: 0,
        speed: 0,
        maxSpeed: 94,
        derailed: false,
        derailReason: '',
        initialPlacement: { segId: 'sh_bay_1', dist: 28, segDir: -1 },
        vehicles: [
          createVehicle('loco_lms', '6229'),
          createVehicle('tender_lms', 'LMS Tender')
        ]
      }
    ];

    // Loose wagons & Duchess's Coronation Scot coaches in Goods Yard Sidings 1, 3, 4!
    this.looseConsists = [
      {
        id: 'loose_1',
        vehicles: [createVehicle('wagon_coal', 'Coal Truck 1')],
        initialPlacement: { segId: 'yd_s1', dist: 210, segDir: -1 }
      },
      {
        id: 'loose_2',
        vehicles: [createVehicle('wagon_plank', 'Timber Wagon'), createVehicle('wagon_coal', 'Coal Truck 2')],
        initialPlacement: { segId: 'yd_s3', dist: 160, segDir: -1 }
      },
      {
        id: 'loose_3',
        vehicles: [createVehicle('brake_van', 'Yard Brake Van')],
        initialPlacement: { segId: 'yd_s1', dist: 155, segDir: -1 }
      },
      {
        id: 'loose_4',
        vehicles: [
          createVehicle('coach_lms', 'Coronation Scot 1'),
          createVehicle('coach_lms', 'Coronation Scot 2')
        ],
        initialPlacement: { segId: 'yd_s4', dist: 90, segDir: -1 }
      },
      {
        id: 'loose_5',
        vehicles: [
          createVehicle('coach_tpo', 'Royal Mail TPO')
        ],
        initialPlacement: { segId: 'yd_s1', dist: 85, segDir: -1 }
      }
    ];

    for (const t of this.trains) {
      this.placeConsist(t, t.initialPlacement.segId, t.initialPlacement.dist, t.initialPlacement.segDir);
    }
    for (const lc of this.looseConsists) {
      this.placeConsist(lc, lc.initialPlacement.segId, lc.initialPlacement.dist, lc.initialPlacement.segDir);
    }
  }

  placeConsist(consist, segId, dist, segDir) {
    let curSeg = segId;
    let curDist = dist;
    let curDir = segDir;

    for (let i = 0; i < consist.vehicles.length; i++) {
      const v = consist.vehicles[i];
      v.segId = curSeg;
      v.dist = curDist;
      v.segDir = curDir;
      v.derailTilt = 0;
      v.derailOffsetX = 0;
      v.derailOffsetY = 0;

      const tf = getVehicleTransform(this.network, v);
      v.x = tf.x;
      v.y = tf.y;
      v.z = tf.z;
      v.angle = tf.angle;
      v.slope = tf.slope || 0;

      if (i < consist.vehicles.length - 1) {
        const nextV = consist.vehicles[i + 1];
        const spacing = (v.length + nextV.length) * 0.5 + 3.5;
        const stepped = stepAlongTrack(this.network, curSeg, curDist, curDir, -spacing);
        curSeg = stepped.segId;
        curDist = stepped.dist;
        curDir = stepped.segDir;
      }
    }
  }

  rerailTrain(train) {
    train.derailed = false;
    train.derailReason = '';
    train.speed = 0;
    train.throttle = 0;
    train.dir = 0;
    if (train.initialPlacement.segId === 'sh_bay_1' && train.vehicles.length > 2 && this.network.segments.has('p3_plat')) {
      this.placeConsist(train, 'p3_plat', 175, 1);
    } else {
      this.placeConsist(train, train.initialPlacement.segId, train.initialPlacement.dist, train.initialPlacement.segDir);
    }
  }

  attachDuchessCoaches(minCoaches = 2) {
    const duchess = this.trains.find(t => t.id === 'duchess');
    if (!duchess) return false;
    let coachCount = duchess.vehicles.filter(v => v.kind.startsWith('coach_')).length;
    if (coachCount >= minCoaches) return false;

    let added = 0;
    for (let i = 0; i < this.looseConsists.length && coachCount < minCoaches; ) {
      const lc = this.looseConsists[i];
      const cIdx = lc.vehicles.findIndex(v => v.kind === 'coach_lms');
      if (cIdx >= 0) {
        const [coach] = lc.vehicles.splice(cIdx, 1);
        duchess.vehicles.push(coach);
        coachCount++;
        added++;
        if (lc.vehicles.length === 0) {
          this.looseConsists.splice(i, 1);
          continue;
        }
      } else {
        i++;
      }
    }

    while (coachCount < minCoaches) {
      const num = coachCount + 1;
      duchess.vehicles.push(createVehicle('coach_lms', `Coronation Scot ${num}`));
      coachCount++;
      added++;
    }

    return added > 0;
  }

  _nextLooseId() {
    this._looseSeq = (this._looseSeq || 0) + 1;
    const cryptoObj = globalThis.crypto;
    if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      cryptoObj.getRandomValues(buf);
      return `loose_${Date.now()}_${buf[0].toString(36)}_${this._looseSeq}`;
    }
    return `loose_${Date.now()}_${this._looseSeq}`;
  }

  uncoupleRear(train) {
    // Keep at least the locomotive (and tender for steam locos if only 2 left)
    const minKeep = train.type === 'steam' ? 2 : 1;
    if (train.vehicles.length <= minKeep) return null;

    const last = train.vehicles[train.vehicles.length - 1];
    const lastIsLoco = last.kind.startsWith('loco_') || last.kind.startsWith('tender_');
    const detached = lastIsLoco ? train.vehicles.shift() : train.vehicles.pop();
    this.looseConsists.push({
      id: this._nextLooseId(),
      vehicles: [detached]
    });
    this.audio.playCouple();
    return detached;
  }

  triggerDerailment(train, reason) {
    if (train.derailed) return;
    train.derailed = true;
    train.derailReason = reason;
    train.speed = 0;
    train.throttle = 0;
    for (const v of train.vehicles) {
      v.derailTilt = (Math.random() - 0.5) * 0.34;
      v.derailOffsetX = (Math.random() - 0.5) * 7;
      v.derailOffsetY = (Math.random() - 0.5) * 7;
    }
    const lead = train.vehicles[0];
    this.spawnSparks(lead.x, lead.y - lead.z * 0.6);
    this.audio.playDerail();
  }

  spawnSparks(x, y) {
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 65;
      this.particles.push({
        kind: 'spark',
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        size: 2 + Math.random() * 2.5
      });
    }
  }

  spawnSmoke(x, y, opts = {}) {
    // Cap particle pool for low-end devices / Chromebooks
    const maxParticles = 140;
    if (this.particles.length >= maxParticles) {
      const idx = this.particles.findIndex(p => p.kind !== 'spark');
      if (idx >= 0) this.particles.splice(idx, 1);
      else this.particles.shift();
    }
    const kind = opts.kind || 'smoke';
    const lifeScale = opts.lifeScale || 1;
    const windX = opts.windX || 0;
    const density = opts.density !== undefined ? opts.density : 0.7;
    let baseLife;
    if (kind === 'diesel_smoke') baseLife = 0.8 + Math.random() * 0.45;
    else if (kind === 'whistle_steam') baseLife = 0.9 + Math.random() * 0.4;
    else if (kind === 'steam_wisp') baseLife = 1.6 + Math.random() * 0.8;
    else baseLife = 1.35 + Math.random() * 0.75;
    const maxLife = baseLife * lifeScale;
    const sizeBase = kind === 'diesel_smoke' ? (2.8 + density * 2.2)
      : (kind === 'whistle_steam' ? (2.2 + Math.random() * 1.4)
      : (kind === 'steam_wisp' ? (2.6 + Math.random() * 1.6)
      : (3.8 + density * 2.6 + Math.random() * 2.0)));
    this.particles.push({
      kind,
      density,
      x: x + (Math.random() - 0.5) * (kind === 'whistle_steam' ? 1.5 : 3.2),
      y: y + (Math.random() - 0.5) * 2.2,
      vx: opts.vx !== undefined ? opts.vx : ((Math.random() - 0.5) * (kind === 'diesel_smoke' ? 5 : 7) + windX * 0.35),
      vy: opts.vy !== undefined ? opts.vy : (kind === 'diesel_smoke' ? -24 - Math.random() * 12 : (kind === 'whistle_steam' ? -36 - Math.random() * 14 : (kind === 'steam_wisp' ? -10 - Math.random() * 6 : -18 - density * 14 - Math.random() * 10))),
      windX,
      life: maxLife,
      maxLife,
      size: sizeBase
    });
  }

  triggerWhistleSteam(train) {
    if (!train || train.type !== 'steam' || train.derailed) return;
    const loco = train.vehicles.find(v => v.kind.startsWith('loco_')) || train.vehicles[0];
    if (!loco) return;
    const wx = loco.x - Math.cos(loco.angle) * 6.5;
    const wy = loco.y - loco.z * 0.65 - Math.sin(loco.angle) * 6.5 - 7.5;
    for (let i = 0; i < 7; i++) {
      this.spawnSmoke(wx, wy, {
        kind: 'whistle_steam',
        density: 0.9,
        lifeScale: 1.05,
        windX: 2.5,
        vx: (Math.random() - 0.5) * 6 + Math.cos(loco.angle) * (train.speed * 0.08),
        vy: -32 - Math.random() * 18
      });
    }
  }

  loadYardCoalWagons() {
    const coalWagons = [];
    const collect = (list) => {
      for (const item of list) {
        for (const v of item.vehicles) {
          if (v.kind === 'wagon_coal' && v.segId && v.segId.startsWith('yd_')) {
            coalWagons.push(v);
          }
        }
      }
    };
    collect(this.trains);
    collect(this.looseConsists);
    if (coalWagons.length === 0) return { ok: false, count: 0 };
    const needFill = coalWagons.some(v => (v.coalLoad || 0) < 0.9);
    const nextLoad = needFill ? 1.0 : 0.1;
    for (const v of coalWagons) v.coalLoad = nextLoad;
    if (this.audio && this.audio.playRefill) this.audio.playRefill();
    return {
      ok: true,
      action: needFill ? 'loaded' : 'unloaded',
      count: coalWagons.length
    };
  }

  getNextSignalForTrain(train) {
    const lead = train.vehicles[0];
    if (!lead || !lead.segId) return null;
    const travelDir = (train.dir < 0 ? -1 : 1) * lead.segDir;
    let best = null;
    let bestDist = Infinity;
    for (const sig of this.network.signals) {
      if (sig.segId === lead.segId) {
        const d = (sig.dist - lead.dist) * travelDir;
        if (d > 4 && d < 160 && d < bestDist) {
          bestDist = d;
          best = { sig, dist: d };
        }
      }
    }
    return best;
  }

  addVehicleToTrain(train, kind, label) {
    if (!train || train.vehicles.length >= 8) return null;
    const v = createVehicle(kind, label || kind);
    train.vehicles.push(v);
    const lead = train.vehicles[0];
    this.placeConsist(train, lead.segId, lead.dist, lead.segDir);
    this.audio.playCouple();
    return v;
  }

  spawnYardConsist(kind, label) {
    const sidings = [
      { segId: 'yd_s1', dist: 120, segDir: -1 },
      { segId: 'yd_s4', dist: 195, segDir: -1 },
      { segId: 'yd_s3', dist: 95, segDir: -1 },
      { segId: 'yd_s2', dist: 165, segDir: -1 }
    ];
    const slot = sidings[this.looseConsists.length % sidings.length];
    const v = createVehicle(kind, label || kind);
    if (v.kind === 'wagon_coal') v.coalLoad = 0.15;
    const lc = {
      id: this._nextLooseId(),
      vehicles: [v]
    };
    this.placeConsist(lc, slot.segId, slot.dist, slot.segDir);
    this.looseConsists.push(lc);
    this.audio.playCouple();
    return lc;
  }

  spotOnTurntable(train) {
    if (!train || train.derailed) return false;
    // Auto-uncouple any trailing coaches/wagons so only the locomotive (and tender, if steam) fits on the turntable bridge
    const keepCount = (train.vehicles.length >= 2 && train.vehicles[1].kind.startsWith('tender_')) ? 2 : 1;
    if (train.vehicles.length > keepCount) {
      const detached = train.vehicles.splice(keepCount);
      this.looseConsists.push({
        id: this._nextLooseId(),
        vehicles: detached
      });
      if (this.onEvent) this.onEvent(`Uncoupled ${detached.length} coach(es) before spotting ${train.name} on turntable`);
    }
    // Align P15 and Turntable to Approach (0°) and center consist on full-diameter bridge
    const p15 = this.network.turnouts.get('i_shed_jct');
    if (p15) p15.state = 'diverging';
    const appAngle = this.network.turntable.positions[0].angle;
    this.network.turntable.index = 0;
    this.network.turntable.targetAngle = appAngle;
    this.network.turntable.currentAngle = appAngle;
    train.speed = 0;
    train.throttle = 0;
    train.dir = 0;
    train.autoDriver = false;
    const bridgeSeg = this.network.segments.get('tt_bridge');
    const bridgeLen = bridgeSeg ? bridgeSeg.length : 88;
    let leadDist = bridgeLen * 0.5;
    if (train.vehicles.length >= 2) {
      const v0 = train.vehicles[0];
      const v1 = train.vehicles[1];
      const spacing = (v0.length + v1.length) * 0.5 + 3.5;
      leadDist = bridgeLen * 0.5 + (spacing + v1.length * 0.5 - v0.length * 0.5) * 0.5;
    }
    this.placeConsist(train, 'tt_bridge', leadDist, 1);
    this.audio.playPointSnap();
    return true;
  }

  refillSteam(preferredTrain, kind = 'both') {
    const waterSegs = new Set(['tt_bridge', 'sh_bay_1', 'sh_bay_2', 'sh_to_tt']);
    const coalSegs = new Set(['yd_s1', 'yd_s2', 'yd_s3', 'yd_s4', 'yd_sw_2', 'yd_sw_3', 'yd_sw_4', 'yd_entry']);
    const validSegs = kind === 'water' ? waterSegs : (kind === 'coal' ? coalSegs : null);

    const isAtStation = (tr) => {
      if (!tr || tr.derailed || !tr.vehicles.length) return false;
      if (!validSegs) return true;
      return tr.vehicles.some(v => validSegs.has(v.segId));
    };

    // Check preferred (selected) train first, otherwise any steam loco parked at the servicing point
    let target = (preferredTrain && isAtStation(preferredTrain))
      ? preferredTrain
      : this.trains.find(t => t.type === 'steam' && isAtStation(t));

    if (!target) {
      if (kind === 'water') {
        return { ok: false, message: 'No locomotive at Engine Shed / Turntable — spot a steam loco there to take water!' };
      }
      if (kind === 'coal') {
        return { ok: false, message: 'No steam locomotive in Goods Yard — drive a steam loco to Sidings 1–4 to load coal!' };
      }
      return { ok: false, message: 'No steam locomotive available to service.' };
    }

    if (target.type !== 'steam') {
      return { ok: false, message: `${target.name} is a diesel — only steam locomotives take ${kind}!` };
    }

    if (Math.abs(target.speed) > 8) {
      return { ok: false, message: `Stop ${target.name} before taking ${kind}!` };
    }

    if (kind === 'water' || kind === 'both') target.water = 100;
    if (kind === 'coal' || kind === 'both') target.coal = 100;
    if (this.audio && this.audio.playRefill) this.audio.playRefill();
    return { ok: true, train: target, message: `${target.name}: Refilled ${kind.toUpperCase()} to 100%!` };
  }

  update(dt, atmosphere = 'daylight') {
    // 1. Update train physics & track movement
    for (const train of this.trains) {
      if (train.derailed || train.offStage) continue;
      if (train.type === 'steam') {
        if (train.coal === undefined) train.coal = 100;
        if (train.water === undefined) train.water = 100;
        if (Math.abs(train.speed) > 1) {
          train.coal = Math.max(5, train.coal - Math.abs(train.speed) * dt * 0.012);
          train.water = Math.max(5, train.water - Math.abs(train.speed) * dt * 0.018);
        }
      }

      if (train._guardWaveTimer > 0) train._guardWaveTimer = Math.max(0, train._guardWaveTimer - dt);

      const lead = train.vehicles[0];
      const leadSeg = lead ? this.network.segments.get(lead.segId) : null;

      // AI Auto-Driver + Station Stops
      let effectiveThrottle = train.throttle;
      let effectiveDir = train.dir;
      if (train.autoDriver) {
        effectiveDir = 1;
        train.dir = 1;
        if (train.service) {
          // Timetable services manage their own calls, dwell and platform stops.
          effectiveThrottle = Math.max(train.throttle, 62);
        } else if (train.stationDwell > 0) {
          train.stationDwell -= dt;
          effectiveThrottle = 0;
          if (train.stationDwell <= 0) {
            train.stationDwell = 0;
            this.audio.playGuardWhistle();
            train._guardWaveTimer = 3.2;
            train._guardWaveSeg = lead ? lead.segId : null;
            if (this.onEvent) this.onEvent(`${train.name} departing station`);
          }
        } else {
          effectiveThrottle = Math.max(train.throttle, 62);
          if (leadSeg && leadSeg.isPlatform) {
            const mid = leadSeg.length * 0.55;
            if (train._lastStationSeg !== leadSeg.id && Math.abs(lead.dist - mid) < 26) {
              train._lastStationSeg = leadSeg.id;
              train.stationDwell = 3.5;
              effectiveThrottle = 0;
              if (this.audio && this.audio.playStationChime) this.audio.playStationChime();
              if (this.onEvent) this.onEvent(`${train.name} arrived at station`);
            }
          } else if (leadSeg && !leadSeg.isPlatform) {
            train._lastStationSeg = null;
          }
        }
      }

      // Route interlocking / signaller hold: stop at the protecting signal.
      const routeHold = !!train.routeHold || !!train.destinationHold;
      if (routeHold && effectiveDir !== 0) effectiveThrottle = 0;

      // Precise platform stop target used by timetable services.
      let stopHold = false;
      if (train.stopTarget && lead) {
        const target = train.stopTarget;
        if (lead.segId === target.segId) {
          const travelSign = (train.dir < 0 ? -1 : 1) * lead.segDir;
          const remaining = (target.dist - lead.dist) * travelSign;
          if (remaining <= 2) {
            train.speed = 0;
            train.stopReached = true;
            effectiveThrottle = 0;
            stopHold = true;
          } else if (Math.abs(train.speed) > 0.5) {
            const brakeDist = (train.speed * train.speed) / (2 * 28 * 1.45) + 8;
            if (remaining < brakeDist) {
              effectiveThrottle = 0;
              stopHold = true;
            }
          }
        }
      }

      // Automatic Train Protection (ATP) — brake smoothly before Red signals.
      // A train already holding a reserved route is protected by the signaller,
      // so red aspects ahead of a set route must not stop it.
      let atpHold = false;
      if ((this.atpEnabled || train.autoDriver) && effectiveDir !== 0) {
        const nextSig = this.getNextSignalForTrain(train);
        if (nextSig && nextSig.sig.aspect === 'red' && nextSig.dist < 42 && !train.route) {
          atpHold = true;
          effectiveThrottle = 0;
        }
      }

      const targetSpeed = effectiveDir * (effectiveThrottle / 100) * train.maxSpeed;
      const accel = train.type === 'shunter' ? 42 : 28;
      const brakeMult = (atpHold || routeHold || stopHold) ? 2.8 : 1.35;
      if (train.speed < targetSpeed) {
        train.speed = Math.min(targetSpeed, train.speed + accel * dt);
      } else if (train.speed > targetSpeed) {
        train.speed = Math.max(targetSpeed, train.speed - accel * brakeMult * dt);
      }

      // Wheel-slip sparks when accelerating hard from low speed
      if (effectiveThrottle >= 85 && Math.abs(train.speed) > 1 && Math.abs(train.speed) < 18 && lead && Math.random() < dt * 8) {
        this.particles.push({
          kind: 'spark',
          x: lead.x + (Math.random() - 0.5) * 6,
          y: lead.y + (Math.random() - 0.5) * 4,
          vx: (Math.random() - 0.5) * 28,
          vy: -12 - Math.random() * 14,
          life: 0.25,
          maxLife: 0.25,
          size: 1.8
        });
      }

      // Curve & Crossover Overspeed Derailment (when Realism Overspeed is enabled)
      if (this.overspeedEnabled && lead && Math.abs(train.speed) > 42) {
        const sid = lead.segId || '';
        if (sid.startsWith('xo_') && Math.abs(train.speed) > 56) {
          this.triggerDerailment(train, 'Overspeed derailment on crossover!');
          continue;
        }
        if ((sid.startsWith('yd_sw_') || sid.startsWith('sh_')) && Math.abs(train.speed) > 42) {
          this.triggerDerailment(train, 'Overspeed derailment on tight yard curve!');
          continue;
        }
      }

      if (Math.abs(train.speed) > 0.05) {
        const delta = train.speed * dt;
        // Move lead vehicle (or rear if reversing, checking both ends for derailment/buffers)
        const rear = train.vehicles[train.vehicles.length - 1];

        const stepOpts = { absSpeed: Math.abs(train.speed), allowSpring: true };
        const leadStep = stepAlongTrack(this.network, lead.segId, lead.dist, lead.segDir, delta, stepOpts);
        if (leadStep.derailReason) {
          this.triggerDerailment(train, leadStep.derailReason);
          continue;
        }
        if (leadStep.hitBuffer) {
          if (Math.abs(train.speed) > 20) {
            this.triggerDerailment(train, 'Hit buffer stop at excessive speed!');
          } else {
            train.speed = 0;
            train.throttle = 0;
          }
          continue;
        }

        // Check rear end when reversing
        if (delta < 0 && train.vehicles.length > 1) {
          const rearStep = stepAlongTrack(this.network, rear.segId, rear.dist, rear.segDir, delta, stepOpts);
          if (rearStep.derailReason) {
            this.triggerDerailment(train, rearStep.derailReason);
            continue;
          }
          if (rearStep.hitBuffer) {
            if (Math.abs(train.speed) > 20) {
              this.triggerDerailment(train, 'Backed into buffer stop too fast!');
            } else {
              train.speed = 0;
              train.throttle = 0;
            }
            continue;
          }
          // Gentle virtual pit-wall bumper when reversing toward an unaligned turntable bridge end
          if (rearStep.segId === 'tt_bridge') {
            const bridgeSeg = this.network.segments.get('tt_bridge');
            const bridgeLen = bridgeSeg ? bridgeSeg.length : 88;
            const rDirSign = delta * rearStep.segDir;
            const rEnd = rDirSign < 0 ? 'A' : 'B';
            const rMargin = Math.min(16, rear.length * 0.42);
            const { pos, aligned } = this.network.getTurntableAlignment();
            const rEndAligned = aligned && pos && pos.bridgeEnd === rEnd;
            if (!rEndAligned && (rEnd === 'A' ? rearStep.dist < rMargin : rearStep.dist > bridgeLen - rMargin)) {
              train.speed = 0;
              train.throttle = 0;
              continue;
            }
          }
        }

        // Gentle virtual pit-wall bumper when moving forward toward an unaligned turntable bridge end
        if (delta > 0 && leadStep.segId === 'tt_bridge') {
          const bridgeSeg = this.network.segments.get('tt_bridge');
          const bridgeLen = bridgeSeg ? bridgeSeg.length : 88;
          const dirSign = delta * leadStep.segDir;
          const targetEnd = dirSign < 0 ? 'A' : 'B';
          const margin = Math.min(20, lead.length * 0.42);
          const { pos, aligned } = this.network.getTurntableAlignment();
          const endAligned = aligned && pos && pos.bridgeEnd === targetEnd;
          if (!endAligned && (targetEnd === 'A' ? leadStep.dist < margin : leadStep.dist > bridgeLen - margin)) {
            leadStep.dist = targetEnd === 'A' ? margin : bridgeLen - margin;
            train.speed = 0;
            train.throttle = 0;
            this.placeConsist(train, leadStep.segId, leadStep.dist, leadStep.segDir);
            continue;
          }
        }

        // Place entire consist smoothly from new lead position
        this.placeConsist(train, leadStep.segId, leadStep.dist, leadStep.segDir);
      } else {
        // Refresh transforms (e.g. if sitting on rotating turntable)
        for (const v of train.vehicles) {
          const tf = getVehicleTransform(this.network, v);
          v.x = tf.x;
          v.y = tf.y;
          v.z = tf.z;
          v.angle = tf.angle;
          v.slope = tf.slope || 0;
        }
      }
    }

    // Refresh loose consists if sitting on the rotating turntable
    for (const lc of this.looseConsists) {
      for (const v of lc.vehicles) {
        const seg = this.network.segments.get(v.segId);
        if (seg && seg.isTurntableBridge) {
          const tf = getVehicleTransform(this.network, v);
          v.x = tf.x;
          v.y = tf.y;
          v.z = tf.z;
          v.angle = tf.angle;
          v.slope = tf.slope || 0;
        }
      }
    }

    // 2. Check coupling with loose wagons & train-to-train collisions
    for (const train of this.trains) {
      if (train.derailed || train.offStage || Math.abs(train.speed) < 0.2) continue;

      const lead = train.vehicles[0];
      const rear = train.vehicles[train.vehicles.length - 1];

      // Check loose consists (exact buffer-to-buffer OBB across all vehicles in consist)
      for (let i = this.looseConsists.length - 1; i >= 0; i--) {
        const lc = this.looseConsists[i];
        const movingForward = train.speed > 0;
        const activeEnd = movingForward ? lead : rear;

        let hitIdx = -1;
        for (let k = 0; k < lc.vehicles.length; k++) {
          if (vehiclesOverlap2D(activeEnd, lc.vehicles[k])) {
            hitIdx = k;
            break;
          }
        }

        if (hitIdx !== -1) {
          if (Math.abs(train.speed) < 28) {
            const ordered = lc.vehicles.slice();
            if (movingForward) {
              // Couple onto front buffer: contacted wagon sits directly ahead of lead
              if (hitIdx === 0 && ordered.length > 1) ordered.reverse();
              const combined = ordered.concat(train.vehicles);
              let totalAdvance = 0;
              for (let k = 0; k < ordered.length; k++) {
                totalAdvance += (combined[k].length + combined[k + 1].length) * 0.5 + 3.5;
              }
              const newLeadPos = stepAlongTrack(
                this.network,
                lead.segId,
                lead.dist,
                lead.segDir,
                totalAdvance
              );
              train.vehicles = combined;
              this.looseConsists.splice(i, 1);
              this.placeConsist(train, newLeadPos.segId, newLeadPos.dist, newLeadPos.segDir);
            } else {
              // Couple onto rear buffer: contacted wagon sits directly behind rear
              if (hitIdx === ordered.length - 1 && ordered.length > 1) ordered.reverse();
              for (const w of ordered) {
                train.vehicles.push(w);
              }
              this.looseConsists.splice(i, 1);
              this.placeConsist(train, lead.segId, lead.dist, lead.segDir);
            }
            train.speed = 0;
            this.audio.playCouple();
            if (this.onEvent) this.onEvent(`Coupled ${lc.vehicles.length} wagon(s) to ${train.name}`);
            break;
          } else {
            this.triggerDerailment(train, 'Collided with loose rolling stock at high speed!');
            break;
          }
        }
      }

      // Check train-to-train collisions (2D OBB buffer-to-buffer check)
      for (const other of this.trains) {
        if (other === train || other.offStage) continue;
        for (const ov of other.vehicles) {
          for (const tv of [lead, rear]) {
            if (vehiclesOverlap2D(tv, ov)) {
              this.triggerDerailment(train, `Collision with ${other.name}!`);
              this.triggerDerailment(other, `Collision with ${train.name}!`);
              break;
            }
          }
          if (train.derailed) break;
        }
      }
    }

    // 3. Wheel-synced steam chuffs, idle wisps & throttle-weighted diesel exhaust
    const windX = atmosphere === 'rainy_night' ? 9 : (atmosphere === 'winter_snow' ? 5 : 2.5);
    const lifeScale = (atmosphere === 'winter_snow' || atmosphere === 'morning') ? 1.45 : 1.0;
    for (const tr of this.trains) {
      if (tr.derailed || tr.offStage) continue;
      if (tr.type === 'steam') {
        const loco = tr.vehicles.find(v => v.kind.startsWith('loco_')) || tr.vehicles[0];
        if (!loco) continue;
        const chimX = loco.x + Math.cos(loco.angle) * 11;
        const chimY = loco.y - loco.z * 0.65 + Math.sin(loco.angle) * 11 - 7.5;
        const absSpd = Math.abs(tr.speed);
        if (absSpd > 1.5) {
          // 4 chuffs per wheel revolution tied to wheel phase
          tr._chuffPhase = (tr._chuffPhase || 0) + absSpd * dt * 0.19;
          if (tr._chuffPhase >= 1) {
            tr._chuffPhase -= Math.floor(tr._chuffPhase);
            const throttleFrac = Math.max(0.25, Math.min(1, tr.throttle / 100));
            this.spawnSmoke(chimX, chimY, {
              kind: 'smoke',
              density: 0.45 + throttleFrac * 0.55,
              lifeScale,
              windX
            });
          }
        } else {
          // Gentle idle wisps when stationary
          tr._smokeTimer = (tr._smokeTimer || 0) + dt * 1.4;
          if (tr._smokeTimer >= 1) {
            tr._smokeTimer -= 1;
            this.spawnSmoke(chimX, chimY, {
              kind: 'steam_wisp',
              density: 0.35,
              lifeScale,
              windX
            });
          }
        }
      } else {
        const absSpd = Math.abs(tr.speed);
        const hardAccel = (tr.throttle >= 45 && absSpd < 40) || tr.throttle >= 75;
        const rate = hardAccel ? 6.5 : (tr.throttle >= 25 ? 2.2 : 0);
        if (rate > 0) {
          tr._dieselSmokeTimer = (tr._dieselSmokeTimer || 0) + dt * rate;
          if (tr._dieselSmokeTimer >= 1) {
            tr._dieselSmokeTimer -= 1;
            const loco = tr.vehicles.find(v => v.kind.startsWith('loco_')) || tr.vehicles[0];
            if (loco) {
              const exY = loco.y - loco.z * 0.65 - 7.5;
              this.spawnSmoke(loco.x, exY, {
                kind: 'diesel_smoke',
                density: hardAccel ? 0.92 : 0.42,
                lifeScale: hardAccel ? 1.1 : 0.85,
                windX
              });
            }
          }
        }
      }
    }

    // 3B. Royal Mail TPO pick-up & drop-off mailbag apparatus (Outer South o_bot_2)
    if (this.mailApparatus) {
      const ma = this.mailApparatus;
      if (!ma.pickup.hasPouch) {
        ma.pickup.cooldown = Math.max(0, ma.pickup.cooldown - dt);
        if (ma.pickup.cooldown <= 0) ma.pickup.hasPouch = true;
      }
      if (ma.dropoff.hasDroppedPouch) {
        ma.dropoff.clearTimer = Math.max(0, ma.dropoff.clearTimer - dt);
        if (ma.dropoff.clearTimer <= 0) ma.dropoff.hasDroppedPouch = false;
      }
      for (const tr of this.trains) {
        if (tr.derailed) continue;
        const absSpeed = Math.abs(tr.speed || 0);
        const mph = Math.round(absSpeed * 1.15);
        for (const v of tr.vehicles) {
          if (v.kind !== 'coach_tpo') continue;
          if (v._mailHintCd > 0) v._mailHintCd = Math.max(0, v._mailHintCd - dt);
          if (v.segId === ma.pickup.segId) {
            const nearPickup = Math.abs(v.dist - ma.pickup.dist) < 52;
            const nearDrop = Math.abs(v.dist - ma.dropoff.dist) < 52 && !!v.hasMailBag;
            v.tpoNetOpen = nearPickup || nearDrop;

            // Pick-up catch at dist = 95
            if (Math.abs(v.dist - ma.pickup.dist) < 11 && ma.pickup.hasPouch && !v.hasMailBag) {
              if (absSpeed >= 18) {
                if (this.overspeedEnabled && absSpeed > 82) {
                  ma.pickup.hasPouch = false;
                  ma.pickup.cooldown = 8.0;
                  if (this.onEvent) this.onEvent(`Too fast! Royal Mail pouch missed at ${mph} mph — slow to 30–75% throttle.`);
                } else {
                  v.hasMailBag = true;
                  ma.pickup.hasPouch = false;
                  ma.pickup.cooldown = 8.0;
                  ma.collected += 1;
                  if (this.audio && this.audio.playMailCatch) this.audio.playMailCatch();
                  if (this.onEvent) this.onEvent(`Royal Mail pouch collected at ${mph} mph! (${ma.collected} total)`);
                }
              } else if (absSpeed > 1.5 && !(v._mailHintCd > 0)) {
                v._mailHintCd = 6.0;
                if (this.onEvent) this.onEvent('Too slow for mail catch — pass at 30–75% throttle!');
              }
            }

            // Drop-off delivery at dist = 325
            if (Math.abs(v.dist - ma.dropoff.dist) < 11 && v.hasMailBag && absSpeed >= 12) {
              v.hasMailBag = false;
              ma.dropoff.hasDroppedPouch = true;
              ma.dropoff.clearTimer = 8.0;
              ma.delivered += 1;
              if (this.audio && this.audio.playMailCatch) this.audio.playMailCatch();
              if (this.onEvent) this.onEvent(`Royal Mail pouch set down at lineside net! (${ma.delivered} delivered)`);
            }
          } else {
            v.tpoNetOpen = false;
          }
        }
      }
    }

    // 4. Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke' || p.kind === 'diesel_smoke' || p.kind === 'steam_wisp' || p.kind === 'whistle_steam') {
        const grow = p.kind === 'diesel_smoke' ? 4.8 : (p.kind === 'whistle_steam' ? 5.2 : (p.kind === 'steam_wisp' ? 3.8 : 6.8));
        p.size += dt * grow;
        p.vx = p.vx * 0.98 + (p.windX || 0) * dt * 0.45;
      } else {
        p.vy += 90 * dt; // gravity for sparks
      }
    }
  }
}
