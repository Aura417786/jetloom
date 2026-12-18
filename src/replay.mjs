import { VERSION, checkInputs, TOTAL } from "./flight.mjs";
const bytes = Math.ceil(TOTAL / 8),
  small = VERSION * 2,
  large = small + 1;
const reject = () => {
  throw Error("Unrecognized flight. Ask for a new challenge.");
};
function checksum(values) {
  let z = 0xffff;
  for (const v of values) {
    z ^= v << 8;
    for (let b = 0; b < 8; b++)
      z = (z & 0x8000 ? (z << 1) ^ 0x1021 : z << 1) & 0xffff;
  }
  return z;
}
const encode = (buf) =>
  btoa(String.fromCharCode(...buf))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
export function tape(presses) {
  checkInputs(presses);
  const compact = [small];
  let cursor = -1;
  for (const f of presses) {
    const d = f - cursor;
    if (d > 127) compact.push((d & 127) | 128);
    compact.push(d <= 127 ? d : d >>> 7);
    cursor = f;
  }
  let raw = compact;
  if (compact.length > bytes + 1) {
    raw = new Array(bytes + 1).fill(0);
    raw[0] = large;
    for (const f of presses) raw[1 + (f >> 3)] |= 1 << (f & 7);
  }
  const check = checksum(raw);
  return encode([...raw, check >> 8, check & 255]);
}
export function readTape(code) {
  if (
    typeof code !== "string" ||
    code.length < 4 ||
    code.length > Math.ceil((4 * (bytes + 3)) / 3) ||
    !/^[\w-]+$/.test(code)
  )
    reject();
  let data;
  try {
    data = Uint8Array.from(
      atob(code.replaceAll("-", "+").replaceAll("_", "/")),
      (c) => c.charCodeAt(0),
    );
  } catch {
    reject();
  }
  const crc = data.at(-2) * 256 + data.at(-1);
  if (checksum(data.subarray(0, -2)) !== crc) reject();
  const inputs = [];
  if (data[0] === large) {
    if (data.length !== bytes + 3) reject();
    for (let i = 0; i < TOTAL; i++)
      if (data[1 + (i >> 3)] & (1 << (i & 7))) inputs.push(i);
  } else if (data[0] === small) {
    let cursor = -1;
    for (let i = 1; i < data.length - 2; i++) {
      const a = data[i];
      if (a === 0) reject();
      let step = a;
      if ((a & 128) !== 0) {
        if (++i >= data.length - 2 || data[i] === 0 || data[i] > 16) reject();
        step = (a & 127) + 128 * data[i];
      }
      cursor += step;
      if (cursor >= TOTAL) reject();
      inputs.push(cursor);
    }
  } else reject();
  // Exclude non-canonical encodings, including non-zero tail bits.
  if (tape(inputs) !== code) reject();
  return inputs;
}
