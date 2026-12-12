import { Solitude } from "../core/api";

const STORAGE_KEY = "Solitude";

const readStore = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch (error) {
    return {};
  }
};

const writeStore = (value) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch (error) {
    // Theme colors remain usable when storage is unavailable.
  }
};

export const getCachedColor = (source) => {
  const item = readStore().postcolor?.[source];
  if (!item || (item.expiration && item.expiration <= Date.now())) return null;
  return item.value;
};

export const cacheColor = (source, color) => {
  const store = readStore();
  store.postcolor ||= {};
  store.postcolor[source] = {
    value: color,
    expiration: Date.now() + (Number(Solitude.config.covercolor.time) || 43200000),
  };
  writeStore(store);
};

export const coverCacheKey = (mode: string, source: string) => `cover:${mode}:${source}`;

export const asColor = (value: unknown) => {
  if (typeof value !== "string") return "";
  const color = value.trim();
  if (/^(?:0x)?[a-f0-9]{6}$/i.test(color)) return `#${color.replace(/^0x/i, "")}`;
  return CSS.supports("color", color) ? color : "";
};

export type CoverColorReader = (source: string, music: boolean, signal: AbortSignal) => Promise<string | null>;

const mainTokens = {
  "--efu-main": "--efu-theme",
  "--efu-main-op": "--efu-theme-op",
  "--efu-main-op-deep": "--efu-theme-op-deep",
  "--efu-main-none": "--efu-theme-none",
};

export const setMainColor = (surface?: string) => {
  const style = document.documentElement.style;
  if (surface) {
    style.setProperty("--efu-main", surface);
    style.setProperty("--efu-main-op", `${surface}23`);
    style.setProperty("--efu-main-op-deep", `${surface}dd`);
    style.setProperty("--efu-main-none", `${surface}00`);
  } else {
    for (const [property, theme] of Object.entries(mainTokens)) {
      style.setProperty(property, `var(${theme})`);
    }
  }
  Solitude.initThemeColor?.();
};
