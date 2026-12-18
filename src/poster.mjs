import { jets } from "./planes.mjs";
import { line, poly, glow, dice } from "./sky.mjs";
const TAU = Math.PI * 2;
function reverseTrail(c, x, y, w, h, t, hue, near, reduce) {
  c.save();
  c.translate(x, y);
  c.scale(w, w);
  const ay = h / w;
  const grad = c.createLinearGradient(0, 0, -1, 0.53 * ay);
  grad.addColorStop(0, "#fbfffd");
  grad.addColorStop(0.084, hue);
  grad.addColorStop(0.52, hue + "ae");
  grad.addColorStop(0.99, hue + "00");
  c.fillStyle = grad;
  c.beginPath();
  c.moveTo(0.002, -0.008);
  c.bezierCurveTo(-0.37, 0.17, -0.69, 0.32 * ay, -1, 0.61 * ay);
  c.lineTo(-0.88, 0.75 * ay);
  c.bezierCurveTo(-0.67, 0.49 * ay, -0.33, 0.124, 0.004, 0.016);
  c.fill();
  for (let i = 0; i < 3; i++) {
    c.strokeStyle = i === 0 ? "#e3ffffae" : hue + "9d";
    c.lineWidth = i === 0 ? 0.0025 : 0.0014;
    c.beginPath();
    c.moveTo(0, i * 0.006);
    c.bezierCurveTo(
      -0.33,
      0.14,
      -0.65,
      ay * (0.29 + i * 0.08),
      -0.99,
      ay * (0.48 + i * 0.12),
    );
    c.stroke();
  }
  c.globalCompositeOperation = "lighter";
  const size = reduce ? 0.068 : 0.067 + 0.004 * Math.cos(t * 13);
  glow(c, 0, 0, size, [
    [0, "#ffffffed"],
    [0.35, near ? "#30c9ffae" : "#0c6eba77"],
    [1, "#1296ff00"],
  ]);
  poly(c, "#eaffff", 0.001, 0.012, -size * 2, 0.052, 0.003, -0.008);
  c.restore();
}
function smallPlane(c, x, y, width, angle, k) {
  const p = jets.hot[6];
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(width / p.w, width / p.w);
  const dx = p.offset[0],
    dy = p.offset[1];
  c.globalAlpha = 0.86;
  for (const i of [0, 1]) {
    const [ex, ey] = p.exhaust[i];
    const g = c.createLinearGradient(-70, 0, -820, 0);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.3, k ? "#ff652a" : "#33efff");
    g.addColorStop(1, "#ffffff00");
    poly(
      c,
      g,
      ex - dx,
      ey - dy - 3,
      -940,
      ey - dy - 30,
      -970,
      ey - dy + 16,
      ex - dx,
      ey - dy + 4,
    );
  }
  c.drawImage(p.image, -dx, -dy);
  c.restore();
}
export function poster(c, sky, w, h, t, calm = false) {
  const portrait = w / h <= 0.9;
  const time = calm ? 0 : t;
  sky.paint(c, w, h, time, 0, true, 0, !calm);
  const W = portrait
    ? Math.min(1.04 * w, 0.7 * h)
    : Math.min(w < 700 ? 0.55 * w : 0.69 * w, h * 1.26);
  const H = (W * jets.hero.h) / jets.hero.w;
  const x = (portrait ? w * 0.52 : w * (w < 700 ? 0.755 : 0.699)) - 0.528 * W;
  const y = (portrait ? h * 0.258 : h * 0.447) - 0.52 * H;
  const a = jets.hero;
  const seed = dice(972);
  const cx = x + 0.58 * W,
    cy = y + 0.552 * H;
  // A thin attitude indicator doubles as the sun's halo.
  c.save();
  c.translate(cx, cy);
  c.rotate(-0.27);
  const r = W * 0.311;
  c.lineWidth = 1.1;
  for (const f of [1, 1.15]) {
    c.beginPath();
    c.arc(0, 0, r * f, -1.9, 2.05);
    c.strokeStyle = "#ffffff66";
    c.stroke();
  }
  for (let i = 0; i < 126; i++) {
    if (i > 50 && i < 96) continue;
    const m = (i / 126) * TAU;
    const short = i % 9 !== 0;
    const cs = Math.cos(m),
      sn = Math.sin(m);
    const end = r + (short ? 4 : 12);
    line(
      c,
      short ? "#ffffff75" : "white",
      short ? 1 : 2,
      cs * r,
      sn * r,
      cs * end,
      sn * end,
    );
  }
  c.restore();
  const count = calm ? 12 : 35;
  c.save();
  for (let j = 0; j < count; j++) {
    const speed = 0.085 + seed() * 0.22,
      rx = seed(),
      ry = seed() * 1.53 - 0.32;
    const xx = w * (1.16 - ((rx + time * speed) % 1) * 1.45),
      yy = h * (ry + 0.38 * (1 - xx / w));
    const b = (0.025 + seed() * 0.18) * w;
    poly(
      c,
      j % 2 ? "#ebfbff2b" : "#ecffff4d",
      xx,
      yy,
      xx - b,
      yy + 0.32 * b,
      xx - b * 0.83,
      yy + 0.273 * b,
    );
  }
  c.restore();
  if (!portrait) {
    smallPlane(
      c,
      x + W * 0.734,
      y + H * 0.743 + Math.sin(time * 1.41) * 3,
      W * 0.152,
      -0.24,
      true,
    );
    smallPlane(
      c,
      x + W * 0.623,
      y + H * 0.816 + Math.cos(time) * 5,
      W * 0.096,
      -0.31,
      true,
    );
  }
  c.save();
  c.translate(cx, cy + (calm ? 0 : Math.sin(time * 1.15) * W * 0.006));
  c.rotate(calm ? 0 : Math.sin(time * 0.85) * 0.012);
  const sc = W / a.w;
  const left = x - cx,
    top = y - cy;
  for (let j = 0; j < 2; j++) {
    const [ex, ey] = a.exhaust[j];
    reverseTrail(
      c,
      left + ex * sc,
      top + ey * sc,
      W,
      H,
      time,
      j ? "#01dbff" : "#1ca0f4",
      !!j,
      calm,
    );
  }
  const [wx, wy] = a.wing[1];
  const x0 = left + wx * sc,
    y0 = top + wy * sc;
  line(c, "#ffffffa5", 1.5, x0, y0, x0 - 0.15 * W, y0 + 0.049 * W);
  c.drawImage(a.image, left, top, W, H);
  const [mx, my] = a.wing[0];
  glow(c, left + mx * sc, top + my * sc, W * 0.033, [
    [0, "#ffffffe6"],
    [0.28, "#fffdb567"],
    [1, "#ff840400"],
  ]);
  glow(c, x0, y0, W * 0.033, [
    [0, "#ffffffef"],
    [0.28, "#91fcff95"],
    [1, "#00b3ff00"],
  ]);
  const px = left + W * 0.557,
    py = top + H * 0.32;
  c.translate(px, py);
  c.rotate(-0.28);
  const f = 0.58 + 0.23 * Math.cos(time * 1.5);
  glow(c, 0, 0, 0.035 * W, [
    [0, "#ffffffe3"],
    [0.25, "#ecffff85"],
    [1, "#ffffff00"],
  ]);
  c.scale(f, f);
  poly(
    c,
    "#ffffffd6",
    -W * 0.071,
    0,
    -2,
    -1,
    0,
    -12,
    2,
    -1,
    W * 0.06,
    0,
    2,
    1,
    0,
    12,
    -2,
    1,
  );
  c.restore();
  // Preserve contrast on the menus. Leave the airplane and right-hand skyline unobscured.
  if (portrait) {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#0914395e");
    g.addColorStop(0.2, "#08236e00");
    g.addColorStop(0.32, "#01104400");
    g.addColorStop(0.55, "#001844ef");
    g.addColorStop(0.94, "#001130fe");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  } else {
    const g = c.createLinearGradient(0, 0, w * 0.63, 0);
    g.addColorStop(0, "#000b35ad");
    g.addColorStop(0.53, "#030f4294");
    g.addColorStop(1, "#07123800");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
}
