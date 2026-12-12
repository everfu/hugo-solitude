import { Solitude } from "./api";

const rerunPjaxScripts = () => {
  document.querySelectorAll<HTMLScriptElement>("script[data-pjax]").forEach((item) => {
    const replacement = document.createElement("script");
    Array.from(item.attributes).forEach((attribute) => replacement.setAttribute(attribute.name, attribute.value));
    replacement.textContent = item.textContent || "";
    item.replaceWith(replacement);
  });
};

const closePersistentOverlays = () => {
  document.body.style.overflow = "";
  document.getElementById("sidebar-menus")?.classList.remove("open");
  const menuMask = document.getElementById("menu-mask");
  if (menuMask) menuMask.style.display = "none";
  document.getElementById("console")?.classList.remove("show");
  const searchMask = document.getElementById("search-mask");
  const searchDialog = document.querySelector<HTMLElement>("#local-search .search-dialog, #algolia-search .search-dialog");
  if (searchMask) searchMask.style.display = "none";
  if (searchDialog) searchDialog.style.display = "none";
  document.documentElement.classList.remove("search-open");
};

const initPjax = () => {
  const PjaxConstructor = (window as any).Pjax;
  if (!PjaxConstructor || Solitude.pjax) return;
  const instance = new PjaxConstructor({
    elements: 'a:not([target="_blank"]):not([data-no-pjax])',
    selectors: [
      "title",
      "[data-solitude-style]",
      "#body-wrap",
      "#site-config",
      'meta[name="description"]',
      'link[rel="canonical"]',
      ".js-pjax",
      "#config-diff",
      ".rs_show",
      ".rs_hide",
    ],
    switches: {
      'link[rel="canonical"]': function (current: Element, incoming: Element) {
        // Article properties and image metadata can vary in number between pages.
        const selector = 'meta[property^="og:"], meta[property^="article:"]';
        const metadata = Array.from(incoming.ownerDocument.head.querySelectorAll(selector), (tag) => document.importNode(tag, true));
        document.head.querySelectorAll(selector).forEach((tag) => tag.remove());
        current.replaceWith(document.importNode(incoming, true), ...metadata);
        this.onSwitch();
      },
      "[data-solitude-style]": function (current: Element, incoming: Element, options: unknown) {
        if (current.isEqualNode(incoming) && (!(current instanceof HTMLLinkElement) || current.sheet)) {
          this.onSwitch();
          return;
        }
        const next = document.importNode(incoming, true);
        if (next instanceof HTMLLinkElement) {
          // Finish navigation after page measurements can use the new styles.
          const settled = () => {
            if (this.state.options === options) this.onSwitch();
          };
          next.addEventListener("load", settled, { once: true });
          next.addEventListener("error", settled, { once: true });
        }
        current.replaceWith(next);
        if (!(next instanceof HTMLLinkElement)) this.onSwitch();
      },
    },
    cacheBust: false,
    analytics: false,
    scrollRestoration: false,
  });
  instance.onSwitch = function onSwitch() {
    this.state.numPendingSwitches--;
    if (this.state.numPendingSwitches === 0) {
      document.dispatchEvent(new Event("resize", { bubbles: true }));
      document.dispatchEvent(new Event("scroll", { bubbles: true }));
      this.afterAllSwitches();
    }
  };
  Solitude.pjax = instance;
  rerunPjaxScripts();
  document.addEventListener("pjax:send", () => {
    closePersistentOverlays();
    document.dispatchEvent(new CustomEvent("solitude:beforeNavigate"));
    Solitude.disposePage?.();
    Object.values((window.globalFn as any)?.pjax || {}).forEach((dispose: any) => dispose?.());
    if (window.globalFn) (window.globalFn as any).pjax = {};
  });
  document.addEventListener("pjax:complete", async () => {
    await Solitude.refresh?.();
    rerunPjaxScripts();
    if (Solitude.config.lazyload.enable) window.lazyLoadInstance?.update?.();
    document.dispatchEvent(new CustomEvent("solitude:afterNavigate", { detail: { page: Solitude.page } }));
  });
  document.addEventListener("pjax:error", (event: any) => {
    if (event.request?.status === 404) Solitude.navigate("/404.html");
  });
};

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initPjax, { once: true });
else initPjax();
