import data from "./course.json" with { type: "json" };
export const GATES = Object.freeze(
  data.gates.map((g) => Object.freeze({ ...g })),
);
export const START = GATES[0].at,
  END = GATES.at(-1).at;
export const TOTAL = data.ticks,
  HZ = data.hz,
  VERSION = data.version;
export const LINES = Object.freeze({
  blue: Object.freeze(data.blue.presses),
  gold: Object.freeze(data.gold.presses),
});
export const RECORD = data.gold.points;
export const FIELD = 400,
  MAX = 9;
export const fly = () => ({
  tick: 0,
  y: 0,
  speed: 0,
  points: 0,
  chain: 0,
  longest: 0,
  hits: 0,
  chips: 0,
  centers: 0,
  next: 0,
});
export function checkInputs(inputs) {
  if (!Array.isArray(inputs) || inputs.length > TOTAL)
    throw Error("Invalid flight");
  let prev = -1;
  for (const tick of inputs) {
    if (!Number.isInteger(tick) || tick <= prev || tick >= TOTAL)
      throw Error("Invalid control transition");
    prev = tick;
  }
}
export function hit(y, g) {
  const diamond = g.c != null && Math.abs(y - g.c) <= g.n;
  const dy = y - (diamond ? g.c : g.y),
    r = diamond ? g.n : g.r;
  const missed = Math.abs(dy) > r;
  const center = !missed && Math.abs(dy) * 3 <= r;
  return {
    type: missed ? "miss" : diamond ? "kite" : "ring",
    center,
    offset: dy,
    base: missed ? 0 : (diamond ? 180 : 100) + (center ? 50 : 0),
  };
}
export function navigate(s, mark) {
  if (mark.type === "miss") {
    s.chain = 0;
    return 0;
  }
  const bonus = 5 * Math.min(s.chain, 9);
  if (mark.type === "kite") s.chips++;
  if (mark.center) s.centers++;
  s.hits++;
  s.chain++;
  s.longest = Math.max(s.chain, s.longest);
  s.points += mark.base + bonus;
  return mark.base + bonus;
}
export function advance(s, rise, onGate) {
  if (s.tick >= TOTAL) return;
  s.speed = Math.max(-MAX, Math.min(MAX, s.speed + (rise ? -1 : 1)));
  s.y += s.speed;
  if (s.y > FIELD || s.y < -FIELD) {
    s.y = Math.max(-FIELD, Math.min(FIELD, s.y));
    s.speed = 0;
  }
  s.tick++;
  const g = GATES[s.next];
  if (g?.at === s.tick) {
    const mark = hit(s.y, g);
    const gain = navigate(s, mark);
    const id = s.next++;
    onGate?.({
      ...mark,
      id,
      y: s.y,
      speed: s.speed,
      tick: s.tick,
      points: s.points,
      chain: s.chain,
      gain,
    });
  }
}
export function evaluate(inputs) {
  checkInputs(inputs);
  const presses = inputs.slice();
  const s = fly();
  const frames = [0],
    velocities = [0],
    pins = [];
  let k = 0,
    held = false;
  const save = (m) => pins.push(m);
  for (let tick = 0; tick < TOTAL; tick++) {
    if (presses[k] === tick) {
      held = !held;
      k++;
    }
    advance(s, held, save);
    frames.push(s.y);
    velocities.push(s.speed);
  }
  return { ...s, frames, velocities, pins, presses };
}
export function partial(line, tick) {
  if (!line) return 0;
  let k = line.pins.length - 1;
  while (k >= 0 && line.pins[k].tick > tick) k--;
  return k >= 0 ? line.pins[k].points : 0;
}
export function splitScores(pins) {
  const result = [0, 0, 0];
  for (const p of pins) result[Math.floor(p.id / 9)] += p.gain;
  return result;
}
// A press sampler owns transitions. Device events never write scores.
export class Runner {
  constructor() {
    this.s = fly();
    this.edges = [];
    this.held = false;
    this.frames = [0];
    this.pins = [];
  }
  step(rise) {
    const s = this.s;
    if (s.tick === TOTAL) return null;
    if (this.held !== !!rise) {
      this.edges.push(s.tick);
      this.held = !!rise;
    }
    const check = s.next;
    advance(s, this.held, (m) => this.pins.push(m));
    this.frames.push(s.y);
    return s.next !== check ? this.pins.at(-1) : null;
  }
  finish() {
    if (this.s.tick !== TOTAL) throw Error("Complete the run before saving");
    const full = evaluate(this.edges);
    if (
      full.points !== this.s.points ||
      full.frames.some((f, i) => f !== this.frames[i])
    )
      throw Error("Replay mismatch");
    return full;
  }
}
