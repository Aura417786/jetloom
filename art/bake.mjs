import { paint, png } from "./raster.mjs";
import { fuselage } from "./mesh.mjs";
import fs from "node:fs";
const preview = process.argv.includes("--preview");
const out = preview ? ".scratch" : "art/baked";
fs.mkdirSync(out, { recursive: true });
function render(id, cfg, hot = false) {
  const triangles = fuselage(hot);
  const { img, project, bounds } = paint(triangles, cfg);
  const offset = project([0, 0, 0]);
  const exhaust = [-1, 1].map((z) => project([-4.14, 0.025, 0.992 * z]));
  const wing = [-1, 1].map((z) => project([-3.29, 0.65, 4.77 * z]));
  const nose = project([4.6, -0.01, 0]);
  const { w, h } = cfg;
  const file = out + "/" + id + ".png";
  const encoded = png(w, h, img);
  fs.writeFileSync(file, encoded);
  console.log(id, bounds, "kB", Math.round(encoded.length / 1024));
  if (
    !preview &&
    (bounds[0] < 2 || bounds[1] < 2 || bounds[2] > w - 2 || bounds[3] > h - 2)
  )
    throw Error("Clipped " + id);
  return { w, h, offset, exhaust, wing, nose };
}
const hero = {
  w: preview ? 990 : 1792,
  h: preview ? 710 : 1280,
  span: 10.85,
  center: [-0.2, -0.1, 0],
  yaw: 30,
  elevation: 18,
  rotation: -22,
  roll: 10,
  pitch: 7,
  perspective: 14,
  outline: 1.5,
  samples: 2,
};
const out1 = render("hero", hero);
if (preview) {
  console.log(out1);
  render("bank", {
    ...hero,
    yaw: 49,
    span: 11.2,
    elevation: 9,
    roll: 13,
    rotation: -21,
  });
  render("flat", {
    ...hero,
    yaw: -2,
    span: 10.5,
    elevation: 14,
    roll: 10,
    rotation: -5,
    pitch: 0,
  });
} else {
  const manifest = { hero: out1 };
  for (const color of ["blue", "hot"]) {
    manifest[color] = [];
    for (let i = 0; i < 9; i++) {
      const frame = render(
        color + i,
        {
          w: 272,
          h: 162,
          span: 10.05,
          center: [0.12, 0, 0],
          yaw: -8,
          elevation: 11,
          rotation: 0,
          roll: -28 + 6 * i,
          pitch: 0,
          perspective: 45,
          outline: 1.2,
          samples: 3,
        },
        color === "hot",
      );
      manifest[color].push(frame);
    }
  }
  fs.writeFileSync(
    out + "/positions.json",
    JSON.stringify(manifest, null, 2) + "\n",
  );
}
