/**
 * Colorblind-safe (Okabe-Ito & Paul Tol muted archival) palette for historical states,
 * routes, and event markers.
 */

const COLORBLIND_STATE_PALETTE: readonly string[] = [
  "#0072B2", // Deep cartographic blue
  "#E69F00", // Warm ochre / amber
  "#009E73", // Bluish archival green
  "#D55E00", // Vermilion
  "#CC79A7", // Muted rose-purple
  "#56B4E9", // Sky slate
  "#882255", // Wine plum
  "#44AA99", // Teal
  "#999933", // Olive ochre
  "#332288", // Indigo ink
];

function hashSlug(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function resolveStateColor(
  slug: string,
  originalHex: string,
  colorBlindMode: boolean,
): string {
  if (!colorBlindMode) {
    return originalHex || "#8B2635";
  }
  const index = hashSlug(slug) % COLORBLIND_STATE_PALETTE.length;
  return COLORBLIND_STATE_PALETTE[index] ?? "#0072B2";
}

export function resolveRouteStyle(
  routeType: string,
  originalHex: string,
  colorBlindMode: boolean,
): { color: string; dashArray?: string } {
  if (colorBlindMode) {
    switch (routeType) {
      case "trade":
        return { color: "#E69F00", dashArray: "6 4" };
      case "campaign":
        return { color: "#D55E00", dashArray: "2 4" };
      case "maritime":
        return { color: "#0072B2", dashArray: "8 4 2 4" };
      case "migration":
        return { color: "#009E73", dashArray: "4 4" };
      default:
        return { color: "#CC79A7", dashArray: "5 4" };
    }
  }

  switch (routeType) {
    case "trade":
      return { color: originalHex || "#9A6B2F", dashArray: "6 4" };
    case "campaign":
      return { color: originalHex || "#8B2635", dashArray: "2 4" };
    case "maritime":
      return { color: originalHex || "#244C66", dashArray: "8 4 2 4" };
    case "migration":
      return { color: originalHex || "#3D6B4F", dashArray: "4 4" };
    default:
      return { color: originalHex || "#57534E", dashArray: "5 4" };
  }
}

export function resolveEventColor(eventType: string, colorBlindMode: boolean): string {
  if (colorBlindMode) {
    switch (eventType) {
      case "battle":
        return "#D55E00";
      case "treaty":
        return "#0072B2";
      case "foundation":
        return "#009E73";
      case "reform":
        return "#CC79A7";
      case "crisis":
        return "#882255";
      default:
        return "#E69F00";
    }
  }

  switch (eventType) {
    case "battle":
      return "#8B2635";
    case "treaty":
      return "#244C66";
    case "foundation":
      return "#3D6B4F";
    case "reform":
      return "#9A6B2F";
    case "crisis":
      return "#A63A3A";
    default:
      return "#9A6B2F";
  }
}
