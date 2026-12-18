import { $, all } from "./kit.mjs";
const keys = new Map([
  ["Space", 0],
  ["KeyW", 0],
  ["Enter", 1],
  ["NumpadEnter", 1],
  ["ArrowUp", 1],
]);
function timestamp(event) {
  const raw =
    event.timeStamp > 1e12
      ? event.timeStamp - performance.timeOrigin
      : event.timeStamp;
  const t = performance.now();
  return raw > 0 && raw <= t + 12 ? raw : t;
}
export function pads() {
  try {
    const list = Array.from(navigator.getGamepads?.() || []);
    return list
      .filter((p) => p?.connected && p.mapping === "standard")
      .slice(0, 2);
  } catch {
    return [];
  }
}
export class Input {
  constructor(game) {
    this.game = game;
    this.latches = [new Set(), new Set()];
    this.devices = new Map();
    this.pointers = new Map();
    this.padSeats = null;
    window.addEventListener("keydown", (e) => this.key(e, true));
    window.addEventListener("keyup", (e) => this.key(e, false));
    window.addEventListener("blur", () =>
      game.interrupt("The window lost focus."),
    );
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) game.interrupt("You switched away from the race.");
    });
    window.addEventListener(
      "pointerdown",
      (e) => {
        document.body.classList.remove("gamepad");
        game.touch();
        game.sound.unlock();
        if (game.idleFilm) {
          e.preventDefault();
          e.stopPropagation();
          game.home();
          return;
        }
        if (
          !game.live ||
          !e.target.closest("#track") ||
          e.target.closest("#break") ||
          e.button !== 0
        )
          return;
        let which = e.target.closest("[data-seat]")?.dataset.seat;
        if (which == null)
          which = game.duo && e.clientX >= innerWidth / 2 ? 1 : 0;
        const seat = Number(which);
        e.preventDefault();
        try {
          $("#track").setPointerCapture(e.pointerId);
        } catch {
          /* pointer may have ended */
        }
        this.pointers.set(e.pointerId, seat);
        this.press(seat, "touch" + e.pointerId, true, timestamp(e));
      },
      true,
    );
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      window.addEventListener(
        type,
        (e) => {
          const seat = this.pointers.get(e.pointerId);
          if (seat == null) return;
          this.pointers.delete(e.pointerId);
          this.press(seat, "touch" + e.pointerId, false, timestamp(e));
        },
        true,
      );
    $("#track").addEventListener("contextmenu", (e) => e.preventDefault());
    document.addEventListener("wheel", () => game.touch(), { passive: true });
  }
  clear() {
    this.pointers.clear();
    for (const latch of this.latches) latch.clear();
  }
  start() {
    this.clear();
    this.padSeats = pads().map((p) => p.index);
    return this.padSeats.map(() => true);
  }
  press(seat, id, down, time) {
    const g = this.game;
    if (!g.live || !g.heat.channels[seat]) return;
    const latch = this.latches[seat];
    const before = !!latch.size;
    if (down) latch.add(id);
    else latch.delete(id);
    if (before === !!latch.size) return;
    g.heat.key(seat, !!latch.size, time);
    g.hud.setHeld(seat, !!latch.size);
  }
  release(time) {
    this.latches.forEach((s, i) => {
      for (const id of s) this.press(i, id, false, time);
    });
    this.clear();
  }
  key(e, down) {
    const g = this.game;
    if (!down && g.live && keys.has(e.code)) {
      this.press(keys.get(e.code), e.code, false, timestamp(e));
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (down) {
      document.body.classList.remove("gamepad");
      if (!e.repeat) g.touch();
      if (!e.repeat) g.sound.unlock();
    }
    if (g.idleFilm && down) {
      e.preventDefault();
      g.home();
      return;
    }
    if (g.dialog.open || e.target.matches("input:not([type=range]),textarea"))
      return;
    const tag = e.code;
    if (g.live && keys.has(tag)) {
      if (
        e.target.closest("#break") &&
        ["Space", "Enter", "NumpadEnter"].includes(tag)
      )
        return;
      e.preventDefault();
      if (!e.repeat) this.press(keys.get(tag), tag, down, timestamp(e));
      return;
    }
    if (!down || e.repeat) return;
    if (tag === "KeyM") g.mute();
    else if (tag === "KeyF") g.full();
    else if (tag === "Escape" || tag === "KeyP") {
      if (g.live) g.interrupt("Race paused.");
      else if (g.view) g.returnView();
      else if (g.screen === "results") g.home();
    } else if (g.view && tag === "Space" && !e.target.closest("button"))
      g.togglePlayback();
    else if (
      g.screen === "home" &&
      tag === "Space" &&
      !e.target.closest("button,a,input")
    )
      g.race("solo");
    else if (g.screen === "home" && tag === "Digit2") g.modal("duel");
    else if (g.screen === "results" && tag === "KeyR") g.dispatch("again");
    else return;
    e.preventDefault();
  }
  focus(step) {
    const root = this.game.dialog.open
      ? this.game.dialog
      : $("#" + this.game.screen);
    const items = all("button,a,input", root).filter(
      (el) => !el.disabled && el.getClientRects().length,
    );
    const i = items.indexOf(document.activeElement);
    const dst =
      items[
        i < 0
          ? step < 0
            ? items.length - 1
            : 0
          : (i + step + items.length) % items.length
      ];
    dst?.focus({ preventScroll: true });
    dst?.scrollIntoView({ block: "nearest" });
  }
  adjust(direction) {
    const el = document.activeElement;
    if (!el.matches("input[type=range]")) return this.focus(direction);
    const count = el.id === "scrub" ? 60 : 1;
    if (direction < 0) el.stepDown(count);
    else el.stepUp(count);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  poll(t) {
    const g = this.game;
    const inputs = pads();
    const seen = new Set();
    for (const dev of inputs) {
      seen.add(dev.index);
      const now = dev.buttons.map((b) => !!b?.pressed);
      now[12] ||= dev.axes[1] < -0.56;
      now[13] ||= dev.axes[1] > 0.56;
      now[14] ||= dev.axes[0] < -0.56;
      now[15] ||= dev.axes[0] > 0.56;
      const last = this.devices.get(dev.index) || [];
      this.devices.set(dev.index, now);
      const edge = (n) => now[n] && !last[n];
      if (now.some((v, i) => v && !last[i])) {
        g.touch();
        document.body.classList.add("gamepad");
        if (g.idleFilm) {
          g.home();
          return;
        }
      }
      if (g.live) {
        let slot = this.padSeats.indexOf(dev.index);
        if (slot < 0) {
          slot = this.padSeats.length;
          this.padSeats.push(dev.index);
        }
        if (edge(9) || edge(1)) {
          g.interrupt("Race paused.");
          return;
        }
        if (!!now[0] !== !!last[0])
          this.press(slot, "pad" + dev.index, now[0], t);
        continue;
      }
      if (edge(1)) {
        g.back();
        return;
      }
      if (edge(12) || edge(13)) this.focus(edge(12) ? -1 : 1);
      if (edge(14) || edge(15)) this.adjust(edge(14) ? -1 : 1);
      if (edge(0) || edge(9)) {
        if (g.view && !document.activeElement.matches("#rate,#leave")) {
          g.togglePlayback();
          return;
        }
        const active = document.activeElement;
        if (active.matches("button,a") && active.getClientRects().length)
          active.click();
        else if (!g.dialog.open && g.screen === "home") g.race("solo");
        else if (!g.dialog.open && g.screen === "results") g.dispatch("again");
        return;
      }
    }
    for (const id of this.devices.keys())
      if (!seen.has(id)) {
        this.devices.delete(id);
        if (g.live && this.padSeats.includes(id))
          g.interrupt("A controller disconnected.");
      }
  }
}
