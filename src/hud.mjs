import { GATES, TOTAL } from "./flight.mjs";
import { phase, fmtTime } from "./stage.mjs";
import { skies } from "./sky.mjs";
import { icon, $, all, fmt } from "./kit.mjs";
export const SHORT = GATES[8].at + 27;
export function setText(el, newText) {
  if (el.textContent !== String(newText)) el.textContent = newText;
}
function seat(name, id) {
  return `<div class="seat s-${id}"><div class="sa"><b>${name}</b><strong>0</strong></div><div class="sb"><span class="rowmarks">${"<i></i>".repeat(9)}</span><span class="streak"></span></div></div>`;
}
function zone(id) {
  const b = id === 0 ? "Space" : "Enter";
  return `<button type="button" class="pad s-${id}" aria-describedby="control-help" aria-pressed="false" data-seat="${id}"><b>P${id + 1}</b><span class="fly-in">${icon("ArrowUpRight")}<span>Hold to climb</span></span><span class="fly-out">${icon("ArrowUp")}<span>Climbing</span></span><kbd>${b}</kbd></button>`;
}
function gauge(view, label) {
  if (view)
    return `<div class="seat s-view"><div class="sa"><b>${icon("Eye")} Replay</b></div><div class="sb"><span>${label}</span></div></div>`;
  return `<div class="seat s-view"><div class="sa"><b>${icon("Flag")} Free sky</b></div><div class="sb"><span>Beat your line</span></div></div>`;
}
function showPins(el, run, tick, leg) {
  const pins = run.pins;
  for (let i = 0; i < 9; i++) {
    const mark = pins[i + leg * 9];
    const type = mark && mark.tick <= tick ? mark.type : "wait";
    const m = el.marks[i];
    if (m.dataset.gate !== type) m.dataset.gate = type;
  }
  let at = pins.length - 1;
  while (at >= 0 && pins[at].tick > tick) at--;
  const pin = pins[at];
  setText(el.total, fmt(pin?.points || 0));
  const chain = pin?.chain || 0;
  setText(el.combo, chain ? "×" + chain : "—");
}
export class Panel {
  constructor({ count = 1, ghost, practice = false, view = null, pads = [] }) {
    this.practice = practice;
    this.view = view;
    const duo = count === 2;
    const busy = view?.parade;
    const last = busy
      ? gauge(true, view.real ? "Local pilots" : "Pace pilots")
      : duo
        ? seat("P2", 1)
        : ghost
          ? seat(ghost.tag || "PACE", "ghost")
          : gauge(view, view?.headline);
    const first = busy
      ? `<div class="seat s-0"><div class="sa"><b>${icon("Waypoints")} ${count} jets</b></div><div class="sb">Formation</div></div>`
      : view?.pilot === 1
        ? seat("P2", 1)
        : seat("P1", 0);
    this.dash = $("#dash");
    this.dash.innerHTML =
      first +
      `<div class="clockbox"><div class="clock"><span>36.0</span><i>s</i></div><b></b></div>` +
      last;
    this.clk = $(".clock span");
    this.word = $(".clockbox b");
    this.strip = all(".seat").map((el) => ({
      total: $("strong", el),
      marks: all(".rowmarks i", el),
      combo: $(".streak", el),
    }));
    $("#taps").hidden = !!view;
    $("#taps").innerHTML = view
      ? ""
      : (practice ? '<span id="trainer"></span>' : "") +
        zone(0) +
        (duo ? zone(1) : "");
    this.zones = all(".pad");
    for (let slot = 0; slot < this.zones.length; slot++)
      if (pads[slot])
        $("kbd", this.zones[slot]).textContent = "Pad " + (slot + 1) + " A";
    this.trainer = $("#trainer");
    $("#viewbar").hidden = !view;
    $("#break").hidden = !!view;
    $("#track").dataset.seats = duo ? "2" : "1";
    this.call = $("#call");
    this.call.hidden = true;
    this.lastCue = "";
    this.leg = -1;
    this.updateLeg(0);
  }
  setHeld(slot, down) {
    this.zones[slot]?.setAttribute("aria-pressed", down ? "true" : "false");
  }
  updateLeg(id) {
    if (this.leg === id) return;
    this.leg = id;
    setText(
      this.word,
      this.practice ? "Lesson • 0.65×" : id + 1 + " / 3  " + skies[id].name,
    );
    if (!this.view && !this.practice)
      $("#notes").textContent = skies[id].name + ", leg " + (id + 1) + " of 3.";
  }
  announce(flag, heading, explain) {
    const key = String(heading) + explain;
    if (this.lastCue === key) return;
    this.lastCue = key;
    this.call.hidden = !heading;
    if (!heading) {
      this.call.replaceChildren();
      return;
    }
    this.call.innerHTML = `<div class="callout"><small>${flag}</small><b>${heading}</b><span>${explain}</span></div>`;
  }
  draw({ tick, pilots, ghost }, remain = 0) {
    const leg = phase(tick);
    this.updateLeg(leg);
    const duration = this.practice ? SHORT : TOTAL;
    setText(this.clk, fmtTime(TOTAL - duration + Math.min(tick, duration)));
    if (!this.view?.parade) {
      showPins(this.strip[0], pilots[0], tick, leg);
      const rival = pilots[1] || ghost;
      if (rival) showPins(this.strip[1], rival, tick, leg);
    }
    if (remain > 0) {
      const two = pilots.length > 1;
      this.announce(
        two
          ? "Side by side"
          : this.practice
            ? "Flight school"
            : ghost
              ? "Race the dotted trail"
              : "Take the lead",
        remain,
        two
          ? "P1 space  •  P2 enter"
          : this.practice
            ? "Follow the dashed guide"
            : "Aim the nose dot at the ring",
      );
    } else if (!this.view && tick < 25) this.announce("", "Fly!", "");
    else this.announce("", "", "");
    if (this.trainer) {
      const id = pilots[0].pins.filter((p) => p.tick <= tick).length;
      const message = [
        "Gently tap to stay level.",
        "Climb just before the ring.",
        "Gold is optional. Pick one.",
        "Aim the nose dot at the dashes.",
        "Release a little early to dive.",
        "A miss only resets the streak.",
        "Hold to climb back up.",
        "The middle third earns +50.",
        "Last gate. Try for gold!",
        "Training complete.",
      ][Math.min(9, id)];
      setText(this.trainer, message);
    }
  }
}
export function transport(view) {
  const el = $("#viewbar");
  const mark = (f) => ((f - view.first) / (view.last - view.first)) * 100 + "%";
  const t = view.turn;
  const notation = t
    ? '<div class="turn-guide"><span id="turn-event"></span><div class="turn-track"><i class="turn-real ' +
      (view.pilot ? "is-two" : "") +
      '" style="left:' +
      mark(t.actual) +
      '">P' +
      (view.pilot + 1) +
      '</i><i class="turn-alt" style="left:' +
      mark(t.target) +
      '">Try</i><i class="turn-gate" style="left:' +
      mark(t.gate) +
      '">Gate</i><i id="needle"></i></div></div>'
    : "";
  el.innerHTML = `
 ${notation}<div class="viewnote"><b>${view.headline}</b><span>${view.hint}</span></div>
 <div class="transport">
  <button class="icon soft" id="playback" aria-label="Pause replay">${icon("Pause")}</button>
  <input id="scrub" type="range" step="1" min="${view.first}" max="${view.last}" value="${view.first}" aria-label="Replay position">
  <button id="rate" class="soft">${view.speed}×</button>
  <button id="leave" class="soft">${icon("ArrowLeft")}${view.back || "Back"}</button>
 </div>`;
}
