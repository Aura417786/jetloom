import "./recorder.css";
import { GATES, HZ, evaluate, TOTAL, LINES } from "./flight.mjs";
import { tape, readTape } from "./replay.mjs";
import { helpTurn, linePlot } from "./coach.mjs";
import duel from "../evidence/duel.json" with { type: "json" };
import parity from "../evidence/replay-parity.json" with { type: "json" };
import { $, fmt, pad } from "./kit.mjs";
const a = "#5cefff",
  b = "#ff976b",
  gold = "#ffe343",
  grid = "#3d5b83";
const pilots = duel.pilots.map((o) => evaluate(readTape(o.code)));
const [blue, orange] = pilots;
const one = helpTurn(orange);
const path = (points, color = "white", extra = "") =>
  `<polyline points="${points.map((pt) => pt.join(",")).join(" ")}" fill="none" stroke="${color}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
const line = (x, y, X, Y, col = grid, thickness = 1) =>
  `<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${col}" stroke-width="${thickness}"/>`;
const dot = (x, y, color, size) =>
  `<circle cx="${x}" cy="${y}" r="${size}" fill="${color}"/>`;
const label = (x, y, text, color = "white", anchor = "middle") =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}" font-family="Space" font-weight="700" font-size="19">${text}</text>`;
const pair = (label, v, color = "white") =>
  `<div class="part"><strong style="color:${color}">${v}</strong><small>${label}</small></div>`;
const names = ["Blue", "Orange"];
/** @type {number[]} */
const diff = blue.pins.map((p, i) => p.points - orange.pins[i].points);
function event(pin) {
  return (
    (pin.type === "miss"
      ? "misses"
      : (pin.center ? "centers " : "takes ") +
        (pin.type === "kite" ? "gold" : "blue")) +
    " (+" +
    pin.gain +
    ")"
  );
}
function swing() {
  const k = Number($("#gate").value) - 1;
  const g = GATES[k],
    gap = diff[k];
  const pos = (i) => 31 + (i * 938) / 26;
  let s = "";
  for (const y of [24, 65, 106, 147, 188])
    s += line(31, y, 969, y, grid, y === 106 ? 2 : 1);
  for (const j of [8.5, 17.5]) s += line(pos(j), 11, pos(j), 205, grid, 2);
  for (const [i, v] of diff.entries()) {
    const x = pos(i),
      y = 106 - v;
    s += line(x, 106, x, y, v > 0 ? a : b, 17);
    if (v === 0) s += dot(x, y, "white", 4);
  }
  s +=
    line(pos(k), 4, pos(k), 203, gold, 2) +
    dot(pos(k), 106 - gap, gold, 10) +
    dot(pos(k), 106 - gap, "#092045", 5);
  s +=
    label(44, 27, "BLUE +", a, "start") + label(957, 205, "ORANGE +", b, "end");
  $("#swing").innerHTML = s;
  const score = (p, i) => pair(names[i], fmt(p.pins[k].points), i ? b : a);
  $("#strip").innerHTML =
    score(blue, 0) +
    pair((g.at / HZ).toFixed(1) + " seconds", "Gate " + pad(k + 1), gold) +
    score(orange, 1);
  $("#moment").textContent =
    gap === 0
      ? "Neck and neck"
      : (gap > 0 ? "Blue" : "Orange") + " leads by " + Math.abs(gap);
  $("#what").textContent =
    "Blue " + event(blue.pins[k]) + ". Orange " + event(orange.pins[k]) + ".";
  $("#jump").href = "./index.html#show=" + (k + 1);
}
$("#gate").oninput = swing;
$("#swing").addEventListener("click", (e) => {
  const bounds = $("#swing").getBoundingClientRect();
  $("#gate").value =
    Math.round(
      ((((e.clientX - bounds.left) / bounds.width) * 1000 - 31) / 938) * 26,
    ) + 1;
  swing();
});
swing();
const loadLink = (run) => "./index.html#r=" + tape(run.presses);
$("#blue").href = loadLink(blue);
$("#orange").href = loadLink(orange);
const gateShape = (pos, g, r, n) =>
  `<ellipse cx="${pos}" cy="${n(g.y)}" rx="${r * 0.38 * g.r}" ry="${r * g.r}" stroke="${a}" stroke-width="3.7" fill="none"/>` +
  (g.c == null
    ? ""
    : path(
        [
          [pos, n(g.c - g.n)],
          [pos - r * g.n * 0.74, n(g.c)],
          [pos, n(g.c + g.n)],
          [pos + r * g.n * 0.74, n(g.c)],
          [pos, n(g.c - g.n)],
        ],
        gold,
        'stroke-width="4"',
      ));
function wind() {
  const n = $("#shift").valueAsNumber,
    plan = [...orange.presses],
    original = plan[one.index];
  plan[one.index] += n;
  const trial = evaluate(plan);
  const G = GATES[26];
  const left = 2009,
    right = 2105;
  const plot = (run) =>
    linePlot(run, left, right, 478, 184, 1).map(([x, y]) => [x + 21, y + 13]);
  const xx = (f) => 21 + ((f - left) * 478) / (right - left),
    yy = (y) => 13 + (184 * (y + 400)) / 800;
  let s =
    line(xx(G.at), 9, xx(G.at), 202) + gateShape(xx(G.at), G, 184 / 800, yy);
  s += path(plot(orange), b, 'stroke-width="5"');
  if (n !== 0)
    s += path(plot(trial), "white", 'stroke-dasharray="7 7" stroke-width="4"');
  s += dot(xx(G.at), yy(trial.frames[G.at]), "white", 6);
  s += dot(xx(plan[one.index]), yy(trial.frames[plan[one.index]]), gold, 7);
  $("#wind").innerHTML = s;
  $("#tmark").textContent = (original / HZ).toFixed(2) + " s";
  $("#by").textContent =
    n === 0
      ? "Original"
      : Math.round((Math.abs(n) * 1000) / HZ) +
        " ms " +
        (n < 0 ? "earlier" : "later");
  const extra = trial.points - blue.points;
  $("#note").textContent =
    fmt(trial.points) +
    " points • " +
    (extra === 0
      ? "Tie"
      : extra > 0
        ? "Orange wins by " + fmt(extra)
        : "Orange trails by " + fmt(-extra));
  $("#challenge").href = loadLink(trial);
}
$("#shift").oninput = wind;
$("#try").onclick = () => {
  $("#shift").value = one.by;
  wind();
};
$("#reset").onclick = () => {
  $("#shift").value = 0;
  wind();
};
wind();
function plan(useGold) {
  const id = useGold ? "gold" : "blue",
    run = evaluate(LINES[id]);
  const Y = (y) => 17 + ((400 + y) * 200) / 800;
  let s = "";
  for (const h of [-400, -200, 0, 200, 400]) s += line(7, Y(h), 1012, Y(h));
  for (const g of GATES)
    s += gateShape(10 + (1000 * g.at) / TOTAL, g, 200 / 800, Y);
  s += path(
    linePlot(run, 0, TOTAL, 1000, 200, 2).map(([x, y]) => [x + 10, y + 17]),
    "white",
    'stroke-width="3"',
  );
  $("#path").innerHTML = s;
  $("#stats").innerHTML =
    pair("Gates", run.hits + "/27", a) +
    pair("Gold", run.chips + "/9", gold) +
    pair("Centers", run.centers) +
    pair("Points", fmt(run.points));
  $("#route-link").href = "./index.html#show=" + id;
  $("#easy").setAttribute("aria-pressed", String(!useGold));
  $("#hard").setAttribute("aria-pressed", String(useGold));
}
$("#easy").onclick = () => plan(false);
$("#hard").onclick = () => plan(true);
plan(true);

$("#proof-counts").innerHTML =
  pair("Good codes", fmt(parity.valid), a) +
  pair("Damaged codes rejected", parity.damaged, b) +
  pair("Ticks compared", fmt(parity.comparedTicks)) +
  pair("Mismatches", parity.mismatches, gold);
let serial = 0;
async function check() {
  const key = ++serial;
  const raw = $("#input").value.trim();
  const at = raw.indexOf("#r=");
  const status = $("#verdict");
  try {
    const run = evaluate(readTape(at >= 0 ? raw.slice(at + 3) : raw));
    const data = new DataView(new ArrayBuffer(TOTAL * 5));
    for (let f = 1, i = 0, points = 0; f <= TOTAL; f++) {
      if (run.pins[i]?.tick === f) points = run.pins[i++].points;
      const p = (f - 1) * 5;
      data.setInt16(p, run.frames[f]);
      data.setInt8(p + 2, run.velocities[f]);
      data.setUint16(p + 3, points);
    }
    const digest = globalThis.crypto?.subtle
      ? Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", data.buffer)),
          (v) => v.toString(16).padStart(2, "0"),
        ).join("")
      : "Requires a secure browser context.";
    if (key === serial)
      status.innerHTML = `<b>Decoded • ${fmt(run.points)} points · ${run.hits} gates · ${run.chips} gold · ${run.centers} centers · ${run.presses.length} changes</b><small>SHA-256 of 2,160 frames</small><code>${digest}</code>`;
  } catch {
    if (key === serial)
      status.textContent = "Rejected. Check the flight code and try again.";
  }
}
$("#input").oninput = () => {
  serial++;
  $("#verdict").textContent = "";
};
$("#audit").onsubmit = (e) => {
  e.preventDefault();
  void check();
};
const example = duel.pilots[1].code;
$("#example").onclick = () => {
  $("#input").value = example;
  void check();
};
$("#break").onclick = () => {
  $("#input").value =
    example.substring(0, 5) +
    (example[5] === "x" ? "z" : "x") +
    example.slice(6);
  void check();
};
$("#example").click();
document.body.dataset.ready = "yes";
