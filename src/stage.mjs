import { GATES, HZ, TOTAL } from "./flight.mjs";
import {
  clamp,
  line,
  poly,
  disk,
  glow,
  dice,
  ease,
  skies,
  Sky,
  mix,
} from "./sky.mjs";
import { jets } from "./planes.mjs";
import { poster } from "./poster.mjs";
const PI = Math.PI,
  TAU = PI * 2;
const navy = "#02183c",
  cyan = "#3cf1ff",
  hot = "#ff612b",
  gold = "#ffe034";
const colors = [
  cyan,
  hot,
  "#99fdae",
  "#fa9cff",
  "#ffd498",
  "#baafff",
  "#65ffa8",
  "#ff89b3",
  "#f8ff9e",
];
export const fmtTime = (t) =>
  String(Math.max(0, (TOTAL - t) / HZ).toFixed(1)).padStart(4, "0");
export function phase(t) {
  return t < 862 ? 0 : t < 1560 ? 1 : 2;
}
const luma = (t) =>
  t < 862 ? ease((t - 802) / 60) : t < 1560 ? ease((t - 1500) / 60) : 0;
export function geometry(w, h, duo, board = false) {
  const narrow = w / h < 0.91;
  const low = h < 495;
  // Keep the entire collision envelope above touch controls, even at maximum bank.
  const height = Math.min(
    (narrow ? (duo ? 0.532 : 0.563) : low ? 0.575 : 0.64) * h,
    w * 1.14,
  );
  const center = h * (narrow ? 0.47 : 0.511);
  const top = center - height / 2,
    bottom = center + height / 2;
  const dx = (w * (board ? 0.136 : narrow ? 0.307 : 0.276)) / 60;
  const tip = board
    ? w * 0.708
    : clamp(w * (narrow ? 0.246 : 0.231), Math.min(w * 0.256, 120), h * 1.1);
  const size =
    clamp(Math.min(w * 0.105, h * 0.197), narrow ? 52 : 68, 209) *
    (board ? 0.76 : 1);
  return {
    w,
    h,
    top,
    bottom,
    narrow,
    low,
    center,
    height,
    dx,
    tip,
    size,
    Y: (y) => center + (y * height) / 800,
  };
}
// All feedback is visual. The pilot's clock is never slowed on a hit.
export class Puffs {
  constructor() {
    this.events = [];
    this.until = 0;
    this.severity = 0;
  }
  fire(t, pilot, g) {
    const tier =
      g.type === "miss" ? 0 : g.type === "kite" ? 3 : g.center ? 2 : 1;
    const effect = { t, pilot, ...g, tier };
    this.events.push(effect);
    if (this.events.length > 12) this.events.shift();
    const force = [0.05, 0.13, 0.32, 0.54][tier];
    this.severity = Math.min(1, this.charge(t) + force);
    this.until = t + this.severity * 0.37;
  }
  charge(t) {
    return clamp((this.until - t) / 0.37);
  }
  value(t, settings) {
    const level = this.charge(t);
    if (!level || settings.calm || !settings.shake) return [0, 0];
    const push = (level ** 2 * settings.shake) / 100;
    return [Math.sin(t * 62) * 5 * push, Math.sin(t * 39) * 7 * push];
  }
  clean(t) {
    this.events = this.events.filter((o) => o.t <= t && t - o.t < 0.88);
  }
}
function pill(c, x, y, caption, color, bg, size, w = 0) {
  c.font = "italic 800 " + size + "px Barlow,sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  const rx = Math.max(w / 2, c.measureText(caption).width / 2 + 0.48 * size),
    ry = 0.73 * size;
  poly(
    c,
    bg,
    x - rx + 4,
    y - ry,
    x + rx + 4,
    y - ry,
    x + rx - 4,
    y + ry,
    x - rx - 4,
    y + ry,
  );
  c.fillStyle = color;
  c.fillText(caption, x, y - size * 0.055);
}
function etch(c, w, h, y, p, tilt) {
  c.save();
  c.setLineDash([9, 12]);
  line(c, "#eeffff9e", 1.5, 0, y, w, y);
  c.setLineDash([]);
  for (let i = 0; i <= (w / h) * 18; i++) {
    const v = (i * h) / 17;
    poly(
      c,
      "#fdffff72",
      v + 5,
      y + 5 * tilt,
      v + 21,
      y + 5 * tilt,
      v + 17,
      y + 9 * tilt,
      v,
      y + 9 * tilt,
    );
  }
  c.restore();
}
function makePath(c, r, dual, front) {
  c.beginPath();
  if (dual) {
    c.moveTo(0, -r);
    c.lineTo(front ? 0.79 * r : -0.79 * r, 0);
    c.lineTo(0, r);
  } else {
    c.ellipse(
      0,
      0,
      r * 0.39,
      r,
      0,
      front ? -PI / 2 : PI / 2,
      front ? PI / 2 : 1.5 * PI,
    );
  }
}
function ring(c, geo, x, y, r, id, kite, front, past, isNext, settings) {
  const a = kite ? gold : cyan,
    inner = kite ? "#ff9b1f" : "#047ede";
  const wide = clamp(geo.height * 0.017, 5, 14);
  c.save();
  c.translate(x, y);
  c.lineJoin = "bevel";
  if (past) c.globalAlpha *= 0.21;
  const alpha = c.globalAlpha;
  if (!front) {
    c.globalAlpha *= 0.94;
    c.fillStyle = kite ? "#56383f35" : "#03194330";
    if (kite) poly(c, c.fillStyle, 0, -r, r * 0.79, 0, 0, r, -r * 0.79, 0);
    else disk(c, 0, 0, r * 0.39, c.fillStyle, 1 / 0.39);
  } else if (!past) {
    c.globalAlpha *= 0.92;
  }
  makePath(c, r, kite, front);
  c.lineWidth = wide + 5;
  c.strokeStyle = navy;
  c.stroke();
  c.lineWidth = wide + 1;
  c.strokeStyle = front ? a : inner;
  c.stroke();
  c.lineWidth = wide * 0.31;
  c.strokeStyle = front ? "#fff" : a;
  c.stroke();
  if (!front) {
    // Left-hand guide brackets mark the middle third, the precise scoring interval.
    const d = clamp(r * 0.55, 14, 44),
      mark = Math.min(8, r * 0.21);
    const shift = kite ? -r * 0.79 : -r * 0.39;
    c.globalAlpha = alpha;
    c.setLineDash([mark * 0.7, mark * 0.52]);
    line(c, navy, 3, shift - 2 * d, 0, -0.2 * d, 0);
    line(c, "white", 1.5, shift - 2 * d, 0, -0.2 * d, 0);
    c.setLineDash([]);
    for (const t of [-1, 1]) {
      const v = (t * r) / 3;
      for (const [color, b] of [
        [navy, 5],
        [a, 2.4],
      ])
        line(
          c,
          color,
          b,
          shift - d * 0.28,
          v,
          shift - d * 0.87,
          v,
          shift - d * 0.87,
          v - t * mark,
        );
    }
    if (!past && isNext) {
      const at = Math.max(8, r * 0.123);
      poly(
        c,
        navy,
        shift - 2 * d - 3,
        -at,
        shift - 2 * d + at + 4,
        0,
        shift - 2 * d - 3,
        at,
      );
      poly(
        c,
        a,
        shift - 2 * d,
        -at + 4,
        shift - 2 * d + at,
        0,
        shift - 2 * d,
        at - 4,
      );
    }
  } else {
    const flag = clamp(geo.h * 0.022, 12, 22);
    for (const t of [-1, 1]) {
      const h = r * t;
      poly(
        c,
        navy,
        -wide * 1.3,
        h - wide * 0.61,
        wide * 1.41,
        h - wide * 0.61,
        wide * 1.08,
        h + wide * 0.7,
        -wide * 1.67,
        h + wide * 0.7,
      );
      poly(
        c,
        a,
        -wide,
        h - wide * 0.34,
        wide,
        h - wide * 0.34,
        wide * 0.8,
        h + wide * 0.38,
        -wide * 1.18,
        h + wide * 0.38,
      );
    }
    if (!past && (kite || isNext || !geo.narrow)) {
      const label = kite ? "+180" : String(id + 1).padStart(2, "0");
      const oy = kite && geo.Y(GATES[id].y) < geo.Y(GATES[id].c) ? 1 : -1;
      const offset = oy * (r + flag * 0.5);
      pill(c, 0, offset, label, kite ? navy : "#fff", kite ? a : navy, flag);
      if (kite && !settings.calm) disk(c, 0, 0, clamp(r * 0.078, 2, 4), a);
    }
  }
  c.restore();
}
function gateLayer(c, geo, tick, front, settings) {
  let highlight = true;
  for (const [i, g] of GATES.entries()) {
    const x = geo.tip + (g.at - tick) * geo.dx;
    if (x < -120) continue;
    if (x > geo.w + 180) break;
    const past = g.at <= tick;
    const here = highlight && !past;
    if (here) highlight = false;
    // Draw the front lip under the pilot as it crosses. The tip stays visible.
    const previous = c.globalAlpha;
    if (front && Math.abs(x - geo.tip) < 0.38 * geo.size) c.globalAlpha *= 0.45;
    const y = geo.Y(g.y);
    if (g.c !== null && !front) {
      c.save();
      c.setLineDash([3, 8]);
      line(c, "#08204168", 3, x, y, x, geo.Y(g.c));
      c.restore();
    }
    ring(
      c,
      geo,
      x,
      y,
      (g.r * geo.height) / 800,
      i,
      false,
      front,
      past,
      here,
      settings,
    );
    if (g.c !== null)
      ring(
        c,
        geo,
        x,
        geo.Y(g.c),
        (g.n * geo.height) / 800,
        i,
        true,
        front,
        past,
        here,
        settings,
      );
    c.globalAlpha = previous;
  }
}
function exhaust(
  c,
  geo,
  frame,
  lineData,
  x,
  y,
  size,
  angle,
  clock,
  index,
  ghost,
  showcase,
) {
  const color = ghost ? "#e2f6ff" : colors[index % 9];
  const length = 0.73 * size;
  const start = x - length * Math.cos(angle),
    dy = y - length * Math.sin(angle);
  const row = lineData.frames;
  const w = Math.min(size * 0.2, 16);
  c.save();
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(start + 8, dy);
  for (let f = 4; f <= frame && start - f * geo.dx >= -6; f += 2) {
    const yp = geo.Y(row[Math.max(0, frame - f)]);
    c.lineTo(start - f * geo.dx, mix(dy, yp, ease(f / 11)));
  }
  const alpha = ghost ? 0.46 : showcase ? 0.95 : 1;
  if (ghost) c.setLineDash([8, 5]);
  c.globalAlpha *= alpha;
  c.lineWidth = showcase ? w * 0.8 : w;
  c.strokeStyle = "#0b225486";
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth *= 0.72;
  c.stroke();
  if (!showcase) {
    c.lineWidth *= 0.44;
    c.strokeStyle = "#fffffe";
    c.stroke();
  }
  c.translate(start, dy);
  c.rotate(angle);
  if (!ghost && !showcase) {
    glow(c, 0, 0, size * 0.21, [
      [0, "#ffffffd2"],
      [0.48, color + "75"],
      [1, color + "00"],
    ]);
    poly(
      c,
      color,
      -size * (0.42 + 0.08 * Math.sin(clock * 50)),
      0,
      size * 0.06,
      -0.063 * size,
      size * 0.05,
      0.062 * size,
    );
    poly(
      c,
      "#ffffff",
      -size * 0.25,
      0,
      size * 0.05,
      -0.038 * size,
      size * 0.05,
      0.038 * size,
    );
  }
  c.restore();
}
function aircraft(
  c,
  g,
  state,
  tick,
  clock,
  key,
  settings,
  showcase,
  dual,
  near,
) {
  const ghost = key === -1;
  const led = ghost ? "#fff" : colors[key % 9];
  const pos = state.frames[tick];
  const speed = tick ? pos - state.frames[tick - 1] : 0;
  const size = g.size * (ghost ? 0.76 : showcase && near ? 0.69 : 1);
  const slope = clamp(
    Math.atan2((speed * g.height) / 800, g.dx) * 0.62,
    -0.5,
    0.5,
  );
  const bank = clamp(Math.round(5.6 - 0.265 * speed), 0, 8);
  const plane = jets[!ghost && key % 2 ? "hot" : "blue"][bank];
  const x = g.tip;
  const y = g.Y(pos);
  const s = size / plane.w;
  const tag = ghost
    ? state.tag || "PACE"
    : showcase
      ? state.tag || String(1 + key)
      : "P" + (key + 1);
  const active = state.pins.find(
    (m) => m.tick <= tick && tick - m.tick < 13 && m.type !== "miss",
  );
  const pop =
    active && !settings.calm
      ? 1 + Math.sin(((tick - active.tick) / 13) * PI) * 0.074
      : 1;
  const viewY =
    y + (Math.abs(near) === 1 && !ghost && dual ? -near * size * 0.151 : 0);
  // Crossing pilots fan away from the common nose point. The hit coordinate does not move.
  const angle = slope - (viewY - y) / (size * 0.7);
  exhaust(
    c,
    g,
    tick,
    state,
    x,
    y,
    size,
    angle,
    clock,
    Math.max(0, key),
    ghost,
    showcase,
  );
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(s * pop, s * pop);
  if (ghost) c.globalAlpha = 0.58;
  if (showcase) c.globalAlpha = near ? 0.67 : 1;
  c.drawImage(plane.image, -plane.nose[0], -plane.nose[1]);
  c.restore();
  if (!showcase) {
    const dh = clamp(size * 0.039, 3, 7);
    disk(c, x, y, dh + 2, navy);
    disk(c, x, y, dh, led);
    disk(c, x, y, dh * 0.45, "#fff");
  }
  if (showcase && near) return;
  const labelSize = clamp(size * 0.148, g.narrow ? 11 : 12, 20);
  if (dual || ghost || showcase || tick < 226) {
    const below = dual
      ? near < 0
      : ghost
        ? near || y < g.center
        : showcase
          ? y < g.center
          : false;
    const limit = clamp(size * 0.22, 9, 27);
    const dst =
      y - Math.sin(angle) * size * 0.52 + (below ? 1 : -1) * (0.26 * size + 6);
    const edge = dst < g.top - limit || dst > g.bottom + limit;
    const yy = clamp(dst, g.top - limit, g.bottom + limit);
    const xx = clamp(
      x - size * (edge ? 0.99 : 0.57),
      labelSize * (tag.length * 0.32 + 0.73),
      x - size * 0.33,
    );
    pill(
      c,
      xx,
      yy,
      tag,
      key === 1 && !ghost ? "#fff" : navy,
      ghost ? "#ecfaff" : key === 1 ? "#b9340a" : led,
      labelSize,
    );
  }
}
function feedback(c, g, o, clock, settings, dual) {
  const age = clock - o.t,
    q = age / 0.88;
  if (q < 0 || q >= 1) return;
  const rnd = dice(1532 + o.id * 1421 + o.pilot * 742);
  const color = o.tier === 3 ? gold : o.tier ? colors[o.pilot] : "#ff8b70";
  const y = g.Y(o.y),
    x = g.tip;
  const z = clamp(g.size * 0.234, 17, 40);
  c.save();
  if (!settings.calm && q < 0.56 && o.tier) {
    c.globalAlpha *= 1 - q / 0.56;
    const d = ease(q / 0.65) * g.size * 0.88;
    if (!settings.soft) {
      c.lineWidth = z * 0.11;
      c.strokeStyle = color;
      c.beginPath();
      c.arc(x, y, d * 0.85, 0, TAU);
      c.stroke();
    }
    const n = [0, 6, 10, 16][o.tier];
    for (let i = 0; i < n; i++) {
      const f = rnd() * TAU;
      const amount = d * (0.41 + 0.76 * rnd());
      const v1 = Math.cos(f) * amount,
        v2 = Math.sin(f) * amount;
      const xx = x + v1,
        yy = y + v2 + q * q * 54;
      line(
        c,
        i % 2 ? "white" : color,
        2 + rnd() * 2,
        xx,
        yy,
        xx + v1 * 0.22,
        yy + v2 * 0.21,
      );
    }
  }
  c.restore();
  c.save();
  c.globalAlpha = clamp((1 - q) / 0.36);
  const d = 1 - (1 - clamp(q / 0.36)) ** 3;
  const bx = x + g.size * (g.narrow ? 0.84 : 0.71);
  const sign = dual ? (o.pilot === 1 ? 1 : -1) : y < g.center ? 1 : -1;
  const by = clamp(
    y + sign * (0.18 * g.size + (settings.calm ? 0.46 * z : d * z)),
    g.top - 10,
    g.bottom + 10,
  );
  c.translate(bx, by);
  if (!settings.calm)
    c.scale(
      0.82 + 0.18 * d + 0.16 * Math.sin(d * PI),
      0.8 + 0.2 * d + 0.26 * Math.sin(d * PI),
    );
  const flag = dual ? "P" + (o.pilot + 1) + " " : "";
  const message = o.tier ? "+" + o.gain : "MISS";
  pill(c, 0, 0, flag + message, color, navy, z * 0.94);
  if (!dual && o.tier >= 2 && !g.narrow)
    pill(
      c,
      0,
      z * 0.99,
      o.tier === 3 ? "GOLD" : "CENTER",
      navy,
      color,
      z * 0.58,
    );
  c.restore();
}
export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.sky = new Sky();
    this.resize();
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    const d = Math.min(
      2,
      window.devicePixelRatio,
      Math.sqrt(2600000 / (w * h)),
    );
    this.canvas.width = Math.round(w * d);
    this.canvas.height = Math.round(h * d);
    this.ctx.setTransform(
      this.canvas.width / w,
      0,
      0,
      this.canvas.height / h,
      0,
      0,
    );
    this.sky.resize(w, h);
  }
  cover(time, settings) {
    poster(this.ctx, this.sky, this.w, this.h, time, settings.calm);
  }
  race(state, clock, settings) {
    const { ctx: c, w, h } = this;
    const { pilots, tick, ghost, puffs, showcase = false, spot = 0 } = state;
    const duo = !showcase && pilots.length > 1;
    const g = geometry(w, h, duo, showcase);
    const time = tick / HZ;
    const id = phase(tick);
    this.sky.paint(c, w, h, time, id, false, luma(tick), !settings.calm);
    const shift = puffs?.value(clock, settings) || [0, 0];
    c.save();
    c.translate(...shift);
    c.fillStyle = "#092b590a";
    c.fillRect(0, g.top, w, g.height);
    etch(c, w, h, g.top, skies[id], -1);
    etch(c, w, h, g.bottom, skies[id], 1);
    const next = GATES[pilots[0].pins.filter((p) => p.tick <= tick).length];
    if (next && settings.guide && !showcase) {
      const x = clamp(g.tip + (next.at - tick) * g.dx, 0, w);
      const y = g.Y(next.y);
      c.save();
      for (const [i, pilot] of pilots.entries()) {
        const a = g.Y(pilot.frames[tick]);
        c.setLineDash(i ? [4, 5] : [9, 9]);
        line(c, "#032452ab", 4, g.tip, a, x, y);
        line(c, duo ? colors[i] : "#eeffff", 2, g.tip, a, x, y);
      }
      c.restore();
    }
    if (!settings.calm) {
      const random = dice(20261);
      for (let i = 0; i < 17; i++) {
        const yy = random() * h;
        const x =
          (w + 100) * (1 - ((random() + time * (0.2 + 0.29 * random())) % 1));
        const u = 18 + w * 0.11 * random();
        poly(c, "#ffffff4d", x, yy, x - u, yy - 1.5, x - u * 0.78, yy + 1.3);
      }
    }
    if (showcase) c.globalAlpha = 0.37;
    gateLayer(c, g, tick, false, settings);
    c.globalAlpha = 1;
    const gap = duo
      ? ((pilots[1].frames[tick] - pilots[0].frames[tick]) * g.height) / 800
      : 0;
    const rank = (Math.abs(gap) < 0.7 * g.size ? 1 : 2) * (gap < 0 ? -1 : 1);
    if (ghost)
      aircraft(
        c,
        g,
        ghost,
        tick,
        clock,
        -1,
        settings,
        false,
        false,
        Math.abs(ghost.frames[tick] - pilots[0].frames[tick]) < 140,
      );
    if (showcase) {
      const focus = Math.floor(tick / 240) % pilots.length;
      for (let i = pilots.length - 1; i >= 0; i--)
        if (i !== focus)
          aircraft(
            c,
            g,
            pilots[i],
            tick,
            clock,
            i,
            settings,
            true,
            false,
            true,
          );
      aircraft(
        c,
        g,
        pilots[focus],
        tick,
        clock,
        focus,
        settings,
        true,
        false,
        false,
      );
    } else {
      for (let i = pilots.length - 1; i >= 0; i--)
        aircraft(
          c,
          g,
          pilots[i],
          tick,
          clock,
          spot || i,
          settings,
          false,
          duo,
          i === 0 ? rank : -rank,
        );
    }
    if (showcase) c.globalAlpha = 0.33;
    gateLayer(c, g, tick, true, settings);
    if (puffs) {
      puffs.clean(clock);
      for (const event of puffs.events)
        feedback(c, g, event, clock, settings, duo);
    }
    c.restore();
  }
}
