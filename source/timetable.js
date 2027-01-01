// Timetable Service Mode — booked services, platform calls, punctuality,
// cancellations and a debrief. Drives the signaller AI leg by leg.

const CLOCK_RATE = 0.22; // sim minutes per real second at 1× speed
const DEFAULT_START = 8 * 60; // 08:00
const TURNAROUND = 2.0; // sim minutes between services for the same stock

export const TIMETABLE_STATIONS = {
  oakworth_p1: { key: 'oakworth_p1', name: 'Oakworth', platform: 'P1', short: 'OAKWORTH P1', seg: 'o_station', circuit: 'outer' },
  oakworth_p2: { key: 'oakworth_p2', name: 'Oakworth', platform: 'P2', short: 'OAKWORTH P2', seg: 'i_station', circuit: 'inner' },
  oakworth_p3: { key: 'oakworth_p3', name: 'Oakworth', platform: 'P3', short: 'OAKWORTH P3', seg: 'p3_plat', circuit: 'inner' },
  south_central: { key: 'south_central', name: 'South Central', platform: '', short: 'SOUTH CENTRAL', seg: 'c3_station', circuit: 'c3' },
  north_parkway: { key: 'north_parkway', name: 'North Parkway', platform: '', short: 'NORTH PARKWAY', seg: 'c4_station', circuit: 'c4' },
  southgate: { key: 'southgate', name: 'Southgate', platform: '', short: 'SOUTHGATE', seg: 'c5_station', circuit: 'c5' }
};

const STATION_KEYS = Object.keys(TIMETABLE_STATIONS);

function fmt(minutes) {
  if (minutes == null || !isFinite(minutes)) return '--:--';
  const m = ((minutes % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(Math.floor(m % 60)).padStart(2, '0');
  return `${hh}:${mm}`;
}

function cleanDelay(d) {
  return Math.max(0, Math.round(d * 10) / 10);
}

// A diagram is a sequence of single-leg services for one locomotive. Chaining
// them means each service starts where the previous one finished, so no
// hidden stock movements are needed.
// Each circuit is effectively single track with one platform, so a through
// express cannot call at a loop whose home train is standing in the platform:
// the waiting express blocks the only departure road. The default day
// therefore opens with a paired swap — Scotsman runs Oakworth P1 → South
// Central while the Deltic runs South Central → Oakworth P1 — so both
// platforms are vacated at the same moment. After the swap each works local
// laps on its new circuit, which stays deadlock-free by construction.
// Further cross-circuit workings remain available through the timetable
// editor for users who want to path additional trains across the ladder.
const LOCAL_LAPS = (station, count) =>
  Array.from({ length: count }, () => [station, station]);

const DEFAULT_DIAGRAMS = [
  {
    stock: 'scotsman',
    type: 'express',
    startOffset: 0,
    // Opening cross-circuit working: Scotsman leaves the Outer loop at Oakworth
    // P1 for South Central on Circuit 3, then works four local laps there. At
    // the same time the Deltic runs the opposite way, so the two expresses swap
    // circuits across the crossover ladder without either platform being left
    // occupied. This is the booked cross-line move in the default day.
    turns: [
      ['oakworth_p1', 'south_central'],
      ...LOCAL_LAPS('south_central', 4)
    ]
  },
  {
    stock: 'class47',
    type: 'passenger',
    startOffset: 7,
    turns: LOCAL_LAPS('oakworth_p2', 5)
  },
  {
    stock: 'deltic',
    type: 'express',
    startOffset: 0,
    // The return half of the opening swap: South Central to Oakworth P1, then
    // four local laps on the Outer loop.
    turns: [
      ['south_central', 'oakworth_p1'],
      ...LOCAL_LAPS('oakworth_p1', 4)
    ]
  },
  {
    stock: 'king',
    type: 'passenger',
    startOffset: 13,
    turns: LOCAL_LAPS('north_parkway', 4)
  },
  {
    stock: 'hst125',
    type: 'express',
    startOffset: 16,
    turns: LOCAL_LAPS('southgate', 5)
  }
];

export class TimetableManager {
  constructor(network, trainMgr, router) {
    this.network = network;
    this.trainMgr = trainMgr;
    this.router = router;
    this.active = false;
    this.paused = false;
    this.timeScale = 1;
    this.clockMinutes = DEFAULT_START;
    this.startClock = DEFAULT_START;
    this.name = 'Saturday Morning';
    this.services = [];
    this.diagrams = new Map(); // stock -> [service ids]
    this.serviceById = new Map();
    this.stats = this._emptyStats();
    this.onEvent = null;
    this.onAnnouncement = null;
    this._lastTick = 0;
    this._completedNotified = false;
  }

  _emptyStats() {
    return {
      services: 0,
      completed: 0,
      cancelled: 0,
      onTime: 0,
      totalDelay: 0,
      maxDelay: 0,
      startedAt: null,
      endedAt: null
    };
  }

  // ---------------------------------------------------------------------
  // Build / start / stop
  // ---------------------------------------------------------------------

  buildDefault() {
    const services = [];
    const diagrams = new Map();
    let counter = 1;

    for (const diagram of DEFAULT_DIAGRAMS) {
      const train = this.trainMgr.trains.find(t => t.id === diagram.stock);
      if (!train) continue;
      const ids = [];
      let cursor = DEFAULT_START + diagram.startOffset;

      for (const [fromKey, toKey] of diagram.turns) {
        const from = TIMETABLE_STATIONS[fromKey];
        const to = TIMETABLE_STATIONS[toKey];
        if (!from || !to) continue;
        const leg = this._estimateLeg(fromKey, toKey, train.maxSpeed, diagram.type);
        const depart = cursor;
        const arrive = depart + leg;
        const id = `${diagram.type === 'express' ? '1A' : '2A'}${String(counter).padStart(2, '0')}`;
        const service = {
          id,
          headcode: id,
          stock: diagram.stock,
          type: diagram.type,
          priority: diagram.type === 'express' ? 4 : 3,
          from: fromKey,
          to: toKey,
          calls: [
            { station: fromKey, arrive: depart, depart, actualArrive: null, actualDepart: null },
            { station: toKey, arrive, depart: null, actualArrive: null, actualDepart: null }
          ],
          depart,
          arrive,
          state: 'scheduled',
          currentCall: 0,
          targetCall: 1,
          targetSeg: to.seg,
          originSeg: from.seg,
          delay: 0,
          actualArrive: null,
          actualDepart: null,
          dwellUntil: 0,
          legStart: 0,
          train: null,
          diagramIndex: ids.length,
          held: false,
          leftOrigin: false,
          cancelReason: ''
        };
        services.push(service);
        ids.push(id);
        counter++;
        cursor = arrive + TURNAROUND;
      }
      diagrams.set(diagram.stock, ids);
    }

    return { name: 'Saturday Morning', services, diagrams };
  }

  resetToDefault() {
    if (this.active) this.stop();
    const built = this.buildDefault();
    this.name = built.name;
    this.services = built.services;
    this.diagrams = built.diagrams;
    this.serviceById = new Map(this.services.map(s => [s.id, s]));
    this.startClock = DEFAULT_START;
    this.clockMinutes = DEFAULT_START;
    this.stats = this._emptyStats();
    this.active = false;
    this.paused = false;
    return true;
  }

  _estimateLeg(fromKey, toKey, maxSpeed, type = 'express') {
    const from = TIMETABLE_STATIONS[fromKey];
    const to = TIMETABLE_STATIONS[toKey];
    if (!from || !to) return 8;
    const est = this.router.estimatePath(from.seg, to.seg, {});
    const length = est ? est.length : 2600;
    const throttleFrac = type === 'express' ? 0.78 : 0.68;
    const speed = Math.max(25, (maxSpeed || 80) * throttleFrac * 0.88);
    const simMinutes = (length / speed) * CLOCK_RATE + 1.0;
    return Math.max(4, Math.ceil(simMinutes));
  }

  estimateLeg(fromKey, toKey, stockId, type = 'passenger') {
    const train = this.trainMgr.trains.find(t => t.id === stockId);
    return this._estimateLeg(fromKey, toKey, train ? train.maxSpeed : 80, type);
  }

  start() {
    // Only generate the default day when nothing has been loaded. An imported
    // timetable must survive pressing Start Day.
    if (!this.services.length) {
      const built = this.buildDefault();
      this.name = built.name;
      this.services = built.services;
      this.diagrams = built.diagrams;
      this.startClock = DEFAULT_START;
    }
    this.serviceById = new Map(this.services.map(s => [s.id, s]));

    // Restore any trains staged off-stage from a previous timetable run.
    this._restoreOffStage();

    // Reset every working to its booked state so Restart Day is deterministic.
    for (const s of this.services) {
      s.state = 'scheduled';
      s.currentCall = 0;
      s.targetCall = 1;
      s.delay = 0;
      s.actualArrive = null;
      s.actualDepart = null;
      s.dwellUntil = 0;
      s.legStart = 0;
      s.train = null;
      s.held = false;
      s.leftOrigin = false;
      s.departAnnounced = false;
      s.cancelReason = '';
      s.completedAt = null;
    }

    this.clockMinutes = this.startClock != null ? this.startClock : DEFAULT_START;
    this.stats = this._emptyStats();
    this.stats.startedAt = this.clockMinutes;
    this.active = true;
    this.paused = false;
    this._completedNotified = false;

    // Clear all point locks and put the layout straight.
    for (const t of this.network.turnouts.values()) {
      t.state = 'normal';
      t.releaseWhenClear = false;
      t._trainSeen = false;
      t.routeLock = null;
      t.routeState = null;
    }
    for (const seg of this.network.segments.values()) seg.reservedBy = null;

    for (const train of this.trainMgr.trains) {
      this.router.finishRoute(train);
      this.router.clearRequest(train);
      train.service = null;
      train.stopTarget = null;
      train.stopReached = false;
      train.autoDriver = false;
      train.throttle = 0;
      train.dir = 0;
      train.speed = 0;
      train.routeHold = false;
      train._autoWait = false;
    }

    // Place each diagram's stock at its first origin and assign service 1.
    for (const [stock, ids] of this.diagrams) {
      const train = this.trainMgr.trains.find(t => t.id === stock);
      if (!train) continue;
      const first = this.serviceById.get(ids[0]);
      if (!first) continue;
      const origin = TIMETABLE_STATIONS[first.from];
      if (!origin) continue;

      if (train.derailed) {
        train.derailed = false;
        train.derailReason = '';
      }
      const seg = this.network.segments.get(origin.seg);
      if (stock === 'duchess' && typeof this.trainMgr.attachDuchessCoaches === 'function') {
        this.trainMgr.attachDuchessCoaches(2);
      }
      this.trainMgr.placeConsist(train, origin.seg, seg.length * 0.55, 1);
      train.speed = 0;
      train.throttle = 0;
      train.dir = 0;
      train.autoDriver = false;
      train.stationDwell = 0;
      train._lastStationSeg = null;

      first.train = train;
      first.state = 'scheduled';
      train.service = first;
    }

    // Stage unscheduled trains sitting on running lines off-stage so they do not
    // block custom single-service or partial timetables.
    for (const train of this.trainMgr.trains) {
      if (this.diagrams.has(train.id)) continue;
      const onMainline = train.vehicles.some(v => {
        const seg = this.network.segments.get(v.segId);
        return seg && !seg.isSiding && !seg.isTurntableBridge;
      });
      if (onMainline) {
        const lead = train.vehicles[0];
        if (lead) {
          train._savedBeforeOffStage = { segId: lead.segId, dist: lead.dist, segDir: lead.segDir };
        }
        train.offStage = true;
      }
    }

    this.trainMgr.atpEnabled = true;
    this.network.interlockingEnabled = true;
    if (this.onEvent) this.onEvent(`Timetable started: ${this.name} — ${this.services.length} services`);
    return true;
  }

  _restoreOffStage() {
    for (const train of this.trainMgr.trains) {
      if (train.offStage) {
        train.offStage = false;
        const saved = train._savedBeforeOffStage;
        if (saved && this.network.segments.has(saved.segId)) {
          this.trainMgr.placeConsist(train, saved.segId, saved.dist, saved.segDir);
        }
        delete train._savedBeforeOffStage;
      }
    }
  }

  stop() {
    if (!this.active) return false;
    for (const train of this.trainMgr.trains) {
      this.router.finishRoute(train);
      this.router.clearRequest(train);
      if (train.service) {
        train.service = null;
        train.autoDriver = false;
        train.throttle = 0;
        train.dir = 0;
      }
      train.stopTarget = null;
      train.stopReached = false;
      train.routeHold = false;
    }
    this._restoreOffStage();
    this.active = false;
    this.paused = false;
    if (this.onEvent) this.onEvent('Timetable stopped — manual driving restored');
    return true;
  }

  setPaused(paused) {
    this.paused = !!paused;
    return this.paused;
  }

  cycleSpeed() {
    const speeds = [0.5, 1, 2, 4];
    const idx = speeds.indexOf(this.timeScale);
    this.timeScale = speeds[(idx + 1) % speeds.length];
    return this.timeScale;
  }

  // ---------------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------------

  update(dt) {
    if (!this.active || this.paused) return;
    this.clockMinutes += dt * CLOCK_RATE * this.timeScale;

    for (const service of this.services) {
      if (service.state === 'cancelled' || service.state === 'completed') continue;
      // A service cannot board until its stock has been attached. Chained
      // diagrams attach the next working when the previous one completes, so
      // this also stops later workings being cancelled merely because their
      // booked time passed while the stock was still out on a lap.
      if (!service.train) continue;
      if (service.state === 'scheduled') {
        if (this.clockMinutes >= service.depart - 0.6) service.state = 'boarding';
      }
      if (service.state === 'boarding') {
        if (this.clockMinutes >= service.depart) this._departService(service);
      } else if (service.state === 'positioning' || service.state === 'enroute' || service.state === 'dwelling') {
        this._updateService(service, dt);
      }
    }

    if (!this._completedNotified && this.services.length &&
        this.services.every(s => s.state === 'completed' || s.state === 'cancelled')) {
      this._completedNotified = true;
      this.stats.endedAt = this.clockMinutes;
      if (this.onEvent) this.onEvent('Timetable complete — open Debrief for the day\'s results');
    }
  }

  _departService(service, fromPositioning = false) {
    const train = service.train;
    if (!train) {
      service.state = 'cancelled';
      service.cancelReason = 'No stock';
      this.stats.cancelled++;
      return;
    }
    if (train.derailed) {
      this._cancelService(service, 'Stock derailed');
      return;
    }

    const origin = TIMETABLE_STATIONS[service.from];
    const lead = train.vehicles[0];
    if (!origin || !lead) {
      this._cancelService(service, 'No stock');
      return;
    }

    // If the stock is not at the origin platform, run empty to it first.
    if (!fromPositioning && lead.segId !== origin.seg) {
      service.state = 'positioning';
      train.autoDriver = true;
      train.dir = 1;
      train.throttle = 45;
      train.stopTarget = null;
      train.stopReached = false;
      const seg = this.network.segments.get(origin.seg);
      this.router.requestRoute(train, origin.seg, {
        label: `${service.headcode} empty to ${origin.short}`,
        priority: 1,
        clockwise: true,
        serviceId: service.id
      });
      train.stopTarget = { segId: origin.seg, dist: seg.length * 0.55 };
      return;
    }

    service.state = 'enroute';
    service.actualDepart = this.clockMinutes;
    service.legStart = this.clockMinutes;
    service.leftOrigin = false;
    service.departAnnounced = false;
    service.held = false;
    const call = service.calls[0];
    if (call && call.depart != null) {
      call.actualDepart = this.clockMinutes;
      const depDelay = Math.max(0, this.clockMinutes - call.depart);
      service.delay = Math.max(service.delay, depDelay);
    }

    train.autoDriver = true;
    train.dir = 1;
    train.throttle = service.type === 'express' ? 78 : 68;
    train.stopTarget = null;
    train.stopReached = false;
    this._requestNextLeg(service);
  }

  _emitDepartureAnnouncement(service) {
    if (service.departAnnounced) return;
    service.departAnnounced = true;
    const call = service.calls[0];
    const origin = TIMETABLE_STATIONS[service.from];
    const dest = TIMETABLE_STATIONS[service.to];
    if (this.onAnnouncement) {
      this.onAnnouncement({
        kind: 'departure',
        service,
        stationKey: service.from,
        originKey: service.from,
        destinationKey: service.to,
        bookedTime: call && call.depart != null ? call.depart : service.depart,
        delay: cleanDelay(service.delay || 0),
        isIntermediate: false
      });
    }
    if (this.onEvent && origin && dest) {
      this.onEvent(`${service.headcode} departed ${origin.short} for ${dest.short}`);
    }
  }

  _requestNextLeg(service) {
    const train = service.train;
    if (!train) return;
    const nextIdx = service.currentCall + 1;
    if (nextIdx >= service.calls.length) {
      this._completeService(service);
      return;
    }
    const call = service.calls[nextIdx];
    const station = TIMETABLE_STATIONS[call.station];
    if (!station) {
      this._completeService(service);
      return;
    }

    service.targetCall = nextIdx;
    service.targetSeg = station.seg;
    service.legStart = this.clockMinutes;
    service.state = 'enroute';
    service.leftOrigin = false;

    train.autoDriver = true;
    train.dir = 1;
    train.throttle = service.type === 'express' ? 78 : 68;
    train.stopTarget = null;
    train.stopReached = false;

    this.router.requestRoute(train, station.seg, {
      label: `${service.headcode} → ${station.short}`,
      priority: service.priority,
      clockwise: true,
      serviceId: service.id
    });
  }

  _updateService(service, dt) {
    const train = service.train;
    if (!train) {
      service.state = 'cancelled';
      this.stats.cancelled++;
      return;
    }
    if (train.derailed) {
      this._cancelService(service, 'Stock derailed');
      return;
    }
    const lead = train.vehicles[0];
    if (!lead) return;

    if (service.state === 'positioning') {
      if (lead.segId === service.originSeg && Math.abs(train.speed) < 1.2) {
        train.stopTarget = null;
        train.stopReached = false;
        train.speed = 0;
        this._departService(service, true);
      }
      return;
    }

    if (service.state === 'enroute') {
      if (!service.departAnnounced && (train.route || Math.abs(train.speed) > 0.5)) {
        this._emitDepartureAnnouncement(service);
      }
      if (lead.segId !== service.originSeg) service.leftOrigin = true;
      if (service.leftOrigin && lead.segId === service.targetSeg && !train.stopTarget) {
        const seg = this.network.segments.get(service.targetSeg);
        if (seg) train.stopTarget = { segId: service.targetSeg, dist: seg.length * 0.55 };
      }

      const atTarget = lead.segId === service.targetSeg;
      const stopped = Math.abs(train.speed) < 1.2;
      if (atTarget && stopped && service.leftOrigin) {
        this._arriveAtCall(service);
        return;
      }

      // Safety net: flag a leg that has taken more than 45 sim minutes.
      // Do not force a hold when the signaller has already granted a route and
      // the train is running — congestion is handled by routeHold instead.
      if (this.clockMinutes - service.legStart > 45) {
        if (!train.route) {
          service.held = true;
          train.routeHold = true;
        }
      } else if (train.route && Math.abs(train.speed) > 1) {
        service.held = false;
      }
      return;
    }

    if (service.state === 'dwelling') {
      if (this.clockMinutes >= service.dwellUntil) {
        service.currentCall = service.targetCall;
        if (service.currentCall >= service.calls.length - 1) {
          this._completeService(service);
        } else {
          train.autoDriver = true;
          train.dir = 1;
          train.throttle = service.type === 'express' ? 78 : 68;
          this._requestNextLeg(service);
          const curCall = service.calls[service.currentCall];
          if (curCall && this.onAnnouncement) {
            const bookedDep = curCall.depart != null ? curCall.depart : this.clockMinutes;
            this.onAnnouncement({
              kind: 'departure',
              service,
              stationKey: curCall.station,
              originKey: service.from,
              destinationKey: service.to,
              bookedTime: bookedDep,
              delay: cleanDelay(Math.max(0, this.clockMinutes - bookedDep)),
              isIntermediate: true
            });
          }
        }
      }
    }
  }

  _arriveAtCall(service) {
    const train = service.train;
    const call = service.calls[service.targetCall];
    if (!call) {
      this._completeService(service);
      return;
    }
    call.actualArrive = this.clockMinutes;
    service.actualArrive = this.clockMinutes;
    const delay = cleanDelay(this.clockMinutes - call.arrive);
    service.delay = Math.max(service.delay, delay);
    service.held = false;

    train.speed = 0;
    train.throttle = 0;
    train.dir = 0;
    train.autoDriver = false;
    train.routeHold = true;
    train.stopTarget = null;
    train.stopReached = false;
    this.router.finishRoute(train);

    service.currentCall = service.targetCall;

    if (this.onEvent) {
      const station = TIMETABLE_STATIONS[call.station];
      const late = delay > 1 ? ` (${Math.round(delay)} min late)` : '';
      this.onEvent(`${service.headcode} arrived ${station ? station.short : call.station}${late}`);
    }

    const isTerminus = service.currentCall >= service.calls.length - 1;
    if (this.onAnnouncement) {
      this.onAnnouncement({
        kind: 'arrival',
        service,
        stationKey: call.station,
        originKey: service.from,
        destinationKey: service.to,
        bookedTime: service.depart,
        bookedArrive: call.arrive,
        delay,
        isTerminus
      });
    }

    if (isTerminus) {
      this._completeService(service);
      return;
    }

    service.state = 'dwelling';
    const bookedDepart = call.depart != null ? call.depart : this.clockMinutes + 1;
    service.dwellUntil = Math.max(this.clockMinutes + 0.8, bookedDepart);
    service.targetCall = service.currentCall + 1;
  }

  _completeService(service) {
    if (service.state === 'completed') return;
    service.state = 'completed';
    service.completedAt = this.clockMinutes;
    const train = service.train;
    const delay = cleanDelay(service.delay || 0);

    this.stats.completed++;
    this.stats.totalDelay += delay;
    this.stats.maxDelay = Math.max(this.stats.maxDelay, delay);
    if (delay <= 1) this.stats.onTime++;

    if (train) {
      train.speed = 0;
      train.throttle = 0;
      train.dir = 0;
      train.autoDriver = false;
      train.routeHold = true;
      train.stopTarget = null;
      train.stopReached = false;
      this.router.finishRoute(train);
      this.router.clearRequest(train);
      this._assignNextService(service, train);
    }

    if (this.onEvent) {
      this.onEvent(`${service.headcode} completed at ${TIMETABLE_STATIONS[service.to].short}${delay > 1 ? ` (${Math.round(delay)} late)` : ' — right time'}`);
    }
  }

  _assignNextService(completed, train) {
    const ids = this.diagrams.get(completed.stock) || [];
    const nextId = ids[completed.diagramIndex + 1];
    if (!nextId) {
      train.service = null;
      return;
    }
    const next = this.serviceById.get(nextId);
    if (!next) {
      train.service = null;
      return;
    }
    next.train = train;
    next.state = this.clockMinutes >= next.depart ? 'boarding' : 'scheduled';
    train.service = next;
    train.autoDriver = false;
    train.throttle = 0;
    train.dir = 0;
    train.speed = 0;
    train.routeHold = true;

    // If the next working starts somewhere else, the departure logic will run
    // an empty-stock positioning move.
    if (next.from !== completed.to) {
      next.state = 'scheduled';
    }
  }

  _cancelService(service, reason) {
    if (service.state === 'cancelled' || service.state === 'completed') return;
    service.state = 'cancelled';
    service.cancelReason = reason;
    this.stats.cancelled++;
    const train = service.train;
    if (train) {
      train.service = null;
      train.autoDriver = false;
      train.throttle = 0;
      train.dir = 0;
      this.router.finishRoute(train);
      this.router.clearRequest(train);
    }
    if (this.onEvent) this.onEvent(`${service.headcode} cancelled: ${reason}`);
  }

  cancelStock(stock, reason) {
    for (const service of this.services) {
      if (service.stock !== stock) continue;
      if (service.state === 'completed' || service.state === 'cancelled') continue;
      this._cancelService(service, reason);
    }
  }

  // ---------------------------------------------------------------------
  // Queries for the UI
  // ---------------------------------------------------------------------

  statusFor(service) {
    if (service.state === 'cancelled') return 'CANCELLED';
    if (service.state === 'completed') {
      return service.delay > 1 ? `ARRIVED +${Math.round(service.delay)}` : 'ARRIVED';
    }
    if (service.state === 'positioning') return 'EMPTY STOCK';
    if (service.state === 'dwelling') return 'AT PLATFORM';
    if (service.state === 'enroute') return service.held ? 'HELD' : 'EN ROUTE';
    if (service.state === 'boarding') return 'BOARDING';
    if (service.delay > 1) return `LATE ${Math.round(service.delay)}`;
    return 'SCHEDULED';
  }

  statusClass(service) {
    if (service.state === 'cancelled') return 'bad';
    if (service.state === 'completed') return service.delay > 1 ? 'warn' : 'good';
    if (service.held) return 'bad';
    if (service.state === 'enroute' || service.state === 'dwelling' || service.state === 'positioning') return 'live';
    if (service.state === 'boarding') return 'warn';
    if (service.delay > 1) return 'warn';
    return '';
  }

  getServiceRows() {
    return this.services.map(s => ({
      id: s.id,
      headcode: s.headcode,
      from: TIMETABLE_STATIONS[s.from] ? TIMETABLE_STATIONS[s.from].short : s.from,
      to: TIMETABLE_STATIONS[s.to] ? TIMETABLE_STATIONS[s.to].short : s.to,
      depart: fmt(s.depart),
      arrive: fmt(s.arrive),
      status: this.statusFor(s),
      cls: this.statusClass(s),
      delay: s.delay,
      active: !!(s.train && s.train.service === s)
    }));
  }

  getUpcomingDepartures(limit = 6) {
    const list = this.services
      .filter(s => s.state !== 'completed' && s.state !== 'cancelled')
      .sort((a, b) => a.depart - b.depart)
      .slice(0, limit);
    return list.map(s => ({
      time: fmt(s.depart),
      station: TIMETABLE_STATIONS[s.from] ? TIMETABLE_STATIONS[s.from].short : s.from,
      destination: TIMETABLE_STATIONS[s.to] ? TIMETABLE_STATIONS[s.to].short : s.to,
      platform: TIMETABLE_STATIONS[s.from] ? TIMETABLE_STATIONS[s.from].platform : '',
      headcode: s.headcode,
      status: this.statusFor(s),
      cls: this.statusClass(s),
      delay: s.delay
    }));
  }

  getDebrief() {
    const completed = this.stats.completed;
    const punctuality = completed ? Math.round((this.stats.onTime / completed) * 100) : 0;
    const avgDelay = completed ? Math.round((this.stats.totalDelay / completed) * 10) / 10 : 0;
    // Simple 0–100 operating score: most of it for running the booked service,
    // the rest for punctuality, with a penalty for cancellations.
    const total = this.services.length || 1;
    const score = Math.max(0, Math.min(100, Math.round(
      (completed / total) * 60
      + (punctuality / 100) * 40
      - (this.stats.cancelled / total) * 20
    )));
    const late = this.services
      .filter(s => s.state === 'completed' && s.delay > 1)
      .sort((a, b) => b.delay - a.delay)
      .slice(0, 6)
      .map(s => ({
        headcode: s.headcode,
        route: `${TIMETABLE_STATIONS[s.from].short} → ${TIMETABLE_STATIONS[s.to].short}`,
        delay: Math.round(s.delay)
      }));
    return {
      name: this.name,
      services: this.services.length,
      completed,
      cancelled: this.stats.cancelled,
      onTime: this.stats.onTime,
      punctuality,
      score,
      avgDelay,
      maxDelay: Math.round(this.stats.maxDelay * 10) / 10,
      late,
      startedAt: fmt(this.stats.startedAt),
      endedAt: this.stats.endedAt ? fmt(this.stats.endedAt) : fmt(this.clockMinutes)
    };
  }

  // ---------------------------------------------------------------------
  // Save / load / editor
  // ---------------------------------------------------------------------

  serialize() {
    return {
      active: this.active,
      paused: this.paused,
      timeScale: this.timeScale,
      clockMinutes: this.clockMinutes,
      startClock: this.startClock,
      name: this.name,
      stats: { ...this.stats },
      services: this.services.map(s => ({
        id: s.id,
        headcode: s.headcode,
        stock: s.stock,
        type: s.type,
        priority: s.priority,
        from: s.from,
        to: s.to,
        calls: s.calls.map(c => ({ ...c })),
        depart: s.depart,
        arrive: s.arrive,
        state: s.state,
        currentCall: s.currentCall,
        targetCall: s.targetCall,
        targetSeg: s.targetSeg,
        originSeg: s.originSeg,
        delay: s.delay,
        actualArrive: s.actualArrive,
        actualDepart: s.actualDepart,
        dwellUntil: s.dwellUntil,
        legStart: s.legStart,
        diagramIndex: s.diagramIndex,
        held: s.held,
        leftOrigin: s.leftOrigin,
        cancelReason: s.cancelReason
      }))
    };
  }

  restore(data) {
    if (!data || !Array.isArray(data.services) || !data.active) return false;
    const validTypes = new Set(['express', 'passenger', 'freight']);
    const validStates = new Set(['scheduled', 'boarding', 'positioning', 'enroute', 'dwelling', 'completed', 'cancelled']);
    const seenIds = new Set();
    const services = [];

    for (const s of data.services.slice(0, 200)) {
      if (
        !s || typeof s !== 'object' ||
        typeof s.from !== 'string' || !Object.hasOwn(TIMETABLE_STATIONS, s.from) ||
        typeof s.to !== 'string' || !Object.hasOwn(TIMETABLE_STATIONS, s.to)
      ) continue;

      const fromSt = TIMETABLE_STATIONS[s.from];
      const toSt = TIMETABLE_STATIONS[s.to];
      let id = String(s.id || `2A${String(services.length + 1).padStart(2, '0')}`).slice(0, 24);
      if (!id || seenIds.has(id)) {
        id = `2A${String(services.length + 1).padStart(2, '0')}_${services.length}`;
      }
      if (seenIds.has(id)) continue;
      seenIds.add(id);

      const depart = Number(s.depart);
      const arrive = Number(s.arrive);
      if (!isFinite(depart) || !isFinite(arrive)) continue;

      const rawCalls = Array.isArray(s.calls) ? s.calls.slice(0, 20) : [];
      const calls = [];
      for (const c of rawCalls) {
        if (!c || typeof c !== 'object' || typeof c.station !== 'string' || !Object.hasOwn(TIMETABLE_STATIONS, c.station)) continue;
        const cArr = Number(c.arrive);
        const cDep = c.depart == null ? null : Number(c.depart);
        const cActArr = c.actualArrive == null ? null : Number(c.actualArrive);
        const cActDep = c.actualDepart == null ? null : Number(c.actualDepart);
        calls.push({
          station: c.station,
          arrive: isFinite(cArr) ? cArr : depart,
          depart: (cDep != null && isFinite(cDep)) ? cDep : null,
          actualArrive: (cActArr != null && isFinite(cActArr)) ? cActArr : null,
          actualDepart: (cActDep != null && isFinite(cActDep)) ? cActDep : null
        });
      }
      if (!calls.length) {
        calls.push(
          { station: s.from, arrive: depart, depart, actualArrive: null, actualDepart: null },
          { station: s.to, arrive, depart: null, actualArrive: null, actualDepart: null }
        );
      }

      const maxCallIdx = calls.length - 1;
      const curCall = Number.isInteger(s.currentCall) ? Math.max(0, Math.min(maxCallIdx, s.currentCall)) : 0;
      const tgtCall = Number.isInteger(s.targetCall) ? Math.max(0, Math.min(maxCallIdx, s.targetCall)) : Math.min(1, maxCallIdx);
      const svcType = validTypes.has(s.type) ? s.type : 'passenger';
      const svcState = validStates.has(s.state) ? s.state : 'scheduled';
      const rawPri = Number(s.priority);
      const priority = isFinite(rawPri) ? Math.max(1, Math.min(5, Math.round(rawPri))) : (svcType === 'express' ? 4 : 3);
      const delay = isFinite(Number(s.delay)) ? Math.max(0, Number(s.delay)) : 0;
      const actualArrive = (s.actualArrive != null && isFinite(Number(s.actualArrive))) ? Number(s.actualArrive) : null;
      const actualDepart = (s.actualDepart != null && isFinite(Number(s.actualDepart))) ? Number(s.actualDepart) : null;
      const dwellUntil = isFinite(Number(s.dwellUntil)) ? Number(s.dwellUntil) : 0;
      const legStart = isFinite(Number(s.legStart)) ? Number(s.legStart) : 0;
      const diagramIndex = Number.isInteger(s.diagramIndex) && s.diagramIndex >= 0 ? s.diagramIndex : 0;
      const targetSeg = (typeof s.targetSeg === 'string' && this.network.segments.has(s.targetSeg)) ? s.targetSeg : toSt.seg;

      services.push({
        id,
        headcode: String(s.headcode || id).slice(0, 24),
        stock: String(s.stock || 'scotsman').slice(0, 32),
        type: svcType,
        priority,
        from: s.from,
        to: s.to,
        calls,
        depart,
        arrive,
        state: svcState,
        currentCall: curCall,
        targetCall: tgtCall,
        targetSeg,
        originSeg: fromSt.seg,
        delay,
        actualArrive,
        actualDepart,
        dwellUntil,
        legStart,
        train: null,
        diagramIndex,
        held: !!s.held,
        leftOrigin: !!s.leftOrigin,
        cancelReason: String(s.cancelReason || '').slice(0, 120)
      });
    }

    if (!services.length) return false;

    this.services = services;
    this.serviceById = new Map(this.services.map(s => [s.id, s]));
    this.diagrams = new Map();
    for (const s of this.services) {
      if (!this.diagrams.has(s.stock)) this.diagrams.set(s.stock, []);
      this.diagrams.get(s.stock).push(s.id);
    }
    for (const ids of this.diagrams.values()) {
      ids.sort((a, b) => (this.serviceById.get(a).depart || 0) - (this.serviceById.get(b).depart || 0));
    }

    const sc = Number(data.startClock);
    this.startClock = (isFinite(sc) && sc >= 0 && sc < 14400) ? sc : DEFAULT_START;
    const cm = Number(data.clockMinutes);
    this.clockMinutes = isFinite(cm) ? cm : this.startClock;

    const allowedScales = [0.5, 1, 2, 4];
    const ts = Number(data.timeScale);
    this.timeScale = allowedScales.includes(ts) ? ts : 1;

    this.name = String(data.name || this.name).slice(0, 80);
    this.paused = !!data.paused;

    const baseStats = this._emptyStats();
    const rawStats = (data.stats && typeof data.stats === 'object') ? data.stats : {};
    for (const key of ['services', 'completed', 'cancelled', 'onTime', 'totalDelay', 'maxDelay']) {
      const n = Number(rawStats[key]);
      if (isFinite(n) && n >= 0) baseStats[key] = n;
    }
    for (const key of ['startedAt', 'endedAt']) {
      if (rawStats[key] != null && isFinite(Number(rawStats[key]))) {
        baseStats[key] = Number(rawStats[key]);
      }
    }
    this.stats = baseStats;
    this.active = true;
    this._completedNotified = false;

    // Reattach the active service to each train and resume its leg.
    for (const train of this.trainMgr.trains) {
      train.service = null;
      train.stopTarget = null;
      train.stopReached = false;
      this.router.finishRoute(train);
      this.router.clearRequest(train);
      const active = this.services.find(s =>
        s.stock === train.id &&
        (s.state === 'enroute' || s.state === 'dwelling' || s.state === 'boarding' || s.state === 'positioning')
      ) || this.services.find(s =>
        s.stock === train.id && s.state !== 'completed' && s.state !== 'cancelled'
      );
      if (!active) continue;
      // A positioning move interrupted mid-way is cleanly restarted as a
      // scheduled departure; _departService will send it empty to the origin.
      if (active.state === 'positioning') active.state = 'scheduled';
      active.train = train;
      train.service = active;
      if (active.state === 'enroute') {
        train.autoDriver = true;
        train.dir = 1;
        train.throttle = active.type === 'express' ? 78 : 68;
        this._requestNextLeg(active);
      } else if (active.state === 'dwelling') {
        train.autoDriver = false;
        train.dir = 0;
        train.throttle = 0;
      } else {
        train.autoDriver = false;
        train.throttle = 0;
        train.dir = 0;
      }
    }
    return true;
  }

  exportJSON() {
    return JSON.stringify({
      name: this.name,
      clockRate: CLOCK_RATE,
      services: this.services.map(s => ({
        id: s.id,
        stock: s.stock,
        type: s.type,
        from: s.from,
        to: s.to,
        depart: s.depart,
        arrive: s.arrive
      }))
    }, null, 2);
  }

  importJSON(text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      return { ok: false, message: 'Invalid JSON' };
    }
    if (!data || !Array.isArray(data.services)) {
      return { ok: false, message: 'Expected a "services" array' };
    }
    const services = [];
    const diagrams = new Map();
    const seenIds = new Set();
    let n = 0;
    for (const raw of data.services.slice(0, 200)) {
      if (
        !raw ||
        typeof raw !== 'object' ||
        typeof raw.from !== 'string' || !Object.hasOwn(TIMETABLE_STATIONS, raw.from) ||
        typeof raw.to !== 'string' || !Object.hasOwn(TIMETABLE_STATIONS, raw.to)
      ) continue;
      const from = TIMETABLE_STATIONS[raw.from];
      const to = TIMETABLE_STATIONS[raw.to];
      const stock = String(raw.stock || 'scotsman').slice(0, 32);
      const depart = Number(raw.depart);
      const arrive = Number(raw.arrive);
      if (!isFinite(depart) || !isFinite(arrive) || arrive <= depart) continue;
      let id = String(raw.id || `2A${String(++n).padStart(2, '0')}`).slice(0, 24);
      if (!id || seenIds.has(id)) {
        id = `2A${String(++n).padStart(2, '0')}_${services.length}`;
      }
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      const type = raw.type === 'express' ? 'express' : (raw.type === 'freight' ? 'freight' : 'passenger');
      services.push({
        id,
        headcode: id,
        stock,
        type,
        priority: type === 'express' ? 4 : (type === 'freight' ? 1 : 3),
        from: raw.from,
        to: raw.to,
        calls: [
          { station: raw.from, arrive: depart, depart, actualArrive: null, actualDepart: null },
          { station: raw.to, arrive, depart: null, actualArrive: null, actualDepart: null }
        ],
        depart,
        arrive,
        state: 'scheduled',
        currentCall: 0,
        targetCall: 1,
        targetSeg: to.seg,
        originSeg: from.seg,
        delay: 0,
        actualArrive: null,
        actualDepart: null,
        dwellUntil: 0,
        legStart: 0,
        train: null,
        diagramIndex: 0,
        held: false,
        leftOrigin: false,
        cancelReason: ''
      });
      if (!diagrams.has(stock)) diagrams.set(stock, []);
      diagrams.get(stock).push(id);
    }
    if (!services.length) return { ok: false, message: 'No valid services found' };

    // Replacing the timetable mid-day must release any trains still working it.
    if (this.active) this.stop();

    for (const ids of diagrams.values()) {
      ids.sort((a, b) => {
        const sa = services.find(s => s.id === a);
        const sb = services.find(s => s.id === b);
        return sa.depart - sb.depart;
      });
      ids.forEach((id, idx) => {
        const s = services.find(x => x.id === id);
        if (s) s.diagramIndex = idx;
      });
    }

    this.name = String(data.name || 'Imported Timetable').slice(0, 80);
    this.services = services;
    this.diagrams = diagrams;
    this.serviceById = new Map(services.map(s => [s.id, s]));
    this.startClock = Math.min(...services.map(s => s.depart)) - 2;
    this.clockMinutes = this.startClock;
    this.stats = this._emptyStats();
    this.active = false;
    this.paused = false;
    return { ok: true, message: `${services.length} services loaded — press Start Day` };
  }
}
