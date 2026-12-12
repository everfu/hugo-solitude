import { Solitude } from "../core/api";
import { lifecycle } from "../core/lifecycle";
import { createPaletteReader, rgbToHex } from "./palette";
import { asColor, cacheColor, coverCacheKey, getCachedColor, setMainColor, type CoverColorReader } from "./shared";

const initPostPalette = () => {
  const body = document.body;
  const read = createPaletteReader(body, "--efu-theme");
  let source = "";
  const paint = () => {
    const palette = read(source);
    if (!palette) return;
    body.style.setProperty("--post-surface", palette.surface);
    body.style.setProperty("--post-ink", palette.whiteInk ? "#fff" : "#17191c");
    body.style.setProperty("--post-shade", palette.whiteInk ? "#000" : "#fff");
    body.style.setProperty("--post-accent-text", palette.accentText);
    setMainColor(palette.surface);
  };
  lifecycle.listen(document, "solitude:themeChange", paint);
  lifecycle.add(() => {
    for (const property of ["--post-surface", "--post-ink", "--post-shade", "--post-accent-text"]) {
      body.style.removeProperty(property);
    }
    setMainColor();
  });
  return (color: string) => {
    source = color;
    paint();
  };
};

// Preserve the existing accent treatment on other pages with a custom color.
const setPageColor = (color: string) => {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return setMainColor();
  const rgb = color.slice(1).match(/../g)!.map(channel => parseInt(channel, 16));
  const [r, g, b] = rgb;
  const dark = Math.round((r * 299 + g * 587 + b * 114) / 1000) < 125;
  setMainColor(dark ? rgbToHex(rgb.map(channel => Math.min(255, channel + 50))) : color);
};

export const initCoverColors = (reader?: CoverColorReader) => {
  const signal = lifecycle.signal;
  const page = Solitude.page;
  const mode = Solitude.config.covercolor.mode;
  const cover = document.querySelector<HTMLImageElement>("#post-cover");
  const configured = reader && typeof page.color === "string" ? page.color.trim() : "";
  const explicitColor = asColor(configured);
  const setColor = page.is_post ? initPostPalette() : setPageColor;
  const sourceFor = (music: boolean) => {
    if (music) {
      const background = document.querySelector<HTMLElement>("#nav-music .aplayer-pic")?.style.backgroundImage || "";
      return /url\(["']?([^"')]+)["']?\)/.exec(background)?.[1] || "";
    }
    if (configured && !explicitColor) {
      try {
        return new URL(configured, document.baseURI).href;
      } catch {
        return "";
      }
    }
    return cover?.currentSrc || cover?.src || "";
  };

  const update = async (music = false) => {
    if (!reader || signal.aborted) return;
    if (!music && explicitColor) return setColor(explicitColor);
    const source = sourceFor(music);
    if (!source) return;
    // Music uses the existing album-color cache and never changes the page palette.
    const key = music ? source : coverCacheKey(mode, source);
    let color = asColor(getCachedColor(key));
    if (!color) {
      try {
        color = asColor(await reader(source, music, signal));
        if (color) cacheColor(key, color);
      } catch {
        // A blocked image or unavailable provider leaves the site theme usable.
      }
    }
    if (signal.aborted || source !== sourceFor(music)) return;
    if (music) {
      if (color) document.getElementById("nav-music")?.style.setProperty("--efu-music", color);
    } else {
      setColor(color);
    }
  };

  if (page.is_post || reader) setColor(explicitColor);
  if (reader && !explicitColor) {
    if (cover && !configured) {
      // A picture element can load a different cover after crossing a breakpoint.
      lifecycle.listen(cover, "load", () => update());
      lifecycle.listen(cover, "error", () => setColor(""));
      if (cover.complete && cover.naturalWidth) void update();
    } else if (configured) {
      void update();
    }
  }
  return update;
};
