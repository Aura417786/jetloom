import qrcode from "qrcode-generator";
import { linePlot } from "./coach.mjs";
import { TOTAL, GATES } from "./flight.mjs";
import { jets } from "./planes.mjs";
import { poly, line, disk, skies } from "./sky.mjs";
import { tape } from "./replay.mjs";
import { fmt, pad, save } from "./kit.mjs";
const navy = "#021737",
  yellow = "#ffdf37",
  teal = "#59ebff",
  paper = "#e6faff";
export function challenge(run) {
  const tag = "#r=" + tape(run.presses);
  const spec = document.querySelector('meta[name="public-race"]')?.content;
  if (spec) {
    try {
      const target = new URL(spec);
      if (target.protocol === "https:")
        return target.origin + target.pathname + tag;
    } catch {
      /* fall back to the current page */
    }
  }
  if (["http:", "https:"].includes(location.protocol))
    return location.origin + location.pathname + tag;
  return tag;
}
export function qr(canvas, href, bound = 500) {
  const ec = qrcode(0, "M");
  ec.addData(href, "Byte");
  ec.make();
  const cells = ec.getModuleCount();
  const unit = Math.max(2, Math.floor(bound / (cells + 8)));
  const n = unit * (cells + 8);
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, n, n);
  ctx.fillStyle = "#021336";
  for (let row = 0; row < cells; row++)
    for (let col = 0; col < cells; col++) {
      if (ec.isDark(row, col))
        ctx.fillRect((4 + col) * unit, (4 + row) * unit, unit, unit);
    }
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Scan to load this flight as a rival");
  return n;
}
function trail(c, run, limit, x, y, w, h, color, active) {
  const pts = linePlot(run, 0, limit, w, h, 3);
  c.save();
  c.translate(x, y);
  c.lineJoin = "round";
  c.lineCap = "round";
  c.beginPath();
  for (const [u, v] of pts) c.lineTo(u, v);
  c.strokeStyle = color;
  c.lineWidth = active ? 4 : 2.5;
  c.stroke();
  for (const p of run.pins) {
    if (p.tick > limit) continue;
    const u = (p.tick * w) / limit,
      v = ((p.y + 400) * h) / 800;
    const a =
      p.type === "kite" ? yellow : p.type === "miss" ? "#ff906b" : color;
    disk(c, u, v, active ? 6.3 : 4.6, navy);
    if (p.type === "miss") {
      line(c, a, 2.3, u - 3, v - 3, u + 3, v + 3);
      line(c, a, 2.3, u - 3, v + 3, u + 3, v - 3);
    } else if (p.type === "kite")
      poly(c, yellow, u, v - 6, u + 6, v, u, v + 6, u - 6, v);
    else disk(c, u, v, p.center ? 4.8 : 3, p.center ? "white" : color);
  }
  c.restore();
}
export function ribbon(c, runs, w, h, limit = TOTAL) {
  c.save();
  c.fillStyle = "#061d41";
  c.fillRect(0, 0, w, h);
  const x = 15,
    y = 12;
  const Y = h - y * 2,
    X = w - x * 2;
  c.setLineDash([3, 7]);
  for (const j of [0, 0.25, 0.5, 0.75, 1])
    line(c, "#50739b", 1, x, y + Y * j, w - x, y + Y * j);
  for (let i = 0; i < 27 && GATES[i].at <= limit; i++) {
    const u = x + (X * GATES[i].at) / limit;
    line(c, i % 9 === 8 ? "#c1f5ff" : "#6580996b", 1.5, u, y, u, y + Y);
  }
  c.setLineDash([]);
  for (let j = runs.length - 1; j >= 0; j--)
    trail(c, runs[j], limit, x, y, X, Y, j ? "#ff8654" : teal, j === 0);
  c.restore();
}
export function patch(run, slot, href) {
  const output = document.createElement("canvas");
  output.width = 1660;
  output.height = 970;
  const c = output.getContext("2d");
  function label(
    x,
    y,
    s,
    text,
    fill = "white",
    face = "title",
    align = "left",
  ) {
    c.fillStyle = fill;
    c.textAlign = align;
    c.font =
      face === "title"
        ? "italic 900 " + s + "px Barlow"
        : face === "mono"
          ? s + "px Digits"
          : "700 " + s + "px Space";
    c.fillText(text, x, y);
  }
  c.fillStyle = navy;
  c.fillRect(0, 0, 1660, 970);
  const body = c.createLinearGradient(0, 0, 650, 535);
  body.addColorStop(0, "#023a81");
  body.addColorStop(0.64, "#085aab");
  body.addColorStop(1, "#26bcdf");
  c.fillStyle = body;
  c.fillRect(0, 0, 1190, 580);
  for (let i = 0; i < 8; i++)
    poly(
      c,
      "#8effff27",
      130 + i * 172,
      0,
      194 + i * 172,
      0,
      -250 + i * 172,
      580,
      -314 + i * 172,
      580,
    );
  disk(c, 975, 232, 162, "#ffefb4");
  line(c, "#ffffffaa", 3, 0, 525, 1190, 145);
  const jet = jets.hero,
    scale = 762 / jet.w;
  c.drawImage(jet.image, 386, 21, 762, jet.h * scale);
  poly(c, "#072353", 0, 0, 431, 0, 222, 580, 0, 580);
  label(54, 82, 62, "JETLOOM", paper);
  label(272, 82, 62, "9", yellow);
  label(55, 130, 23, "BREAKWATER CUP", teal, "body");
  label(49, 394, 141, fmt(run.points), yellow);
  label(58, 444, 30, "POINTS", paper, "body");
  label(56, 531, 26, "P" + (slot + 1) + "   /   36.0 s", paper, "mono");
  c.fillStyle = navy;
  c.fillRect(0, 580, 1190, 390);
  const splits = [0, 0, 0];
  for (const p of run.pins) splits[Math.floor(p.id / 9)] += p.gain;
  for (let i = 0; i < 3; i++) {
    label(54 + i * 373, 658, 24, skies[i].name.toUpperCase(), teal, "body");
    label(330 + i * 373, 664, 39, fmt(splits[i]), paper, "title", "right");
  }
  c.save();
  c.translate(41, 705);
  ribbon(c, [run], 1110, 193);
  c.restore();
  c.fillStyle = paper;
  c.fillRect(1190, 0, 470, 970);
  c.save();
  c.setLineDash([16, 12]);
  line(c, "#4c7690", 4, 1190, 0, 1190, 970);
  c.restore();
  label(1426, 94, 53, "CAN YOU BEAT IT?", navy, "title", "center");
  label(
    1426,
    144,
    25,
    href.startsWith("#") ? "Flight code" : "Scan to fly my line",
    navy,
    "body",
    "center",
  );
  const card = document.createElement("canvas");
  const n = qr(card, href, 376);
  c.drawImage(card, Math.floor(1425 - n / 2), Math.floor(382 - n / 2));
  for (const [j, [s, k]] of [
    ["GATES", run.hits + "/27"],
    ["GOLD", run.chips + "/9"],
    ["CENTERS", run.centers],
    ["BEST STREAK", run.longest],
  ].entries()) {
    const y = 651 + 74 * j;
    line(c, "#a2c9db", 2, 1252, y + 19, 1598, y + 19);
    label(1254, y, 22, s, navy, "body");
    label(1597, y, 42, k, navy, "title", "right");
  }
  return output;
}
export function downloadCard(run, slot, href) {
  const canvas = patch(run, slot, href);
  canvas.toBlob((b) => {
    if (b) save(b, "Jetloom-9-P" + (slot + 1) + "-" + pad(run.points) + ".png");
  });
}
