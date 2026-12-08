export const initNotice = (api) => {
  const notice = document.getElementById("site-notice");
  const message = notice?.querySelector<HTMLElement>(".notice-message");
  const timer = notice?.querySelector<HTMLElement>(".notice-timer");
  const button = notice?.querySelector("button");
  if (!notice || !message || !timer || !button) return;
  const dismissLabel = button.textContent;
  let timeout: number;
  let progress: Animation | undefined;

  const dismiss = () => {
    window.clearTimeout(timeout);
    notice.inert = true;
    button.onclick = null;
  };

  api.snackbarShow = (text: string, action: boolean | string = false, duration = 5000, onAction?: () => void) => {
    window.clearTimeout(timeout);
    progress?.cancel();
    notice.inert = false;
    message.textContent = text;
    button.hidden = !action;
    button.textContent = typeof action === "string" ? action : dismissLabel;
    button.onclick = () => {
      dismiss();
      onAction?.();
    };
    if (duration > 0) {
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        progress = timer.animate(
          [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
          { duration, fill: "forwards" }
        );
      }
      timeout = window.setTimeout(dismiss, duration);
    }
  };
};
