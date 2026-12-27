// Additions to the common chassis and wheel rigs. Coordinates in metres,
// +Y up, nose at -Z. All fixed pieces batch by finish in both renderers.
const rubber = 0x10151c,
  trim = 0x303b48,
  alloy = 0x98a4b2,
  chrome = 0xd8e0e5;
const sides = [-1, 1];
export const salvageHood = 0x5f6872;

export function standUp({ box, rod, strip }, rider, paint) {
  // Twin fork, battery tray, grippy deck and rear mudguard.
  box(rubber, 0, 0.111, 0, 0.185, 0.084, 0.705);
  box(paint, 0, 0.135, 0, 0.194, 0.04, 0.7, 'paint');
  box(trim, 0, 0.159, 0, 0.172, 0.014, 0.696);
  for (const s of sides) {
    rod(alloy, [s * 0.062, 0.134, 0.48], [s * 0.062, 0.129, 0.24], 0.019, 0.034);
    rod(trim, [s * 0.062, 0.134, -0.48], [s * 0.043, 0.32, -0.453], 0.02);
    for (const z of [-0.48, 0.48]) rod(paint, [0, 0.134, z], [s * 0.087, 0.134, z], 0.03);
  }
  const fender = (x) =>
    Array.from({ length: 13 }, (_, i) => {
      const t = i * 0.22 - 1.35;
      return [x, 0.134 + Math.cos(t) * 0.156, 0.48 + Math.sin(t) * 0.156];
    });
  strip(rubber, fender(-0.062), fender(0.062));
  box(0xff1634, 0, 0.227, 0.607, 0.08, 0.037, 0.019, 'tail');
  rod(paint, [0, 0.13, -0.27], [0, 0.34, -0.454], 0.043, 0.052, 10, 'paint');
  rod(paint, [0, 0.316, -0.46], [0, 1.22, -0.355], 0.046, 0.032, 12, 'paint');
  rod(trim, [0, 0.34, -0.455], [0, 0.416, -0.446], 0.056);
  rod(rubber, [-0.32, 1.22, -0.355], [0.32, 1.22, -0.355], 0.022);
  box(trim, 0, 1.24, -0.355, 0.12, 0.075, 0.09);
  box(0x92ffed, 0, 1.279, -0.355, 0.077, 0.005, 0.054, 'light');
  box(0xf7ffff, 0, 1.239, -0.404, 0.082, 0.038, 0.015, 'light');

  // Stagger the feet down the deck. Keep the whole standing rider on a
  // separate pivot so a fall uses the normal rider slide and remount.
  const jacket = 0x20283a,
    denim = 0x384665;
  for (const s of sides) {
    const x = s * 0.055,
      z = s * 0.173;
    const hip = [s * 0.096, 1.006, 0.087],
      knee = [s * 0.092, 0.62, z * 0.65 - 0.095];
    const ankle = [x, 0.263, z + 0.05];
    rider.rod(denim, hip, knee, 0.107, 0.08, 10);
    rider.rod(denim, knee, ankle, 0.083, 0.053, 10);
    rider.oval(rubber, x, 0.215, z, 0.068, 0.057, 0.134);
    rider.box(chrome, x, 0.18, z, 0.116, 0.026, 0.231);
    const shoulder = [s * 0.166, 1.488, -0.031];
    const elbow = [s * 0.26, 1.24, 0.007],
      hand = [s * 0.254, 1.22, -0.355];
    rider.rod(jacket, shoulder, elbow, 0.085, 0.066);
    rider.rod(paint, elbow, hand, 0.071, 0.043);
    rider.oval(rubber, ...hand, 0.062, 0.055, 0.069);
  }
  rider.oval(denim, 0, 1.001, 0.08, 0.191, 0.133, 0.15);
  rider.rod(jacket, [0, 0.985, 0.085], [0, 1.49, -0.031], 0.166, 0.217, 12);
  rider.rod(paint, [0, 1.31, 0.01], [0, 1.463, -0.025], 0.212, 0.22, 12);
  rider.rod(chrome, [0, 1.29, 0.014], [0, 1.315, 0.009], 0.208, 0.209, 12);
  rider.rod(rubber, [0, 1.46, -0.02], [0, 1.67, -0.073], 0.106);
  rider.oval(paint, 0, 1.738, -0.09, 0.165, 0.183, 0.188, 'paint', 20);
  rider.oval(0x1b3149, 0, 1.746, -0.143, 0.17, 0.086, 0.162, 'glass', 16);
  rider.oval(trim, 0, 1.81, 0.067, 0.076, 0.017, 0.019);
}

export function cherryPicker({ box, rod, face }, paint, pail) {
  const boom = 0xe6e7de,
    yellow = 0xffbf17;
  // Utility cabinets, folded outriggers and hazard-striped step.
  box(trim, 0, 1.302, 1.31, 2.12, 0.062, 3.85);
  box(rubber, 0, 0.405, 3.32, 2.32, 0.2, 0.24);
  box(alloy, 0, 0.51, 3.33, 2.33, 0.04, 0.27);
  box(trim, 0, 1.074, 3.326, 2.18, 0.23, 0.062);
  for (const s of sides) {
    box(paint, s * 0.941, 1.448, 1.34, 0.472, 0.485, 3.84, 'paint');
    box(alloy, s * 0.941, 1.7, 1.34, 0.482, 0.034, 3.84);
    for (let j = 0; j < 4; j++) {
      const z = -0.082 + 0.946 * j;
      box(trim, s * 1.18, 1.426, z, 0.02, 0.464, 0.928);
      box(paint, s * 1.193, 1.426, z, 0.018, 0.43, 0.899, 'paint');
      box(trim, s * 1.21, 1.528, z, 0.021, 0.082, 0.167);
      box(chrome, s * 1.222, 1.54, z, 0.009, 0.034, 0.131);
    }
    box(trim, s * 1.19, 0.814, 0.73, 0.142, 1.173, 0.26);
    box(alloy, s * 1.19, 0.257, 0.73, 0.265, 0.08, 0.353);
    box(trim, s * 0.94, 0.757, 3.331, 0.387, 0.294, 0.074);
    for (const hue of [0xff2723, 0xffa523]) {
      const x = s * (hue === 0xff2723 ? 0.851 : 1.025);
      rod(hue, [x, 0.78, 3.367], [x, 0.78, 3.39], 0.078, 0.078, 16, hue === 0xff2723 ? 'tail' : 'light');
    }
    for (let i = 0; i < 4; i++) {
      const x = 0.19 + i * 0.25;
      face(yellow, [
        [s * x, 0.97, 3.361],
        [s * (x + 0.122), 0.97, 3.361],
        [s * (x - 0.045), 1.177, 3.361],
        [s * (x - 0.17), 1.177, 3.361],
      ]);
    }
    box(rubber, s * 0.812, 2.339, -1.036, 0.214, 0.084, 0.204);
    rod(0xffa214, [s * 0.812, 2.38, -1.036], [s * 0.812, 2.55, -1.036], 0.093, 0.078, 12, 'light');
  }
  // Turntable and dogleg boom. A tapered hydraulic ram follows the lower arm.
  rod(trim, [0, 1.334, 0.886], [0, 1.64, 0.886], 0.55, 0.55, 24);
  rod(yellow, [0, 1.64, 0.886], [0, 1.707, 0.886], 0.531, 0.531, 24);
  box(boom, 0, 1.88, 0.886, 0.685, 0.36, 0.692);
  const knuckle = [0, 2.751, -1.92];
  rod(boom, [0, 1.9, 0.886], knuckle, 0.382, 0.283, 4);
  rod(boom, knuckle, [0, 2.83, 2.456], 0.284, 0.213, 4);
  rod(0xffbc13, [0, 2.827, 2.02], [0, 2.833, 2.46], 0.232, 0.222, 4);
  for (const [y, z] of [
    [1.91, 0.886],
    [2.751, -1.92],
    [2.834, 2.39],
  ]) {
    rod(trim, [-0.329, y, z], [0.329, y, z], 0.18, 0.18, 14);
    rod(alloy, [-0.345, y, z], [0.345, y, z], 0.097, 0.097, 10);
  }
  for (const s of sides) {
    rod(trim, [s * 0.33, 1.71, 0.67], [s * 0.32, 2.075, -0.64], 0.074);
    rod(chrome, [s * 0.32, 2.075, -0.64], [s * 0.29, 2.37, -1.38], 0.042);
  }
  // Insulated work platform with a rolled rim and dark open interior.
  box(boom, 0, 2.149, 2.82, 1.122, 0.134, 0.925);
  for (const s of sides) {
    box(boom, s * 0.525, 2.6, 2.82, 0.075, 0.9, 0.92);
    box(boom, 0, 2.6, 2.82 + s * 0.415, 1.07, 0.9, 0.08);
    box(alloy, s * 0.543, 3.046, 2.82, 0.087, 0.076, 0.989);
    box(alloy, 0, 3.046, 2.82 + s * 0.45, 1.135, 0.076, 0.085);
  }
  box(0x646968, 0, 2.22, 2.82, 0.98, 0.02, 0.78);
  box(yellow, 0, 2.442, 3.281, 1.064, 0.127, 0.014);
  box(trim, 0.3, 2.122, 3.36, 0.118, 0.065, 0.247);

  // A separate orange five-gallon pail hangs by its wire handle. Its
  // origin is the hook. The lip and molded ribs move with the plastic.
  const orange = 0xff5606;
  for (const s of sides) {
    pail.rod(chrome, [0, 0, 0], [s * 0.14, -0.13, 0], 0.009);
    pail.rod(alloy, [s * 0.14, -0.13, 0], [s * 0.161, -0.296, 0], 0.008);
  }
  pail.rod(orange, [0, -0.616, 0], [0, -0.238, 0], 0.136, 0.159, 24);
  for (const y of [-0.24, -0.268, -0.318, -0.34])
    pail.rod(0xff7816, [0, y - 0.012, 0], [0, y, 0], 0.167, 0.167, 24);
  pail.rod(0xad3000, [0, -0.237, 0], [0, -0.235, 0], 0.148, 0.148, 24);
  pail.box(0xfff0cd, 0, -0.444, 0.144, 0.124, 0.117, 0.013);
  for (let i = 0; i < 3; i++) pail.box(orange, -0.033 + i * 0.033, -0.444, 0.152, 0.017, 0.073, 0.008);
}

export function shuttleBus({ box, rod, face }, paint) {
  const blue = 0x164e8f,
    aqua = 0x23ccda;
  // High cutaway body, black-framed passenger windows and a folding door.
  box(paint, 0, 2.017, 1.153, 2.369, 1.779, 4.887, 'paint');
  box(paint, 0, 2.908, 1.136, 2.28, 0.131, 4.805, 'paint');
  box(0xc9d2d8, 0, 3.041, 1.67, 1.53, 0.144, 1.36);
  for (let i = 0; i < 9; i++) box(trim, 0, 3.118, 1.16 + i * 0.121, 1.19, 0.02, 0.063);
  for (const s of sides) {
    const x = s * 1.19;
    box(blue, x, 1.274, 1.155, 0.029, 0.217, 4.869);
    box(aqua, x, 1.433, 1.155, 0.029, 0.048, 4.869);
    box(trim, x, 2.043, 1.149, 0.024, 0.918, 4.678);
    for (let j = 0; j < 5; j++) {
      const z = -0.677 + 0.908 * j;
      if (s === 1 && !j) {
        box(rubber, 1.216, 1.424, z, 0.054, 2.144, 0.933);
        for (const k of sides) {
          box(0x193449, 1.251, 1.54, z + k * 0.22, 0.018, 1.736, 0.363, 'glass');
          box(alloy, 1.26, 1.447, z + k * 0.22, 0.015, 0.044, 0.38);
        }
        box(alloy, 1.225, 0.328, z, 0.234, 0.066, 0.933);
      } else {
        box(rubber, x + s * 0.011, 2.04, z, 0.023, 0.893, 0.891);
        box(0x152c43, x + s * 0.025, 2.036, z, 0.015, 0.781, 0.817, 'glass');
        box(trim, x + s * 0.036, 2.274, z, 0.011, 0.026, 0.841);
      }
    }
    box(rubber, x, 0.447, 0.728, 0.066, 0.089, 2.024);
    for (const z of [-1.105, 3.38]) box(0xffaa37, x, 2.769, z, 0.023, 0.067, 0.152, 'light');
    // Twin rear windows and paired round lamps.
    box(rubber, s * 0.495, 2.053, 3.603, 0.935, 0.862, 0.045);
    box(0x193449, s * 0.495, 2.053, 3.63, 0.858, 0.761, 0.024, 'glass');
    box(trim, s * 0.497, 2.28, 3.647, 0.879, 0.026, 0.012);
    box(trim, s * 0.94, 0.889, 3.611, 0.257, 0.83, 0.079);
    for (let j = 0; j < 3; j++) {
      const y = 0.641 + 0.257 * j;
      rod(rubber, [s * 0.94, y, 3.65], [s * 0.94, y, 3.69], 0.115, 0.115, 20);
      rod(
        [0xfffbd7, 0xff1633, 0xff9d09][j],
        [s * 0.94, y, 3.69],
        [s * 0.94, y, 3.7],
        0.089,
        0.089,
        20,
        j === 1 ? 'tail' : 'light',
      );
    }
  }
  box(blue, 0, 1.274, 3.61, 2.37, 0.217, 0.019);
  box(aqua, 0, 1.433, 3.61, 2.37, 0.048, 0.019);
  box(rubber, 0, 0.399, 3.61, 2.354, 0.205, 0.19);
  box(alloy, 0, 0.513, 3.64, 2.29, 0.041, 0.15);
  for (const x of [-1, -0.181, 0, 0.181, 1]) box(0xff2131, x, 2.827, 3.61, 0.119, 0.054, 0.041, 'tail');
  // Amber route number on a recessed destination board.
  box(rubber, 0, 2.639, 3.611, 0.756, 0.264, 0.042);
  box(0xffbd42, 0, 2.718, 3.64, 0.15, 0.033, 0.018, 'light');
  face(
    0xffbd42,
    [
      [0.033, 2.704, 3.65],
      [0.074, 2.704, 3.65],
      [-0.014, 2.55, 3.65],
      [-0.058, 2.55, 3.65],
    ],
    'light',
  );
}

export function regent({ box, rod, face }, paint) {
  // Floating roof, bright waistline, flush handles and split tailgate.
  box(rubber, 0, 1.822, 2.205, 1.833, 0.105, 0.312);
  box(0xf12a3f, 0, 1.79, 2.366, 0.761, 0.023, 0.019, 'tail');
  box(rubber, 0, 1.049, 2.546, 1.903, 0.249, 0.055);
  box(trim, 0, 0.61, 2.542, 1.852, 0.018, 0.025);
  box(rubber, 0, 0.387, 2.534, 1.878, 0.218, 0.113);
  box(alloy, 0, 0.338, 2.605, 1.66, 0.063, 0.043);
  for (const s of sides) {
    box(chrome, s * 0.918, 1.172, 0.554, 0.045, 0.024, 3.625);
    box(trim, s * 1.009, 0.34, 0, 0.076, 0.108, 2.03);
    box(alloy, s * 1.044, 0.397, 0, 0.015, 0.025, 2.03);
    for (const z of [0.044, 1.08]) box(alloy, s * 1.031, 1.026, z, 0.021, 0.023, 0.16);
    box(rubber, s * 1.031, 0.871, -0.944, 0.024, 0.37, 0.103);
    for (const z of [-0.973, -0.932]) box(chrome, s * 1.049, 0.885, z, 0.014, 0.316, 0.012);
    box(0xff1b32, s * 0.733, 1.128, 2.581, 0.38, 0.032, 0.023, 'tail');
    box(0xff1b32, s * 0.889, 1.019, 2.581, 0.049, 0.21, 0.023, 'tail');
    box(0xffefe1, s * 0.778, 1.036, 2.581, 0.12, 0.024, 0.018, 'light');
    box(0xff2242, s * 0.827, 0.481, 2.59, 0.21, 0.026, 0.012, 'tail');
    box(alloy, s * 0.674, 0.396, 2.615, 0.307, 0.112, 0.036);
    box(rubber, s * 0.674, 0.396, 2.639, 0.264, 0.075, 0.019);
    // Narrow running lights and a deep checker grille.
    box(0xffffff, s * 0.685, 1.034, -2.603, 0.477, 0.032, 0.022, 'light');
    face(
      paint,
      [
        [s * 0.46, 0.938, -2.611],
        [s * 0.924, 0.938, -2.611],
        [s * 0.923, 0.826, -2.613],
        [s * 0.511, 0.81, -2.613],
      ],
      'paint',
    );
  }
  for (let i = -6; i <= 6; i++)
    rod(alloy, [i * 0.068, 0.757, -2.593], [i * 0.068 + 0.054, 1.001, -2.593], 0.007);
}

export function patchSedan({ box, face, rod }) {
  // Mismatched junkyard trunk lid, faded rear bumper and wedge tail lamps.
  const trunk = 0x327069;
  box(trunk, 0, 0.797, 2.42, 1.317, 0.368, 0.033, 'paint');
  box(chrome, 0, 0.815, 2.448, 0.574, 0.02, 0.018);
  box(trim, 0, 0.54, 2.421, 1.575, 0.021, 0.026);
  box(0x646a76, 0, 0.368, 2.403, 1.619, 0.299, 0.084, 'paint');
  box(0xdc151b, 0, 1.051, 1.552, 0.308, 0.046, 0.081, 'tail');
  for (const s of sides) {
    const edge = (x, y) => [s * x, y, 2.463];
    face(0xcf1026, [edge(0.304, 0.851), edge(0.817, 0.941), edge(0.803, 0.695), edge(0.477, 0.676)], 'tail');
    box(0xffebcc, s * 0.631, 0.764, 2.468, 0.284, 0.044, 0.018, 'light');
    box(0xb42a2a, s * 0.877, 0.806, 2.258, 0.026, 0.161, 0.224, 'tail');
    box(0xa7a59a, s * 0.887, 0.524, 0, 0.029, 0.042, 1.94);
    box(0xffeac4, s * 0.615, 0.627, -2.483, 0.384, 0.1, 0.021, 'light');
    // One taped-on end of the bumper.
    if (s < 0)
      for (const x of [0.66, 0.742])
        face(alloy, [
          [-x, 0.626, 2.452],
          [-x - 0.044, 0.626, 2.452],
          [-x - 0.017, 0.417, 2.456],
          [-x + 0.024, 0.417, 2.456],
        ]);
  }
  rod(trim, [-0.59, 0.19, 2.2], [-0.59, 0.176, 2.515], 0.056);
  rod(rubber, [-0.59, 0.176, 2.515], [-0.59, 0.176, 2.523], 0.043);
}
