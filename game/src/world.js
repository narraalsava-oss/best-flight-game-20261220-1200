// The archipelago as pure maths: one height function grows the mesh,
// lands the aircraft and crashes it, so what you see is what you hit.

import { ISLANDS } from './config.js';
import { fractalNoise } from './random.js';

export const SEA_LEVEL = 0;

export function islandById(id) {
  return ISLANDS.find((island) => island.id === id) || ISLANDS[0];
}

// Runway strip in island-local space: centre offset, length, width, flat height.
export function runwaySpec(island) {
  return {
    cx: island.x + island.radius * 0.08,
    cz: island.z + island.radius * 0.34,
    length: 620, width: 46, height: 14,
    heading: island.runwayHeading,
  };
}

function runwayLocal(island, x, z) {
  const spec = runwaySpec(island);
  const dx = x - spec.cx, dz = z - spec.cz;
  const sin = Math.sin(spec.heading), cos = Math.cos(spec.heading);
  return { along: dx * sin + dz * cos, across: dx * cos - dz * sin, spec };
}

export function onRunway(x, z) {
  for (const island of ISLANDS) {
    if (!island.runway) continue;
    const local = runwayLocal(island, x, z);
    if (Math.abs(local.along) < local.spec.length / 2 && Math.abs(local.across) < local.spec.width / 2) {
      return { island, heading: local.spec.heading, height: local.spec.height, across: local.across, along: local.along };
    }
  }
  return null;
}

function islandHeight(island, x, z, seed) {
  const dx = x - island.x, dz = z - island.z;
  const dist = Math.hypot(dx, dz);
  const t = dist / island.radius;
  if (t > 1.25) return -30;
  // Coast falls into the sea; the middle rises to the island's peak.
  const dome = Math.max(0, 1 - t * t);
  const ridge = fractalNoise(x * 0.0016 + seed, z * 0.0016, seed + island.radius);
  let height = Math.pow(dome, 1.35) * island.peak * (0.62 + ridge * 0.62) - 16;
  if (island.kind === 'atoll') {
    // A ring of low sand around a lagoon.
    const ring = Math.exp(-Math.pow((t - 0.78) * 4.2, 2));
    height = ring * 46 + dome * 8 - 12;
  }
  if (island.kind === 'volcano') {
    const crater = Math.exp(-Math.pow(t * 3.4, 2));
    height -= crater * island.peak * 0.34;
  }
  if (island.kind === 'cliff') {
    height = Math.pow(dome, 0.8) * island.peak * (0.7 + ridge * 0.45) - 14;
  }
  return height;
}

export function terrainHeight(x, z, seed = 7) {
  let height = -26;
  for (const island of ISLANDS) {
    height = Math.max(height, islandHeight(island, x, z, seed));
  }
  // Flatten a shelf where each runway sits so landings are honest.
  for (const island of ISLANDS) {
    if (!island.runway) continue;
    const local = runwayLocal(island, x, z);
    const alongT = Math.abs(local.along) / (local.spec.length / 2 + 130);
    const acrossT = Math.abs(local.across) / (local.spec.width / 2 + 120);
    const blend = Math.max(alongT, acrossT);
    if (blend < 1) {
      const k = Math.min(1, Math.max(0, (1 - blend) * 2.2));
      height = height * (1 - k) + local.spec.height * k;
    }
  }
  return height;
}

export function nearestIsland(x, z) {
  let best = ISLANDS[0], bestDist = Infinity;
  for (const island of ISLANDS) {
    const dist = Math.hypot(x - island.x, z - island.z);
    if (dist < bestDist) { bestDist = dist; best = island; }
  }
  return { island: best, distance: bestDist };
}

// Golden ring course: a seeded loop of gates between two islands.
export function ringCourse(fromId, toId, count, seed) {
  const from = islandById(fromId), to = islandById(toId);
  const rings = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 1) / (count + 1);
    const sway = Math.sin(t * Math.PI * 2.2 + seed) * 420;
    const dx = to.x - from.x, dz = to.z - from.z;
    const len = Math.hypot(dx, dz) || 1;
    rings.push({
      x: from.x + dx * t + (-dz / len) * sway,
      z: from.z + dz * t + (dx / len) * sway,
      y: 300 + Math.sin(t * Math.PI * 3 + seed * 2) * 130 + t * 60,
      heading: Math.atan2(dx, dz),
      radius: 46,
      passed: false,
    });
  }
  return rings;
}

export function compassName(headingDegrees) {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round(((headingDegrees % 360) + 360) % 360 / 45) % 8];
}
