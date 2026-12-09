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

export function getVehicleTransform(network, vehicle) {
  const seg = network.segments.get(vehicle.segId);
  if (!seg) return { x: 0, y: 0, z: 0, angle: 0 };

  if (seg.isTurntableBridge && network.turntable) {
    const tt = network.turntable;
    const baseP = seg.sampleAtDistance(Math.max(0, Math.min(seg.length, vehicle.dist)));
    let x = baseP.x;
    let y = baseP.y;
    const z = baseP.z;
    let angle = vehicle.segDir >= 0 ? baseP.angle : baseP.angle + Math.PI;

    const baseAngle = vehicle.segId === 'tt_bridge_app'
      ? (vehicle.ttBaseAngle !== undefined ? vehicle.ttBaseAngle : tt.positions[0].angle)
      : (vehicle.segId === 'tt_bridge_b1' ? tt.positions[1].angle : tt.positions[2].angle);
    const delta = tt.currentAngle - baseAngle;
    if (Math.abs(delta) > 1e-5) {
      const dx = x - tt.cx;
      const dy = y - tt.cy;
      const cosD = Math.cos(delta);
      const sinD = Math.sin(delta);
      x = tt.cx + dx * cosD - dy * sinD;
      y = tt.cy + dx * sinD + dy * cosD;
      angle += delta;
    }
    return { x, y, z, angle };
  }

  const halfWb = vehicle.wheelbase * 0.5;
  const front = stepAlongTrack(network, vehicle.segId, vehicle.dist, vehicle.segDir, halfWb);
  const rear = stepAlongTrack(network, vehicle.segId, vehicle.dist, vehicle.segDir, -halfWb);

  const pf = network.segments.get(front.segId).sampleAtDistance(front.dist);
  const pr = network.segments.get(rear.segId).sampleAtDistance(rear.dist);

  const x = (pf.x + pr.x) * 0.5;
  const y = (pf.y + pr.y) * 0.5;
  const z = (pf.z + pr.z) * 0.5;
  const angle = Math.atan2(pf.y - pr.y, pf.x - pr.x);

  return { x, y, z, angle };
}

export function createVehicle(kind, label) {
  const specs = {
    loco_a3:       { length: 34, wheelbase: 22, color: '#3b8c36', trim: '#d4af37', roof: '#1c1f1d' },
    tender_a3:     { length: 22, wheelbase: 14, color: '#3b8c36', trim: '#d4af37', roof: '#1c1f1d' },
    loco_a4:       { length: 35, wheelbase: 22, color: '#1e5aa8', trim: '#d4af37', roof: '#182436' },
    tender_a4:     { length: 22, wheelbase: 14, color: '#1e5aa8', trim: '#d4af37', roof: '#182436' },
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
    coach_hst:     { length: 36, wheelbase: 24, color: '#1b4985', trim: '#f2f0e6', roof: '#5a6066' }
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
    angle: 0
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
      }
    ];

    // Loose wagons in Goods Yard Sidings 1, 3, 4 ready for shunting!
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
        initialPlacement: { segId: 'yd_s4', dist: 130, segDir: -1 }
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
    this.placeConsist(train, train.initialPlacement.segId, train.initialPlacement.dist, train.initialPlacement.segDir);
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
    const kind = opts.kind || 'smoke';
    const lifeScale = opts.lifeScale || 1;
    const windX = opts.windX || 0;
    const baseLife = kind === 'diesel_smoke' ? (0.7 + Math.random() * 0.4) : (1.3 + Math.random() * 0.7);
    const maxLife = baseLife * lifeScale;
    this.particles.push({
      kind,
      x: x + (Math.random() - 0.5) * 4,
      y: y + (Math.random() - 0.5) * 3,
      vx: (Math.random() - 0.5) * (kind === 'diesel_smoke' ? 5 : 8) + windX * 0.35,
      vy: (kind === 'diesel_smoke' ? -22 - Math.random() * 12 : -16 - Math.random() * 14),
      windX,
      life: maxLife,
      maxLife,
      size: kind === 'diesel_smoke' ? (2.6 + Math.random() * 1.6) : (4 + Math.random() * 3)
    });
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
    // Align P15 and Turntable to Approach (0°) and spot loco dead-center on bridge pivot (dist=42 -> tt_center)
    const p15 = this.network.turnouts.get('i_shed_jct');
    if (p15) p15.state = 'diverging';
    this.network.turntable.index = 0;
    this.network.turntable.targetAngle = 0;
    this.network.turntable.currentAngle = 0;
    train.speed = 0;
    train.throttle = 0;
    train.dir = 0;
    train.autoDriver = false;
    this.placeConsist(train, 'tt_bridge_app', 42, 1);
    for (const v of train.vehicles) v.ttBaseAngle = 0;
    this.audio.playPointSnap();
    return true;
  }

  refillSteam(preferredTrain, kind = 'both') {
    const waterSegs = new Set(['tt_bridge_app', 'tt_bridge_b1', 'tt_bridge_b2', 'sh_bay_1', 'sh_bay_2', 'sh_to_tt']);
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
      if (train.derailed) continue;
      if (train.type === 'steam') {
        if (train.coal === undefined) train.coal = 100;
        if (train.water === undefined) train.water = 100;
        if (Math.abs(train.speed) > 1) {
          train.coal = Math.max(5, train.coal - Math.abs(train.speed) * dt * 0.012);
          train.water = Math.max(5, train.water - Math.abs(train.speed) * dt * 0.018);
        }
      }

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
        }
      }
    }

    // Sync turntable 180-degree orientation when aligned with Approach (0° or 180°)
    const tt = this.network.turntable;
    if (tt) {
      for (const train of this.trains) {
        for (const v of train.vehicles) {
          if (v.segId === 'tt_bridge_app') {
            if (v.ttBaseAngle === undefined) {
              const dPi = Math.abs(Math.atan2(Math.sin(tt.currentAngle - Math.PI), Math.cos(tt.currentAngle - Math.PI)));
              v.ttBaseAngle = dPi < 0.25 ? Math.PI : 0;
            }
          } else {
            v.ttBaseAngle = undefined;
          }
        }
        if (train.vehicles.length > 0 && train.vehicles.every(v => v.segId === 'tt_bridge_app')) {
          const curPos = tt.positions[tt.index];
          const wantAngle = curPos && curPos.nodeId === 'tt_app' ? curPos.angle : null;
          if (wantAngle !== null && train.vehicles[0].ttBaseAngle !== wantAngle) {
            const angErr = Math.abs(Math.atan2(
              Math.sin(tt.currentAngle - wantAngle),
              Math.cos(tt.currentAngle - wantAngle)
            ));
            if (angErr < 0.04) {
              for (const v of train.vehicles) {
                v.segDir = -v.segDir;
                v.ttBaseAngle = wantAngle;
              }
              if (train.vehicles.length > 1) {
                this.placeConsist(train, 'tt_bridge_app', wantAngle === Math.PI ? 10 : 42, train.vehicles[0].segDir);
              } else {
                const tf = getVehicleTransform(this.network, train.vehicles[0]);
                train.vehicles[0].x = tf.x;
                train.vehicles[0].y = tf.y;
                train.vehicles[0].z = tf.z;
                train.vehicles[0].angle = tf.angle;
              }
            }
          }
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
        }
      }
    }

    // 2. Check coupling with loose wagons & train-to-train collisions
    for (const train of this.trains) {
      if (train.derailed || Math.abs(train.speed) < 0.2) continue;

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
        if (other === train) continue;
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

    // 3. Wind-drifted steam smoke & diesel exhaust puffs
    const windX = atmosphere === 'rainy_night' ? 9 : (atmosphere === 'winter_snow' ? 5 : 2.5);
    const lifeScale = (atmosphere === 'winter_snow' || atmosphere === 'morning') ? 1.45 : 1.0;
    for (const tr of this.trains) {
      if (tr.derailed) continue;
      if (tr.type === 'steam') {
        const rate = Math.abs(tr.speed) > 1 ? Math.max(4, Math.abs(tr.speed) * 0.35) : 1.8;
        tr._smokeTimer = (tr._smokeTimer || 0) + dt * rate;
        if (tr._smokeTimer >= 1) {
          tr._smokeTimer -= 1;
          const loco = tr.vehicles.find(v => v.kind.startsWith('loco_')) || tr.vehicles[0];
          const chimX = loco.x + Math.cos(loco.angle) * 11;
          const chimY = loco.y - loco.z * 0.65 + Math.sin(loco.angle) * 11 - 7;
          this.spawnSmoke(chimX, chimY, { kind: 'smoke', lifeScale, windX });
        }
      } else if ((tr.throttle >= 50 && Math.abs(tr.speed) < 35) || tr.throttle >= 80) {
        tr._dieselSmokeTimer = (tr._dieselSmokeTimer || 0) + dt * 6;
        if (tr._dieselSmokeTimer >= 1) {
          tr._dieselSmokeTimer -= 1;
          const loco = tr.vehicles.find(v => v.kind.startsWith('loco_')) || tr.vehicles[0];
          if (loco) {
            const exY = loco.y - loco.z * 0.65 - 7;
            this.spawnSmoke(loco.x, exY, { kind: 'diesel_smoke', lifeScale: 1, windX });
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
      if (p.kind === 'smoke' || p.kind === 'diesel_smoke') {
        p.size += dt * (p.kind === 'diesel_smoke' ? 4.5 : 7);
        p.vx = p.vx * 0.98 + (p.windX || 0) * dt * 0.4;
      } else {
        p.vy += 90 * dt; // gravity for sparks
      }
    }
  }
}
