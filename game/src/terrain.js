// The visible archipelago: low-poly flat-shaded islands, harbor town with
// lit windows, lighthouse, runway strips with edge lights, sea, clouds,
// ridge ring, gradient sky and aurora ribbons — one style throughout.

import { ISLANDS } from './config.js';
import { terrainHeight, runwaySpec, islandById, onRunway } from './world.js';
import { makeRandom, randomRange } from './random.js';

const T = () => window.THREE;

function flatMaterial(color, extra = {}) {
  return new (T().MeshLambertMaterial)({ color, flatShading: true, ...extra });
}

export function buildSky(weather) {
  const THREE = T();
  const geometry = new THREE.SphereGeometry(9000, 24, 16);
  const top = new THREE.Color(weather.skyTop);
  const mid = new THREE.Color(weather.skyMid);
  const low = new THREE.Color(weather.skyLow);
  const colors = [];
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    // Warm band hugs the horizon, mid sky above it, deep top overhead —
    // golden hour must be visible in frame, not hidden below the sea.
    const elevation = pos.getY(i) / 9000;
    let color;
    if (elevation < 0.015) color = low.clone();
    else if (elevation < 0.3) color = low.clone().lerp(mid, (elevation - 0.015) / 0.285);
    else color = mid.clone().lerp(top, Math.min(1, (elevation - 0.3) / 0.45));
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const sky = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false,
  }));
  sky.renderOrder = -10;
  return sky;
}

export function buildSun(weather) {
  const THREE = T();
  const group = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(330, 40),
    new THREE.MeshBasicMaterial({ color: weather.sun, fog: false, transparent: true, opacity: weather.id === 'storm' ? 0.3 : 0.95 }),
  );
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(780, 40),
    new THREE.MeshBasicMaterial({ color: weather.skyLow, fog: false, transparent: true, opacity: weather.id === 'storm' ? 0.1 : 0.26, depthWrite: false }),
  );
  glow.position.z = -30;
  group.add(glow, disc);
  group.position.set(5600, weather.id === 'aurora' ? 2600 : 760, -4300);
  group.lookAt(0, 300, 0);
  return group;
}

function seaTexture(seed) {
  // Short wave dashes and sparkle, tiled: the sea reads as moving water
  // with light on it from any heading, not a flat teal slab.
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#cfdde2';
  ctx.fillRect(0, 0, 256, 256);
  const random = makeRandom(seed * 733 + 5);
  for (let i = 0; i < 1500; i++) {
    const x = random() * 256, y = random() * 256;
    const length = 4 + random() * 15;
    const bright = random() < 0.42;
    ctx.fillStyle = bright
      ? `rgba(255,255,255,${0.38 + random() * 0.5})`
      : `rgba(30,76,98,${0.28 + random() * 0.4})`;
    ctx.fillRect(x, y, length, 1.1 + random() * 1.4);
  }
  const texture = new (T().CanvasTexture)(canvas);
  texture.wrapS = texture.wrapT = T().RepeatWrapping;
  texture.repeat.set(64, 64);
  return texture;
}

export function buildSea(weather, seed = 7) {
  const THREE = T();
  const sea = new THREE.Mesh(
    new THREE.CircleGeometry(8800, 48),
    new THREE.MeshPhongMaterial({
      color: weather.sea, map: seaTexture(seed),
      shininess: 160, specular: 0xffd9a0, flatShading: true,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0;
  return sea;
}

// Sun-glitter lane on the water, running from the archipelago toward the
// low sun: hundreds of short bright dashes on a transparent canvas.
export function buildSunGlitter(weather, seed) {
  const THREE = T();
  if (weather.id === 'storm' || weather.id === 'aurora') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const random = makeRandom(seed * 913 + 17);
  for (let i = 0; i < 900; i++) {
    const y = random() * 512;
    const spread = 18 + (y / 512) * 105;
    const x = 128 + (random() + random() - 1) * spread;
    const length = 5 + random() * 22;
    ctx.fillStyle = `rgba(255, ${190 + Math.floor(random() * 50)}, 110, ${0.25 + random() * 0.6})`;
    ctx.fillRect(x - length / 2, y, length, 1.6 + random() * 1.8);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const lane = new THREE.Mesh(
    new THREE.PlaneGeometry(950, 6200),
    new THREE.MeshBasicMaterial({
      map: texture, transparent: true, opacity: 0.36,
      depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  lane.rotation.x = -Math.PI / 2;
  lane.rotation.z = Math.atan2(5600, -4300);
  lane.position.set(2500, 1.5, -1920);
  lane.renderOrder = 1;
  return lane;
}

function islandMesh(island, seed) {
  const THREE = T();
  const size = island.radius * 2.5;
  const segments = 56;
  const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + island.x, z = pos.getZ(i) + island.z;
    pos.setY(i, terrainHeight(x, z, seed));
  }
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  const colors = [];
  const p = flat.attributes.position;
  const sand = new THREE.Color(0xe3c078), grass = new THREE.Color(0x2f9e4f);
  const deepGrass = new THREE.Color(0x1c7038), rock = new THREE.Color(0x7a6a58);
  const snow = new THREE.Color(0xf4f8fb), lava = new THREE.Color(0x4a3430);
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3 + island.x;
    const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3 + island.z;
    let color;
    if (y < 7) color = sand;
    else if (y < 70) color = grass.clone().lerp(deepGrass, Math.min(1, y / 70));
    else if (y < 300) color = deepGrass.clone().lerp(rock, (y - 70) / 230);
    else color = rock.clone().lerp(snow, Math.min(1, (y - 300) / 190));
    // Meadow patches and dry clearings break up the featureless hill.
    const patch = Math.sin(x * 0.004 + z * 0.0027) * Math.cos(z * 0.0034 - x * 0.0019);
    if (y >= 7 && y < 150 && patch > 0.42) {
      color = color.clone().lerp(new THREE.Color(0x8fbf4d), Math.min(0.75, (patch - 0.42) * 1.6));
    }
    if (y >= 7 && y < 110 && patch < -0.58) {
      color = color.clone().lerp(new THREE.Color(0xc2a95e), Math.min(0.6, (-patch - 0.58) * 1.5));
    }
    // Cultivated field patchwork and dirt roads on the low ground, so
    // the island reads as inhabited farmland from the approach.
    if (y >= 8 && y < 100) {
      const cellX = Math.floor(x / 205), cellZ = Math.floor(z / 205);
      const cellHash = Math.abs(Math.sin(cellX * 127.1 + cellZ * 311.7) * 43758.5453) % 1;
      const fields = [0xd9b95c, 0x7fbf4d, 0x4d9e57, 0xa8a24d, 0x5da85e];
      if (cellHash < 0.62) {
        color = color.clone().lerp(
          new THREE.Color(fields[Math.floor(cellHash * 8) % fields.length]), 0.42);
      }
      const roadX = Math.abs(((x / 410) % 1 + 1) % 1 - 0.5);
      const roadZ = Math.abs(((z / 410) % 1 + 1) % 1 - 0.5);
      if (roadX < 0.045 || roadZ < 0.045) {
        color = color.clone().lerp(new THREE.Color(0x9a7d55), 0.55);
      }
    }
    if (island.kind === 'volcano' && y > 130) color = rock.clone().lerp(lava, 0.65);
    if (island.kind === 'atoll' && y >= 7) color = grass.clone().lerp(sand, 0.35);
    const shade = 0.88 + ((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1 + 1) % 1 * 0.22;
    for (let k = 0; k < 3; k++) colors.push(color.r * shade, color.g * shade, color.b * shade);
  }
  flat.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(flat, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.position.set(island.x, 0, island.z);
  return mesh;
}

function windowsTexture(random, litRatio) {
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8d7d6b'; ctx.fillRect(0, 0, 64, 96);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 4; col++) {
      const lit = random() < litRatio;
      ctx.fillStyle = lit ? '#ffd98a' : '#3a4552';
      ctx.fillRect(6 + col * 15, 7 + row * 11, 9, 7);
    }
  }
  const texture = new (T().CanvasTexture)(canvas);
  texture.magFilter = T().NearestFilter;
  return texture;
}

function harborTown(island, seed, weather) {
  const THREE = T();
  const random = makeRandom(seed * 31 + island.radius);
  const group = new THREE.Group();
  const lit = weather.id === 'golden' ? 0.45 : 0.9;
  const wallTex = windowsTexture(random, lit);
  const roofColors = [0xb8502f, 0x8c4a3a, 0x2e6b7a, 0xd9a441, 0x7a4a6b];
  // Town arc along the south shore, facing the water.
  for (let i = 0; i < 78; i++) {
    const angle = randomRange(random, 0.25, 2.35);
    const dist = island.radius * randomRange(random, 0.55, 0.9);
    const x = island.x + Math.cos(angle) * dist;
    const z = island.z + Math.sin(angle) * dist * 0.92;
    const ground = terrainHeight(x, z, seed);
    if (ground < 9 || ground > 95) continue;
    // Aurora Prime's airfield clearing stays free of town buildings so
    // the hangar hero is never parked against a city wall.
    if (island.id === 'prime' && island.runway) {
      const spec = runwaySpec(island);
      if (Math.hypot(x - spec.cx, z - spec.cz) < 500) continue;
    }
    const w = randomRange(random, 30, 56), d = randomRange(random, 26, 46);
    const h = randomRange(random, 26, 64) * (ground < 40 ? 1.15 : 0.75);
    const building = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ map: wallTex, color: new THREE.Color().setHSL(randomRange(random, 0.05, 0.13), 0.32, randomRange(random, 0.62, 0.85)) }),
    );
    building.position.set(x, ground + h / 2 - 2, z);
    building.rotation.y = -angle + Math.PI / 2 + randomRange(random, -0.2, 0.2);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.72, h * 0.34, 4),
      flatMaterial(roofColors[Math.floor(random() * roofColors.length)]),
    );
    roof.position.set(x, ground + h + h * 0.15 - 2, z);
    roof.rotation.y = building.rotation.y + Math.PI / 4;
    group.add(building, roof);
  }
  // Harbor: pier, cranes and moored boats with masts.
  const pier = new THREE.Mesh(new THREE.BoxGeometry(320, 8, 44), flatMaterial(0x6b5a49));
  pier.position.set(island.x + 120, 5, island.z + island.radius * 0.86);
  pier.rotation.y = 0.22;
  group.add(pier);
  for (let i = 0; i < 9; i++) {
    const bx = island.x + randomRange(random, 180, 640);
    const bz = island.z + island.radius * randomRange(random, 0.88, 1.02);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(34, 9, 11),
      flatMaterial([0xd94f30, 0x2e6b7a, 0xf2f0e6, 0xd9a441][i % 4]));
    hull.position.set(bx, 4, bz);
    hull.rotation.y = randomRange(random, -0.6, 0.6);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 34, 5), flatMaterial(0xe8e2d4));
    mast.position.set(bx, 24, bz);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(11, 26, 3),
      new THREE.MeshLambertMaterial({ color: 0xf6f1e2, flatShading: true, side: THREE.DoubleSide }));
    sail.position.set(bx + 4, 22, bz);
    sail.scale.z = 0.18;
    group.add(hull, mast, sail);
  }
  for (let i = 0; i < 3; i++) {
    const cx = island.x + 620 + i * 120, cz = island.z + island.radius * 0.84;
    const craneMat = flatMaterial(0xc96a2e);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(7, 54, 7), craneMat);
    leg.position.set(cx, 29, cz);
    const leg2 = new THREE.Mesh(new THREE.BoxGeometry(7, 54, 7), craneMat);
    leg2.position.set(cx + 34, 29, cz);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(96, 6, 6), craneMat);
    arm.position.set(cx + 22, 58, cz);
    arm.rotation.z = 0.06;
    const brace = new THREE.Mesh(new THREE.BoxGeometry(46, 4, 4), craneMat);
    brace.position.set(cx + 17, 34, cz);
    brace.rotation.z = 0.72;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(13, 11, 12), flatMaterial(0x39424c));
    cab.position.set(cx + 52, 50, cz);
    const cable = new THREE.Mesh(new THREE.BoxGeometry(1.4, 30, 1.4), flatMaterial(0x2c313b));
    cable.position.set(cx + 58, 40, cz);
    group.add(leg, leg2, arm, brace, cab, cable);
  }
  return group;
}

function lighthouse(island, seed) {
  const THREE = T();
  const group = new THREE.Group();
  const x = island.x + island.radius * 0.55, z = island.z - island.radius * 0.4;
  const ground = Math.max(terrainHeight(x, z, seed), 8);
  for (let i = 0; i < 5; i++) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(19 - i * 1.7, 21 - i * 1.7, 38, 12),
      flatMaterial(i % 2 ? 0xd94f30 : 0xf6f1e2),
    );
    band.position.set(x, ground + 19 + i * 38, z);
    group.add(band);
  }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(13, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
  lamp.position.set(x, ground + 205, z);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(19, 23, 12), flatMaterial(0x2c313b));
  cap.position.set(x, ground + 228, z);
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(46, 520, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }),
  );
  beam.position.set(x + 250, ground + 195, z);
  beam.rotation.z = Math.PI / 2 - 0.06;
  group.add(lamp, cap, beam);
  group.userData.beam = beam;
  group.userData.lampPos = { x, y: ground + 205, z };
  return group;
}

// Painted asphalt: threshold piano keys, touchdown marks, centreline
// dashes and runway numbers, drawn once on a canvas so the strip reads
// as a runway from the air, not a grey slab.
function runwayTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2b2f36';
  ctx.fillRect(0, 0, 256, 1024);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 260; i++) {
    ctx.fillRect((i * 73) % 256, (i * 191) % 1024, 14, 3);
  }
  ctx.fillStyle = '#f6f8fa';
  ctx.fillRect(7, 0, 6, 1024);
  ctx.fillRect(243, 0, 6, 1024);
  for (const endY of [16, 1024 - 16 - 92]) {
    for (let i = 0; i < 6; i++) ctx.fillRect(24 + i * 37, endY, 20, 92);
  }
  for (let i = 0; i < 12; i++) ctx.fillRect(124, 150 + i * 62, 8, 38);
  for (const y of [210, 760]) {
    ctx.fillRect(52, y, 34, 10);
    ctx.fillRect(170, y, 34, 10);
  }
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('09', 128, 196);
  ctx.save();
  ctx.translate(128, 880);
  ctx.rotate(Math.PI);
  ctx.fillText('27', 0, 22);
  ctx.restore();
  const texture = new (T().CanvasTexture)(canvas);
  texture.anisotropy = 4;
  return texture;
}

function runwayMesh(island) {
  const THREE = T();
  const spec = runwaySpec(island);
  const group = new THREE.Group();
  const strip = new THREE.Mesh(new THREE.BoxGeometry(spec.width, 2.5, spec.length), flatMaterial(0x2b2f36));
  strip.position.y = 1.2;
  group.add(strip);
  const painted = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width, spec.length),
    new THREE.MeshLambertMaterial({ map: runwayTexture() }),
  );
  painted.rotation.x = -Math.PI / 2;
  painted.position.y = 2.55;
  group.add(painted);
  // Apron slab beside the strip with a painted taxi line: the hangar
  // hero parks here, so the foreground reads as airfield, not grey void.
  const apron = new THREE.Mesh(new THREE.BoxGeometry(170, 1.7, 480), flatMaterial(0x7e8288));
  apron.position.set(spec.width / 2 + 82, 0.85, 40);
  group.add(apron);
  const taxiLine = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 460),
    new THREE.MeshBasicMaterial({ color: 0xffc93c }));
  taxiLine.position.set(spec.width / 2 + 34, 1.85, 40);
  group.add(taxiLine);
  for (let i = 0; i < 10; i++) {
    const joint = new THREE.Mesh(new THREE.BoxGeometry(168, 0.3, 2.2), flatMaterial(0x666b72));
    joint.position.set(spec.width / 2 + 82, 1.8, -180 + i * 49);
    group.add(joint);
  }
  // Approach light bars on poles beyond both thresholds, green
  // threshold bar, red far-end bar and PAPI boxes beside the strip:
  // the runway announces itself down the whole final approach.
  for (const endSign of [-1, 1]) {
    const threshold = new THREE.Mesh(new THREE.BoxGeometry(spec.width, 2.2, 3.4),
      new THREE.MeshBasicMaterial({ color: endSign < 0 ? 0x2ee66b : 0xff5147 }));
    threshold.position.set(0, 3.4, endSign * (spec.length / 2 + 3));
    group.add(threshold);
    for (let i = 1; i <= 7; i++) {
      const barZ = endSign * (spec.length / 2 + 26 + i * 58);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(30 - i * 1.4, 1.3, 3.2),
        new THREE.MeshBasicMaterial({ color: 0xfff3cf }));
      bar.position.set(0, 5.5, barZ);
      const pole = new THREE.Mesh(new THREE.BoxGeometry(1.4, 30, 1.4), flatMaterial(0x555c64));
      pole.position.set(0, -9, barZ);
      group.add(bar, pole);
    }
    for (let i = 0; i < 4; i++) {
      const papi = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.2, 4.4),
        new THREE.MeshBasicMaterial({ color: i < 2 ? 0xffffff : 0xff3b30 }));
      papi.position.set(-spec.width / 2 - 15, 3.4,
        endSign * (spec.length / 2 - 58) - endSign * i * 17);
      group.add(papi);
    }
  }
  const lightGeo = new THREE.SphereGeometry(2.6, 8, 6);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  const lights = new THREE.InstancedMesh(lightGeo, lightMat, 34);
  const matrix = new THREE.Matrix4();
  let index = 0;
  for (let i = 0; i < 17; i++) {
    for (const side of [-1, 1]) {
      matrix.setPosition(side * (spec.width / 2 + 4), 4, -spec.length / 2 + 12 + i * 37);
      lights.setMatrixAt(index++, matrix);
    }
  }
  group.add(lights);
  // Small terminal + windsock so the strip reads as an airfield.
  const terminal = new THREE.Mesh(new THREE.BoxGeometry(74, 24, 34), flatMaterial(0xe3dccb));
  terminal.position.set(spec.width / 2 + 58, 12, -60);
  const termRoof = new THREE.Mesh(new THREE.BoxGeometry(82, 6, 42), flatMaterial(0xb8502f));
  termRoof.position.set(spec.width / 2 + 58, 27, -60);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(7, 9, 52, 8), flatMaterial(0xd8d3c3));
  tower.position.set(spec.width / 2 + 58, 26, 30);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 12, 8),
    new THREE.MeshLambertMaterial({ color: 0x9fd4e8, flatShading: true }));
  cab.position.set(spec.width / 2 + 58, 57, 30);
  const sockPole = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 26, 5), flatMaterial(0xf2f0e6));
  sockPole.position.set(-spec.width / 2 - 26, 13, 90);
  const sock = new THREE.Mesh(new THREE.ConeGeometry(4.5, 20, 8), flatMaterial(0xff8c42));
  sock.position.set(-spec.width / 2 - 16, 24, 90);
  sock.rotation.z = Math.PI / 2.3;
  group.add(terminal, termRoof, tower, cab, sockPole, sock);
  // Arched hangar building behind the apron, big door facing the strip.
  const hangarWalls = new THREE.Mesh(new THREE.BoxGeometry(88, 36, 116), flatMaterial(0x9aa3a8));
  hangarWalls.position.set(spec.width / 2 + 130, 18, -122);
  const hangarRoof = new THREE.Mesh(new THREE.CylinderGeometry(47, 47, 118, 14, 1, false, 0, Math.PI),
    flatMaterial(0x2e6b7a));
  hangarRoof.rotation.x = Math.PI / 2;
  hangarRoof.rotation.z = Math.PI / 2;
  hangarRoof.position.set(spec.width / 2 + 130, 36, -122);
  const hangarDoor = new THREE.Mesh(new THREE.BoxGeometry(2.5, 30, 78), flatMaterial(0x39424c));
  hangarDoor.position.set(spec.width / 2 + 85, 15, -122);
  const hangarStripe = new THREE.Mesh(new THREE.BoxGeometry(2.8, 5, 78), flatMaterial(0xe8641e));
  hangarStripe.position.set(spec.width / 2 + 85, 27, -122);
  group.add(hangarWalls, hangarRoof, hangarDoor, hangarStripe);
  // Apron clutter at human scale: cones, crates and fuel drums.
  for (let i = 0; i < 6; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.35, 3.6, 10), flatMaterial(0xe8641e));
    cone.position.set(spec.width / 2 + 9, 3.5, -130 + i * 30);
    group.add(cone);
  }
  for (let i = 0; i < 5; i++) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(9, 9, 9), flatMaterial(i % 2 ? 0xb0854a : 0x8a6a42));
    crate.position.set(spec.width / 2 + 66 + (i % 2) * 10, 6.2, 62 + Math.floor(i / 2) * 11);
    crate.rotation.y = i * 0.4;
    group.add(crate);
  }
  for (let i = 0; i < 4; i++) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 8.6, 12),
      flatMaterial([0xd94f30, 0x2e6b7a, 0xd9a441, 0x3f9a5e][i]));
    drum.position.set(spec.width / 2 + 58 + i * 7.5, 6, -2);
    group.add(drum);
  }
  group.position.set(spec.cx, spec.height, spec.cz);
  group.rotation.y = spec.heading;
  return group;
}

function forest(island, seed) {
  const THREE = T();
  const random = makeRandom(seed * 17 + island.radius * 3);
  const count = island.kind === 'atoll' ? 130 : 440;
  const canopy = new THREE.InstancedMesh(
    new THREE.ConeGeometry(8.2, 27, 7), flatMaterial(0x2f7a44), count);
  const trunk = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1.4, 2, 10, 5), flatMaterial(0x6b4a2e), count);
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  let placed = 0, guard = 0;
  while (placed < count && guard++ < count * 14) {
    const angle = random() * Math.PI * 2;
    const dist = island.radius * Math.sqrt(random()) * 0.92;
    const x = island.x + Math.cos(angle) * dist;
    const z = island.z + Math.sin(angle) * dist;
    const ground = terrainHeight(x, z, seed);
    if (ground < 10 || ground > 190) continue;
    if (onRunway(x, z) || onRunway(x + 175, z) || onRunway(x - 175, z) || onRunway(x, z + 175) || onRunway(x, z - 175)) continue;
    // Keep the whole airfield clearing free of giant foreground pines.
    let nearAirfield = false;
    for (const other of ISLANDS) {
      if (!other.runway) continue;
      const spec = runwaySpec(other);
      if (Math.hypot(x - spec.cx, z - spec.cz) < 460) nearAirfield = true;
    }
    if (nearAirfield) continue;
    const scale = randomRange(random, 0.8, 1.5);
    matrix.makeScale(scale, scale, scale);
    matrix.setPosition(x, ground + 20 * scale, z);
    canopy.setMatrixAt(placed, matrix);
    canopy.setColorAt(placed, color.setHSL(randomRange(random, 0.26, 0.38), 0.55, randomRange(random, 0.24, 0.38)));
    matrix.makeScale(scale, scale, scale);
    matrix.setPosition(x, ground + 6 * scale, z);
    trunk.setMatrixAt(placed, matrix);
    placed++;
  }
  canopy.count = placed; trunk.count = placed;
  const group = new THREE.Group();
  group.add(canopy, trunk);
  return group;
}

function clouds(seed, weather) {
  const THREE = T();
  const random = makeRandom(seed * 101);
  const group = new THREE.Group();
  const tint = weather.id === 'storm' ? 0x54626e : weather.id === 'aurora' ? 0x2c4460 : 0xfff6e8;
  const material = new THREE.MeshLambertMaterial({
    color: tint, flatShading: true, transparent: true, opacity: weather.id === 'storm' ? 0.94 : 0.8,
    emissive: new THREE.Color(tint).multiplyScalar(0.34),
  });
  for (let i = 0; i < 38; i++) {
    const puff = new THREE.Group();
    const blobs = 4 + Math.floor(random() * 4);
    for (let b = 0; b < blobs; b++) {
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(randomRange(random, 30, 72), 8, 6), material);
      sphere.position.set(b * randomRange(random, 38, 64) - blobs * 24, randomRange(random, -10, 14), randomRange(random, -30, 30));
      sphere.scale.y = 0.54;
      puff.add(sphere);
    }
    const angle = random() * Math.PI * 2;
    const dist = randomRange(random, 1500, 6200);
    puff.position.set(Math.cos(angle) * dist, randomRange(random, 840, 1280), Math.sin(angle) * dist);
    // Soft cloud shadow on the sea far below the puff.
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(190, 22),
      new THREE.MeshBasicMaterial({ color: 0x06222e, transparent: true, opacity: 0.13, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1.7, 1, 1);
    shadow.position.set(60, -puff.position.y + 2.5, 30);
    shadow.renderOrder = 1;
    puff.add(shadow);
    group.add(puff);
  }
  return group;
}

function ridgeRing(seed) {
  const THREE = T();
  const random = makeRandom(seed * 55);
  const group = new THREE.Group();
  // Elongated hazy ranges, not a ring of party-hat cones.
  for (let i = 0; i < 15; i++) {
    const angle = (i / 15) * Math.PI * 2 + randomRange(random, -0.1, 0.1);
    const dist = randomRange(random, 7400, 8600);
    const peak = new THREE.Mesh(
      new THREE.ConeGeometry(randomRange(random, 1150, 1750), randomRange(random, 420, 760), 7),
      flatMaterial(0x51708f),
    );
    peak.position.set(Math.cos(angle) * dist, 150, Math.sin(angle) * dist);
    peak.rotation.y = random() * Math.PI;
    peak.scale.z = 0.52;
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(peak.geometry.parameters.radius * 0.2, peak.geometry.parameters.height * 0.2, 7),
      flatMaterial(0xdceaf4));
    cap.position.set(peak.position.x, 150 + peak.geometry.parameters.height * 0.48, peak.position.z);
    cap.rotation.y = peak.rotation.y;
    cap.scale.z = 0.52;
    group.add(peak, cap);
  }
  return group;
}

function auroraRibbons() {
  const THREE = T();
  const group = new THREE.Group();
  const colors = [0x3ee6b0, 0x2ec5e6, 0x7a5cff];
  for (let i = 0; i < 3; i++) {
    const geometry = new THREE.PlaneGeometry(9000, 620, 60, 1);
    const pos = geometry.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v);
      pos.setZ(v, Math.sin(x * 0.0011 + i * 1.7) * 520);
      pos.setY(v, pos.getY(v) + Math.sin(x * 0.0007 + i) * 220);
    }
    const ribbon = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      color: colors[i], transparent: true, opacity: 0.2 - i * 0.045,
      side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    }));
    ribbon.position.set(0, 1750 + i * 260, -4200 - i * 500);
    ribbon.rotation.x = 0.32;
    group.add(ribbon);
  }
  return group;
}

export function buildWorld(scene, weather, seed = 7) {
  const THREE = T();
  scene.fog = new THREE.FogExp2(weather.skyLow, weather.fog);
  const sky = buildSky(weather);
  const sun = buildSun(weather);
  const sea = buildSea(weather, seed);
  scene.add(sky, sun, sea);
  const glitter = buildSunGlitter(weather, seed);
  if (glitter) scene.add(glitter);
  const animated = { beams: [], clouds: null };
  for (const island of ISLANDS) {
    scene.add(islandMesh(island, seed));
    scene.add(forest(island, seed));
    if (island.runway) scene.add(runwayMesh(island));
    if (island.kind === 'harbor') scene.add(harborTown(island, seed, weather));
    if (island.kind === 'lighthouse') {
      const light = lighthouse(island, seed);
      animated.beams.push(light.userData.beam);
      scene.add(light);
      scene.add(harborTown({ ...island, radius: island.radius * 0.8 }, seed + 3, weather));
    }
  }
  const cloudGroup = clouds(seed, weather);
  animated.clouds = cloudGroup;
  scene.add(cloudGroup, ridgeRing(seed));
  if (weather.id === 'aurora') scene.add(auroraRibbons());
  return animated;
}

export function buildRingMeshes(rings) {
  const THREE = T();
  const group = new THREE.Group();
  const meshes = rings.map((ring, index) => {
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(ring.radius, 4.4, 10, 46),
      new THREE.MeshBasicMaterial({ color: index === 0 ? 0xffc93c : 0xffdf8a, transparent: true, opacity: index === 0 ? 1 : 0.55 }),
    );
    torus.position.set(ring.x, ring.y, ring.z);
    torus.rotation.y = ring.heading;
    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(ring.radius - 6, 1.1, 8, 42),
      new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0.8 }),
    );
    inner.position.copy(torus.position);
    inner.rotation.copy(torus.rotation);
    group.add(torus, inner);
    return { torus, inner };
  });
  return { group, meshes };
}

export function buildCargoTarget(target) {
  const THREE = T();
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(target.radius - 7, target.radius, 40),
    new THREE.MeshBasicMaterial({ color: 0xffc93c, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
  );
  ring.rotation.x = -Math.PI / 2;
  const cross1 = new THREE.Mesh(new THREE.BoxGeometry(target.radius * 1.7, 1.2, 6),
    new THREE.MeshBasicMaterial({ color: 0xffc93c }));
  const cross2 = new THREE.Mesh(new THREE.BoxGeometry(6, 1.2, target.radius * 1.7),
    new THREE.MeshBasicMaterial({ color: 0xffc93c }));
  group.add(ring, cross1, cross2);
  group.position.set(target.x, target.y + 3, target.z);
  return group;
}

export function primeHarborView() {
  const prime = islandById('prime');
  return { x: prime.x, z: prime.z };
}
