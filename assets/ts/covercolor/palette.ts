import { lifecycle } from "../core/lifecycle";

export const rgbToHex = (rgb: number[]) =>
  "#" + rgb.map(channel => channel.toString(16).padStart(2, "0")).join("");

const linearChannels = (rgb: number[]) => rgb.map(byte => {
  const value = byte / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
});

const luminance = ([r, g, b]: number[]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// Blend towards black or white in linear light so the result reaches the target
// luminance. Round towards the endpoint to retain contrast after quantization.
const moveToLuminance = (linear: number[], target: number) => {
  const start = luminance(linear);
  const end = target > start ? 1 : 0;
  const amount = (target - start) / (end - start);
  return linear.map(channel => {
    const value = channel + (end - channel) * amount;
    const encoded = value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
    return Math.max(0, Math.min(255, end ? Math.ceil(encoded * 255) : Math.floor(encoded * 255)));
  });
};

const paletteFor = (rgb: number[], background: number[]) => {
  const source = linearChannels(rgb);
  const light = luminance(source);
  // Brighter covers can still carry white text when the color is strong
  // (e.g. orange or coral). Keep pale pastels and very bright colors light.
  const chroma = (Math.max(...rgb) - Math.min(...rgb)) / 255;
  const whiteInk = light <= 0.3 + Math.min(0.3, chroma / 2);
  const whiteLimit = 1.05 / 4.5 - 0.05;
  let surface = rgb;
  if (whiteInk && light > whiteLimit) {
    // Keep the dominant channel vivid as we darken, without clipping
    // weaker channels to zero or turning bright oranges brown.
    const excess = light - whiteLimit;
    const vivid = source.map(channel => channel - Math.min(excess, channel) * 0.75);
    surface = moveToLuminance(vivid, whiteLimit);
  }

  const base = luminance(linearChannels(background));
  const contrast = (Math.max(light, base) + 0.05) / (Math.min(light, base) + 0.05);
  let accent = rgb;
  if (contrast < 4.5) {
    const darkTarget = (base + 0.05) / 4.5 - 0.05;
    const lightTarget = (base + 0.05) * 4.5 - 0.05;
    const darken = darkTarget >= 0 && (lightTarget > 1 || light - darkTarget < lightTarget - light);
    accent = moveToLuminance(source, darken ? darkTarget : lightTarget);
  }
  return { surface: rgbToHex(surface), whiteInk, accentText: rgbToHex(accent) };
};

export const createPaletteReader = (host: HTMLElement, base: "--efu-main" | "--efu-theme") => {
  // Resolve CSS variables, named colors and alpha against the current card background.
  const probe = document.createElement("canvas");
  probe.hidden = true;
  probe.width = probe.height = 1;
  probe.style.backgroundColor = "var(--efu-card-bg)";
  // A post writes its result back to --efu-main. Resolve references to that
  // variable against the site theme to avoid feeding the result back in.
  if (base === "--efu-theme") probe.style.setProperty("--efu-main", "var(--efu-theme)");
  host.append(probe);
  lifecycle.add(() => probe.remove());
  const context = probe.getContext("2d", { willReadFrequently: true });
  return (source: string) => {
    if (!context) return;
    probe.style.color = `var(${base})`;
    if (source) probe.style.color = source;
    const style = getComputedStyle(probe);
    context.clearRect(0, 0, 1, 1);
    const composite = (color: string) => {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3));
    };
    const background = composite(style.backgroundColor);
    return paletteFor(composite(style.color), background);
  };
};
