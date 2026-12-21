// The flight model: throttle, pitch, roll, stall, fuel, hull, cargo,
// ring threading and runway landings scored on speed and alignment.

import { FLIGHT } from './config.js';
import { terrainHeight, onRunway } from './world.js';

export function createFlightState(aircraft, mission, rings, start) {
  return {
    aircraft, mission, rings,
    pos: { x: start.x, y: start.y, z: start.z },
    heading: start.heading, pitch: 0, roll: 0,
    speed: FLIGHT.cruiseSpeed * (0.75 + aircraft.speed * 0.45),
    throttle: 0.72,
    fuel: FLIGHT.startFuel * (0.7 + aircraft.range * 0.55),
    hull: FLIGHT.startHull,
    cargo: mission.cargo, cargoDelivered: 0, crates: [],
    flaps: false, gearDown: true, stalled: false,
    phase: 'flying', elapsed: 0, landingScore: 0, message: '',
    warning: '', verticalSpeed: 0, gForce: 1, windPush: 0,
  };
}

export function headingDegrees(state) {
  return ((state.heading * 180 / Math.PI) % 360 + 360) % 360;
}

export function altitudeFeet(state) {
  return Math.max(0, Math.round(state.pos.y * 3.2));
}

export function speedKnots(state) {
  return Math.round(state.speed * 1.9);
}

function clamp(value, low, high) { return Math.max(low, Math.min(high, value)); }

export function stepFlight(state, input, dt, weather) {
  if (state.phase !== 'flying') { stepCrates(state, dt); return state; }
  const spec = state.aircraft;
  state.elapsed += dt;

  // Throttle and energy: climbing bleeds speed, diving buys it back.
  state.throttle = clamp(state.throttle + input.throttle * dt * 0.55, 0, 1);
  const maxSpeed = FLIGHT.maxSpeed * (0.72 + spec.speed * 0.5);
  const targetSpeed = FLIGHT.minSpeed + state.throttle * (maxSpeed - FLIGHT.minSpeed);
  state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 0.45);
  state.speed -= Math.sin(state.pitch) * dt * 34;
  state.speed = clamp(state.speed, 12, maxSpeed * 1.18);

  // Controls answer at every speed, but a slow wing answers lazily.
  const authority = clamp(state.speed / 90, 0.35, 1.25) * (0.7 + spec.agility * 0.6);
  state.roll += (input.roll * 1.15 * authority - state.roll * 1.6) * dt * 2.4;
  state.roll = clamp(state.roll, -1.25, 1.25);
  state.pitch += input.pitch * dt * 0.85 * authority;
  state.pitch = clamp(state.pitch, -0.72, 0.62);

  // Stall: below stall speed the nose drops and the sky stops holding you.
  const stallAt = FLIGHT.stallSpeed * (state.flaps ? 0.78 : 1);
  state.stalled = state.speed < stallAt;
  if (state.stalled) {
    state.pitch = Math.max(-0.55, state.pitch - dt * 0.9);
    state.roll += Math.sin(state.elapsed * 7) * dt * 0.35;
  }

  // Banked flight turns; pitch and speed make the climb.
  const turnRate = Math.sin(state.roll) * 0.62 * authority;
  state.heading += turnRate * dt;
  state.gForce = 1 + Math.abs(Math.sin(state.roll)) * 1.6;

  const wind = (weather ? weather.wind : 0) * 9;
  state.windPush = wind;
  const forwardX = Math.sin(state.heading), forwardZ = Math.cos(state.heading);
  const horizontal = Math.cos(state.pitch) * state.speed;
  let climb = Math.sin(state.pitch) * state.speed;
  if (state.stalled) climb -= FLIGHT.gravitySink;
  if (state.flaps) climb += 4;
  state.verticalSpeed = climb;
  state.pos.x += (forwardX * horizontal + wind) * dt;
  state.pos.z += (forwardZ * horizontal + wind * 0.4) * dt;
  state.pos.y += climb * dt;
  state.pos.y = Math.min(state.pos.y, FLIGHT.ceiling);

  // Fuel turns a sortie into decisions.
  state.fuel = Math.max(0, state.fuel - FLIGHT.fuelBurnPerSecond * (0.35 + state.throttle) * dt * 2.2);
  if (state.fuel <= 0) { state.throttle = 0; state.message = 'FUEL EMPTY — GLIDE TO A STRIP'; }

  checkRings(state);
  stepCrates(state, dt);
  checkGround(state);
  updateWarning(state);
  return state;
}

function checkRings(state) {
  const next = state.rings.find((ring) => !ring.passed);
  if (!next) return;
  const dist = Math.hypot(state.pos.x - next.x, state.pos.y - next.y, state.pos.z - next.z);
  if (dist < next.radius) {
    next.passed = true;
    state.message = `RING ${state.rings.filter((r) => r.passed).length}/${state.rings.length} — CLEAN THREAD +150`;
    state.justThreaded = true;
  }
}

export function dropCargo(state) {
  if (state.cargo <= 0 || state.phase !== 'flying') return false;
  state.cargo -= 1;
  state.crates.push({
    x: state.pos.x, y: state.pos.y - 3, z: state.pos.z,
    vx: Math.sin(state.heading) * state.speed * 0.85,
    vz: Math.cos(state.heading) * state.speed * 0.85,
    vy: -2, landed: false, scored: false,
  });
  state.message = 'CARGO AWAY';
  return true;
}

function stepCrates(state, dt) {
  for (const crate of state.crates) {
    if (crate.landed) continue;
    crate.vy -= 55 * dt;
    crate.vx *= (1 - dt * 0.55); crate.vz *= (1 - dt * 0.55);
    crate.x += crate.vx * dt; crate.z += crate.vz * dt; crate.y += crate.vy * dt;
    const ground = Math.max(0, terrainHeight(crate.x, crate.z));
    if (crate.y <= ground + 1.5) {
      crate.y = ground + 1.5; crate.landed = true;
      const target = state.cargoTarget;
      if (target && Math.hypot(crate.x - target.x, crate.z - target.z) < target.radius) {
        crate.scored = true;
        state.cargoDelivered += 1;
        state.message = `CARGO DELIVERED ${state.cargoDelivered}/${state.mission.cargo} +220`;
      } else {
        state.message = 'CRATE DOWN — OUTSIDE THE TARGET';
      }
    }
  }
}

function checkGround(state) {
  const ground = terrainHeight(state.pos.x, state.pos.z);
  const runway = onRunway(state.pos.x, state.pos.z);
  const floor = runway ? runway.height : Math.max(ground, 0);
  if (state.pos.y > floor + 4.5) return;
  const sink = -state.verticalSpeed;
  if (runway && state.gearDown && sink < 26 && state.speed < 118) {
    // Scored on touchdown speed, alignment with the strip and centreline.
    let align = Math.abs(((state.heading - runway.heading) % Math.PI + Math.PI) % Math.PI);
    align = Math.min(align, Math.PI - align);
    const speedScore = clamp(1 - Math.abs(state.speed - 62) / 70, 0, 1);
    const alignScore = clamp(1 - align / 0.5, 0, 1);
    const centreScore = clamp(1 - Math.abs(runway.across) / 23, 0, 1);
    const sinkScore = clamp(1 - sink / 26, 0, 1);
    state.landingScore = Math.round(600 * (speedScore * 0.35 + alignScore * 0.3 + centreScore * 0.2 + sinkScore * 0.15));
    state.pos.y = floor + 4.5;
    state.phase = 'landed';
    state.fuel = FLIGHT.startFuel;
    state.message = `TOUCHDOWN — LANDING SCORE ${state.landingScore}/600 · REFUELLED`;
  } else if (sink > 42 || state.speed > 150 || !state.gearDown) {
    state.phase = 'crashed';
    state.hull = Math.max(0, state.hull - 85);
    state.pos.y = floor + 3;
    state.message = runway ? 'HARD ARRIVAL — GEAR COLLAPSED' : 'TERRAIN STRIKE — AIRCRAFT DOWN';
  } else {
    // A survivable scrape: hull pays, pride pays more.
    state.hull = Math.max(0, state.hull - 18);
    state.pos.y = floor + 26;
    state.pitch = Math.max(state.pitch, 0.12);
    state.speed = Math.max(state.speed, 58);
    state.message = 'SCRAPED THE GROUND — HULL -18';
    if (state.hull <= 0) { state.phase = 'crashed'; state.message = 'HULL GONE — AIRCRAFT DOWN'; }
  }
}

function updateWarning(state) {
  const ground = Math.max(terrainHeight(state.pos.x, state.pos.z), 0);
  if (state.stalled) state.warning = 'STALL — NOSE DOWN, ADD POWER';
  else if (state.pos.y - ground < 90 && state.verticalSpeed < -14) state.warning = 'TERRAIN — PULL UP';
  else if (state.fuel < 18) state.warning = 'LOW FUEL — LAND AND REFUEL';
  else if (state.hull < 35) state.warning = 'HULL CRITICAL';
  else state.warning = '';
}

export function nextObjective(state) {
  const ring = state.rings.find((entry) => !entry.passed);
  if (ring) return { x: ring.x, y: ring.y, z: ring.z, label: 'RING', radius: ring.radius };
  if (state.cargoTarget && state.cargoDelivered < state.mission.cargo) {
    return { x: state.cargoTarget.x, y: state.cargoTarget.y + 30, z: state.cargoTarget.z, label: 'TARGET', radius: 30 };
  }
  return null;
}
