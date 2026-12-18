import "./title.css";
import "./race.css";
import "./results.css";
import "./menus.css";
import { planes } from "./planes.mjs";
import { HZ, TOTAL, GATES, LINES, evaluate } from "./flight.mjs";
import { Heat } from "./heat.mjs";
import { fromHash, Hangar } from "./hangar.mjs";
import { Stage, Puffs } from "./stage.mjs";
import { Sound } from "./audio.mjs";
import { Input, pads } from "./input.mjs";
import { Panel, transport, SHORT, setText } from "./hud.mjs";
import {
  showDebrief,
  ticketDownload,
  copyTicket,
  flightID,
  turnText,
} from "./results.mjs";
import { challenge } from "./ticket.mjs";
import { helpTurn, selectClip } from "./coach.mjs";
import * as menus from "./menus.mjs";
import { icon, $, all, fmt, pad, fillIcons, toast } from "./kit.mjs";
import example from "../evidence/duel.json" with { type: "json" };
import { readTape } from "./replay.mjs";
import paceData from "./practice.json" with { type: "json" };
const pace = Object.entries(paceData).map(([id, d]) => ({
  id,
  ...evaluate(d.edges),
  tag: "PACE",
}));
const countBeat = 754;
function storage() {
  try {
    return localStorage;
  } catch {
    return null;
  }
}
function preferences() {
  const cfg = {
    calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
    guide: false,
    shake: 50,
    soft: false,
    music: true,
    volume: 65,
    booth: false,
  };
  try {
    const raw = JSON.parse(storage()?.getItem("jetloom/prefs") || "{}");
    for (const key of Object.keys(cfg)) {
      if (typeof cfg[key] !== typeof raw[key]) continue;
      if (
        typeof raw[key] === "number" &&
        (!Number.isInteger(raw[key]) || raw[key] < 0 || raw[key] > 100)
      )
        continue;
      cfg[key] = raw[key];
    }
  } catch {
    /* A malformed setting never blocks play. */
  }
  return cfg;
}
const prefs = preferences();
function prewarm(sky) {
  const work = [
    () => sky.panel(0),
    () => sky.panel(1),
    () => sky.bank(1),
    () => sky.panel(2),
    () => sky.bank(2),
  ];
  const next = () => {
    if (!work.length) return;
    const fn = work.shift();
    const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 40));
    idle(
      () => {
        fn();
        next();
      },
      { timeout: 1000 },
    );
  };
  next();
}
const byId = {
  audio: "mute",
  full: "full",
  gear: "settings",
  learn: "learn",
  solo: "solo",
  duel: "duel",
  rival: "rival",
  hangar: "hangar",
  break: "break",
  dismiss: "close",
  playback: "pause-film",
  rate: "speed",
  leave: "leave",
};
class Arcade {
  constructor() {
    this.stage = new Stage($("#vista"));
    this.hangar = new Hangar(storage());
    this.choice = this.hangar.latest ? "last" : "wait";
    this.sound = new Sound(prefs);
    this.dialog = $("#sheet");
    this.screen = "home";
    this.freeze = null;
    this.view = null;
    this.incoming = null;
    this.result = null;
    this.lastNow = performance.now();
    this.lastSound = prefs.volume || 65;
    this.lastPaint = -Infinity;
    this.touch();
    this.input = new Input(this);
    this.install();
    this.home();
    this.invitation();
    prewarm(this.stage.sky);
    requestAnimationFrame(this.frame);
  }
  get live() {
    return !!this.heat && !this.freeze && this.screen === "track" && !this.view;
  }
  get idleFilm() {
    return !!this.view?.automatic;
  }
  touch() {
    this.interacted = performance.now();
  }
  install() {
    document.addEventListener("click", (e) => {
      const button = e.target.closest("button");
      if (!button || button.disabled) return;
      this.touch();
      if (button.dataset.pref) {
        const key = button.dataset.pref;
        prefs[key] = !prefs[key];
        button.setAttribute("aria-checked", String(prefs[key]));
        this.save();
        this.sound.cue("click");
        return;
      }
      const id = button.dataset.action || byId[button.id];
      if (!id) return;
      if (id !== "mute")
        this.sound.cue(
          "click",
          id === "close" || id === "home" ? "back" : "open",
        );
      this.dispatch(id);
    });
    this.dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      this.back();
    });
    this.dialog.addEventListener("submit", (e) => {
      e.preventDefault();
      const raw = $("#ticket-entry").value.trim();
      const mark = raw.indexOf("#r=");
      const parsed = fromHash(mark >= 0 ? raw.slice(mark) : "#r=" + raw);
      if (!parsed?.run.presses.length) {
        $("#import-error").textContent =
          "That flight did not load. Check the complete link or code.";
        return;
      }
      this.loadRival(parsed);
    });
    document.addEventListener("input", (e) => {
      this.touch();
      const el = e.target;
      if (el.id === "scrub") {
        this.seek(el.valueAsNumber);
        return;
      }
      if (!el.dataset.pref) return;
      prefs[el.dataset.pref] = el.valueAsNumber;
      $("output", el.parentElement).textContent = el.value + "%";
      this.save();
    });
    document.addEventListener("change", (e) => {
      if (e.target.dataset.pref === "volume") {
        this.sound.unlock();
        this.sound.cue("click");
      }
    });
    window.addEventListener("hashchange", () => this.invitation());
    document.addEventListener("fullscreenchange", () => this.tools());
    new ResizeObserver(() => {
      this.stage.resize();
      this.lastPaint = -Infinity;
      this.paint(performance.now());
    }).observe($("#vista"));
  }
  save() {
    try {
      storage()?.setItem("jetloom/prefs", JSON.stringify(prefs));
    } catch {
      /* session settings still apply */
    }
    this.tools();
    this.sound.update();
    this.lastPaint = -Infinity;
  }
  tools() {
    const audio = $("#audio"),
      full = $("#full");
    audio.innerHTML = icon(prefs.volume ? "Volume2" : "VolumeX");
    audio.setAttribute(
      "aria-label",
      prefs.volume ? "Mute audio" : "Enable audio",
    );
    audio.title = audio.getAttribute("aria-label") + " (M)";
    full.hidden = !document.fullscreenEnabled;
    full.innerHTML = icon(document.fullscreenElement ? "Minimize" : "Maximize");
    full.setAttribute(
      "aria-label",
      document.fullscreenElement ? "Exit full screen" : "Full screen",
    );
    full.title = full.getAttribute("aria-label") + " (F)";
    $("#air").dataset.calm = prefs.calm ? "yes" : "no";
  }
  mute() {
    if (prefs.volume) {
      this.lastSound = prefs.volume;
      prefs.volume = 0;
    } else prefs.volume = this.lastSound;
    this.save();
    if (prefs.volume) {
      this.sound.unlock();
      this.sound.cue("click");
    }
    if (this.screen !== "home") toast(prefs.volume ? "Sound on" : "Muted");
  }
  full() {
    if (!document.fullscreenEnabled) {
      toast("Full screen is unavailable in this browser.");
      return;
    }
    const a = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    a.catch(() => toast("Full screen requires a supported browser."));
  }
  invitation() {
    if (this.screen === "home" && location.hash.startsWith("#show=")) {
      const pick = location.hash.slice(6);
      if (["gold", "blue"].includes(pick)) {
        const run = evaluate(LINES[pick]);
        return this.watch([run], {
          headline: pick + " route",
          hint: "Compiler demonstration • " + fmt(run.points) + " points",
          returnTo: "home",
        });
      }
      if (
        pick === "full" ||
        (/^[1-9][0-9]?$/.test(pick) && Number(pick) <= 27)
      ) {
        const flights = example.pilots.map((q) => evaluate(readTape(q.code)));
        const opts = {
          headline: "Computer duel",
          hint: "Two demonstration pilots • No board scores",
          returnTo: "home",
        };
        if (pick !== "full") {
          const tick = GATES[Number(pick) - 1].at;
          Object.assign(opts, {
            first: Math.max(0, tick - 92),
            last: Math.min(TOTAL, tick + 43),
            loop: true,
            speed: 0.5,
            headline: "Duel • Gate " + pad(Number(pick)),
          });
        }
        return this.watch(flights, opts);
      }
    }
    if (!location.hash.startsWith("#r=")) return;
    const offered = fromHash(location.hash);
    if (!offered?.run.presses.length) {
      toast("Invalid challenge. Starting locally.");
      return;
    }
    if (this.screen === "home") this.loadRival(offered);
    else {
      this.incoming = offered.run;
      toast("Challenge saved in the rival menu.");
    }
  }
  loadRival(item) {
    this.incoming = item.run;
    this.choice = "shared";
    this.refresh();
    this.mode = "arrival";
    menus.arrival(item.run);
  }
  rivals() {
    const list = [];
    const add = (id, name, hint, symbol, run, tag) =>
      list.push({ id, name, hint, symbol, run: run ? { ...run, tag } : null });
    if (this.incoming)
      add(
        "shared",
        "Shared line",
        "From a challenge link",
        "Share2",
        this.incoming,
        "RIVAL",
      );
    if (this.hangar.latest) {
      const last = this.hangar.latest,
        best = this.hangar.best;
      add(
        "last",
        "Last flight",
        flightID(last.serial) + " on this device",
        "History",
        last.run,
        "LAST",
      );
      add(
        "best",
        "Local best",
        flightID(best.serial) + " on this device",
        "Trophy",
        best.run,
        "BEST",
      );
    }
    add("wait", "Pace pilot", "Starter • computer", "Wind", pace[0], "PACE");
    add(
      "follow",
      "Club pilot",
      "Intermediate • computer",
      "Waypoints",
      pace[1],
      "CLUB",
    );
    add("chase", "Ace pilot", "Expert • computer", "Award", pace[3], "ACE");
    add("none", "Free sky", "No rival on screen", "Sun", null, "");
    return list;
  }
  get rival() {
    const list = this.rivals();
    return list.find((r) => r.id === this.choice) || list[0];
  }
  refresh() {
    const n = this.hangar.wings.length;
    $("#slots").textContent = n + " / 9";
    $("#rival-label").textContent = this.rival.name;
    $("#legend-line").textContent = n
      ? (prefs.booth ? "Next pilot • " : "") +
        flightID(this.hangar.latest.serial) +
        " left a line at " +
        fmt(this.hangar.latest.run.points) +
        " pts."
      : "The last nine pilots fly together.";
    $("#wing-slots").innerHTML =
      "<i data-active></i>".repeat(n) + "<i></i>".repeat(9 - n);
    this.tools();
  }
  close() {
    if (this.dialog.open) this.dialog.close();
    $("#inside").replaceChildren();
    this.mode = "";
  }
  move(screen) {
    this.close();
    this.screen = screen;
    if (screen !== "results") $("#results").replaceChildren();
    $("#air").dataset.screen = screen;
    for (const section of all("#air>section"))
      section.hidden = section.id !== screen;
    $("#" + screen).scrollTop = 0;
    this.input.clear();
    this.touch();
    this.lastPaint = -Infinity;
    this.renderedTick = -1;
    this.lastNow = performance.now();
  }
  home() {
    this.view = null;
    this.heat = null;
    this.freeze = null;
    this.result = null;
    if (prefs.booth && this.hangar.latest) this.choice = "last";
    this.move("home");
    this.refresh();
    this.paint(performance.now());
    if (document.body.classList.contains("gamepad")) $("#solo").focus();
  }
  modal(kind) {
    this.mode = kind;
    if (kind === "settings")
      menus.settings(prefs, !!this.freeze, pads().length);
    else if (kind === "credits") menus.about();
    else if (kind === "hangar") menus.flightBoard(this.hangar);
    else if (kind === "wipe") menus.clearHistory();
    else if (kind === "rival") menus.rivals(this.rivals(), this.choice);
    else if (kind === "pause") menus.pause(this.freeze.reason);
    else if (kind === "learn") menus.learn();
    else if (kind === "duel") menus.duel();
  }
  back() {
    this.touch();
    if (this.dialog.open) {
      if (this.mode === "wipe") return this.modal("hangar");
      if (this.mode === "credits") return this.modal("settings");
      if (this.freeze)
        return this.mode === "pause" ? this.resume() : this.modal("pause");
      this.close();
      if (this.screen === "home") this.refresh();
      if (this.screen === "results" && !prefs.booth)
        setText($("#booth-timer"), "");
    } else if (this.view) this.returnView();
    else if (this.live) this.interrupt("Race paused.");
    else if (this.screen !== "home") this.home();
  }
  dispatch(id) {
    if (
      [
        "settings",
        "learn",
        "duel",
        "hangar",
        "wipe",
        "rival",
        "credits",
      ].includes(id)
    )
      return this.modal(id);
    switch (id) {
      case "close":
      case "done":
        return this.back();
      case "mute":
        return this.mute();
      case "full":
        return this.full();
      case "home":
        return this.home();
      case "solo":
      case "practice":
        return this.race(id);
      case "start-duel":
        return this.race("duel");
      case "break":
        return this.interrupt("Race paused.");
      case "resume":
        return this.resume();
      case "restart":
        return this.race(this.kind);
      case "formation":
        return this.formation(false);
      case "leave":
        return this.returnView();
      case "pause-film":
        return this.togglePlayback();
      case "speed":
        return this.speed();
      case "preview-rival":
        return this.watch([this.incoming], {
          headline: "Shared line",
          hint: "Challenge • " + fmt(this.incoming.points) + " points",
          returnTo: "arrival",
        });
      case "confirm-wipe":
        this.hangar.wipe();
        this.choice = "wait";
        this.refresh();
        this.mode = "hangar";
        menus.flightBoard(this.hangar);
        return;
    }
    if (id.startsWith("choose-")) {
      this.choice = id.slice(7);
      this.refresh();
      this.close();
      $("#rival").focus({ preventScroll: true });
      return;
    }
    if (id.startsWith("view-") || id.startsWith("race-")) {
      const row = this.hangar.wings.find(
        (e) => e.serial === Number(id.slice(5)),
      );
      if (!row) return;
      if (id.startsWith("view-"))
        return this.watch([row.run], {
          headline: flightID(row.serial),
          hint: "Local flight • " + fmt(row.run.points) + " pts",
          returnTo: "hangar",
        });
      this.incoming = row.run;
      this.choice = "shared";
      return this.race("solo", {
        run: { ...row.run, tag: "RIVAL" },
        name: flightID(row.serial),
      });
    }
    const d = this.result;
    if (!d) return;
    if (id === "again")
      return this.race(
        d.duo ? "duel" : "solo",
        !d.practice && d.ghost
          ? { run: d.ghost, name: d.rivalName }
          : undefined,
      );
    if (id === "copy") {
      copyTicket(d).then((ok) => {
        if (!ok && this.result === d) {
          this.mode = "copy";
          menus.copyFail(challenge(d.runs[d.focus]));
        }
      });
      return;
    }
    if (id === "card") return ticketDownload(d);
    if (id === "watch")
      return this.watch(d.runs, {
        headline: d.practice
          ? "Flight lesson"
          : d.duo
            ? "Side by side"
            : "My flight",
        hint: "Drag the timeline to scrub.",
        last: d.practice ? SHORT : TOTAL,
        returnTo: "results",
      });
    if (id === "clip") return this.highlight(d);
    if (id.startsWith("pilot-")) {
      d.focus = Number(id.slice(-1));
      const y = $("#results").scrollTop;
      showDebrief(d);
      $("#results").scrollTop = y;
      $('[data-action="' + id + '"]').focus({ preventScroll: true });
    }
  }
  race(kind, rival) {
    this.view = null;
    this.freeze = null;
    this.result = null;
    this.move("track");
    this.kind = kind;
    this.practice = kind === "practice";
    this.duo = kind === "duel";
    const other = rival || this.rival;
    this.ghost = kind === "solo" ? other.run : null;
    this.rivalName = other.name;
    const count = this.duo ? 2 : 1;
    this.hud = new Panel({
      count,
      ghost: this.ghost,
      practice: this.practice,
      pads: this.input.start(),
    });
    this.puffs = new Puffs();
    this.sound.track(0);
    this.limit = this.practice ? SHORT : TOTAL;
    this.lastCount = -1;
    this.heat = new Heat(
      count,
      performance.now() + 3 * countBeat,
      this.practice ? 0.65 : 1,
    );
    this.lastNow = performance.now();
    this.advance(this.lastNow);
    this.paint(this.lastNow);
  }
  interrupt(reason) {
    if (this.view) {
      if (this.idleFilm) this.home();
      else if (!this.view.paused) this.togglePlayback();
      return;
    }
    if (!this.live) return;
    const pausedAt = this.lastNow;
    this.input.release(pausedAt);
    this.freeze = { pausedAt, reason };
    this.heat.ranked = false;
    this.modal("pause");
  }
  resume() {
    if (!this.freeze) return;
    const now = performance.now();
    this.heat.shift(Math.max(0, now - this.freeze.pausedAt));
    this.lastNow = now;
    this.freeze = null;
    this.close();
    this.touch();
    document.activeElement.blur();
  }
  advance(t) {
    // A cold canvas can skip a countdown frame. No racing time is lost before launch.
    if (t - this.lastNow > 650 && t >= this.heat.epoch) {
      this.interrupt("The display stalled. Your previous frame is safe.");
      return;
    }
    const heat = this.heat;
    const left = Math.max(
      0,
      Math.min(3, Math.ceil((heat.epoch - t) / countBeat)),
    );
    if (left !== this.lastCount) {
      this.sound.cue("count", left);
      this.lastCount = left;
    }
    const edge = heat.epoch + (this.limit * 1000) / (HZ * heat.rate);
    const tick = heat.draw(Math.min(edge, t), (i, pin) => {
      this.puffs.fire(t / 1000, i, pin);
      this.sound.cue("gate", i, pin);
      $("#notes").textContent =
        "Pilot " +
        (1 + i) +
        ", gate " +
        (pin.id + 1) +
        ", " +
        (pin.gain ? pin.gain + " points." : "missed.");
    });
    if (t >= heat.epoch && tick < this.limit) this.sound.track(tick / HZ);
    if (
      this.renderedTick !== tick ||
      this.renderedEdits !== heat.corrections ||
      left ||
      tick === 0
    )
      this.hud.draw({ pilots: heat.pilots, ghost: this.ghost, tick }, left);
    if (tick === this.limit) this.finish();
  }
  finish() {
    const { heat, duo, ghost, rivalName, practice } = this;
    let runs;
    if (practice) {
      const f = heat.pilots[0];
      runs = [{ ...f.s, frames: f.frames, pins: f.pins, presses: f.edges }];
    } else runs = heat.finish();
    const ranked = heat.ranked && !practice;
    const before = this.hangar.best;
    const seats = this.hangar.save(runs, ranked);
    const record = ranked && !!this.hangar.best && this.hangar.best !== before;
    const valid = runs.some((a) => a.presses.length);
    const focus =
      duo && (!runs[0].presses.length || runs[1].points > runs[0].points)
        ? 1
        : 0;
    const tips = runs.map((r) =>
      !practice && r.presses.length ? helpTurn(r) : null,
    );
    this.sound.cue("fanfare", record || (duo && valid));
    this.result = {
      runs,
      seats,
      record,
      duo,
      ghost,
      practice,
      ranked,
      focus,
      valid,
      rivalName,
      tips,
    };
    this.heat = null;
    this.results();
  }
  results() {
    this.view = null;
    this.move("results");
    showDebrief(this.result);
    if (document.body.classList.contains("gamepad"))
      $('[data-action="again"]').focus();
    this.paint(performance.now());
    if (this.hangar.temporary && this.result.ranked)
      toast("Saved for this tab only.");
  }
  highlight(d) {
    const k = d.focus,
      run = d.runs[k],
      tip = d.tips[k];
    const clip = selectClip(run, tip, d.practice ? SHORT : TOTAL);
    const who = d.duo ? "P" + (1 + k) + " • " : "";
    const target = pad(1 + clip.id);
    const opts = {
      ...clip,
      pilot: k,
      speed: 0.5,
      loop: true,
      returnTo: "results",
      headline: who + "Gate " + target + " • slow motion",
      hint: "Your original run. Drag to review the crossing.",
    };
    if (tip) {
      opts.ghost = { ...tip.other, tag: "TRY" };
      opts.turn = {
        actual: run.presses[tip.index],
        target: run.presses[tip.index] + tip.by,
        gate: GATES[tip.id].at,
        verb: tip.index % 2 ? "Release" : "Press",
      };
      opts.headline = who + "Gate " + target + " • " + turnText(tip);
      opts.hint =
        "Dotted trial • +" +
        tip.award +
        " here, +" +
        fmt(tip.other.points - run.points) +
        " at finish. One input changed.";
    }
    this.watch([run], opts);
  }
  formation(automatic) {
    const own = !!this.hangar.wings.length;
    const fleet = own
      ? this.hangar.wings.map((o) => ({
          ...o.run,
          tag: "#" + String(o.serial).slice(-4),
        }))
      : pace.map((p, i) => ({ ...p, tag: "AI " + (i + 1) }));
    const fleetTitle = own
      ? "Formation • " + fleet.length + " of 9"
      : "Formation • computer demo";
    const description = automatic
      ? "Press a key or touch to play."
      : own
        ? "One shared clock. Focus moves every four seconds."
        : "Fly a full race to put your own line on the board.";
    this.watch(fleet, {
      real: own,
      parade: true,
      automatic,
      headline: fleetTitle,
      hint: description,
      returnTo: automatic ? "home" : "hangar",
      back: automatic ? "Play" : "Back",
    });
  }
  watch(runs, options) {
    const view = {
      first: 0,
      last: TOTAL,
      paused: false,
      speed: 1,
      returnTo: "results",
      resume: this.screen,
      ...options,
    };
    view.runs = runs;
    view.tick = view.first;
    view.position = view.first;
    this.move("track");
    this.view = view;
    this.heat = null;
    this.puffs = new Puffs();
    this.hud = new Panel({ count: runs.length, view, ghost: view.ghost });
    transport(view);
    this.trackView(0);
    this.paint(performance.now());
  }
  speed() {
    const v = this.view;
    const rates = [0.25, 0.5, 1, 1.5, 2];
    v.speed = rates[(rates.indexOf(v.speed) + 1) % rates.length];
    $("#rate").textContent = v.speed + "×";
  }
  returnView() {
    const v = this.view;
    if (!v) return;
    this.view = null;
    if (v.resume === "results") this.results();
    else this.home();
    if (v.returnTo === "hangar") this.modal("hangar");
    if (v.returnTo === "arrival") {
      this.mode = "arrival";
      menus.arrival(this.incoming);
    }
  }
  togglePlayback() {
    const v = this.view;
    if (!v) return;
    if (v.tick >= v.last && v.paused) this.seek(v.first);
    v.paused = !v.paused;
    $("#playback").innerHTML = icon(v.paused ? "Play" : "Pause");
    $("#playback").setAttribute(
      "aria-label",
      v.paused ? "Play replay" : "Pause replay",
    );
    this.touch();
  }
  seek(f) {
    const v = this.view;
    if (!v) return;
    v.tick = v.position = Math.max(v.first, Math.min(v.last, f));
    this.puffs = new Puffs();
    this.trackView(0);
    this.paint(performance.now());
  }
  trackView(elapsed) {
    const v = this.view;
    if (!v.paused) {
      v.position += (Math.min(elapsed, 120) * v.speed * HZ) / 1000;
      const next = Math.min(v.last, Math.floor(v.position));
      if (!v.parade)
        for (const [i, run] of v.runs.entries()) {
          for (const pin of run.pins)
            if (pin.tick > v.tick && pin.tick <= next) {
              this.puffs.fire(next / HZ, v.pilot || i, pin);
              this.sound.cue("gate", i, pin);
            }
        }
      v.tick = next;
      if (v.tick === v.last) {
        if (v.automatic) return this.home();
        if (v.loop && v.position > v.last + 10) {
          v.tick = v.position = v.first;
          this.puffs = new Puffs();
        } else if (!v.loop) this.togglePlayback();
      }
    }
    $("#scrub").value = v.tick;
    $("#scrub").setAttribute(
      "aria-valuetext",
      (v.tick / HZ).toFixed(1) + " seconds",
    );
    this.hud.draw({ pilots: v.runs, ghost: v.ghost, tick: v.tick });
    if (v.turn) {
      const first = Math.min(v.turn.actual, v.turn.target);
      const second = Math.max(v.turn.actual, v.turn.target);
      const text =
        v.tick < first
          ? Math.ceil(((first - v.tick) / 60) * 10) / 10 +
            " s to " +
            v.turn.verb.toLowerCase()
          : v.tick < second
            ? (v.turn.actual === first ? "Original" : "Trial") +
              " " +
              v.turn.verb.toLowerCase()
            : v.tick < v.turn.gate
              ? "Both inputs sent"
              : "Gate " + pad(1 + v.id) + " crossed";
      setText($("#turn-event"), text);
      $("#needle").style.left =
        ((v.tick - v.first) / (v.last - v.first)) * 100 + "%";
    }
  }
  paint(t) {
    if (this.screen === "home") {
      if (
        t - this.lastPaint < (prefs.calm || this.dialog.open ? Infinity : 32) &&
        this.lastPaint !== -Infinity
      )
        return;
      this.stage.cover(t / 1000, prefs);
    } else if (this.screen === "results") {
      if (this.lastPaint !== -Infinity) return;
      const { w, h, ctx, sky } = this.stage;
      sky.paint(ctx, w, h, 27, this.result?.practice ? 0 : 2, false, 0, false);
    } else if (this.view) {
      const v = this.view;
      if (this.lastPaint !== -Infinity && this.renderedTick === v.tick) return;
      this.renderedTick = v.tick;
      this.stage.race(
        {
          pilots: v.runs,
          ghost: v.ghost,
          tick: v.tick,
          puffs: this.puffs,
          showcase: v.parade,
          spot: v.pilot || 0,
        },
        v.tick / HZ,
        prefs,
      );
    } else if (this.heat) {
      if (
        this.lastPaint !== -Infinity &&
        this.renderedTick === this.heat.tick &&
        this.renderedEdits === this.heat.corrections
      )
        return;
      this.renderedTick = this.heat.tick;
      this.renderedEdits = this.heat.corrections;
      const config = this.practice ? { ...prefs, guide: true } : prefs;
      this.stage.race(
        {
          pilots: this.heat.pilots,
          tick: this.heat.tick,
          puffs: this.puffs,
          ghost: this.ghost,
        },
        (this.freeze?.pausedAt ?? t) / 1000,
        config,
      );
    }
    this.lastPaint = t;
  }
  frame = (time) => {
    const t = Math.max(time, this.lastNow);
    if (!document.hidden) {
      this.input.poll(t);
      if (this.live) this.advance(t);
      else if (this.view) this.trackView(Math.max(0, t - this.lastNow));
      // Finishing or returning from a replay resets the idle timer during the frame.
      const ms = Math.max(0, t - this.interacted);
      if (prefs.booth) {
        if (this.screen === "results" && !this.dialog.open) {
          const rest = 20 - Math.floor(ms / 1000);
          setText($("#booth-timer"), "Home in " + Math.max(0, rest) + "s");
          if (rest <= 0) this.home();
        }
        if (
          (this.dialog.open || this.view?.paused || this.view?.loop) &&
          ms > 60000
        )
          this.home();
        if (
          this.screen === "home" &&
          !this.dialog.open &&
          t - this.interacted > 24000
        )
          this.formation(true);
      }
      if (!this.freeze || this.lastPaint === -Infinity) this.paint(t);
    }
    this.lastNow = t;
    requestAnimationFrame(this.frame);
  };
}
async function openDeck() {
  fillIcons();
  await planes();
  $("#loading").hidden = true;
  $("#home").hidden = false;
  await document.fonts.ready;
  new Arcade();
  document.body.dataset.ready = "yes";
}
openDeck().catch((err) => {
  console.error(err);
  $("#loading").hidden = false;
  $("#home").hidden = true;
  $("#loading span").textContent =
    "The flight deck could not open. Reload this page to try again.";
});
