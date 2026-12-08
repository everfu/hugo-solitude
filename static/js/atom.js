const address = document.getElementById("feed-url");
const copy = document.getElementById("copy-feed");

if (address && copy && navigator.clipboard?.writeText) {
  copy.hidden = false;
  const label = copy.textContent;
  let reset;
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(address.href);
      copy.textContent = copy.dataset.copied;
    } catch {
      copy.textContent = copy.dataset.error;
    }
    clearTimeout(reset);
    reset = setTimeout(() => { copy.textContent = label; }, 2000);
  });
}
