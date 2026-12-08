/**
 * DS chart colour order: viz-1 … viz-5, then viz-6–8 past five series.
 * Resolves CSS custom properties when available (browser); falls back to light DS hex.
 */

const FALLBACK: Record<string, string> = {
  "--viz-1": "#137BFF",
  "--viz-2": "#173F76",
  "--viz-3": "#76DED9",
  "--viz-4": "#08A69E",
  "--viz-5": "#E2CE7D",
  "--viz-6": "#3F4EDB",
  "--viz-7": "#E16032",
  "--viz-8": "#FFB75D",
  "--viz-grid": "#E5E5E5",
  "--viz-status-resolved": "#22A35A",
  "--viz-status-handed": "#3F4EDB",
  "--viz-status-waiting": "#E39A0B",
  "--viz-status-dropped": "#EF6146",
};

function readCssVar(name: string): string {
  if (typeof window === "undefined") return FALLBACK[name] ?? "#137BFF";
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || FALLBACK[name] || "#137BFF";
}

/** Returns up to 8 categorical series colours in DS order. */
export function getVizSeriesColors(count = 5): string[] {
  const n = Math.min(Math.max(count, 1), 8);
  return Array.from({ length: n }, (_, i) => readCssVar(`--viz-${i + 1}`));
}

export function getVizColor(index: number): string {
  const i = ((index % 8) + 8) % 8;
  return readCssVar(`--viz-${i + 1}`);
}

export function getVizGridColor(): string {
  return readCssVar("--viz-grid");
}

export function assignVizColors<T extends object>(
  items: Array<T & { color?: string }>
): Array<T & { color: string }> {
  return items.map((item, i) => ({
    ...item,
    color: item.color || getVizColor(i),
  }));
}
