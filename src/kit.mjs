import {
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Flag,
  ChevronRight,
  ChevronLeft,
  Play,
  Maximize,
  Minimize,
  Volume2,
  VolumeX,
  Settings2,
  Pause,
  X,
  Waypoints,
  BookOpen,
  Swords,
  Check,
  Home,
  RotateCcw,
  Share2,
  Download,
  Copy,
  SlidersHorizontal,
  Monitor,
  Gamepad2,
  Keyboard,
  Trophy,
  Timer,
  Eye,
  Watch,
  Trash2,
  Circle,
  Diamond,
  Award,
  Gauge,
  TriangleAlert,
  FastForward,
  HelpCircle,
  History,
  Wind,
  Sparkles,
  Star,
  Clock,
  MousePointer2,
  Sun,
  Cloud,
  Orbit,
  CheckCheck,
  Undo2,
} from "lucide";
const stuff = {
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Flag,
  ChevronRight,
  ChevronLeft,
  Play,
  Maximize,
  Minimize,
  Volume2,
  VolumeX,
  Settings2,
  Pause,
  X,
  Waypoints,
  BookOpen,
  Swords,
  Check,
  Home,
  RotateCcw,
  Share2,
  Download,
  Copy,
  SlidersHorizontal,
  Monitor,
  Gamepad2,
  Keyboard,
  Trophy,
  Timer,
  Eye,
  Watch,
  Trash2,
  Circle,
  Diamond,
  Award,
  Gauge,
  TriangleAlert,
  FastForward,
  HelpCircle,
  History,
  Wind,
  Sparkles,
  Star,
  Clock,
  MousePointer2,
  Sun,
  Cloud,
  Orbit,
  CheckCheck,
  Undo2,
};
export function icon(id) {
  const a = stuff[id];
  if (!a) throw Error("Missing image " + id);
  return (
    '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    a
      .map(
        ([type, attrs]) =>
          "<" +
          type +
          " " +
          Object.entries(attrs)
            .map(([n, v]) => n + '="' + v + '"')
            .join(" ") +
          "/>",
      )
      .join("") +
    "</svg>"
  );
}
/**
 * @param {string} s
 * @param {ParentNode} [r]
 */
export const $ = (s, r = document) => r.querySelector(s);
/**
 * @param {string} s
 * @param {ParentNode} [r]
 */
export const all = (s, r = document) => [...r.querySelectorAll(s)];
export const fmt = (n) => Number(n).toLocaleString("en-US");
export const pad = (n) => String(n).padStart(2, "0");
export function fillIcons(root = document) {
  for (const el of all("[data-icon]", root))
    el.outerHTML = icon(el.dataset.icon);
}
export function save(data, name) {
  const a = document.createElement("a");
  const u = URL.createObjectURL(data);
  a.href = u;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 30000);
}
let cancel;
export function toast(msg) {
  clearTimeout(cancel);
  $("#toast").textContent = msg;
  cancel = setTimeout(() => ($("#toast").textContent = ""), 2600);
}
