import { GATES, advance, evaluate, fly, HZ, TOTAL } from "./flight.mjs";
// Look for a single, nearby press OR release that would have helped a pilot.
// Simulate from the last unchanged frame. The change cannot precede the last
// gate. Replay the strongest candidates from zero to reject downstream losses.
export function helpTurn(run, maxId = 26) {
  const { frames, velocities, presses, pins } = run;
  const suggestions = [];
  for (let index = 0; index < presses.length; index++) {
    const old = presses[index];
    const id = GATES.findIndex((g) => g.at > old);
    if (id < 0 || id > maxId) continue;
    const pin = pins[id],
      gate = GATES[id];
    if (
      gate.at - old > HZ + 12 ||
      (pin.center && (pin.type === "kite" || gate.c == null))
    )
      continue;
    const min = Math.max(
      0,
      GATES[id - 1]?.at || 0,
      (presses[index - 1] ?? -1) + 1,
      old - 12,
    );
    const max = Math.min(
      (presses[index + 1] ?? TOTAL) - 1,
      gate.at - 1,
      old + 12,
    );
    for (let target = min; target <= max; target++) {
      if (target === old) continue;
      const f = Math.min(target, old);
      const s = {
        ...fly(),
        next: id,
        tick: f,
        y: frames[f],
        speed: velocities[f],
        chain: pins[id - 1]?.chain || 0,
      };
      let j = index,
        rise = index % 2 === 1;
      while (s.tick < gate.at) {
        if (s.tick === (j === index ? target : presses[j])) {
          rise = !rise;
          j++;
        }
        advance(s, rise);
      }
      const award = s.points - pin.gain;
      if (award > 0) suggestions.push({ id, index, award, by: target - old });
    }
  }
  suggestions.sort(
    (a, b) =>
      b.award - a.award || Math.abs(a.by) - Math.abs(b.by) || b.id - a.id,
  );
  let best = null,
    quality = 0;
  for (const option of suggestions.slice(0, 48)) {
    const changed = presses.slice();
    changed[option.index] += option.by;
    const other = evaluate(changed);
    if (other.points <= run.points) continue;
    const score =
      option.award * 3 + (other.points - run.points) - Math.abs(option.by) * 3;
    if (score > quality) {
      quality = score;
      best = { ...option, other };
    }
  }
  return best;
}
export function selectClip(run, tip, limit = TOTAL) {
  const id =
    tip?.id ??
    run.pins
      .filter((o) => o.tick <= limit)
      .sort((a, b) => b.gain - a.gain || b.tick - a.tick)[0].id;
  const pin = run.pins[id];
  return {
    id,
    first: Math.max(0, pin.tick - 105),
    last: Math.min(limit, pin.tick + 42),
  };
}
export function linePlot(run, first, last, w, h, step = 4) {
  const pts = [];
  for (let i = first; i < last; i += step)
    pts.push([
      ((i - first) * w) / (last - first),
      ((run.frames[i] + 400) * h) / 800,
    ]);
  pts.push([w, ((run.frames[last] + 400) * h) / 800]);
  return pts;
}
