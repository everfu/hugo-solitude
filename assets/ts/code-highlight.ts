import { Solitude } from "./core/api";

const initializedPages = new WeakSet<AbortSignal>();

const fallbackCopy = (text: string) => {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();
  return copied;
};

const showCopyResult = (button: HTMLButtonElement, success: boolean) => {
  button.dataset.copyState = success ? "success" : "error";
  Solitude.snackbarShow(
    Solitude.config.lang.copy[success ? "success" : "error"],
    false,
    2000
  );
  window.setTimeout(() => delete button.dataset.copyState, 2000);
};

const bindControls = (block: HTMLElement, signal: AbortSignal) => {
  const copyButton = block.querySelector<HTMLButtonElement>("[data-code-copy]");
  if (copyButton) copyButton.hidden = false;
  copyButton?.addEventListener("click", async () => {
    const text = block.querySelector("pre code")?.textContent || "";
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        showCopyResult(copyButton, true);
      } else {
        showCopyResult(copyButton, fallbackCopy(text));
      }
    } catch {
      showCopyResult(copyButton, fallbackCopy(text));
    }
  }, { signal });

  const expandButton = block.querySelector<HTMLButtonElement>("[data-code-expand]");
  expandButton?.addEventListener("click", () => {
    const expanded = block.classList.toggle("is-expanded");
    expandButton.setAttribute("aria-expanded", String(expanded));
    expandButton.textContent = expanded ? expandButton.dataset.collapse! : expandButton.dataset.expand!;
  }, { signal });
};

export const initializeCodeBlocks = (signal: AbortSignal) => {
  if (signal.aborted || initializedPages.has(signal)) return;
  initializedPages.add(signal);
  const blocks = document.querySelectorAll<HTMLElement>("[data-code-block]");

  const measure = (pre: HTMLElement) => {
    const block = pre.closest<HTMLElement>("[data-code-block]")!;
    const maxHeight = parseFloat(block.style.getPropertyValue("--code-block-max-height"));
    const collapsible = pre.offsetHeight > maxHeight;
    block.classList.toggle("is-collapsible", collapsible);
    const expand = block.querySelector<HTMLButtonElement>("[data-code-expand]");
    if (expand) expand.hidden = !collapsible;
  };
  const sizes = typeof ResizeObserver === "function"
    ? new ResizeObserver(entries => entries.forEach(entry => measure(entry.target as HTMLElement)))
    : null;

  for (const block of blocks) {
    const pre = block.querySelector<HTMLPreElement>("pre");
    if (!pre) continue;
    bindControls(block, signal);
    if (sizes) sizes.observe(pre);
    else measure(pre);
  }
  signal.addEventListener("abort", () => {
    sizes?.disconnect();
  }, { once: true });
};
