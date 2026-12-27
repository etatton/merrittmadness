// Dimensions are metres. The axle plane is XZ and the nose points towards -Z.
// Static parts are batched by finish, so a traffic car needs three draw calls.
import * as THREE from 'three';
import { cherryPicker, shuttleBus, regent, patchSedan, salvageHood, standUp } from './fleet-bodies.js';

const rubber = 0x111317,
  carbon = 0x161a22,
  trim = 0x303640,
  alloy = 0xa3aab1,
  chrome = 0xe1e5e6;
const ends = [-1, 1],
  tau = 2 * Math.PI;
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const tint = (color, k) => new THREE.Color(color).multiplyScalar(k);
const offset = (p, d) => p.map((v, i) => v + d[i]);

function batch(simple) {
  const sets = new Map();
  const tailIndices = [];
  function face(c, pts, finish = 'trim') {
    if (simple && ['paint', 'glass'].includes(finish)) finish = 'trim';
    const track = simple && finish === 'tail';
    if (track) finish = 'light';
    if (!sets.has(finish)) sets.set(finish, { pos: [], colors: [] });
    const { pos, colors } = sets.get(finish);
    const col = c.isColor ? c : new THREE.Color(c);
    for (let i = 2; i < pts.length; i++)
      for (const p of [pts[0], pts[i - 1], pts[i]]) {
        if (track) tailIndices.push(colors.length / 3);
        pos.push(...p);
        // Attenuate the lower panels where the road shades the paint.
        const bounce = finish === 'paint' ? Math.min(1, 0.39 + p[1] * 0.78) : 1;
        colors.push(col.r * bounce, col.g * bounce, col.b * bounce);
      }
  }
  function strip(c, a, b, f) {
    for (let i = 1; i < a.length; i++) face(c, [a[i - 1], b[i - 1], b[i], a[i]], f);
  }
  function box(c, x, y, z, w, h, d, f) {
    const side = (k) => [
      [x - w / 2, y - h / 2, z + (k * d) / 2],
      [x + w / 2, y - h / 2, z + (k * d) / 2],
      [x + w / 2, y + h / 2, z + (k * d) / 2],
      [x - w / 2, y + h / 2, z + (k * d) / 2],
    ];
    const a = side(-1),
      b = side(1);
    face(c, a, f);
    face(c, b, f);
    strip(c, [...a, a[0]], [...b, b[0]], f);
  }
  // A tapered cylinder, independent of the axis. Also used for suspension and rider limbs.
  function rod(c, a, b, r, R = r, n = 8, f) {
    const axis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
    const u = new THREE.Vector3(0, Math.abs(axis.y) > 0.95 ? 0 : 1, Math.abs(axis.y) > 0.95 ? 1 : 0)
      .cross(axis)
      .normalize();
    const v = u.clone().cross(axis);
    const end = (p, rad) =>
      Array.from({ length: n }, (_, i) =>
        new THREE.Vector3(...p)
          .addScaledVector(u, Math.cos((tau * i) / n) * rad)
          .addScaledVector(v, Math.sin((tau * i) / n) * rad)
          .toArray(),
      );
    const p = end(a, r),
      q = end(b, R);
    face(c, p, f);
    face(c, q, f);
    strip(c, [...p, p[0]], [...q, q[0]], f);
  }
  function oval(c, x, y, z, w, h, d, f, n = 12) {
    let prev;
    for (let iy = 0; iy <= n / 2; iy++) {
      const t = (Math.PI * 2 * iy) / n,
        ring = [];
      for (let i = 0; i <= n; i++)
        ring.push([
          x + w * Math.sin(t) * Math.cos((i * tau) / n),
          y + h * Math.cos(t),
          z + d * Math.sin(t) * Math.sin((i * tau) / n),
        ]);
      if (prev) strip(c, prev, ring, f);
      prev = ring;
    }
  }
  function build(target, state) {
    for (const [finish, { pos, colors }] of sets) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      g.computeVertexNormals();
      if (finish === 'light' && tailIndices.length) {
        // Traffic brakes share a batch with the headlamps. Update just the red
        // segments when braking changes instead of issuing an extra draw call.
        state.brakeStrip = { attr: g.getAttribute('color'), indices: tailIndices };
      }
      const opts = { side: THREE.DoubleSide, vertexColors: true };
      const paint = finish === 'paint',
        glass = finish === 'glass';
      const mat = ['trim', 'paint', 'glass'].includes(finish)
        ? new THREE.MeshStandardMaterial({
            ...opts,
            roughness: glass ? 0.12 : paint ? 0.24 : 0.49,
            metalness: glass ? 0.64 : paint ? 0.47 : 0.28,
            envMapIntensity: glass ? 0.77 : 0.62,
          })
        : new THREE.MeshBasicMaterial({ ...opts, toneMapped: false });
      if (['red', 'blue', 'tail'].includes(finish)) state[finish] = mat;
      const mesh = new THREE.Mesh(g, mat);
      mesh.name = finish;
      // Bodywork blocks the sun. Lamps and lenses sit inside that outline.
      mesh.castShadow = paint || finish === 'trim' || glass;
      target.add(mesh);
    }
  }
  return { face, box, rod, strip, oval, build, trimSize: () => sets.get('trim')?.pos.length ?? 0 };
}

// Two concentric soft-edged contact patches, with alpha in the vertex data.
function shadow(group, w, d) {
  const verts = [],
    colors = [];
  const corner = (a, r) => [
    w * r * Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.56),
    0.015,
    d * r * Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.56),
  ];
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24,
      b = (tau * (i + 1)) / 24;
    for (const [theta, r, opacity] of [
      [a, 0, 0.89],
      [a, 0.81, 0.69],
      [b, 0.81, 0.69],
      [a, 0.81, 0.69],
      [a, 1.15, 0],
      [b, 1.15, 0],
      [a, 0.81, 0.69],
      [b, 1.15, 0],
      [b, 0.81, 0.69],
    ]) {
      verts.push(...corner(theta, r));
      colors.push(0.009, 0.009, 0.015, opacity);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  g.name = 'contact-shadow';
  group.add(
    new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        side: THREE.DoubleSide,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        forceSinglePass: true,
      }),
    ),
  );
}

function wheel(model, body, state, simple, x, z, r, w) {
  const b = simple ? body : batch(false);
  const pt = (dx, dy = 0, dz = 0) => (simple ? [x + dx, r + dy, z + dz] : [dx, dy, dz]);
  if (simple) {
    b.rod(rubber, pt(-w / 2), pt(w / 2), r, r, 10);
    for (const s of x ? [Math.sign(x)] : ends)
      b.rod(0x747881, pt(s * w * 0.49), pt(s * w * 0.52), r * 0.6, r * 0.6, 8);
    return;
  }
  const bike = x === 0;
  const kind = model.name;
  const rim =
    r *
    ({ pickup: 0.594, workvan: 0.557, muscle: 0.612, hatch: 0.742, wagon: 0.743, roadster: 0.704,
       bucket: 0.57, shuttle: 0.59, luxury: 0.785, patch: 0.615 }[kind] ??
      (bike ? 0.7 : 0.69));
  // Rounded shoulders and deep inset rims.
  b.rod(rubber, pt(-w * 0.36), pt(w * 0.36), r, r, 28);
  const tire = b.trimSize();
  for (const s of ends) {
    b.rod(0x18191c, pt(s * w * 0.36), pt(s * w * 0.5), r, r * 0.89, 28);
    b.rod(0x3e4248, pt(s * w * 0.5), pt(s * w * 0.51), rim, rim, 28);
    b.rod(0x0c1014, pt(s * w * 0.51), pt(s * w * 0.515), rim * 0.92, rim * 0.92, 28);
    b.rod(
      kind === 'pickup' ? 0x191c22 : 0x565b5e,
      pt(s * w * 0.516),
      pt(s * w * 0.518),
      rim * 0.71,
      rim * 0.71,
      22,
    );
    const pos = (t, rad, lift) => pt(w * lift * s, rad * rim * Math.cos(t), rad * rim * Math.sin(t));
    if (['workvan', 'bucket', 'shuttle', 'patch'].includes(kind)) {
      b.rod(alloy, pt(s * w * 0.52), pt(s * w * 0.529), rim * 0.898, rim * 0.898, 20);
      for (let j = 0; j < 8; j++) {
        const a = (tau * j) / 8;
        b.rod(rubber, pos(a, 0.65, 0.53), pos(a, 0.65, 0.536), rim * 0.123, rim * 0.123, 6);
      }
    } else if (kind === 'pickup' || kind === 'hatch' || kind === 'muscle' || kind === 'roadster') {
      const spokes = kind === 'pickup' ? 6 : kind === 'hatch' ? 10 : 5;
      const shade =
        kind === 'hatch' ? 0xeeeeec : kind === 'roadster' ? 0xba9764 : kind === 'pickup' ? 0x2e353f : chrome;
      const width = kind === 'hatch' ? 0.104 : 0.197;
      for (let j = 0; j < spokes; j++) {
        const a = (tau * j) / spokes;
        b.face(shade, [
          pos(a - width * 1.7, 0.201, 0.565),
          pos(a - width, 0.894, 0.538),
          pos(a + width, 0.894, 0.538),
          pos(a + width * 1.7, 0.201, 0.565),
        ]);
        b.face(shade, [
          pos(a, 0.84, 0.541),
          pos(a + (0.72 * tau) / spokes, 0.84, 0.541),
          pos(a + (0.72 * tau) / spokes, 0.939, 0.541),
          pos(a, 0.939, 0.541),
        ]);
        if (kind === 'pickup')
          b.face(rubber, [
            pos(a - 0.073, 0.18, 0.568),
            pos(a - 0.073, 0.67, 0.559),
            pos(a + 0.073, 0.67, 0.559),
            pos(a + 0.073, 0.18, 0.568),
          ]);
      }
    } else if (kind === 'cafe') {
      for (let j = 0; j < 20; j++) {
        const t = (tau * j) / 20;
        b.face(chrome, [
          pos(t, 0.2, 0.55),
          pos(t + 0.19, 1, 0.54),
          pos(t + 0.22, 1, 0.54),
          pos(t + 0.064, 0.2, 0.55),
        ]);
        b.face(chrome, [
          pos(t, 0.2, 0.55),
          pos(t - 0.19, 1, 0.54),
          pos(t - 0.22, 1, 0.54),
          pos(t - 0.064, 0.2, 0.55),
        ]);
      }
    } else
      for (let j = 0; j < 7; j++) {
        const t = (tau * j) / 7;
        b.face(alloy, [
          pos(t, 0.22, 0.56),
          pos(t + 0.2, 1, 0.53),
          pos(t + 0.32, 1, 0.53),
          pos(t + 0.3, 0.22, 0.56),
        ]);
        b.face(trim, [
          pos(t - 0.08, 0.22, 0.56),
          pos(t - 0.14, 0.95, 0.53),
          pos(t + 0.02, 0.95, 0.53),
          pos(t + 0.18, 0.22, 0.56),
        ]);
      }
    b.rod(trim, pt(s * w * 0.525), pt(s * w * 0.57), rim * 0.27, rim * 0.27, 12);
    b.rod(chrome, pt(s * w * 0.57), pt(s * w * 0.575), rim * 0.13, rim * 0.13, 10);
  }
  const pivot = new THREE.Group();
  pivot.position.set(x, r, z);
  pivot.rotation.order = 'YXZ';
  pivot.userData.tire = tire; // The plain tire is all a shadow needs of a wheel.
  b.build(pivot, state);
  model.add(pivot);
  state.wheels.push(pivot);
  state.radius = r;
}

function plate({ box }, y, z, width = 0.38) {
  const u = width / 38;
  box(rubber, 0, y, z, width + 0.035, width * 0.51 + 0.03, 0.016);
  box(0xe9ece4, 0, y, z + 0.009, width, width * 0.51, 0.009);
  box(0x4da7c3, 0, y + 7.5 * u, z + 0.015, width, 3.8 * u, 0.006);
  box(0x427a99, 0, y - 8 * u, z + 0.015, width, 1.3 * u, 0.006);
  const ink = 0x112036;
  const stroke = (x, h, w, d) => box(ink, x * u, y + h * u, z + 0.017, w * u, d * u, 0.005);
  for (const x of [-13, 2]) stroke(x, 0, 1.75, 9.7);
  for (const x of [-11, -4.8, 4, 12]) stroke(x, 4, 5.8, 1.7);
  stroke(-9, 2, 1.7, 4);
  for (const x of [-11, 4]) stroke(x, 0, 5.4, 1.6);
  stroke(-10, -1.5, 1.8, 3);
  stroke(-9, -3.5, 1.8, 2.6);
  stroke(-4.8, 0, 1.75, 9);
  stroke(4, -4, 5.8, 1.7);
  stroke(14, 2, 1.75, 4);
  stroke(13, 0, 1.75, 3);
  stroke(12, -3, 1.75, 4);
}

// Cabin coordinates run from the foot of the windshield to the rear deck.
// Wheelbase is a fraction of overall length.
const chassis = {
  bucket: {
    customTrim: true, length: 6.6, width: 2.38, tire: 0.465, belt: 1.28, roof: 2.36,
    wheelbase: 0.63, cabin: [-2.37, -1.84, -0.71, -0.63], handles: [-0.85],
  },
  shuttle: {
    customTrim: true, length: 7.2, width: 2.4, tire: 0.425, belt: 1.18, roof: 2.34,
    wheelbase: 0.62, cabin: [-2.83, -2.17, -1.23, -1.14], handles: [-1.41],
  },
  luxury: {
    customTrim: true, length: 5.06, width: 2.05, tire: 0.416, belt: 1.17, roof: 1.88,
    wheelbase: 0.595, cabin: [-1.34, -0.73, 2.18, 2.45], handles: [0.06, 1.09],
  },
  patch: {
    customTrim: true, length: 4.82, width: 1.8, tire: 0.323, belt: 0.905, roof: 1.475,
    wheelbase: 0.564, cabin: [-1.21, -0.38, 0.73, 1.58], handles: [-0.02, 0.86], rise: 0.075,
  },
  coupe: {
    length: 4.56,
    width: 1.97,
    tire: 0.354,
    belt: 0.88,
    roof: 1.34,
    wheelbase: 0.62,
    cabin: [-1.065, -0.26, 0.65, 1.59],
  },
  supercar: {
    length: 4.56,
    width: 2.06,
    tire: 0.354,
    belt: 0.83,
    roof: 1.22,
    wheelbase: 0.62,
    cabin: [-1.328, -0.412, 0.29, 1.71],
  },
  suv: {
    length: 4.76,
    width: 1.99,
    tire: 0.408,
    belt: 1.04,
    roof: 1.85,
    wheelbase: 0.62,
    cabin: [-1.23, -0.59, 2.195, 2.366],
  },
  sedan: {
    length: 4.78,
    width: 1.86,
    tire: 0.354,
    belt: 0.94,
    roof: 1.49,
    wheelbase: 0.62,
    cabin: [-1.065, -0.26, 0.85, 1.55],
  },
  van: {
    length: 5.3,
    width: 2.02,
    tire: 0.377,
    belt: 1.11,
    roof: 2.31,
    wheelbase: 0.68,
    cabin: [-1.94, -1.29, 2.465, 2.636],
  },
  pickup: {
    customTrim: true,
    hoodHeight: 1.801,
    length: 5.58,
    width: 2.06,
    tire: 0.434,
    belt: 1.25,
    roof: 1.923,
    wheelbase: 0.62,
    cabin: [-1.27, -0.636, 0.736, 0.914],
    handles: [-0.067, 0.625],
  },
  workvan: {
    customTrim: true,
    hoodHeight: 1.448,
    length: 5.4,
    width: 2.02,
    tire: 0.381,
    belt: 1.11,
    roof: 2.31,
    wheelbase: 0.675,
    cabin: [-1.94, -1.29, 2.589, 2.689],
    handles: [-0.329, 0.03],
  },
  hatch: {
    customTrim: true,
    hoodHeight: 1.242,
    length: 3.94,
    width: 1.78,
    tire: 0.327,
    belt: 0.912,
    roof: 1.465,
    wheelbase: 0.64,
    cabin: [-1.158, -0.43, 1.157, 1.863],
    handles: [0.06, 0.872],
    rise: 0.046,
  },
  muscle: {
    customTrim: true,
    hoodHeight: 1.339,
    length: 4.96,
    width: 1.98,
    tire: 0.373,
    belt: 0.917,
    roof: 1.378,
    wheelbase: 0.606,
    cabin: [-0.96, -0.166, 0.816, 1.677],
    handles: [0.484],
    drop: 0.089,
  },
  roadster: {
    customTrim: true,
    length: 3.94,
    width: 1.76,
    tire: 0.318,
    belt: 0.786,
    roof: 1.217,
    wheelbase: 0.634,
    cabin: [-0.96, -0.316, 0.431, 0.819],
    handles: [0.347],
    rise: 0.058,
  },
  wagon: {
    customTrim: true,
    length: 4.84,
    width: 1.9,
    tire: 0.36,
    belt: 0.918,
    roof: 1.472,
    wheelbase: 0.614,
    cabin: [-1.164, -0.397, 1.827, 2.288],
    handles: [0.082, 1.12],
    rise: 0.079,
  },
};
chassis.police = chassis.sedan;

function noseTrim(b, kind, l, w, y, profile, paint) {
  const { box, rod, face, strip } = b;
  const muscle = kind === 'muscle',
    hatch = kind === 'hatch',
    pickup = kind === 'pickup',
    van = ['workvan', 'shuttle', 'bucket'].includes(kind);
  const classic = muscle || kind === 'roadster',
    large = pickup || van;
  const grille = large ? 0.474 : classic ? 0.224 : 0.268;
  const nose = -l;
  box(carbon, 0, y - grille / 2 - 0.091, nose - 0.024, w * 1.65, grille, 0.061);
  const bumper = large ? 0.405 : 0.295;
  box(muscle || pickup ? alloy : carbon, 0, bumper, nose - 0.029, w * 1.787, large ? 0.166 : 0.091, 0.121);
  for (let j = 0; j < 5; j++)
    box(trim, 0, y - 0.12 - j * grille * 0.19, nose - 0.059, w * 1.02, 0.016, 0.011);
  for (const s of ends) {
    if (classic) {
      for (let j = 0; j < (muscle ? 2 : 1); j++) {
        const x = s * (w * 0.71 - j * 0.185),
          h = y - 0.206;
        rod(chrome, [x, h, nose - 0.04], [x, h, nose - 0.066], 0.095, 0.093, 16);
        rod(0xffebc1, [x, h, nose - 0.066], [x, h, nose - 0.073], 0.078, 0.078, 16, 'light');
      }
    } else {
      box(0xdee6f9, s * w * 0.647, y - 0.156, nose - 0.065, w * 0.335, large ? 0.15 : 0.089, 0.021, 'light');
      box(0xff9434, s * w * 0.793, y - 0.242, nose - 0.065, w * 0.066, 0.061, 0.019, 'light');
      if (large) box(trim, s * w * 0.45, y - 0.32, nose - 0.068, 0.078, 0.466, 0.026);
    }
    if (hatch)
      for (let j = 0; j < 2; j++) {
        const x = s * (0.127 + j * 0.234);
        rod(carbon, [x, 0.456, nose - 0.016], [x, 0.456, nose - 0.112], 0.118, 0.118, 12);
        rod(0xfff9cf, [x, 0.456, nose - 0.112], [x, 0.456, nose - 0.118], 0.098, 0.098, 12, 'light');
      }
    if (muscle || hatch) {
      const band = (width) =>
        Array.from({ length: 14 }, (_, i) => {
          const z = nose + 0.015 + ((muscle ? 1.505 : 0.802) * i) / 13;
          return [s * width, profile(z).y + 0.016, z];
        });
      strip(muscle ? carbon : 0xf8f3d6, band(0.106), band(0.391));
      strip(muscle ? trim : 0xc73922, band(0.409), band(0.444));
    }
    if (large) {
      const ridge = (z, x, h) => [s * x, profile(z).y + h, z];
      const path = (x, h) => [
        ridge(-l + 0.103, x, h),
        ridge(-l + 0.502, x + 0.05, h),
        ridge(van ? -1.96 : -1.29, x + 0.102, h),
      ];
      strip(paint, path(0.363, 0.014), path(0.429, 0.068), 'paint');
      strip(paint, path(0.429, 0.068), path(0.695, 0.008), 'paint');
    }
  }
  if (muscle) {
    const ring = (z, width, h) => [
      [-width, 0.91, z],
      [-width + 0.044, h, z],
      [width - 0.044, h, z],
      [width, 0.91, z],
    ];
    strip(carbon, ring(-1.837, 0.286, 1.051), ring(-1.07, 0.305, 0.976));
    face(trim, ring(-1.07, 0.305, 0.976));
    box(rubber, 0, 0.984, -1.832, 0.467, 0.103, 0.032);
    box(alloy, 0, 1.039, -1.852, 0.486, 0.025, 0.022);
  }
}

function convertible(b, paint, foot, top) {
  const { box, rod, oval } = b;
  box(carbon, 0, 0.633, 0.095, 1.565, 0.338, 1.431);
  for (let i = 1; i < top.length; i++) rod(carbon, top[i - 1], top[i], 0.034);
  for (const s of ends) {
    const side = s > 0 ? 4 : 0;
    rod(paint, foot[side], top[side], 0.041);
    box(trim, s * 0.74, 0.788, 0.123, 0.083, 0.083, 1.312);
    const x = s * 0.36;
    // Wrap-around leather seats and polished hoops.
    oval(0x653e2d, x, 0.918, 0.323, 0.238, 0.264, 0.088);
    oval(0x301d18, x, 1.068, 0.299, 0.136, 0.134, 0.067);
    for (let j = 0; j < 10; j++) {
      const pt = (t) => [x + 0.184 * Math.cos(t), 0.914 + 0.248 * Math.sin(t), 0.51];
      rod(alloy, pt((j * Math.PI) / 10), pt(((j + 1) * Math.PI) / 10), 0.024);
    }
    box(carbon, x, 0.886, 0.512, 0.44, 0.109, 0.184);
    box(0x46332e, s * 0.697, 0.833, 0.135, 0.079, 0.057, 0.942);
    rod(trim, [-0.36, 0.939, 0.032], [-0.36 + s * 0.167, 0.919, -0.177], 0.073, 0.054);
    rod(carbon, [-0.36 + s * 0.167, 0.919, -0.177], [-0.36 + s * 0.124, 0.931, -0.311], 0.052, 0.041);
  }
  box(trim, 0, 0.851, -0.573, 1.355, 0.118, 0.165);
  for (let j = 0; j < 14; j++) {
    const grip = (t) => [
      -0.36 + 0.154 * Math.cos(t),
      0.896 + 0.143 * Math.sin(t),
      -0.311 - 0.048 * Math.sin(t),
    ];
    rod(rubber, grip((tau * j) / 14), grip((tau * (j + 1)) / 14), 0.018);
  }
  rod(0x1b2636, [-0.36, 0.756, 0.025], [-0.36, 0.994, 0.093], 0.198, 0.214, 10);
  oval(0xf1f0e9, -0.36, 1.142, 0.101, 0.153, 0.163, 0.176, 'paint', 16);
  oval(0x182538, -0.36, 1.156, 0.033, 0.161, 0.077, 0.142, 'glass', 16);
  box(paint, -0.36, 1.304, 0.092, 0.059, 0.012, 0.068, 'paint');
  box(carbon, 0, 0.827, 0.726, 1.369, 0.064, 0.224);
  for (let j = -9; j <= 9; j++) box(trim, j * 0.061, 0.861, 0.72, 0.02, 0.015, 0.143);
}

function ladderRack({ box }, roof) {
  const straps = [-0.99, 1.947],
    base = roof + 0.148;
  for (const z of [...straps, 0.415]) {
    box(carbon, 0, base - 0.045, z, 1.976, 0.09, 0.106);
    for (const s of ends) {
      box(trim, s * 0.734, roof + 0.01, z, 0.142, 0.136, 0.165);
      box(carbon, s * 0.929, base + 0.032, z, 0.054, 0.156, 0.111);
    }
  }
  // Two stacks. Each extension ladder has a pair of beams, a sliding inner
  // section, cross rungs, dark end shoes and a distinct stripe on each tip.
  const beams = [0xc54b14, 0xafb9bf, 0xf2b319, 0xb8c1c8, 0xe05516];
  for (const s of ends) {
    const mid = s * 0.467;
    for (let level = 0; level < 5; level++) {
      const y = base + 0.059 + level * 0.118;
      const z = 0.276 + 0.02 * (level % 2),
        length = 4.979 - 0.087 * level;
      for (const side of ends) {
        const x = mid + side * 0.315;
        box(beams[level], x, y, z, 0.062, 0.095, length);
        box(alloy, x - side * 0.05, y + 0.028, z - 0.074, 0.042, 0.052, length - 0.401);
        for (const dir of ends) {
          const end = z + (dir * length) / 2;
          box(carbon, x, y, end, 0.075, 0.116, 0.066);
          box(level % 2 === 0 ? 0xff9c16 : 0xe5eeef, x, y, end + dir * 0.035, 0.048, 0.062, 0.009);
        }
      }
      for (let j = 0; j < 16; j++) {
        const rung = z + ((j - 7.5) * (length - 0.276)) / 15;
        box(j === 15 ? beams[level] : 0x657487, mid, y - 0.012, rung, 0.598, 0.038, 0.046);
        if (level === 4) box(carbon, mid, y + 0.009, rung, 0.434, 0.012, 0.043);
      }
    }
    for (const z of straps) {
      box(0x14253a, mid, base + 0.59, z, 0.749, 0.02, 0.078);
      for (const side of ends) {
        const x = mid + side * 0.365;
        box(0x172d47, x, base + 0.293, z, 0.019, 0.588, 0.078);
        box(0xf48418, x + side * 0.013, base + 0.175, z, 0.018, 0.13, 0.063);
        box(alloy, x + side * 0.018, base + 0.202, z, 0.026, 0.036, 0.084);
      }
    }
  }
}

function workBody(b, l, roof, paint) {
  const { box, face, rod } = b;
  ladderRack(b, roof);
  // Double rear doors. Each panel follows the slight rake in the van body.
  const rear = (x, y, d) => [x, y, l + 0.011 - 0.086 * Math.max(0, y - 1.11) + d];
  face(trim, [
    rear(-0.011, 1.08, 0.008),
    rear(0.011, 1.08, 0.008),
    rear(0.011, 2.232, 0.008),
    rear(-0.011, 2.232, 0.008),
  ]);
  box(trim, 0, 0.838, l + 0.012, 0.022, 0.57, 0.025);
  box(carbon, 0, 0.429, l + 0.019, 1.91, 0.23, 0.162);
  box(trim, 0, 0.542, l + 0.038, 1.866, 0.037, 0.203);
  box(carbon, 0, 0.339, l + 0.137, 0.937, 0.056, 0.165);
  box(carbon, 0, 0.807, l + 0.02, 0.548, 0.279, 0.033);
  plate(b, 0.797, l + 0.041, 0.411);
  box(0xff2634, 0, roof - 0.109, l - 0.058, 0.463, 0.039, 0.043, 'tail');
  box(carbon, 0.13, 1.087, l + 0.052, 0.157, 0.053, 0.083);
  for (const s of ends) {
    function panel(x1, x2, y1, y2, col, d, f) {
      face(col, [rear(s * x1, y1, d), rear(s * x2, y1, d), rear(s * x2, y2, d), rear(s * x1, y2, d)], f);
    }
    panel(0.054, 0.754, 1.209, 2.091, trim, 0.009);
    panel(0.083, 0.725, 1.237, 2.063, 0x182633, 0.019, 'glass');
    panel(0.084, 0.723, 1.853, 1.895, 0x2c4250, 0.023, 'glass');
    panel(0.767, 0.872, 1.018, 1.758, carbon, 0.022);
    panel(0.778, 0.861, 1.276, 1.742, 0xf91d27, 0.026, 'tail');
    panel(0.778, 0.861, 1.14, 1.26, 0xecf2ef, 0.027, 'light');
    panel(0.778, 0.861, 1.038, 1.126, 0xf91d27, 0.027, 'tail');
    for (const y of [0.697, 1.869]) {
      const [x, , z] = rear(s * 0.748, y, 0.038);
      box(alloy, x, y, z, 0.167, 0.042, 0.046);
      rod(trim, [s * 0.82, y - 0.042, z], [s * 0.82, y + 0.042, z], 0.024);
    }
    // Side-panel embossing, sliding door track and rocker trim.
    const inset = (z, y, d) => [s * (0.887 + d), y, z];
    const panelSide = (z1, z2, y1, y2, c, d) =>
      face(c, [inset(z1, y1, d), inset(z2, y1, d), inset(z2, y2, d), inset(z1, y2, d)]);
    panelSide(-0.05, 2.228, 1.223, 2.043, 0xadb1b5, 0.009);
    panelSide(-0.03, 2.208, 1.242, 2.02, paint, 0.013);
    panelSide(1.169, 1.182, 1.134, 2.211, trim, 0.016);
    box(trim, s * 1.004, 0.935, 1.758, 0.033, 0.047, 1.24);
    box(carbon, s * 0.984, 0.551, -0.024, 0.049, 0.131, 2.647);
    box(0xd92337, s * 0.741, 0.441, l + 0.103, 0.21, 0.066, 0.021, 'tail');
    box(0xd8d9d1, s * 0.487, 0.791, l + 0.047, 0.332, 0.083, 0.021);
    for (let i = 0; i < 3; i++)
      box(i === 1 ? 0xeeeeee : 0xd83b31, s * (0.384 + i * 0.096), 0.793, l + 0.061, 0.09, 0.061, 0.011);
  }
}

function pickupBody(b, l, roof, paint) {
  const { box, rod, face } = b;
  const center = (l - 0.14 + 0.965) / 2,
    depth = l - 0.14 - 0.965;
  // Ribbed, recessed bed liner with wheel tubs and tie-downs.
  box(carbon, 0, 0.766, center, 1.878, 0.081, depth + 0.041);
  for (let i = -7; i <= 7; i++) box(0x28313b, i * 0.099, 0.811, center, 0.033, 0.017, depth);
  box(trim, 0, 1.015, 0.965, 1.871, 0.496, 0.064);
  box(carbon, 0, 1.012, l - 0.144, 1.86, 0.505, 0.036);
  box(carbon, 0, 1.242, l - 0.081, 1.898, 0.043, 0.168);
  box(0xff1d2d, 0, roof - 0.073, 0.771, 0.453, 0.04, 0.051, 'tail');
  for (const s of ends) {
    box(carbon, s * 0.887, 1.013, center, 0.107, 0.49, depth + 0.027);
    box(carbon, s * 0.913, 1.25, center, 0.126, 0.034, depth + 0.03);
    box(0x20242a, s * 0.759, 0.89, 1.728, 0.222, 0.168, 0.859);
    box(0x30343e, s * 0.759, 0.983, 1.728, 0.222, 0.042, 0.703);
    for (const z of [1.18, 2.407]) box(trim, s * 0.791, 1.207, z, 0.091, 0.05, 0.043);
    rod(trim, [s * 0.272, 1.248, 0.923], [s * 0.272, 1.862, 0.763], 0.024);
    box(carbon, s * 1.003, 0.311, -0.173, 0.203, 0.087, 2.062);
    box(alloy, s * 1.081, 0.351, -0.173, 0.059, 0.012, 2.028);
    box(trim, s * 0.821, 0.942, l + 0.019, 0.212, 0.524, 0.089);
    box(0xed2030, s * 0.821, 1.056, l + 0.066, 0.167, 0.235, 0.032, 'tail');
    box(0x851521, s * 0.821, 1.058, l + 0.084, 0.082, 0.16, 0.012);
    box(0xff5444, s * 0.821, 1.125, l + 0.096, 0.105, 0.023, 0.011, 'tail');
    box(0xed2030, s * 0.821, 0.774, l + 0.066, 0.167, 0.128, 0.032, 'tail');
    box(0xffeee6, s * 0.821, 0.887, l + 0.063, 0.167, 0.088, 0.022, 'light');
    box(carbon, s * 0.69, 1.005, l + 0.014, 0.014, 0.412, 0.019);
    box(carbon, s * 0.812, 0.286, 2.246, 0.324, 0.326, 0.046);
    face(trim, [
      [s * 0.656, 0.752, l + 0.019],
      [s * 0.589, 0.7, l + 0.019],
      [s * 0.218, 0.7, l + 0.019],
      [s * 0.218, 0.732, l + 0.019],
    ]);
  }
  box(0x1b2530, 0, 1.112, l + 0.025, 0.349, 0.079, 0.046);
  box(alloy, 0, 1.118, l + 0.054, 0.232, 0.027, 0.017);
  box(carbon, 0, 0.429, l + 0.044, 1.931, 0.228, 0.144);
  box(alloy, 0, 0.483, l + 0.087, 1.916, 0.073, 0.089);
  box(trim, 0, 0.584, l + 0.042, 1.908, 0.069, 0.161);
  box(carbon, 0, 0.539, l + 0.131, 0.531, 0.285, 0.063);
  plate(b, 0.53, l + 0.167);
  box(rubber, 0, 0.257, l + 0.087, 0.126, 0.112, 0.266);
  rod(chrome, [0, 0.256, l + 0.201], [0, 0.333, l + 0.201], 0.034);
}

function rearTrim(b, kind, l, w, rear, roof, c2, c3, paint) {
  const { box, rod, face } = b;
  if (kind === 'workvan') return workBody(b, l, roof, paint);
  if (kind === 'pickup') return pickupBody(b, l, roof, paint);
  const muscle = kind === 'muscle',
    wagon = kind === 'wagon',
    hatch = kind === 'hatch',
    roadster = kind === 'roadster';
  const lamp = rear - 0.166;
  const edge = w - 0.124;
  box(carbon, 0, 0.241, l + 0.024, w * 1.75, 0.146, 0.117);
  box(0x14151b, 0, rear - 0.367, l + 0.01, 0.476, 0.236, 0.046);
  plate(b, rear - 0.371, l + 0.044, 0.356);
  if (muscle) {
    for (const s of ends) {
      for (let j = 0; j < 3; j++) {
        const x = s * (0.992 + j * 0.001);
        const z = 0.754 + j * 0.111;
        face(carbon, [
          [x, 0.523, z - 0.116],
          [x, 0.692, z],
          [x, 0.692, z + 0.056],
          [x, 0.523, z - 0.055],
        ]);
      }
    }
    box(alloy, 0, 0.371, l + 0.021, 1.816, 0.116, 0.108);
    box(chrome, 0, lamp, l + 0.013, 1.699, 0.262, 0.047);
    box(rubber, 0, lamp, l + 0.042, 1.661, 0.224, 0.022);
    // Rear deck stripes and layered rear-glass sunshade.
    const paintPoint = (x, z) => [x, 0.938 + (0.095 * (z - 0.15)) / (l - 0.15), z];
    for (const s of ends) {
      for (const [a, d] of [
        [0.105, 0.397],
        [0.414, 0.455],
      ])
        face(carbon, [
          paintPoint(s * a, c3),
          paintPoint(s * d, c3),
          paintPoint(s * d, l),
          paintPoint(s * a, l),
        ]);
      box(carbon, s * 0.246, rear - 0.034, l + 0.019, 0.289, 0.079, 0.033);
      for (let j = 0; j < 3; j++) {
        const x = s * (0.364 + j * 0.157);
        box(0x861823, x, lamp, l + 0.062, 0.134, 0.184, 0.038);
        box(0xfa1c25, x, lamp, l + 0.088, 0.105, 0.148, 0.028, 'tail');
        box(0xff4e24, x, lamp + 0.05, l + 0.105, 0.105, 0.018, 0.01, 'tail');
      }
    }
    for (let i = 0; i < 6; i++) {
      const t = 0.112 + i * 0.14;
      box(
        carbon,
        0,
        roof - 0.024 - (roof - rear - 0.013) * t,
        c2 + (c3 - c2) * t,
        1.398 + 0.244 * t,
        0.019,
        0.109,
      );
    }
    box(carbon, 0, rear + 0.025, l - 0.043, 1.729, 0.058, 0.089);
  }
  if (hatch || wagon) {
    const span = hatch ? 1.604 : 1.547;
    const rise = hatch ? 0.103 : 0.023;
    const z = c2 + (hatch ? 0.111 : 0.052);
    box(carbon, 0, roof + rise, z, span, 0.055, 0.225);
    box(hatch ? paint : carbon, 0, roof + rise + 0.03, z, span, 0.029, 0.197, 'paint');
    box(0xf41e2e, 0, roof + rise, z + 0.114, 0.383, 0.025, 0.016, 'tail');
    for (const s of ends) {
      box(carbon, s * 0.563, roof + rise * 0.41, c2, 0.094, rise + 0.137, 0.141);
      if (hatch) {
        box(carbon, s * 0.796, roof + 0.089, z, 0.031, 0.159, 0.272);
        box(0xb22b28, s * 0.703, 0.216, 1.638, 0.272, 0.22, 0.023);
        box(carbon, s * 0.873, 0.278, -0.02, 0.064, 0.128, 1.747);
      }
      const glassLine = (t, x, d) => [
        s * (x + 0.114 * t),
        roof - 0.05 + (rear - roof + 0.062) * t,
        c2 + (c3 - c2) * t + d,
      ];
      face(carbon, [
        glassLine(0.19, 0.517, 0.029),
        glassLine(0.19, 0.633, 0.029),
        glassLine(1, 0.633, 0.029),
        glassLine(1, 0.517, 0.029),
      ]);
      face(
        0xfa162a,
        [
          glassLine(0.207, 0.545, 0.037),
          glassLine(0.207, 0.606, 0.037),
          glassLine(0.98, 0.606, 0.037),
          glassLine(0.98, 0.545, 0.037),
        ],
        'tail',
      );
    }
    rod(carbon, [0, rear + 0.059, c3 - 0.021], [0.52, rear + 0.127, c3 - 0.086], 0.016);
    box(trim, 0, rear - 0.132, l + 0.031, edge * 2, 0.039, 0.051);
  }
  if (roadster) {
    box(0xff1429, 0, rear + 0.016, l - 0.206, 0.395, 0.04, 0.029, 'tail');
    box(carbon, 0, rear - 0.252, l + 0.021, 0.48, 0.026, 0.036);
    for (const s of ends)
      rod(chrome, [s * 0.608, rear + 0.012, l - 0.162], [s * 0.668, rear - 0.009, l - 0.682], 0.014);
    for (const z of [l - 0.217, l - 0.353, l - 0.489, l - 0.623])
      rod(
        alloy,
        [-0.625, rear + 0.047 - (l - z) * 0.063, z],
        [0.625, rear + 0.047 - (l - z) * 0.063, z],
        0.011,
      );
  }
  for (const s of ends) {
    if (roadster) {
      const x = s * 0.542;
      rod(trim, [x, lamp, l + 0.009], [x, lamp, l + 0.045], 0.127, 0.127, 24);
      rod(0xfa152c, [x, lamp, l + 0.048], [x, lamp, l + 0.069], 0.098, 0.098, 24, 'tail');
      rod(0x501b23, [x, lamp, l + 0.072], [x, lamp, l + 0.074], 0.051, 0.051, 20);
      box(0xc32520, s * 0.373, lamp, l + 0.032, 0.118, 0.062, 0.037, 'tail');
    }
    if (hatch || wagon) {
      const x = s * (edge - 0.198);
      box(carbon, x, lamp + 0.05, l + 0.014, 0.39, 0.173, 0.067);
      box(0xf92128, x, lamp + 0.091, l + 0.051, 0.337, 0.052, 0.021, 'tail');
      box(0xf92128, s * (edge - 0.091), lamp + 0.029, l + 0.051, 0.121, 0.073, 0.023, 'tail');
      box(0xdce3e9, s * (edge - 0.262), lamp + 0.029, l + 0.054, 0.174, 0.033, 0.018, 'light');
    }
    const x = s * (hatch ? 0.097 : edge - 0.179);
    rod(alloy, [x, 0.245, l + 0.064], [x, 0.245, l + 0.13], 0.079, 0.074, 16);
    rod(0x0c0d11, [x, 0.245, l + 0.131], [x, 0.245, l + 0.133], 0.058, 0.058, 16);
  }
}

function car(model, b, state, kind, color, simple) {
  const { box, face, strip, rod } = b;
  const suv = kind === 'suv',
    workvan = kind === 'workvan',
    pickup = kind === 'pickup',
    van = kind === 'van' || workvan;
  const truck = kind === 'bucket' || kind === 'shuttle';
  const luxury = kind === 'luxury';
  const utility = suv || van || pickup || luxury || truck;
  const patrol = kind === 'police',
    exotic = kind === 'supercar';
  const race = kind === 'coupe' || exotic;
  const config = chassis[kind] || chassis.coupe;
  const {
    length,
    width,
    tire: r,
    belt,
    roof,
    cabin: [c0, c1, c2, c3],
  } = config;
  const l = length / 2,
    w = width / 2;
  const ax = l * config.wheelbase;
  const rear = utility ? belt : belt + (config.rise ?? 0.095);
  const nose = utility ? belt - 0.065 : belt - (config.drop ?? 0.15);
  const bot = utility ? 0.295 : 0.165;
  const paint = patrol ? 0x11131a : color;
  const dark = tint(paint, 0.48),
    edge = tint(paint, 1.22);
  const wheelW = utility ? 0.3 : 0.274;
  shadow(model, w * 1.25, l * 1.09);
  for (const s of ends)
    for (const end of ends) wheel(model, b, state, simple, s * (w - wheelW * 0.57), end * ax, r, wheelW);
  // Traffic wheels share one mesh with the body. Record their span before
  // adding the body so they move with each axle instead of folding like tin.
  if (simple) state.tireSpan = b.trimSize();

  // Each sill follows the top half of both wheel arches. The narrow transverse
  // facets along the shoulder create a continuous reflection down the car.
  const stations = [-l, -l + 0.09, -l + 0.24, -0.77, 0.0, 0.8, l - 0.23, l - 0.095, l];
  if (kind === 'patch') stations.push(-1.21, -0.82, 0.09, 0.98, 1.58);
  const open = pickup ? [0.965, l - 0.14] : kind === 'roadster' ? [-0.59, 0.79] : null;
  if (open) stations.push(...open);
  if (!simple) {
    const gap = ax - r - 0.035;
    // Close the undertray and the inside of the wheel wells.
    box(0x090a0b, 0, bot + 0.19, 0, w * 2 - wheelW * 2.28, 0.38, 2 * l - 0.27);
    box(dark, 0, bot + 0.088, 0, 2 * w - 0.138, 0.198, 2 * gap, 'paint');
    for (const s of ends) {
      box(rubber, 0, r + 0.045, s * ax, 2 * w - wheelW * 2.28, 2 * r, 0.826);
      for (const d of ends) stations.push(s * ax + d * (r + 0.051));
    }
  }
  for (const end of ends) {
    const steps = simple ? 4 : 12;
    for (let i = 0; i <= steps; i++) stations.push(end * ax + (r + 0.035) * Math.cos((Math.PI * i) / steps));
  }
  let prev;
  function profile(z) {
    const dz = Math.abs(Math.abs(z) - ax);
    const arch = r + 0.035;
    const curve = Math.abs(z) > l - 0.24 ? Math.pow((Math.abs(z) - l + 0.24) / 0.24, 2) : 0;
    const side = w - (utility ? 0.07 : 0.125) * curve - (race ? 0.044 : 0.019) * Math.max(0, 1 - Math.abs(z));
    const y =
      belt +
      Math.max(0, (z - 0.15) / (l - 0.15)) * (rear - belt) -
      Math.max(0, (-z - ax) / (l - ax)) ** 1.45 * (belt - nose);
    const low =
      dz <= arch + 0.0001
        ? r + Math.sqrt(Math.max(0, arch ** 2 - dz ** 2))
        : bot + (utility ? 0 : Math.max(0, Math.abs(z) - l + 0.286) * 0.072);
    return { side, y, low };
  }
  for (const z of stations.sort((a, b) => a - b)) {
    const { side, y, low } = profile(z);
    const sections = ends.map((s) => {
      const p = (x, h) => [s * x, h, z];
      const under = low + 0.27 * (y - low);
      return [
        p(side - 0.125, low),
        p(side - 0.013, low),
        p(side - 0.028, under),
        p(side, y - 0.096),
        p(side - 0.012, y - 0.064),
        p(side - 0.047, y - 0.025),
        p(side - 0.107, y),
        p(side * 0.62, y + 0.009),
        p(0, y + 0.012),
      ];
    });
    if (prev)
      for (let k = 0; k < 2; k++) {
        const a = prev[k],
          q = sections[k];
        const recess = open && z > open[0] && z <= open[1];
        // The donor hood, trunk and two doors follow the body loft. New
        // finishes only repaint the original panels of this old sedan.
        const donor = kind === 'patch';
        const door = donor && (k ? z > 0.09 && z <= 0.98 : z > -0.82 && z <= 0.09);
        const flank = door ? (k ? 0x38647d : 0x9c3430) : paint;
        const deck = donor && z <= -1.21 ? salvageHood : donor && z > 1.58 ? 0x327069 : paint;
        if (simple) {
          const end = recess ? 6 : 8;
          strip(flank, [a[1], a[4]], [q[1], q[4]], 'paint');
          strip(deck, [a[4], a[end]], [q[4], q[end]], 'paint');
        } else {
          const finishes = [carbon, door ? tint(flank, 0.48) : dark, flank, flank, door ? flank : edge, flank, deck, deck];
          for (let i = 0; i < (recess ? 6 : 8); i++)
            face(finishes[i], [a[i], q[i], q[i + 1], a[i + 1]], i ? 'paint' : 'trim');
        }
      }
    prev = sections;
  }
  // Front and rear valances, stepped out from the end caps.
  for (const s of ends) {
    const z = l * s,
      { side, y } = profile(z);
    const half = side - 0.015;
    const valance = kind === 'patch' && s > 0 ? 0x858991 : paint;
    box(valance, 0, (y + bot) / 2, z - s * 0.066, half * 2, y - bot, 0.133, 'paint');
    box(carbon, 0, bot + 0.035, z - s * 0.073, 2 * half + 0.044, 0.087, 0.215);
    if (s < 0) {
      if (config.customTrim) {
        noseTrim(b, kind, l, w, nose, profile, paint);
        continue;
      }
      box(carbon, 0, nose - 0.29, z - 0.009, 1.52, 0.232, 0.037);
      for (const k of ends) {
        face(
          0xe0f5ff,
          [
            [k * 0.34, nose - 0.135, z - 0.036],
            [k * 0.78, nose - 0.067, z - 0.036],
            [k * 0.78, nose - 0.158, z - 0.036],
            [k * 0.41, nose - 0.184, z - 0.036],
          ],
          'light',
        );
        if (!simple) {
          box(trim, k * 0.46, nose - 0.298, z - 0.037, 0.034, 0.228, 0.022);
          for (let j = 0; j < 3; j++)
            box(trim, k * 0.616, nose - 0.23 - j * 0.059, z - 0.033, 0.224, 0.019, 0.027);
        }
      }
    }
  }
  // The cabin is a separate loft, with inset window seams and painted pillars.
  const glass = 0x142331,
    pane = 0x243749;
  state.hood = [0, config.hoodHeight ?? roof - (van ? 0.39 : utility ? 0.21 : 0.162), c0 - 0.03];
  function section(z, y, width) {
    return [
      [-width, y - 0.052, z],
      [-width * 0.86, y - 0.012, z],
      [0, y, z],
      [width * 0.86, y - 0.012, z],
      [width, y - 0.052, z],
    ];
  }
  const a = section(c0, profile(c0).y + 0.038, w * 0.873);
  const m = section(c1, roof - 0.024, w * (utility ? 0.865 : 0.715));
  const n = section(c2, roof - 0.019, w * (utility ? 0.865 : 0.72));
  const e = section(c3, profile(c3).y + 0.038, w * 0.862);
  strip(pane, a, m, 'glass');
  if (kind === 'roadster') {
    convertible(b, paint, a, m);
  } else {
    const topcoat = luxury ? carbon : paint;
    strip(topcoat, m, section((c1 + c2) / 2, roof, w * (utility ? 0.88 : 0.736)), 'paint');
    strip(topcoat, section((c1 + c2) / 2, roof, w * (utility ? 0.88 : 0.736)), n, 'paint');
    strip(van ? paint : glass, n, e, van ? 'paint' : 'glass');
    if (!simple) {
      for (const [start, end] of [
        [n, e],
        [m, a],
      ]) {
        const upper = start.map((p, i) => lerp(p, end[i], 0.045));
        strip(
          carbon,
          start.map((p) => offset(p, [0, 0.003, 0])),
          upper.map((p) => offset(p, [0, 0.003, 0])),
        );
      }
      if (race)
        for (let j = 1; j <= 7; j++) {
          const line = (t) => n.map((p, i) => offset(lerp(p, e[i], t), [0, 0.005, 0.001]));
          const t = 0.1 + j * 0.103;
          strip(exotic ? carbon : 0x25313c, line(t), line(t + (exotic ? 0.063 : 0.009)));
        }
    }
  }
  for (const s of ends) {
    const i = s === 1 ? 4 : 0;
    const front = a[i],
      back = e[i],
      top = m[i],
      end = n[i];
    const base = (z) => [w * 0.876 * s, profile(z).y + 0.012, z];
    const mid1 = base(c1),
      mid2 = base(c2);
    if (kind !== 'roadster') {
      face(pane, [front, top, mid1], 'glass');
      face(van ? paint : glass, [mid1, top, end, mid2], van ? 'paint' : 'glass');
      face(van ? paint : glass, [mid2, end, back], van ? 'paint' : 'glass');
      function pillar(start, end, t, col) {
        const out = (p) => offset(p, [0.009 * s, 0.009, 0]);
        face(
          col,
          [out(start), out(end), out(offset(end, [0, 0, t])), out(offset(start, [0, 0, t]))],
          'paint',
        );
      }
      pillar(front, top, 0.064, luxury ? carbon : paint);
      pillar(back, end, -(utility ? 0.108 : 0.169), luxury ? carbon : paint);
      if (luxury) pillar(lerp(mid1, mid2, 0.69), lerp(top, end, 0.69), 0.09, carbon);
      const split = kind === 'patch' ? 0.42 : van ? 0.29 : utility ? 0.39 : 0.65;
      if (van)
        face(
          glass,
          [mid1, top, lerp(top, end, split), lerp(mid1, mid2, split)].map((p) =>
            offset(p, [s * 0.006, 0, 0]),
          ),
          'glass',
        );
      if (!truck) pillar(lerp(mid1, mid2, split), lerp(top, end, split), 0.075, carbon);
      if (simple) continue;
      if (suv || kind === 'wagon') {
        pillar(lerp(mid1, mid2, 0.741), lerp(top, end, 0.741), 0.063, paint);
        const rail = s * (suv ? 0.716 : 0.562);
        rod(carbon, [rail, roof + 0.048, c1 + 0.12], [rail, roof + 0.048, c2 - 0.095], 0.033);
        for (const z of [c1 + 0.18, c2 - 0.16]) box(trim, rail, roof, z, 0.085, 0.12, 0.18);
      }
    }
    if (simple) continue;
    const mirror = w + 0.081;
    if (truck) {
      rod(carbon, [s * w * 0.84, belt + 0.08, c0], [s * mirror, belt + 0.18, c0 + 0.17], 0.039);
      box(carbon, s * mirror, belt + 0.28, c0 + 0.17, 0.21, 0.39, 0.15);
      box(0x75879a, s * mirror, belt + 0.28, c0 + 0.25, 0.18, 0.35, 0.02);
      box(carbon, s * w, belt - 0.13, config.handles[0], 0.04, 0.05, 0.2);
      continue;
    }
    rod(carbon, [s * w * 0.825, belt + 0.017, -0.72], [s * mirror, belt + 0.105, -0.695], 0.033);
    if (workvan || pickup) {
      box(carbon, s * mirror, belt + 0.186, -0.708, 0.194, 0.253, 0.134);
      box(0x546c7e, s * mirror, belt + 0.195, -0.633, 0.176, 0.196, 0.019);
      box(0xf7a62b, s * mirror, belt + 0.134, -0.781, 0.133, 0.031, 0.026, 'light');
    } else {
      rod(
        carbon,
        [s * (mirror - 0.104), belt + 0.112, -0.707],
        [s * (mirror + 0.088), belt + 0.118, -0.707],
        0.058,
        0.048,
        8,
      );
      box(paint, s * mirror, belt + 0.145, -0.704, 0.187, 0.044, 0.121, 'paint');
      box(0x4b6274, s * mirror, belt + 0.117, -0.647, 0.164, 0.068, 0.012);
    }
    box(carbon, s * (w - 0.035), bot + 0.015, 0, 0.091, 0.079, 2 * (ax - r - 0.04));
    for (const z of config.handles ?? (race ? [0.47] : [0.042, 1.025])) {
      box(utility ? carbon : dark, s * profile(z).side, belt - 0.145, z, 0.03, 0.035, 0.17);
    }
    // Flush door shut lines follow the taper between the arches.
    const doorPoint = (z, dy, x) => [s * (profile(z).side + x), profile(z).y + dy, z];
    for (const seam of race || kind === 'roadster' || kind === 'muscle'
      ? [
          [-0.838, -0.792, -0.729],
          [0.286, 0.473, 0.68],
        ]
      : [
          [-0.838, -0.792, -0.729],
          [0.075, 0.093, 0.107],
          [0.905, 0.996, 1.18],
        ]) {
      const path = (t) => [
        doorPoint(seam[0] + t, -0.481, -0.011),
        doorPoint(seam[1] + t, -0.089, 0.002),
        doorPoint(seam[2] + t, -0.041, -0.016),
      ];
      strip(dark, path(0), path(0.011));
    }
    if (race) {
      // Air scoops behind the doors and the hood's pressed ridges.
      const scoop = [
        [w - 0.037, 0.385, 0.408],
        [w - 0.019, 0.57, 0.582],
        [w + 0.002, 0.694, 0.938],
        [w + 0.007, 0.411, 1.007],
        [w - 0.007, 0.356, 0.963],
      ].map(([x, y, z]) => [s * x, y, z]);
      face(rubber, scoop);
      const inset = scoop.map((p) => lerp(p, [s * (w - 0.013), 0.528, 0.86], 0.25));
      strip(trim, scoop.slice(1, 4), inset.slice(1, 4));
      strip(edge, scoop.slice(3), inset.slice(3), 'paint');
      if (exotic) {
        const brace = [
          end,
          offset(end, [s * 0.016, 0.052, 0]),
          offset(back, [s * 0.046, 0.075, 0.145]),
          offset(back, [s * 0.084, 0, 0.139]),
        ];
        face(paint, brace, 'paint');
        face(
          dark,
          [end, offset(end, [-s * 0.124, 0.043, 0]), offset(back, [-s * 0.021, 0.045, 0.127]), back],
          'paint',
        );
      }
      const ridge = (z, x, k) => [s * x, profile(z).y + k, z];
      const zs = [-l + 0.12, -l + 0.46, -ax, c0 - 0.025];
      const crease = (dx, k) => zs.map((z, i) => ridge(z, 0.448 + i * 0.053 + dx, k));
      strip(edge, crease(0.0, 0.012), crease(0.043, 0.048), 'paint');
      strip(paint, crease(0.043, 0.048), crease(0.134, 0.011), 'paint');
      for (let j = 0; j < 4; j++) {
        const z = -1.625 + j * 0.065;
        face(carbon, [
          ridge(z, 0.23, 0.02),
          ridge(z, 0.435, 0.019),
          ridge(z + 0.034, 0.451, 0.019),
          ridge(z + 0.034, 0.24, 0.02),
        ]);
      }
    }
  }

  if (kind === 'bucket') {
    const pail = new THREE.Group(), plastic = batch(simple);
    cherryPicker(b, paint, plastic);
    plastic.build(pail, {});
    pail.name = 'Five-gallon pail';
    pail.position.set(0.3, 2.11, 3.43);
    state.pail = pail;
    model.add(pail);
    plate(b, 0.72, l + 0.075);
    return;
  }
  if (kind === 'shuttle') {
    shuttleBus(b, paint);
    plate(b, 0.68, l + 0.055);
    return;
  }
  if (luxury) {
    regent(b, paint);
    plate(b, 0.744, l + 0.044);
    return;
  }
  if (kind === 'patch') {
    patchSedan(b);
    plate(b, 0.675, l + 0.056);
    return;
  }
  if (config.customTrim) {
    rearTrim(b, kind, l, w, rear, roof, c2, c3, paint);
    return;
  }
  const lightY = rear - 0.125;
  box(0x10131a, 0, lightY, l + 0.014, 1.673, 0.203, 0.059);
  for (const s of ends) {
    if (exotic) {
      for (let j = 0; j < 3; j++) {
        const x = s * (0.438 + j * 0.146);
        face(
          0xff1931,
          [
            [x - 0.044, lightY - 0.074, l + 0.065],
            [x + 0.012, lightY - 0.074, l + 0.065],
            [x + 0.087, lightY + 0.066, l + 0.065],
            [x + 0.025, lightY + 0.066, l + 0.065],
          ],
          'tail',
        );
      }
    } else {
      box(0xff2533, s * 0.57, lightY + 0.034, l + 0.049, 0.489, 0.041, 0.023, 'tail');
      box(0xff4156, s * 0.731, lightY - 0.027, l + 0.049, 0.167, 0.053, 0.022, 'tail');
      if (!simple) {
        box(0xff6838, s * 0.572, lightY + 0.047, l + 0.064, 0.486, 0.011, 0.01, 'tail');
        box(0xff4156, s * 0.798, lightY - 0.003, l + 0.061, 0.034, 0.036, 0.019, 'tail');
        box(0x750e15, s * 0.728, lightY - 0.052, l + 0.068, 0.16, 0.011, 0.008, 'tail');
      }
    }
    if (simple) continue;
    if (race) {
      // Taper the bumper into a pair of black extractor ducts.
      const corner = (x, y, depth) => [s * x, y, l + depth];
      const top = [corner(0.295, rear - 0.232, 0.009), corner(0.81, rear - 0.232, 0.012)];
      const lip = [corner(0.351, bot + 0.263, 0.041), corner(0.836, bot + 0.263, 0.042)];
      const base = [corner(0.304, bot + 0.185, 0.008), corner(0.83, bot + 0.185, 0.009)];
      strip(paint, top, lip, 'paint');
      strip(dark, lip, base, 'paint');
      face(carbon, [
        corner(0.567, rear - 0.253, 0.02),
        corner(0.773, rear - 0.253, 0.022),
        corner(0.775, bot + 0.298, 0.068),
        corner(0.695, bot + 0.298, 0.068),
      ]);
      for (let j = 0; j < 3; j++)
        box(
          trim,
          s * (0.69 + j * 0.012),
          rear - 0.289 - j * 0.054,
          l + 0.048 + j * 0.009,
          0.14 - 0.028 * j,
          0.013,
          0.021,
        );
    }
    box(0xe9e5de, s * (exotic ? 0.279 : 0.543), lightY - 0.039, l + 0.048, 0.158, 0.021, 0.019, 'light');
    box(0x700819, s * 0.85, lightY, l - 0.017, 0.028, 0.106, 0.124);
    box(0x9b1219, s * 0.714, bot + 0.222, l + 0.029, 0.152, 0.033, 0.012);
    for (let j = 0; j < (race ? 2 : 1); j++) {
      const x = s * (0.61 + j * 0.147);
      rod(alloy, [x, bot + 0.106, l - 0.075], [x, bot + 0.106, l + 0.085], 0.072, 0.068, 14);
      rod(0x08090c, [x, bot + 0.106, l + 0.086], [x, bot + 0.106, l + 0.09], 0.055, 0.056, 14);
    }
  }
  if (race && !exotic) box(0xfe1726, 0, lightY + 0.034, l + 0.049, 0.68, 0.029, 0.022, 'tail');
  if (simple && van) {
    const glassPt = (x, t) => [x, 1.13 + 1.102 * t, c3 + (c2 - c3) * t + 0.021];
    for (const s of ends)
      face(0x222d39, [
        glassPt(s * 0.05, 0.24),
        glassPt(s * 0.72, 0.24),
        glassPt(s * 0.72, 0.813),
        glassPt(s * 0.05, 0.813),
      ]);
    face(trim, [glassPt(-0.01, 0), glassPt(0.01, 0), glassPt(0.01, 1), glassPt(-0.01, 1)]);
  }
  if (simple) box(0xc1d1d6, 0, rear - 0.372, l + 0.012, 0.34, 0.157, 0.024);
  else {
    box(carbon, 0, bot + 0.098, l + 0.006, 1.666, 0.184, 0.088);
    box(trim, 0, bot + 0.169, l + 0.059, 1.666, 0.042, 0.032);
    if (!utility)
      for (let j = -3; j <= 3; j++) box(trim, j * 0.145, bot + 0.068, l + 0.03, 0.02, 0.202, 0.136);
    box(0x14151b, 0, rear - 0.367, l + 0.01, 0.562, 0.243, 0.046);
    plate(b, rear - 0.371, l + 0.044);
    if (race) {
      for (const s of ends) {
        rod(carbon, [s * 0.52, rear, l - 0.28], [s * 0.52, rear + 0.138, l - 0.132], 0.034);
        box(carbon, s * 0.917, rear + 0.136, l - 0.13, 0.024, 0.106, 0.237);
      }
      box(exotic ? carbon : paint, 0, rear + 0.151, l - 0.14, 1.838, 0.041, 0.2, 'paint');
      box(carbon, 0, rear + 0.125, l - 0.158, 1.838, 0.022, 0.176);
      box(carbon, 0, rear + 0.166, l - 0.042, 1.848, 0.032, 0.032);
      box(0xff2432, 0, rear + 0.11, l - 0.079, 0.352, 0.019, 0.037, 'tail');
    } else if (suv) {
      rod(rubber, [0, 1.253, l - 0.085], [0, 1.253, l + 0.184], 0.335, 0.335, 32);
      rod(carbon, [0, 1.253, l + 0.184], [0, 1.253, l + 0.195], 0.268, 0.268, 32);
      rod(trim, [0, 1.253, l + 0.195], [0, 1.253, l + 0.2], 0.134, 0.134, 16);
    }
  }
  if (patrol) {
    box(carbon, 0, roof + 0.038, 0.04, 1.345, 0.085, 0.235);
    for (const s of ends) {
      const channel = s < 0 ? 'red' : 'blue',
        col = s < 0 ? 0xff1039 : 0x2374ff;
      box(col, s * 0.397, roof + 0.11, 0.04, 0.57, 0.097, 0.219, channel);
      for (const k of ends)
        box(col, s * 0.28, k === 1 ? lightY : nose - 0.315, k * (l + 0.063), 0.222, 0.072, 0.025, channel);
    }
  }
}

function motorcycle(model, b, state, kind, color, simple) {
  const { box, rod, oval, face, strip } = b;
  const scoot = kind === 'scooter',
    classic = kind === 'cafe';
  const r = scoot ? 0.255 : 0.318,
    ax = scoot ? 0.635 : 0.711;
  const seat = scoot ? 0.755 : classic ? 0.777 : 0.834;
  const handle = scoot ? 1.07 : classic ? 0.959 : 0.975;
  const head = scoot ? 1.554 : classic ? 1.472 : 1.412;
  const headZ = scoot ? -0.047 : classic ? -0.204 : -0.311;
  const shoulder = scoot ? [1.289, -0.017] : classic ? [1.206, -0.142] : [1.185, -0.219];
  const body = classic ? 0x512d22 : 0x20232b;
  state.hood = classic ? [0, 1.234, -0.392] : [0, head - 0.125, headZ - 0.204];
  shadow(model, 0.486, 1.253);
  for (const s of ends)
    wheel(model, b, state, simple, 0, s * ax, r, classic ? 0.134 : s === 1 ? 0.206 : 0.149);
  function shell(c, rows) {
    let last;
    for (const [z, y, w, h] of rows) {
      const ring = [
        [w * 0.64, y + h, z],
        [w, y + h * 0.38, z],
        [w, y - h * 0.37, z],
        [w * 0.57, y - h, z],
        [-w * 0.57, y - h, z],
        [-w, y - h * 0.37, z],
        [-w, y + h * 0.38, z],
        [-w * 0.64, y + h, z],
        [w * 0.64, y + h, z],
      ];
      if (last) strip(c, ring, last, 'paint');
      else face(c, ring, 'paint');
      last = ring;
    }
    face(c, last, 'paint');
  }
  // Central frame, seat, fairing and tail.
  box(carbon, 0, 0.356, -0.016, 0.325, 0.136, 0.786);
  if (classic) {
    // Exposed parallel twin, a rolled saddle, chrome fork and instrument cups.
    oval(color, 0, 0.773, -0.24, 0.213, 0.185, 0.297, 'paint');
    oval(color, 0, 0.768, 0.637, 0.166, 0.113, 0.209, 'paint');
    rod(0x606464, [-0.176, 0.41, -0.022], [0.176, 0.41, -0.022], 0.146, 0.146, 14);
    rod(carbon, [0, 0.55, -0.426], [0, 0.69, 0.515], 0.105);
    rod(carbon, [0, 0.882, -0.486], [0, 0.31, -0.276], 0.038);
    rod(chrome, [0, 0.866, -0.579], [0, 0.866, -0.728], 0.124, 0.124, 18);
    rod(0xffe5aa, [0, 0.866, -0.728], [0, 0.866, -0.738], 0.108, 0.108, 18, 'light');
    for (const s of ends) {
      rod(trim, [s * 0.087, 0.376, -0.126], [s * 0.087, 0.63, -0.22], 0.096, 0.108, 8);
      rod(chrome, [s * 0.109, r, -ax], [s * 0.109, handle, -0.471], 0.032);
      rod(carbon, [s * 0.079, 0.951, -0.619], [s * 0.079, 1.077, -0.623], 0.067, 0.061, 16);
      if (simple) continue;
      rod(chrome, [s * 0.079, 1.077, -0.623], [s * 0.079, 1.086, -0.619], 0.06, 0.06, 16);
      rod(0x28343e, [s * 0.079, 1.086, -0.619], [s * 0.079, 1.092, -0.616], 0.052, 0.052, 16);
      const gauge = new THREE.Group();
      gauge.position.set(s * 0.079, 1.095, -0.616);
      gauge.rotation.x = Math.atan(0.5);
      const needle = new THREE.Mesh(
        new THREE.BoxGeometry(0.003, 0.002, 0.044),
        new THREE.MeshBasicMaterial({ color: 0xff401b }),
      );
      needle.geometry.translate(0, 0, -0.018);
      gauge.add(needle);
      model.add(gauge);
      state[s === 1 ? 'speedNeedle' : 'tachNeedle'] = needle;
      for (let j = 0; j < 9; j++) {
        const tick = 4.4 * (j / 8 - 0.5);
        const tx = s * 0.079 + 0.043 * Math.sin(tick),
          tz = -0.616 - 0.043 * Math.cos(tick);
        box(0xf7edd5, tx, 1.093 - 0.5 * (tz + 0.616), tz, 0.004, 0.004, 0.006, 'light');
      }
      rod(chrome, [s * 0.161, 0.42, -0.02], [s * 0.184, 0.42, -0.02], 0.09, 0.083, 14);
      rod(chrome, [s * 0.115, 0.537, -0.263], [s * 0.135, 0.196, -0.275], 0.029);
      rod(chrome, [s * 0.135, 0.196, -0.275], [s * 0.203, 0.197, 0.29], 0.029);
      rod(chrome, [s * 0.203, 0.197, 0.29], [s * 0.211, 0.301, 0.856], 0.045, 0.058, 14);
      rod(rubber, [s * 0.211, 0.301, 0.857], [s * 0.211, 0.303, 0.863], 0.046, 0.046, 14);
      for (let j = 0; j < 5; j++) {
        const base = [s * 0.09, 0.496 + j * 0.032, -0.191 - j * 0.013];
        rod(alloy, base, offset(base, [0, 0.009, 0]), 0.109, 0.109, 8);
      }
      rod(chrome, [s * 0.119, 0.388, 0.678], [s * 0.128, 0.691, 0.427], 0.042);
      for (let j = 0; j < 9; j++) {
        const base = [s * 0.127, 0.404 + j * 0.027, 0.674 - j * 0.023];
        rod(carbon, base, offset(base, [0, 0.011, -0.009]), 0.049, 0.049, 8);
      }
      rod(chrome, [s * 0.176, 0.21, 0.091], [s * 0.138, 0.674, 0.443], 0.025);
      rod(chrome, [s * 0.156, 0.672, 0.412], [s * 0.17, 0.723, -0.22], 0.023);
      rod(chrome, [s * 0.156, 0.672, 0.412], [s * 0.109, 0.341, -0.073], 0.023);
      rod(chrome, [s * 0.158, 0.726, 0.626], [s * 0.158, 0.73, 0.85], 0.016);
    }
    if (!simple)
      for (let j = 0; j < 10; j++) {
        const z = 0.046 + j * 0.049;
        rod(0x76472e, [-0.151, 0.766, z], [0.151, 0.766, z], 0.031, 0.031);
      }
  } else if (scoot) {
    shell(color, [
      [0.839, 0.588, 0.114, 0.086],
      [0.595, 0.536, 0.246, 0.212],
      [0.122, 0.539, 0.244, 0.201],
      [-0.08, 0.508, 0.182, 0.132],
    ]);
    shell(color, [
      [-0.661, 0.903, 0.178, 0.081],
      [-0.542, 0.719, 0.266, 0.24],
      [-0.339, 0.53, 0.217, 0.208],
      [-0.268, 0.388, 0.195, 0.05],
    ]);
    oval(color, 0, handle, -0.528, 0.32, 0.126, 0.136, 'paint');
    if (!simple) {
      shell(0x293138, [
        [-0.611, 1.132, 0.135, 0.045],
        [-0.556, 1.189, 0.169, 0.059],
        [-0.515, 1.192, 0.155, 0.038],
      ]);
      box(0x93cddd, 0, 1.207, -0.513, 0.152, 0.029, 0.019, 'light');
    }
  } else {
    shell(color, [
      [0.879, 0.93, 0.12, 0.051],
      [0.644, 0.866, 0.209, 0.127],
      [0.11, 0.714, 0.174, 0.084],
      [-0.078, 0.647, 0.135, 0.108],
    ]);
    shell(color, [
      [-0.896, 0.847, 0.131, 0.089],
      [-0.608, 0.674, 0.274, 0.313],
      [-0.391, 0.551, 0.247, 0.316],
      [-0.011, 0.403, 0.157, 0.131],
    ]);
    oval(color, 0, 0.808, -0.292, 0.236, 0.209, 0.263, 'paint');
    rod(0x1a2025, [-0.214, 0.456, -0.025], [0.214, 0.456, -0.025], 0.162, 0.162, 14);
    shell(0x192736, [
      [-0.864, 0.937, 0.174, 0.069],
      [-0.803, 1.039, 0.165, 0.063],
      [-0.728, 1.141, 0.127, 0.021],
    ]);
    if (!simple) {
      box(carbon, 0, 1.083, -0.682, 0.207, 0.099, 0.094);
      box(0x729eb3, 0, 1.103, -0.629, 0.162, 0.05, 0.013, 'light');
    }
  }
  oval(classic ? 0x532c1b : carbon, 0, seat - 0.042, 0.259, 0.197, 0.071, 0.384);
  const tailY = scoot ? 0.622 : classic ? 0.766 : 0.916;
  if (classic) {
    rod(chrome, [0, tailY, 0.793], [0, tailY, 0.868], 0.079, 0.079, 16);
    rod(0xff1623, [0, tailY, 0.868], [0, tailY, 0.89], 0.067, 0.064, 16, 'tail');
    rod(chrome, [-0.159, 0.727, 0.83], [0.159, 0.727, 0.83], 0.019);
  } else {
    box(0xfc252d, 0, tailY, 0.87, 0.264, 0.078, 0.048, 'tail');
    box(0xeaf7ff, 0, scoot ? handle : 0.846, scoot ? -0.66 : -0.897, 0.25, 0.089, 0.041, 'light');
  }
  if (!simple) {
    rod(carbon, [0, tailY, 0.767], [0, tailY - 0.173, 0.939], 0.043);
    plate(b, tailY - 0.176, 0.953, 0.196);
    for (const s of ends) {
      box(0xf99322, s * 0.158, tailY - 0.018, 0.856, 0.05, 0.042, 0.055, 'light');
      if (!classic) rod(scoot ? chrome : 0xd89731, [s * 0.096, r, -ax], [s * 0.114, handle, -0.471], 0.028);
      rod(trim, [s * 0.127, r, ax], [s * 0.126, 0.373, -0.007], 0.047);
      rod(alloy, [s * 0.112, r, ax], [s * 0.106, tailY - 0.041, 0.429], 0.028);
      rod(trim, [s * 0.164, handle, -0.463], [s * 0.389, handle, -0.402], 0.023);
      rod(rubber, [s * 0.267, handle, -0.464], [s * 0.406, handle + 0.167, -0.534], 0.014);
      if (classic) {
        rod(
          chrome,
          [s * 0.403, handle + 0.167, -0.552],
          [s * 0.403, handle + 0.167, -0.521],
          0.062,
          0.062,
          14,
        );
        rod(
          0x92afbe,
          [s * 0.403, handle + 0.167, -0.521],
          [s * 0.403, handle + 0.167, -0.515],
          0.054,
          0.054,
          14,
        );
      } else {
        oval(trim, s * 0.403, handle + 0.167, -0.534, 0.063, 0.043, 0.034);
        box(0x8099a9, s * 0.402, handle + 0.167, -0.504, 0.076, 0.042, 0.011);
      }
      if (!classic && (s === 1 || !scoot)) {
        rod(alloy, [s * 0.174, 0.269, 0.085], [s * 0.211, 0.451, 0.686], 0.049, 0.073, 12);
        rod(rubber, [s * 0.215, 0.457, 0.707], [s * 0.218, 0.463, 0.729], 0.066, 0.066, 12);
      }
    }
    const lines = [[], []];
    for (let j = -5; j <= 5; j++)
      for (let k = 0; k < 2; k++)
        lines[k].push([
          (k - 0.5) * 0.216,
          r + 0.034 + (r + 0.036) * Math.cos(j * 0.216),
          -ax + (r + 0.036) * Math.sin(j * 0.216),
        ]);
    strip(classic ? chrome : color, ...lines, 'paint');
  }
  const riderBatch = batch(simple);
  const rider = new THREE.Group();
  state.rider = rider;
  model.add(rider);
  riderGeometry(rider, riderBatch, { scoot, classic, seat, handle, head, headZ, shoulder, body, color, simple });
}

function riderGeometry(rider, b, { scoot, classic, seat, handle, head, headZ, shoulder, body, color, simple }) {
  const { rod, oval, strip } = b;
  // A seated rider with flexed knees, elbows, gloved hands and a full-face helmet.
  const hip = [0, seat + 0.095, 0.135],
    shoulders = [0, ...shoulder];
  rod(body, hip, shoulders, 0.16, 0.218, 10);
  oval(body, 0, seat + 0.085, 0.134, 0.203, 0.137, 0.164);
  rod(rubber, shoulders, [0, head - 0.05, headZ], 0.109, 0.112);
  for (const s of ends) {
    const sh = [s * 0.186, ...shoulder];
    const elbow = [s * 0.315, scoot ? 1.026 : 0.982, scoot ? -0.101 : -0.195];
    const hand = [s * 0.335, handle, -0.408];
    const knee = [s * 0.221, scoot ? 0.635 : 0.624, scoot ? -0.213 : -0.166];
    const foot = [s * 0.194, scoot ? 0.446 : 0.34, scoot ? -0.143 : 0.169];
    rod(body, sh, elbow, 0.098, 0.073);
    rod(classic ? body : 0x313541, elbow, hand, 0.078, 0.046);
    rod(rubber, hand, offset(hand, [0, -0.033, -0.05]), 0.059, 0.046);
    rod(classic ? 0x24394a : carbon, [s * 0.097, seat + 0.093, 0.131], knee, 0.121, 0.089);
    rod(classic ? 0x263950 : 0x222732, knee, foot, 0.091, 0.064);
    rod(rubber, foot, offset(foot, [0, -0.018, -0.149]), 0.079, 0.065);
    if (!simple) {
      oval(trim, ...knee, 0.078, 0.091, 0.102);
      oval(0x252a32, ...elbow, 0.087, 0.092, 0.078);
      rod(classic ? 0xe5d8b7 : color, lerp(sh, elbow, 0.18), lerp(sh, elbow, 0.355), 0.1, 0.095);
      if (!classic) rod(color, lerp(knee, foot, 0.64), lerp(knee, foot, 0.713), 0.082, 0.078);
    }
  }
  rod(classic ? 0xe5d8b7 : color, lerp(hip, shoulders, 0.641), lerp(hip, shoulders, 0.764), 0.205, 0.212, 10);
  rod(classic ? 0xc57f3c : alloy, lerp(hip, shoulders, 0.578), lerp(hip, shoulders, 0.606), 0.201, 0.204, 10);
  oval(classic ? 0xf0dcba : 0x15191f, 0, head, headZ, 0.171, 0.187, 0.19, 'paint', simple ? 8 : 16);
  oval(0x355170, 0, head + 0.008, headZ - 0.065, 0.176, 0.087, 0.155, 'glass', simple ? 8 : 16);
  if (!simple) {
    const arcs = [[], []];
    for (let i = -10; i <= 10; i++)
      for (let k = 0; k < 2; k++)
        arcs[k].push([
          (k - 0.5) * 0.047,
          head + 0.189 * Math.cos(i * 0.2),
          headZ + 0.193 * Math.sin(i * 0.2),
        ]);
    strip(color, ...arcs, 'paint');
    for (const s of ends) rod(trim, [s * 0.166, head, headZ - 0.033], [s * 0.18, head, headZ - 0.033], 0.038);
  }
  b.build(rider, {});
}

// A pooled model can stand in for different vehicles on consecutive frames.
// Keep one copy of the undamaged body, lazily, after the first actual dent.
const bodies = new WeakMap();

// Only severe end impacts expose the core support. A single batch forms the
// torn fascia, bent reinforcement and cooling fins under the buckled skin.
function crushedEnd(cfg, end, paint) {
  const wreck = new THREE.Group();
  const b = batch(true);
  const w = cfg.width * 0.42;
  const height = cfg.belt * 0.68;
  const ribs = [];
  const point = (j, y, d) => [
    w * (j / 4 - 1),
    y + 0.054 * Math.sin(j * 1.8) + (j - 4) * 0.018,
    end * (d + 0.088 * Math.cos(j * 1.43)),
  ];
  // Recesses between the twisted ribs catch the light at different angles.
  for (let j = 0; j <= 8; j++) {
    const top = height + 0.11 + 0.127 * Math.cos(j * 2.7);
    const section = [
      point(j, 0.19, -0.17),
      point(j, 0.24, 0.18),
      point(j, 0.32, 0.19),
      point(j, 0.34, 0.105),
      point(j, top - 0.06, 0.09),
      point(j, top, 0.12),
      point(j, top + 0.092, -0.17),
    ];
    if (j) {
      const colors = [carbon, trim, alloy, 0x0d1017, j % 3 ? 0x545762 : paint, tint(paint, 0.55)];
      for (let i = 0; i < colors.length; i++)
        b.face(colors[i], [ribs[j - 1][i], section[i], section[i + 1], ribs[j - 1][i + 1]]);
      if (end < 0 && j > 1 && j < 8)
        for (let k = 0; k < 4; k++) {
          const y = 0.36 + k * 0.051;
          b.face(k % 2 ? 0x363944 : 0x575d67, [
            point(j - 1, y, 0.117),
            point(j, y, 0.117),
            point(j, y + 0.014, 0.114),
            point(j - 1, y + 0.014, 0.114),
          ]);
        }
    }
    ribs.push(section);
  }
  // One end of the bumper cover hangs free of the mounting clips.
  const edge = [point(2, 0.26, 0.18), point(1, 0.18, 0.29), [-w * 1.14, 0.062, end * 0.21]];
  b.strip(
    paint,
    edge,
    edge.map((p) => offset(p, [0, 0.091, -end * 0.02])),
  );
  b.strip(
    chrome,
    edge,
    edge.map((p) => offset(p, [0, 0.014, end * 0.01])),
  );
  b.build(wreck, {});
  return wreck;
}

export function makeVehicle(kind, color = 0xde2133, simple = false) {
  const model = new THREE.Group();
  model.name = kind;
  const b = batch(simple);
  const state = model.userData;
  state.wheels = [];
  if (kind === 'kick') {
    shadow(model, 0.34, 0.78);
    for (const s of ends) wheel(model, b, state, simple, 0, s * 0.48, 0.134, 0.088);
    const rider = new THREE.Group(), outfit = batch(simple);
    standUp(b, outfit, color);
    outfit.build(rider, {});
    state.rider = rider;
    state.hood = [0, 1.695, -0.32];
    model.add(rider);
  } else if (kind === 'scooter' || kind === 'sportbike' || kind === 'cafe')
    motorcycle(model, b, state, kind, color, simple);
  else car(model, b, state, kind, color, simple);
  b.build(model, state);
  bodies.set(model, {
    shell: model.children.filter((m) => m.isMesh && !m.material.transparent),
    paint: kind === 'police' ? 0x11131a : color,
    damage: 0,
  });
  return model;
}

// Keep the same deformation for all views. Position-based folds keep duplicate
// vertices of adjacent panels together, including their trim and light lenses.
export function damageKey(car) {
  const d = car?.damageZones;
  if (!d) return 0;
  const level = (v) => Math.round((v || 0) * 15);
  return level(d.front) | (level(d.rear) << 4) | (level(d.left) << 8) | (level(d.right) << 12);
}

export function damageVehicle(model, car) {
  const body = bodies.get(model);
  const damage = damageKey(car);
  model.userData.impactCode=damage;
  if (damage === body.damage) return;
  body.damage = damage;
  const { wheels, brakeStrip } = model.userData;
  const cfg = chassis[model.name];
  const half = cfg ? cfg.length / 2 : 1;
  const side = cfg ? cfg.width / 2 : 0.42;
  const nose = (damage & 15) / 15,
    tail = ((damage >> 4) & 15) / 15,
    left = ((damage >> 8) & 15) / 15,
    right = ((damage >> 12) & 15) / 15;
  if (!body.parts) {
    body.parts = body.shell.map(({ geometry, name }) => ({
      geometry,
      tireSpan: name === 'trim' ? model.userData.tireSpan : 0,
      base: geometry.attributes.position.array.slice(),
      paint: geometry.attributes.color.array.slice(),
    }));
    body.axles = wheels.map((wheel) => wheel.position.z);
  }
  for (const { geometry, base, paint, tireSpan } of body.parts) {
    const { position, color } = geometry.attributes;
    position.array.set(base);
    color.array.set(paint);
    if (damage) {
      for (let i = 0; i < base.length; i += 3) {
        const x = base[i],
          y = base[i + 1],
          z = base[i + 2];
        if (i < tireSpan) {
          const crush = z < 0 ? nose : tail;
          position.array[i] -= Math.sign(x) * (y - cfg.tire) * 0.185 * crush;
          position.array[i + 2] -= Math.sign(z) * half * cfg.wheelbase * 0.146 * crush;
          continue;
        }
        // Yield around the wheel wells and bumper beam. Keep the passenger
        // cell, the van's ladder rack and the upper part of a rider intact.
        const height = 1 - THREE.MathUtils.smoothstep(y, cfg ? cfg.belt : 0.58, cfg ? cfg.roof + 0.2 : 1);
        const end =
          (z < 0 ? nose : tail) * THREE.MathUtils.smoothstep(Math.abs(z) / half, 0.34, 1.08) * height;
        const dent =
          (x < 0 ? left : right) * THREE.MathUtils.smoothstep(Math.abs(x) / side, 0.52, 1) * height;
        const force = Math.max(end, dent);
        if (!force) continue;
        const crease = Math.sin(12 * z + 2.4 * x + 5 * y);
        const ripple = Math.sin(x * 7 - 5 * z + 8 * y);
        const buckle = THREE.MathUtils.smoothstep(y, 0.22, cfg ? cfg.belt * 0.78 : 0.72);
        const fold = end * end;
        position.array[i] +=
          end * (0.084 * crease - x * 0.08) - Math.sign(x) * dent * (0.31 + 0.115 * ripple);
        position.array[i + 1] = Math.max(
          0.015,
          y +
            end * (buckle * (0.26 + 0.17 * crease) - 0.044) +
            0.08 * force * ripple +
            fold * (buckle * (0.175 - x * 0.17) - 0.064),
        );
        position.array[i + 2] -= Math.sign(z) * end * half * (0.29 + 0.055 * ripple + 0.12 * end);
        const soot = 1 - force * (0.72 - 0.26 * crease);
        const scrape = force * Math.max(0, ripple - 0.72);
        for (let k = i; k < i + 3; k++) color.array[k] = paint[k] * soot + scrape;
      }
    }
    position.needsUpdate = color.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    geometry.boundingBox = null;
  }
  for (let i = 0; i < wheels.length; i++) {
    const wheel = wheels[i];
    const z = body.axles[i];
    const crush = z < 0 ? nose : tail;
    wheel.position.z = z * (1 - crush * 0.146);
    const mark = wheel.position.x < 0 ? -left : right;
    wheel.rotation.z = mark * 0.25 + Math.sign(wheel.position.x) * crush * 0.185;
  }
  if (cfg)
    for (const end of ends) {
      const force = end < 0 ? nose : tail;
      if (force < 0.72) {
        body[end]?.removeFromParent();
        continue;
      }
      const piece = (body[end] ??= crushedEnd(cfg, end, body.paint));
      piece.position.z = end * half * (1 - 0.37 * force);
      if (!piece.parent) body.shell[0].parent.add(piece);
    }
  if (brakeStrip) brakeStrip.braking = null;
}

export function animateVehicle(group, speedMS, steerNormalized, brakingBoolean, timeSeconds, dt, pailAngle = 0) {
  if (group.userData.pail) group.userData.pail.rotation.z = pailAngle;
  const { wheels, radius, red, blue, tail } = group.userData;
  for (const wheel of wheels) {
    wheel.rotation.x = (wheel.rotation.x - (speedMS * dt) / radius) % tau;
    if (wheel.position.z < 0) wheel.rotation.y = -steerNormalized * 0.17;
  }
  if (group.userData.speedNeedle) {
    const fraction = Math.min(1, Math.abs(speedMS) / 66);
    group.userData.speedNeedle.rotation.y = 2.2 - 4.4 * fraction;
    group.userData.tachNeedle.rotation.y = 1.84 - 3.45 * Math.sqrt(fraction);
  }
  const strip = group.userData.brakeStrip;
  if (strip && strip.braking !== brakingBoolean) {
    strip.braking = brakingBoolean;
    for (const i of strip.indices) {
      if (brakingBoolean) strip.attr.setXYZ(i, 1, 0.165, 0.07);
      else strip.attr.setXYZ(i, 0.56, 0.007, 0.016);
    }
    strip.attr.needsUpdate = true;
  }
  if (tail)
    tail.color.setRGB(brakingBoolean ? 2.15 : 0.69, brakingBoolean ? 10 : 0.54, brakingBoolean ? 3 : 0.57);
  if (red) {
    const wave = (timeSeconds * 2) % 1;
    const on = wave % 0.5 < 0.11 || (wave % 0.5 > 0.192 && wave % 0.5 < 0.342);
    red.color.setScalar(on && wave < 0.5 ? 2 : 0.18);
    blue.color.setScalar(on && wave >= 0.5 ? 2 : 0.18);
  }
}

export { batch, shadow };
