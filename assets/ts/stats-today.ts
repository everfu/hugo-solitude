import { statsCurve } from "./stats-curve";

type DailyViews = { date: string; pv?: number };
type SparkPoint = { x: number; y: number };

function renderSparkline(card: HTMLElement, week: DailyViews[], locale: string) {
  const history = card.querySelector<HTMLElement>("[data-today-history]")!;
  const values = week.flatMap(day => day.pv === undefined ? [] : [day.pv]);
  history.hidden = !values.length;
  if (!values.length) return;

  const low = Math.min(...values);
  const high = Math.max(...values);
  const lines: string[] = [];
  const fills: string[] = [];
  const dots: string[] = [];
  let segment: SparkPoint[] = [];
  week.forEach((day, index) => {
    if (day.pv === undefined) return;
    const x = 3 + index * 43;
    const y = high === low ? (high === 0 ? 42 : 24) : 42 - (day.pv - low) / (high - low) * 36;
    segment.push({ x, y });
    if (week[index + 1]?.pv !== undefined) return;
    if (segment.length > 1) {
      const path = statsCurve(segment);
      lines.push(path);
      fills.push(path + " V48 H" + segment[0].x + " Z");
    }
    if (segment.length === 1 || index === week.length - 1) dots.push("M" + x + " " + y + " v0.01");
    segment = [];
  });
  history.querySelector("[data-spark-line]")!.setAttribute("d", lines.join(" "));
  history.querySelector("[data-spark-fill]")!.setAttribute("d", fills.join(" "));
  history.querySelector("[data-spark-dots]")!.setAttribute("d", dots.join(" "));
  const formatDate = new Intl.DateTimeFormat(locale, { month: "2-digit", day: "2-digit", timeZone: "UTC" });
  const setDate = (selector: string, day: DailyViews) => {
    const label = history.querySelector<HTMLTimeElement>(selector)!;
    label.dateTime = day.date;
    label.textContent = formatDate.format(new Date(day.date + "T00:00:00Z"));
  };
  setDate("[data-spark-start]", week[0]);
  setDate("[data-spark-end]", week[6]);
}

export function updateStatsToday(days: DailyViews[], through: string, timeZone?: string) {
  const card = document.querySelector<HTMLElement>("[data-stats-today]");
  const end = Date.parse(through + "T00:00:00Z");
  if (!card || !Number.isFinite(end)) return;
  const locale = document.documentElement.lang || navigator.language;
  const byDate = new Map(days.map(day => [day.date, day]));
  // Work with UTC calendar dates after the caller has resolved the site's reporting day.
  const week = Array.from({ length: 7 }, (_, index): DailyViews => {
    const date = new Date(end - (6 - index) * 86400000).toISOString().slice(0, 10);
    return byDate.get(date) ?? { date };
  });
  const displayDay = document.querySelector<HTMLTimeElement>("time[data-stats-display-day]");
  if (displayDay && displayDay.dateTime !== through) {
    displayDay.dateTime = through;
    displayDay.textContent = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(end);
  }
  const today = week[6].pv;
  const yesterday = week[5].pv;
  const value = card.querySelector<HTMLElement>("[data-today-value]")!;
  if (today === undefined) {
    value.textContent = "—";
    value.title = card.dataset.unavailable!;
    value.setAttribute("aria-label", value.title);
  } else {
    value.textContent = today.toLocaleString(locale);
    value.title = timeZone ? through + " " + timeZone : through;
    value.removeAttribute("aria-label");
  }
  value.style.setProperty("--stats-value-length", String(value.textContent.length));

  const change = card.querySelector<HTMLElement>("[data-today-change]")!;
  change.hidden = true;
  if (today !== undefined && yesterday !== undefined && yesterday > 0) {
    const delta = (today - yesterday) / yesterday;
    change.dataset.direction = delta < 0 ? "down" : delta > 0 ? "up" : "flat";
    change.querySelector("[data-change-value]")!.textContent =
      new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }).format(delta);
    change.hidden = false;
  }
  renderSparkline(card, week, locale);
}
