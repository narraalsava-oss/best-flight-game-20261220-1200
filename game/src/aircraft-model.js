// Aircraft built from shaped primitives: long tapered fuselage, glass
// canopy with frames, tapered dihedral wings, prop disc or jet intake,
// nav lights, livery stripes and panel rings — reads "built" from a
// low three-quarter chase camera. Each of the 8 hangar aircraft differs.

const T = () => window.THREE;

function mat(color, extra = {}) {
  return new (T().MeshPhongMaterial)({
    color, flatShading: true, shininess: 26, specular: 0x8a97a3, ...extra,
  });
}

function taperedWing(span, rootChord, tipChord, thickness, material, dihedral = 0.13) {
  const THREE = T();
  const half = span / 2;
  const shape = new THREE.Shape();
  shape.moveTo(0, -rootChord / 2);
  shape.lineTo(half, -tipChord / 2 + 0.55);
  shape.lineTo(half, tipChord / 2 + 0.55);
  shape.lineTo(0, rootChord / 2);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geometry.rotateX(Math.PI / 2);
  const right = new THREE.Mesh(geometry, material);
  const left = new THREE.Mesh(geometry, material);
  left.scale.x = -1;
  const group = new THREE.Group();
  right.rotation.z = dihedral;
  left.rotation.z = -dihedral;
  group.add(right, left);
  return group;
}

function panelRing(radius, z, material) {
  const ring = new (T().Mesh)(new (T().TorusGeometry)(radius, 0.035, 6, 24), material);
  ring.position.z = z;
  return ring;
}

export function buildAircraft(spec) {
  const THREE = T();
  const plane = new THREE.Group();
  const bodyMat = mat(spec.body);
  const accentMat = mat(spec.accent);
  const wingMat = mat(spec.wing);
  const darkMat = mat(0x2a2f38);
  const seamMat = new THREE.MeshBasicMaterial({ color: 0x1c2129, transparent: true, opacity: 0.35 });
  const glassMat = new THREE.MeshPhongMaterial({
    color: 0x2f6d8c, shininess: 320, specular: 0xffffff, flatShading: true,
    emissive: 0x0d2a3a,
  });

  // Fuselage: long tapered tube, rounded cowl nose, upswept tail cone.
  // Length ~19 units against a 12-19 unit span, so the side profile reads.
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 0.6, 13.6, 14), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.z = -0.7;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.28, 14, 11), bodyMat);
  nose.scale.set(0.98, 0.94, 1.65);
  nose.position.z = 6.1;
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(1.34, 1.3, 1.5, 14), accentMat);
  cowl.rotation.x = Math.PI / 2;
  cowl.position.z = 5.35;
  const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.22, 3.2, 10), bodyMat);
  tailCone.rotation.x = Math.PI / 2 - 0.09;
  tailCone.position.set(0, 0.3, -8.6);
  plane.add(fuselage, nose, cowl, tailCone);

  // Livery: side cheatlines, rear band and panel rings along the tube.
  for (const side of [-1, 1]) {
    const cheatline = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 9.2), accentMat);
    cheatline.position.set(side * 1.13, -0.18, 0.5);
    cheatline.rotation.y = side * 0.045;
    const pinstripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 9.2), wingMat);
    pinstripe.position.set(side * 1.16, 0.16, 0.5);
    pinstripe.rotation.y = side * 0.045;
    plane.add(cheatline, pinstripe);
  }
  const rearBand = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.76, 1.35, 14), accentMat);
  rearBand.rotation.x = Math.PI / 2;
  rearBand.position.z = -4.1;
  plane.add(rearBand);
  plane.add(panelRing(1.24, 4.4, seamMat), panelRing(1.05, 0.4, seamMat),
    panelRing(0.82, -3.2, seamMat), panelRing(0.64, -6.4, seamMat));

  // Glass canopy: big teardrop with two frame hoops and a spine.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.16, 16, 12), glassMat);
  canopy.scale.set(0.84, 0.8, 2.05);
  canopy.position.set(0, 1.02, 2.35);
  plane.add(canopy);
  for (const z of [0.85, 3.55]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.09, 8, 20), accentMat);
    hoop.scale.set(0.86, 0.82, 1);
    hoop.position.set(0, 1.02, z);
    plane.add(hoop);
  }
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 4.4), accentMat);
  spine.position.set(0, 1.92, 2.1);
  const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.7), darkMat);
  headrest.position.set(0, 1.28, 0.35);
  plane.add(spine, headrest);

  // Main wing: tapered, dihedral, accent tips, aileron seams, root fairing.
  const wing = taperedWing(spec.span, 3.1, 1.4, 0.3, wingMat);
  wing.position.set(0, -0.42, 1.05);
  plane.add(wing);
  const fairing = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 9), bodyMat);
  fairing.scale.set(1.25, 0.55, 1.5);
  fairing.position.set(0, -0.42, 1.05);
  plane.add(fairing);
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.62, 1.45), accentMat);
    tip.position.set(side * (spec.span / 2 - 0.28), -0.42 + Math.sin(0.13) * spec.span / 2, 1.6);
    tip.rotation.z = side * 0.13;
    const aileron = new THREE.Mesh(new THREE.BoxGeometry(spec.span / 2 - 1.6, 0.07, 0.16), seamMat);
    aileron.position.set(side * spec.span / 4, -0.42 + Math.sin(0.13) * spec.span / 4 + 0.2, -0.15);
    aileron.rotation.z = side * 0.13;
    const flapTrack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 1.1), darkMat);
    flapTrack.position.set(side * 2.6, -0.72, 0.1);
    plane.add(tip, aileron, flapTrack);
  }

  // Wing-top accent stripes and glowing formation strips: built detail
  // that reads from the chase camera behind and above.
  for (const side of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(spec.span / 2 - 1.1, 0.07, 0.42), accentMat);
    stripe.position.set(side * spec.span / 4, -0.42 + Math.sin(0.13) * spec.span / 4 + 0.2, 1.72);
    stripe.rotation.z = side * 0.13;
    const formation = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.2, 3.6),
      new THREE.MeshBasicMaterial({ color: 0x9ff5d2 }));
    formation.position.set(side * 1.16, 0.32, -1.6);
    plane.add(stripe, formation);
  }
  const dorsal = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 3.4), accentMat);
  dorsal.position.set(0, 1.05, -4.9);
  dorsal.rotation.x = 0.32;
  plane.add(dorsal);

  // Tail feathers: proportionate fin with a body-colour flash, tailplane.
  const tailplane = taperedWing(spec.span * 0.4, 1.85, 0.95, 0.22, wingMat, 0.06);
  tailplane.position.set(0, 0.52, -8.5);
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); finShape.lineTo(2.35, 0.18); finShape.lineTo(1.62, 2.35);
  finShape.lineTo(0.42, 2.45); finShape.closePath();
  const fin = new THREE.Mesh(
    new THREE.ExtrudeGeometry(finShape, { depth: 0.26, bevelEnabled: false }), accentMat);
  fin.rotation.y = Math.PI / 2;
  fin.position.set(0.13, 0.42, -6.15);
  const finFlash = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 1.5), bodyMat);
  finFlash.position.set(0, 2.15, -7.35);
  finFlash.rotation.x = 0.12;
  plane.add(tailplane, fin, finFlash);

  // Small built details: intake scoop, exhausts, antenna, pitot tube.
  const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.5, 1.7), darkMat);
  scoop.position.set(0, -1.28, 4.6);
  plane.add(scoop);
  for (const side of [-1, 1]) {
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 1.15, 8), darkMat);
    exhaust.rotation.x = Math.PI / 2 - 0.15;
    exhaust.position.set(side * 1.12, -0.72, 4.35);
    plane.add(exhaust);
  }
  const antenna = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.95, 6), darkMat);
  antenna.position.set(0, 1.75, -2.2);
  antenna.rotation.x = -0.35;
  const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), darkMat);
  pitot.rotation.x = Math.PI / 2;
  pitot.position.set(-spec.span / 2 + 1.1, -0.1, 2.9);
  plane.add(antenna, pitot);

  // Powerplant by kind: prop disc, twin nacelles, floats or jet intake.
  const animated = { prop: null, gear: new THREE.Group() };
  if (spec.kind === 'jet') {
    const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.18, 1.7, 14), darkMat);
    intake.rotation.x = Math.PI / 2;
    intake.position.set(0, -0.12, 7.3);
    const intakeLip = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.14, 8, 20), accentMat);
    intakeLip.position.set(0, -0.12, 8.12);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.42, 1.5, 10), darkMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0, 0.42, -9.9);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.46, 3.6, 10),
      new THREE.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.75 }));
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(0, 0.42, -12.2);
    plane.add(intake, intakeLip, exhaust, flame);
    animated.flame = flame;
  } else {
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.8, 12), accentMat);
    spinner.rotation.x = Math.PI / 2;
    spinner.position.set(0, 0, 8.35);
    const prop = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.75, 30),
      new THREE.MeshBasicMaterial({
        color: 0x232830, transparent: true, opacity: 0.18,
        side: THREE.DoubleSide, depthWrite: false,
      }));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.045, 6, 36),
      new THREE.MeshBasicMaterial({ color: 0xf2ead2, transparent: true, opacity: 0.4 }));
    prop.add(disc, rim);
    for (let i = 0; i < 3; i++) {
      const bladeGroup = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.3, 0.11),
        new THREE.MeshBasicMaterial({ color: 0x232830, transparent: true, opacity: 0.52 }));
      const bladeTip = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.62, 0.13), accentMat);
      bladeTip.position.y = 2.42;
      const bladeTipLow = bladeTip.clone();
      bladeTipLow.position.y = -2.42;
      bladeGroup.add(blade, bladeTip, bladeTipLow);
      bladeGroup.rotation.z = (i / 3) * Math.PI + 0.5;
      prop.add(bladeGroup);
    }
    prop.position.set(0, 0, 7.85);
    plane.add(spinner, prop);
    animated.prop = prop;
    if (spec.kind === 'twin') {
      for (const side of [-1, 1]) {
        const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.52, 4.9, 12), bodyMat);
        nacelle.rotation.x = Math.PI / 2;
        nacelle.position.set(side * spec.span * 0.27, -0.32, 1.7);
        const nacelleCowl = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.72, 0.9, 12), accentMat);
        nacelleCowl.rotation.x = Math.PI / 2;
        nacelleCowl.position.set(side * spec.span * 0.27, -0.32, 3.85);
        const miniProp = new THREE.Mesh(new THREE.CircleGeometry(1.85, 22),
          new THREE.MeshBasicMaterial({
            color: 0x232830, transparent: true, opacity: 0.22,
            side: THREE.DoubleSide, depthWrite: false,
          }));
        miniProp.position.set(side * spec.span * 0.27, -0.32, 4.45);
        plane.add(nacelle, nacelleCowl, miniProp);
      }
    }
  }
  if (spec.kind === 'float') {
    for (const side of [-1, 1]) {
      const float = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.36, 9.0, 10), accentMat);
      float.rotation.x = Math.PI / 2;
      float.position.set(side * 2.5, -3.15, 1.2);
      const floatTop = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 7.6), bodyMat);
      floatTop.position.set(side * 2.5, -2.72, 1.2);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.2, 0.24), darkMat);
      strut.position.set(side * 2.2, -1.95, 2.4);
      strut.rotation.z = side * 0.35;
      const strutRear = strut.clone();
      strutRear.position.z = -0.6;
      plane.add(float, floatTop, strut, strutRear);
    }
  }
  if (spec.cargo > 0.65) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.45, 5.8), accentMat);
    pod.position.set(0, -1.95, 0.2);
    const podStripe = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.3, 5.8), bodyMat);
    podStripe.position.set(0, -1.6, 0.2);
    plane.add(pod, podStripe);
  }

  // Landing gear: faired struts and wheels that tuck away with G.
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 8), darkMat);
    strut.position.set(side * 2.15, -1.95, 1.35);
    const spat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.5, 1.9), accentMat);
    spat.position.set(side * 2.15, -2.55, 1.35);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.44, 14), darkMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 2.15, -3.15, 1.35);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.48, 10), mat(0xd8d3c3));
    hub.rotation.z = Math.PI / 2;
    hub.position.copy(wheel.position);
    animated.gear.add(strut, spat, wheel, hub);
  }
  const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.0, 8), darkMat);
  noseStrut.position.set(0, -2.05, 4.9);
  const noseWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.36, 12), darkMat);
  noseWheel.rotation.z = Math.PI / 2;
  noseWheel.position.set(0, -3.2, 4.9);
  animated.gear.add(noseStrut, noseWheel);
  plane.add(animated.gear);

  // Nav lights: red port, green starboard, white tail, amber beacon.
  const nav = (color, x, y, z, radius = 0.36) => {
    const light = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8),
      new THREE.MeshBasicMaterial({ color }));
    light.position.set(x, y, z);
    plane.add(light);
    return light;
  };
  const tipY = -0.42 + Math.sin(0.13) * spec.span / 2;
  animated.navRed = nav(0xff3b30, -spec.span / 2 - 0.1, tipY, 1.6, 0.42);
  animated.navGreen = nav(0x2ee66b, spec.span / 2 + 0.1, tipY, 1.6, 0.42);
  animated.navWhite = nav(0xffffff, 0, 0.55, -10.1);
  animated.beacon = nav(0xff9500, 0, 1.55, -3.4, 0.3);

  plane.userData.animated = animated;
  return plane;
}

export function poseAircraft(plane, state, elapsed) {
  plane.position.set(state.pos.x, state.pos.y, state.pos.z);
  plane.rotation.order = 'YXZ';
  plane.rotation.y = state.heading;
  plane.rotation.x = -state.pitch;
  plane.rotation.z = -state.roll;
  const animated = plane.userData.animated;
  if (animated.prop) animated.prop.rotation.z = elapsed * (14 + state.throttle * 46);
  if (animated.flame) animated.flame.scale.set(1, 0.7 + state.throttle * 0.9, 1);
  if (animated.gear) animated.gear.visible = state.gearDown;
  const blink = Math.sin(elapsed * 6) > 0.55;
  if (animated.beacon) animated.beacon.visible = blink;
}

export function buildCrateMesh() {
  const THREE = T();
  const group = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 2.6), mat(0xb0854a));
  const strap = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.5, 2.75), mat(0xd94f30));
  const chute = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.6, 10),
    new THREE.MeshLambertMaterial({ color: 0xf6f1e2, flatShading: true, side: THREE.DoubleSide }));
  chute.position.y = 3.4;
  group.add(box, strap, chute);
  return group;
}
