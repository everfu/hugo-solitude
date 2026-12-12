import type { CoverColorReader } from "./shared";

export const fetchCoverColor: CoverColorReader = async (source, _music, signal) => {
  const url = new URL(source, document.baseURI);
  url.search += url.search ? "&imageAve" : "imageAve";
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Image average color returned ${response.status}`);
  return (await response.json()).RGB;
};
