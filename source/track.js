// Exact Track Network, Spline/Arc-Length Math, Turnouts, Blocks, Signals & Turntable

export const TABLE_WIDTH = 1200;
export const TABLE_HEIGHT = 600;

class TrackSegment {
  constructor(id, nodeA, nodeB, cp1, cp2, opts = {}) {
    this.id = id;
    this.nodeA = nodeA; // id
    this.nodeB = nodeB; // id
    this.cp1 = cp1;     // { x, y, z }
    this.cp2 = cp2;     // { x, y, z }
    this.blockId = opts.blockId || 'main';
    this.isViaduct = !!opts.isViaduct;
    this.isTunnel = !!opts.isTunnel;
    this.isTurntableBridge = !!opts.isTurntableBridge;
    this.isPlatform = !!opts.isPlatform;
    this.isSiding = !!opts.isSiding;
    this.arcSpec = opts.arcSpec || null; // optional exact circle arc { cx, cy, r, a0, a1, z0, z1 }

    this.samples = [];
    this.length = 0;
  }

  buildLUT(nodesMap, steps = 64) {
    const p0 = nodesMap.get(this.nodeA);
    const p3 = nodesMap.get(this.nodeB);
    this.samples = [];
    let totalLen = 0;
    let prev = null;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      let x, y, z;
      if (this.arcSpec) {
        const { cx, cy, r, a0, a1, z0 = 0, z1 = 0 } = this.arcSpec;
        const a = a0 + (a1 - a0) * t;
        x = cx + Math.cos(a) * r;
        y = cy + Math.sin(a) * r;
        z = z0 + (z1 - z0) * t;
      } else {
        const mt = 1 - t;
        const mt2 = mt * mt;
        const t2 = t * t;
        x = mt2 * mt * p0.x + 3 * mt2 * t * this.cp1.x + 3 * mt * t2 * this.cp2.x + t2 * t * p3.x;
        y = mt2 * mt * p0.y + 3 * mt2 * t * this.cp1.y + 3 * mt * t2 * this.cp2.y + t2 * t * p3.y;
        z = mt2 * mt * (p0.z || 0) + 3 * mt2 * t * (this.cp1.z || 0) + 3 * mt * t2 * (this.cp2.z || 0) + t2 * t * (p3.z || 0);
      }

      if (prev) {
        const dx = x - prev.x;
        const dy = y - prev.y;
        totalLen += Math.hypot(dx, dy);
      }
      const pt = { x, y, z, s: totalLen, t };
      this.samples.push(pt);
      prev = pt;
    }

    this.length = Math.max(0.001, totalLen);

    // Compute exact tangents at each sample
    for (let i = 0; i < this.samples.length; i++) {
      const prevPt = this.samples[Math.max(0, i - 1)];
      const nextPt = this.samples[Math.min(this.samples.length - 1, i + 1)];
      const dx = nextPt.x - prevPt.x;
      const dy = nextPt.y - prevPt.y;
      const angle = Math.atan2(dy, dx);
      this.samples[i].angle = angle;
    }
  }

  sampleAtDistance(s) {
    const clamped = Math.max(0, Math.min(this.length, s));
    const arr = this.samples;
    let lo = 0;
    let hi = arr.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (arr[mid].s <= clamped) lo = mid;
      else hi = mid;
    }
    const a = arr[lo];
    const b = arr[hi];
    const span = Math.max(0.0001, b.s - a.s);
    const f = (clamped - a.s) / span;

    // Shortest angle interpolation
    let da = b.angle - a.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;

    return {
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
      z: a.z + (b.z - a.z) * f,
      angle: a.angle + da * f
    };
  }
}

export class TrackNetwork {
  constructor() {
    this.nodes = new Map();
    this.segments = new Map();
    this.turnouts = new Map(); // nodeId -> { id, label, trunkSeg, normalSeg, divergingSeg, state: 'normal'|'diverging', anim: 0..1 }
    this.signals = [];
    this.blocks = new Map();   // blockId -> { id, name, occupied: false }
    const ttAppAngle = Math.PI / 3; // 60° SE radial approach for a single smooth sweep + straight lead
    this.turntable = {
      cx: 268,
      cy: 340,
      radius: 44,
      positions: [
        { label: 'Approach (0°)', angle: ttAppAngle, nodeId: 'tt_app', bridgeEnd: 'A' },
        { label: 'Shed Bay 1', angle: Math.PI * 0.0835, nodeId: 'tt_b1', bridgeEnd: 'B' },
        { label: 'Shed Bay 2', angle: -Math.PI * 0.0835, nodeId: 'tt_b2', bridgeEnd: 'B' },
        { label: 'Approach (180°)', angle: ttAppAngle - Math.PI, nodeId: 'tt_app', bridgeEnd: 'B' }
      ],
      index: 0,
      currentAngle: ttAppAngle,
      targetAngle: ttAppAngle
    };

    this._buildLayout();
  }

  addNode(id, x, y, z = 0, opts = {}) {
    this.nodes.set(id, {
      id, x, y, z,
      isBuffer: !!opts.isBuffer,
      edges: [] // { segId, otherNode, atEnd: 'A'|'B' }
    });
  }

  addStraight(id, nA, nB, opts = {}) {
    const a = this.nodes.get(nA);
    const b = this.nodes.get(nB);
    const cp1 = {
      x: a.x + (b.x - a.x) / 3,
      y: a.y + (b.y - a.y) / 3,
      z: (a.z || 0) + ((b.z || 0) - (a.z || 0)) / 3
    };
    const cp2 = {
      x: a.x + ((b.x - a.x) * 2) / 3,
      y: a.y + ((b.y - a.y) * 2) / 3,
      z: (a.z || 0) + (((b.z || 0) - (a.z || 0)) * 2) / 3
    };
    const seg = new TrackSegment(id, nA, nB, cp1, cp2, opts);
    seg.buildLUT(this.nodes, 32);
    this._registerSeg(seg);
    return seg;
  }

  addCurve(id, nA, nB, cp1, cp2, opts = {}) {
    const seg = new TrackSegment(id, nA, nB, cp1, cp2, opts);
    seg.buildLUT(this.nodes, 64);
    this._registerSeg(seg);
    return seg;
  }

  addArc(id, nA, nB, cx, cy, r, a0, a1, opts = {}) {
    const seg = new TrackSegment(id, nA, nB, null, null, {
      ...opts,
      arcSpec: { cx, cy, r, a0, a1, z0: opts.z0 || 0, z1: opts.z1 || 0 }
    });
    seg.buildLUT(this.nodes, 64);
    this._registerSeg(seg);
    return seg;
  }

  _registerSeg(seg) {
    this.segments.set(seg.id, seg);
    this.nodes.get(seg.nodeA).edges.push({ segId: seg.id, otherNode: seg.nodeB, atEnd: 'A' });
    this.nodes.get(seg.nodeB).edges.push({ segId: seg.id, otherNode: seg.nodeA, atEnd: 'B' });
    if (!this.blocks.has(seg.blockId)) {
      this.blocks.set(seg.blockId, { id: seg.blockId, occupied: false });
    }
  }

  addTurnout(nodeId, label, trunkSeg, normalSeg, divergingSeg, initialState = 'normal') {
    this.turnouts.set(nodeId, {
      id: nodeId,
      label,
      trunkSeg,
      normalSeg,
      divergingSeg,
      state: initialState,
      anim: initialState === 'normal' ? 0 : 1,
      releaseWhenClear: false,
      _trainSeen: false
    });
  }

  _buildLayout() {
    // 1. OUTER MAINLINE OVAL (Down Line) - R = 218, centers (260,300) and (940,300)
    // Top straight y=82, Bottom straight y=518
    this.addNode('o_tl', 260, 82);
    this.addNode('o_xo_tl', 320, 82);
    this.addNode('o_st_w', 420, 82);
    this.addNode('o_st_e', 780, 82);
    this.addNode('o_xo_c3_ne', 835, 82);
    this.addNode('o_tr', 940, 82);
    this.addNode('o_br', 940, 518);
    this.addNode('o_xo_br', 810, 518);
    this.addNode('o_xo_bl', 390, 518);
    this.addNode('o_xo_c3_sw', 285, 518);
    this.addNode('o_bl', 260, 518);

    this.addStraight('o_top_1', 'o_tl', 'o_xo_tl', { blockId: 'outer_nw' });
    this.addStraight('o_top_2', 'o_xo_tl', 'o_st_w', { blockId: 'outer_nw' });
    this.addStraight('o_station', 'o_st_w', 'o_st_e', { blockId: 'station_p1', isPlatform: true });
    this.addStraight('o_top_3', 'o_st_e', 'o_xo_c3_ne', { blockId: 'outer_ne' });
    this.addStraight('o_top_4', 'o_xo_c3_ne', 'o_tr', { blockId: 'outer_ne' });
    this.addArc('o_east', 'o_tr', 'o_br', 940, 300, 218, -Math.PI / 2, Math.PI / 2, { blockId: 'outer_e' });
    this.addStraight('o_bot_1', 'o_br', 'o_xo_br', { blockId: 'outer_se' });
    this.addStraight('o_bot_2', 'o_xo_br', 'o_xo_bl', { blockId: 'outer_s' });
    this.addStraight('o_bot_3', 'o_xo_bl', 'o_xo_c3_sw', { blockId: 'outer_sw' });
    this.addStraight('o_bot_4', 'o_xo_c3_sw', 'o_bl', { blockId: 'outer_sw' });
    this.addArc('o_west', 'o_bl', 'o_tl', 260, 300, 218, Math.PI / 2, Math.PI * 1.5, { blockId: 'outer_w' });

    // 2. INNER MAINLINE OVAL (Up Line) - R = 184, centers (260,300) and (940,300)
    // Top straight y=116, Bottom straight y=484
    this.addNode('i_tl', 260, 116);
    this.addNode('i_via_w', 295, 116);
    this.addNode('i_xo_tl', 385, 116);
    this.addNode('i_p3_w', 425, 116);
    this.addNode('i_p3_e', 775, 116);
    this.addNode('i_via_e', 885, 116);
    this.addNode('i_tr', 940, 116);
    this.addNode('i_br', 940, 484);
    this.addNode('i_xo_br', 745, 484);
    this.addNode('i_yard_jct', 505, 484);
    this.addNode('i_xo_bl', 455, 484);
    this.addNode('i_shed_jct', 405, 484);
    this.addNode('i_bl', 260, 484);

    this.addStraight('i_top_1', 'i_tl', 'i_via_w', { blockId: 'inner_nw' });
    this.addStraight('i_top_2', 'i_via_w', 'i_xo_tl', { blockId: 'inner_nw' });
    this.addStraight('i_top_3', 'i_xo_tl', 'i_p3_w', { blockId: 'inner_nw' });
    this.addStraight('i_station', 'i_p3_w', 'i_p3_e', { blockId: 'station_p2', isPlatform: true });
    this.addStraight('i_top_4', 'i_p3_e', 'i_via_e', { blockId: 'inner_ne' });
    this.addStraight('i_top_5', 'i_via_e', 'i_tr', { blockId: 'inner_ne' });
    this.addArc('i_east', 'i_tr', 'i_br', 940, 300, 184, -Math.PI / 2, Math.PI / 2, { blockId: 'inner_e' });
    this.addStraight('i_bot_1', 'i_br', 'i_xo_br', { blockId: 'inner_se' });
    this.addStraight('i_bot_2', 'i_xo_br', 'i_yard_jct', { blockId: 'inner_s' });
    this.addStraight('i_bot_3', 'i_yard_jct', 'i_xo_bl', { blockId: 'inner_s' });
    this.addStraight('i_bot_4', 'i_xo_bl', 'i_shed_jct', { blockId: 'inner_sw' });
    this.addStraight('i_bot_5', 'i_shed_jct', 'i_bl', { blockId: 'inner_sw' });
    this.addArc('i_west', 'i_bl', 'i_tl', 260, 300, 184, Math.PI / 2, Math.PI * 1.5, { blockId: 'inner_w' });

    // 3. CROSSOVERS (Outer <-> Inner)
    this.addCurve('xo_tl', 'o_xo_tl', 'i_xo_tl',
      { x: 350, y: 82, z: 0 }, { x: 355, y: 116, z: 0 }, { blockId: 'xo_north' });
    this.addCurve('xo_bl', 'o_xo_bl', 'i_xo_bl',
      { x: 422, y: 518, z: 0 }, { x: 423, y: 484, z: 0 }, { blockId: 'xo_sw' });
    this.addCurve('xo_br', 'o_xo_br', 'i_xo_br',
      { x: 778, y: 518, z: 0 }, { x: 777, y: 484, z: 0 }, { blockId: 'xo_se' });

    // 4. STATION PLATFORM 3 LOOP
    this.addNode('p3_w', 485, 152);
    this.addNode('p3_e', 715, 152);
    this.addCurve('p3_in', 'i_p3_w', 'p3_w',
      { x: 455, y: 116, z: 0 }, { x: 455, y: 152, z: 0 }, { blockId: 'station_p3' });
    this.addStraight('p3_plat', 'p3_w', 'p3_e', { blockId: 'station_p3', isPlatform: true });
    this.addCurve('p3_out', 'p3_e', 'i_p3_e',
      { x: 745, y: 152, z: 0 }, { x: 745, y: 116, z: 0 }, { blockId: 'station_p3' });

    // 5. ELEVATED HILLSIDE BRANCH & STONE VIADUCT (z: 0 -> 22)
    this.addNode('via_w_ramp', 410, 212, 22);
    this.addNode('via_e_ramp', 705, 212, 22);
    this.addNode('via_tun_e', 790, 212, 18);

    this.addCurve('via_climb_w', 'i_via_w', 'via_w_ramp',
      { x: 345, y: 116, z: 2 }, { x: 350, y: 212, z: 20 }, { blockId: 'viaduct_w' });
    this.addStraight('via_bridge', 'via_w_ramp', 'via_e_ramp', { blockId: 'viaduct_main', isViaduct: true });
    this.addStraight('via_tunnel', 'via_e_ramp', 'via_tun_e', { blockId: 'viaduct_e', isTunnel: true });
    this.addCurve('via_desc_e', 'via_tun_e', 'i_via_e',
      { x: 840, y: 212, z: 10 }, { x: 845, y: 116, z: 2 }, { blockId: 'viaduct_e' });

    // 6. GOODS YARD (4 Parallel Sidings with Buffer Stops)
    this.addNode('yd_lead_1', 590, 426);
    this.addNode('yd_lead_2', 640, 388);
    this.addNode('yd_lead_3', 685, 350);
    this.addNode('yd_lead_4', 730, 312);

    this.addNode('yd_buf_1', 895, 426, 0, { isBuffer: true });
    this.addNode('yd_buf_2', 895, 388, 0, { isBuffer: true });
    this.addNode('yd_buf_3', 895, 350, 0, { isBuffer: true });
    this.addNode('yd_buf_4', 895, 312, 0, { isBuffer: true });

    this.addCurve('yd_entry', 'i_yard_jct', 'yd_lead_1',
      { x: 545, y: 484, z: 0 }, { x: 545, y: 426, z: 0 }, { blockId: 'yard_lead', isSiding: true });
    this.addStraight('yd_s1', 'yd_lead_1', 'yd_buf_1', { blockId: 'yard_s1', isSiding: true });

    this.addCurve('yd_sw_2', 'yd_lead_1', 'yd_lead_2',
      { x: 615, y: 426, z: 0 }, { x: 615, y: 388, z: 0 }, { blockId: 'yard_s2', isSiding: true });
    this.addStraight('yd_s2', 'yd_lead_2', 'yd_buf_2', { blockId: 'yard_s2', isSiding: true });

    this.addCurve('yd_sw_3', 'yd_lead_2', 'yd_lead_3',
      { x: 662, y: 388, z: 0 }, { x: 662, y: 350, z: 0 }, { blockId: 'yard_s3', isSiding: true });
    this.addStraight('yd_s3', 'yd_lead_3', 'yd_buf_3', { blockId: 'yard_s3', isSiding: true });

    this.addCurve('yd_sw_4', 'yd_lead_3', 'yd_lead_4',
      { x: 708, y: 350, z: 0 }, { x: 708, y: 312, z: 0 }, { blockId: 'yard_s4', isSiding: true });
    this.addStraight('yd_s4', 'yd_lead_4', 'yd_buf_4', { blockId: 'yard_s4', isSiding: true });

    // 7. ENGINE SHED & TURNTABLE (60° SE radial approach: tangent arc + dead-straight lead)
    const ttAppAngle = Math.PI / 3;
    const ttCx = this.turntable.cx;
    const ttCy = this.turntable.cy;
    const ttR = this.turntable.radius;
    const ttAppX = ttCx + ttR * Math.cos(ttAppAngle);
    const ttAppY = ttCy + ttR * Math.sin(ttAppAngle);
    const shArcR = ((405 - ttCx) * Math.sin(ttAppAngle) - (484 - ttCy) * Math.cos(ttAppAngle)) / (1 - Math.cos(ttAppAngle));
    const shArcCy = 484 - shArcR;
    const shMidX = 405 - shArcR * Math.sin(ttAppAngle);
    const shMidY = 484 - shArcR * (1 - Math.cos(ttAppAngle));

    this.addNode('sh_mid', shMidX, shMidY);
    this.addNode('tt_app', ttAppX, ttAppY);
    this.addNode('tt_b1', 225, 329);
    this.addNode('tt_b2', 225, 351);
    this.addNode('tt_br_a', 312, 340);
    this.addNode('tt_br_b', 224, 340);
    this.addNode('sh_buf_1', 144, 307, 0, { isBuffer: true });
    this.addNode('sh_buf_2', 144, 373, 0, { isBuffer: true });

    this.addArc('sh_entry', 'i_shed_jct', 'sh_mid', 405, shArcCy, shArcR, Math.PI / 2, Math.PI / 2 + ttAppAngle, { blockId: 'shed_lead', isSiding: true });
    this.addStraight('sh_to_tt', 'sh_mid', 'tt_app', { blockId: 'shed_lead', isSiding: true });

    // Full-diameter turntable bridge (defined at angle 0°) & radial bays
    this.addStraight('tt_bridge', 'tt_br_a', 'tt_br_b', { blockId: 'turntable', isTurntableBridge: true });
    this.addStraight('sh_bay_1', 'tt_b1', 'sh_buf_1', { blockId: 'shed_b1', isSiding: true });
    this.addStraight('sh_bay_2', 'tt_b2', 'sh_buf_2', { blockId: 'shed_b2', isSiding: true });

    // 8. REGISTER TURNOUTS (POINTS)
    this.addTurnout('o_xo_tl', 'P1 North-West Crossover', 'o_top_1', 'o_top_2', 'xo_tl', 'normal');
    this.addTurnout('i_xo_tl', 'P2 Inner NW Crossover', 'i_top_3', 'i_top_2', 'xo_tl', 'normal');
    this.addTurnout('o_xo_bl', 'P3 South-West Crossover', 'o_bot_3', 'o_bot_2', 'xo_bl', 'normal');
    this.addTurnout('i_xo_bl', 'P4 Inner SW Crossover', 'i_bot_3', 'i_bot_4', 'xo_bl', 'normal');
    this.addTurnout('o_xo_br', 'P5 South-East Crossover', 'o_bot_1', 'o_bot_2', 'xo_br', 'normal');
    this.addTurnout('i_xo_br', 'P6 Inner SE Crossover', 'i_bot_2', 'i_bot_1', 'xo_br', 'normal');

    this.addTurnout('i_p3_w', 'P7 Platform 3 West', 'i_top_3', 'i_station', 'p3_in', 'normal');
    this.addTurnout('i_p3_e', 'P8 Platform 3 East', 'i_top_4', 'i_station', 'p3_out', 'normal');

    this.addTurnout('i_via_w', 'P9 Viaduct West Jct', 'i_top_1', 'i_top_2', 'via_climb_w', 'normal');
    this.addTurnout('i_via_e', 'P10 Viaduct East Jct', 'i_top_5', 'i_top_4', 'via_desc_e', 'normal');

    this.addTurnout('i_yard_jct', 'P11 Goods Yard Entry', 'i_bot_3', 'i_bot_2', 'yd_entry', 'normal');
    this.addTurnout('yd_lead_1', 'P12 Siding 1/2 Switch', 'yd_entry', 'yd_s1', 'yd_sw_2', 'diverging');
    this.addTurnout('yd_lead_2', 'P13 Siding 2/3 Switch', 'yd_sw_2', 'yd_s2', 'yd_sw_3', 'normal');
    this.addTurnout('yd_lead_3', 'P14 Siding 3/4 Switch', 'yd_sw_3', 'yd_s3', 'yd_sw_4', 'normal');

    this.addTurnout('i_shed_jct', 'P15 Engine Shed Entry', 'i_bot_4', 'i_bot_5', 'sh_entry', 'normal');

    // 8B. THREE NEW OUTER CIRCUITS (Circuits 3, 4, 5) WITH 3 STATIONS & 6 CROSSOVERS
    // Circuit 3 (Express Loop 3, R = 252, y = 48 / 552) — South Central Station
    this.addNode('c3_tl', 260, 48);
    this.addNode('c3_xo_c4_nw', 320, 48);
    this.addNode('c3_xo_o_ne', 900, 48);
    this.addNode('c3_tr', 940, 48);
    this.addNode('c3_br', 940, 552);
    this.addNode('c3_xo_c4_se', 770, 552);
    this.addNode('c3_st_e', 730, 552);
    this.addNode('c3_st_w', 470, 552);
    this.addNode('c3_xo_o_sw', 350, 552);
    this.addNode('c3_bl', 260, 552);

    this.addStraight('c3_top_1', 'c3_tl', 'c3_xo_c4_nw', { blockId: 'c3_nw' });
    this.addStraight('c3_top_2', 'c3_xo_c4_nw', 'c3_xo_o_ne', { blockId: 'c3_n' });
    this.addStraight('c3_top_3', 'c3_xo_o_ne', 'c3_tr', { blockId: 'c3_ne' });
    this.addArc('c3_east', 'c3_tr', 'c3_br', 940, 300, 252, -Math.PI / 2, Math.PI / 2, { blockId: 'c3_e' });
    this.addStraight('c3_bot_1', 'c3_br', 'c3_xo_c4_se', { blockId: 'c3_se' });
    this.addStraight('c3_bot_2', 'c3_xo_c4_se', 'c3_st_e', { blockId: 'c3_se' });
    this.addStraight('c3_station', 'c3_st_e', 'c3_st_w', { blockId: 'station_south_central', isPlatform: true });
    this.addStraight('c3_bot_3', 'c3_st_w', 'c3_xo_o_sw', { blockId: 'c3_sw' });
    this.addStraight('c3_bot_4', 'c3_xo_o_sw', 'c3_bl', { blockId: 'c3_sw' });
    this.addArc('c3_west', 'c3_bl', 'c3_tl', 260, 300, 252, Math.PI / 2, Math.PI * 1.5, { blockId: 'c3_w' });

    // Circuit 4 (Regional Loop 4, R = 286, y = 14 / 586) — North Parkway Station
    this.addNode('c4_tl', 260, 14);
    this.addNode('c4_xo_c3_nw', 385, 14);
    this.addNode('c4_st_w', 470, 14);
    this.addNode('c4_st_e', 730, 14);
    this.addNode('c4_xo_c5_ne', 820, 14);
    this.addNode('c4_tr', 940, 14);
    this.addNode('c4_br', 940, 586);
    this.addNode('c4_xo_c3_se', 835, 586);
    this.addNode('c4_xo_c5_sw', 285, 586);
    this.addNode('c4_bl', 260, 586);

    this.addStraight('c4_top_1', 'c4_tl', 'c4_xo_c3_nw', { blockId: 'c4_nw' });
    this.addStraight('c4_top_2', 'c4_xo_c3_nw', 'c4_st_w', { blockId: 'c4_nw' });
    this.addStraight('c4_station', 'c4_st_w', 'c4_st_e', { blockId: 'station_north_parkway', isPlatform: true });
    this.addStraight('c4_top_3', 'c4_st_e', 'c4_xo_c5_ne', { blockId: 'c4_ne' });
    this.addStraight('c4_top_4', 'c4_xo_c5_ne', 'c4_tr', { blockId: 'c4_ne' });
    this.addArc('c4_east', 'c4_tr', 'c4_br', 940, 300, 286, -Math.PI / 2, Math.PI / 2, { blockId: 'c4_e' });
    this.addStraight('c4_bot_1', 'c4_br', 'c4_xo_c3_se', { blockId: 'c4_se' });
    this.addStraight('c4_bot_2', 'c4_xo_c3_se', 'c4_xo_c5_sw', { blockId: 'c4_s' });
    this.addStraight('c4_bot_3', 'c4_xo_c5_sw', 'c4_bl', { blockId: 'c4_sw' });
    this.addArc('c4_west', 'c4_bl', 'c4_tl', 260, 300, 286, Math.PI / 2, Math.PI * 1.5, { blockId: 'c4_w' });

    // Circuit 5 (Grand Perimeter Loop 5, R = 320, y = -20 / 620) — Southgate Station
    this.addNode('c5_tl', 260, -20);
    this.addNode('c5_xo_c4_ne', 885, -20);
    this.addNode('c5_tr', 940, -20);
    this.addNode('c5_br', 940, 620);
    this.addNode('c5_st_e', 730, 620);
    this.addNode('c5_st_w', 470, 620);
    this.addNode('c5_xo_c4_sw', 350, 620);
    this.addNode('c5_bl', 260, 620);

    this.addStraight('c5_top_1', 'c5_tl', 'c5_xo_c4_ne', { blockId: 'c5_n' });
    this.addStraight('c5_top_2', 'c5_xo_c4_ne', 'c5_tr', { blockId: 'c5_ne' });
    this.addArc('c5_east', 'c5_tr', 'c5_br', 940, 300, 320, -Math.PI / 2, Math.PI / 2, { blockId: 'c5_e' });
    this.addStraight('c5_bot_1', 'c5_br', 'c5_st_e', { blockId: 'c5_se' });
    this.addStraight('c5_station', 'c5_st_e', 'c5_st_w', { blockId: 'station_southgate', isPlatform: true });
    this.addStraight('c5_bot_2', 'c5_st_w', 'c5_xo_c4_sw', { blockId: 'c5_sw' });
    this.addStraight('c5_bot_3', 'c5_xo_c4_sw', 'c5_bl', { blockId: 'c5_sw' });
    this.addArc('c5_west', 'c5_bl', 'c5_tl', 260, 300, 320, Math.PI / 2, Math.PI * 1.5, { blockId: 'c5_w' });

    // Crossovers between Outer <-> Circuit 3 <-> Circuit 4 <-> Circuit 5
    this.addCurve('xo_o_c3_ne', 'o_xo_c3_ne', 'c3_xo_o_ne',
      { x: 865, y: 82, z: 0 }, { x: 870, y: 48, z: 0 }, { blockId: 'xo_c3_ne' });
    this.addCurve('xo_o_c3_sw', 'o_xo_c3_sw', 'c3_xo_o_sw',
      { x: 315, y: 518, z: 0 }, { x: 320, y: 552, z: 0 }, { blockId: 'xo_c3_sw' });
    this.addCurve('xo_c3_c4_nw', 'c3_xo_c4_nw', 'c4_xo_c3_nw',
      { x: 350, y: 48, z: 0 }, { x: 355, y: 14, z: 0 }, { blockId: 'xo_c4_nw' });
    this.addCurve('xo_c3_c4_se', 'c3_xo_c4_se', 'c4_xo_c3_se',
      { x: 800, y: 552, z: 0 }, { x: 805, y: 586, z: 0 }, { blockId: 'xo_c4_se' });
    this.addCurve('xo_c4_c5_ne', 'c4_xo_c5_ne', 'c5_xo_c4_ne',
      { x: 850, y: 14, z: 0 }, { x: 855, y: -20, z: 0 }, { blockId: 'xo_c5_ne' });
    this.addCurve('xo_c4_c5_sw', 'c4_xo_c5_sw', 'c5_xo_c4_sw',
      { x: 315, y: 586, z: 0 }, { x: 320, y: 620, z: 0 }, { blockId: 'xo_c5_sw' });

    // Register Turnouts P16-P27
    this.addTurnout('o_xo_c3_ne', 'P16 Outer-C3 NE Crossover', 'o_top_3', 'o_top_4', 'xo_o_c3_ne', 'normal');
    this.addTurnout('c3_xo_o_ne', 'P17 C3-Outer NE Crossover', 'c3_top_3', 'c3_top_2', 'xo_o_c3_ne', 'normal');
    this.addTurnout('o_xo_c3_sw', 'P18 C3 → Outer SW Inward', 'o_bot_4', 'o_bot_3', 'xo_o_c3_sw', 'normal');
    this.addTurnout('c3_xo_o_sw', 'P19 C3 → Outer SW Inward', 'c3_bot_3', 'c3_bot_4', 'xo_o_c3_sw', 'normal');

    this.addTurnout('c3_xo_c4_nw', 'P20 C3-C4 NW Crossover', 'c3_top_1', 'c3_top_2', 'xo_c3_c4_nw', 'normal');
    this.addTurnout('c4_xo_c3_nw', 'P21 C4-C3 NW Crossover', 'c4_top_2', 'c4_top_1', 'xo_c3_c4_nw', 'normal');
    this.addTurnout('c3_xo_c4_se', 'P22 C4 → C3 SE Inward', 'c3_bot_2', 'c3_bot_1', 'xo_c3_c4_se', 'normal');
    this.addTurnout('c4_xo_c3_se', 'P23 C4 → C3 SE Inward', 'c4_bot_1', 'c4_bot_2', 'xo_c3_c4_se', 'normal');

    this.addTurnout('c4_xo_c5_ne', 'P24 C4-C5 NE Crossover', 'c4_top_3', 'c4_top_4', 'xo_c4_c5_ne', 'normal');
    this.addTurnout('c5_xo_c4_ne', 'P25 C5-C4 NE Crossover', 'c5_top_2', 'c5_top_1', 'xo_c4_c5_ne', 'normal');
    this.addTurnout('c4_xo_c5_sw', 'P26 C5 → C4 SW Inward', 'c4_bot_3', 'c4_bot_2', 'xo_c4_c5_sw', 'normal');
    this.addTurnout('c5_xo_c4_sw', 'P27 C5 → C4 SW Inward', 'c5_bot_2', 'c5_bot_3', 'xo_c4_c5_sw', 'normal');

    // 9. SIGNALS (Route-Aware Colour-Light & Semaphore)
    this.signals = [
      { id: 'S1', name: 'Outer West Home', kind: 'semaphore', segId: 'o_top_1', dist: 20, dir: 1, watchBlocks: ['station_p1'], watchTurnout: 'o_xo_tl', watchDivergingBlocks: ['xo_north', 'inner_nw', 'station_p2'], mode: 'auto', aspect: 'green' },
      { id: 'S2', name: 'Platform 1 Starter', kind: 'colour', segId: 'o_station', dist: 330, dir: 1, watchBlocks: ['outer_ne', 'outer_e'], watchTurnout: 'o_xo_c3_ne', watchDivergingBlocks: ['xo_c3_ne', 'c3_ne', 'c3_e'], mode: 'auto', aspect: 'green' },
      { id: 'S3', name: 'Outer South Home', kind: 'colour', segId: 'o_bot_1', dist: 100, dir: 1, watchBlocks: ['outer_s', 'outer_sw'], watchTurnout: 'o_xo_br', watchDivergingBlocks: ['xo_se', 'inner_s', 'inner_sw'], mode: 'auto', aspect: 'green' },
      { id: 'S4', name: 'Inner P2 Starter', kind: 'colour', segId: 'i_station', dist: 265, dir: 1, watchBlocks: ['inner_ne', 'inner_e'], mode: 'auto', aspect: 'green' },
      { id: 'S5', name: 'Viaduct Approach', kind: 'semaphore', segId: 'i_top_1', dist: 15, dir: 1, watchBlocks: ['inner_nw', 'station_p2'], watchTurnout: 'i_via_w', watchDivergingBlocks: ['viaduct_w', 'viaduct_main', 'viaduct_e'], mode: 'auto', aspect: 'green' },
      { id: 'S6', name: 'Goods Yard Shunt', kind: 'colour', segId: 'yd_entry', dist: 35, dir: -1, watchBlocks: ['inner_s'], watchTurnout: 'i_yard_jct', watchDivergingBlocks: ['inner_s', 'inner_se'], mode: 'auto', aspect: 'green' },
      { id: 'S7', name: 'South Central Starter', kind: 'colour', segId: 'c3_station', dist: 235, dir: 1, watchBlocks: ['c3_sw', 'c3_w'], watchTurnout: 'c3_xo_o_sw', watchDivergingBlocks: ['xo_c3_sw', 'outer_sw', 'outer_w'], mode: 'auto', aspect: 'green' },
      { id: 'S8', name: 'Circuit 3 NW Home', kind: 'semaphore', segId: 'c3_top_1', dist: 30, dir: 1, watchBlocks: ['c3_n', 'c3_ne'], watchTurnout: 'c3_xo_c4_nw', watchDivergingBlocks: ['xo_c4_nw', 'c4_nw', 'station_north_parkway'], mode: 'auto', aspect: 'green' },
      { id: 'S9', name: 'North Parkway Starter', kind: 'colour', segId: 'c4_station', dist: 235, dir: 1, watchBlocks: ['c4_ne', 'c4_e'], watchTurnout: 'c4_xo_c5_ne', watchDivergingBlocks: ['xo_c5_ne', 'c5_ne', 'c5_e'], mode: 'auto', aspect: 'green' },
      { id: 'S10', name: 'Circuit 4 South Home', kind: 'colour', segId: 'c4_bot_1', dist: 110, dir: 1, watchBlocks: ['c4_s', 'c4_sw'], watchTurnout: 'c4_xo_c3_se', watchDivergingBlocks: ['xo_c4_se', 'c3_se', 'station_south_central'], mode: 'auto', aspect: 'green' },
      { id: 'S11', name: 'Southgate Starter', kind: 'colour', segId: 'c5_station', dist: 235, dir: 1, watchBlocks: ['c5_sw', 'c5_w'], watchTurnout: 'c5_xo_c4_sw', watchDivergingBlocks: ['xo_c5_sw', 'c4_sw', 'c4_w'], mode: 'auto', aspect: 'green' },
      { id: 'S12', name: 'Perimeter North Home', kind: 'semaphore', segId: 'c5_top_1', dist: 480, dir: 1, watchBlocks: ['c5_ne', 'c5_e'], watchTurnout: 'c5_xo_c4_ne', watchDivergingBlocks: ['xo_c5_ne', 'c4_ne', 'c4_e'], mode: 'auto', aspect: 'green' }
    ];

    this.levelCrossing = { active: false, gateAngle: 0, flashTimer: 0, warnTimer: 0 };
    this.interlockingEnabled = false;
  }

  isTurnoutLocked(nodeId, trains = []) {
    if (!this.interlockingEnabled || !trains || trains.length === 0) return false;
    const node = this.nodes.get(nodeId);
    if (!node) return false;
    for (const tr of trains) {
      for (const v of tr.vehicles) {
        if (Math.hypot(v.x - node.x, v.y - node.y) < 30 && Math.abs((v.z || 0) - (node.z || 0)) < 8) {
          return true;
        }
      }
    }
    return false;
  }

  toggleTurnout(nodeId, trains = []) {
    const t = this.turnouts.get(nodeId);
    if (!t) return null;
    if (t.routeLock) {
      return { ...t, locked: true, routeLock: true };
    }
    if (this.isTurnoutLocked(nodeId, trains)) {
      return { ...t, locked: true };
    }
    t.state = t.state === 'normal' ? 'diverging' : 'normal';
    // A manual throw cancels any pending automatic route release.
    t.releaseWhenClear = false;
    t._trainSeen = false;
    return t;
  }

  cycleSignal(sigId) {
    const sig = this.signals.find(s => s.id === sigId);
    if (!sig) return null;
    if (sig.mode === 'auto') sig.mode = 'red';
    else if (sig.mode === 'red') sig.mode = 'green';
    else sig.mode = 'auto';
    return sig;
  }

  rotateTurntable() {
    this.turntable.index = (this.turntable.index + 1) % this.turntable.positions.length;
    this.turntable.targetAngle = this.turntable.positions[this.turntable.index].angle;
    return this.turntable.positions[this.turntable.index];
  }

  getTurntableAlignment() {
    const pos = this.turntable.positions[this.turntable.index] || null;
    const angDiff = Math.abs(Math.atan2(
      Math.sin(this.turntable.currentAngle - this.turntable.targetAngle),
      Math.cos(this.turntable.currentAngle - this.turntable.targetAngle)
    ));
    return { pos, aligned: angDiff < 0.14 };
  }

  update(dt) {
    // Animate point blades smoothly
    for (const t of this.turnouts.values()) {
      const target = t.state === 'normal' ? 0 : 1;
      t.anim += (target - t.anim) * Math.min(1, dt * 16);
    }

    // Animate turntable bridge smoothly at a realistic motorised speed
    let da = this.turntable.targetAngle - this.turntable.currentAngle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    const maxStep = 1.15 * dt;
    if (Math.abs(da) <= maxStep) {
      this.turntable.currentAngle = this.turntable.targetAngle;
    } else {
      this.turntable.currentAngle += Math.sign(da) * maxStep;
    }

    // Animate level crossing barriers & flashing beacons. A road vehicle
    // already on the rails gets a short grace period to clear, but the gates
    // must never wait indefinitely: a queue of traffic in the long road
    // approach used to keep them raised while a train arrived.
    if (this.levelCrossing) {
      const lc = this.levelCrossing;
      if (lc.active) lc.warnTimer = (lc.warnTimer || 0) + dt;
      else lc.warnTimer = 0;

      const graceExpired = lc.warnTimer >= 2.4;
      const canLower = lc.active && (lc.roadClear !== false || graceExpired);
      const targetGate = canLower ? 1 : 0;
      const gateStep = 4.5 * dt;
      if (Math.abs(targetGate - lc.gateAngle) <= gateStep) {
        lc.gateAngle = targetGate;
      } else {
        lc.gateAngle += Math.sign(targetGate - lc.gateAngle) * gateStep;
      }
      if (lc.active || lc.gateAngle > 0.05) {
        lc.flashTimer += dt * 4.5;
      } else {
        lc.flashTimer = 0;
      }
    }
  }

  updateSignalsAndBlocks(trains, looseConsists = []) {
    for (const b of this.blocks.values()) {
      b.occupied = false;
    }
    const CROSSING_SEGS = new Set(['i_east', 'o_east', 'c3_east', 'c4_east', 'c5_east']);
    let crossingTriggered = false;
    for (const train of trains) {
      if (train.offStage) continue;
      for (const v of train.vehicles) {
        const seg = this.segments.get(v.segId);
        if (seg && this.blocks.has(seg.blockId)) {
          this.blocks.get(seg.blockId).occupied = true;
        }
        if (seg && CROSSING_SEGS.has(seg.id)) {
          const mid = seg.length * 0.5;
          const signedDist = v.dist - mid;
          const halfClear = (v.length || 30) * 0.5 + 18;
          if (Math.abs(signedDist) <= halfClear) {
            crossingTriggered = true;
          } else if (!train.derailed) {
            const vAlongArc = (train.speed || 0) * (v.segDir || 1);
            const approachDist = Math.max(180, Math.min(285, Math.abs(vAlongArc) * 3.8));
            if (vAlongArc > 0.5 && signedDist >= -approachDist && signedDist <= halfClear) {
              crossingTriggered = true;
            } else if (vAlongArc < -0.5 && signedDist <= approachDist && signedDist >= -halfClear) {
              crossingTriggered = true;
            }
          }
        }
      }
    }
    if (Array.isArray(looseConsists)) {
      for (const lc of looseConsists) {
        for (const v of lc.vehicles) {
          const seg = this.segments.get(v.segId);
          if (seg && CROSSING_SEGS.has(seg.id)) {
            const mid = seg.length * 0.5;
            const halfClear = (v.length || 30) * 0.5 + 18;
            if (Math.abs(v.dist - mid) <= halfClear) {
              crossingTriggered = true;
            }
          }
        }
      }
    }
    if (this.levelCrossing) {
      this.levelCrossing.active = crossingTriggered;
    }

    for (const sig of this.signals) {
      if (sig.mode === 'red') {
        sig.aspect = 'red';
        continue;
      }
      if (sig.mode === 'green') {
        sig.aspect = 'green';
        continue;
      }

      // Route-aware Auto mode: check active route's blocks!
      const t = sig.watchTurnout ? this.turnouts.get(sig.watchTurnout) : null;
      const isDiverging = t && t.state === 'diverging';
      const blocksToCheck = (isDiverging && sig.watchDivergingBlocks)
        ? sig.watchDivergingBlocks
        : sig.watchBlocks;

      let blocked = false;
      for (const bId of blocksToCheck) {
        const blk = this.blocks.get(bId);
        if (blk && blk.occupied) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        sig.aspect = 'red';
      } else if (isDiverging) {
        sig.aspect = 'amber';
      } else {
        sig.aspect = 'green';
      }
    }

    // Auto-normalise points that were set by a one-click route preset.
    // Once the whole train has cleared the point, it springs back to normal
    // so the next circuit of the layout stays safe to run.
    for (const t of this.turnouts.values()) {
      if (!t.releaseWhenClear || t.state !== 'diverging' || t.routeLock) continue;
      const node = this.nodes.get(t.id);
      if (!node) continue;
      let near = false;
      let clear = true;
      for (const train of trains) {
        for (const v of train.vehicles) {
          const d = Math.hypot(v.x - node.x, v.y - node.y);
          if (d < 26) near = true;
          if (d < 52) clear = false;
        }
      }
      if (near) {
        t._trainSeen = true;
      } else if (t._trainSeen && clear) {
        t.state = 'normal';
        t.releaseWhenClear = false;
        t._trainSeen = false;
      }
    }
  }

  /**
   * Resolves the next segment when a vehicle exits `segId` at `nodeId`.
   * Returns { segId, enterAtEnd: 'A'|'B', derailReason: string|null }
   */
  resolveTransition(segId, nodeId, opts = {}) {
    const { absSpeed = 999, allowSpring = false } = opts;
    const node = this.nodes.get(nodeId);
    if (!node) return { segId: null, derailReason: 'Track end reached' };

    if (node.isBuffer) {
      return { segId: null, isBuffer: true };
    }

    // Turntable bridge exit routing
    if (segId === 'tt_bridge' && (nodeId === 'tt_br_a' || nodeId === 'tt_br_b')) {
      const exitingEnd = nodeId === 'tt_br_a' ? 'A' : 'B';
      const { pos, aligned } = this.getTurntableAlignment();
      if (aligned && pos && pos.bridgeEnd === exitingEnd) {
        const shoreNode = this.nodes.get(pos.nodeId);
        const edge = shoreNode && shoreNode.edges[0];
        if (edge) return { segId: edge.segId, enterAtEnd: edge.atEnd };
      }
      return { segId: null, isBuffer: true };
    }

    // Turntable shore entry routing
    if (nodeId === 'tt_app' || nodeId === 'tt_b1' || nodeId === 'tt_b2') {
      const { pos, aligned } = this.getTurntableAlignment();
      if (aligned && pos && pos.nodeId === nodeId) {
        return { segId: 'tt_bridge', enterAtEnd: pos.bridgeEnd };
      }
      return { segId: null, derailReason: 'Turntable bridge not aligned!' };
    }

    // Turnout routing
    const turnout = this.turnouts.get(nodeId);
    if (turnout) {
      if (segId === turnout.trunkSeg) {
        // Facing point: take active branch
        const chosenSeg = turnout.state === 'normal' ? turnout.normalSeg : turnout.divergingSeg;
        const edge = node.edges.find(e => e.segId === chosenSeg);
        return { segId: edge.segId, enterAtEnd: edge.atEnd };
      } else {
        // Trailing point: must be set for the branch we're coming from!
        const expectedSeg = turnout.state === 'normal' ? turnout.normalSeg : turnout.divergingSeg;
        if (segId !== expectedSeg) {
          if (allowSpring && absSpeed < 30) {
            turnout.state = segId === turnout.normalSeg ? 'normal' : 'diverging';
          } else {
            return {
              segId: null,
              derailReason: `Ran through ${turnout.label} set against train!`
            };
          }
        }
        const edge = node.edges.find(e => e.segId === turnout.trunkSeg);
        return { segId: edge.segId, enterAtEnd: edge.atEnd };
      }
    }

    // Standard 2-edge node
    const otherEdge = node.edges.find(e => e.segId !== segId);
    if (!otherEdge) return { segId: null, isBuffer: true };
    return { segId: otherEdge.segId, enterAtEnd: otherEdge.atEnd };
  }
}
