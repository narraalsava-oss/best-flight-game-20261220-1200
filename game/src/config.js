// SKYLANE — Aurora Archipelago: every tuning number and catalogue in one place.
// 8 aircraft, 12 missions, 6 islands, 4 weathers — bounded counts, all visible in frame.

export const GAME_TITLE = 'SKYLANE';
export const GAME_SUBTITLE = 'Aurora Archipelago';

export const FLIGHT = {
  minSpeed: 34,          // units/s, below this the wing stalls
  stallSpeed: 42,
  maxSpeed: 168,
  cruiseSpeed: 96,
  gravitySink: 26,
  fuelBurnPerSecond: 0.55,
  startFuel: 100,
  startHull: 100,
  worldRadius: 5200,
  ceiling: 1150,
};

export const WEATHERS = [
  { id: 'golden', name: 'Golden Hour', icon: '☀', wind: 0.0, fog: 0.000038,
    skyTop: 0x1c4d8a, skyMid: 0x5f9fd0, skyLow: 0xff8f3f, sun: 0xffd9a0, sunI: 1.85,
    hemiSky: 0xbfe0f7, hemiGround: 0x8a6238, hemiI: 0.72, sea: 0x0e6a86, exposure: 1.12 },
  { id: 'dusk', name: 'Violet Dusk', icon: '◐', wind: 0.35, fog: 0.000085,
    skyTop: 0x27335f, skyMid: 0x6d5a8f, skyLow: 0xff9e6b, sun: 0xffa26b, sunI: 1.15,
    hemiSky: 0x9d9fd0, hemiGround: 0x4a3a3a, hemiI: 0.6, sea: 0x0f4a63, exposure: 1.05 },
  { id: 'storm', name: 'Storm Front', icon: '⛈', wind: 1.0, fog: 0.00016,
    skyTop: 0x2b3440, skyMid: 0x4d5a66, skyLow: 0x8fa0a8, sun: 0xcfe0e8, sunI: 0.75,
    hemiSky: 0x8fa5b5, hemiGround: 0x33413a, hemiI: 0.55, sea: 0x0d4258, exposure: 0.98 },
  { id: 'aurora', name: 'Aurora Night', icon: '✦', wind: 0.15, fog: 0.00007,
    skyTop: 0x07122e, skyMid: 0x123a5e, skyLow: 0x2e7d6b, sun: 0xbfe8ff, sunI: 0.55,
    hemiSky: 0x5e8fc0, hemiGround: 0x1d2c33, hemiI: 0.5, sea: 0x0a3550, exposure: 1.0 },
];

export const AIRCRAFT = [
  { id: 'kestrel', name: 'Kestrel K-1', role: 'Trainer', cost: 0, speed: 0.55, agility: 0.7, cargo: 0.3, range: 0.6,
    body: 0xf2f0e6, accent: 0xd94f30, wing: 0xf2f0e6, span: 13.5, kind: 'prop' },
  { id: 'petrel', name: 'Petrel P-4', role: 'Seaplane', cost: 400, speed: 0.5, agility: 0.62, cargo: 0.55, range: 0.8,
    body: 0xe8f0ee, accent: 0x1f7a8c, wing: 0xdfe9e4, span: 15, kind: 'float' },
  { id: 'mule', name: 'Mule M-9', role: 'Cargo Hauler', cost: 900, speed: 0.45, agility: 0.45, cargo: 1.0, range: 0.75,
    body: 0xd8d3c3, accent: 0x7a5c2e, wing: 0xcfc8b2, span: 17.5, kind: 'twin' },
  { id: 'swift', name: 'Swift S-2', role: 'Ring Racer', cost: 1500, speed: 0.85, agility: 0.95, cargo: 0.15, range: 0.45,
    body: 0xf6ecd8, accent: 0xe8641e, wing: 0x177e89, span: 13, kind: 'prop' },
  { id: 'albatross', name: 'Albatross A-7', role: 'Long Range', cost: 2200, speed: 0.65, agility: 0.55, cargo: 0.7, range: 1.0,
    body: 0xf4f6f8, accent: 0x2e5f9e, wing: 0xe9eef2, span: 19, kind: 'twin' },
  { id: 'ember', name: 'Ember E-5', role: 'Storm Runner', cost: 3200, speed: 0.75, agility: 0.8, cargo: 0.4, range: 0.7,
    body: 0xc7432a, accent: 0xffb03a, wing: 0xe8dcc4, span: 13.5, kind: 'prop' },
  { id: 'viper', name: 'Viper V-8', role: 'Jet Courier', cost: 4800, speed: 1.0, agility: 0.85, cargo: 0.35, range: 0.65,
    body: 0xc9d2d9, accent: 0x1d4ed8, wing: 0xb9c4cd, span: 11.5, kind: 'jet' },
  { id: 'aurora', name: 'Aurora X-1', role: 'Aurora Wing', cost: 7000, speed: 0.92, agility: 1.0, cargo: 0.6, range: 0.95,
    body: 0x1d4a66, accent: 0x3ee6b0, wing: 0x2a6a8a, span: 16, kind: 'jet' },
];

export const ISLANDS = [
  { id: 'prime', name: 'Aurora Prime', x: 0, z: 0, radius: 980, peak: 300, kind: 'harbor', runway: true, runwayHeading: 0.5 },
  { id: 'ember', name: 'Ember Cay', x: -2100, z: -1500, radius: 720, peak: 210, kind: 'volcano', runway: true, runwayHeading: -0.4 },
  { id: 'vesper', name: 'Vesper Peak', x: 1900, z: -1900, radius: 860, peak: 560, kind: 'snow', runway: false, runwayHeading: 0 },
  { id: 'lantern', name: 'Lantern Shoal', x: 2300, z: 900, radius: 640, peak: 150, kind: 'lighthouse', runway: true, runwayHeading: 1.1 },
  { id: 'coral', name: 'Coral Atoll', x: -1700, z: 1600, radius: 780, peak: 90, kind: 'atoll', runway: false, runwayHeading: 0 },
  { id: 'stormrest', name: 'Stormrest', x: 300, z: 2600, radius: 700, peak: 260, kind: 'cliff', runway: true, runwayHeading: 0.2 },
];

export const CONTROLS_TEXT = [
  ['W / S', 'Throttle up / down'],
  ['↑ ↓ ← →', 'Pitch and roll'],
  ['A / D', 'Roll left / right'],
  ['Mouse drag', 'Gentle pitch and roll'],
  ['SPACE', 'Drop cargo crate'],
  ['F', 'Flaps (slow, more lift)'],
  ['G', 'Landing gear'],
  ['C', 'Chase / cockpit camera'],
  ['H', 'Hangar    ·    M  Campaign map'],
  ['P', 'Pause    ·    ?  Help    ·    N  Mute'],
];
