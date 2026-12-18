import { fmt, pad, icon, $, toast } from "./kit.mjs";
import { splitScores, HZ, TOTAL } from "./flight.mjs";
import { qr, challenge, downloadCard, ribbon } from "./ticket.mjs";
import { skies } from "./sky.mjs";
import { SHORT } from "./hud.mjs";
export function action(key, iconName, text, kind = "") {
  return `<button type="button" class="act ${kind}" data-action="${key}">${icon(iconName)}<span>${text}</span></button>`;
}
export function lead(key, iconName, text) {
  return `<button type="button" class="go primary" data-action="${key}">${icon(iconName)}<span>${text}</span></button>`;
}
export const flightID = (s) => "Flight " + String(s).padStart(3, "0");
export const turnText = (tip) =>
  (tip.index % 2 ? "Release" : "Press") +
  " " +
  Math.round((Math.abs(tip.by) * 1000) / HZ) +
  " ms " +
  (tip.by < 0 ? "earlier" : "later");
const tally = (run, slot, limit) => `<div class="tally s-${slot}">
 <div class="points"><b>P${slot + 1}</b><strong>${fmt(run.points)}</strong><small>PTS</small></div>
 <div class="capt"><span><b>${run.hits}/${limit === TOTAL ? 27 : 9}</b> gates</span><span><b>${run.chips}</b> gold</span><span><b>${run.centers}</b> centers</span><span><b>${run.longest}</b> streak</span></div></div>`;
export function verdict(d) {
  const { duo, runs, practice, ghost, record, valid } = d;
  const [a, b] = runs;
  if (practice) return valid ? "Lesson complete" : "Try a climb";
  if (!valid) return "Empty sky";
  if (duo)
    return a.points === b.points
      ? "Dead heat"
      : (a.points > b.points ? "P1" : "P2") + " takes it";
  if (record) return "New best";
  if (ghost && a.points !== ghost.points)
    return a.points > ghost.points ? "Rival beaten" : "Chase again";
  if (ghost) return "Dead heat";
  return "Touchdown";
}
function details(d) {
  const { practice, valid, duo, runs, ghost, ranked, seats, record } = d;
  if (!valid) return "Hold a climb control to enter the flight board.";
  if (practice) return "Fly a full race to join the formation.";
  const result = [];
  if (duo) {
    const delta = Math.abs(runs[0].points - runs[1].points);
    if (delta) result.push(fmt(delta) + " points apart");
  } else if (ghost) {
    const delta = runs[0].points - ghost.points;
    result.push(
      (delta > 0 ? "+" : delta < 0 ? "−" : "") +
        fmt(Math.abs(delta)) +
        " vs " +
        d.rivalName,
    );
  }
  if (ranked) {
    const recent = seats
      .filter(Boolean)
      .map((s) => String(s.serial).padStart(3, "0"));
    result.push(
      (duo && record ? "Record set  •  " : "") +
        (recent.length > 1 ? "Flights " : "Flight ") +
        recent.join(" + ") +
        " in formation",
    );
  } else result.push("Practice only • Pause or timing gap");
  return result.join("   /   ");
}
function chart(d) {
  const legs = d.practice ? [0] : [0, 1, 2];
  const totals = d.runs.map((r) => splitScores(r.pins));
  const parts = legs
    .map(
      (j) =>
        `<div><span>${skies[j].name}</span>${totals.map((s, k) => `<b class="s-${k}">${fmt(s[j])}</b>`).join("")}</div>`,
    )
    .join("");
  return `<div class="plot"><canvas id="ribbon" width="970" height="142" role="img" aria-label="Flight paths through each leg. Diamonds mark gold, crosses mark missed gates."></canvas><div class="splits">${parts}</div></div>`;
}
function advisory(d) {
  const tip = d.tips[d.focus];
  const p = d.duo ? "P" + (d.focus + 1) + "  •  " : "";
  const text = tip
    ? "Gate " + pad(tip.id + 1) + "   /   +" + tip.award + " here"
    : "Best moment";
  return `<button class="coach" data-action="clip">
  <i>${icon(tip ? "Wind" : "Star")}</i><span><small>${p}${text}</small><b>${tip ? turnText(tip) : "Watch in slow motion"}</b></span>${icon("Play")}</button>`;
}
function ticket(d) {
  const { duo, focus, practice, valid, runs, ranked } = d;
  const run = runs[focus];
  if (practice || !valid) {
    const words = practice
      ? [
          "Aim with the dot",
          "Release early. Your jet keeps climbing for a moment as it slows.",
          "Take the gold diamond instead of a ring to earn 80 more points.",
        ]
      : [
          "Give it a try",
          "Hold Space or touch the lower control to climb. Let go to dive.",
          "You can miss a gate and still finish the race.",
        ];
    return `<aside class="ticket learn-ticket">${icon("BookOpen")}<h3>${words[0]}</h3><p>${words[1]}</p><p>${words[2]}</p>${action("learn", "ArrowUpRight", "Flight school")}</aside>`;
  }
  const tabs = duo
    ? `<div class="tc-tabs">${runs.map((r, j) => `<button aria-pressed="${focus === j}" data-action="pilot-${j}" ${r.presses.length ? "" : "disabled"}>P${j + 1}</button>`).join("")}</div>`
    : "";
  return `<aside class="ticket">
  ${tabs}<h3>${duo ? "P" + (focus + 1) + " • " : ""}Beat my line</h3>
  <p>${ranked ? "Scan to race" : "Practice run"} · ${fmt(run.points)} pts</p>
  <canvas id="stamp"></canvas>
  <div class="ticket-actions">${action("copy", "Copy", "Copy link")}${action("card", "Download", "Save pass")}</div>
  <small>Only your button timing travels.</small>
 </aside>`;
}
export function showDebrief(d) {
  const title = verdict(d);
  const desc = details(d);
  const el = $("#results");
  const limit = d.practice ? SHORT : TOTAL;
  el.innerHTML = `<div class="resultbox">
  <div class="data-block">
   <div class="kickers"><span class="eyeline"><i class="slashes"></i>${d.practice ? "Flight school" : "Breakwater Cup"}</span><span id="booth-timer"></span></div>
   <h2>${title}</h2>
   <div class="ruling">${desc}</div>
   <div class="tallies" data-two="${d.duo}">${d.runs.map((r, i) => tally(r, i, limit)).join("")}</div>
   ${chart(d)}
   ${d.valid ? advisory(d) : ""}
  </div>
  ${ticket(d)}
  <div class="after-actions">
    ${lead("again", d.practice ? "Play" : "RotateCcw", d.practice ? "Fly solo" : "Fly again")}
    ${action("watch", "Eye", "Replay")}
    ${action("hangar", "Waypoints", "Formation")}
    ${action("home", "Home", "Home")}
  </div>
 </div>`;
  ribbon($("#ribbon").getContext("2d"), d.runs, 970, 142, limit);
  const card = $("#stamp");
  if (card) {
    const link = challenge(d.runs[d.focus]);
    qr(card, link);
    if (link.startsWith("#"))
      $("p", card.parentElement).textContent = "Share flight code offline";
    if (/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(link))
      $("p", card.parentElement).textContent =
        "This device only · " + fmt(d.runs[d.focus].points) + " pts";
  }
  $("#notes").textContent = [
    title,
    ...d.runs.map((r, i) => "Pilot " + (i + 1) + " scored " + r.points + "."),
    desc,
  ].join(" ");
}
export function ticketDownload(d) {
  const r = d.runs[d.focus];
  downloadCard(r, d.focus, challenge(r));
}
export async function copyTicket(d) {
  const link = challenge(d.runs[d.focus]);
  try {
    await navigator.clipboard.writeText(link);
    toast(
      link.startsWith("#")
        ? "Flight code copied. Paste it under Rival."
        : "Challenge link copied.",
    );
    return true;
  } catch {
    return false;
  }
}
