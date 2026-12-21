// SKYLANE — Aurora Archipelago. A real-3D chase-view flight game:
// 8 aircraft, 12 missions, 6 islands, 4 weathers, rings, cargo, landings.

import { AIRCRAFT, WEATHERS, CONTROLS_TEXT } from './config.js';
import { buildWorld, buildRingMeshes, buildCargoTarget } from './terrain.js';
import { buildAircraft, poseAircraft, buildCrateMesh } from './aircraft-model.js';
import { createFlightState, stepFlight, dropCargo } from './flight-model.js';
import { MISSIONS, missionById, scoreSortie, medalForScore } from './missions.js';
import { islandById, runwaySpec, ringCourse, terrainHeight } from './world.js';
import { buildHud, updateHud } from './hud.js';
import { renderHangar } from './render-hangar.js';
import { renderCampaign } from './render-campaign.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { makeRandom } from './random.js';

const THREE = window.THREE;
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');

const progress = {
  credits: 2650, rank: 'SKY CAPTAIN', medals: 'GOLD×2 · SILVER×3',
  sorties: 9, owned: ['kestrel', 'petrel', 'mule', 'swift'],
  completed: [1, 2, 3, 4],
};

const app = {
  mode: 'campaign', paused: false, help: false, compactHud: false,
  selectedMissionId: 1, selectedAircraftId: 'kestrel',
  weather: WEATHERS[0], state: null, cockpit: false,
  elapsed: 0, warningBeepAt: 0, scored: false,
};

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.getElementById('scene').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.5, 20000);
const hemi = new THREE.HemisphereLight(0xbfe0ff, 0x8a6a4a, 0.75);
const sunLight = new THREE.DirectionalLight(0xffd9a0, 1.55);
sunLight.position.set(5600, 1500, -4300);
// Soft sky fill from the opposite quarter so the chase camera never sees
// a black silhouette side of the aircraft at golden hour.
const fillLight = new THREE.DirectionalLight(0xa8cdea, 0.5);
fillLight.position.set(-4200, 3200, 4600);
scene.add(hemi, sunLight, fillLight);

// Blob shadow: grounds the aircraft on the apron and over the terrain.
const planeShadow = new THREE.Mesh(
  new THREE.CircleGeometry(9, 24),
  new THREE.MeshBasicMaterial({ color: 0x06121c, transparent: true, opacity: 0.32, depthWrite: false }),
);
planeShadow.rotation.x = -Math.PI / 2;
planeShadow.renderOrder = 2;
scene.add(planeShadow);

const hudRoot = document.getElementById('hud-root');
const hud = buildHud(hudRoot);
const hangarRoot = document.getElementById('hangar-root');
const campaignCanvas = document.getElementById('campaign-canvas');
const overlayRoot = document.getElementById('overlay-root');
const audio = createAudio();

let worldAnimated = null;
let planeMesh = null;
let ringGroup = null;
let ringMeshes = [];
let targetMesh = null;
let crateMeshes = [];
let rain = null;

function setWeather(weatherId) {
  const weather = WEATHERS.find((entry) => entry.id === weatherId) || WEATHERS[0];
  if (app.weather === weather && worldAnimated) return;
  app.weather = weather;
  // Rebuild the world in the new light; the archipelago itself never moves.
  for (let i = scene.children.length - 1; i >= 0; i--) {
    const child = scene.children[i];
    if (child !== hemi && child !== sunLight && child !== fillLight
      && child !== planeMesh && child !== planeShadow) scene.remove(child);
  }
  ringGroup = null; targetMesh = null; crateMeshes = [];
  worldAnimated = buildWorld(scene, weather, seed);
  hemi.color.setHex(weather.hemiSky);
  hemi.groundColor.setHex(weather.hemiGround);
  hemi.intensity = weather.hemiI;
  sunLight.color.setHex(weather.sun);
  sunLight.intensity = weather.sunI;
  renderer.toneMappingExposure = weather.exposure;
  buildRain(weather);
  if (app.state) rebuildRings();
}

function buildRain(weather) {
  rain = null;
  if (weather.id !== 'storm') return;
  const random = makeRandom(seed * 77);
  const count = 900;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (random() - 0.5) * 700;
    positions[i * 3 + 1] = random() * 380;
    positions[i * 3 + 2] = (random() - 0.5) * 700;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  rain = new THREE.Points(geometry, new THREE.PointsMaterial({
    color: 0xcfe4ee, size: 2.6, transparent: true, opacity: 0.65,
  }));
  scene.add(rain);
}

function rebuildRings() {
  if (ringGroup) scene.remove(ringGroup);
  if (targetMesh) scene.remove(targetMesh);
  const built = buildRingMeshes(app.state.rings);
  ringGroup = built.group;
  ringMeshes = built.meshes;
  scene.add(ringGroup);
  if (app.state.cargoTarget && app.state.mission.cargo > 0) {
    targetMesh = buildCargoTarget(app.state.cargoTarget);
    scene.add(targetMesh);
  }
  refreshRingColors();
}

function refreshRingColors() {
  const nextIndex = app.state.rings.findIndex((ring) => !ring.passed);
  ringMeshes.forEach((mesh, index) => {
    const ring = app.state.rings[index];
    mesh.torus.material.color.setHex(ring.passed ? 0x2ee66b : index === nextIndex ? 0xffc93c : 0xffdf8a);
    mesh.torus.material.opacity = ring.passed ? 0.35 : index === nextIndex ? 1 : 0.55;
    mesh.inner.visible = !ring.passed;
  });
}

function swapAircraftMesh(spec) {
  if (planeMesh) scene.remove(planeMesh);
  planeMesh = buildAircraft(spec);
  scene.add(planeMesh);
}

function startMission(missionId, aircraftId, options = {}) {
  const mission = { ...missionById(missionId), ...(options.missionPatch || {}) };
  const spec = AIRCRAFT.find((entry) => entry.id === aircraftId) || AIRCRAFT[0];
  app.selectedMissionId = missionId;
  app.selectedAircraftId = aircraftId;
  app.scored = false;
  setWeather(mission.weather);
  swapAircraftMesh(spec);
  const from = islandById(mission.from);
  const to = islandById(mission.to);
  const rings = mission.rings > 0 ? ringCourse(mission.from, mission.to, mission.rings, seed + mission.id) : [];
  const runway = from.runway ? runwaySpec(from) : null;
  const start = runway
    ? { x: runway.cx - Math.sin(runway.heading) * 900, y: 300, z: runway.cz - Math.cos(runway.heading) * 900, heading: runway.heading }
    : { x: from.x, y: 380, z: from.z, heading: Math.atan2(to.x - from.x, to.z - from.z) };
  app.state = createFlightState(spec, mission, rings, start);
  const targetGround = Math.max(terrainHeight(to.x + to.radius * 0.2, to.z - to.radius * 0.1, seed), 4);
  app.state.cargoTarget = {
    x: to.x + to.radius * 0.2, z: to.z - to.radius * 0.1,
    y: targetGround, radius: 130,
  };
  crateMeshes = [];
  rebuildRings();
  app.state.message = `${mission.name.toUpperCase()} — ${mission.brief.split('.')[0].toUpperCase()}`;
  setMode('fly');
}

function parkOnRunway(runway, headingOffset, along = -60, across = 0) {
  const state = app.state;
  state.pos = {
    x: runway.cx + Math.sin(runway.heading) * along + Math.cos(runway.heading) * across,
    y: runway.height + 3.7,
    z: runway.cz + Math.cos(runway.heading) * along - Math.sin(runway.heading) * across,
  };
  state.heading = runway.heading + headingOffset;
  state.pitch = 0; state.roll = 0; state.speed = 0; state.throttle = 0;
  state.gearDown = true;
  app.parkedRunway = runway;
}

function setMode(mode) {
  app.mode = mode;
  app.paused = false;
  hudRoot.style.display = mode === 'fly' ? 'block' : 'none';
  hangarRoot.style.display = mode === 'hangar' ? 'block' : 'none';
  campaignCanvas.style.display = mode === 'campaign' ? 'block' : 'none';
  overlayRoot.innerHTML = '';
  if (mode === 'hangar') {
    renderHangar(hangarRoot, progress, app.previewAircraftId || app.selectedAircraftId, (aircraftId) => {
      audio.unlock(); audio.uiClick();
      const spec = AIRCRAFT.find((entry) => entry.id === aircraftId);
      if (!progress.owned.includes(aircraftId) && progress.credits >= spec.cost) {
        progress.credits -= spec.cost;
        progress.owned.push(aircraftId);
      }
      app.previewAircraftId = aircraftId;
      if (progress.owned.includes(aircraftId)) app.selectedAircraftId = aircraftId;
      swapAircraftMesh(spec);
      setMode('hangar');
    });
  }
  if (mode === 'campaign') {
    campaignCanvas.width = window.innerWidth;
    campaignCanvas.height = window.innerHeight;
    renderCampaign(campaignCanvas, progress, app.selectedMissionId);
  }
}

function showOverlay(html) {
  overlayRoot.innerHTML = `<div class="overlay-card">${html}</div>`;
}

function showHelp() {
  const rows = CONTROLS_TEXT.map(([key, action]) => `<tr><td>${key}</td><td>${action}</td></tr>`).join('');
  showOverlay(`<h1>SKYLANE — HOW TO FLY</h1>
    <p>Thread golden rings, drop cargo, land gently. Watch fuel, hull and the stall.</p>
    <table>${rows}</table>
    <p class="overlay-foot">Press ? or P to return to the sky.</p>`);
}

function showSortieResult() {
  const state = app.state;
  const score = scoreSortie(state);
  const medal = medalForScore(score.total);
  if (!app.scored && state.phase === 'landed') {
    app.scored = true;
    progress.credits += score.credits;
    progress.sorties += 1;
    if (!progress.completed.includes(state.mission.id)) progress.completed.push(state.mission.id);
  }
  showOverlay(`<h1>${state.phase === 'landed' ? 'SORTIE COMPLETE' : 'AIRCRAFT DOWN'}</h1>
    <p>${state.mission.name} · ${state.aircraft.name}</p>
    <table>
      <tr><td>Golden rings</td><td>${score.ringPoints}</td></tr>
      <tr><td>Cargo delivered</td><td>${score.cargoPoints}</td></tr>
      <tr><td>Landing</td><td>${score.landingPoints} / 600</td></tr>
      <tr><td>Hull bonus</td><td>${score.hullBonus}</td></tr>
      <tr><td>Time bonus</td><td>${score.timeBonus}</td></tr>
      <tr class="total"><td>TOTAL · MEDAL ${medal}</td><td>${score.total}</td></tr>
      <tr><td>Credits earned</td><td>★ ${score.credits}</td></tr>
    </table>
    <p class="overlay-foot">ENTER — campaign map · R — fly it again · H — hangar</p>`);
}

const input = createInput((action) => {
  audio.unlock();
  if (shotName) return;
  if (action === 'cargo' && app.mode === 'fly' && dropCargo(app.state)) audio.cargoThunk();
  else if (action === 'flaps' && app.mode === 'fly') {
    app.state.flaps = !app.state.flaps;
    app.state.message = app.state.flaps ? 'FLAPS DOWN — SLOWER, MORE LIFT' : 'FLAPS UP';
  } else if (action === 'gear' && app.mode === 'fly') {
    app.state.gearDown = !app.state.gearDown;
    app.state.message = app.state.gearDown ? 'GEAR DOWN ▽▽▽' : 'GEAR UP — CLEANER, FASTER';
  } else if (action === 'camera') app.cockpit = !app.cockpit;
  else if (action === 'hangar') {
    if (!app.state) startMission(app.selectedMissionId, app.selectedAircraftId);
    const prime = islandById('prime');
    if (prime.runway) parkOnRunway(runwaySpec(prime), 1.07, 185, 58);
    setWeather('golden');
    setMode('hangar');
  } else if (action === 'campaign') setMode('campaign');
  else if (action === 'pause') {
    if (app.help) { app.help = false; overlayRoot.innerHTML = ''; }
    else if (app.mode === 'fly') {
      app.paused = !app.paused;
      if (app.paused) showOverlay('<h1>PAUSED</h1><p>The archipelago waits.</p><p class="overlay-foot">P — resume · M — campaign · H — hangar</p>');
      else overlayRoot.innerHTML = '';
    }
  } else if (action === 'help') {
    app.help = !app.help;
    if (app.help) showHelp(); else overlayRoot.innerHTML = '';
  } else if (action === 'mute') {
    app.state && (app.state.message = audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON');
  } else if (action === 'restart') {
    startMission(app.selectedMissionId, app.selectedAircraftId);
  } else if (action === 'confirm') {
    if (app.mode === 'campaign' || app.mode === 'hangar') {
      startMission(app.selectedMissionId, app.selectedAircraftId);
    } else if (app.mode === 'fly' && app.state.phase !== 'flying') setMode('campaign');
  }
});

campaignCanvas.addEventListener('click', (event) => {
  audio.unlock(); audio.uiClick();
  const rect = campaignCanvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (campaignCanvas.width / rect.width);
  const y = (event.clientY - rect.top) * (campaignCanvas.height / rect.height);
  if (x > 904 && y > window.innerHeight - 140) {
    startMission(app.selectedMissionId, app.selectedAircraftId);
    return;
  }
  let best = null, bestDist = 46;
  for (const mission of MISSIONS) {
    if (!mission._node) continue;
    const dist = Math.hypot(mission._node.x - x, mission._node.y - y);
    if (dist < bestDist) { bestDist = dist; best = mission; }
  }
  if (best) {
    app.selectedMissionId = best.id;
    renderCampaign(campaignCanvas, progress, app.selectedMissionId);
  }
});

function updateCamera(dt) {
  const state = app.state;
  if (!state) return;
  const forward = new THREE.Vector3(Math.sin(state.heading), 0, Math.cos(state.heading));
  if (app.mode === 'hangar') {
    // Hero three-quarter side profile on the apron: camera low and to the
    // rear quarter, aircraft whole in the upper right, airfield behind.
    const target = new THREE.Vector3(state.pos.x, state.pos.y + 1.6, state.pos.z);
    const camAngle = state.heading - 2.12;
    const desired = new THREE.Vector3(
      target.x + Math.sin(camAngle) * 30,
      target.y + 3.1,
      target.z + Math.cos(camAngle) * 30,
    );
    camera.position.copy(desired);
    const viewDir = target.clone().sub(desired).normalize();
    const right = new THREE.Vector3().crossVectors(viewDir, new THREE.Vector3(0, 1, 0)).normalize();
    camera.lookAt(target.clone().add(right.multiplyScalar(-11.5)).add(new THREE.Vector3(0, -1.2, 0)));
    return;
  }
  if (app.cockpit) {
    camera.position.set(
      state.pos.x + forward.x * 3.4,
      state.pos.y + 2.1,
      state.pos.z + forward.z * 3.4,
    );
    camera.lookAt(
      state.pos.x + forward.x * 220,
      state.pos.y + Math.sin(state.pitch) * 220,
      state.pos.z + forward.z * 220,
    );
    camera.rotation.z += -state.roll * 0.7;
    return;
  }
  // True chase view: directly behind and above the aircraft with only a
  // slight port offset, looking down the flight path. The banking plane
  // sits centre-lower, whole in frame; the ring, runway and terrain it
  // is flying toward fill the frame ahead — never a side profile.
  // Compact-HUD (cover) framing sits a little farther back and lower,
  // offset to the side, and aims slightly right of the nose so the
  // aircraft rests lower-left, smaller, with the ring and the runway
  // strip clear of its fuselage in the centre of the frame.
  const back = app.compactHud ? 43 : 32;
  const side = app.compactHud ? -8 : -5.5;
  const localRight = new THREE.Vector3(Math.cos(state.heading), 0, -Math.sin(state.heading));
  const desired = new THREE.Vector3(
    state.pos.x - forward.x * back + localRight.x * side,
    state.pos.y + (app.compactHud ? 10 : 11.5) - Math.sin(state.pitch) * 10,
    state.pos.z - forward.z * back + localRight.z * side,
  );
  if (shotName || dt === 0) camera.position.copy(desired);
  else camera.position.lerp(desired, Math.min(1, dt * 4.5));
  // localRight points to screen left, so a negative look offset aims the
  // camera to screen right of the aircraft.
  const lookSide = app.compactHud ? -16 : 0;
  const lookAhead = app.compactHud ? 105 : 95;
  camera.lookAt(
    state.pos.x + forward.x * lookAhead + localRight.x * lookSide,
    state.pos.y - (app.compactHud ? 4 : 15) + Math.sin(state.pitch) * 60,
    state.pos.z + forward.z * lookAhead + localRight.z * lookSide,
  );
  camera.rotation.z += -state.roll * 0.18;
}

function syncCrates() {
  const state = app.state;
  while (crateMeshes.length < state.crates.length) {
    const mesh = buildCrateMesh();
    scene.add(mesh);
    crateMeshes.push(mesh);
  }
  state.crates.forEach((crate, index) => {
    crateMeshes[index].position.set(crate.x, crate.y, crate.z);
    crateMeshes[index].rotation.y = index * 1.3;
  });
}

let lastTime = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const frozen = !!shotName;
  if (!frozen) app.elapsed += dt;
  const state = app.state;

  if (app.mode === 'fly' && state && !app.paused && !frozen) {
    const before = state.phase;
    stepFlight(state, input.poll(), dt, app.weather);
    if (state.justThreaded) {
      state.justThreaded = false;
      audio.ringChime();
      refreshRingColors();
    }
    if (state.warning && now - app.warningBeepAt > 1400) {
      app.warningBeepAt = now;
      audio.warningBeep();
    }
    if (before === 'flying' && state.phase !== 'flying') {
      if (state.phase === 'landed') audio.touchdown(); else audio.crash();
      showSortieResult();
    }
    audio.setEngine(state.throttle, state.speed, state.phase === 'flying');
  }

  if (state && planeMesh) {
    poseAircraft(planeMesh, state, frozen ? 2.4 : app.elapsed);
    planeMesh.visible = !(app.cockpit && app.mode === 'fly');
    const groundY = Math.max(terrainHeight(state.pos.x, state.pos.z, seed), 0);
    const heightAbove = Math.max(0, state.pos.y - groundY);
    planeShadow.position.set(state.pos.x, groundY + 2.3, state.pos.z);
    planeShadow.scale.setScalar(1 + Math.min(2.2, heightAbove / 160));
    planeShadow.material.opacity = Math.max(0.05, 0.34 - heightAbove / 1400);
    planeShadow.visible = planeMesh.visible && app.mode !== 'campaign';
    syncCrates();
  }
  if (worldAnimated) {
    for (const beam of worldAnimated.beams) {
      if (beam.parent) beam.parent.rotation.y = frozen ? 0.7 : app.elapsed * 0.25;
    }
    if (worldAnimated.clouds && !frozen) {
      worldAnimated.clouds.position.x = Math.sin(app.elapsed * 0.01) * 120;
    }
  }
  if (rain && state) {
    rain.position.set(state.pos.x, state.pos.y - 60, state.pos.z);
    if (!frozen) rain.position.y -= (app.elapsed * 240) % 380;
  }
  updateCamera(frozen ? 0 : dt);
  if (app.mode === 'fly' && state) updateHud(hud, state, camera, app.compactHud);
  renderer.render(scene, camera);
  if (!window.__ready) window.__ready = true;
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (app.mode === 'campaign') setMode('campaign');
});

// Boot: campaign map for players, staged moment for screenshots.
setWeather('golden');
swapAircraftMesh(AIRCRAFT[0]);
startMission(1, 'kestrel');
app.selectedMissionId = 1;
app.selectedAircraftId = 'kestrel';
setMode('campaign');

if (shotName) {
  const api = {
    get state() { return app.state; },
    get weather() { return app.weather; },
    startMission,
    rebuildRings,
    parkOnRunway,
    setMode,
    setCompactHud(value) { app.compactHud = value; },
    selectMission(id) { app.selectedMissionId = id; },
  };
  stageShot(shotName, api);
  // One deterministic settle frame so HUD markers project correctly.
  updateCamera(0);
  if (app.mode === 'fly') updateHud(hud, app.state, camera, app.compactHud);
}
window.__skylane = app;
requestAnimationFrame(frame);
