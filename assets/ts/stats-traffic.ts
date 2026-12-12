import { statsCurve } from "./stats-curve";
import { updateStatsToday } from "./stats-today";

type Period = "days" | "months";
type Visits = { date: string; pv?: number; uv?: number };

const validCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

function validBucketDate(date: unknown, period: Period): date is string {
  if (typeof date !== "string") return false;
  const iso = period === "days" ? date : date + "-01";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const time = Date.parse(iso + "T00:00:00Z");
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === iso;
}

function makeWindow(raw: unknown, period: Period, through?: string, validateReport = false): Visits[] {
  if (!Array.isArray(raw)) {
    if (validateReport && raw !== undefined) throw new Error("Invalid traffic series");
    return [];
  }
  const daily = period === "days";
  const records = new Map<string, Visits>();
  for (const row of raw) {
    if (!validBucketDate(row?.date, period)) {
      if (validateReport) throw new Error("Invalid traffic date");
      continue;
    }
    if (validateReport && [row.pv, row.uv].some(count => count !== undefined && !validCount(count))) {
      throw new Error("Invalid traffic count");
    }
    records.set(row.date, {
      date: row.date,
      pv: validCount(row.pv) ? row.pv : undefined,
      uv: validCount(row.uv) ? row.uv : undefined,
    });
  }
  const end = through?.slice(0, daily ? 10 : 7) ?? [...records.keys()].sort().pop();
  if (!end) return [];
  const cursor = new Date((daily ? end : end + "-01") + "T00:00:00Z");
  const result: Visits[] = [];
  for (let i = 0; i < (daily ? 30 : 12); i++) {
    const date = cursor.toISOString().slice(0, daily ? 10 : 7);
    result.unshift(records.get(date) ?? { date });
    if (daily) cursor.setUTCDate(cursor.getUTCDate() - 1);
    else cursor.setUTCMonth(cursor.getUTCMonth() - 1);
  }
  return result.some(point => point.pv !== undefined || point.uv !== undefined) ? result : [];
}

function svgNode(tag: string, attributes: Record<string, string | number>, label?: string) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  if (label !== undefined) node.textContent = label;
  return node;
}

function observeDetailCards(root: HTMLElement, signal: AbortSignal) {
  const cards = root.closest(".stats-page")?.querySelectorAll(".stats-details > .stats-card");
  if (!cards?.length || !("IntersectionObserver" in window)) return;
  let remaining = cards.length;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("stats-in-view");
      observer.unobserve(entry.target);
      remaining--;
    }
    if (!remaining) disconnect();
  });
  function disconnect() {
    observer.disconnect();
    signal.removeEventListener("abort", disconnect);
  }
  cards.forEach(card => observer.observe(card));
  signal.addEventListener("abort", disconnect, { once: true });
}

function reportingDay(timeZone: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}

function reportTimestamp(value: unknown): Date {
  const isoTimestamp = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i;
  const match = typeof value === "string" ? isoTimestamp.exec(value) : null;
  if (!match || !validBucketDate(match[1], "days")) throw new Error("Invalid traffic timestamp");
  const updated = new Date(match[0]);
  if (!Number.isFinite(updated.getTime())) throw new Error("Invalid traffic timestamp");
  return updated;
}

export function initStatsTraffic(signal: AbortSignal) {
  const root = document.querySelector<HTMLElement>("[data-stats-traffic]");
  if (!root || signal.aborted) return;
  observeDetailCards(root, signal);
  const endpoint = root.dataset.statsEndpoint;
  if (endpoint) {
    void loadTraffic(root, endpoint, signal);
    return;
  }
  const data = JSON.parse(root.querySelector("[data-trend-series]")!.textContent || "{}");
  const days = makeWindow(data.days, "days");
  const months = makeWindow(data.months, "months");
  const today = reportingDay(root.dataset.statsTimezone || "UTC");
  const latest = days[days.length - 1]?.date;
  const through = root.hasAttribute("data-stats-demo") && latest ? latest : today;
  updateStatsToday(through === latest ? days : makeWindow(data.days, "days", through), through);
  renderChart(root, { days, months }, signal);
}

async function loadTraffic(root: HTMLElement, endpoint: string, signal: AbortSignal) {
  const status = root.querySelector<HTMLElement>("[data-trend-status]")!;
  status.textContent = status.dataset.loading!;
  try {
    const vercel = root.hasAttribute("data-stats-vercel");
    const url = new URL(endpoint, document.baseURI);
    if (!["http:", "https:"].includes(url.protocol)) throw new Error("Invalid traffic URL");
    const response = await fetch(url, {
      mode: vercel ? "same-origin" : "cors",
      credentials: vercel ? "same-origin" : "omit",
      headers: { Accept: "application/json" }, signal,
    });
    if (!response.ok) throw new Error("Traffic query failed");
    const data = await response.json();
    if (signal.aborted) return;
    if (typeof data?.timeZone !== "string" || !data.timeZone || (vercel && data.timeZone !== "UTC")) {
      throw new Error("Invalid reporting time zone");
    }
    if (!Array.isArray(data.days) && !Array.isArray(data.months)) throw new Error("Missing traffic series");
    const updated = reportTimestamp(data.asOf);
    const today = reportingDay(data.timeZone);
    const days = makeWindow(data.days, "days", today, true);
    const months = makeWindow(data.months, "months", today, true);
    updateStatsToday(days, today, data.timeZone);
    const meta = root.querySelector<HTMLElement>("[data-trend-meta]")!;
    const timestamp = meta.querySelector("time")!;
    timestamp.dateTime = updated.toISOString();
    timestamp.textContent = new Intl.DateTimeFormat("sv-SE", {
      timeZone: data.timeZone, dateStyle: "short", timeStyle: "short",
    }).format(updated) + " " + data.timeZone;
    meta.hidden = false;
    status.textContent = status.dataset.empty!;
    renderChart(root, { days, months }, signal);
  } catch {
    if (!signal.aborted) {
      updateStatsToday([], reportingDay(root.dataset.statsTimezone || "UTC"));
      status.textContent = status.dataset.error!;
    }
  }
}

function renderChart(root: HTMLElement, periods: Record<Period, Visits[]>, signal: AbortSignal) {
  const stage = root.querySelector<HTMLElement>(".stats-trend-stage")!;
  const plot = root.querySelector<HTMLElement>(".stats-trend-plot")!;
  const tip = root.querySelector<HTMLElement>(".stats-trend-tip")!;
  const svg = plot.querySelector("svg")!;
  const axes = svg.querySelector<SVGGElement>("[data-trend-axes]")!;
  const seriesLayer = svg.querySelector<SVGGElement>("[data-trend-series-layer]")!;
  const legend = root.querySelector<HTMLElement>(".stats-trend-legend")!;
  const empty = root.querySelector<HTMLElement>(".stats-trend-empty")!;
  const dateRange = root.querySelector<HTMLElement>("[data-trend-range]")!;
  const buttons = root.querySelectorAll<HTMLButtonElement>("[data-period]");
  const numbers = new Intl.NumberFormat(document.documentElement.lang || undefined);
  const locale = document.documentElement.lang || undefined;
  const dayLabel = new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "short", day: "numeric" });
  const monthLabel = new Intl.DateTimeFormat(locale, { timeZone: "UTC", year: "numeric", month: "short" });
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reveal: Animation | undefined;
  let revealPending = false;
  let period: Period = periods.days.length ? "days" : "months";
  let active = -1;
  let left = 48;
  let right = 100;
  let bottom = 100;
  let maximum = 1;
  const top = 12;
  const x = (i: number) => left + i * (right - left) / (periods[period].length - 1);
  const y = (value: number) => bottom - value / maximum * (bottom - top);
  const print = (value?: number) => value === undefined ? "—" : numbers.format(value);

  function stopReveal() {
    reveal?.cancel();
    reveal = undefined;
  }

  function select(index: number, visible: boolean) {
    const points = periods[period];
    active = Math.min(Math.max(index, 0), points.length - 1);
    const point = points[active];
    if (!point) return;
    const pv = print(point.pv);
    const uv = print(point.uv);
    plot.setAttribute("aria-valuenow", String(active + 1));
    plot.setAttribute("aria-valuetext", point.date + ", PV " + pv + ", UV " + uv);
    svg.querySelector(".stats-trend-selection")?.remove();
    tip.hidden = !visible;
    if (!visible) return;
    stopReveal();
    const lineX = x(active);
    const selection = svgNode("g", { class: "stats-trend-selection" });
    selection.append(svgNode("line", { x1: lineX, x2: lineX, y1: top, y2: bottom }));
    for (const series of ["pv", "uv"] as const) {
      const value = point[series];
      if (value !== undefined) selection.append(svgNode("circle", { class: "stats-" + series, cx: lineX, cy: y(value), r: 4.5 }));
    }
    svg.append(selection);
    const date = period === "days" ? point.date : point.date + "-01";
    tip.querySelector("[data-date]")!.textContent = (period === "days" ? dayLabel : monthLabel).format(new Date(date + "T00:00:00Z"));
    tip.querySelector(".stats-pv b")!.textContent = pv;
    tip.querySelector(".stats-uv b")!.textContent = uv;
    const tipX = lineX + 12 + tip.offsetWidth <= plot.clientWidth ? lineX + 12 : lineX - 12 - tip.offsetWidth;
    tip.style.left = Math.max(0, tipX) + "px";
    tip.style.top = Math.max(0, Math.min(y(Math.max(point.pv ?? 0, point.uv ?? 0)) - tip.offsetHeight / 2, bottom - tip.offsetHeight)) + "px";
  }

  function draw() {
    const points = periods[period];
    const width = plot.clientWidth;
    if (!points.length || !width) return;
    const height = plot.clientHeight;
    const peak = Math.max(...points.map(p => Math.max(p.pv ?? 0, p.uv ?? 0)));
    const order = 10 ** Math.floor(Math.log10(Math.max(1, peak / 4)));
    const steps = [1, 2, 2.5, 4, 5, 8, 10].map(n => Math.ceil(n * order));
    const step = steps.find(n => n * 4 >= peak) ?? order * 10;
    maximum = 4 * step;
    left = Math.max(29, numbers.format(maximum).length * 7 + 12);
    right = width - 12;
    bottom = height - 29;
    svg.setAttribute("viewBox", "0 0 " + width + " " + height);
    const ticks = document.createDocumentFragment();
    const series = document.createDocumentFragment();
    for (let i = 0; i <= 4; i++) {
      const value = i * step;
      const tickY = y(value);
      ticks.append(svgNode("line", { class: "stats-trend-grid", x1: left, x2: right, y1: tickY, y2: tickY }));
      ticks.append(svgNode("text", { x: left - 8, y: tickY + 4, "text-anchor": "end" }, numbers.format(value)));
    }
    const last = points.length - 1;
    const monthly = period === "months";
    const maxIntervals = monthly ? 5 : 6;
    const minSpacing = monthly ? 100 : 82;
    const intervals = Math.min(maxIntervals, Math.max(1, Math.floor((right - left) / minSpacing)));
    for (let tick = 0; tick <= intervals; tick++) {
      const index = Math.round(tick * last / intervals);
      const label = (monthly ? points[index].date : points[index].date.slice(5)).replace("-", "/");
      const anchor = index === 0 ? "start" : index === last ? "end" : "middle";
      ticks.append(svgNode("text", { x: x(index), y: height - 6, "text-anchor": anchor }, label));
    }
    for (const key of ["pv", "uv"] as const) {
      // Restart each path after a missing observation so gaps never imply zero traffic.
      let segment: { x: number; y: number }[] = [];
      const lastObserved = points.map(point => point[key] !== undefined).lastIndexOf(true);
      points.forEach((point, i) => {
        const value = point[key];
        if (value === undefined) return;
        segment.push({ x: x(i), y: y(value) });
        if (points[i + 1]?.[key] !== undefined) return;
        if (segment.length > 1) {
          const curve = statsCurve(segment);
          if (key === "pv") {
            const area = curve + " V " + bottom + " H " + segment[0].x + " Z";
            series.append(svgNode("path", { class: "stats-trend-fill", d: area }));
          }
          series.append(svgNode("path", { class: "stats-trend-line stats-" + key, d: curve }));
        }
        if (segment.length === 1 || i === lastObserved) {
          series.append(svgNode("circle", { class: "stats-trend-point stats-" + key, cx: x(i), cy: y(value), r: 3.5 }));
        }
        segment = [];
      });
    }
    axes.replaceChildren(ticks);
    seriesLayer.replaceChildren(series);
    if (revealPending && !reducedMotion.matches) {
      reveal = seriesLayer.animate?.(
        [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }],
        { duration: 560, easing: "cubic-bezier(.22,.7,.25,1)" }
      );
    }
    revealPending = false;
    select(active < 0 ? points.length - 1 : active, !tip.hidden);
  }

  function switchPeriod(next: Period) {
    stopReveal();
    period = next;
    const size = periods[period].length;
    buttons.forEach(button => {
      const value = button.dataset.period as Period;
      button.disabled = !periods[value].length;
      button.setAttribute("aria-pressed", String(size > 0 && value === next));
    });
    stage.hidden = legend.hidden = !size;
    empty.hidden = !!size;
    const points = periods[period];
    if (size) {
      const start = points[0].date;
      const end = points[size - 1].date;
      const sameYear = start.slice(0, 4) === end.slice(0, 4);
      dateRange.textContent = start.replace(/-/g, ".") + " — " + (sameYear ? end.slice(5) : end).replace(/-/g, ".");
    } else {
      dateRange.textContent = "";
    }
    plot.tabIndex = size ? 0 : -1;
    plot.setAttribute("aria-valuemax", String(Math.max(1, size)));
    active = -1;
    tip.hidden = true;
    revealPending = size > 0;
    draw();
  }

  buttons.forEach(button => button.addEventListener("click", () => {
    const next = button.dataset.period as Period;
    if (next !== period) switchPeriod(next);
  }, { signal }));
  reducedMotion.addEventListener("change", event => {
    if (event.matches) stopReveal();
  }, { signal });
  const inspect = (event: PointerEvent) => {
    const position = (event.clientX - plot.getBoundingClientRect().left - left) / (right - left);
    select(Math.round(position * (periods[period].length - 1)), true);
  };
  plot.addEventListener("pointermove", inspect, { signal });
  plot.addEventListener("pointerdown", inspect, { signal });
  plot.addEventListener("pointerleave", event => {
    if (event.pointerType !== "touch") select(active, false);
  }, { signal });
  document.addEventListener("pointerdown", event => {
    if (!tip.hidden && !plot.contains(event.target as Node)) select(active, false);
  }, { signal });
  plot.addEventListener("focus", () => select(active, true), { signal });
  plot.addEventListener("blur", () => select(active, false), { signal });
  plot.addEventListener("keydown", event => {
    switch (event.key) {
      case "Home": select(0, true); break;
      case "End": select(periods[period].length - 1, true); break;
      case "ArrowRight": case "ArrowUp": select(active + 1, true); break;
      case "ArrowLeft": case "ArrowDown": select(active - 1, true); break;
      case "Escape": select(active, false); break;
      default: return;
    }
    event.preventDefault();
  }, { signal });
  switchPeriod(period);
  const observer = new ResizeObserver(draw);
  observer.observe(plot);
  signal.addEventListener("abort", () => {
    observer.disconnect();
    stopReveal();
  }, { once: true });
}
