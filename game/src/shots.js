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
  // Golden Hour Grand Prix, ring 4 of 8: true chase view on final
  // approach to Aurora Prime — banking Swift centre-lower, golden ring
  // dead ahead on the flight path with the next rings receding, painted
  // runway with approach lights beyond it, harbor town and boats in the
  // foreground, green peak and sister islands on the horizon.
  api.startMission(7, 'swift', { airborne: true });
  const state = api.state;
  const prime = islandById('prime');
  const runway = runwaySpec(prime);
  const runwayFwd = { x: Math.sin(runway.heading), z: Math.cos(runway.heading) };
  const runwayRight = { x: Math.cos(runway.heading), z: -Math.sin(runway.heading) };
  // South of the island over the sea, offset LEFT of the centreline and
  // banking gently right to converge on the strip (landing direction 27).
  // Farther out and higher than the first v3 staging so the green hill
  // no longer fills the frame: sea, harbor town, peak and sister islands
  // share the horizon, and the painted strip runs clear of the fuselage,
  // under the golden ring, instead of hiding behind it.
  state.pos = {
    x: runway.cx + runwayFwd.x * 1020 - runwayRight.x * 185,
    y: 320,
    z: runway.cz + runwayFwd.z * 1020 - runwayRight.z * 185,
  };
  state.heading = runway.heading + Math.PI - 0.23;
  state.pitch = 0.01;
  state.roll = -0.34;
  state.speed = 112;
  state.throttle = 0.78;
  state.fuel = 78;
  state.hull = 100;
  state.gearDown = false;
  flyForward(state, api.weather, 0.4, { throttle: 0, pitch: 0.01, roll: -0.15 });
  state.heading = runway.heading + Math.PI - 0.23;
  state.roll = -0.34;
  state.pitch = 0.01;
  state.speed = 112;
  state.fuel = 78;
  state.verticalSpeed = -8;
  state.gForce = 1.2;
  const forward = { x: Math.sin(state.heading), z: Math.cos(state.heading) };
  state.rings = [];
  for (let i = 0; i < 8; i++) {
    const ahead = i - 3;
    if (ahead < 0) {
      const dist = -700 + i * 220;
      state.rings.push({
        x: state.pos.x + forward.x * dist,
        z: state.pos.z + forward.z * dist,
        y: 288, heading: state.heading, radius: 50, passed: true,
      });
    } else if (ahead === 0) {
      // The ring to thread: centre-ahead on the converging flight path,
      // hanging over the near end of the runway so the threshold,
      // centreline and edge lights run away beneath it.
      state.rings.push({
        x: state.pos.x + forward.x * 430,
        z: state.pos.z + forward.z * 430,
        y: state.pos.y - 92,
        heading: state.heading, radius: 50, passed: false,
      });
    } else {
      // Later rings recede down the same flight path, seen through and
      // beyond the ring being threaded.
      const dist = 430 + ahead * 700;
      state.rings.push({
        x: state.pos.x + forward.x * dist,
        z: state.pos.z + forward.z * dist,
        y: state.pos.y - 92 - ahead * 8,
        heading: state.heading, radius: 50, passed: false,
      });
    }
  }
  api.rebuildRings();
  state.message = 'RING 3/8 — CLEAN THREAD +150';
  api.setMode('fly');
  api.setCompactHud(true);
}

export function stageHudShot(api) {
  // Storm Front final approach to Stormrest: full instruments, terrain
  // warning, low fuel, gear and flaps down, next ring ahead-left of the
  // lit strip and cargo still aboard.
  api.startMission(6, 'ember', { airborne: true, missionPatch: { cargo: 3 } });
  const state = api.state;
  const stormrest = islandById('stormrest');
  const runway = runwaySpec(stormrest);
  const runwayFwd = { x: Math.sin(runway.heading), z: Math.cos(runway.heading) };
  const runwayRight = { x: Math.cos(runway.heading), z: -Math.sin(runway.heading) };
  state.pos = {
    x: runway.cx + runwayFwd.x * 980 - runwayRight.x * 170,
    y: 332,
    z: runway.cz + runwayFwd.z * 980 - runwayRight.z * 170,
  };
  state.heading = runway.heading + Math.PI + 0.12;
  state.pitch = -0.08;
  state.roll = -0.32;
  state.speed = 104;
  state.throttle = 0.66;
  state.fuel = 16;
  state.hull = 64;
  state.cargo = 2;
  state.cargoDelivered = 1;
  state.gearDown = true;
  state.flaps = true;
  flyForward(state, api.weather, 0.4, { throttle: 0, pitch: -0.04, roll: -0.14 });
  state.heading = runway.heading + Math.PI + 0.12;
  state.roll = -0.32;
  state.pitch = -0.08;
  state.speed = 104;
  state.fuel = 16;
  const forward = { x: Math.sin(state.heading), z: Math.cos(state.heading) };
  const lateral = { x: Math.cos(state.heading), z: -Math.sin(state.heading) };
  state.rings = [];
  for (let i = 0; i < 4; i++) {
    const ahead = i - 1;
    const dist = ahead < 0 ? -520 : 400 + ahead * 450;
    const sway = ahead <= 0 ? 0 : ahead * 130;
    state.rings.push({
      x: state.pos.x + forward.x * dist + lateral.x * sway,
      z: state.pos.z + forward.z * dist + lateral.z * sway,
      y: ahead === 0 ? state.pos.y - 78 : 322 + Math.max(0, ahead) * 28,
      heading: state.heading, radius: 48, passed: i < 1,
    });
  }
  api.rebuildRings();
  state.verticalSpeed = -21;
  state.gForce = 1.2;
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
