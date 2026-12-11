// The browser reports when a comment has cleared the entrance of its lane.
// All comments travel the same distance in the same time, regardless of text width.
export const playMessageBarrage = <T>(
  container: HTMLElement,
  comments: T[],
  renderLink: (comment: T) => HTMLAnchorElement,
  signal: AbortSignal
) => {
  const requestedLines = Math.max(1, Math.floor(Number(container.dataset.line)) || 10);
  const speed = Number(container.dataset.speed);
  const seconds = speed > 0 && Number.isFinite(speed) ? speed : 20;
  const loop = container.dataset.loop === "true";
  const lines: HTMLElement[] = [];
  const blocked = new Set<HTMLElement>();
  const active = new Map<HTMLElement, T>();
  let replay: T[] = [];
  let lastWidth = 0;
  let lineCount = 0;
  let index = 0;
  let interval = 0;
  let lastSent = -Infinity;
  let timer: number | undefined;

  const schedule = () => {
    if (signal.aborted || timer !== undefined || (index >= comments.length && !replay.length) || !lineCount ||
        document.hidden || container.classList.contains("hide")) return;
    timer = window.setTimeout(sendNext, Math.max(0, lastSent + interval - performance.now()));
  };

  const release = (item: Element) => {
    entrance.unobserve(item);
    const line = item.parentElement;
    if (line && line.lastElementChild === item) {
      blocked.delete(line);
      schedule();
    }
  };

  const entrance = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio >= 0.999) release(entry.target);
    }
  }, { root: container, rootMargin: "0px -6% 0px 0px", threshold: 0.999 });

  function sendNext() {
    timer = undefined;
    const available = lines.slice(0, lineCount).filter(line => !blocked.has(line));
    if (!available.length) return; // The next entrance notification wakes playback.
    const line = available[Math.floor(Math.random() * available.length)];
    const comment = replay.length ? replay.shift()! : comments[index++];
    const item = document.createElement("div");
    item.className = "default-style";
    item.append(renderLink(comment));
    item.addEventListener("animationend", () => {
      active.delete(item);
      release(item);
      item.remove();
    }, { once: true });
    blocked.add(line);
    active.set(item, comment);
    line.append(item);
    entrance.observe(item);

    lastSent = performance.now();
    if (loop && index === comments.length) index = 0;
    schedule();
  }

  const size = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (!width || !height) return;
    const nextLineCount = Math.min(requestedLines, Math.max(1, Math.floor(height / 42)));
    if (lastWidth && (lastWidth !== width || nextLineCount < lineCount)) {
      // The old lane clearances no longer apply. Requeue only comments still on screen.
      replay = [...active.values(), ...replay];
      for (const item of active.keys()) {
        entrance.unobserve(item);
        item.remove();
      }
      active.clear();
      blocked.clear();
      lastSent = -Infinity;
    }
    lastWidth = width;
    lineCount = nextLineCount;
    while (lines.length < lineCount) {
      const line = document.createElement("div");
      line.className = "barrage-line";
      container.append(line);
      lines.push(line);
    }
    lines.forEach((line, i) => { line.hidden = i >= lineCount; });
    const maxItemWidth = Math.min(390, width * 0.82);
    container.style.setProperty("--barrage-travel", `-${width + maxItemWidth}px`);
    container.style.setProperty("--barrage-duration", `${seconds * (width + maxItemWidth) / (width + 130)}s`);
    interval = Math.max(width < 600 ? 1100 : 500, 10000 / comments.length);
    schedule();
  });

  const syncVisibility = () => {
    window.clearTimeout(timer);
    timer = undefined;
    container.toggleAttribute("data-paused", document.hidden);
    schedule();
  };
  const switches = new MutationObserver(syncVisibility);
  switches.observe(container, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("visibilitychange", syncVisibility, { signal });
  size.observe(container);
  signal.addEventListener("abort", () => {
    window.clearTimeout(timer);
    switches.disconnect();
    size.disconnect();
    entrance.disconnect();
    container.replaceChildren();
  }, { once: true });
};
