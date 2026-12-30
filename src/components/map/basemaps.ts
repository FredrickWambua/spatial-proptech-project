import type { StyleSpecification } from "maplibre-gl";
import type { BasemapMode } from "@/types/spatial";

type MapStyle = string | StyleSpecification;

const OPENFREEMAP_STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const MAPTILER_HOST = "api.maptiler.com";

const ESRI_IMAGERY_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    "esri-imagery": {
      type: "raster",
      // Esri orders its tile path {z}/{y}/{x}.
      tiles: [
        "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: "Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community",
    },
  },
  layers: [{ id: "esri-imagery", type: "raster", source: "esri-imagery" }],
};

/** Reuses the key in the configured style URL; null if that is not a MapTiler URL. */
function maptilerHybridUrl(styleUrl: string | undefined): string | null {
  if (!styleUrl || !URL.canParse(styleUrl)) return null;
  const { hostname, searchParams } = new URL(styleUrl);
  const key = searchParams.get("key");
  if (hostname !== MAPTILER_HOST || !key) return null;
  return `https://${MAPTILER_HOST}/maps/hybrid-v4/style.json?key=${encodeURIComponent(key)}`;
}

const configuredUrl = process.env.NEXT_PUBLIC_MAP_STYLE_URL;
const hybridUrl = maptilerHybridUrl(configuredUrl);

/** Styles to try for each mode, best first. */
const CANDIDATES: Record<BasemapMode, MapStyle[]> = {
  map: configuredUrl ? [configuredUrl, OPENFREEMAP_STYLE_URL] : [OPENFREEMAP_STYLE_URL],
  satellite: hybridUrl ? [hybridUrl, ESRI_IMAGERY_STYLE] : [ESRI_IMAGERY_STYLE],
};

/** First style for the mode that has not failed; the last one is always kept. */
export function pickStyle(mode: BasemapMode, failedUrls: string[]): MapStyle {
  const candidates = CANDIDATES[mode];
  return (
    candidates.find((style) => typeof style !== "string" || !failedUrls.includes(style)) ??
    candidates[candidates.length - 1]
  );
}
