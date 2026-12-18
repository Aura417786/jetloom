import { evaluate } from "./flight.mjs";
import { readTape, tape } from "./replay.mjs";
export const channel = "jetloom/v1/last-nine";
function restore(pair, total) {
  if (!Array.isArray(pair) || pair.length !== 2) throw Error("Invalid session");
  const [serial, code] = pair;
  if (!Number.isSafeInteger(serial) || serial <= 0 || serial > total)
    throw Error("Serial error");
  const inputs = readTape(code);
  if (!inputs.length) throw Error("Empty seat");
  return { serial, code, run: evaluate(inputs) };
}
const store = (item) => [item.serial, item.code];
export function fromHash(hash) {
  if (!hash.startsWith("#r=") || hash.length > 390) return null;
  try {
    const code = hash.slice(3);
    const presses = readTape(code);
    return { code, run: evaluate(presses) };
  } catch {
    return null;
  }
}
export class Hangar {
  constructor(storage) {
    this.storage = storage;
    this.temporary = !storage;
    this.reset();
    try {
      const raw = storage?.getItem(channel);
      if (raw == null) return;
      if (raw.length > 6000) throw Error("Oversized history");
      const { total, previous, record } = JSON.parse(raw);
      if (
        !Number.isSafeInteger(total) ||
        total < 0 ||
        total > 1e9 ||
        !Array.isArray(previous) ||
        previous.length !== Math.min(9, total)
      )
        throw Error("Invalid history");
      const wings = previous.map((e) => restore(e, total));
      if (wings.some((r, i) => r.serial !== total + i + 1 - wings.length))
        throw Error("Invalid order");
      const best = total ? restore(record, total) : null;
      if (wings.some((r) => r.run.points > best.run.points))
        throw Error("Record mismatch");
      Object.assign(this, { total, best, wings });
    } catch {
      this.reset();
      this.damaged = true;
    }
  }
  reset() {
    Object.assign(this, { total: 0, best: null, wings: [], damaged: false });
  }
  persist() {
    try {
      this.storage.setItem(
        channel,
        JSON.stringify({
          total: this.total,
          previous: this.wings.map(store),
          record: this.best && store(this.best),
        }),
      );
      this.damaged = false;
    } catch {
      this.temporary = true;
    }
  }
  wipe() {
    this.reset();
    this.persist();
  }
  save(list, ranked) {
    if (!ranked) return [];
    const slots = [];
    for (const item of list) {
      if (!item.presses.length) {
        slots.push(null);
        continue;
      }
      const code = tape(item.presses);
      const entry = restore([this.total + 1, code], this.total + 1);
      this.total++;
      slots.push(entry);
      this.wings.push(entry);
      if (this.wings.length > 9) this.wings.shift();
      if (!this.best || this.best.run.points < entry.run.points)
        this.best = entry;
    }
    if (slots.some(Boolean)) this.persist();
    return slots;
  }
  get latest() {
    return this.wings.at(-1) ?? null;
  }
}
