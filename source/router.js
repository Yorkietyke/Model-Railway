// Signaller AI — block graph, route finding, atomic reservation, conflict
// detection and safe release. Sits between the timetable/auto-driver and the
// TrackNetwork, so trains think in *routes* rather than individual points.

const MAINLINE_PREFIXES = ['o_', 'i_', 'c3_', 'c4_', 'c5_', 'p3_'];
const EXCLUDED_SEGMENTS = new Set([
  // The SE outer/inner crossover (P5/P6) is deliberately left out of automatic
  // routes: a second-lap trailing move over it can pick the wrong leg. It stays
  // available for manual working.
  'xo_br'
]);

const STATION_BY_CIRCUIT = {
  outer: 'o_station',
  inner: 'i_station',
  c3: 'c3_station',
  c4: 'c4_station',
  c5: 'c5_station'
};

const STATION_SEGMENTS = new Set(Object.values(STATION_BY_CIRCUIT));

const ROUTE_COLORS = ['#4ea1ff', '#6ee7b7', '#f5c352', '#c084fc', '#fb7185', '#38bdf8', '#facc15'];

export function circuitOf(segId) {
  if (!segId) return null;
  if (segId.startsWith('o_')) return 'outer';
  if (segId.startsWith('i_') || segId.startsWith('p3_')) return 'inner';
  if (segId.startsWith('c3_')) return 'c3';
  if (segId.startsWith('c4_')) return 'c4';
  if (segId.startsWith('c5_')) return 'c5';
  if (segId.startsWith('yd_')) return 'yard';
  if (segId.startsWith('sh_') || segId.startsWith('tt_')) return 'shed';
  return null;
}

function isMainline(segId) {
  if (segId.startsWith('xo_')) return false;
  return MAINLINE_PREFIXES.some(p => segId.startsWith(p));
}

function isExcluded(segId) {
  return EXCLUDED_SEGMENTS.has(segId) ||
    segId.startsWith('yd_') || segId.startsWith('sh_') || segId.startsWith('tt_');
}

export class RouteManager {
  constructor(network, trainMgr) {
    this.network = network;
    this.trainMgr = trainMgr;
    this.mode = 'auto'; // 'auto' | 'manual'
    this.routes = new Map(); // id -> route
    this.nextRouteId = 1;
    this.onEvent = null;
    this.stats = { granted: 0, released: 0, conflicts: 0, held: 0 };
    this._lastStatus = '';
  }

  setMode(mode) {
    this.mode = mode === 'manual' ? 'manual' : 'auto';
    if (this.mode === 'auto') {
      // Immediately try to clear anything that was waiting for a signaller.
      for (const train of this.trainMgr.trains) {
        if (train.routeRequest && !train.route) train._routeRetry = 0;
      }
    }
    return this.mode;
  }

  // ---------------------------------------------------------------------
  // Track graph
  // ---------------------------------------------------------------------

  _transitions(segId, atNode) {
    const turnout = this.network.turnouts.get(atNode);
    if (turnout) {
      if (segId === turnout.trunkSeg) {
        return [
          { segId: turnout.normalSeg, req: 'normal' },
          { segId: turnout.divergingSeg, req: 'diverging' }
        ];
      }
      if (segId === turnout.normalSeg) return [{ segId: turnout.trunkSeg, req: 'normal' }];
      if (segId === turnout.divergingSeg) return [{ segId: turnout.trunkSeg, req: 'diverging' }];
      return [];
    }
    const node = this.network.nodes.get(atNode);
    if (!node) return [];
    return node.edges
      .filter(e => e.segId !== segId)
      .map(e => ({ segId: e.segId, req: null }));
  }

  _enterDir(nextSegId, atNode) {
    const seg = this.network.segments.get(nextSegId);
    if (!seg) return 0;
    if (seg.nodeA === atNode) return 1;
    if (seg.nodeB === atNode) return -1;
    return 0;
  }

  /**
   * Find the shortest route from a segment/direction to a target segment.
   * Returns { segIds, turnouts, turnoutPositions, cost, length } or null.
   *
   * Options:
   *   avoidCrossovers    stay on the current circuit (local/auto-drive services)
   *   allowReverseMainline  permit B→A running (counter-clockwise auto-drive)
   *   avoid              Set of segment ids to avoid (re-planning)
   *   maxStates          safety cap
   */
  findPath(startSeg, startDir, goalSeg, opts = {}) {
    const {
      avoidCrossovers = false,
      allowReverseMainline = false,
      avoid = null,
      maxStates = 400
    } = opts;

    const startSegObj = this.network.segments.get(startSeg);
    const goalSegObj = this.network.segments.get(goalSeg);
    if (!startSegObj || !goalSegObj) return null;

    const queue = [{
      segId: startSeg,
      dir: startDir >= 0 ? 1 : -1,
      path: [],
      turnouts: new Map(),
      cost: 0,
      length: 0
    }];
    const seen = new Map();
    let best = null;

    while (queue.length) {
      queue.sort((a, b) => a.cost - b.cost);
      const cur = queue.shift();

      if (cur.path.length > 0 && cur.segId === goalSeg) {
        best = cur;
        break;
      }

      const key = `${cur.segId}:${cur.dir}`;
      if (seen.has(key) && seen.get(key) <= cur.cost) continue;
      seen.set(key, cur.cost);
      if (cur.path.length > maxStates) continue;

      const seg = this.network.segments.get(cur.segId);
      if (!seg) continue;
      const atNode = cur.dir > 0 ? seg.nodeB : seg.nodeA;

      for (const tr of this._transitions(cur.segId, atNode)) {
        if (isExcluded(tr.segId)) continue;
        if (avoid && avoid.has(tr.segId)) continue;
        if (avoidCrossovers && tr.segId.startsWith('xo_')) continue;

        const nextDir = this._enterDir(tr.segId, atNode);
        if (!nextDir) continue;
        if (isMainline(tr.segId) && nextDir !== 1 && !allowReverseMainline) continue;

        const nextSeg = this.network.segments.get(tr.segId);
        if (!nextSeg) continue;

        const turnouts = new Map(cur.turnouts);
        if (tr.req) {
          const prev = turnouts.get(atNode);
          if (prev && prev !== tr.req) continue; // same point needed both ways
          turnouts.set(atNode, tr.req);
        }

        queue.push({
          segId: tr.segId,
          dir: nextDir,
          path: [...cur.path, { segId: tr.segId, atNode, req: tr.req }],
          turnouts,
          cost: cur.cost + nextSeg.length + (tr.req === 'diverging' ? 5 : 0),
          length: cur.length + nextSeg.length
        });
      }
    }

    if (!best) return null;

    const segIds = [startSeg, ...best.path.map(p => p.segId)];
    const turnoutPositions = new Map();
    best.path.forEach((step, i) => {
      if (step.req) turnoutPositions.set(step.atNode, i + 1);
    });

    return {
      segIds,
      turnouts: best.turnouts,
      turnoutPositions,
      cost: best.cost,
      length: best.length + startSegObj.length
    };
  }

  estimatePath(startSeg, targetSeg, opts = {}) {
    const path = this.findPath(startSeg, 1, targetSeg, {
      avoidCrossovers: false,
      allowReverseMainline: false,
      ...opts
    });
    if (!path) return null;
    return { length: path.length, cost: path.cost, segments: path.segIds.length };
  }

  // ---------------------------------------------------------------------
  // Requests
  // ---------------------------------------------------------------------

  requestRoute(train, targetSeg, opts = {}) {
    if (!train || train.derailed) return null;
    if (train.route) this.finishRoute(train);
    if (train._pendingRoute) {
      this.routes.delete(train._pendingRoute.id);
      train._pendingRoute = null;
    }
    train.routeRequest = {
      targetSeg,
      label: opts.label || targetSeg,
      priority: opts.priority || 0,
      clockwise: !!opts.clockwise,
      serviceId: opts.serviceId || null,
      auto: !!opts.auto,
      avoidCrossovers: !!opts.avoidCrossovers,
      allowReverseMainline: !!opts.allowReverseMainline,
      createdAt: performance.now()
    };
    train._requestWait = 0;
    train._routeRetry = 0;
    train.routeHold = true;
    train.holdReason = 'Requesting route…';
    return train.routeRequest;
  }

  clearRequest(train) {
    if (!train) return;
    train.routeRequest = null;
    train._requestWait = 0;
    train.routeHold = false;
    train.holdReason = '';
    if (train._pendingRoute) {
      this.routes.delete(train._pendingRoute.id);
      train._pendingRoute = null;
    }
  }

  finishRoute(train) {
    if (!train) return;
    if (train.route) this.releaseRoute(train.route, 'finished');
    if (train._pendingRoute) {
      this.routes.delete(train._pendingRoute.id);
      train._pendingRoute = null;
    }
  }

  // ---------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------

  update(dt) {
    this._updateActiveRoutes(dt);
    this._ensureAutoObjectives();
    this._processRequests(dt);
    this._cleanupRoutes();
  }

  _updateActiveRoutes(dt) {
    for (const route of [...this.routes.values()]) {
      if (route.state !== 'active') continue;
      const train = route.train;
      if (!train || train.derailed) {
        this.releaseRoute(route, 'derailed');
        continue;
      }
      const lead = train.vehicles[0];
      if (!lead) {
        this.releaseRoute(route, 'no stock');
        continue;
      }

      const idx = route.segIds.indexOf(lead.segId);
      if (idx < 0) {
        // The train has left the reserved path (diverted, rerailed or reversed).
        this.releaseRoute(route, 'off route');
        continue;
      }
      route.progressIndex = idx;

      const ownSegs = new Set();
      for (const v of train.vehicles) if (v.segId) ownSegs.add(v.segId);

      // Release track behind the train so following movements can use it.
      for (let i = 0; i < idx; i++) {
        const sid = route.segIds[i];
        if (ownSegs.has(sid)) continue;
        const seg = this.network.segments.get(sid);
        if (seg && seg.reservedBy === route.id) seg.reservedBy = null;
        route.releasedSegs.add(sid);
      }

      // Release points once the whole train has cleared them.
      for (const [nodeId, pos] of route.turnoutPositions) {
        if (route.releasedTurnouts.has(nodeId)) continue;
        if (idx <= pos) continue;
        const node = this.network.nodes.get(nodeId);
        if (!node) continue;
        let near = false;
        for (const v of train.vehicles) {
          if (Math.hypot(v.x - node.x, v.y - node.y) < 34) {
            near = true;
            break;
          }
        }
        if (near) continue;
        this._releaseTurnout(route, nodeId);
      }

      const lastIdx = route.segIds.length - 1;
      const targetSeg = this.network.segments.get(route.targetSeg);
      if (targetSeg) {
        const targetOccupied = this._isSegmentOccupiedByOther(train, route.targetSeg);
        const targetReserved = targetSeg.reservedBy && targetSeg.reservedBy !== route.id;

        if (idx === lastIdx - 1) {
          // Approaching the platform: hold at the home signal until it clears.
          if (targetOccupied || targetReserved) {
            train.destinationHold = true;
            train.holdReason = 'Platform occupied — held at home signal';
          } else {
            train.destinationHold = false;
            if (!targetSeg.reservedBy) {
              targetSeg.reservedBy = route.id;
              route.targetReserved = true;
            }
          }
        } else if (idx === lastIdx - 2 && (targetOccupied || targetReserved)) {
          // Look one block ahead so there is room to brake for the home signal.
          train.destinationHold = true;
          train.holdReason = 'Platform occupied — held at home signal';
        } else if (idx >= lastIdx) {
          train.destinationHold = false;
          if (!targetSeg.reservedBy) {
            targetSeg.reservedBy = route.id;
            route.targetReserved = true;
          }
        } else if (train.destinationHold && !targetOccupied && !targetReserved) {
          train.destinationHold = false;
          train.holdReason = '';
        }
      }

      if (idx >= lastIdx) {
        const onTarget = lead.segId === route.targetSeg;
        const slow = Math.abs(train.speed) < 2.5;
        const past = targetSeg ? lead.dist > targetSeg.length * 0.9 : true;
        if (onTarget && (slow || past)) {
          route.reachedEnd = true;
          if (!train.service && !route.autoHold) {
            route.autoHold = true;
            this.releaseRoute(route, 'arrived');
            train._autoWait = true;
            train._autoTargetSeg = route.targetSeg;
          }
        }
      }
    }
  }

  _ensureAutoObjectives() {
    for (const train of this.trainMgr.trains) {
      if (train.derailed || train.service || !train.autoDriver) {
        if (!train.autoDriver) {
          train._autoWait = false;
          if (train.routeRequest && train.routeRequest.auto && !train.service) {
            this.clearRequest(train);
          }
        }
        continue;
      }
      if (train.route || train.routeRequest) continue;

      const lead = train.vehicles[0];
      if (!lead) continue;

      if (train._autoWait) {
        if (lead.segId === train._autoTargetSeg) continue;
        train._autoWait = false;
      }

      const circ = circuitOf(lead.segId);
      let targetSeg = circ ? STATION_BY_CIRCUIT[circ] : null;
      if (!targetSeg) {
        // On a crossover or a non-mainline segment: head for the nearest platform.
        let best = null;
        let bestDist = Infinity;
        for (const segId of STATION_SEGMENTS) {
          const seg = this.network.segments.get(segId);
          if (!seg) continue;
          const d = Math.hypot(lead.x - seg.samples[Math.floor(seg.samples.length / 2)].x,
                               lead.y - seg.samples[Math.floor(seg.samples.length / 2)].y);
          if (d < bestDist) {
            bestDist = d;
            best = segId;
          }
        }
        targetSeg = best;
      }
      if (!targetSeg) continue;

      this.requestRoute(train, targetSeg, {
        label: 'Next station',
        priority: 2,
        auto: true,
        avoidCrossovers: true,
        allowReverseMainline: true
      });
    }
  }

  _processRequests(dt) {
    const requests = [];
    for (const train of this.trainMgr.trains) {
      if (train.derailed) {
        if (train.route) this.releaseRoute(train.route, 'derailed');
        continue;
      }
      if (train.route) {
        train.routeHold = false;
        continue;
      }
      const req = train.routeRequest;
      if (!req) {
        train.routeHold = false;
        continue;
      }
      train._requestWait = (train._requestWait || 0) + dt;
      requests.push({ train, req, priority: this._priorityFor(train) });
    }

    requests.sort((a, b) => (b.priority - a.priority) || (a.req.createdAt - b.req.createdAt));

    for (const { train, req } of requests) {
      if (train.route) continue;

      let route = train._pendingRoute;
      const needsReplan = !route ||
        route.targetSeg !== req.targetSeg ||
        route.serviceId !== req.serviceId ||
        route.attempts >= 3 && performance.now() - route.lastAttempt > 4000;

      if (needsReplan) {
        if (route) this.routes.delete(route.id);
        const planned = this._plan(train, req, route);
        if (!planned) {
          train.routeHold = true;
          train.holdReason = `No route to ${req.label}`;
          this.stats.held++;
          continue;
        }
        route = this._makeRoute(train, req, planned);
        this.routes.set(route.id, route);
        train._pendingRoute = route;
        train._routeRetry = 0.8;
      } else {
        train._routeRetry = (train._routeRetry || 0) - dt;
        if (train._routeRetry > 0 && route.state === 'pending') {
          train.routeHold = true;
          train.holdReason = route.conflict || 'Held at signal';
          continue;
        }
        train._routeRetry = 0.8;
      }

      if (route.state === 'active') continue;

      if (this.mode === 'manual') {
        route.state = 'pending';
        train.routeHold = true;
        train.holdReason = 'Awaiting signaller';
        continue;
      }

      const res = this._tryReserve(route);
      if (res.ok) {
        train._pendingRoute = null;
        train.routeHold = false;
        train.holdReason = '';
        if (this.onEvent) this.onEvent(`Route set: ${route.label} (${route.segIds.length} blocks)`);
      } else {
        route.state = 'pending';
        route.conflict = res.reason;
        route.lastAttempt = performance.now();
        route.attempts = (route.attempts || 0) + 1;
        route.avoid = route.avoid || new Set();
        if (res.conflictSeg) route.avoid.add(res.conflictSeg);
        train.routeHold = true;
        train.holdReason = res.reason;
        this.stats.conflicts++;
      }
    }
  }

  _plan(train, req, previous) {
    const lead = train.vehicles[0];
    if (!lead) return null;
    const travelSign = (train.dir < 0 ? -1 : 1) * lead.segDir;
    const startDir = travelSign < 0 ? -1 : 1;

    const circA = circuitOf(lead.segId);
    const circB = circuitOf(req.targetSeg);
    // A move that starts and ends on the same circuit must stay on that
    // circuit, otherwise a local lap can shortcut across a crossover, visit a
    // neighbour's platform and deadlock against its home train.
    const local = req.avoidCrossovers || (circA && circA === circB);
    const avoid = new Set(previous && previous.avoid ? previous.avoid : []);

    return this.findPath(lead.segId, startDir, req.targetSeg, {
      avoidCrossovers: local,
      allowReverseMainline: req.allowReverseMainline || !req.clockwise,
      avoid,
      maxStates: 400
    });
  }

  _makeRoute(train, req, path) {
    const id = 'R' + (this.nextRouteId++);
    return {
      id,
      train,
      targetSeg: req.targetSeg,
      label: req.label,
      serviceId: req.serviceId,
      priority: req.priority,
      clockwise: req.clockwise,
      segIds: path.segIds,
      turnouts: path.turnouts,
      turnoutPositions: path.turnoutPositions,
      cost: path.cost,
      state: 'pending',
      color: ROUTE_COLORS[(this.nextRouteId - 2) % ROUTE_COLORS.length],
      createdAt: performance.now(),
      releasedSegs: new Set(),
      releasedTurnouts: new Set(),
      progressIndex: 0,
      attempts: 0,
      avoid: new Set(),
      conflict: ''
    };
  }

  // ---------------------------------------------------------------------
  // Reservation
  // ---------------------------------------------------------------------

  _occupiedSegments(excludeTrain) {
    const set = new Set();
    for (const tr of this.trainMgr.trains) {
      if (tr === excludeTrain || tr.derailed || tr.offStage) continue;
      for (const v of tr.vehicles) if (v.segId) set.add(v.segId);
    }
    for (const lc of this.trainMgr.looseConsists) {
      for (const v of lc.vehicles) if (v.segId) set.add(v.segId);
    }
    return set;
  }

  _isSegmentOccupiedByOther(excludeTrain, segId) {
    for (const tr of this.trainMgr.trains) {
      if (tr === excludeTrain || tr.derailed || tr.offStage) continue;
      for (const v of tr.vehicles) if (v.segId === segId) return true;
    }
    for (const lc of this.trainMgr.looseConsists) {
      for (const v of lc.vehicles) if (v.segId === segId) return true;
    }
    return false;
  }

  _tryReserve(route) {
    const train = route.train;
    const occupied = this._occupiedSegments(train);

    // The final segment (the destination platform) is deliberately *not*
    // reserved up front. A train may approach it while another train is still
    // standing there; the signaller holds it at the platform home signal and
    // only takes the platform block once it is clear. This is what prevents
    // two terminating services from deadlocking on each other's platforms.
    const reserveSegs = route.segIds.length > 1
      ? route.segIds.slice(0, -1)
      : [];

    for (const sid of reserveSegs) {
      const seg = this.network.segments.get(sid);
      if (!seg) return { ok: false, reason: 'Missing track block' };
      if (seg.reservedBy && seg.reservedBy !== route.id) {
        return { ok: false, reason: `Block ${sid} reserved by ${seg.reservedBy}`, conflictSeg: sid };
      }
      if (occupied.has(sid)) {
        return { ok: false, reason: `Block ${sid} occupied`, conflictSeg: sid };
      }
    }

    // Only one train may be booked into a platform at a time.
    const targetSeg = this.network.segments.get(route.targetSeg);
    if (targetSeg && targetSeg.targetClaim && targetSeg.targetClaim !== route.id) {
      return { ok: false, reason: 'Platform already claimed', conflictSeg: route.targetSeg };
    }

    const others = this.trainMgr.trains.filter(tr => tr !== train && !tr.offStage);

    for (const [nodeId, state] of route.turnouts) {
      const t = this.network.turnouts.get(nodeId);
      if (!t) continue;
      if (t.routeLock && t.routeLock !== route.id) {
        return { ok: false, reason: `Points ${t.label} locked`, conflictSeg: t.trunkSeg };
      }
      if (t.state !== state && this.network.isTurnoutLocked(nodeId, others)) {
        return { ok: false, reason: `Points ${t.label} under a train`, conflictSeg: t.trunkSeg };
      }
    }

    for (const other of this.routes.values()) {
      if (other === route || other.state !== 'active') continue;
      for (const [nodeId, state] of route.turnouts) {
        const os = other.turnouts.get(nodeId);
        if (os && os !== state) {
          return { ok: false, reason: `Conflicts with ${other.id}`, conflictSeg: other.targetSeg };
        }
      }
      for (const sid of reserveSegs) {
        if (other.segIds.includes(sid) && sid !== other.targetSeg && !other.releasedSegs.has(sid)) {
          return { ok: false, reason: `Route ${other.id} ahead`, conflictSeg: sid };
        }
      }
    }

    // Commit.
    route.state = 'active';
    route.grantedAt = performance.now();
    route.conflict = '';
    for (const sid of reserveSegs) {
      const seg = this.network.segments.get(sid);
      if (seg) seg.reservedBy = route.id;
    }
    if (targetSeg) targetSeg.targetClaim = route.id;
    route.targetReserved = false;
    for (const [nodeId, state] of route.turnouts) {
      const t = this.network.turnouts.get(nodeId);
      if (!t) continue;
      t.routeLock = route.id;
      t.routeState = state;
      t.releaseWhenClear = false;
      t._trainSeen = false;
      t.state = state;
    }
    train.route = route;
    train.routeHold = false;
    train.destinationHold = false;
    train.holdReason = '';
    train._requestWait = 0;
    this.stats.granted++;
    return { ok: true };
  }

  grantRoute(routeId) {
    const route = this.routes.get(routeId);
    if (!route) return { ok: false, message: 'Route is no longer pending' };
    if (route.state === 'active') return { ok: true, route };
    const res = this._tryReserve(route);
    if (!res.ok) return { ok: false, message: res.reason };
    if (route.train && route.train._pendingRoute === route) route.train._pendingRoute = null;
    return { ok: true, route };
  }

  grantAll() {
    let granted = 0;
    const pending = this._sortedPending();
    for (const route of pending) {
      if (this.grantRoute(route.id).ok) granted++;
    }
    return granted;
  }

  releaseRoute(route, reason = '') {
    if (!route) return;
    for (const sid of route.segIds) {
      const seg = this.network.segments.get(sid);
      if (seg && seg.reservedBy === route.id) seg.reservedBy = null;
    }
    const targetSeg = this.network.segments.get(route.targetSeg);
    if (targetSeg) {
      if (targetSeg.targetClaim === route.id) targetSeg.targetClaim = null;
      if (targetSeg.reservedBy === route.id) targetSeg.reservedBy = null;
    }
    for (const nodeId of route.turnouts.keys()) {
      this._releaseTurnout(route, nodeId);
    }
    route.state = 'released';
    route.releaseReason = reason;
    if (route.train) {
      if (route.train.route === route) route.train.route = null;
      if (route.train._pendingRoute === route) route.train._pendingRoute = null;
      route.train.destinationHold = false;
    }
    this.routes.delete(route.id);
    this.stats.released++;
  }

  _releaseTurnout(route, nodeId) {
    const t = this.network.turnouts.get(nodeId);
    if (!t) return;
    route.releasedTurnouts.add(nodeId);
    if (t.routeLock === route.id) {
      t.routeLock = null;
      t.routeState = null;
    }

    // If another active route needs this point, hand the lock over.
    for (const other of this.routes.values()) {
      if (other === route || other.state !== 'active') continue;
      const wanted = other.turnouts.get(nodeId);
      if (!wanted) continue;
      t.state = wanted;
      t.routeLock = other.id;
      t.routeState = wanted;
      return;
    }

    // Otherwise normalise once every train is clear of the blades.
    const node = this.network.nodes.get(nodeId);
    let near = false;
    if (node) {
      for (const tr of this.trainMgr.trains) {
        if (tr.offStage) continue;
        for (const v of tr.vehicles) {
          if (Math.hypot(v.x - node.x, v.y - node.y) < 34) {
            near = true;
            break;
          }
        }
        if (near) break;
      }
    }
    if (near) {
      // Let the existing spring-back logic finish the job when it clears.
      if (t.state === 'diverging') {
        t.releaseWhenClear = true;
        t._trainSeen = true;
      }
    } else {
      t.state = 'normal';
      t.releaseWhenClear = false;
      t._trainSeen = false;
    }
  }

  _cleanupRoutes() {
    // Drop stale pending routes whose train has moved on or lost its request.
    for (const [id, route] of [...this.routes.entries()]) {
      if (route.state !== 'pending') continue;
      const train = route.train;
      if (!train || train.derailed || !train.routeRequest || train.routeRequest.targetSeg !== route.targetSeg) {
        this.routes.delete(id);
        if (train && train._pendingRoute === route) train._pendingRoute = null;
      }
    }
  }

  _priorityFor(train) {
    if (!train) return 0;
    let p = 2;
    const svc = train.service;
    if (svc) {
      p = svc.priority != null ? svc.priority : 3;
      const delay = svc.delay || 0;
      if (delay > 8) p += 2;
      else if (delay > 3) p += 1;
    } else if (train.routeRequest && train.routeRequest.priority) {
      p = Math.max(p, train.routeRequest.priority);
    }
    p += Math.min(3, Math.floor((train._requestWait || 0) / 15));
    return p;
  }

  // ---------------------------------------------------------------------
  // UI helpers
  // ---------------------------------------------------------------------

  // Pending routes in the order a signaller should consider them: service
  // priority plus how long the train has been waiting, then oldest first.
  _sortedPending() {
    const pending = [...this.routes.values()].filter(r => r.state === 'pending');
    pending.sort((a, b) =>
      (this._priorityFor(b.train) - this._priorityFor(a.train)) ||
      (a.createdAt - b.createdAt)
    );
    return pending;
  }

  getStatus() {
    const active = [];
    for (const route of this.routes.values()) {
      if (route.state === 'active') active.push(route);
    }
    const held = this.trainMgr.trains.filter(t => t.routeHold && !t.route).length;
    return { mode: this.mode, active, pending: this._sortedPending(), held, stats: this.stats };
  }

  activeRouteFor(train) {
    return train && train.route ? train.route : null;
  }

  routeSummary() {
    const st = this.getStatus();
    const parts = [`${st.mode === 'auto' ? 'AUTO' : 'MANUAL'}`, `${st.active.length} set`];
    if (st.pending.length) parts.push(`${st.pending.length} waiting`);
    if (st.held) parts.push(`${st.held} held`);
    return parts.join(' • ');
  }
}
