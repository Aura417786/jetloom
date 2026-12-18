import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
export const examples = require("../../src/practice.json");
export const lines = require("../../src/course.json");
export async function simulate(p) {
  await p.addInitScript(() => {
    let now = 3000,
      frames = [],
      pads = [];
    window._time = () => now;
    window._gamepads = (p) => {
      pads = p;
    };
    Object.defineProperty(navigator, "getGamepads", { value: () => pads });
    window.requestAnimationFrame = (fn) => {
      frames.push(fn);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};
    performance.now = () => now;
    const fire = (code, down, t = now) => {
      const e = new KeyboardEvent(down ? "keydown" : "keyup", {
        code,
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(e, "timeStamp", { value: t });
      document.activeElement.dispatchEvent(e);
    };
    window._fire = fire;
    const frame = () => {
      const list = frames;
      frames = [];
      for (const fn of list) fn(now);
    };
    window._tick = (ms = 17) => {
      now += ms;
      frame();
      return now;
    };
    window._click = (sel) => {
      const root = document.querySelector("dialog[open]") || document;
      const e = Array.from(root.querySelectorAll(sel)).find(
        (el) => el.getClientRects().length && !el.disabled,
      );
      if (!e) throw Error("Hidden or disabled " + sel);
      e.click();
    };
    window._race = ({
      runs,
      start,
      end,
      rate = 1,
      inc = 16,
      kind = "keys",
      delay = 0,
    }) => {
      const epoch = start;
      const moves = runs
        .flatMap((edges, i) =>
          edges.map((tick, k) => ({ tick, key: i, down: k % 2 === 0 })),
        )
        .sort((a, b) => a.tick - b.tick);
      const stamp = (t) => epoch + ((t + 0.001) * 1000) / (60 * rate);
      const last = stamp(end);
      let c = 0;
      while (c < moves.length && stamp(moves[c].tick) + delay <= now) c++;
      while (now < last - 0.00001) {
        now = Math.min(last, now + inc);
        while (c < moves.length && stamp(moves[c].tick) + delay <= now) {
          const { key, down, tick } = moves[c++];
          if (kind === "keys") fire(key ? "Enter" : "Space", down, stamp(tick));
          if (kind === "pad") {
            pads[key].buttons[0].pressed = down;
          }
          if (kind === "touch") {
            const elem = document.querySelector('[data-seat="' + key + '"]');
            const e = new PointerEvent(down ? "pointerdown" : "pointerup", {
              pointerId: 130 + key,
              pointerType: "touch",
              isPrimary: key === 0,
              button: 0,
              bubbles: true,
              cancelable: true,
            });
            Object.defineProperty(e, "timeStamp", { value: stamp(tick) });
            elem.dispatchEvent(e);
          }
        }
        frame();
      }
      return [now, document.querySelector("#air").dataset.screen];
    };
  });
}
export async function gamekit(p, url) {
  await simulate(p);
  await p.goto(url);
  await p.waitForSelector("[data-ready=yes]", {
    state: "attached",
    timeout: 16000,
  });
  await p.evaluate(() => document.fonts.ready);
  const tick = async (ms = 17) => await p.evaluate((ms) => _tick(ms), ms);
  const click = async (s) => await p.evaluate((sel) => _click(sel), s);
  const hit = async (k, d = true) =>
    await p.evaluate(([k, d]) => _fire(k, d), [k, d]);
  const action = (name) => click('[data-action="' + name + '"]');
  const race = async (args) => await p.evaluate((data) => _race(data), args);
  const screen = async () =>
    await p.locator("#air").getAttribute("data-screen");
  const get = async (sel) => await p.locator(sel).first().textContent();
  const start = async () => await p.evaluate(() => _time() + 754 * 3);
  const box = async (width, height) => {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(75);
    await tick(0);
  };
  const log = async () =>
    await p.evaluate(() =>
      JSON.parse(localStorage.getItem("jetloom/v1/last-nine")),
    );
  await tick();
  return { tick, click, hit, action, race, screen, get, start, box, log };
}
