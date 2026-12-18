// Tiny build-time supersampled renderer. Geometry is shared by the poster and flight poses.
import { crc32, deflateSync } from "node:zlib";
export const sub = (a, b) => a.map((v, i) => v - b[i]);
export const scale = (a, c) => a.map((v) => v * c);
export const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
export const mul = (a, b) => a.map((v, i) => v * b[i]);
export const add = (...points) =>
  points.reduce((a, b) => a.map((v, i) => v + b[i]));
export const lerp = (a, b, t) => add(scale(a, 1 - t), scale(b, t));
export const cross = ([x, y, z], [a, b, c]) => [
  y * c - z * b,
  z * a - x * c,
  x * b - y * a,
];
export const unit = (a) => scale(a, 1 / (Math.hypot(...a) || 1));
export const sat = (t) => Math.max(0, Math.min(1, t));
export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const radians = (x) => (x * Math.PI) / 180;
export function paint(tris, settings) {
  const {
    yaw = 30,
    elevation = 18,
    rotation = -25,
    pitch = 0,
    roll = 0,
    span = 10,
    w = 1600,
    h = 1050,
    samples = 2,
    perspective = 19,
    center = [0, 0, 0],
    outline = 1,
  } = settings;
  const [a, b, r, q, t] = [yaw, elevation, rotation, pitch, roll].map(radians);
  const cam = [
    Math.sin(a) * Math.cos(b),
    Math.sin(b),
    Math.cos(a) * Math.cos(b),
  ];
  const right = unit([cam[2], 0, -cam[0]]),
    up = unit(cross(cam, right));
  const W = w * samples,
    H = h * samples;
  const zbuf = new Float32Array(W * H).fill(-100);
  const cols = new Uint8ClampedArray(W * H * 4);
  const light = unit([0.2, 0.96, 0.38]);
  function transform([x, y, z]) {
    const v = [
      x,
      y * Math.cos(t) - z * Math.sin(t),
      z * Math.cos(t) + y * Math.sin(t),
    ];
    return [
      v[0] * Math.cos(q) - v[1] * Math.sin(q),
      v[1] * Math.cos(q) + v[0] * Math.sin(q),
      v[2],
    ];
  }
  function screen(p) {
    const v = sub(p, center);
    const Z = dot(v, cam);
    const m = ((W / span) * perspective) / (perspective - Z);
    const X = m * dot(v, right),
      Y = -m * dot(v, up);
    return [
      W * 0.5 + X * Math.cos(r) - Y * Math.sin(r),
      H * 0.5 + X * Math.sin(r) + Y * Math.cos(r),
      Z / (1 - Z / perspective),
    ];
  }
  function shade(p, n, material) {
    const { tint, lit = true, sheen = 0.15, gloss = 23, sky = 0 } = material;
    if (!lit) return tint;
    if (dot(n, sub(scale(cam, perspective), p)) < 0) n = scale(n, -1);
    const top = dot(n, light);
    const v = sat((top + 0.36) / 1.1);
    const glossiness = Math.max(0, dot(n, unit(add(cam, light)))) ** gloss;
    const edge = (1 - sat(dot(n, cam))) ** 3;
    // Cool skylight underneath, a warm directional key and a narrow chrome sheen.
    const shadows = mul(tint, [0.44, 0.55, 0.72]);
    const sun = mul(tint, [1.1, 1.08, 1.06]);
    let base = lerp(shadows, sun, v);
    base = add(
      base,
      scale([252, 255, 255], glossiness * sheen),
      scale([80, 147, 225], edge * (0.14 + sky)),
    );
    return base;
  }
  const empty = () => [Infinity, Infinity, -Infinity, -Infinity];
  const bounds = empty();
  for (const [p0, p1, p2, mat] of tris) {
    const xyz = [p0, p1, p2].map(transform);
    const normal = unit(cross(sub(xyz[1], xyz[0]), sub(xyz[2], xyz[0])));
    const color = shade(scale(add(...xyz), 1 / 3), normal, mat);
    const [P, Q, R] = xyz.map(screen);
    const loX = Math.floor(Math.min(P[0], Q[0], R[0])),
      hiX = Math.ceil(Math.max(P[0], Q[0], R[0]));
    const loY = Math.floor(Math.min(P[1], Q[1], R[1])),
      hiY = Math.ceil(Math.max(P[1], Q[1], R[1]));
    bounds[0] = Math.min(bounds[0], loX);
    bounds[1] = Math.min(bounds[1], loY);
    bounds[2] = Math.max(bounds[2], hiX);
    bounds[3] = Math.max(bounds[3], hiY);
    const V = sub(Q, P),
      U = sub(R, P);
    const det = V[0] * U[1] - V[1] * U[0];
    if (Math.abs(det) < 1e-6) continue;
    const ax = U[1] / det,
      ay = -U[0] / det,
      bx = -V[1] / det,
      by = V[0] / det;
    const zShift = mat.zShift ?? 0;
    for (let y = Math.max(0, loY); y < Math.min(H, hiY); y++) {
      const dy = y + 0.5 - P[1],
        row = y * W;
      for (let x = Math.max(0, loX); x < Math.min(W, hiX); x++) {
        const dx = x + 0.5 - P[0];
        const u = dx * ax + dy * ay,
          v = dx * bx + dy * by;
        if (u < -0.000002 || v < -0.000002 || u + v > 1.000002) continue;
        const z = P[2] + u * V[2] + v * U[2] + zShift;
        const i = row + x;
        if (z < zbuf[i]) continue;
        zbuf[i] = z;
        const k = 4 * i;
        cols[k] = color[0];
        cols[k + 1] = color[1];
        cols[k + 2] = color[2];
        cols[k + 3] = 255;
      }
    }
  }
  const img = Buffer.alloc(w * h * 4);
  const D = Math.max(1, Math.round(outline * samples));
  const threshold = Math.max(0.13, (13 * span) / W);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let a = 0,
        b = 0,
        c = 0,
        n = 0;
      for (let j = 0; j < samples; j++)
        for (let i = 0; i < samples; i++) {
          const idx = (samples * y + j) * W + x * samples + i;
          const k = idx * 4;
          if (!cols[k + 3]) continue;
          const z = zbuf[idx];
          const rim =
            outline > 0 &&
            Math.min(
              zbuf[idx - D],
              zbuf[idx + D],
              zbuf[idx - D * W],
              zbuf[idx + D * W],
            ) <
              z - threshold;
          const ao =
            Math.max(
              zbuf[idx + D * 3],
              zbuf[idx - D * 3],
              zbuf[idx + 3 * D * W],
              zbuf[idx - 3 * D * W],
            ) -
              z >
            threshold * 1.2
              ? 0.84
              : 1;
          const f = rim ? 0.22 : ao;
          a += cols[k] * f + 8 * (1 - f);
          b += cols[k + 1] * f + 27 * (1 - f);
          c += cols[k + 2] * f + 53 * (1 - f);
          n++;
        }
      if (n) {
        const k = (y * w + x) * 4;
        img[k] = Math.round(a / n);
        img[k + 1] = Math.round(b / n);
        img[k + 2] = Math.round(c / n);
        img[k + 3] = Math.round((n * 255) / (samples * samples));
      }
    }
  const project = (p) =>
    screen(transform(p))
      .slice(0, 2)
      .map((x) => +(x / samples).toFixed(3));
  return { img, project, bounds: bounds.map((v) => Math.round(v / samples)) };
}
function word(x) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(x >>> 0);
  return b;
}
function chunk(type, data) {
  const payload = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([word(data.length), payload, word(crc32(payload))]);
}
export function png(w, h, pixels) {
  const bytes = 4 * w + 1;
  const raster = Buffer.alloc(h * bytes);
  for (let y = 0; y < h; y++) {
    raster[y * bytes] = 1;
    for (let x = 0; x < bytes - 1; x++)
      raster[y * bytes + x + 1] =
        (pixels[y * 4 * w + x] - (x >= 4 ? pixels[y * 4 * w + x - 4] : 0)) &
        255;
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk(
      "IHDR",
      Buffer.concat([word(w), word(h), Buffer.from([8, 6, 0, 0, 0])]),
    ),
    chunk("IDAT", deflateSync(raster, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
