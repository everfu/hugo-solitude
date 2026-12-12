import { Solitude } from "../core/api";
import { lifecycle } from "../core/lifecycle";
import { createPaletteReader, rgbToHex } from "./palette";
import { asColor, cacheColor, coverCacheKey, getCachedColor, setMainColor, type CoverColorReader } from "./shared";

const initPostPalette = () => {
  const body = document.body;
  const read = createPaletteReader(body, "--efu-theme");
  let source = body.style.getPropertyValue("--post-surface");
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
  const configured = reader && typeof page.color === "string" ? page.color.trim() : "";
  const explicitColor = asColor(configured);
  const cover = configured ? null : document.querySelector<HTMLImageElement>("#post-cover");
  // PJAX disposes listeners while the outgoing header is still visible.
  // Keep its palette until the incoming page can apply its own.
  if (!page.is_post) {
    for (const property of ["--post-surface", "--post-ink", "--post-shade", "--post-accent-text"]) {
      document.body.style.removeProperty(property);
    }
  }
  const setColor = page.is_post ? initPostPalette() : setPageColor;
  const sourceFor = (music: boolean) => {
    if (music) {
      const background = document.querySelector<HTMLElement>("#nav-music .aplayer-pic")?.style.backgroundImage || "";
      return /url\(["']?([^"')]+)["']?\)/.exec(background)?.[1] || "";
    }
    let source = configured;
    if (!source) {
      if (!cover || cover.currentSrc) return cover?.currentSrc || "";
      // The header's picture has a single mobile candidate. Use its cache
      // entry even before the browser exposes currentSrc.
      const mobile = cover.parentElement?.querySelector<HTMLSourceElement>("source[media]");
      source = mobile && matchMedia(mobile.media).matches ? mobile.srcset : cover.src;
    }
    try {
      return new URL(source, document.baseURI).href;
    } catch {
      return "";
    }
  };

  const update = async (music = false) => {
    if (!reader || signal.aborted) return;
    if (!music && explicitColor) return setColor(explicitColor);
    const source = sourceFor(music);
    if (!source) {
      if (!music) setColor("");
      return;
    }
    if (!music && cover && cover.complete && !cover.naturalWidth) {
      return setColor("");
    }
    // Music uses the existing album-color cache and never changes the page palette.
    const key = music ? source : coverCacheKey(mode, source);
    let color = asColor(getCachedColor(key));
    if (!color) {
      // Use a cached color immediately, but only sample a loaded cover.
      if (!music && cover && !cover.complete) return;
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

  if (!reader || explicitColor || (!cover && !configured)) {
    setColor(explicitColor);
  } else {
    if (cover) {
      // A picture element can load a different cover after crossing a breakpoint.
      lifecycle.listen(cover, "load", () => update());
      lifecycle.listen(cover, "error", () => setColor(""));
    }
    void update();
  }
  return update;
};
