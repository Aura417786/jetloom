import positions from "../art/baked/positions.json" with { type: "json" };
import top from "../art/baked/hero.png";
import blue0 from "../art/baked/blue0.png";
import blue1 from "../art/baked/blue1.png";
import blue2 from "../art/baked/blue2.png";
import blue3 from "../art/baked/blue3.png";
import blue4 from "../art/baked/blue4.png";
import blue5 from "../art/baked/blue5.png";
import blue6 from "../art/baked/blue6.png";
import blue7 from "../art/baked/blue7.png";
import blue8 from "../art/baked/blue8.png";
import hot0 from "../art/baked/hot0.png";
import hot1 from "../art/baked/hot1.png";
import hot2 from "../art/baked/hot2.png";
import hot3 from "../art/baked/hot3.png";
import hot4 from "../art/baked/hot4.png";
import hot5 from "../art/baked/hot5.png";
import hot6 from "../art/baked/hot6.png";
import hot7 from "../art/baked/hot7.png";
import hot8 from "../art/baked/hot8.png";
const sources = {
  hero: [top],
  blue: [blue0, blue1, blue2, blue3, blue4, blue5, blue6, blue7, blue8],
  hot: [hot0, hot1, hot2, hot3, hot4, hot5, hot6, hot7, hot8],
};
export const jets = { blue: [], hot: [] };
export async function planes() {
  await Promise.all(
    Object.entries(sources).flatMap(([key, images]) =>
      images.map(async (src, i) => {
        const image = new Image();
        if (typeof src !== "string" || !src.startsWith("data:image/png"))
          throw Error("Invalid aircraft asset");
        image.src = src;
        await image.decode();
        if (key === "hero") jets.hero = { image, ...positions.hero };
        else jets[key][i] = { image, ...positions[key][i] };
      }),
    ),
  );
}
