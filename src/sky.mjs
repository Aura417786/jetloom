// Original vector scenery. A painted background plus depth-separated caches.
const TAU = Math.PI * 2;
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
export const mix = (x, y, t) => x + (y - x) * t;
export function dice(seed) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
export function poly(c, fill, ...ps) {
  c.fillStyle = fill;
  c.beginPath();
  for (let j = 0; j < ps.length; j += 2) c.lineTo(ps[j], ps[j + 1]);
  c.closePath();
  c.fill();
}
export function line(c, color, width, ...ps) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  for (let j = 0; j < ps.length; j += 2) c.lineTo(ps[j], ps[j + 1]);
  c.stroke();
}
export function disk(c, x, y, r, color, ratio = 1) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, r, r * ratio, 0, 0, TAU);
  c.fill();
}
export function glow(c, x, y, size, stops) {
  const l = c.createRadialGradient(x, y, 0, x, y, size);
  for (const [i, color] of stops) l.addColorStop(i, color);
  c.fillStyle = l;
  c.fillRect(x - size, y - size, size * 2, size * 2);
}
export function layer(width, height, paint) {
  const el = document.createElement("canvas");
  el.width = Math.round(width);
  el.height = Math.round(height);
  const c = el.getContext("2d");
  paint(c, el.width, el.height);
  return el;
}
function grad(c, x, y, z, t, stops) {
  const g = c.createLinearGradient(x, y, z, t);
  for (const [a, v] of stops) g.addColorStop(a, v);
  return g;
}
export const skies = [
  {
    top: "#0756c3",
    mid: "#189bec",
    horizon: "#97e2fd",
    low: "#338de0",
    fog: "#d4f3ff",
    orb: "#fffdf1",
    halo: "#f7ffff95",
    fog2: "#5acaff",
    shadow: "#4a94e1",
    bright: "#fbfdff",
    ice: "#a4dafa",
    coast: "#4f98cd",
    pier: "#1266ad",
    dark: "#092961",
    lit: "#dcf6ff",
    lamp: "#ffe365",
    name: "Breakwater",
  },
  {
    top: "#4c4098",
    mid: "#c064a2",
    horizon: "#ffbf95",
    low: "#e98391",
    fog: "#ffe2c4",
    orb: "#fffde1",
    halo: "#ffa8589c",
    fog2: "#f69687",
    shadow: "#9f6eaf",
    bright: "#fff1ce",
    ice: "#f7a4a0",
    coast: "#b56ca5",
    pier: "#823b84",
    dark: "#411c61",
    lit: "#ffcea5",
    lamp: "#fff46d",
    name: "Sunspoke",
  },
  {
    top: "#0b0a4a",
    mid: "#2847ae",
    horizon: "#858cf2",
    low: "#482a96",
    fog: "#bcadff",
    orb: "#fff6ed",
    halo: "#76baffb0",
    fog2: "#746bec",
    shadow: "#3d3996",
    bright: "#c0cbff",
    ice: "#706dda",
    coast: "#544abc",
    pier: "#262480",
    dark: "#120f48",
    lit: "#7cb5ff",
    lamp: "#fff14c",
    name: "Orbit Pier",
  },
];
// Multiple scalloped layers share one silhouette. They read at speed without a texture download.
function cloud(c, rnd, x, y, r, p, detail = 1) {
  c.save();
  c.translate(x, y);
  c.scale(r, r * 0.86);
  const pieces = [];
  const n = 11 + Math.floor(detail * 9);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.36 * rnd()) / n;
    const edge = Math.sin(Math.PI * u);
    const px = (u - 0.5) * 4.7;
    const rad = (0.15 + 0.52 * rnd()) * (0.52 + edge * 0.6);
    const py = 0.1 - (0.3 + 0.51 * rnd()) * edge;
    pieces.push([px, py, rad]);
    if (detail && i % 2 === 0)
      pieces.push([px + 0.53 * rad, py - rad * 0.78, rad * 0.39]);
  }
  const profile = (dx, dy, k, col) => {
    c.fillStyle = col;
    c.beginPath();
    for (const [x, y, r] of pieces) {
      const a = Math.max(0.001, r * k);
      c.moveTo(x + dx + a, y + dy);
      c.arc(x + dx, y + dy, a, 0, TAU);
    }
    c.ellipse(0, 0.02 + dy, 2.1, 0.4, 0, 0, TAU);
    c.fill();
  };
  profile(0, 0, 1.01, p.bright);
  profile(-0.07, 0.093, 0.99, p.fog);
  profile(-0.16, 0.19, 0.9, p.ice);
  c.fillStyle = p.ice;
  c.fillRect(-2.28, 0.08, 4.34, 0.48);
  profile(-0.21, 0.34, 0.75, p.shadow);
  for (let i = 0; i < 9; i++) {
    const x = -2.6 + rnd() * 3.4,
      dy = rnd() * 0.56 + 0.05,
      b = 0.4 + rnd() * 2.7;
    poly(
      c,
      i % 3 === 0 ? p.ice : p.shadow,
      x,
      dy,
      x + b,
      dy - 0.11,
      x + b * 0.64,
      dy + 0.028,
    );
  }
  c.restore();
}
function tower(c, x, y, s, p, id, detail = false) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  // Harbour pylons with sloping racing numerals, structural ribs and paired antennae.
  poly(c, p.dark, -39, 70, -31, -120, -13, -163, 13, -163, 31, -120, 39, 70);
  poly(c, p.pier, 0, 70, 1, -154, 16, -154, 32, -109, 40, 70);
  poly(c, p.lit, 16, -154, 32, -109, 40, 70, 33, 70, 26, -107);
  poly(c, p.lit, -27, -113, -16, -144, 14, -144, 22, -114);
  poly(c, p.dark, -26, -102, 29, -101, 28, -31, -31, -24);
  poly(c, p.lamp, -30, -26, 27, -38, 30, -31, -30, -18);
  for (let j = 0; j < 3; j++) {
    poly(
      c,
      j === 1 ? p.lamp : p.lit,
      -27,
      -92 + 13 * j,
      -17,
      -94 + 13 * j,
      -22,
      -85 + 13 * j,
      -31,
      -83 + 13 * j,
    );
    line(c, p.pier, 4, -30, 1 + 12 * j, 30, -8 + 12 * j);
  }
  if (detail) {
    c.save();
    c.transform(0.91, -0.23, -0.055, 1, 2, -53);
    c.font = "italic 900 38px Barlow, sans-serif";
    c.fillStyle = "white";
    c.textAlign = "center";
    c.fillText(id, 0, 0);
    c.restore();
  }
  for (let j = 0; j < 3; j++) {
    const xx = -7 + 6 * j,
      top = -174 - (j % 2 ? 22 : 0);
    line(c, p.dark, 2, xx, -150, xx, top);
    disk(c, xx, top, 2.5, j % 2 ? p.lamp : p.bright);
  }
  c.restore();
}
function marina(c, rnd, w, h, p) {
  const base = 0.874 * h;
  for (let j = 0; j < 4; j++) {
    const x = (j * 0.33 - 0.02) * w;
    const r = w * 0.24;
    poly(
      c,
      p.coast,
      x - r,
      base,
      x - r * 0.51,
      base - 65,
      x - r * 0.3,
      base - 81,
      x - r * 0.14,
      base - 116,
      x + r * 0.08,
      base - 92,
      x + r * 0.7,
      base - 31,
      x + r,
      base + 26,
    );
  }
  for (let i = 0; i < w / 12; i++) {
    const x = rnd() * w;
    const y = base - Math.pow(0.38 + rnd() * 0.84, 2) * 85 - 23;
    const width = 4 + 15 * rnd();
    c.fillStyle = rnd() > 0.4 ? p.pier : p.coast;
    c.fillRect(x, y, width, base - y);
    c.fillStyle = p.lit;
    c.fillRect(x + width - 2, y, 2, base - y);
    if (rnd() < 0.34) line(c, p.lit, 1, x, y, x, y - 3 - 26 * rnd());
  }
  for (let i = 0; i < 120; i++) {
    const x = w * rnd(),
      y = base + rnd() * h * 0.14;
    poly(
      c,
      i % 4 ? p.ice : p.bright,
      x,
      y,
      x + 34 * rnd(),
      y - 1.3,
      x + 48 * rnd(),
      y + 1.2,
    );
  }
}
function port(c, x, y, scale, p) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  const random = dice(107);
  // Strut and cantilevered platform.
  for (let j = -2; j < 3; j++) {
    poly(
      c,
      p.dark,
      -118 + 68 * j,
      9,
      -91 + 68 * j,
      3,
      -41 + j * 27,
      179,
      -93 + j * 19,
      182,
    );
    poly(
      c,
      p.pier,
      -94 + 68 * j,
      3,
      -74 + 68 * j,
      2,
      -33 + j * 27,
      179,
      -41 + j * 27,
      179,
    );
  }
  for (let i = 0; i < 6; i++)
    tower(c, -173 + 66 * i, -36 - i * 3.8, 0.3 + 0.024 * i, p, "", false);
  tower(c, 112, -99, 1.15, p, "09", true);
  for (let j = 3; j >= 0; j--) {
    const k = 7 * j;
    poly(
      c,
      p.pier,
      -333 + k * 4,
      -24 + k,
      263 - k * 4,
      -97 + k,
      198,
      -13 + k,
      -244,
      36 + k,
    );
    poly(
      c,
      j === 0 ? p.lit : p.dark,
      -323 + k * 4,
      -15 + k,
      264 - k * 4,
      -90 + k,
      226 - k * 4,
      -73 + k,
      -300 + k * 4,
      -2 + k,
    );
  }
  for (let i = 0; i < 180; i++) {
    const u = random(),
      y = -35 - 64 * u + 7 * random();
    c.fillStyle = i % 3 === 0 ? p.lamp : p.lit;
    c.fillRect(-284 + 515 * u, y, 1 + 3 * random(), 2);
  }
  for (let i = 0; i < 10; i++) {
    const f = -259 + i * 49,
      v = -38 - i * 6.2;
    line(c, p.dark, 2, f, v, f, v - 35);
    poly(c, i % 2 ? p.bright : p.lamp, f, v - 35, f - 20, v - 29, f, v - 22);
  }
  c.restore();
}
function vista(c, W, H, id, home) {
  const p = skies[id],
    rnd = dice(8147 + id * 53);
  const w = (900 * W) / H,
    h = 900;
  c.scale(H / h, H / h);
  const low = home ? 0.61 : 0.64;
  c.fillStyle = grad(c, 0, 0, 0, h, [
    [0, p.top],
    [0.38, p.mid],
    [low, p.horizon],
    [0.854, p.fog],
    [1, p.low],
  ]);
  c.fillRect(0, 0, w, h);
  const sx = w * (home ? 0.828 : [0.82, 0.32, 0.66][id]),
    sy = home ? 240 : [264, 408, 233][id];
  glow(c, sx, sy, 378, [
    [0, p.bright],
    [0.21, p.halo],
    [1, "#fffcf300"],
  ]);
  disk(c, sx, sy, home ? 87 : id === 1 ? 146 : 66, p.orb);
  c.globalAlpha = 0.23;
  for (let j = 0; j < 10; j++) {
    const x = w * rnd(),
      y = sy - 90 + 195 * rnd();
    poly(c, p.bright, x - 250, y + 7, x + 310, y - 13, x + 16, y + 1);
  }
  if (id === 2) {
    c.globalAlpha = 0.9;
    for (let j = 0; j < 160; j++)
      disk(c, w * rnd(), rnd() * h * 0.62, 0.38 + rnd() * 1.2, p.lit);
  }
  c.globalAlpha = 0.77;
  for (let i = 0; i < Math.ceil(w / 180) + 1; i++)
    cloud(c, rnd, i * 194, 634 + 37 * rnd(), 34 + rnd() * 37, p, 0);
  c.globalAlpha = 0.38;
  marina(c, rnd, w, h, p);
  c.globalAlpha = 1;
  c.fillStyle = grad(c, 0, 420, 0, h, [
    [0, p.horizon + "00"],
    [0.74, p.horizon + "84"],
    [1, p.horizon + "20"],
  ]);
  c.fillRect(0, 420, w, h);
  c.globalAlpha = home ? 0.92 : 0.49;
  cloud(c, rnd, w * 0.38, 562, 83, p);
  cloud(c, rnd, w * 0.08, 507, 102, p);
  cloud(c, rnd, w * 0.975, 485, 118, p);
  cloud(c, rnd, w * 0.94, 545, 91, p);
  cloud(c, rnd, w * (home ? 0.12 : 0.6), 333, 31, p);
  cloud(c, rnd, w * 0.04, 377, 58, p);
  c.globalAlpha = 0.4;
  for (let i = 0; i < 24; i++) {
    const x = w * rnd(),
      y = 135 + rnd() * 458;
    poly(
      c,
      p.bright,
      x,
      y,
      x + 46 + 208 * rnd(),
      y - 3 - 12 * rnd(),
      x + 39,
      y + 3,
    );
  }
  c.globalAlpha = home ? 0.83 : 0.46;
  port(c, w * (home ? 0.851 : 0.19), home ? 800 : 883, home ? 0.86 : 0.59, p);
  if (!home) port(c, w * 0.912, 842, 0.48, p);
  c.globalAlpha = 1;
  if (!home) {
    c.fillStyle = grad(c, 0, 0, 0, h, [
      [0, "#0520548c"],
      [0.3, "#04174c34"],
      [0.68, "#05255444"],
      [1, "#00102dc7"],
    ]);
    c.fillRect(0, 0, w, h);
  } else {
    c.fillStyle = grad(c, 0, 0, w * 0.706, 0, [
      [0, "#031a51fc"],
      [0.28, "#03255bed"],
      [0.64, "#032562af"],
      [1, "#054b8b00"],
    ]);
    c.fillRect(0, 0, w, h);
    c.fillStyle = grad(c, 0, 0, 0, h, [
      [0, "#012763c9"],
      [0.185, "#10277400"],
      [0.63, "#01194100"],
      [0.99, "#021438d9"],
    ]);
    c.fillRect(0, 0, w, h);
  }
}
function bank(c, w, h, id) {
  const p = skies[id],
    random = dice(325 + id * 213);
  c.scale(w / 1800, h / 270);
  for (let i = 0; i < 10; i++)
    cloud(c, random, 15 + i * 210, 156 + 50 * random(), 67 + 35 * random(), p);
  c.fillStyle = grad(c, 0, 74, 0, 238, [
    [0, p.shadow + "00"],
    [1, p.pier],
  ]);
  c.fillRect(0, 74, 1800, 205);
}
export class Sky {
  constructor() {
    this.panels = new Map();
    this.banks = new Map();
    this.w = 0;
    this.h = 0;
  }
  resize(w, h) {
    const scale = Math.min(1.3, 1850 / w, 1200 / h);
    const x = Math.round(w * scale),
      y = Math.round(h * scale);
    if (this.w === x && this.h === y) return;
    this.w = x;
    this.h = y;
    this.panels.clear();
    this.banks.clear();
  }
  panel(id, home = false) {
    const key = home ? 3 : id;
    if (!this.panels.has(key))
      this.panels.set(
        key,
        layer(this.w, this.h, (c, w, h) => vista(c, w, h, id, home)),
      );
    return this.panels.get(key);
  }
  bank(id) {
    if (!this.banks.has(id))
      this.banks.set(
        id,
        layer(1630, 240, (c, w, h) => bank(c, w, h, id)),
      );
    return this.banks.get(id);
  }
  paint(c, w, h, t, id = 0, home = false, fade = 0, scroll = true) {
    this.resize(w, h);
    for (let j = 0; j < 2; j++) {
      if (j && (!fade || id === 2)) break;
      c.save();
      if (j) c.globalAlpha = fade;
      c.drawImage(this.panel(id + j, home), 0, 0, w, h);
      const scrollWidth = h * 1.92,
        x = scroll ? -((t * (home ? 12 : 38)) % scrollWidth) : 0;
      const strip = this.bank(id + j);
      c.globalAlpha *= home ? 0.74 : 0.41;
      for (let x0 = x; x0 < w; x0 += scrollWidth)
        c.drawImage(
          strip,
          x0,
          h * (home ? 0.875 : 0.856),
          scrollWidth + 2,
          h * 0.292,
        );
      c.restore();
    }
  }
}
