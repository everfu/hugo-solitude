import { rgbToHex } from "./palette";

type ColorGroup = { red: number; green: number; blue: number; count: number; score: number };

export const extractCoverColor = (image: HTMLImageElement): string | null => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;

  let pixels: Uint8ClampedArray;
  try {
    context.imageSmoothingEnabled = false;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  } catch {
    // Remote covers may be displayable without allowing canvas reads.
    return null;
  }

  const groups = new Map<number, ColorGroup>();
  let dominant: ColorGroup | undefined;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const red = pixels[i];
    const green = pixels[i + 1];
    const blue = pixels[i + 2];
    const key = ((red >> 5) << 6) | ((green >> 5) << 3) | (blue >> 5);
    let group = groups.get(key);
    if (!group) {
      group = { red: 0, green: 0, blue: 0, count: 0, score: 0 };
      groups.set(key, group);
    }
    group.red += red;
    group.green += green;
    group.blue += blue;
    group.count++;
    // Prefer colorful regions among similarly common shades, retaining neutral covers.
    group.score += 1 + (Math.max(red, green, blue) - Math.min(red, green, blue)) / 255;
    if (!dominant || group.score > dominant.score) dominant = group;
  }
  if (!dominant) return null;
  const { red, green, blue, count } = dominant;
  return rgbToHex([red, green, blue].map(total => Math.round(total / count)));
};
