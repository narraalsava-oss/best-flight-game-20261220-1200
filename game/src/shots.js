// Staged screenshot states: each plays the real rules forward to a moment
// worth showing — cover ring thread, storm HUD, hangar, campaign map.
// Screenshots are real renders of this code, frozen for determinism.

import { stepFlight } from './flight-model.js';
import { islandById, runwaySpec } from './world.js';

export const SHOT_NAMES = ['cover', 'hud', 'hangar', 'campaign'];

function flyForward(state, weather, seconds, input) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) stepFlight(state, input, 1 / 60, weather);
}

export function stageCoverShot(api) {
  // Golden Hour Grand Prix, ring 4 of 8: banking hero inbound to Lantern
  // Shoal — painted runway diagonal below right, striped lighthouse and
  // harbor town on the island, Vesper snow peak on the left horizon,
  // golden rings receding ahead, clear of the sun.
  api.startMission(7, 'swift', { airborne: true });
  const state = api.state;
  state.pos = { x: 838, y: 432, z: 348 };
  state.heading = 1.2;
  state.pitch = 0.04;
  state.roll = -0.55;
  state.speed = 121;
  state.throttle = 0.82;
  state.fuel = 78;
  state.hull = 100;
  state.gearDown = false;
  flyForward(state, api.weather, 0.55, { throttle: 0, pitch: 0.05, roll: -0.24 });
  state.roll = -0.55;
  const forward = { x: Math.sin(state.heading), z: Math.cos(state.heading) };
  const lateral = { x: Math.cos(state.heading), z: -Math.sin(state.heading) };
  state.rings = [];
  for (let i = 0; i < 8; i++) {
    const ahead = i - 3;
    const dist = ahead < 0 ? -620 + i * 210 : 340 + ahead * 520;
    const sway = ahead <= 0 ? 0 : ahead * 95;
    state.rings.push({
      x: state.pos.x + forward.x * dist + lateral.x * sway,
      z: state.pos.z + forward.z * dist + lateral.z * sway,
      y: ahead === 0 ? state.pos.y + 30 : 456 + Math.max(0, ahead) * 24,
      heading: state.heading, radius: 48, passed: i < 3,
    });
  }
  api.rebuildRings();
  state.message = 'RING 3/8 — CLEAN THREAD +150';
  api.setMode('fly');
  api.setCompactHud(true);
}

export function stageHudShot(api) {
  // Storm Front over Stormrest: full instruments, terrain warning,
  // low fuel, next-ring marker and cargo still aboard.
  api.startMission(6, 'ember', { airborne: true, missionPatch: { cargo: 3 } });
  const state = api.state;
  const stormrest = islandById('stormrest');
  state.pos = { x: stormrest.x - 780, y: 318, z: stormrest.z + 620 };
  state.heading = 2.62;
  state.pitch = -0.1;
  state.roll = 0.34;
  state.speed = 104;
  state.throttle = 0.66;
  state.fuel = 16;
  state.hull = 64;
  state.cargo = 2;
  state.cargoDelivered = 1;
  state.gearDown = false;
  state.flaps = true;
  flyForward(state, api.weather, 0.4, { throttle: 0, pitch: -0.1, roll: 0.1 });
  const forward = { x: Math.sin(state.heading), z: Math.cos(state.heading) };
  state.rings = [];
  for (let i = 0; i < 4; i++) {
    const dist = i < 1 ? -460 : 450 + (i - 1) * 540;
    state.rings.push({
      x: state.pos.x + forward.x * dist + (i === 1 ? 0 : Math.sin(i * 1.7) * 180),
      z: state.pos.z + forward.z * dist,
      y: i === 1 ? state.pos.y + 22 : 330 + i * 46, heading: state.heading, radius: 48, passed: i < 1,
    });
  }
  api.rebuildRings();
  state.verticalSpeed = -21;
  state.warning = 'TERRAIN — PULL UP';
  state.message = 'GUSTING 38 KT — HOLD THE LINE';
  api.setMode('fly');
  api.setCompactHud(false);
}

export function stageHangarShot(api) {
  api.startMission(7, 'swift', { airborne: true });
  const prime = islandById('prime');
  const runway = runwaySpec(prime);
  // Parked at the far end of the apron, nose east, hero profile with
  // open island and sea behind — not against the terminal wall.
  api.parkOnRunway(runway, 1.07, 185, 58);
  api.setMode('hangar');
}

export function stageCampaignShot(api) {
  api.selectMission(7);
  api.setMode('campaign');
}

export function stageShot(name, api) {
  if (name === 'cover') stageCoverShot(api);
  else if (name === 'hud') stageHudShot(api);
  else if (name === 'hangar') stageHangarShot(api);
  else if (name === 'campaign') stageCampaignShot(api);
  else return false;
  return true;
}
