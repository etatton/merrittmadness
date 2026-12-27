import { Group } from 'three';
import { batch, shadow } from './vehicles.js';

// Type III cutaway, in road metres. The nose faces -Z and both cameras see
// the patient doors from +Z. The rear lamp centres also anchor the halos.
export const AMBULANCE = {
  width: 2.44,
  length: 6.8,
  height: 2.96,
  rearLights: [
    [-0.88, 2.73, 3.27],
    [0.88, 2.73, 3.27],
  ],
};
const sides = [-1, 1],
  white = 0xf7faf8,
  blue = 0x034eb8,
  ink = 0x092d61,
  red = 0xe72216,
  chrome = 0xbac4cb,
  dark = 0x1c212a,
  glass = 0x163249,
  yellow = 0xf5fa46;
const radius = 0.411;

// Stroke lettering and decals are geometry so both renderers use the same
// livery without a font fetch, a texture atlas or a separate decal pass.
const strokes = {
  A: ['0802406288', '1676'],
  M: ['0800428088'],
  B: ['08006072736404', '046486876808'],
  U: ['000628687680'],
  L: ['000888'],
  N: ['08008880'],
  C: ['802002062888'],
  E: ['80000888', '0464'],
  9: ['08688682602002032484'],
  1: ['224048', '2868'],
};
function livery(b, project) {
  function strip(color, x, y, u, v, w, depth) {
    const scale = (0.5 * w) / Math.hypot(u - x, v - y);
    const a = (v - y) * scale,
      d = (x - u) * scale;
    b.face(
      color,
      [
        [x + a, y + d],
        [u + a, v + d],
        [u - a, v - d],
        [x - a, y - d],
      ].map(([i, j]) => project(i, j, depth)),
      'light',
    );
  }
  function label(text, x, y, width, height, color) {
    const pitch = width / text.length;
    for (const [i, letter] of [...text].entries()) {
      const xx = (j) => x - width / 2 + pitch * (i + 0.13 + Number(j) * 0.0925);
      const yy = (j) => y + height * (0.5 - Number(j) / 8);
      for (const stroke of strokes[letter])
        for (let j = 2; j < stroke.length; j += 2)
          strip(
            color,
            xx(stroke[j - 2]),
            yy(stroke[j - 1]),
            xx(stroke[j]),
            yy(stroke[j + 1]),
            pitch * 0.164,
            0.014,
          );
    }
  }
  function star(x, y, r) {
    for (const k of [0, 1])
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3,
          dx = r * Math.sin(a) * (1 - k * 0.06),
          dy = r * Math.cos(a) * (1 - k * 0.06);
        strip(k ? blue : white, x - dx, y - dy, x + dx, y + dy, r * (0.63 - k * 0.12), 0.016 + k * 0.008);
      }
    strip(white, x, y - r * 0.7, x, y + r * 0.72, r * 0.085, 0.031);
    let last;
    for (let i = 0; i <= 18; i++) {
      const t = i / 18,
        p = [x + Math.sin(t * 10 - 1) * r * (0.24 - 0.14 * t), y + r * (0.52 - t)];
      if (last) strip(white, ...last, ...p, r * 0.076, 0.031);
      last = p;
    }
  }
  return { label, star };
}

// Reflective V stripes clipped to the edges of a rectangular tail panel.
function chevrons(b) {
  const low = 0.53,
    high = 1.23;
  for (const side of sides) {
    for (let h = low; h < high + 1.32; h += 0.34) {
      const xs = [0, 1.17];
      for (const bound of [low, high])
        for (const x of [h - bound, h + 0.17 - bound]) if (x > 0 && x < 1.17) xs.push(x);
      xs.sort((a, c) => a - c);
      const point = (x, v) => [side * x, Math.min(high, Math.max(low, v - x)), 3.215];
      for (let i = 1; i < xs.length; i++) {
        const a = xs[i - 1],
          c = xs[i];
        if (c <= a || h + 0.17 <= a + low || h >= c + high) continue;
        b.face(yellow, [point(a, h), point(c, h), point(c, h + 0.17), point(a, h + 0.17)], 'light');
      }
    }
  }
}

function rear(b) {
  const { box } = b;
  const decal = livery(b, (x, y, d) => [x, y, 3.21 + d]);
  box(white, 0, 1.7, 3.183, 2.36, 2.47, 0.04, 'paint');
  box(red, 0, 0.88, 3.207, 2.34, 0.7, 0.009, 'light');
  chevrons(b);
  box(red, 0, 1.409, 3.208, 2.34, 0.31, 0.012, 'light');
  decal.label('AMBULANCE', 0, 2.462, 1.85, 0.175, ink);
  for (const side of sides) {
    // Tinted windows, polished hinge plates, paddle handles and step rails.
    box(dark, side * 0.397, 1.973, 3.213, 0.639, 0.653, 0.018);
    box(glass, side * 0.397, 1.973, 3.227, 0.586, 0.605, 0.012, 'glass');
    livery(b, (x, y, d) => [x, y, 3.232 + d]).star(side * 0.397, 1.97, 0.245);
    box(dark, side * 0.78, 1.426, 3.226, 0.022, 1.812, 0.021);
    box(chrome, side * 0.84, 1.595, 3.261, 0.034, 0.84, 0.034);
    for (const y of [0.67, 1.32, 2.12]) box(chrome, side * 0.78, y, 3.247, 0.116, 0.078, 0.036);
    box(dark, side * 0.15, 1.4, 3.239, 0.168, 0.119, 0.035);
    box(chrome, side * 0.15, 1.419, 3.258, 0.138, 0.032, 0.016);
    const x = side * 1.017;
    box(dark, x, 0.904, 3.227, 0.258, 0.728, 0.046);
    for (const [i, col] of [0xff1724, 0xfff6ce, 0xffb129, 0xec0911].entries())
      box(col, x, 0.652 + i * 0.167, 3.26, 0.206, 0.122, 0.019, 'light');
    box(dark, x, 1.918, 3.223, 0.26, 0.194, 0.046);
    box(0xfe201a, x, 1.918, 3.256, 0.215, 0.148, 0.032, side < 0 ? 'red' : 'blue');
  }
  box(dark, 0, 1.426, 3.225, 0.023, 1.812, 0.022);
  box(chrome, 0, 2.325, 3.218, 1.59, 0.025, 0.024);
  box(dark, 0, 0.448, 3.244, 2.33, 0.149, 0.31);
  box(chrome, 0, 0.467, 3.251, 2.339, 0.053, 0.298);
  box(0x79badb, -0.446, 0.644, 3.238, 0.309, 0.146, 0.02);
  box(dark, 0, 2.73, 3.214, 2.244, 0.22, 0.042);
  for (const [x, y, z] of AMBULANCE.rearLights) {
    const bank = x < 0 ? 'red' : 'blue';
    box(0xff2416, x, y, z - 0.02, 0.411, 0.172, 0.04, bank);
    box(0xfffce3, x * 0.58, y, z - 0.02, 0.235, 0.172, 0.04, x < 0 ? 'blue' : 'red');
    box(0xff4335, x * 0.257, y, z - 0.02, 0.223, 0.172, 0.04, bank);
  }
  for (const x of [-1.056, -0.165, 0, 0.165, 1.056])
    box(0xff4728, x, 2.895, 3.211, 0.112, 0.049, 0.036, 'light');
}

function moduleBody(b) {
  const { box } = b;
  box(white, 0, 1.92, 1.1, 2.36, 1.98, 4.16, 'paint');
  box(chrome, 0, 2.916, 1.1, 2.382, 0.048, 4.168);
  // Seams and a shallow rooftop vent are visible in the elevated arrival shot.
  box(white, 0, 2.943, 1.1, 2.26, 0.008, 4.083, 'paint');
  for (const x of [-0.904, -0.737, 0.737, 0.904]) box(chrome, x, 2.95, 1.1, 0.031, 0.017, 4.05);
  box(chrome, 0, 2.953, 0.366, 0.995, 0.009, 1.13);
  for (let k = 0; k < 8; k++) box(dark, 0, 2.957, k * 0.116 - 0.028, 0.773, 0.006, 0.044, 'light');
  box(0x21252f, 0, 0.55, 0, 1.485, 0.46, 6.39);
  for (const side of sides) {
    const decal = livery(b, (x, y, d) => [(1.18 + d) * side, y, 1.1 - x * side]);
    const panel = (col, y, z, w, h, finish = 'trim', d = 0.022) =>
      box(col, side * 1.18, y, z, d, h, w, finish);
    for (const [from, to] of [
      [-0.98, 1.237],
      [2.163, 3.18],
    ]) {
      const z = (from + to) / 2,
        d = to - from;
      if (side > 0) box(white, 0, 0.716, z, 2.36, 0.46, d, 'paint');
      panel(chrome, 0.496, z, d, 0.055);
    }
    for (const z of [-0.932, 3.13]) panel(chrome, 1.692, z, 0.076, 2.43);
    for (const z of [-0.13, 1.15, 2.253]) {
      panel(0x627282, 1.053, z, 0.025, 1.06);
      panel(dark, 1.102, z + 0.154, 0.141, 0.078);
    }
    panel(red, 1.41, 1.096, 4.083, 0.324, 'light', 0.029);
    panel(red, 1.615, 1.096, 4.083, 0.035, 'light');
    decal.star(-1.22, 2.153, 0.476);
    decal.label('AMBULANCE', 0.505, 2.272, 2.43, 0.327, ink);
    decal.label('911', 0.491, 1.86, 0.748, 0.219, red);
    for (const z of [-0.674, 1.1, 2.875]) {
      panel(0xffc545, 0.626, z, 0.139, 0.064, 'light');
      panel(dark, 2.732, z, 0.402, 0.194, 'trim', 0.038);
      box(
        z === 1.1 ? white : 0xff1d17,
        side * 1.207,
        2.732,
        z,
        0.024,
        0.147,
        0.335,
        side * (z - 1.1) > 0 ? 'red' : 'blue',
      );
    }
    box(0xf91f14, side * 0.82, 2.706, -1.004, 0.46, 0.169, 0.056, side > 0 ? 'red' : 'blue');
  }
  rear(b);
}

function cab(b) {
  const { box, face } = b;
  const rows = [
    [-3.313, 0.936, 1.172],
    [-3.123, 1.03, 1.269],
    [-2.32, 1.048, 1.376],
    [-1.734, 0.94, 2.045],
    [-1.553, 0.94, 2.079],
    [-0.987, 0.94, 2.079],
  ];
  for (const side of sides) {
    const edge = ([z, w, h]) => [side * w, h, z];
    for (let i = 1; i < rows.length; i++) {
      const [z, w, h] = rows[i],
        a = edge(rows[i - 1]),
        c = edge(rows[i]);
      const min = i <= 2 ? 0.92 : 1.355;
      if (i > 2)
        face(
          white,
          [
            [side * 1.032, min, z],
            [side * 1.032, min, a[2]],
            [side * 1.032, 0.92, a[2]],
            [side * 1.032, 0.92, z],
          ],
          'paint',
        );
      face(i === 3 ? glass : white, [a, c, [0, h, z], [0, a[1], a[2]]], i === 3 ? 'glass' : 'paint');
      face(white, [a, c, [side * 1.032, min, z], [side * 1.032, min, a[2]]], 'paint');
    }
    face(
      glass,
      [
        [side * 1.046, 1.4, -2.195],
        [side * 0.97, 1.983, -1.692],
        [side * 0.97, 1.983, -1.134],
        [side * 1.046, 1.4, -1.134],
      ],
      'glass',
    );
    box(dark, side * 1.133, 1.465, -2.002, 0.168, 0.282, 0.153);
    box(chrome, side * 1.05, 1.412, -2.012, 0.23, 0.045, 0.055);
    box(dark, side * 1.047, 1.147, -1.247, 0.046, 0.079, 0.207);
    box(chrome, side * 0.972, 0.361, -1.477, 0.283, 0.072, 1.003);
    box(white, side * 0.813, 0.931, -3.307, 0.33, 0.262, 0.072, 'light');
    box(0xffb132, side * 0.813, 0.78, -3.307, 0.33, 0.063, 0.072, 'light');
    box(red, side * 1.036, 1.003, -2.116, 0.018, 0.163, 2.202, 'light');
  }
  box(white, 0, 0.874, -1.477, 2.064, 0.91, 0.983, 'paint');
  box(white, 0, 0.857, -3.099, 2.064, 0.614, 0.43, 'paint');
  box(chrome, 0, 0.471, -3.25, 2.027, 0.21, 0.3);
  box(dark, 0, 0.893, -3.316, 1.241, 0.501, 0.072);
  for (let y = 0.704; y <= 1.118; y += 0.123) box(chrome, 0, y, -3.361, 1.213, 0.025, 0.024);
}

function tire() {
  const g = new Group(),
    b = batch(false);
  const disk = (color, r, w, n = 20) => b.rod(color, [-w, 0, 0], [w, 0, 0], r, r, n);
  disk(0x131518, radius, 0.157);
  g.userData.tire = b.trimSize();
  disk(0x242832, 0.355, 0.16);
  disk(chrome, 0.257, 0.165);
  disk(0x77808b, 0.131, 0.179);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const p = (x) => [x, 0.193 * Math.cos(a), 0.193 * Math.sin(a)];
    b.rod(dark, p(-0.167), p(0.167), 0.036, 0.036, 6);
  }
  b.build(g, {});
  return g;
}

export function makeAmbulance() {
  const model = new Group(),
    b = batch(false);
  model.name = 'ambulance';
  shadow(model, 1.48, 3.65);
  moduleBody(b);
  cab(b);
  const hub = tire();
  model.userData.wheels = [];
  for (const side of sides)
    for (const z of [-2.434, 1.7]) {
      const wheel = hub.clone();
      wheel.position.set(side * (z > 0 ? 1.011 : 0.873), radius, z);
      model.userData.wheels.push(wheel);
      model.add(wheel);
    }
  b.build(model, model.userData);
  return model;
}

export function animateAmbulance(model, elapsed, reduce = false, speed = 0, dt = 0) {
  const { red, blue, wheels } = model.userData;
  // The shared vehicle batches call the two lamp circuits red and blue.
  // This unit has red and white lenses on both alternating circuits.
  const wave = reduce ? 0 : Math.sin(elapsed * Math.PI * 2.5);
  red.color.setScalar(0.86 + 0.71 * wave);
  blue.color.setScalar(0.86 - 0.71 * wave);
  for (const wheel of wheels) wheel.rotation.x = (wheel.rotation.x - (speed * dt) / radius) % (2 * Math.PI);
}
