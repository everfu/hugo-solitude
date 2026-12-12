import { rgbToHex } from "./palette";
import { extractCoverColor } from "./sample";
import type { CoverColorReader } from "./shared";

export const fetchCoverColor: CoverColorReader = async (source, music, signal) => {
  const cover = document.querySelector<HTMLImageElement>("#post-cover");
  let image: HTMLImageElement;
  if (!music && cover?.complete && cover.naturalWidth && cover.currentSrc === source
      && new URL(source).origin === location.origin) {
    image = cover;
  } else {
    image = new Image();
    image.crossOrigin = "anonymous";
    image.src = source;
    await image.decode();
  }
  if (signal.aborted) return null;
  if (music) {
    const color = window.ColorThief?.getColorSync(image);
    if (color) return rgbToHex(color.array().slice(0, 3).map(channel => Math.floor(channel * 0.8)));
  }
  return extractCoverColor(image);
};
