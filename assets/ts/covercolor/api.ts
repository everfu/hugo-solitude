import { Solitude } from "../core/api";
import type { CoverColorReader } from "./shared";

export const fetchCoverColor: CoverColorReader = async (source, _music, signal) => {
  const response = await fetch(`${Solitude.config.covercolor.api}${encodeURIComponent(source)}`, { signal });
  if (!response.ok) throw new Error(`Cover color API returned ${response.status}`);
  return (await response.json()).RGB;
};
