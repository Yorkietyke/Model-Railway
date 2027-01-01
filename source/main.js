// Main 3D Application Controller & 60fps Simulation Loop

import { RailwayAudio } from './audio.js';
import { TrackNetwork, TABLE_WIDTH, TABLE_HEIGHT } from './track.js';
import { TrainManager } from './trains.js';
import { RailwayRenderer3D, MINIMAP_BOUNDS, to3D } from './renderer3d.js';
import { RouteManager } from './router.js';
import { TimetableManager, TIMETABLE_STATIONS } from './timetable.js';

const canvas = document.getElementById('railway-canvas');
const minimapCanvas = document.getElementById('minimap-canvas');

const audio = new RailwayAudio();
const network = new TrackNetwork();
const trainMgr = new TrainManager(network, audio);
const renderer = new RailwayRenderer3D(canvas, minimapCanvas, network, trainMgr);
const router = new RouteManager(network, trainMgr);
const timetable = new TimetableManager(network, trainMgr, router);
renderer.routeManager = router;


let selectedTrainIdx = 0;

// UI Elements
const locoTabs = document.querySelectorAll('.loco-tab');
const camBtns = document.querySelectorAll('.cam-btn');
const dirBtns = document.querySelectorAll('.dir-btn');
const dialEl = document.getElementById('throttle-dial');
const dialKnob = document.getElementById('dial-knob');
const dialTicks = document.getElementById('dial-ticks');
const throttlePctEl = document.getElementById('throttle-pct');
const scaleSpeedEl = document.getElementById('scale-speed');
const consistCountEl = document.getElementById('consist-count');
const zoomReadoutEl = document.getElementById('zoom-readout');
const overloadLed = document.getElementById('overload-led');
const derailBanner = document.getElementById('derail-banner');
const derailReasonEl = document.getElementById('derail-reason');
const toastEl = document.getElementById('toast-msg');
const tooltipEl = document.getElementById('hover-tooltip');
const signalBoxPanel = document.getElementById('signal-box-panel');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2400);
}

trainMgr.onEvent = (msg) => showToast(msg);

// Build Rotary Dial Tick Marks
for (let i = 0; i <= 10; i++) {
  const tick = document.createElement('div');
  tick.className = 'dial-tick' + (i % 2 === 0 ? ' major' : '');
  const deg = -135 + i * 27;
  tick.style.transform = `translateX(-50%) rotate(${deg}deg)`;
  dialTicks.appendChild(tick);
}

function getSelectedTrain() {
  return trainMgr.trains[selectedTrainIdx];
}

function syncControllerUI() {
  const t = getSelectedTrain();
  renderer.selectedTrainIdx = selectedTrainIdx;

  locoTabs.forEach((btn, idx) => {
    btn.classList.toggle('active', idx === selectedTrainIdx);
  });

  const deg = -135 + (t.throttle / 100) * 270;
  dialKnob.style.transform = `rotate(${deg}deg)`;
  throttlePctEl.textContent = `${Math.round(t.throttle)}%`;

  dirBtns.forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.dir) === t.dir);
  });

  const mph = Math.round(Math.abs(t.speed) * 1.15);
  scaleSpeedEl.textContent = `${mph} mph`;
  consistCountEl.textContent = `${t.vehicles.length} veh`;

  const derailedTrain = trainMgr.trains.find(tr => tr.derailed);
  if (derailedTrain) {
    overloadLed.classList.add('overload-active');
    derailBanner.classList.remove('hidden');
    derailReasonEl.textContent = `${derailedTrain.name}: ${derailedTrain.derailReason}`;
  } else {
    overloadLed.classList.remove('overload-active');
    derailBanner.classList.add('hidden');
  }

  zoomReadoutEl.textContent = `${Math.round((92 / renderer.camState.distance) * 100)}%`;
}

// Locomotive Selection
locoTabs.forEach(btn => {
  btn.addEventListener('click', () => {
    selectedTrainIdx = Number(btn.dataset.loco);
    syncControllerUI();
  });
});

// Direction Switch
dirBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const t = getSelectedTrain();
    if (t.derailed) return;
    t.dir = Number(btn.dataset.dir);
    syncControllerUI();
  });
});

// Rotary Throttle Dial Drag, Touch, Wheel & Step Buttons
let dialDragging = false;
let dialStartY = 0;
let dialStartVal = 0;
let dialTouchId = null;

function adjustThrottle(delta) {
  const t = getSelectedTrain();
  if (!t || t.derailed) return;
  t.throttle = Math.max(0, Math.min(100, t.throttle + delta));
  if (t.throttle > 0 && t.dir === 0) t.dir = 1;
  syncControllerUI();
}

function bindHoldRepeat(btn, action) {
  if (!btn) return;
  let holdTimer = null;
  let repeatTimer = null;
  const stop = () => {
    clearTimeout(holdTimer);
    clearInterval(repeatTimer);
    holdTimer = null;
    repeatTimer = null;
  };
  btn.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    action();
    stop();
    holdTimer = setTimeout(() => {
      repeatTimer = setInterval(action, 85);
    }, 320);
  });
  btn.addEventListener('pointerup', stop);
  btn.addEventListener('pointercancel', stop);
  btn.addEventListener('pointerleave', stop);
}

bindHoldRepeat(document.getElementById('btn-throttle-down'), () => adjustThrottle(-5));
bindHoldRepeat(document.getElementById('btn-throttle-up'), () => adjustThrottle(5));

dialEl.addEventListener('mousedown', (e) => {
  dialDragging = true;
  dialStartY = e.clientY;
  dialStartVal = getSelectedTrain().throttle;
  e.preventDefault();
});

window.addEventListener('mousemove', (e) => {
  if (!dialDragging) return;
  const t = getSelectedTrain();
  if (t.derailed) return;
  const dy = dialStartY - e.clientY;
  t.throttle = Math.max(0, Math.min(100, dialStartVal + dy * 0.65));
  if (t.throttle > 0 && t.dir === 0) t.dir = 1;
  syncControllerUI();
});

window.addEventListener('mouseup', () => {
  dialDragging = false;
});

dialEl.addEventListener('touchstart', (e) => {
  if (!e.changedTouches.length) return;
  const touch = e.changedTouches[0];
  dialTouchId = touch.identifier;
  dialDragging = true;
  dialStartY = touch.clientY;
  dialStartVal = getSelectedTrain().throttle;
  e.preventDefault();
}, { passive: false });

dialEl.addEventListener('touchmove', (e) => {
  if (!dialDragging || dialTouchId === null) return;
  let touch = null;
  for (let i = 0; i < e.touches.length; i++) {
    if (e.touches[i].identifier === dialTouchId) {
      touch = e.touches[i];
      break;
    }
  }
  if (!touch) return;
  e.preventDefault();
  const t = getSelectedTrain();
  if (t.derailed) return;
  const dy = dialStartY - touch.clientY;
  t.throttle = Math.max(0, Math.min(100, dialStartVal + dy * 0.65));
  if (t.throttle > 0 && t.dir === 0) t.dir = 1;
  syncControllerUI();
}, { passive: false });

const endDialTouch = () => {
  dialDragging = false;
  dialTouchId = null;
};
dialEl.addEventListener('touchend', endDialTouch);
dialEl.addEventListener('touchcancel', endDialTouch);

dialEl.addEventListener('wheel', (e) => {
  e.preventDefault();
  adjustThrottle(-Math.sign(e.deltaY) * 6);
}, { passive: false });

// Operations Buttons
document.getElementById('btn-horn').addEventListener('click', () => {
  const t = getSelectedTrain();
  if (!audio.enabled) {
    audio.toggle();
    document.getElementById('audio-label').textContent = 'Audio: On';
    document.getElementById('btn-audio').classList.add('active');
  }
  audio.playHorn(t.hornType);
  if (trainMgr.triggerWhistleSteam) trainMgr.triggerWhistleSteam(t);
});

document.getElementById('btn-uncouple').addEventListener('click', () => {
  const t = getSelectedTrain();
  const detached = trainMgr.uncoupleRear(t);
  if (detached) showToast(`Uncoupled ${detached.label} from ${t.name}`);
  else showToast('No trailing wagons/coaches to uncouple');
  syncControllerUI();
});

document.getElementById('btn-turntable').addEventListener('click', () => {
  const pos = network.rotateTurntable();
  audio.playPointSnap();
  showToast(`Turntable rotating to: ${pos.label}`);
});

// An emergency stop or layout reset cannot leave the timetable running: its
// auto-drivers would immediately take power again. End the day cleanly instead.
function haltTimetableForOverride() {
  if (!timetable.active) return false;
  audio.clearPA();
  timetable.stop();
  for (const t of trainMgr.trains) router.finishRoute(t);
  syncTimetableControls();
  refreshTimetablePanel();
  refreshSignallerPanel();
  return true;
}

document.getElementById('btn-stop-all').addEventListener('click', () => {
  for (const t of trainMgr.trains) {
    t.throttle = 0;
    t.dir = 0;
    t.autoDriver = false;
  }
  const dayEnded = haltTimetableForOverride();
  showToast(dayEnded
    ? 'Emergency All-Stop — timetable day ended'
    : 'Emergency All-Stop activated');
  syncControllerUI();
});

function rerailAction() {
  let rerailed = false;
  for (const t of trainMgr.trains) {
    if (t.derailed) {
      trainMgr.rerailTrain(t);
      rerailed = true;
    }
  }
  const dayEnded = haltTimetableForOverride();
  if (!rerailed) {
    trainMgr.resetAll();
    showToast(dayEnded ? 'Layout reset — timetable day ended' : 'Layout & rolling stock reset');
  } else {
    showToast(dayEnded ? 'Track power restored — timetable day ended' : 'Track power restored & train rerailed');
  }
  syncControllerUI();
}

document.getElementById('btn-rerail').addEventListener('click', rerailAction);
document.getElementById('btn-rerail-banner').addEventListener('click', rerailAction);

// 3D Viewpoint Presets & Zoom
camBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    camBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderer.setCameraPreset(btn.dataset.cam);
    if (btn.dataset.cam === 'spotter') {
      showToast('Spotter Cam — click anywhere on the layout to move tripod');
    }
  });
});

function zoomIn() {
  renderer.camState.targetDistance = Math.max(14, renderer.camState.targetDistance * 0.82);
}

function zoomOut() {
  renderer.camState.targetDistance = Math.min(150, renderer.camState.targetDistance * 1.2);
}

document.getElementById('btn-zoom-in').addEventListener('click', zoomIn);
document.getElementById('btn-zoom-out').addEventListener('click', zoomOut);

// Cinema / Clean Full-Screen View (F, or H for panels only)
const cinemaBtn = document.getElementById('btn-cinema');
const cinemaHint = document.getElementById('cinema-hint');
let cinemaMode = false;

function refreshViewportSize() {
  requestAnimationFrame(() => renderer.resize());
  setTimeout(() => renderer.resize(), 150);
}

function setCinemaMode(on, { fullscreen = true } = {}) {
  cinemaMode = !!on;
  document.body.classList.toggle('cinema-mode', cinemaMode);
  document.body.classList.remove('cinema-timetable-open');
  if (cinemaBtn) cinemaBtn.classList.toggle('active', cinemaMode);

  if (cinemaMode) {
    // Close any modal overlays so only the layout remains.
    document.getElementById('help-modal').classList.add('hidden');
    document.getElementById('consist-modal').classList.add('hidden');

    // Restart the fade-out hint each time cinema mode is entered.
    if (cinemaHint) {
      cinemaHint.style.animation = 'none';
      void cinemaHint.offsetWidth;
      cinemaHint.style.animation = '';
    }

    const root = document.documentElement;
    const request = root.requestFullscreen || root.webkitRequestFullscreen;
    if (fullscreen && !document.fullscreenElement && request) {
      try {
        const result = request.call(root);
        if (result && result.catch) result.catch(() => {});
      } catch (_) {
        // Fullscreen can be blocked by the browser; the panels still hide.
      }
    }
  } else {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (document.fullscreenElement && exit) {
      try {
        const result = exit.call(document);
        if (result && result.catch) result.catch(() => {});
      } catch (_) {
        // Ignore browsers that refuse a programmatic exit.
      }
    }
    document.body.classList.remove('cinema-hud-hidden');
    showToast('Cinema Mode off — controls restored');
  }

  refreshViewportSize();
}

if (cinemaBtn) {
  cinemaBtn.addEventListener('click', () => setCinemaMode(!cinemaMode));
}
const cinemaExitBtn = document.getElementById('btn-cinema-exit');
if (cinemaExitBtn) {
  cinemaExitBtn.addEventListener('click', () => setCinemaMode(false));
}

function handleFullscreenChange() {
  if (!document.fullscreenElement && !document.webkitFullscreenElement && cinemaMode) {
    // Esc (or the browser's exit button) leaves full-screen: restore the decks.
    setCinemaMode(false, { fullscreen: false });
  }
  refreshViewportSize();
}
document.addEventListener('fullscreenchange', handleFullscreenChange);
document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

// Weather & Time-of-Day Cycle (Daylight -> Dusk -> Rainy Night -> Winter Snow -> Morning)
const ATMOSPHERES = [
  { id: 'daylight', label: 'Daylight' },
  { id: 'dusk', label: 'Golden Dusk' },
  { id: 'rainy_night', label: 'Rainy Night' },
  { id: 'winter_snow', label: 'Winter Snow' },
  { id: 'morning', label: 'Morning' }
];
let atmosphereIdx = 0;
const lightingBtn = document.getElementById('btn-lighting');
const lightingLabel = document.getElementById('lighting-label');
lightingBtn.addEventListener('click', () => {
  atmosphereIdx = (atmosphereIdx + 1) % ATMOSPHERES.length;
  const atm = ATMOSPHERES[atmosphereIdx];
  renderer.atmosphere = atm.id;
  const dark = atm.id === 'dusk' || atm.id === 'rainy_night';
  renderer.isDusk = dark;
  document.body.classList.toggle('lighting-dusk', dark);
  lightingLabel.textContent = atm.label;
  lightingBtn.classList.toggle('active', atm.id !== 'daylight');
  showToast(`Atmosphere: ${atm.label}`);
});

// Signal Box Interlocking Toggle
const interlockBtn = document.getElementById('btn-interlock');
if (interlockBtn) {
  interlockBtn.addEventListener('click', () => {
    network.interlockingEnabled = !network.interlockingEnabled;
    interlockBtn.textContent = network.interlockingEnabled ? 'Interlock: On' : 'Interlock: Off';
    interlockBtn.classList.toggle('active', network.interlockingEnabled);
    showToast(network.interlockingEnabled ? 'Interlocking ON: Points lock under trains' : 'Interlocking OFF');
  });
}

// Auto-Spot Selected Locomotive onto Turntable Center
const spotTtBtn = document.getElementById('btn-spot-tt');
if (spotTtBtn) {
  spotTtBtn.addEventListener('click', () => {
    const t = getSelectedTrain();
    if (trainMgr.spotOnTurntable(t)) {
      renderer.setCameraPreset('shed');
      camBtns.forEach(b => b.classList.toggle('active', b.dataset.cam === 'shed'));
      syncControllerUI();
      showToast(`${t.name} spotted on Turntable (Press T to turn 180°)`);
    }
  });
}

// Postcard Photo Snapshot Mode
const photoBtn = document.getElementById('btn-photo');
if (photoBtn) {
  photoBtn.addEventListener('click', () => {
    const dataUrl = renderer.captureSnapshot();
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'model_railway_postcard.png';
    a.click();
    showToast('Saved Postcard Snapshot (.png)');
  });
}

// Graphics Quality Toggle (High / Eco)
const qualityBtn = document.getElementById('btn-quality');
if (qualityBtn) {
  qualityBtn.addEventListener('click', () => {
    const next = renderer.quality === 'high' ? 'eco' : 'high';
    renderer.setQuality(next);
    qualityBtn.textContent = next === 'high' ? 'GFX: High' : 'GFX: Eco';
    qualityBtn.classList.toggle('active', next === 'eco');
    showToast(`Graphics Quality: ${next.toUpperCase()}`);
  });
}

// Audio Toggle (enabled by default; unlocks Web Audio on first user gesture)
const audioBtn = document.getElementById('btn-audio');
const audioLabel = document.getElementById('audio-label');
const unlockAudioOnGesture = () => {
  if (audio.enabled) {
    audio.init();
    if (audio.ctx && (audio.ctx.state === 'suspended' || audio.ctx.state === 'interrupted')) {
      audio.ctx.resume().catch(() => {});
    }
  }
  window.removeEventListener('pointerdown', unlockAudioOnGesture);
  window.removeEventListener('keydown', unlockAudioOnGesture);
};
window.addEventListener('pointerdown', unlockAudioOnGesture, { once: true });
window.addEventListener('keydown', unlockAudioOnGesture, { once: true });

audioBtn.addEventListener('click', () => {
  const on = audio.toggle();
  audioLabel.textContent = on ? 'Audio: On' : 'Audio: Off';
  audioBtn.classList.toggle('active', on);
});

// ATP (Automatic Train Protection — Stop at Red Signals)
const atpBtn = document.getElementById('btn-atp');
if (atpBtn) {
  atpBtn.addEventListener('click', () => {
    trainMgr.atpEnabled = !trainMgr.atpEnabled;
    atpBtn.textContent = trainMgr.atpEnabled ? 'ATP: On' : 'ATP: Off';
    atpBtn.classList.toggle('active', trainMgr.atpEnabled);
    showToast(trainMgr.atpEnabled ? 'ATP Enabled: Trains auto-stop at Red signals' : 'ATP Disabled: Full manual control');
  });
}

// Curve & Crossover Overspeed Realism Toggle
const overspeedBtn = document.getElementById('btn-overspeed');
if (overspeedBtn) {
  overspeedBtn.addEventListener('click', () => {
    trainMgr.overspeedEnabled = !trainMgr.overspeedEnabled;
    overspeedBtn.textContent = trainMgr.overspeedEnabled ? 'Speed Limit: On' : 'Speed Limit: Off';
    overspeedBtn.classList.toggle('active', trainMgr.overspeedEnabled);
    showToast(trainMgr.overspeedEnabled ? 'Crossover/Yard Speed Limits Enabled' : 'Crossover/Yard Speed Limits Disabled');
  });
}

// Timetable Service Mode + Signaller AI
const timetableBtn = document.getElementById('btn-timetable');
const timetablePanel = document.getElementById('timetable-panel');
const ttRowsEl = document.getElementById('tt-rows');
const ttNameEl = document.getElementById('tt-name');
const ttClockEl = document.getElementById('tt-clock');
const ttStatusEl = document.getElementById('tt-status');
const ttStartBtn = document.getElementById('btn-tt-start');
const ttStopBtn = document.getElementById('btn-tt-stop');
const ttPauseBtn = document.getElementById('btn-tt-pause');
const ttSpeedBtn = document.getElementById('btn-tt-speed');
const ttDebriefBtn = document.getElementById('btn-tt-debrief');
const ttEditBtn = document.getElementById('btn-tt-edit');
const ttPaBtn = document.getElementById('btn-tt-pa');
const ttCloseBtn = document.getElementById('btn-close-tt');
const paBanner = document.getElementById('pa-banner');
const paStationEl = document.getElementById('pa-station');
const paTextEl = document.getElementById('pa-text');
const signallerModeBtn = document.getElementById('btn-signaller-mode');
const signallerLabel = document.getElementById('signaller-label');
const grantAllBtn = document.getElementById('btn-grant-all');
const routeRequestsEl = document.getElementById('route-requests');
const debriefModal = document.getElementById('debrief-modal');
const debriefBody = document.getElementById('debrief-body');
const closeDebriefBtn = document.getElementById('btn-close-debrief');
const ttEditorModal = document.getElementById('timetable-editor-modal');
const ttEditorText = document.getElementById('tt-editor-text');
const ttEditorStatus = document.getElementById('tt-editor-status');
const ttApplyBtn = document.getElementById('btn-tt-apply');
const ttExportBtn = document.getElementById('btn-tt-export');
const ttFileInput = document.getElementById('tt-file-input');
const ttLoadFileBtn = document.getElementById('btn-tt-load-file');
const ttDefaultBtn = document.getElementById('btn-tt-default');
const ttCloseEditorBtn = document.getElementById('btn-close-tt-editor');
const ttModeToggleBtn = document.getElementById('btn-tt-mode-toggle');
const ttEditorName = document.getElementById('tt-editor-name');
const ttVisualPane = document.getElementById('tt-visual-pane');
const ttJsonPane = document.getElementById('tt-json-pane');
const ttServiceList = document.getElementById('tt-service-list');
const ttAddTripBtn = document.getElementById('btn-tt-add-trip');
const ttEditorWarnings = document.getElementById('tt-editor-warnings');
const ttTplGentleBtn = document.getElementById('btn-tt-tpl-gentle');
const ttTplExpressBtn = document.getElementById('btn-tt-tpl-express');
const ttTplCrossoverBtn = document.getElementById('btn-tt-tpl-crossover');
const ttTplBlankBtn = document.getElementById('btn-tt-tpl-blank');
const ttKidModeBtn = document.getElementById('btn-tt-kid-mode');
const ttKidPane = document.getElementById('tt-kid-pane');
const ttKidTrains = document.getElementById('tt-kid-trains');
const ttKidFrom = document.getElementById('tt-kid-from');
const ttKidTo = document.getElementById('tt-kid-to');
const ttKidLoopBtn = document.getElementById('btn-tt-kid-loop');
const ttKidNowBtn = document.getElementById('btn-tt-kid-now');
const ttKidSoonBtn = document.getElementById('btn-tt-kid-soon');
const ttKidTimeInput = document.getElementById('tt-kid-time-input');
const ttKidSummary = document.getElementById('tt-kid-summary');
const ttKidAddBtn = document.getElementById('btn-tt-kid-add');
const ttKidClearBtn = document.getElementById('btn-tt-kid-clear');
const ttKidCount = document.getElementById('tt-kid-count');
const ttKidBookedList = document.getElementById('tt-kid-booked-list');

audio.onPAStateChange = (state) => {
  if (!paBanner) return;
  if (!state || !state.active) {
    paBanner.classList.add('hidden');
    paBanner.classList.remove('departure', 'arrival');
    return;
  }
  if (paStationEl) paStationEl.textContent = state.stationLabel || 'STATION';
  if (paTextEl) paTextEl.textContent = state.text || '';
  paBanner.classList.remove('hidden', 'departure', 'arrival');
  if (state.kind === 'departure' || state.kind === 'arrival') {
    paBanner.classList.add(state.kind);
  }
};

function syncPAButton() {
  if (!ttPaBtn) return;
  const on = !!audio.paEnabled;
  ttPaBtn.textContent = on ? 'Station PA: On' : 'Station PA: Off';
  ttPaBtn.classList.toggle('active', on);
  ttPaBtn.setAttribute('aria-pressed', String(on));
}

function toggleStationPA() {
  const on = audio.setPAEnabled(!audio.paEnabled);
  if (on) audio.unlockPA();
  syncPAButton();
  showToast(on ? 'Timetable Station PA: ON' : 'Timetable Station PA: OFF');
}

function formatClock(minutes) {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
}

function syncTimetableControls() {
  const active = timetable.active;
  if (ttStartBtn) ttStartBtn.textContent = active ? 'Restart Day' : 'Start Day';
  if (ttStopBtn) ttStopBtn.disabled = !active;
  if (ttPauseBtn) {
    ttPauseBtn.disabled = !active;
    ttPauseBtn.textContent = !active ? 'Pause' : (timetable.paused ? 'Resume' : 'Pause');
    ttPauseBtn.classList.toggle('active', active && timetable.paused);
  }
  if (ttSpeedBtn) {
    ttSpeedBtn.disabled = !active;
    ttSpeedBtn.textContent = `Speed ${timetable.timeScale}×`;
  }
  if (ttDebriefBtn) ttDebriefBtn.disabled = !timetable.services.length;
  if (ttStatusEl) {
    if (!active) {
      ttStatusEl.textContent = timetable.services.length
        ? `${timetable.services.length} services booked`
        : 'No timetable loaded';
      ttStatusEl.className = 'tt-status';
    } else if (timetable.paused) {
      ttStatusEl.textContent = 'PAUSED';
      ttStatusEl.className = 'tt-status warn';
    } else {
      ttStatusEl.textContent = 'DAY RUNNING';
      ttStatusEl.className = 'tt-status live';
    }
  }
  if (timetableBtn) {
    timetableBtn.classList.toggle('active', active);
    timetableBtn.textContent = active ? 'Timetable: On' : 'Timetable';
  }
  syncPAButton();
}

function refreshTimetablePanel() {
  if (!timetablePanel || timetablePanel.classList.contains('hidden')) return;
  if (ttNameEl) ttNameEl.textContent = timetable.name;
  if (ttClockEl) ttClockEl.textContent = formatClock(timetable.clockMinutes);
  syncTimetableControls();
  if (!ttRowsEl) return;
  const prevScroll = ttRowsEl.scrollTop;
  ttRowsEl.textContent = '';
  const rows = timetable.getServiceRows();
  if (!rows.length) {
    const empty = document.createElement('div');
    empty.className = 'tt-empty';
    empty.textContent = 'No services. Open Timetable Editor to import or load the default day.';
    ttRowsEl.appendChild(empty);
    ttRowsEl.scrollTop = prevScroll;
    return;
  }
  for (const row of rows) {
    const el = document.createElement('div');
    el.className = `tt-row ${row.cls}${row.active ? ' running' : ''}`;
    const head = document.createElement('div');
    head.className = 'tt-row-head';
    const code = document.createElement('span');
    code.className = 'tt-headcode';
    code.textContent = row.headcode;
    const status = document.createElement('span');
    status.className = 'tt-row-status';
    status.textContent = row.status;
    head.appendChild(code);
    head.appendChild(status);
    const route = document.createElement('div');
    route.className = 'tt-row-route';
    route.textContent = `${row.from} → ${row.to}`;
    const times = document.createElement('div');
    times.className = 'tt-row-times';
    times.textContent = `dep ${row.depart}   arr ${row.arrive}`;
    el.appendChild(head);
    el.appendChild(route);
    el.appendChild(times);
    ttRowsEl.appendChild(el);
  }
  ttRowsEl.scrollTop = prevScroll;
}

function refreshSignallerPanel() {
  if (!signallerLabel) return;
  const st = router.getStatus();
  signallerLabel.textContent = `SIGNALLER: ${st.mode.toUpperCase()}`;
  signallerLabel.classList.toggle('manual', st.mode === 'manual');
  if (signallerModeBtn) {
    signallerModeBtn.textContent = st.mode === 'auto' ? 'Manual' : 'Auto';
    signallerModeBtn.title = st.mode === 'auto'
      ? 'Switch to manual: every route needs the signaller to grant it'
      : 'Switch to automatic: the signaller clears routes itself';
  }
  if (grantAllBtn) grantAllBtn.disabled = st.pending.length === 0;
  if (!routeRequestsEl) return;
  const prevScroll = routeRequestsEl.scrollTop;
  routeRequestsEl.textContent = '';

  const summary = document.createElement('div');
  summary.className = 'route-summary';
  summary.textContent = `${st.active.length} route${st.active.length === 1 ? '' : 's'} set`
    + (st.held ? ` • ${st.held} held` : '')
    + ` • ${st.stats.granted} granted`;
  routeRequestsEl.appendChild(summary);

  if (!st.pending.length) {
    const none = document.createElement('div');
    none.className = 'request-empty';
    none.textContent = st.mode === 'manual' ? 'No requests waiting for the signaller' : 'No conflicting requests';
    routeRequestsEl.appendChild(none);
    routeRequestsEl.scrollTop = prevScroll;
    return;
  }

  for (const route of st.pending) {
    const row = document.createElement('div');
    row.className = 'request-row';
    const info = document.createElement('div');
    info.className = 'request-info';
    const name = document.createElement('strong');
    name.textContent = route.train ? route.train.name : 'Unknown stock';
    const label = document.createElement('span');
    label.textContent = route.label;
    const why = document.createElement('small');
    why.textContent = route.conflict || 'Awaiting signaller';
    info.appendChild(name);
    info.appendChild(label);
    info.appendChild(why);
    const btn = document.createElement('button');
    btn.className = 'route-btn request-grant';
    btn.textContent = 'Grant';
    btn.addEventListener('click', () => {
      const res = router.grantRoute(route.id);
      showToast(res.ok ? `Route granted: ${route.label}` : `Cannot grant: ${res.message}`);
      refreshSignallerPanel();
    });
    row.appendChild(info);
    row.appendChild(btn);
    routeRequestsEl.appendChild(row);
  }
  routeRequestsEl.scrollTop = prevScroll;
}

function startTimetableDay() {
  audio.clearPA();
  if (audio.paEnabled) audio.unlockPA();
  timetable.start();
  router.setMode(router.mode === 'manual' ? 'manual' : 'auto');
  simMinutes = timetable.clockMinutes;
  renderer.simMinutes = simMinutes;
  if (atpBtn) {
    trainMgr.atpEnabled = true;
    atpBtn.textContent = 'ATP: On';
    atpBtn.classList.add('active');
  }
  if (interlockBtn) {
    network.interlockingEnabled = true;
    interlockBtn.textContent = 'Interlock: On';
    interlockBtn.classList.add('active');
  }
  syncTimetableControls();
  syncControllerUI();
  refreshTimetablePanel();
  refreshSignallerPanel();
  showToast(`Timetable started: ${timetable.name} — ${timetable.services.length} services`);
}

function stopTimetableDay() {
  audio.clearPA();
  timetable.stop();
  for (const train of trainMgr.trains) router.finishRoute(train);
  syncTimetableControls();
  syncControllerUI();
  refreshTimetablePanel();
  refreshSignallerPanel();
  showToast('Timetable stopped — manual driving restored');
}

if (timetableBtn && timetablePanel) {
  timetableBtn.addEventListener('click', () => {
    const open = timetablePanel.classList.toggle('hidden') === false;
    timetableBtn.classList.toggle('active', open || timetable.active);
    if (open) {
      if (depBoard) depBoard.classList.add('hidden');
      if (depBtn) depBtn.classList.remove('active');
      if (missionPanel) missionPanel.classList.add('hidden');
      if (missionBtn) missionBtn.classList.remove('active');
      refreshTimetablePanel();
    }
  });
}
function toggleTimetableOverlay() {
  if (!timetablePanel) return;
  if (cinemaMode) {
    const open = document.body.classList.toggle('cinema-timetable-open');
    timetablePanel.classList.toggle('hidden', !open);
    if (timetableBtn) timetableBtn.classList.toggle('active', open || timetable.active);
    if (open) refreshTimetablePanel();
  } else if (timetableBtn) {
    timetableBtn.click();
  }
}

if (ttCloseBtn && timetablePanel) {
  ttCloseBtn.addEventListener('click', () => {
    timetablePanel.classList.add('hidden');
    document.body.classList.remove('cinema-timetable-open');
    timetableBtn.classList.toggle('active', timetable.active);
  });
}
if (ttStartBtn) ttStartBtn.addEventListener('click', startTimetableDay);
if (ttStopBtn) ttStopBtn.addEventListener('click', stopTimetableDay);
if (ttPaBtn) ttPaBtn.addEventListener('click', toggleStationPA);
if (ttPauseBtn) {
  ttPauseBtn.addEventListener('click', () => {
    timetable.setPaused(!timetable.paused);
    if (timetable.paused) audio.clearPA();
    syncTimetableControls();
    showToast(timetable.paused ? 'Timetable paused' : 'Timetable resumed');
  });
}
if (ttSpeedBtn) {
  ttSpeedBtn.addEventListener('click', () => {
    const s = timetable.cycleSpeed();
    syncTimetableControls();
    showToast(`Timetable speed: ${s}×`);
  });
}
if (ttDebriefBtn) {
  ttDebriefBtn.addEventListener('click', () => {
    if (!debriefBody || !debriefModal) return;
    const d = timetable.getDebrief();
    debriefBody.textContent = '';
    const head = document.createElement('div');
    head.className = 'debrief-head';
    const title = document.createElement('strong');
    title.textContent = d.name;
    const when = document.createElement('span');
    when.textContent = `${d.startedAt} – ${d.endedAt}`;
    head.appendChild(title);
    head.appendChild(when);
    debriefBody.appendChild(head);
    const grid = document.createElement('div');
    grid.className = 'debrief-grid';
    const cells = [
      ['Score', `${d.score}/100`],
      ['Services', d.services],
      ['Completed', d.completed],
      ['Cancelled', d.cancelled],
      ['Punctuality', `${d.punctuality}%`],
      ['Average delay', `${d.avgDelay} min`],
      ['Worst delay', `${d.maxDelay} min`]
    ];
    for (const [k, v] of cells) {
      const cell = document.createElement('div');
      cell.className = 'debrief-cell';
      const label = document.createElement('span');
      label.textContent = k;
      const value = document.createElement('strong');
      value.textContent = String(v);
      cell.appendChild(label);
      cell.appendChild(value);
      grid.appendChild(cell);
    }
    debriefBody.appendChild(grid);
    const lateHead = document.createElement('h3');
    lateHead.textContent = d.late.length ? 'Latest running' : 'No late-running services';
    debriefBody.appendChild(lateHead);
    if (d.late.length) {
      const list = document.createElement('div');
      list.className = 'debrief-late';
      for (const item of d.late) {
        const line = document.createElement('div');
        line.textContent = `${item.headcode}  ${item.route}  +${item.delay} min`;
        list.appendChild(line);
      }
      debriefBody.appendChild(list);
    }
    debriefModal.classList.remove('hidden');
  });
}
if (closeDebriefBtn && debriefModal) {
  closeDebriefBtn.addEventListener('click', () => debriefModal.classList.add('hidden'));
  debriefModal.addEventListener('click', (e) => {
    if (e.target === debriefModal) debriefModal.classList.add('hidden');
  });
}
const TT_STOCK_OPTIONS = [
  { id: 'scotsman', label: 'Flying Scotsman (Steam)', defaultType: 'express' },
  { id: 'king', label: 'GWR King Class (Steam)', defaultType: 'passenger' },
  { id: 'class47', label: 'Class 47 (Diesel)', defaultType: 'passenger' },
  { id: 'deltic', label: 'Class 55 Deltic (Diesel)', defaultType: 'express' },
  { id: 'hst125', label: 'InterCity 125 (HST)', defaultType: 'express' },
  { id: 'duchess', label: '6229 Duchess of Hamilton + 2 Coaches (Steam)', defaultType: 'express' }
];
const TT_STATION_OPTIONS = [
  { id: 'oakworth_p1', label: 'Oakworth P1 (Outer)' },
  { id: 'oakworth_p2', label: 'Oakworth P2 (Inner)' },
  { id: 'oakworth_p3', label: 'Oakworth P3 (Bay)' },
  { id: 'south_central', label: 'South Central' },
  { id: 'north_parkway', label: 'North Parkway' },
  { id: 'southgate', label: 'Southgate' }
];
const TT_STOCK_NAME = Object.assign(Object.create(null), Object.fromEntries(TT_STOCK_OPTIONS.map(s => [s.id, s.label])));
const TT_STATION_NAME = Object.assign(Object.create(null), Object.fromEntries(TT_STATION_OPTIONS.map(s => [s.id, s.label])));

let ttEditorMode = 'visual'; // 'visual' | 'json'
let ttDraftName = 'Saturday Club Day';
let ttDraftServices = [];

function ttMinsToTime(mins) {
  const m = Math.max(0, Math.min(1439, Math.round(Number(mins) || 0)));
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function ttTimeToMins(str, fallback = 480) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(str || '').trim());
  if (!m) return fallback;
  const hh = Math.max(0, Math.min(23, parseInt(m[1], 10)));
  const mm = Math.max(0, Math.min(59, parseInt(m[2], 10)));
  return hh * 60 + mm;
}

function ttEstimateDuration(fromId, toId, type, stockId = 'scotsman') {
  return timetable.estimateLeg(fromId, toId, stockId, type);
}

function ttMakeHeadcode(idx, type) {
  const prefix = type === 'express' ? '1A' : (type === 'freight' ? '6M' : '2B');
  return `${prefix}${String(idx + 1).padStart(2, '0')}`;
}

function ttDraftToJSON() {
  const services = ttDraftServices.map((s, idx) => ({
    id: s.id || ttMakeHeadcode(idx, s.type),
    stock: s.stock,
    type: s.type,
    from: s.from,
    to: s.to,
    depart: Math.round(s.depart),
    arrive: Math.max(Math.round(s.depart) + 1, Math.round(s.arrive))
  }));
  return JSON.stringify({
    name: (ttDraftName || 'Custom Timetable').trim() || 'Custom Timetable',
    services
  }, null, 2);
}

function ttLoadFromJSONString(jsonText) {
  let data;
  try {
    data = JSON.parse(jsonText);
  } catch (_) {
    return false;
  }
  if (!data || !Array.isArray(data.services)) return false;
  ttDraftName = String(data.name || 'Custom Timetable').slice(0, 60);
  ttDraftServices = data.services
    .filter(raw => raw && typeof raw === 'object'
      && Object.hasOwn(TIMETABLE_STATIONS, raw.from)
      && Object.hasOwn(TIMETABLE_STATIONS, raw.to))
    .slice(0, 200)
    .map((raw, idx) => {
      const depart = isFinite(Number(raw.depart)) ? Math.round(Number(raw.depart)) : 480;
      const type = raw.type === 'express' ? 'express' : (raw.type === 'freight' ? 'freight' : 'passenger');
      const stock = String(raw.stock || 'scotsman').slice(0, 32);
      const arrive = isFinite(Number(raw.arrive)) && Number(raw.arrive) > depart
        ? Math.round(Number(raw.arrive))
        : depart + ttEstimateDuration(raw.from, raw.to, type, stock);
      return {
        id: String(raw.id || ttMakeHeadcode(idx, type)).slice(0, 24),
        stock,
        type,
        from: raw.from,
        to: raw.to,
        depart,
        arrive
      };
    });
  return true;
}

function ttUpdateWarnings() {
  if (!ttEditorWarnings) return;
  const notes = [];
  const byStock = new Map();
  for (const s of ttDraftServices) {
    if (!byStock.has(s.stock)) byStock.set(s.stock, []);
    byStock.get(s.stock).push(s);
  }
  const stockLabel = (id) => Object.hasOwn(TT_STOCK_NAME, id) ? TT_STOCK_NAME[id] : id;
  const stationLabel = (id) => Object.hasOwn(TT_STATION_NAME, id) ? TT_STATION_NAME[id] : id;
  for (const [stock, list] of byStock.entries()) {
    const sorted = [...list].sort((a, b) => a.depart - b.depart);
    const trainName = stockLabel(stock);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const cur = sorted[i];
      if (cur.from !== prev.to) {
        notes.push(`${trainName} finishes at ${stationLabel(prev.to)} at ${ttMinsToTime(prev.arrive)}, so its next trip should start there (not ${stationLabel(cur.from)}).`);
      } else if (cur.depart < prev.arrive + 1) {
        notes.push(`${trainName} arrives at ${ttMinsToTime(prev.arrive)} — leave at least 1–2 mins before departing again.`);
      }
    }
  }
  for (let i = 0; i < ttDraftServices.length; i++) {
    for (let j = i + 1; j < ttDraftServices.length; j++) {
      const a = ttDraftServices[i];
      const b = ttDraftServices[j];
      if (a.stock !== b.stock && a.from === b.from && Math.abs(a.depart - b.depart) <= 1) {
        notes.push(`Both ${stockLabel(a.stock)} and ${stockLabel(b.stock)} depart ${stationLabel(a.from)} around ${ttMinsToTime(a.depart)} — stagger them by 3+ mins.`);
      }
    }
  }
  if (!notes.length) {
    ttEditorWarnings.classList.add('hidden');
    ttEditorWarnings.textContent = '';
  } else {
    ttEditorWarnings.textContent = '';
    for (const n of notes.slice(0, 4)) {
      const div = document.createElement('div');
      div.textContent = `⚠ ${n}`;
      ttEditorWarnings.appendChild(div);
    }
    ttEditorWarnings.classList.remove('hidden');
  }
}

function ttRenderVisualBuilder() {
  if (ttEditorName) ttEditorName.value = ttDraftName;
  if (!ttServiceList) return;
  ttServiceList.textContent = '';

  if (!ttDraftServices.length) {
    const empty = document.createElement('div');
    empty.className = 'consist-note';
    empty.textContent = 'No trips yet. Click "+ Add Train Trip" below or pick a template above.';
    ttServiceList.appendChild(empty);
  }

  ttDraftServices.forEach((svc, idx) => {
    const card = document.createElement('div');
    card.className = 'tt-card';

    const num = document.createElement('div');
    num.className = 'tt-card-num';
    num.textContent = `#${idx + 1}`;
    card.appendChild(num);

    const makeField = (labelText, control) => {
      const wrap = document.createElement('div');
      wrap.className = 'tt-field';
      const lbl = document.createElement('label');
      lbl.textContent = labelText;
      wrap.appendChild(lbl);
      wrap.appendChild(control);
      return wrap;
    };

    const stockSel = document.createElement('select');
    for (const opt of TT_STOCK_OPTIONS) {
      const o = document.createElement('option');
      o.value = opt.id;
      o.textContent = opt.label;
      if (opt.id === svc.stock) o.selected = true;
      stockSel.appendChild(o);
    }
    stockSel.addEventListener('change', () => {
      svc.stock = stockSel.value;
      const match = TT_STOCK_OPTIONS.find(x => x.id === svc.stock);
      if (match) svc.type = match.defaultType;
      svc.arrive = svc.depart + ttEstimateDuration(svc.from, svc.to, svc.type, svc.stock);
      ttRenderVisualBuilder();
    });
    card.appendChild(makeField('Train', stockSel));

    const fromSel = document.createElement('select');
    const toSel = document.createElement('select');
    for (const st of TT_STATION_OPTIONS) {
      const o1 = document.createElement('option');
      o1.value = st.id;
      o1.textContent = st.label;
      if (st.id === svc.from) o1.selected = true;
      fromSel.appendChild(o1);

      const o2 = document.createElement('option');
      o2.value = st.id;
      o2.textContent = st.label;
      if (st.id === svc.to) o2.selected = true;
      toSel.appendChild(o2);
    }
    fromSel.addEventListener('change', () => {
      svc.from = fromSel.value;
      svc.arrive = svc.depart + ttEstimateDuration(svc.from, svc.to, svc.type, svc.stock);
      ttRenderVisualBuilder();
    });
    toSel.addEventListener('change', () => {
      svc.to = toSel.value;
      svc.arrive = svc.depart + ttEstimateDuration(svc.from, svc.to, svc.type, svc.stock);
      ttRenderVisualBuilder();
    });
    card.appendChild(makeField('From', fromSel));
    card.appendChild(makeField('To', toSel));

    const timesRow = document.createElement('div');
    timesRow.className = 'tt-card-times';

    const depInput = document.createElement('input');
    depInput.type = 'time';
    depInput.value = ttMinsToTime(svc.depart);
    depInput.addEventListener('change', () => {
      const dur = Math.max(1, svc.arrive - svc.depart);
      svc.depart = ttTimeToMins(depInput.value, svc.depart);
      svc.arrive = svc.depart + dur;
      ttRenderVisualBuilder();
    });
    timesRow.appendChild(makeField('Leaves', depInput));

    const arrInput = document.createElement('input');
    arrInput.type = 'time';
    arrInput.value = ttMinsToTime(svc.arrive);
    arrInput.addEventListener('change', () => {
      const nextArr = ttTimeToMins(arrInput.value, svc.arrive);
      svc.arrive = nextArr > svc.depart ? nextArr : svc.depart + 1;
      ttRenderVisualBuilder();
    });
    timesRow.appendChild(makeField('Arrives', arrInput));

    const typeSel = document.createElement('select');
    for (const [val, txt] of [['express', 'Express'], ['passenger', 'Passenger'], ['freight', 'Freight']]) {
      const o = document.createElement('option');
      o.value = val;
      o.textContent = txt;
      if (val === svc.type) o.selected = true;
      typeSel.appendChild(o);
    }
    typeSel.addEventListener('change', () => {
      svc.type = typeSel.value;
      svc.id = ttMakeHeadcode(idx, svc.type);
      svc.arrive = svc.depart + ttEstimateDuration(svc.from, svc.to, svc.type, svc.stock);
      ttRenderVisualBuilder();
    });
    const typeWrap = makeField('Service Type', typeSel);
    typeWrap.classList.add('tt-card-type');
    timesRow.appendChild(typeWrap);

    card.appendChild(timesRow);

    const btns = document.createElement('div');
    btns.className = 'tt-card-btns';

    const dupBtn = document.createElement('button');
    dupBtn.type = 'button';
    dupBtn.className = 'tt-mini-btn';
    dupBtn.textContent = 'Next Leg';
    dupBtn.title = 'Add the next trip for this train starting where this one finishes';
    dupBtn.addEventListener('click', () => {
      const nextDep = svc.arrive + 2;
      const nextDur = ttEstimateDuration(svc.to, svc.to, svc.type, svc.stock);
      ttDraftServices.splice(idx + 1, 0, {
        id: ttMakeHeadcode(ttDraftServices.length, svc.type),
        stock: svc.stock,
        type: svc.type,
        from: svc.to,
        to: svc.to,
        depart: nextDep,
        arrive: nextDep + nextDur
      });
      ttRenderVisualBuilder();
    });
    btns.appendChild(dupBtn);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'tt-mini-btn danger';
    delBtn.textContent = 'Remove';
    delBtn.addEventListener('click', () => {
      ttDraftServices.splice(idx, 1);
      ttRenderVisualBuilder();
    });
    btns.appendChild(delBtn);

    card.appendChild(btns);
    ttServiceList.appendChild(card);
  });

  ttUpdateWarnings();
  ttRenderKidBookedList();
  if (ttEditorText) ttEditorText.value = ttDraftToJSON();
}

const TT_KID_TRAINS = [
  { id: 'scotsman', emoji: '🚂', short: 'Flying Scotsman', defaultType: 'express' },
  { id: 'king', emoji: '🚂', short: 'GWR King', defaultType: 'passenger' },
  { id: 'class47', emoji: '🚆', short: 'Class 47', defaultType: 'passenger' },
  { id: 'deltic', emoji: '🚆', short: 'Deltic Diesel', defaultType: 'express' },
  { id: 'hst125', emoji: '🚄', short: 'InterCity 125', defaultType: 'express' },
  { id: 'duchess', emoji: '🚂', short: 'Duchess + 2 Coaches', defaultType: 'express' }
];
const TT_KID_STATIONS = [
  { id: 'oakworth_p1', short: 'Oakworth P1' },
  { id: 'oakworth_p2', short: 'Oakworth P2' },
  { id: 'oakworth_p3', short: 'Oakworth P3' },
  { id: 'south_central', short: 'South Central' },
  { id: 'north_parkway', short: 'North Parkway' },
  { id: 'southgate', short: 'Southgate' }
];
const ttKidState = {
  stock: 'scotsman',
  from: 'oakworth_p1',
  to: 'oakworth_p1',
  loop: true,
  when: 'now', // 'now' | 'soon' | 'custom'
  customMins: 480
};

function ttKidComputeDepartMins() {
  const base = timetable.active
    ? Math.ceil(timetable.clockMinutes)
    : (ttDraftServices.length ? Math.max(...ttDraftServices.map(s => s.arrive)) + 2 : 480);
  if (ttKidState.when === 'now') {
    const sameTrain = ttDraftServices.filter(s => s.stock === ttKidState.stock);
    if (sameTrain.length) {
      const lastEnd = Math.max(...sameTrain.map(s => s.arrive));
      return Math.max(base, lastEnd + 2);
    }
    return timetable.active ? Math.ceil(timetable.clockMinutes) + 1 : 480;
  }
  if (ttKidState.when === 'soon') {
    const sameTrain = ttDraftServices.filter(s => s.stock === ttKidState.stock);
    const minNext = sameTrain.length ? Math.max(...sameTrain.map(s => s.arrive)) + 2 : base;
    return Math.max(minNext, (timetable.active ? Math.ceil(timetable.clockMinutes) : 480) + 2);
  }
  return ttKidState.customMins;
}

function ttRenderKidBookedList() {
  if (ttKidCount) ttKidCount.textContent = String(ttDraftServices.length);
  if (!ttKidBookedList) return;
  ttKidBookedList.textContent = '';
  if (!ttDraftServices.length) {
    const empty = document.createElement('span');
    empty.className = 'consist-note';
    empty.textContent = 'No trains booked yet — pick one above and click Send a Train!';
    ttKidBookedList.appendChild(empty);
    return;
  }
  ttDraftServices.forEach((svc, idx) => {
    const chip = document.createElement('span');
    chip.className = 'tt-kid-chip';
    const tr = TT_KID_TRAINS.find(t => t.id === svc.stock);
    const stFrom = TT_KID_STATIONS.find(s => s.id === svc.from);
    const stTo = TT_KID_STATIONS.find(s => s.id === svc.to);
    const routeTxt = svc.from === svc.to
      ? `${stFrom ? stFrom.short : svc.from} Loop`
      : `${stFrom ? stFrom.short : svc.from} → ${stTo ? stTo.short : svc.to}`;
    const txt = document.createElement('span');
    txt.textContent = `${tr ? tr.emoji : '🚂'} ${tr ? tr.short : svc.stock} • ${routeTxt} @ ${ttMinsToTime(svc.depart)}`;
    chip.appendChild(txt);
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.textContent = '✕';
    rm.title = 'Remove trip';
    rm.addEventListener('click', () => {
      ttDraftServices.splice(idx, 1);
      ttRenderVisualBuilder();
    });
    chip.appendChild(rm);
    ttKidBookedList.appendChild(chip);
  });
}

function ttRenderKidWizard() {
  if (ttKidTrains) {
    ttKidTrains.textContent = '';
    for (const t of TT_KID_TRAINS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tt-kid-train-btn' + (ttKidState.stock === t.id ? ' active' : '');
      const em = document.createElement('span');
      em.className = 'tt-kid-emoji';
      em.textContent = t.emoji;
      const nm = document.createElement('span');
      nm.textContent = t.short;
      btn.appendChild(em);
      btn.appendChild(nm);
      btn.addEventListener('click', () => {
        ttKidState.stock = t.id;
        // Smart-chain from this train's last destination if it already has a trip
        const prev = ttDraftServices.filter(s => s.stock === t.id);
        if (prev.length) {
          const last = prev[prev.length - 1];
          ttKidState.from = last.to;
          if (ttKidState.loop) ttKidState.to = last.to;
        }
        ttRenderKidWizard();
      });
      ttKidTrains.appendChild(btn);
    }
  }

  if (ttKidFrom) {
    ttKidFrom.textContent = '';
    for (const st of TT_KID_STATIONS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tt-kid-pill' + (ttKidState.from === st.id ? ' active' : '');
      b.textContent = st.short;
      b.addEventListener('click', () => {
        ttKidState.from = st.id;
        if (ttKidState.loop) ttKidState.to = st.id;
        ttRenderKidWizard();
      });
      ttKidFrom.appendChild(b);
    }
  }

  if (ttKidLoopBtn) ttKidLoopBtn.classList.toggle('active', ttKidState.loop);

  if (ttKidTo) {
    ttKidTo.textContent = '';
    for (const st of TT_KID_STATIONS) {
      const b = document.createElement('button');
      b.type = 'button';
      const activeTo = ttKidState.loop ? ttKidState.from : ttKidState.to;
      b.className = 'tt-kid-pill' + (activeTo === st.id ? ' active' : '');
      b.textContent = st.short;
      b.addEventListener('click', () => {
        ttKidState.to = st.id;
        ttKidState.loop = (st.id === ttKidState.from);
        ttRenderKidWizard();
      });
      ttKidTo.appendChild(b);
    }
  }

  if (ttKidNowBtn) ttKidNowBtn.classList.toggle('active', ttKidState.when === 'now');
  if (ttKidSoonBtn) ttKidSoonBtn.classList.toggle('active', ttKidState.when === 'soon');
  const dep = ttKidComputeDepartMins();
  if (ttKidTimeInput && ttKidState.when !== 'custom') {
    ttKidTimeInput.value = ttMinsToTime(dep);
  }

  if (ttKidSummary) {
    const tr = TT_KID_TRAINS.find(t => t.id === ttKidState.stock);
    const stFrom = TT_KID_STATIONS.find(s => s.id === ttKidState.from);
    const stTo = TT_KID_STATIONS.find(s => s.id === (ttKidState.loop ? ttKidState.from : ttKidState.to));
    const destText = (ttKidState.loop || ttKidState.from === ttKidState.to)
      ? `do a full loop back to ${stFrom ? stFrom.short : ttKidState.from}`
      : `travel to ${stTo ? stTo.short : ttKidState.to}`;
    ttKidSummary.textContent = `${tr ? tr.emoji : '🚂'} ${tr ? tr.short : ttKidState.stock} will leave ${stFrom ? stFrom.short : ttKidState.from} at ${ttMinsToTime(dep)} and ${destText}!`;
  }
  ttRenderKidBookedList();
}

function ttSetMode(mode) {
  if (mode === 'json' && ttEditorMode !== 'json') {
    if (ttEditorText) ttEditorText.value = ttDraftToJSON();
  } else if (mode !== 'json' && ttEditorMode === 'json') {
    if (ttEditorText && !ttLoadFromJSONString(ttEditorText.value)) {
      if (ttEditorStatus) ttEditorStatus.textContent = 'Fix JSON syntax before switching back';
      return;
    }
    ttRenderVisualBuilder();
  }
  ttEditorMode = mode;
  if (ttVisualPane) ttVisualPane.classList.toggle('hidden', mode !== 'visual');
  if (ttKidPane) ttKidPane.classList.toggle('hidden', mode !== 'kid');
  if (ttJsonPane) ttJsonPane.classList.toggle('hidden', mode !== 'json');
  if (ttKidModeBtn) ttKidModeBtn.classList.toggle('active', mode === 'kid');
  if (ttModeToggleBtn) ttModeToggleBtn.textContent = mode === 'json' ? 'Visual Builder' : 'Raw JSON';
  if (mode === 'kid') ttRenderKidWizard();
  if (mode === 'visual') ttRenderVisualBuilder();
}

function ttLoadTemplate(name, services, statusMsg) {
  ttDraftName = name;
  const lastArriveByStock = new Map();
  ttDraftServices = services.map((s, idx) => {
    const prevArr = lastArriveByStock.get(s.stock);
    const depart = prevArr !== undefined ? Math.max(s.depart, prevArr + 2) : s.depart;
    const arrive = depart + ttEstimateDuration(s.from, s.to, s.type, s.stock);
    lastArriveByStock.set(s.stock, arrive);
    return {
      id: s.id || ttMakeHeadcode(idx, s.type),
      stock: s.stock,
      type: s.type,
      from: s.from,
      to: s.to,
      depart,
      arrive
    };
  });
  ttRenderVisualBuilder();
  if (ttEditorMode === 'kid') ttRenderKidWizard();
  if (ttEditorStatus) ttEditorStatus.textContent = statusMsg;
}

if (ttEditorName) {
  ttEditorName.addEventListener('input', () => {
    ttDraftName = ttEditorName.value;
    if (ttEditorText) ttEditorText.value = ttDraftToJSON();
  });
}
if (ttKidModeBtn) {
  ttKidModeBtn.addEventListener('click', () => {
    ttSetMode(ttEditorMode === 'kid' ? 'visual' : 'kid');
  });
}
if (ttModeToggleBtn) {
  ttModeToggleBtn.addEventListener('click', () => {
    ttSetMode(ttEditorMode === 'json' ? 'visual' : 'json');
  });
}
if (ttKidLoopBtn) {
  ttKidLoopBtn.addEventListener('click', () => {
    ttKidState.loop = true;
    ttKidState.to = ttKidState.from;
    ttRenderKidWizard();
  });
}
if (ttKidNowBtn) {
  ttKidNowBtn.addEventListener('click', () => {
    ttKidState.when = 'now';
    ttRenderKidWizard();
  });
}
if (ttKidSoonBtn) {
  ttKidSoonBtn.addEventListener('click', () => {
    ttKidState.when = 'soon';
    ttRenderKidWizard();
  });
}
if (ttKidTimeInput) {
  ttKidTimeInput.addEventListener('change', () => {
    ttKidState.when = 'custom';
    ttKidState.customMins = ttTimeToMins(ttKidTimeInput.value, 480);
    ttRenderKidWizard();
  });
}
if (ttKidAddBtn) {
  ttKidAddBtn.addEventListener('click', () => {
    const tr = TT_KID_TRAINS.find(t => t.id === ttKidState.stock);
    const type = tr ? tr.defaultType : 'passenger';
    const from = ttKidState.from;
    const to = ttKidState.loop ? from : ttKidState.to;
    const depart = ttKidComputeDepartMins();
    const arrive = depart + ttEstimateDuration(from, to, type, ttKidState.stock);
    ttDraftServices.push({
      id: ttMakeHeadcode(ttDraftServices.length, type),
      stock: ttKidState.stock,
      type,
      from,
      to,
      depart,
      arrive
    });
    if (ttEditorStatus) {
      ttEditorStatus.textContent = `Added ${tr ? tr.short : ttKidState.stock} at ${ttMinsToTime(depart)} — press Apply Timetable when ready!`;
    }
    ttRenderVisualBuilder();
    ttRenderKidWizard();
  });
}
if (ttKidClearBtn) {
  ttKidClearBtn.addEventListener('click', () => {
    ttDraftServices = [];
    ttRenderVisualBuilder();
    ttRenderKidWizard();
    if (ttEditorStatus) ttEditorStatus.textContent = 'Cleared list — pick a train above to start fresh!';
  });
}
if (ttAddTripBtn) {
  ttAddTripBtn.addEventListener('click', () => {
    const last = ttDraftServices[ttDraftServices.length - 1];
    const stock = last ? last.stock : 'scotsman';
    const type = last ? last.type : 'express';
    const from = last ? last.to : 'oakworth_p1';
    const to = from;
    const depart = last ? last.arrive + 2 : 480;
    const arrive = depart + ttEstimateDuration(from, to, type, stock);
    ttDraftServices.push({
      id: ttMakeHeadcode(ttDraftServices.length, type),
      stock,
      type,
      from,
      to,
      depart,
      arrive
    });
    ttRenderVisualBuilder();
    if (ttServiceList) ttServiceList.scrollTop = ttServiceList.scrollHeight;
  });
}
if (ttEditBtn && ttEditorModal) {
  ttEditBtn.addEventListener('click', () => {
    const json = timetable.exportJSON();
    ttLoadFromJSONString(json);
    ttSetMode(ttEditorMode === 'kid' ? 'kid' : 'visual');
    if (ttEditorStatus) ttEditorStatus.textContent = 'Edit trips below, then press Apply Timetable';
    ttEditorModal.classList.remove('hidden');
  });
}
if (ttCloseEditorBtn && ttEditorModal) {
  ttCloseEditorBtn.addEventListener('click', () => ttEditorModal.classList.add('hidden'));
  ttEditorModal.addEventListener('click', (e) => {
    if (e.target === ttEditorModal) ttEditorModal.classList.add('hidden');
  });
}
if (ttApplyBtn) {
  ttApplyBtn.addEventListener('click', () => {
    const json = ttEditorMode === 'json' ? (ttEditorText ? ttEditorText.value : '') : ttDraftToJSON();
    const res = timetable.importJSON(json);
    if (ttEditorStatus) ttEditorStatus.textContent = res.message;
    if (res.ok) {
      syncTimetableControls();
      refreshTimetablePanel();
      showToast(res.message);
    }
  });
}
if (ttExportBtn) {
  ttExportBtn.addEventListener('click', () => {
    const json = ttEditorMode === 'json' ? timetable.exportJSON() : ttDraftToJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'model_railway_timetable.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported timetable JSON');
  });
}
if (ttLoadFileBtn && ttFileInput) {
  ttLoadFileBtn.addEventListener('click', () => ttFileInput.click());
  ttFileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      if (ttEditorStatus) ttEditorStatus.textContent = 'File too large (max 2 MB)';
      showToast('File too large (max 2 MB)');
      ttFileInput.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result);
      if (ttEditorText) ttEditorText.value = text;
      if (ttEditorMode === 'visual' && ttLoadFromJSONString(text)) {
        ttRenderVisualBuilder();
      }
      if (ttEditorStatus) ttEditorStatus.textContent = `Loaded ${file.name} — press Apply Timetable`;
    };
    reader.readAsText(file);
    ttFileInput.value = '';
  });
}
if (ttDefaultBtn) {
  ttDefaultBtn.addEventListener('click', () => {
    timetable.resetToDefault();
    ttLoadFromJSONString(timetable.exportJSON());
    ttRenderVisualBuilder();
    if (ttEditorStatus) ttEditorStatus.textContent = 'Default Saturday diagram restored — press Apply Timetable or Start Day';
    syncTimetableControls();
    refreshTimetablePanel();
  });
}
if (ttTplGentleBtn) {
  ttTplGentleBtn.addEventListener('click', () => {
    ttLoadTemplate('Gentle Branch Line', [
      { stock: 'class47', type: 'passenger', from: 'oakworth_p2', to: 'oakworth_p2', depart: 480, arrive: 484 },
      { stock: 'king', type: 'passenger', from: 'north_parkway', to: 'north_parkway', depart: 483, arrive: 487 },
      { stock: 'scotsman', type: 'express', from: 'oakworth_p1', to: 'oakworth_p1', depart: 486, arrive: 490 },
      { stock: 'class47', type: 'passenger', from: 'oakworth_p2', to: 'oakworth_p2', depart: 490, arrive: 494 },
      { stock: 'king', type: 'passenger', from: 'north_parkway', to: 'north_parkway', depart: 493, arrive: 497 }
    ], 'Loaded "Gentle Branch Line" — press Apply Timetable');
  });
}
if (ttTplExpressBtn) {
  ttTplExpressBtn.addEventListener('click', () => {
    ttLoadTemplate('Busy Express Day', [
      { stock: 'scotsman', type: 'express', from: 'oakworth_p1', to: 'south_central', depart: 480, arrive: 484 },
      { stock: 'deltic', type: 'express', from: 'south_central', to: 'oakworth_p1', depart: 480, arrive: 484 },
      { stock: 'hst125', type: 'express', from: 'southgate', to: 'southgate', depart: 482, arrive: 485 },
      { stock: 'king', type: 'passenger', from: 'north_parkway', to: 'north_parkway', depart: 484, arrive: 488 },
      { stock: 'scotsman', type: 'express', from: 'south_central', to: 'south_central', depart: 487, arrive: 490 },
      { stock: 'deltic', type: 'express', from: 'oakworth_p1', to: 'oakworth_p1', depart: 487, arrive: 490 },
      { stock: 'hst125', type: 'express', from: 'southgate', to: 'southgate', depart: 489, arrive: 492 }
    ], 'Loaded "Busy Express Day" — press Apply Timetable');
  });
}
if (ttTplCrossoverBtn) {
  ttTplCrossoverBtn.addEventListener('click', () => {
    ttLoadTemplate('Grand Crossover', [
      // Round 1: 4 simultaneous cross-line transitions
      { stock: 'scotsman', type: 'express', from: 'oakworth_p1',   to: 'south_central', depart: 480 },
      { stock: 'deltic',   type: 'express', from: 'south_central', to: 'oakworth_p1',   depart: 480 },
      { stock: 'king',     type: 'express', from: 'north_parkway', to: 'southgate',     depart: 480 },
      { stock: 'duchess',  type: 'express', from: 'oakworth_p3',   to: 'oakworth_p2',   depart: 481 },
      // Round 2: outward climbs & inward dives
      { stock: 'scotsman', type: 'express', from: 'south_central', to: 'north_parkway', depart: 490 },
      { stock: 'deltic',   type: 'express', from: 'oakworth_p1',   to: 'oakworth_p3',   depart: 490 },
      { stock: 'duchess',  type: 'express', from: 'oakworth_p2',   to: 'south_central', depart: 496 },
      { stock: 'king',     type: 'express', from: 'southgate',     to: 'southgate',     depart: 491 },
      // Round 3: full cross-circuit wave
      { stock: 'duchess',  type: 'express', from: 'south_central', to: 'oakworth_p1',   depart: 516 },
      { stock: 'scotsman', type: 'express', from: 'north_parkway', to: 'south_central', depart: 522 },
      { stock: 'king',     type: 'express', from: 'southgate',     to: 'north_parkway', depart: 526 },
      { stock: 'deltic',   type: 'express', from: 'oakworth_p3',   to: 'oakworth_p2',   depart: 516 },
      // Round 4: cascading finale across all 5 circuits
      { stock: 'duchess',  type: 'express', from: 'oakworth_p1',   to: 'oakworth_p3',   depart: 526 },
      { stock: 'king',     type: 'express', from: 'north_parkway', to: 'southgate',     depart: 536 },
      { stock: 'scotsman', type: 'express', from: 'south_central', to: 'north_parkway', depart: 538 },
      { stock: 'deltic',   type: 'express', from: 'oakworth_p2',   to: 'south_central', depart: 540 }
    ], 'Loaded "Grand Crossover" (16 services, 15 cross-line moves) — press Apply Timetable');
  });
}
if (ttTplBlankBtn) {
  ttTplBlankBtn.addEventListener('click', () => {
    ttLoadTemplate('My Custom Timetable', [
      { stock: 'scotsman', type: 'express', from: 'oakworth_p1', to: 'oakworth_p1', depart: 480, arrive: 484 }
    ], 'Started a blank timetable with 1 sample trip — add more below!');
  });
}
if (signallerModeBtn) {
  signallerModeBtn.addEventListener('click', () => {
    const mode = router.setMode(router.mode === 'auto' ? 'manual' : 'auto');
    showToast(mode === 'auto' ? 'Signaller set to AUTOMATIC' : 'Signaller set to MANUAL — grant each route');
    refreshSignallerPanel();
  });
}
if (grantAllBtn) {
  grantAllBtn.addEventListener('click', () => {
    const n = router.grantAll();
    showToast(n ? `${n} route${n === 1 ? '' : 's'} granted` : 'No route could be granted yet');
    refreshSignallerPanel();
  });
}

router.onEvent = (msg) => {
  // Automatic route setting would otherwise toast every few seconds; keep the
  // messages for manual working and request failures.
  if (router.mode === 'manual' || /cannot|conflict|held/i.test(msg)) showToast(msg);
  refreshSignallerPanel();
};
timetable.onEvent = (msg) => {
  showToast(msg);
  refreshTimetablePanel();
};
timetable.onAnnouncement = (payload) => {
  if (timetable.active && !timetable.paused && audio.paEnabled) {
    audio.announceStation(payload, TIMETABLE_STATIONS, timetable.timeScale);
  }
};
syncTimetableControls();


// AI Auto-Driver + Station Stops Toggle (per selected locomotive)
const autoDriveBtn = document.getElementById('btn-autodrive');
function syncAutoDriveBtn() {
  if (!autoDriveBtn) return;
  const t = getSelectedTrain();
  const on = !!t.autoDriver;
  autoDriveBtn.textContent = on ? 'Auto: On' : 'Auto-Drive';
  autoDriveBtn.classList.toggle('active', on);
}
if (autoDriveBtn) {
  autoDriveBtn.addEventListener('click', () => {
    const t = getSelectedTrain();
    t.autoDriver = !t.autoDriver;
    if (t.autoDriver) {
      t.dir = 1;
      t.throttle = Math.max(t.throttle, 62);
      showToast(`${t.name}: AI Auto-Driver + Station Stops ON`);
    } else {
      t.stationDwell = 0;
      showToast(`${t.name}: Manual Driving`);
    }
    syncControllerUI();
    syncAutoDriveBtn();
  });
}

// Consist Builder & Yard Spawner Modal
const consistModal = document.getElementById('consist-modal');
const consistTargetName = document.getElementById('consist-target-name');
const consistBtn = document.getElementById('btn-consist');
const closeConsistBtn = document.getElementById('btn-close-consist');
if (consistBtn && consistModal) {
  consistBtn.addEventListener('click', () => {
    const t = getSelectedTrain();
    if (consistTargetName) consistTargetName.textContent = t.name;
    consistModal.classList.remove('hidden');
  });
}
if (closeConsistBtn && consistModal) {
  closeConsistBtn.addEventListener('click', () => consistModal.classList.add('hidden'));
  consistModal.addEventListener('click', (e) => {
    if (e.target === consistModal) consistModal.classList.add('hidden');
  });
}
document.querySelectorAll('.consist-add-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const t = getSelectedTrain();
    const added = trainMgr.addVehicleToTrain(t, btn.dataset.kind, btn.dataset.label);
    if (added) {
      syncControllerUI();
      showToast(`Added ${btn.dataset.label} to ${t.name}`);
    } else {
      showToast('Max consist length (8 vehicles) reached');
    }
  });
});
document.querySelectorAll('.consist-spawn-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    trainMgr.spawnYardConsist(btn.dataset.kind, btn.dataset.label);
    showToast(`Spawned ${btn.dataset.label} in Goods Yard`);
  });
});

// Signal Box Mini-Map Toggle
const minimapBtn = document.getElementById('btn-minimap');
minimapBtn.addEventListener('click', () => {
  const vis = signalBoxPanel.classList.toggle('visible');
  minimapBtn.classList.toggle('active', vis);
});

const minimapExpandBtn = document.getElementById('btn-minimap-expand');
if (minimapExpandBtn) {
  minimapExpandBtn.addEventListener('click', () => {
    const exp = signalBoxPanel.classList.toggle('expanded');
    minimapExpandBtn.textContent = exp ? '✕' : '⤢';
    minimapExpandBtn.title = exp ? 'Restore Signal Box Size' : 'Expand Signal Box Diagram';
  });
}

// Save & Load Layout State + Export/Import JSON
const SAVE_KEY = 'model_railway_sim_save_v1';
let inMemorySave = null;

const exportBtn = document.getElementById('btn-export');
const importBtn = document.getElementById('btn-import');
const importFileInput = document.getElementById('import-file-input');
if (exportBtn) {
  exportBtn.addEventListener('click', () => {
    const json = JSON.stringify(serializeState(), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'model_railway_sim_save.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported layout save (.json)');
  });
}
if (importBtn && importFileInput) {
  importBtn.addEventListener('click', () => importFileInput.click());
  importFileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('Save file too large (max 2 MB)');
      importFileInput.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (!applySavedState(data)) throw new Error('Invalid save format');
        showToast('Imported layout state from JSON!');
      } catch (err) {
        showToast('Invalid save file');
      }
    };
    reader.readAsText(file);
    importFileInput.value = '';
  });
}

function serializeState() {
  return {
    version: 2,
    selectedTrainIdx,
    isDusk: renderer.isDusk,
    signallerMode: router.mode,
    paEnabled: audio.paEnabled,
    timetable: timetable.serialize(),
    turntableIndex: network.turntable.index,
    turnouts: Array.from(network.turnouts.entries()).map(([id, t]) => [id, t.state, !!t.releaseWhenClear]),
    signals: network.signals.map(s => [s.id, s.mode]),
    trains: trainMgr.trains.map(t => ({
      id: t.id,
      throttle: t.throttle,
      dir: t.dir,
      speed: t.speed,
      derailed: t.derailed,
      derailReason: t.derailReason,
      vehicles: t.vehicles.map(v => ({
        kind: v.kind, label: v.label, segId: v.segId, dist: v.dist, segDir: v.segDir
      }))
    })),
    looseConsists: trainMgr.looseConsists.map(lc => ({
      id: lc.id,
      vehicles: lc.vehicles.map(v => ({
        kind: v.kind, label: v.label, segId: v.segId, dist: v.dist, segDir: v.segDir
      }))
    }))
  };
}

function applySavedState(data) {
  if (!data || (data.version !== 1 && data.version !== 2) || !Array.isArray(data.trains)) return false;

  if (typeof data.isDusk === 'boolean') {
    renderer.isDusk = data.isDusk;
    document.body.classList.toggle('lighting-dusk', renderer.isDusk);
    lightingLabel.textContent = renderer.isDusk ? 'Dusk Lamps' : 'Daylight';
    lightingBtn.classList.toggle('active', renderer.isDusk);
  }

  if (typeof data.turntableIndex === 'number' && network.turntable.positions[data.turntableIndex]) {
    network.turntable.index = data.turntableIndex;
    network.turntable.targetAngle = network.turntable.positions[data.turntableIndex].angle;
    network.turntable.currentAngle = network.turntable.targetAngle;
  }

  if (Array.isArray(data.turnouts)) {
    for (const entry of data.turnouts) {
      if (!Array.isArray(entry)) continue;
      const [id, state, release] = entry;
      const t = network.turnouts.get(id);
      if (t && (state === 'normal' || state === 'diverging')) {
        t.state = state;
        t.anim = state === 'normal' ? 0 : 1;
        t.releaseWhenClear = !!release;
        t._trainSeen = false;
      }
    }
  }

  if (Array.isArray(data.signals)) {
    for (const entry of data.signals) {
      if (!Array.isArray(entry)) continue;
      const [id, mode] = entry;
      const s = network.signals.find(sig => sig.id === id);
      if (s && (mode === 'auto' || mode === 'red' || mode === 'green')) s.mode = mode;
    }
  }

  const restoreVeh = (vs) => {
    if (!vs || typeof vs.segId !== 'string') return null;
    const seg = network.segments.get(vs.segId);
    if (!seg) return null;
    const v = createVehicle(String(vs.kind || 'wagon_plank'), String(vs.label || 'Vehicle').slice(0, 48));
    v.segId = vs.segId;
    const rawDist = Number(vs.dist);
    v.dist = Number.isFinite(rawDist) ? Math.max(0, Math.min(seg.length, rawDist)) : 0;
    v.segDir = vs.segDir === -1 ? -1 : 1;
    const tf = getVehicleTransform(network, v);
    v.x = tf.x; v.y = tf.y; v.z = tf.z; v.angle = tf.angle;
    return v;
  };

  data.trains.forEach((st, idx) => {
    const t = trainMgr.trains[idx];
    if (!t || !st || !Array.isArray(st.vehicles)) return;
    const restored = st.vehicles.slice(0, 12).map(restoreVeh).filter(Boolean);
    if (!restored.length) return;
    t.throttle = Math.max(0, Math.min(100, Number(st.throttle) || 0));
    t.dir = [-1, 0, 1].includes(st.dir) ? st.dir : 0;
    const rawSpeed = Number(st.speed);
    t.speed = Number.isFinite(rawSpeed) ? Math.max(-120, Math.min(120, rawSpeed)) : 0;
    t.derailed = !!st.derailed;
    t.derailReason = String(st.derailReason || '').slice(0, 160);
    t.vehicles = restored;
  });

  if (Array.isArray(data.looseConsists)) {
    trainMgr.looseConsists = data.looseConsists.slice(0, 24).map(lc => {
      if (!lc || !Array.isArray(lc.vehicles)) return null;
      const vehicles = lc.vehicles.slice(0, 12).map(restoreVeh).filter(Boolean);
      if (!vehicles.length) return null;
      return {
        id: String(lc.id || 'loose').slice(0, 48),
        vehicles
      };
    }).filter(Boolean);
  }

  if (typeof data.selectedTrainIdx === 'number' && trainMgr.trains[data.selectedTrainIdx]) {
    selectedTrainIdx = data.selectedTrainIdx;
  }

  if (data.version >= 2) {
    audio.clearPA();
    if (typeof data.paEnabled === 'boolean') {
      audio.setPAEnabled(data.paEnabled);
    }
    router.setMode(data.signallerMode === 'manual' ? 'manual' : 'auto');
    if (data.timetable && data.timetable.active) {
      timetable.restore(data.timetable);
      simMinutes = timetable.clockMinutes;
    } else if (timetable.active) {
      timetable.stop();
    }
    syncTimetableControls();
    refreshTimetablePanel();
    refreshSignallerPanel();
  }

  syncControllerUI();
  return true;
}

document.getElementById('btn-save').addEventListener('click', () => {
  const snap = serializeState();
  inMemorySave = snap;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(snap));
  } catch (_) {}
  showToast('Layout state saved');
});

document.getElementById('btn-load').addEventListener('click', () => {
  let snap = inMemorySave;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) snap = JSON.parse(raw);
  } catch (_) {}
  let loaded = false;
  try {
    loaded = applySavedState(snap);
  } catch (_) {
    showToast('Saved state was corrupted');
    return;
  }
  if (loaded) {
    showToast('Saved layout state loaded');
  } else {
    showToast('No saved state found yet');
  }
});

// Help Modal
const helpModal = document.getElementById('help-modal');
document.getElementById('btn-help').addEventListener('click', () => helpModal.classList.remove('hidden'));
document.getElementById('btn-close-help').addEventListener('click', () => helpModal.classList.add('hidden'));
helpModal.addEventListener('click', (e) => {
  if (e.target === helpModal) helpModal.classList.add('hidden');
});

// 3D Orbit, Pan, Zoom & Raycast Clicks
let dragMode = null; // 'orbit' | 'pan'
let dragMoved = false;
let lastX = 0;
let lastY = 0;

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('mousedown', (e) => {
  dragMode = (e.button === 2 || e.shiftKey) ? 'pan' : 'orbit';
  dragMoved = false;
  lastX = e.clientX;
  lastY = e.clientY;
});

window.addEventListener('mousemove', (e) => {
  if (dragMode) {
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (Math.hypot(dx, dy) > 2) dragMoved = true;

    if (dragMoved) {
      if (renderer.camState.mode === 'follow') {
        renderer.camState.mode = 'free';
        camBtns.forEach(b => b.classList.remove('active'));
      }
      if (dragMode === 'orbit') {
        renderer.camState.targetTheta -= dx * 0.007;
        renderer.camState.targetPhi = Math.max(0.08, Math.min(1.45, renderer.camState.targetPhi - dy * 0.007));
      } else {
        const panScale = renderer.camState.distance * 0.0014;
        const th = renderer.camState.theta;
        const rx = Math.cos(th);
        const rz = -Math.sin(th);
        const fx = -Math.sin(th);
        const fz = -Math.cos(th);
        renderer.camState.targetLook.x -= (dx * rx - dy * fx) * panScale;
        renderer.camState.targetLook.z -= (dx * rz - dy * fz) * panScale;
      }
    }
    return;
  }

  const rect = canvas.getBoundingClientRect();
  if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
    const hit = renderer.pickAtScreen(e.clientX, e.clientY);
    if (hit) {
      canvas.style.cursor = 'pointer';
      tooltipEl.textContent = hit.label;
      tooltipEl.style.left = `${e.clientX - rect.left + 12}px`;
      tooltipEl.style.top = `${e.clientY - rect.top - 24}px`;
      tooltipEl.classList.remove('hidden');
    } else {
      canvas.style.cursor = 'grab';
      tooltipEl.classList.add('hidden');
    }
  }
});

function handleCanvasTap(clientX, clientY, { isTouch = false } = {}) {
  let hit = renderer.pickAtScreen(clientX, clientY);
  if (!hit && isTouch) {
    // Forgiving touch hit-test ring for small 3D points/signals on tablets
    const offsets = [[0, -12], [0, 12], [-12, 0], [12, 0]];
    for (const [ox, oy] of offsets) {
      hit = renderer.pickAtScreen(clientX + ox, clientY + oy);
      if (hit) break;
    }
  }
  if (hit) {
    if (hit.type === 'turnout') {
      const t = network.toggleTurnout(hit.id, trainMgr.trains);
      if (t && t.locked) {
        showToast(`${t.label}: ${t.routeLock ? 'LOCKED by signaller route' : 'LOCKED by passing train!'}`);
      } else if (t) {
        audio.playPointSnap();
        showToast(`${t.label}: ${t.state.toUpperCase()}`);
      }
    } else if (hit.type === 'signal') {
      const sig = network.cycleSignal(hit.id);
      showToast(`${sig.name}: ${sig.mode.toUpperCase()}`);
    } else if (hit.type === 'turntable') {
      const pos = network.rotateTurntable();
      audio.playPointSnap();
      showToast(`Turntable → ${pos.label}`);
    } else if (hit.type === 'room_lamp') {
      const isOn = renderer.toggleRoomLamp();
      audio.playLampSwitch(isOn);
      showToast(`Living Room Floor Lamp: ${isOn ? 'ON' : 'OFF'}`);
    } else if (hit.type === 'refill') {
      const tr = getSelectedTrain();
      if (hit.kind === 'coal') {
        const wagonRes = trainMgr.loadYardCoalWagons();
        const steamRes = trainMgr.refillSteam(tr, 'coal');
        if (wagonRes.ok && steamRes.ok) {
          showToast(`${steamRes.message} & ${wagonRes.action} ${wagonRes.count} coal wagon(s)`);
        } else if (wagonRes.ok) {
          showToast(`Coal Loader: ${wagonRes.action} ${wagonRes.count} yard coal wagon(s)`);
        } else {
          showToast(steamRes.message);
        }
      } else {
        const res = trainMgr.refillSteam(tr, hit.kind);
        showToast(res.message);
      }
    } else if (hit.type === 'train') {
      selectedTrainIdx = hit.id;
      syncControllerUI();
      syncAutoDriveBtn();
      showToast(`Selected ${trainMgr.trains[selectedTrainIdx].name}`);
    }
  } else if (renderer.camState.mode === 'spotter') {
    const pt = renderer.pickGroundAtScreen(clientX, clientY);
    if (pt) {
      renderer.setSpotterPosition(pt.x, pt.z);
      showToast('Spotter tripod moved');
    }
  }
}

window.addEventListener('mouseup', (e) => {
  if (!dragMode) return;
  const wasOrbit = dragMode === 'orbit';
  dragMode = null;
  if (wasOrbit && !dragMoved) {
    handleCanvasTap(e.clientX, e.clientY);
  }
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const factor = e.deltaY < 0 ? 0.9 : 1.1;
  renderer.camState.targetDistance = Math.max(14, Math.min(150, renderer.camState.targetDistance * factor));
}, { passive: false });

// Signal Box Mini-Map Clicks / Taps (nearest-target with scaled touch hit radius)
minimapCanvas.addEventListener('click', (e) => {
  const rect = minimapCanvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const mx = MINIMAP_BOUNDS.x + ((e.clientX - rect.left) / rect.width) * MINIMAP_BOUNDS.w;
  const my = MINIMAP_BOUNDS.y + ((e.clientY - rect.top) / rect.height) * MINIMAP_BOUNDS.h;
  const hitRadius = Math.max(26, 22 * (MINIMAP_BOUNDS.w / rect.width));

  let best = null;
  let bestDist = hitRadius;

  for (const t of network.turnouts.values()) {
    const node = network.nodes.get(t.id);
    if (!node) continue;
    const d = Math.hypot(mx - node.x, my - node.y);
    if (d < bestDist) {
      bestDist = d;
      best = { kind: 'turnout', item: t };
    }
  }
  for (const sig of network.signals) {
    if (sig._screenX == null) continue;
    const d = Math.hypot(mx - sig._screenX, my - sig._screenY);
    if (d < bestDist) {
      bestDist = d;
      best = { kind: 'signal', item: sig };
    }
  }

  if (!best) return;
  if (best.kind === 'turnout') {
    const t = best.item;
    const res = network.toggleTurnout(t.id, trainMgr.trains);
    if (res && res.locked) {
      showToast(`${t.label}: ${res.routeLock ? 'LOCKED by signaller route' : 'LOCKED by passing train!'}`);
    } else {
      audio.playPointSnap();
      showToast(`${t.label}: ${t.state.toUpperCase()}`);
    }
  } else {
    const sig = best.item;
    network.cycleSignal(sig.id);
    showToast(`${sig.name}: ${sig.mode.toUpperCase()}`);
  }
});

// Keyboard Shortcuts & Continuous Arrow/Q/E Camera Control
const heldKeys = new Set();
window.addEventListener('keyup', (e) => heldKeys.delete(e.code));
window.addEventListener('blur', () => heldKeys.clear());

function stepSelectedLoco(delta) {
  selectedTrainIdx = (selectedTrainIdx + delta + trainMgr.trains.length) % trainMgr.trains.length;
  syncControllerUI();
  syncAutoDriveBtn();
}

// Cinema Floating Driving HUD Controls
const chudPrevBtn = document.getElementById('chud-prev');
const chudNextBtn = document.getElementById('chud-next');
const chudHornBtn = document.getElementById('chud-horn');
const chudTimetableBtn = document.getElementById('chud-timetable');
const chudHideBtn = document.getElementById('chud-hide');
const chudThrottleDownBtn = document.getElementById('chud-throttle-down');
const chudThrottleUpBtn = document.getElementById('chud-throttle-up');
const chudLocoEl = document.getElementById('chud-loco');
const chudDirEl = document.getElementById('chud-dir');
const chudThrottleEl = document.getElementById('chud-throttle');
const chudSpeedEl = document.getElementById('chud-speed');

if (chudPrevBtn) chudPrevBtn.addEventListener('click', () => stepSelectedLoco(-1));
if (chudNextBtn) chudNextBtn.addEventListener('click', () => stepSelectedLoco(1));
if (chudHornBtn) chudHornBtn.addEventListener('click', () => document.getElementById('btn-horn').click());
if (chudTimetableBtn) chudTimetableBtn.addEventListener('click', () => toggleTimetableOverlay());
if (chudHideBtn) chudHideBtn.addEventListener('click', () => document.body.classList.add('cinema-hud-hidden'));
if (chudDirEl) {
  chudDirEl.addEventListener('click', () => {
    const t = getSelectedTrain();
    if (!t || t.derailed) return;
    t.dir = t.dir === 0 ? 1 : (t.dir === 1 ? -1 : 0);
    syncControllerUI();
  });
}
bindHoldRepeat(chudThrottleDownBtn, () => adjustThrottle(-5));
bindHoldRepeat(chudThrottleUpBtn, () => adjustThrottle(5));

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;

  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyQ', 'KeyE'].includes(e.code)) {
    e.preventDefault();
    heldKeys.add(e.code);
    return;
  }

  if (e.code === 'Tab') {
    e.preventDefault();
    stepSelectedLoco(e.shiftKey ? -1 : 1);
  } else if (e.key === '[') {
    stepSelectedLoco(-1);
  } else if (e.key === ']') {
    stepSelectedLoco(1);
  } else if (e.key === 'v' || e.key === 'V') {
    camBtns.forEach(b => b.classList.toggle('active', b.dataset.cam === 'spotter'));
    renderer.setCameraPreset('spotter');
    showToast('Spotter Cam — click anywhere on the layout to move tripod');
  } else if (e.key === 'c' || e.key === 'C') {
    if (cinemaMode) {
      const hidden = document.body.classList.toggle('cinema-hud-hidden');
      showToast(hidden ? 'Cinema HUD hidden (press C to show)' : 'Cinema HUD visible');
    }
  } else if (e.key === 'd' || e.key === 'D') {
    toggleTimetableOverlay();
  } else if (e.key === 'a' || e.key === 'A') {
    toggleStationPA();
  } else if (e.key === 'w' || e.key === 'W') {
    const t = getSelectedTrain();
    if (!t.derailed) {
      t.throttle = Math.min(100, t.throttle + 10);
      if (t.dir === 0) t.dir = 1;
      syncControllerUI();
    }
  } else if (e.key === 's' || e.key === 'S') {
    const t = getSelectedTrain();
    if (!t.derailed) {
      t.throttle = Math.max(0, t.throttle - 10);
      syncControllerUI();
    }
  } else if (e.code === 'Space') {
    e.preventDefault();
    document.getElementById('btn-horn').click();
  } else if (e.key === 'u' || e.key === 'U') {
    document.getElementById('btn-uncouple').click();
  } else if (e.key === 't' || e.key === 'T') {
    document.getElementById('btn-turntable').click();
  } else if (e.key === 'r' || e.key === 'R') {
    rerailAction();
  } else if (e.key === 'x' || e.key === 'X') {
    document.getElementById('btn-stop-all').click();
  } else if (e.key === 'g' || e.key === 'G') {
    if (e.shiftKey) {
      const n = router.grantAll();
      showToast(n ? `${n} route${n === 1 ? '' : 's'} granted` : 'No route could be granted yet');
    } else {
      const pending = router.getStatus().pending;
      if (pending.length) {
        const res = router.grantRoute(pending[0].id);
        showToast(res.ok ? `Route granted: ${pending[0].label}` : `Cannot grant: ${res.message}`);
      } else {
        showToast('No route requests waiting');
      }
    }
    refreshSignallerPanel();
  } else if (e.key === 'y' || e.key === 'Y') {
    const mode = router.setMode(router.mode === 'auto' ? 'manual' : 'auto');
    showToast(mode === 'auto' ? 'Signaller set to AUTOMATIC' : 'Signaller set to MANUAL — grant each route');
    refreshSignallerPanel();
  } else if (e.key === 'l' || e.key === 'L') {
    lightingBtn.click();
  } else if (e.key === 'm' || e.key === 'M') {
    audioBtn.click();
  } else if (e.key === 'b' || e.key === 'B') {
    minimapBtn.click();
  } else if (e.key === 'p' || e.key === 'P') {
    const pb = document.getElementById('btn-pip');
    if (pb) pb.click();
  } else if (e.key === 'f' || e.key === 'F') {
    e.preventDefault();
    setCinemaMode(!cinemaMode, { fullscreen: true });
  } else if (e.key === 'h' || e.key === 'H') {
    e.preventDefault();
    setCinemaMode(!cinemaMode, { fullscreen: false });
  } else if (e.key === 'Escape') {
    let closedModal = false;
    if (debriefModal && !debriefModal.classList.contains('hidden')) {
      debriefModal.classList.add('hidden');
      closedModal = true;
    }
    if (ttEditorModal && !ttEditorModal.classList.contains('hidden')) {
      ttEditorModal.classList.add('hidden');
      closedModal = true;
    }
    if (!closedModal && cinemaMode) {
      setCinemaMode(false, { fullscreen: false });
    }
  } else if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') {
    e.preventDefault();
    zoomIn();
  } else if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') {
    e.preventDefault();
    zoomOut();
  } else if (e.key >= '1' && e.key <= '9') {
    const idx = Number(e.key) - 1;
    if (camBtns[idx]) camBtns[idx].click();
  }
});

// One-Click Signal Box Route Presets & Custom Saved Routes
document.querySelectorAll('.route-btn[data-route]').forEach(btn => {
  btn.addEventListener('click', () => {
    const route = btn.dataset.route;
    const setPt = (id, state, autoRelease = false) => {
      const t = network.turnouts.get(id);
      if (!t) return;
      t.state = state;
      t.releaseWhenClear = autoRelease && state === 'diverging';
      t._trainSeen = false;
    };
    if (route === 'straight') {
      for (const t of network.turnouts.values()) {
        t.state = 'normal';
        t.releaseWhenClear = false;
        t._trainSeen = false;
      }
      showToast('Route Set: All Mainlines Straight');
    } else if (route === 'outertoinner') {
      // Clockwise inward ladder: C5 → C4 → C3 → Outer → Inner
      setPt('c5_xo_c4_sw', 'diverging', true);
      setPt('c4_xo_c5_sw', 'diverging', true);
      setPt('c4_xo_c3_se', 'diverging', true);
      setPt('c3_xo_c4_se', 'diverging', true);
      setPt('c3_xo_o_sw', 'diverging', true);
      setPt('o_xo_c3_sw', 'diverging', true);
      setPt('o_xo_tl', 'diverging', true);
      setPt('i_xo_tl', 'diverging', true);
      showToast('Route Set: Outer → Inner (Clockwise)');
    } else if (route === 'innertoouter') {
      // Clockwise outward ladder: Inner → Outer → C3 → C4 → C5
      setPt('i_xo_bl', 'diverging', true);
      setPt('o_xo_bl', 'diverging', true);
      setPt('o_xo_c3_ne', 'diverging', true);
      setPt('c3_xo_o_ne', 'diverging', true);
      setPt('c3_xo_c4_nw', 'diverging', true);
      setPt('c4_xo_c3_nw', 'diverging', true);
      setPt('c4_xo_c5_ne', 'diverging', true);
      setPt('c5_xo_c4_ne', 'diverging', true);
      showToast('Route Set: Inner → Outer (Clockwise)');
    } else if (route === 'viaduct') {
      setPt('o_xo_tl', 'diverging');
      setPt('i_xo_tl', 'diverging');
      setPt('i_via_w', 'diverging');
      setPt('i_via_e', 'diverging');
      showToast('Route Set: Outer → 5-Arch Stone Viaduct');
    } else if (route === 'p3exit') {
      setPt('i_p3_e', 'diverging');
      showToast('Route Set: Platform 3 East Exit');
    } else if (route === 'yardout') {
      setPt('i_yard_jct', 'diverging');
      setPt('yd_lead_1', 'diverging');
      showToast('Route Set: Goods Yard Outbound');
    }
    audio.playPointSnap();
  });
});

// Signal Box Custom Route Memory (up to 3 user-saved turnout patterns)
const CUSTOM_ROUTES_KEY = 'modrail_custom_routes_v1';
const customRoutesEl = document.getElementById('custom-routes');
const saveRouteBtn = document.getElementById('btn-save-route');
let customRoutes = [];
try {
  const raw = localStorage.getItem(CUSTOM_ROUTES_KEY);
  if (raw) {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      customRoutes = parsed.slice(0, 3)
        .filter(cr => cr && typeof cr === 'object' && typeof cr.name === 'string' && Array.isArray(cr.turnouts))
        .map(cr => ({
          name: cr.name.slice(0, 32),
          turnouts: cr.turnouts.filter(pair => Array.isArray(pair) && pair.length === 2 && typeof pair[0] === 'string' && (pair[1] === 'normal' || pair[1] === 'diverging'))
        }));
    }
  }
} catch (_) {}

function persistCustomRoutes() {
  try {
    localStorage.setItem(CUSTOM_ROUTES_KEY, JSON.stringify(customRoutes));
  } catch (_) {}
}

function renderCustomRoutes() {
  if (!customRoutesEl) return;
  customRoutesEl.textContent = '';
  customRoutes.forEach((cr, idx) => {
    const wrap = document.createElement('div');
    wrap.className = 'custom-route-item';

    const removeRoute = () => {
      customRoutes.splice(idx, 1);
      persistCustomRoutes();
      renderCustomRoutes();
      showToast(`Removed ${cr.name}`);
    };

    const b = document.createElement('button');
    b.className = 'route-btn';
    b.textContent = cr.name;
    b.title = 'Tap to apply saved points';
    b.addEventListener('click', () => {
      for (const [id, state] of cr.turnouts) {
        const t = network.turnouts.get(id);
        if (t && (state === 'normal' || state === 'diverging')) {
          t.state = state;
          t.releaseWhenClear = false;
          t._trainSeen = false;
        }
      }
      audio.playPointSnap();
      showToast(`Applied ${cr.name}`);
    });
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      removeRoute();
    });

    const del = document.createElement('button');
    del.className = 'custom-route-del';
    del.textContent = '×';
    del.title = `Remove ${cr.name}`;
    del.setAttribute('aria-label', `Remove ${cr.name}`);
    del.addEventListener('click', removeRoute);

    wrap.appendChild(b);
    wrap.appendChild(del);
    customRoutesEl.appendChild(wrap);
  });
}
renderCustomRoutes();

if (saveRouteBtn) {
  saveRouteBtn.addEventListener('click', () => {
    const snap = Array.from(network.turnouts.entries()).map(([id, t]) => [id, t.state]);
    const name = `Custom ${customRoutes.length + 1}`;
    if (customRoutes.length >= 3) customRoutes.shift();
    customRoutes.push({ name, turnouts: snap });
    persistCustomRoutes();
    renderCustomRoutes();
    showToast(`Saved ${name} (tap × or right-click to remove)`);
  });
}

// Picture-in-Picture (PiP) Cab Feed Toggle
const pipBtn = document.getElementById('btn-pip');
const pipLabel = document.getElementById('pip-label');
if (pipBtn) {
  pipBtn.addEventListener('click', () => {
    renderer.pipEnabled = !renderer.pipEnabled;
    pipBtn.classList.toggle('active', renderer.pipEnabled);
    if (pipLabel) pipLabel.classList.toggle('hidden', !renderer.pipEnabled);
    showToast(renderer.pipEnabled ? 'PiP Driver Cab Feed: ON' : 'PiP Driver Cab Feed: OFF');
  });
}

// Retro Station Departure Board
const depBoard = document.getElementById('departure-board');
const depRowsEl = document.getElementById('dep-rows');
const depBtn = document.getElementById('btn-departures');
const closeDepBtn = document.getElementById('btn-close-dep');
if (depBtn && depBoard) {
  depBtn.addEventListener('click', () => {
    const open = depBoard.classList.toggle('hidden') === false;
    depBtn.classList.toggle('active', open);
    if (open) {
      if (missionPanel) {
        missionPanel.classList.add('hidden');
        if (missionBtn) missionBtn.classList.remove('active');
      }
      if (timetablePanel) timetablePanel.classList.add('hidden');
      if (timetableBtn) timetableBtn.classList.toggle('active', timetable.active);
    }
  });
}
if (closeDepBtn && depBoard) {
  closeDepBtn.addEventListener('click', () => {
    depBoard.classList.add('hidden');
    if (depBtn) depBtn.classList.remove('active');
  });
}

const STATIONS_INFO = [
  { name: 'OAKWORTH MAIN', segs: ['o_station', 'i_station', 'p3_plat'], x: 600, y: 100 },
  { name: 'SOUTH CENTRAL (C3)', segs: ['c3_station'], x: 600, y: 552 },
  { name: 'NORTH PARKWAY (C4)', segs: ['c4_station'], x: 600, y: 14 },
  { name: 'SOUTHGATE (C5)', segs: ['c5_station'], x: 600, y: 620 }
];
let depTimer = 0;
function updateDepartureBoard(dt) {
  if (!depBoard || depBoard.classList.contains('hidden') || !depRowsEl) return;
  depTimer += dt;
  if (depTimer < 0.35) return;
  depTimer = 0;

  depRowsEl.textContent = '';

  // While a timetable is running the board shows real booked workings rather
  // than a nearest-train guess.
  if (timetable.active) {
    const rows = timetable.getUpcomingDepartures(7);
    if (!rows.length) {
      const row = document.createElement('div');
      row.className = 'dep-row';
      row.textContent = 'NO FURTHER DEPARTURES BOOKED';
      depRowsEl.appendChild(row);
      return;
    }
    for (const r of rows) {
      const row = document.createElement('div');
      row.className = `dep-row tt${r.cls ? ' ' + r.cls : ''}`;
      const top = document.createElement('div');
      top.className = 'dep-station';
      const sName = document.createElement('span');
      sName.textContent = `${r.time}  ${r.station}${r.platform ? ' ' + r.platform : ''}`;
      const sStat = document.createElement('span');
      sStat.textContent = r.status;
      top.appendChild(sName);
      top.appendChild(sStat);
      const bot = document.createElement('div');
      bot.className = 'dep-train';
      bot.textContent = `${r.headcode}  →  ${r.destination}`;
      row.appendChild(top);
      row.appendChild(bot);
      depRowsEl.appendChild(row);
    }
    return;
  }

  for (const st of STATIONS_INFO) {
    let bestTrain = null;
    let bestDist = Infinity;
    let atPlat = false;
    for (const tr of trainMgr.trains) {
      const lead = tr.vehicles[0];
      if (!lead) continue;
      if (st.segs.includes(lead.segId)) {
        bestTrain = tr;
        atPlat = true;
        break;
      }
      const d = Math.hypot(lead.x - st.x, lead.y - st.y);
      if (d < bestDist) {
        bestDist = d;
        bestTrain = tr;
      }
    }
    const row = document.createElement('div');
    row.className = 'dep-row';
    const top = document.createElement('div');
    top.className = 'dep-station';
    const sName = document.createElement('span');
    sName.textContent = st.name;
    const sStat = document.createElement('span');
    const mph = bestTrain ? Math.round(Math.abs(bestTrain.speed) * 1.15) : 0;
    sStat.textContent = atPlat ? (mph < 3 ? 'BOARDING' : 'PASSING') : (mph > 0 ? 'APPROACHING' : 'DUE');
    top.appendChild(sName);
    top.appendChild(sStat);

    const bot = document.createElement('div');
    bot.className = 'dep-train';
    bot.textContent = bestTrain ? `${bestTrain.name} (${mph} mph)` : 'NO SERVICE';
    row.appendChild(top);
    row.appendChild(bot);
    depRowsEl.appendChild(row);
  }
}

// Dispatch Challenges / Missions
const missionPanel = document.getElementById('mission-panel');
const missionBtn = document.getElementById('btn-missions');
const closeMissionBtn = document.getElementById('btn-close-mission');
if (missionBtn && missionPanel) {
  missionBtn.addEventListener('click', () => {
    const open = missionPanel.classList.toggle('hidden') === false;
    missionBtn.classList.toggle('active', open);
    if (open) {
      if (depBoard) {
        depBoard.classList.add('hidden');
        if (depBtn) depBtn.classList.remove('active');
      }
      if (timetablePanel) timetablePanel.classList.add('hidden');
      if (timetableBtn) timetableBtn.classList.toggle('active', timetable.active);
    }
  });
}
if (closeMissionBtn && missionPanel) {
  closeMissionBtn.addEventListener('click', () => {
    missionPanel.classList.add('hidden');
    if (missionBtn) missionBtn.classList.remove('active');
  });
}

const missionDone = { viaduct: false, shunt: false, turntable: false, mail: false };
const initialShunterLen = trainMgr.trains[1] ? trainMgr.trains[1].vehicles.length : 3;

// Dynamic Inglenook-Style Goods Yard Shunting Puzzle
const PUZZLE_TEMPLATES = [
  { targetSeg: 'yd_s3', targetLabel: 'Siding 3', minCount: 4, requireCoalLoaded: false, text: 'Couple extra yard stock to D3022 (4+ vehicles total) and spot on Siding 3.' },
  { targetSeg: 'yd_s1', targetLabel: 'Siding 1', minCount: 4, requireCoalLoaded: true,  text: 'Load coal wagons at the Coal Loader, assemble 4+ vehicles on D3022, and spot on Siding 1.' },
  { targetSeg: 'yd_s4', targetLabel: 'Siding 4', minCount: 4, requireCoalLoaded: false, text: 'Assemble 4+ vehicles onto D3022 and back them cleanly onto Siding 4.' }
];
let puzzleIdx = 0;
let puzzleDone = false;
const puzzleDescEl = document.getElementById('puzzle-desc');
const puzzleStatusEl = document.getElementById('ms-puzzle');
const newPuzzleBtn = document.getElementById('btn-new-puzzle');

function applyPuzzleUI() {
  const p = PUZZLE_TEMPLATES[puzzleIdx % PUZZLE_TEMPLATES.length];
  if (puzzleDescEl) puzzleDescEl.textContent = p.text;
  if (puzzleStatusEl) {
    puzzleStatusEl.textContent = puzzleDone ? 'COMPLETE ✓' : 'ACTIVE';
    puzzleStatusEl.classList.toggle('done', puzzleDone);
  }
}
applyPuzzleUI();

if (newPuzzleBtn) {
  newPuzzleBtn.addEventListener('click', () => {
    puzzleIdx = (puzzleIdx + 1) % PUZZLE_TEMPLATES.length;
    puzzleDone = false;
    applyPuzzleUI();
    showToast(`New Shunting Order: ${PUZZLE_TEMPLATES[puzzleIdx].targetLabel}`);
  });
}

function checkMissions() {
  if (!missionDone.viaduct) {
    const scot = trainMgr.trains[0];
    if (scot && scot.vehicles[0] && scot.vehicles[0].segId === 'via_bridge') {
      missionDone.viaduct = true;
      const el = document.getElementById('ms-viaduct');
      if (el) { el.textContent = 'COMPLETE ✓'; el.classList.add('done'); }
      showToast('Mission Complete: Viaduct Express Run!');
    }
  }
  if (!missionDone.shunt) {
    const shunter = trainMgr.trains[1];
    if (shunter && shunter.vehicles.length > initialShunterLen) {
      missionDone.shunt = true;
      const el = document.getElementById('ms-shunt');
      if (el) { el.textContent = 'COMPLETE ✓'; el.classList.add('done'); }
      showToast('Mission Complete: Goods Yard Marshalling!');
    }
  }
  if (!missionDone.turntable) {
    const tt = network.turntable;
    if (tt && tt.index === 3 && network.getTurntableAlignment().aligned) {
      const anyOnTT = trainMgr.trains.some(tr => tr.vehicles.some(v => v.segId === 'tt_bridge'));
      if (anyOnTT) {
        missionDone.turntable = true;
        const el = document.getElementById('ms-turntable');
        if (el) { el.textContent = 'COMPLETE ✓'; el.classList.add('done'); }
        showToast('Mission Complete: Depot 180° Turnaround!');
      }
    }
  }
  {
    const ma = trainMgr.mailApparatus;
    const mailEl = document.getElementById('ms-mail');
    if (ma && mailEl) {
      if (ma.delivered >= 1) {
        if (!missionDone.mail) {
          missionDone.mail = true;
          showToast('Mission Complete: Royal Mail Express!');
        }
        mailEl.textContent = `DONE (${ma.delivered} del.) ✓`;
        mailEl.classList.add('done');
      } else {
        mailEl.textContent = `ACTIVE (${ma.collected})`;
        mailEl.classList.remove('done');
      }
    }
  }
  if (!puzzleDone) {
    const p = PUZZLE_TEMPLATES[puzzleIdx % PUZZLE_TEMPLATES.length];
    const shunter = trainMgr.trains[1];
    if (shunter && !shunter.derailed && Math.abs(shunter.speed) < 1 && shunter.vehicles.length >= p.minCount) {
      const onTarget = shunter.vehicles.some(v => v.segId === p.targetSeg);
      const coalOk = !p.requireCoalLoaded || shunter.vehicles.some(v => v.kind === 'wagon_coal' && (v.coalLoad || 0) >= 0.9);
      if (onTarget && coalOk) {
        puzzleDone = true;
        applyPuzzleUI();
        showToast(`Shunting Order Complete: ${p.targetLabel}!`);
      }
    }
  }
}

// Gamepad / USB Controller Support
let gpCooldown = 0;
function pollGamepad(dt) {
  if (!navigator.getGamepads) return;
  const pads = navigator.getGamepads();
  const gp = pads && pads[0];
  if (!gp) return;
  gpCooldown = Math.max(0, gpCooldown - dt);

  const t = getSelectedTrain();
  if (!t || t.derailed) return;

  // Left stick Y or Triggers for throttle
  const stickY = gp.axes[1] || 0;
  if (Math.abs(stickY) > 0.18) {
    t.throttle = Math.max(0, Math.min(100, t.throttle - stickY * 55 * dt));
    if (t.throttle > 0 && t.dir === 0) t.dir = 1;
    syncControllerUI();
  }
  // A button (0): Whistle/Horn
  if (gp.buttons[0] && gp.buttons[0].pressed && gpCooldown <= 0) {
    document.getElementById('btn-horn').click();
    gpCooldown = 0.45;
  }
  // B button (1): Emergency Stop
  if (gp.buttons[1] && gp.buttons[1].pressed && gpCooldown <= 0) {
    document.getElementById('btn-stop-all').click();
    gpCooldown = 0.45;
  }
  // LB (4) / RB (5): Switch Locomotive
  if (gp.buttons[4] && gp.buttons[4].pressed && gpCooldown <= 0) {
    selectedTrainIdx = (selectedTrainIdx + trainMgr.trains.length - 1) % trainMgr.trains.length;
    renderer.selectedTrainIdx = selectedTrainIdx;
    syncControllerUI();
    gpCooldown = 0.3;
  } else if (gp.buttons[5] && gp.buttons[5].pressed && gpCooldown <= 0) {
    selectedTrainIdx = (selectedTrainIdx + 1) % trainMgr.trains.length;
    renderer.selectedTrainIdx = selectedTrainIdx;
    syncControllerUI();
    gpCooldown = 0.3;
  }
}

// Touch / Tablet Gestures (1-finger orbit & tap-to-pick, 2-finger pinch-zoom & pan)
let touchState = null;
canvas.addEventListener('touchstart', (e) => {
  e.preventDefault();
  tooltipEl.classList.add('hidden');
  if (e.touches.length === 1) {
    const t0 = e.touches[0];
    touchState = {
      mode: 'orbit',
      startX: t0.clientX,
      startY: t0.clientY,
      x: t0.clientX,
      y: t0.clientY,
      moved: false,
      hadMulti: false
    };
  } else if (e.touches.length >= 2) {
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    touchState = {
      mode: 'pinch',
      dist: Math.hypot(dx, dy),
      x: (e.touches[0].clientX + e.touches[1].clientX) * 0.5,
      y: (e.touches[0].clientY + e.touches[1].clientY) * 0.5,
      moved: true,
      hadMulti: true
    };
  }
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
  if (!touchState) return;
  e.preventDefault();

  if (touchState.mode === 'orbit' && e.touches.length === 1) {
    const t0 = e.touches[0];
    const dx = t0.clientX - touchState.x;
    const dy = t0.clientY - touchState.y;
    touchState.x = t0.clientX;
    touchState.y = t0.clientY;

    if (!touchState.moved && Math.hypot(t0.clientX - touchState.startX, t0.clientY - touchState.startY) > 8) {
      touchState.moved = true;
    }

    if (touchState.moved) {
      if (renderer.camState.mode === 'follow' || renderer.camState.mode === 'tour') {
        renderer.camState.mode = 'free';
        camBtns.forEach(b => b.classList.remove('active'));
      }
      renderer.camState.targetTheta -= dx * 0.007;
      renderer.camState.targetPhi = Math.max(0.08, Math.min(1.45, renderer.camState.targetPhi - dy * 0.007));
    }
  } else if (e.touches.length >= 2) {
    const midX = (e.touches[0].clientX + e.touches[1].clientX) * 0.5;
    const midY = (e.touches[0].clientY + e.touches[1].clientY) * 0.5;
    const nd = Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY
    );

    if (touchState.mode !== 'pinch') {
      touchState = { mode: 'pinch', dist: nd, x: midX, y: midY, moved: true, hadMulti: true };
      return;
    }

    if (renderer.camState.mode === 'follow' || renderer.camState.mode === 'tour') {
      renderer.camState.mode = 'free';
      camBtns.forEach(b => b.classList.remove('active'));
    }

    // Pinch-zoom
    if (touchState.dist > 5) {
      const ratio = touchState.dist / Math.max(5, nd);
      renderer.camState.targetDistance = Math.max(14, Math.min(150, renderer.camState.targetDistance * ratio));
    }
    touchState.dist = nd;

    // 2-finger pan
    const pdx = midX - touchState.x;
    const pdy = midY - touchState.y;
    touchState.x = midX;
    touchState.y = midY;
    const panScale = renderer.camState.distance * 0.0014;
    const th = renderer.camState.theta;
    const rx = Math.cos(th);
    const rz = -Math.sin(th);
    const fx = -Math.sin(th);
    const fz = -Math.cos(th);
    renderer.camState.targetLook.x -= (pdx * rx - pdy * fx) * panScale;
    renderer.camState.targetLook.z -= (pdx * rz - pdy * fz) * panScale;
  }
}, { passive: false });

canvas.addEventListener('touchend', (e) => {
  if (touchState && touchState.mode === 'orbit' && !touchState.moved && !touchState.hadMulti && e.touches.length === 0) {
    handleCanvasTap(touchState.startX, touchState.startY, { isTouch: true });
  }
  if (e.touches.length === 0) {
    touchState = null;
  } else if (touchState && touchState.hadMulti) {
    // Ignore remaining finger after a 2-finger gesture until all fingers lift
    touchState.mode = 'wait_release';
  }
});

canvas.addEventListener('touchcancel', () => {
  touchState = null;
});

// Driver's Cab HUD elements & Sim Timetable Clock
const cabHudEl = document.getElementById('cab-hud');
const cabLocoNameEl = document.getElementById('cab-loco-name');
const cabSpeedValEl = document.getElementById('cab-speed-val');
const cabSigBadgeEl = document.getElementById('cab-sig-badge');
const cabSteamRowEl = document.getElementById('cab-steam-row');
const cabCoalWaterEl = document.getElementById('cab-coal-water');
const cabRouteValEl = document.getElementById('cab-route-val');
const cabRouteRowEl = document.getElementById('cab-route-row');
const simClockEl = document.getElementById('sim-clock');
let simMinutes = 8 * 60; // Starts at 08:00
let uiRefreshTimer = 0;

// On narrow tablets / portrait screens, start with Signal Box collapsed so the 3D scene is unobstructed
if (window.innerWidth <= 900 && signalBoxPanel && minimapBtn) {
  signalBoxPanel.classList.remove('visible');
  minimapBtn.classList.remove('active');
}

// Resize & Main Loop
window.addEventListener('resize', () => renderer.resize());
window.addEventListener('orientationchange', refreshViewportSize);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', refreshViewportSize);
}
renderer.resize();
syncControllerUI();
syncAutoDriveBtn();

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (timetable.active) {
    simMinutes = timetable.clockMinutes % (24 * 60);
  } else {
    simMinutes = (simMinutes + dt * 2.5) % (24 * 60);
  }
  renderer.simMinutes = simMinutes;
  if (simClockEl) {
    const hh = String(Math.floor(simMinutes / 60)).padStart(2, '0');
    const mm = String(Math.floor(simMinutes % 60)).padStart(2, '0');
    simClockEl.textContent = `${hh}:${mm}`;
  }

  // Keyboard Camera Pan (Arrows) & Orbit (Q/E)
  if (heldKeys.size > 0) {
    const th = renderer.camState.theta;
    const panStep = dt * Math.max(18, renderer.camState.distance * 0.55);
    const rx = Math.cos(th);
    const rz = -Math.sin(th);
    const fx = -Math.sin(th);
    const fz = -Math.cos(th);
    let movedCam = false;
    if (heldKeys.has('ArrowUp')) {
      renderer.camState.targetLook.x += fx * panStep;
      renderer.camState.targetLook.z += fz * panStep;
      movedCam = true;
    }
    if (heldKeys.has('ArrowDown')) {
      renderer.camState.targetLook.x -= fx * panStep;
      renderer.camState.targetLook.z -= fz * panStep;
      movedCam = true;
    }
    if (heldKeys.has('ArrowLeft')) {
      renderer.camState.targetLook.x -= rx * panStep;
      renderer.camState.targetLook.z -= rz * panStep;
      movedCam = true;
    }
    if (heldKeys.has('ArrowRight')) {
      renderer.camState.targetLook.x += rx * panStep;
      renderer.camState.targetLook.z += rz * panStep;
      movedCam = true;
    }
    if (heldKeys.has('KeyQ')) {
      renderer.camState.targetTheta += dt * 1.35;
      movedCam = true;
    }
    if (heldKeys.has('KeyE')) {
      renderer.camState.targetTheta -= dt * 1.35;
      movedCam = true;
    }
    if (movedCam && (renderer.camState.mode === 'follow' || renderer.camState.mode === 'spotter')) {
      renderer.camState.mode = 'free';
      camBtns.forEach(b => b.classList.remove('active'));
    }
  }

  pollGamepad(dt);
  timetable.update(dt);
  router.update(dt);
  network.update(dt);
  trainMgr.update(dt, renderer.atmosphere);
  network.updateSignalsAndBlocks(trainMgr.trains, trainMgr.looseConsists);

  // 3D Spatial Audio distance attenuation & stereo pan relative to active camera
  const camPos = renderer.camera.position;
  const camRightX = Math.cos(renderer.camState.theta);
  const camRightZ = -Math.sin(renderer.camState.theta);
  const calcSpatial = (wx, wy, wz) => {
    const dx = wx - camPos.x;
    const dy = wy - camPos.y;
    const dz = wz - camPos.z;
    const dist = Math.hypot(dx, dy, dz);
    const gain = Math.max(0.28, Math.min(1.0, 42 / Math.max(18, dist)));
    const pan = Math.max(-0.8, Math.min(0.8, (dx * camRightX + dz * camRightZ) / Math.max(18, dist * 0.65)));
    return { gain, pan };
  };
  const selTr = getSelectedTrain();
  const selLoco = selTr && (selTr.vehicles.find(v => v.kind.startsWith('loco_')) || selTr.vehicles[0]);
  const selPt = selLoco ? to3D(selLoco.x, selLoco.y, selLoco.z) : { x: 0, y: 0, z: 0 };
  const spTrain = calcSpatial(selPt.x, selPt.y, selPt.z);
  const spCross = calcSpatial(59, 0.5, 0);
  audio.update(dt, trainMgr.trains, selectedTrainIdx, network, renderer.atmosphere, {
    trainGain: spTrain.gain,
    trainPan: spTrain.pan,
    crossingGain: spCross.gain,
    crossingPan: spCross.pan
  });

  renderer.updateCamera(dt);
  renderer.render(dt);
  updateDepartureBoard(dt);
  uiRefreshTimer += dt;
  if (uiRefreshTimer >= 0.35) {
    uiRefreshTimer = 0;
    refreshTimetablePanel();
    refreshSignallerPanel();
    syncTimetableControls();
  }
  checkMissions();

  const t = getSelectedTrain();
  const mph = Math.round(Math.abs(t.speed) * 1.15);
  scaleSpeedEl.textContent = `${mph} mph`;
  zoomReadoutEl.textContent = `${Math.round((114 / renderer.camState.distance) * 100)}%`;
  syncAutoDriveBtn();

  if (chudLocoEl) {
    chudLocoEl.textContent = t.name;
    chudDirEl.textContent = t.dir > 0 ? 'FWD' : (t.dir < 0 ? 'REV' : 'OFF');
    chudThrottleEl.textContent = `${Math.round(t.throttle)}%`;
    chudSpeedEl.textContent = `${mph} mph`;
  }

  // Update First-Person Driver's Cab HUD
  if (cabHudEl) {
    const inCab = renderer.camState.mode === 'cab';
    cabHudEl.classList.toggle('hidden', !inCab);
    if (inCab) {
      cabLocoNameEl.textContent = t.name;
      cabSpeedValEl.textContent = `${mph} MPH`;
      const nextSig = trainMgr.getNextSignalForTrain(t);
      cabSigBadgeEl.classList.remove('red', 'amber');
      if (!nextSig) {
        cabSigBadgeEl.textContent = 'CLEAR LINE';
      } else if (nextSig.sig.aspect === 'red') {
        cabSigBadgeEl.textContent = `${nextSig.sig.id} DANGER (RED)`;
        cabSigBadgeEl.classList.add('red');
      } else if (nextSig.sig.aspect === 'amber') {
        cabSigBadgeEl.textContent = `${nextSig.sig.id} CAUTION (AMBER)`;
        cabSigBadgeEl.classList.add('amber');
      } else {
        cabSigBadgeEl.textContent = `${nextSig.sig.id} CLEAR (GREEN)`;
      }
      if (cabRouteValEl) {
        let routeText = 'NONE';
        let routeCls = '';
        if (t.route) {
          const dest = TIMETABLE_STATIONS[Object.keys(TIMETABLE_STATIONS).find(k => TIMETABLE_STATIONS[k].seg === t.route.targetSeg)] || null;
          routeText = `${t.route.id} → ${dest ? dest.short : t.route.label}`;
          routeCls = 'clear';
        } else if (t.routeRequest) {
          routeText = `REQUEST: ${t.routeRequest.label}`;
          routeCls = 'amber';
        } else if (t.routeHold || t.destinationHold) {
          routeText = `HELD: ${t.holdReason || 'at signal'}`;
          routeCls = 'red';
        }
        cabRouteValEl.textContent = routeText;
        cabRouteValEl.classList.remove('clear', 'amber', 'red');
        if (routeCls) cabRouteValEl.classList.add(routeCls);
      }
      if (cabSteamRowEl && cabCoalWaterEl) {
        const isSteam = t.type === 'steam';
        cabSteamRowEl.style.display = isSteam ? 'flex' : 'none';
        if (isSteam) {
          cabCoalWaterEl.textContent = `${Math.round(t.coal ?? 100)}% / ${Math.round(t.water ?? 100)}%`;
        }
      }
    }
  }

  if (trainMgr.trains.some(tr => tr.derailed) && derailBanner.classList.contains('hidden')) {
    syncControllerUI();
  }

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);

// Stop any queued SpeechSynthesis announcements on navigation/reload
window.addEventListener('beforeunload', () => audio.clearPA());

// Register PWA Service Worker when hosted over HTTPS / localhost (GitHub Pages)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
