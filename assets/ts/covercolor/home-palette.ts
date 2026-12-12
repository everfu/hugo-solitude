import { lifecycle } from "../core/lifecycle";
import { extractCoverColor } from "./sample";
import { createPaletteReader } from "./palette";
import { cacheColor, coverCacheKey, getCachedColor } from "./shared";

export const initHomePalette = (flow: HTMLElement, banners: HTMLAnchorElement[]) => {
  const read = createPaletteReader(flow, "--efu-main");
  const signal = lifecycle.signal;
  const sources = banners.map(banner => {
    const color = banner.dataset.color?.trim();
    return color && CSS.supports("color", color) ? color : "";
  });
  let active = 0;

  const palettes = sources.map(read);
  const paint = (element: HTMLElement, palette: ReturnType<typeof read>) => {
    if (!palette) return;
    element.style.setProperty("--home-surface", palette.surface);
    element.dataset.homeInk = palette.whiteInk ? "white" : "black";
  };
  const selectPalette = (index: number) => {
    active = index;
    paint(flow, palettes[index] ?? read(""));
  };
  const update = (index: number) => {
    palettes[index] = read(sources[index]);
    paint(banners[index], palettes[index]);
    if (index === active) paint(flow, palettes[index]);
  };

  palettes.forEach((palette, index) => paint(banners[index], palette));
  selectPalette(0);
  lifecycle.listen(document, "solitude:themeChange", () => {
    banners.forEach((_, index) => update(index));
    if (!banners.length) selectPalette(0);
  });

  const sample = (cover: HTMLImageElement, index: number) => {
    const src = cover.currentSrc || cover.src;
    const key = coverCacheKey("local", src);
    const apply = (color: string) => {
      sources[index] = color;
      update(index);
    };
    const cached = getCachedColor(key);
    if (cached) return apply(cached);
    const accept = (image: HTMLImageElement) => {
      if (signal.aborted) return;
      const color = extractCoverColor(image);
      if (color) {
        cacheColor(key, color);
        apply(color);
      }
    };
    if (new URL(src, document.baseURI).origin === location.origin) {
      accept(cover);
    } else {
      const image = new Image();
      image.crossOrigin = "anonymous";
      lifecycle.listen(image, "load", () => accept(image), { once: true });
      image.src = src;
    }
  };
  banners.forEach((banner, index) => {
    if (sources[index]) return;
    const cover = banner.querySelector<HTMLImageElement>(".home-center-cover-img");
    if (!cover) return;
    if (cover.complete && cover.naturalWidth) sample(cover, index);
    else lifecycle.listen(cover, "load", () => sample(cover, index), { once: true });
  });
  return selectPalette;
};
