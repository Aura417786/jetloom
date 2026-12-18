import { Runner, TOTAL, HZ } from "./flight.mjs";
// Map event timestamps to simulation frames before painting. After up to six late
// ticks, roll just that pilot back and replay silently. Never repeat audio or confetti.
export class Heat {
  constructor(seats, epoch, rate = 1) {
    if (
      ![1, 2].includes(seats) ||
      !Number.isFinite(epoch) ||
      !(rate > 0 && rate <= 1)
    )
      throw Error("Unsupported heat");
    this.epoch = epoch;
    this.rate = rate;
    this.tick = 0;
    this.ranked = rate === 1;
    this.corrections = 0;
    this.tardy = 0;
    this.pilots = Array.from({ length: seats }, () => new Runner());
    this.channels = this.pilots.map(() => ({
      edges: new Int8Array(TOTAL),
      stamps: new Float64Array(TOTAL).fill(-Infinity),
      held: false,
    }));
  }
  at(time) {
    return Math.min(
      TOTAL,
      Math.max(
        0,
        Math.floor(((time - this.epoch) * HZ * this.rate) / 1000 + 1e-7),
      ),
    );
  }
  key(index, down, time) {
    const chan = this.channels[index];
    if (
      !Number.isInteger(index) ||
      !chan ||
      !Number.isFinite(time) ||
      this.tick >= TOTAL
    )
      return;
    let f = this.at(time);
    if (f === TOTAL) return;
    if (f < this.tick - 6) {
      f = this.tick;
      this.tardy++;
      this.ranked = false;
    }
    if (chan.stamps[f] > time) return;
    chan.stamps[f] = time;
    chan.edges[f] = down ? 1 : -1;
    if (f < this.tick) {
      this.corrections++;
      this.pilots[index] = new Runner();
      chan.held = false;
      for (let t = 0; t < this.tick; t++) this.move(index, t);
    }
  }
  move(index, t) {
    const c = this.channels[index],
      edge = c.edges[t];
    if (edge) c.held = edge > 0;
    return this.pilots[index].step(c.held);
  }
  draw(time, onGate) {
    const limit = this.at(time);
    while (this.tick < limit) {
      for (let i = 0; i < this.pilots.length; i++) {
        const pin = this.move(i, this.tick);
        if (pin) onGate?.(i, pin);
      }
      this.tick++;
    }
    return this.tick;
  }
  shift(elapsed) {
    if (!Number.isFinite(elapsed) || elapsed < 0) throw Error("Invalid break");
    this.epoch += elapsed;
    this.ranked = false;
  }
  finish() {
    return this.pilots.map((p) => p.finish());
  }
}
