// Aircraft built from shaped primitives: tapered dihedral wings, glass
// canopy, prop disc or jet intake, nav lights, livery stripe, gear.
// Each of the 8 hangar aircraft reads differently in the chase view.

const T = () => window.THREE;

function mat(color, extra = {}) {
  return new (T().MeshLambertMaterial)({ color, flatShading: true, ...extra });
}

function taperedWing(span, rootChord, tipChord, thickness, material) {
  const THREE = T();
  const half = span / 2;
  const shape = new THREE.Shape();
  shape.moveTo(0, -rootChord / 2);
  shape.lineTo(half, -tipChord / 2 + 0.6);
  shape.lineTo(half, tipChord / 2 + 0.6);
  shape.lineTo(0, rootChord / 2);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geometry.rotateX(Math.PI / 2);
  const right = new THREE.Mesh(geometry, material);
  const left = new THREE.Mesh(geometry, material);
  left.scale.x = -1;
  const group = new THREE.Group();
  const dihedral = 0.09;
  right.rotation.z = dihedral;
  left.rotation.z = -dihedral;
  group.add(right, left);
  return group;
}

export function buildAircraft(spec) {
  const THREE = T();
  const plane = new THREE.Group();
  const bodyMat = mat(spec.body);
  const accentMat = mat(spec.accent);
  const wingMat = mat(spec.wing);
  const darkMat = mat(0x22262e);
  const glassMat = new THREE.MeshPhongMaterial({
    color: 0x9fd8ef, shininess: 220, specular: 0xffffff, flatShading: true,
  });

  // Fuselage: tapered tube, rounded nose, upswept tail cone.
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 0.85, 11.5, 12), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.z = -0.4;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.55, 12, 10), bodyMat);
  nose.scale.set(1, 0.96, 1.5);
  nose.position.z = 5.2;
  const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.28, 3.4, 10), bodyMat);
  tailCone.rotation.x = Math.PI / 2 - 0.1;
  tailCone.position.set(0, 0.28, -7.4);
  plane.add(fuselage, nose, tailCone);

  // Livery stripe wrapping the rear fuselage + accent cheatline.
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 1.02, 1.5, 12), accentMat);
  stripe.rotation.x = Math.PI / 2;
  stripe.position.z = -3.4;
  const cheatline = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.42, 7.6), accentMat);
  cheatline.position.set(0, -0.28, 0.6);
  plane.add(stripe, cheatline);

  // Glass canopy with a frame spine.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.32, 14, 10), glassMat);
  canopy.scale.set(0.86, 0.72, 1.9);
  canopy.position.set(0, 1.12, 1.9);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 4.6), accentMat);
  spine.position.set(0, 1.98, 1.7);
  plane.add(canopy, spine);

  // Main wing (low wing, slight sweep) and tail feathers.
  const wing = taperedWing(spec.span, 3.6, 1.7, 0.34, wingMat);
  wing.position.set(0, -0.55, 1.1);
  const wingTipsL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 1.7), accentMat);
  wingTipsL.position.set(-spec.span / 2 + 0.2, -0.05, 1.7);
  const wingTipsR = wingTipsL.clone();
  wingTipsR.position.x = spec.span / 2 - 0.2;
  const tailplane = taperedWing(spec.span * 0.42, 2.0, 1.1, 0.24, wingMat);
  tailplane.position.set(0, 0.55, -8.2);
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); finShape.lineTo(2.6, 0.3); finShape.lineTo(1.7, 3.1); finShape.lineTo(0.2, 3.3);
  finShape.closePath();
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: 0.3, bevelEnabled: false }), accentMat);
  fin.rotation.y = Math.PI / 2;
  fin.position.set(0.15, 0.5, -6.4);
  plane.add(wing, wingTipsL, wingTipsR, tailplane, fin);

  // Powerplant by kind: prop disc, twin nacelles, floats or jet intake.
  const animated = { prop: null, gear: new THREE.Group() };
  if (spec.kind === 'jet') {
    const intake = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, 1.6, 12), darkMat);
    intake.rotation.x = Math.PI / 2;
    intake.position.set(0, -0.15, 6.6);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.45, 1.4, 10), darkMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0, 0.35, -9.2);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3.4, 10),
      new THREE.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.75 }));
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(0, 0.35, -11.4);
    plane.add(intake, exhaust, flame);
    animated.flame = flame;
  } else {
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.7, 10), accentMat);
    spinner.rotation.x = Math.PI / 2;
    spinner.position.set(0, 0, 7.6);
    const prop = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(3.1, 28),
      new THREE.MeshBasicMaterial({ color: 0x1a1d22, transparent: true, opacity: 0.15, side: THREE.DoubleSide, depthWrite: false }));
    prop.add(disc);
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 5.9, 0.12), darkMat);
      blade.rotation.z = (i / 3) * Math.PI;
      prop.add(blade);
    }
    prop.position.set(0, 0, 7.15);
    plane.add(spinner, prop);
    animated.prop = prop;
    if (spec.kind === 'twin') {
      for (const side of [-1, 1]) {
        const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.6, 4.6, 10), bodyMat);
        nacelle.rotation.x = Math.PI / 2;
        nacelle.position.set(side * spec.span * 0.27, -0.35, 1.6);
        const miniProp = new THREE.Mesh(new THREE.CircleGeometry(1.9, 20),
          new THREE.MeshBasicMaterial({ color: 0x1a1d22, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
        miniProp.position.set(side * spec.span * 0.27, -0.35, 4.05);
        plane.add(nacelle, miniProp);
      }
    }
  }
  if (spec.kind === 'float') {
    for (const side of [-1, 1]) {
      const float = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.4, 8.6, 8), accentMat);
      float.rotation.x = Math.PI / 2;
      float.position.set(side * 2.5, -3.1, 1.2);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.2, 0.24), darkMat);
      strut.position.set(side * 2.2, -1.9, 2.4);
      strut.rotation.z = side * 0.35;
      plane.add(float, strut);
    }
  }
  if (spec.cargo > 0.65) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 5.6), accentMat);
    pod.position.set(0, -1.95, 0.2);
    plane.add(pod);
  }

  // Landing gear: struts and wheels that tuck away with G.
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.1, 6), darkMat);
    strut.position.set(side * 2.1, -1.9, 1.4);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.42, 12), darkMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 2.1, -3.0, 1.4);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.46, 10), mat(0xd8d3c3));
    hub.rotation.z = Math.PI / 2;
    hub.position.copy(wheel.position);
    animated.gear.add(strut, wheel, hub);
  }
  const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.9, 6), darkMat);
  noseStrut.position.set(0, -2.0, 4.6);
  const noseWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.34, 12), darkMat);
  noseWheel.rotation.z = Math.PI / 2;
  noseWheel.position.set(0, -3.05, 4.6);
  animated.gear.add(noseStrut, noseWheel);
  plane.add(animated.gear);

  // Nav lights: red port, green starboard, white tail — instruments of the sky.
  const nav = (color, x, y, z) => {
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8),
      new THREE.MeshBasicMaterial({ color }));
    light.position.set(x, y, z);
    plane.add(light);
    return light;
  };
  animated.navRed = nav(0xff3b30, -spec.span / 2, 0.05, 1.7);
  animated.navGreen = nav(0x2ee66b, spec.span / 2, 0.05, 1.7);
  animated.navWhite = nav(0xffffff, 0, 0.6, -9.3);
  const beacon = nav(0xff9500, 0, 2.15, -1.6);
  animated.beacon = beacon;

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
