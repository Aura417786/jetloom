// Kestrel F9. All dimensions in airframe units. X is forward, Y is up.
import { add, sub, lerp, scale, rgb } from "./raster.mjs";
const coat = (s, other = {}) => ({ tint: rgb(s), ...other });
const paint = (s, sheen = 0.2) => coat(s, { sheen });
const ink = (s, zShift = 0.005) => coat(s, { lit: false, zShift });
const seam = paint("#466282", 0.09),
  belly = paint("#203362", 0.09),
  lead = paint("#101e46", 0.05),
  carbon = paint("#081332", 0.01);
const china = paint("#effdff", 0.23),
  white = paint("#fbfeff"),
  haze = paint("#a8c6d9", 0.35),
  nickel = paint("#6a93ae", 0.48),
  aluminum = paint("#c8ddea", 0.55);
const beam = ink("#fff7a2"),
  darkWire = ink("#172758"),
  red = ink("#ff4b32"),
  rail = ink("#d3fdff"),
  canopy = coat("#103260", { sky: 0.6, sheen: 0.46, gloss: 7 });
const azure = paint("#096beb", 0.13),
  royal = paint("#07389f", 0.14),
  teal = paint("#20d8f7", 0.1),
  blaze = paint("#ff5a28", 0.08),
  peach = paint("#ff9a48", 0.09);
const enameled = (color, z = 0.004) => ({ ...color, zShift: z });
export function fuselage(orange = false) {
  const blue = orange ? blaze : azure,
    deep = orange ? paint("#bb3026", 0.1) : royal,
    bright = orange ? peach : teal,
    accent = orange ? azure : blaze;
  const tris = [];
  const tri = (m, a, b, c) => tris.push([a, b, c, m]);
  function quad(m, a, b, c, d) {
    tri(m, a, b, c);
    tri(m, a, c, d);
  }
  function poly(m, ...points) {
    for (let i = 1; i < points.length - 1; i++)
      tri(m, points[0], points[i], points[i + 1]);
  }
  function patch(map, m, u, v, s, t) {
    quad(m, map(u, v), map(s, v), map(s, t), map(u, t));
  }
  function digits(map, text, m, width = 0.54, gap = 0.16, stroke = 0.14) {
    // Segment masks for two overpainted racing numbers. Top, right, lower, left, middle.
    const nums = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
    for (let i = 0; i < text.length; i++) {
      const offset = i * (width + gap);
      const digit = nums[Number(text[i])];
      const draw = (a, b, c, d) =>
        patch((x, y) => map(x + offset, y), m, a, b, c, d);
      const h = stroke;
      if (digit & 1) draw(0, 0, width, h);
      if (digit & 2) draw(width - h, 0, width, 0.51);
      if (digit & 4) draw(width - h, 0.49, width, 1);
      if (digit & 8) draw(0, 1 - h, width, 1);
      if (digit & 16) draw(0, 0.49, h, 1);
      if (digit & 32) draw(0, 0, h, 0.51);
      if (digit & 64) draw(0, 0.5 - h / 2, width, 0.5 + h / 2);
    }
  }
  // Rings are [axial position, vertical offset, half height, half width, side offset].
  function ring(row, i, n) {
    const [x, y, h, w, z = 0] = row;
    const a = (i / n) * 2 * Math.PI;
    return [x, y + h * Math.cos(a), z + w * Math.sin(a)];
  }
  function loft(rows, mat, n = 24) {
    for (let k = 0; k < rows.length - 1; k++)
      for (let j = 0; j < n; j++) {
        const a = rows[k],
          b = rows[k + 1];
        const angle = ((j + 0.5) * 2 * Math.PI) / n;
        const use =
          typeof mat === "function"
            ? mat(k, j, Math.cos(angle), Math.sin(angle))
            : mat;
        if (!use) continue;
        quad(
          use,
          ring(a, j, n),
          ring(a, j + 1, n),
          ring(b, j + 1, n),
          ring(b, j, n),
        );
      }
  }
  const hull = [
    [-3.5, -0.04, 0.125, 0.23],
    [-3.06, 0, 0.32, 0.47],
    [-2.35, 0.018, 0.405, 0.57],
    [-1.1, 0.035, 0.57, 0.7],
    [-0.35, 0.04, 0.615, 0.75],
    [0.05, 0.04, 0.609, 0.738],
    [0.16, 0.04, 0.604, 0.731],
    [0.29, 0.04, 0.6, 0.725],
    [0.79, 0.048, 0.55, 0.687],
    [1.65, 0.05, 0.475, 0.567],
    [2.26, 0.043, 0.41, 0.471],
    [2.92, 0.036, 0.331, 0.39],
    [3.16, 0.037, 0.299, 0.338],
    [3.24, 0.037, 0.284, 0.326],
    [3.9, 0.02, 0.165, 0.188],
    [4.52, -0.01, 0.031, 0.034],
    [4.6, -0.01, 0, 0],
  ];
  loft(
    hull,
    (k, j, c) => {
      if (k === 15) return lead;
      if (k >= 14) return blue;
      if (k === 12) return accent;
      if (k === 11) return blue;
      if (c < -0.52) return belly;
      if (c < -0.28) return deep;
      if (c < 0) return blue;
      if (k === 5) return blue;
      if (k === 6) return bright;
      if (k === 4) return k % 2 === 0 ? deep : blue;
      if (k === 0 || k === 1) return lead;
      return c < 0.23 ? haze : china;
    },
    32,
  );
  // Dorsal spine and tinted bubble canopy. The moving key light reflects off actual rings.
  loft(
    [
      [-3.52, 0.1, 0.01, 0.01],
      [-2, 0.38, 0.25, 0.35],
      [-0.5, 0.49, 0.34, 0.42],
      [0.33, 0.55, 0.34, 0.43],
      [1.16, 0.52, 0.125, 0.36],
    ],
    (i, j, c) => (c < 0 ? lead : i === 1 ? blue : china),
  );
  const glass = [
    [-0.43, 0.54, 0.1, 0.31],
    [-0.22, 0.56, 0.29, 0.44],
    [0.2, 0.58, 0.463, 0.49],
    [0.34, 0.58, 0.506, 0.504],
    [0.83, 0.55, 0.587, 0.494],
    [1.24, 0.54, 0.564, 0.445],
    [1.67, 0.477, 0.481, 0.39],
    [1.72, 0.47, 0.46, 0.381],
    [2.18, 0.382, 0.298, 0.32],
    [2.66, 0.317, 0.09, 0.235],
    [2.74, 0.301, 0, 0],
  ];
  loft(
    glass,
    (k, j, c, s) => {
      if (c < -0.18) return null;
      if (k <= 1 || k === 6 || c < 0.13) return k === 6 ? lead : carbon;
      if (k === 2) return blue;
      if (c > 0.955 && s > 0 && k !== 8) return paint("#6293bf", 0.16);
      if (c > 0.96) return paint("#638db7", 0.15);
      if (c > 0.79 && k >= 3 && k < 8) return paint("#1b569a", 0.19);
      if (c < 0.32) return deep;
      return canopy;
    },
    32,
  );
  // A feathered streak on the glass follows the top of the canopy.
  for (const [r0, r1, steps, m] of [
    [3, 6, [0.06, 0.13, 0.09, 0.03], ink("#f6fdff", 0.018)],
    [7, 9, [0.09, 0.06, 0], ink("#cbf4ff", 0.016)],
    [3, 6, [0.04, 0.04, 0.02, 0.005], ink("#76cef3", 0.021)],
  ]) {
    for (let i = r0; i < r1; i++) {
      const start = (i) =>
        Math.abs(steps[0] - 0.04) < 0.001
          ? 2.86 + (i - r0) * 0.03
          : 1.03 + 0.22 * (i - r0);
      const pa = (i) => ring(glass[i], start(i), 32);
      const pb = (i) => ring(glass[i], start(i) + steps[i - r0] * 6, 32);
      quad(m, pa(i), pa(i + 1), pb(i + 1), pb(i));
    }
  }
  for (const side of [-1, 1]) {
    const sign = (p) => [p[0], p[1], side * p[2]];
    const face = (m, ...p) => poly(m, ...p.map(sign));
    // Main wing. Irregular span stations curve up at the tip.
    const span = [
      [0.37, -0.012, 1.56, -2.96, 0.105],
      [1.21, 0.004, 0.8, -2.84, 0.095],
      [1.52, 0.035, 0.4, -2.8, 0.09],
      [1.61, 0.045, 0.302, -2.795, 0.086],
      [2.18, 0.093, -0.262, -2.73, 0.067],
      [3.64, 0.17, -1.69, -2.75, 0.043],
      [3.76, 0.19, -1.792, -2.759, 0.04],
      [4.06, 0.26, -2.08, -2.81, 0.035],
      [4.57, 0.57, -2.61, -2.98, 0.017],
      [4.74, 0.78, -2.8, -3.075, 0.015],
    ];
    function path(v, z, bottom = false) {
      let i = 1;
      while (i < span.length - 1 && span[i][0] < z) i++;
      const a = span[i - 1],
        b = span[i],
        t = (z - a[0]) / (b[0] - a[0]);
      const [, y, f, r, h] = lerp(a, b, t);
      return [
        r + (f - r) * v,
        y +
          (bottom ? -1 : 1) *
            h *
            (0.25 + 0.75 * Math.min(1, (1 - v) * 3, v * 5)),
        z,
      ];
    }
    const divisions = [
      0, 0.056, 0.18, 0.215, 0.245, 0.62, 0.84, 0.892, 0.97, 1,
    ];
    for (let i = 0; i < span.length - 1; i++) {
      const a = span[i][0],
        b = span[i + 1][0];
      for (let j = 0; j < divisions.length - 1; j++) {
        const u = divisions[j],
          w = divisions[j + 1];
        let top = china;
        if (j === 0) top = belly;
        if (j === 1) top = haze;
        if (j === 2) top = nickel;
        if (j === 3) top = lead;
        if (j === 6) top = blue;
        if (j === 7) top = deep;
        if (j === 8) top = bright;
        if (i === 0) top = j <= 2 ? belly : royal;
        if (i === 1 || i === 2) top = i === 1 ? blue : deep;
        if (i === 5) top = accent;
        if (i === 6) top = blue;
        if (i === 7) top = j % 3 ? deep : bright;
        if (i === 8) top = blaze;
        face(top, path(u, a), path(w, a), path(w, b), path(u, b));
        face(
          j === 7 ? blue : belly,
          path(u, a, true),
          path(w, a, true),
          path(w, b, true),
          path(u, b, true),
        );
      }
      for (const u of [0, 1])
        face(
          u === 0 ? lead : aluminum,
          path(u, a),
          path(u, b),
          path(u, b, true),
          path(u, a, true),
        );
    }
    for (const z of [1.85, 2.03, 2.142, 3.53]) {
      for (const [u, w] of [
        [0.247, 0.62],
        [0.62, 0.832],
      ])
        face(
          enameled(z === 1.85 ? accent : z === 2.03 ? blue : aluminum),
          path(u, z),
          path(w, z),
          path(w, z + (z === 1.85 ? 0.088 : 0.035)),
          path(u, z + (z === 1.85 ? 0.088 : 0.035)),
        );
    }
    // Perspective-correct wing markings, at the wing chord.
    const map = (u, v) => {
      const s = u;
      const z = 2.34 + s * 0.87;
      const p = path(0.73 - 0.435 * v, z);
      return sign(add(p, [0, 0.013, 0]));
    };
    if (side > 0) digits(map, "09", ink("#102c5b", 0.014));
    else
      for (const u of [0.24, 0.52, 0.8])
        quad(
          ink("#1b3974", 0.023),
          map(u, 0),
          map(u + 0.14, 0),
          map(u + 0.22, 0.96),
          map(u + 0.08, 0.96),
        );
    const panel = (m, a, b, c, d) =>
      face(enameled(m), path(a, b), path(c, b), path(c, d), path(a, d));
    for (const z of [2.365, 2.455, 2.54, 2.62, 2.7, 2.78, 2.86])
      panel(lead, 0.083, z, 0.157, z + 0.027);
    for (const z of [3.05, 3.14, 3.23, 3.32])
      panel(blue, 0.075, z, 0.142, z + 0.033);
    // Twin ramjets with concentric lips, intake vanes and a glowing exhaust core.
    const z = side * 0.992;
    const pod = (x, h, w = h, y = 0.025) => [x, y, h, w, z];
    const bodies = [
      pod(-4.11, 0.293),
      pod(-3.97, 0.355),
      pod(-3.75, 0.372),
      pod(-3.64, 0.39),
      pod(-3.27, 0.415),
      pod(-3.22, 0.426),
      pod(-2.98, 0.447),
      pod(-2.59, 0.466),
      pod(-1.66, 0.491),
      pod(-1.52, 0.505),
      pod(-1.31, 0.503),
      pod(-0.39, 0.463),
      pod(-0.315, 0.461),
      pod(0.56, 0.402),
      pod(0.698, 0.376),
      pod(0.699, 0.315),
      pod(0.466, 0.281),
      pod(0.431, 0),
    ];
    loft(
      bodies,
      (k, j, c) => {
        if (k === 0) return nickel;
        if (k === 1) return j % 3 === 0 ? nickel : belly;
        if (k === 2) return bright;
        if (k === 3) return j % 3 === 0 ? seam : lead;
        if (k === 4) return carbon;
        if (k === 5) return deep;
        if (k === 6) return blue;
        if (k === 8 || k === 9) return k === 8 ? bright : blue;
        if (k === 11) return seam;
        if (k === 13) return accent;
        if (k === 14) return aluminum;
        if (k === 15) return lead;
        if (k === 16) return j % 3 === 0 ? seam : carbon;
        if (c < -0.37) return belly;
        if (c < -0.06) return royal;
        return c > 0.39 ? china : aluminum;
      },
      28,
    );
    loft([pod(0.446, 0.125), pod(0.55, 0.103), pod(0.72, 0)], (k, j, c) =>
      k ? nickel : seam,
    );
    loft(
      [
        pod(-4.11, 0.296),
        pod(-4.13, 0.24),
        pod(-4.075, 0.2),
        pod(-4.076, 0.13),
        pod(-4.13, 0),
      ],
      (k) => [lead, bright, white, beam][k],
    );
    // Twin canted rudders.
    const tail = (u, v, off = 0) => [
      -3.25 + 0.62 * (1 - v) + 0.78 * u - 1.15 * v + u * (1 - v),
      0.25 + 1.56 * v,
      1 + 0.19 * v + off * (1 - 0.64 * v),
    ];
    for (const off of [0.067, -0.067]) {
      for (const [f, g, m] of [
        [0, 0.16, lead],
        [0.16, 0.24, blue],
        [0.24, 0.28, bright],
        [0.28, 0.66, china],
        [0.66, 0.715, blue],
        [0.715, 0.89, deep],
        [0.89, 0.94, accent],
        [0.94, 1, china],
      ]) {
        face(
          m,
          tail(0, f, off),
          tail(1, f, off),
          tail(1, g, off),
          tail(0, g, off),
        );
      }
    }
    for (const i of [0, 1])
      face(
        i ? nickel : belly,
        tail(i, 0, -0.067),
        tail(i, 1, -0.067),
        tail(i, 1, 0.067),
        tail(i, 0, 0.067),
      );
    face(
      china,
      tail(0, 1, -0.067),
      tail(1, 1, -0.067),
      tail(1, 1, 0.067),
      tail(0, 1, 0.067),
    );
    for (let j = 0; j < 3; j++) {
      const u = 0.19 + 0.135 * j;
      face(
        ink("#19396e", 0.026),
        tail(u, 0.32, 0.072),
        tail(u + 0.096, 0.32, 0.072),
        tail(u + 0.223, 0.61, 0.072),
        tail(u + 0.135, 0.61, 0.072),
      );
    }
    face(
      deep,
      [-3.13, 0.15, 0.93],
      [-3.46, 0.18, 2.22],
      [-4.12, 0.18, 2.42],
      [-3.9, 0.13, 1],
    );
    face(
      bright,
      [-3.86, 0.171, 2.333],
      [-4.12, 0.19, 2.42],
      [-3.911, 0.172, 1],
      [-3.82, 0.18, 1],
    );
    face(
      lead,
      [-3.13, 0.15, 0.93],
      [-3.46, 0.18, 2.22],
      [-3.46, 0.06, 2.22],
      [-3.13, 0.05, 0.93],
    );
    // Canard and navigation markings.
    face(
      blue,
      [1.1, -0.034, 0.458],
      [2.8, 0.017, 0.36],
      [1.59, -0.14, 1.69],
      [1.19, -0.174, 1.714],
    );
    face(
      enameled(china),
      [1.37, -0.012, 0.46],
      [2.66, 0.026, 0.36],
      [1.73, -0.092, 1.39],
      [1.316, -0.124, 1.421],
    );
    face(
      enameled(accent),
      [1.19, -0.163, 1.714],
      [1.59, -0.135, 1.69],
      [1.68, -0.11, 1.58],
      [1.24, -0.143, 1.603],
    );
    const bodyPoint = (x, u, extra = 0.012) => [
      x,
      0.025 + (0.476 - 0.048 * x + extra) * Math.cos(u),
      0.992 + (0.476 - 0.048 * x + extra) * Math.sin(u),
    ];
    const detail = (m, x1, x2, a, b, shear = 0, eps = 0.009) => {
      const steps = Math.ceil((b - a) / 0.11);
      for (let i = 0; i < steps; i++) {
        const u = a + ((b - a) * i) / steps,
          v = a + ((b - a) * (i + 1)) / steps;
        face(
          m,
          bodyPoint(x1 + shear * u, u, eps),
          bodyPoint(x2 + shear * u, u, eps),
          bodyPoint(x2 + shear * v, v, eps),
          bodyPoint(x1 + shear * v, v, eps),
        );
      }
    };
    for (let j = 0; j < 6; j++) {
      const x = -0.649 - 0.11 * j;
      detail(ink("#253962", 0.001), x, x + 0.054, 0.73, 1.44, -0.019);
      detail(
        ink("#567da1", 0.003),
        x + 0.006,
        x + 0.049,
        0.754,
        1.06,
        -0.019,
        0.018,
      );
    }
    detail(ink("#4a6682"), -0.23, 0.46, 0.62, 0.647, -0.01);
    detail(ink("#ff602b"), -0.203, 0.409, 1.12, 1.32, -0.046);
    detail(ink("#0d2249"), -0.223, 0.306, 1.41, 1.45, -0.046);
    for (let j = 0; j < 4; j++)
      detail(
        ink("#263769"),
        0.11 - 0.078 * j,
        0.13 - 0.078 * j,
        0.93,
        1.013,
        0,
        0.011,
      );
    for (const a of [0.47, 1.67, 1.97])
      detail(ink("#082b65"), -1.28, -0.48, a, a + 0.023, 0.016, 0.008);
    for (const x of [-0.29, 0.43])
      detail(ink("#405684"), x, x + 0.024, 0.57, 1.52, -0.017);
    for (let j = 0; j < 3; j++)
      detail(ink("#1c4980"), 0.23 + 0.06 * j, 0.26 + 0.06 * j, 0.75, 1.02, 0.0);
    // Small service hatch following the upper tube, further aft.
    function band(x, t, r = 0.485) {
      return [x, 0.025 + r * Math.cos(t), 0.992 + r * Math.sin(t)];
    }
    for (let j = 0; j < 6; j++) {
      const a = 0.45 + j * 0.156,
        b = a + 0.157;
      face(
        ink("#324971", 0.008),
        band(-2.44, a),
        band(-1.806, a),
        band(-1.806, b),
        band(-2.44, b),
      );
      face(
        ink("#326fe3", 0.018),
        band(-2.43, a, 0.491),
        band(-1.868, a, 0.491),
        band(-1.868, b, 0.491),
        band(-2.43, b, 0.491),
      );
      face(
        ink("#cce9ff", 0.024),
        band(-2.3, a, 0.497),
        band(-2.25, a, 0.497),
        band(-2.25, b, 0.497),
        band(-2.3, b, 0.497),
      );
    }
    const letterMap = (u, v) => [
      1.036 + 0.429 * u - 0.035 * v,
      0.262 - 0.187 * v,
      side * (0.653 - 0.084 * u + 0.062 * v),
    ];
    digits(letterMap, "09", ink("#152e60", 0.02));
    loft(
      [
        [1.67, 0.186, 0.02, 0.016, side * 0.559],
        [1.99, 0.164, 0.02, 0.016, side * 0.49],
        [2.04, 0.155, 0, 0, side * 0.481],
      ],
      side > 0 ? red : rail,
      8,
    );
    loft(
      [
        [-2.57, 0.644, 0, 0, side * 4.724],
        [-2.827, 0.63, 0.057, 0.052, side * 4.734],
        [-3.25, 0.652, 0.027, 0.029, side * 4.767],
        [-3.29, 0.65, 0, 0, side * 4.77],
      ],
      (k) => [china, deep, side > 0 ? red : rail][k],
      10,
    );
  }
  return tris;
}
