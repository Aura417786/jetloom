import { $, icon, fmt } from "./kit.mjs";
import { action, lead, flightID } from "./results.mjs";
export function open(title, html, focus) {
  const sheet = $("#sheet");
  $("#dialog-name").textContent = title;
  $("#inside").innerHTML = html;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  const target = focus ? $(focus, sheet) : $("#inside button");
  (target || $("#dismiss")).focus({ preventScroll: true });
}
const toggle = (name, title, subtitle, on) =>
  `<button data-pref="${name}" role="switch" aria-checked="${!!on}" class="switch"><span><b>${title}</b><small>${subtitle}</small></span><i></i></button>`;
const slider = (name, title, level) =>
  `<label class="level"><span>${title}</span><input data-pref="${name}" type="range" min="0" max="100" step="5" value="${level}"><output>${level}%</output></label>`;
export function settings(o, inBreak, inputs) {
  open(
    "Flight settings",
    `
 <div class="prefs">
 ${slider("volume", "Sound", o.volume)}
 ${toggle("music", "Music", "Play the flight rhythm underneath gate cues.", o.music)}
 ${slider("shake", "Shake", o.shake)}
 ${toggle("calm", "Reduce motion", "Still horizon, no shake, sparks or score bounce.", o.calm)}
 ${toggle("soft", "Gentle effects", "Skip expanding rings.", o.soft)}
 ${toggle("guide", "Aim guide", "Draw a line from each jet to the next blue center.", o.guide)}
 ${toggle("booth", "Event booth", "Return home after 20 idle seconds on results. Run silent replays when idle.", o.booth)}
 </div>
 <p class="fine">P1 Space or W. P2 Enter or ↑. Both pilots can hold their side of the screen. ${inputs} standard pads connected. Press A to climb, Start to pause. M toggles sound. F toggles full screen.</p>
 <div class="end">${action("done", "Check", inBreak ? "Back to pause" : "Done", "gold-action")}${action("credits", "BookOpen", "Credits")}</div>
 `,
    '[data-pref="volume"]',
  );
}
export function about() {
  open(
    "Made for a queue",
    `<p>One course. Two seats. You leave your line behind, and every four seconds the formation camera picks out another pilot.</p>
 <p>Planes, music, physics and coastal skylines are original work for this game. An AI coding assistant helped design, build and test it. The pace pilots fly a control algorithm. The formation uses your own local runs when available.</p>
 <p class="fine">Barlow Condensed, Space Grotesk and IBM Plex Mono are licensed under the SIL Open Font License. Icons from Lucide. QR Code Generator by Kazuhiko Arase.</p>
 <p><a href="./lab.html" target="_blank" rel="noopener">Open the flight recorder ↗</a> to change one input in a close duel and test both course routes.</p>
 <div class="end">${action("settings", "ArrowLeft", "Settings")}<a href="THIRD_PARTY.txt" target="_blank" rel="noopener">Licenses</a><a href="./source.zip" download>Source ZIP</a></div>`,
  );
}
export function learn() {
  open(
    "Flight school",
    `<div class="drills">
 <div><i>${icon("ArrowUpRight")}</i><span><b>Hold to climb, release to dive</b>Use Space or press the screen. Tap to level out. Switch a little early. Your jet has momentum.</span></div>
 <div><i>${icon("Circle")}</i><span><b>Slip the dot through a ring</b>Only the nose dot counts. A blue ring earns 100. The middle third adds 50.</span></div>
 <div><i>${icon("Diamond")}</i><span><b>Pick gold or blue</b>When they split, the smaller gold diamond earns 180. One gate, one choice.</span></div>
 <div><i>${icon("Sparkles")}</i><span><b>Keep a streak alive</b>Each previous hit adds 5, up to 45 extra per gate. A miss resets the streak. You keep flying.</span></div></div>
 <div class="end">${lead("practice", "Play", "Try 9 gates")}${action("solo", "ArrowRight", "Go race")}</div>
 <p class="fine">The lesson runs at 65% speed with an aim guide. Training flights stay off the board.</p>`,
  );
}
export function duel() {
  open(
    "Two pilots, one sky",
    `<p>Fly side by side for 36 seconds. Cross paths as often as you like. Only the gates count.</p>
 <div class="teams"><div class="s-0"><b>P1 · Blue</b><strong>Space</strong><span>or hold the left half</span></div><div class="s-1"><b>P2 · Orange</b><strong>Enter</strong><span>or hold the right half</span></div></div>
 <p class="fine">Hold to climb. Release to dive. Take either the round blue ring or its smaller gold partner. The higher score wins. Two gamepads also work.</p>
 <div class="end">${lead("start-duel", "Play", "Start duel")}${action("close", "ArrowLeft", "Back")}</div>`,
  );
}
export function pause(why) {
  open(
    "On hold",
    `<p>${why}</p><p class="fine">Continue as practice or restart for a board flight. The clock waits here.</p><div class="end">${lead("resume", "Play", "Resume")}${action("restart", "RotateCcw", "Restart")}${action("settings", "Settings2", "Settings")}${action("home", "Home", "Home")}</div>`,
  );
}
export function flightBoard(board) {
  const rows = board.wings
    .slice()
    .reverse()
    .map(
      ({ serial, run }) =>
        `<div class="log"><div><b>${flightID(serial)}</b>${board.best.serial === serial ? icon("Trophy") : ""}<small>${run.hits} gates • ${run.chips} gold</small></div><strong>${fmt(run.points)}</strong><button aria-label="Replay flight ${serial}" title="Replay" data-action="view-${serial}">${icon("Play")}</button><button aria-label="Race flight ${serial}" title="Race" data-action="race-${serial}">${icon("Flag")}</button></div>`,
    )
    .join("");
  open(
    "Flight board",
    `<p>${board.total ? fmt(board.total) + " flights on this device. " + flightID(board.best.serial) + " leads with " + fmt(board.best.run.points) + " points." : "Your first full flight will start a formation."}</p>
 <div class="end">${lead("formation", "Waypoints", board.total ? "Watch formation" : "Pace demo")}${action("solo", "Play", "Fly solo")}</div>
 <p class="fine">${board.total ? "Watch a flight or challenge its line. Only full, uninterrupted rounds with a control input enter the last nine." : "The demo uses computer pilots. Real flights replace the demo on this device."}</p>
 ${board.temporary ? '<p class="warning">History is held in this tab only. Device storage is unavailable.</p>' : ""}
 ${board.damaged ? '<p class="warning">History could not be verified. No saved run was loaded.</p>' : ""}
 <p class="fine"><a href="./lab.html" target="_blank" rel="noopener">Open the flight recorder ↗</a> and change one decision in a ten-point duel.</p>
 <div class="logs">${rows}</div>
 <p class="fine">Each flight stores a sequence of button timings locally. No names, accounts or public rankings. Stick to one tab for a shared event board.</p>
 ${board.total || board.damaged ? action("wipe", "Trash2", "Clear flight history", "subtle") : ""}`,
  );
}
export function clearHistory() {
  open(
    "Clear flight history?",
    `<p>This will remove the best and the last nine flights from this device for this game. Already shared links will still work.</p><div class="end">${action("hangar", "ArrowLeft", "Keep flights")}${action("confirm-wipe", "Trash2", "Clear flights", "danger")}</div>`,
  );
}
export function rivals(items, choice) {
  open(
    "Pick a rival",
    `<p>Fly against a dotted trail in solo races. Shared flights play back locally. They cannot add a score to this board.</p>
 <div class="rivals">${items.map((o) => `<button data-action="choose-${o.id}" aria-pressed="${o.id === choice}">${icon(o.symbol)}<span><b>${o.name}</b><small>${o.hint}</small></span><strong>${o.run ? fmt(o.run.points) : "—"}</strong>${icon(o.id === choice ? "Check" : "ChevronRight")}</button>`).join("")}</div>
 <form id="import-flight"><label for="ticket-entry">Got a challenge link or flight code?</label><div><input id="ticket-entry" maxlength="1024" autocomplete="off" spellcheck="false" placeholder="Paste flight"><button class="act" type="submit">Load</button></div><p id="import-error" role="status"></p></form>`,
    "[aria-pressed=true]",
  );
}
export function copyFail(link) {
  open(
    "Your challenge",
    `<label for="manual">Copy this link. It includes your sequence of button presses.</label><input id="manual" readonly><div class="end">${action("close", "Check", "Done")}</div>`,
  );
  $("#manual").value = link;
  $("#manual").select();
}
export function arrival(ghost) {
  open(
    "A flight to beat",
    `<p>The shared line scores <b>${fmt(ghost.points)}</b> points, with ${ghost.hits} gates and ${ghost.chips} gold. The dotted trail is your rival.</p>
 <p class="fine">Hold Space or touch to climb. Release to dive. The dot on your nose is what counts. This challenge was replayed from button timings, so anyone can create one.</p>
 <div class="end">${lead("solo", "Play", "Race it")}${action("preview-rival", "Eye", "Watch")}${action("close", "Home", "Home")}</div>`,
  );
}
