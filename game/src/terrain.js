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
    const t = Math.max(0, Math.min(1, pos.getY(i) / 9000 * 0.5 + 0.5));
    const color = t < 0.52 ? low.clone().lerp(mid, t / 0.52) : mid.clone().lerp(top, (t - 0.52) / 0.48);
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
    new THREE.CircleGeometry(420, 40),
    new THREE.MeshBasicMaterial({ color: weather.sun, fog: false, transparent: true, opacity: weather.id === 'storm' ? 0.3 : 0.95 }),
  );
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(980, 40),
    new THREE.MeshBasicMaterial({ color: weather.skyLow, fog: false, transparent: true, opacity: weather.id === 'storm' ? 0.1 : 0.32, depthWrite: false }),
  );
  glow.position.z = -30;
  group.add(glow, disc);
  group.position.set(5600, weather.id === 'aurora' ? 2600 : 1020, -4300);
  group.lookAt(0, 300, 0);
  return group;
}

export function buildSea(weather) {
  const THREE = T();
  const sea = new THREE.Mesh(
    new THREE.CircleGeometry(8800, 48),
    new THREE.MeshPhongMaterial({ color: weather.sea, shininess: 160, specular: 0xffd9a0, flatShading: true }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0;
  return sea;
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
  const sand = new THREE.Color(0xe3c078), grass = new THREE.Color(0x35924a);
  const deepGrass = new THREE.Color(0x1e6b38), rock = new THREE.Color(0x6e6257);
  const snow = new THREE.Color(0xf4f8fb), lava = new THREE.Color(0x4a3430);
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3 + island.x;
    const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3 + island.z;
    let color;
    if (y < 7) color = sand;
    else if (y < 70) color = grass.clone().lerp(deepGrass, Math.min(1, y / 70));
    else if (y < 240) color = deepGrass.clone().lerp(rock, (y - 70) / 170);
    else color = rock.clone().lerp(snow, Math.min(1, (y - 240) / 220));
    if (island.kind === 'volcano' && y > 130) color = rock.clone().lerp(lava, 0.65);
    if (island.kind === 'atoll' && y >= 7) color = grass.clone().lerp(sand, 0.35);
    const shade = 0.92 + ((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1 + 1) % 1 * 0.14;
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
  for (let i = 0; i < 64; i++) {
    const angle = randomRange(random, 0.25, 2.35);
    const dist = island.radius * randomRange(random, 0.58, 0.88);
    const x = island.x + Math.cos(angle) * dist;
    const z = island.z + Math.sin(angle) * dist * 0.92;
    const ground = terrainHeight(x, z, seed);
    if (ground < 9 || ground > 95) continue;
    const w = randomRange(random, 22, 42), d = randomRange(random, 20, 36);
    const h = randomRange(random, 18, 46) * (ground < 40 ? 1.15 : 0.75);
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
    const bx = island.x + randomRange(random, -160, 340);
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
    const cx = island.x - 60 + i * 130, cz = island.z + island.radius * 0.84;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(8, 74, 8), flatMaterial(0xd97a2e));
    leg.position.set(cx, 40, cz);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(86, 7, 7), flatMaterial(0xd97a2e));
    arm.position.set(cx + 26, 76, cz);
    arm.rotation.z = 0.1;
    group.add(leg, arm);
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
      new THREE.CylinderGeometry(15 - i * 1.4, 16.5 - i * 1.4, 30, 10),
      flatMaterial(i % 2 ? 0xd94f30 : 0xf6f1e2),
    );
    band.position.set(x, ground + 15 + i * 30, z);
    group.add(band);
  }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(10, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
  lamp.position.set(x, ground + 162, z);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(15, 18, 10), flatMaterial(0x2c313b));
  cap.position.set(x, ground + 180, z);
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(46, 520, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }),
  );
  beam.position.set(x + 250, ground + 150, z);
  beam.rotation.z = Math.PI / 2 - 0.06;
  group.add(lamp, cap, beam);
  group.userData.beam = beam;
  group.userData.lampPos = { x, y: ground + 162, z };
  return group;
}

function runwayMesh(island) {
  const THREE = T();
  const spec = runwaySpec(island);
  const group = new THREE.Group();
  const strip = new THREE.Mesh(new THREE.BoxGeometry(spec.width, 2.5, spec.length), flatMaterial(0x33383f));
  strip.position.y = 1.2;
  group.add(strip);
  // Threshold piano keys, centreline dashes and edge lights.
  const white = new THREE.MeshBasicMaterial({ color: 0xf6f8fa });
  for (const end of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const key = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.6, 42), white);
      key.position.set(-spec.width / 2 + 6 + i * 7.4, 2.7, end * (spec.length / 2 - 30));
      group.add(key);
    }
  }
  for (let i = 0; i < 14; i++) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 22), white);
    dash.position.set(0, 2.7, -spec.length / 2 + 60 + i * 40);
    group.add(dash);
  }
  const lightGeo = new THREE.SphereGeometry(1.35, 8, 6);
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
  group.position.set(spec.cx, spec.height, spec.cz);
  group.rotation.y = spec.heading;
  return group;
}

function forest(island, seed) {
  const THREE = T();
  const random = makeRandom(seed * 17 + island.radius * 3);
  const count = island.kind === 'atoll' ? 90 : 260;
  const canopy = new THREE.InstancedMesh(
    new THREE.ConeGeometry(9, 30, 6), flatMaterial(0x2f7a44), count);
  const trunk = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1.6, 2.2, 12, 5), flatMaterial(0x6b4a2e), count);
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
    if (onRunway(x, z) || onRunway(x + 90, z) || onRunway(x - 90, z) || onRunway(x, z + 90) || onRunway(x, z - 90)) continue;
    const scale = randomRange(random, 0.75, 1.6);
    matrix.makeScale(scale, scale, scale);
    matrix.setPosition(x, ground + 24 * scale, z);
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
    color: tint, flatShading: true, transparent: true, opacity: weather.id === 'storm' ? 0.94 : 0.85,
    emissive: new THREE.Color(tint).multiplyScalar(0.42),
  });
  for (let i = 0; i < 46; i++) {
    const puff = new THREE.Group();
    const blobs = 4 + Math.floor(random() * 4);
    for (let b = 0; b < blobs; b++) {
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(randomRange(random, 46, 110), 8, 6), material);
      sphere.position.set(b * randomRange(random, 55, 90) - blobs * 34, randomRange(random, -14, 18), randomRange(random, -40, 40));
      sphere.scale.y = 0.42;
      puff.add(sphere);
    }
    const angle = random() * Math.PI * 2;
    const dist = randomRange(random, 700, 5600);
    puff.position.set(Math.cos(angle) * dist, randomRange(random, 760, 1150), Math.sin(angle) * dist);
    group.add(puff);
  }
  return group;
}

function ridgeRing(seed) {
  const THREE = T();
  const random = makeRandom(seed * 55);
  const group = new THREE.Group();
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2 + randomRange(random, -0.06, 0.06);
    const dist = randomRange(random, 6800, 8000);
    const peak = new THREE.Mesh(
      new THREE.ConeGeometry(randomRange(random, 700, 1300), randomRange(random, 500, 950), 6),
      flatMaterial(0x3d5a78),
    );
    peak.position.set(Math.cos(angle) * dist, 180, Math.sin(angle) * dist);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(peak.geometry.parameters.radius * 0.24, peak.geometry.parameters.height * 0.24, 6), flatMaterial(0xdceaf4));
    cap.position.set(peak.position.x, 180 + peak.geometry.parameters.height * 0.47, peak.position.z);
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
  const sea = buildSea(weather);
  scene.add(sky, sun, sea);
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
      new THREE.TorusGeometry(ring.radius, 3.4, 10, 42),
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
