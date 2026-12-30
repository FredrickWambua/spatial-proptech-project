import type { Corridor, LayerVisibility } from "@/types/spatial";

export const FALLBACK_STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
/** OpenMapTiles-schema tiles: building heights and vegetation, whatever the basemap. */
export const OVERLAY_TILES_URL = "https://tiles.openfreemap.org/planet";

export const SOURCE_IDS = {
  overlayTiles: "explorer-tiles",
  parcels: "explorer-parcels",
  flood: "explorer-flood",
  transit: "explorer-transit",
} as const;

export const LAYER_IDS = {
  canopy: "explorer-canopy",
  transitFill: "explorer-transit-fill",
  transitLine: "explorer-transit-line",
  floodFill: "explorer-flood-fill",
  parcelFill: "explorer-parcel-fill",
  parcelLine: "explorer-parcel-line",
  buildings: "explorer-buildings",
} as const;

/** Metres either side of a mapped watercourse. */
export const FLOOD_BANDS_M = { high: 30, moderate: 100 } as const;
/** Straight-line stand-ins for a 5 and 10 minute walk. */
export const WALK_BANDS_M = { near: 400, far: 800 } as const;

export const COLORS = {
  parcel: "#ea580c",
  parcelSelected: "#9a3412",
  canopy: "#16a34a",
  floodHigh: "#1d4ed8",
  floodModerate: "#60a5fa",
  transit: "#7c3aed",
  building: "#c9c5bd",
} as const;

export const DEFAULT_LAYERS: LayerVisibility = {
  buildings: true,
  flood: false,
  canopy: false,
  transit: false,
};

export interface CameraView {
  longitude: number;
  latitude: number;
  zoom: number;
  pitch: number;
  bearing: number;
}

export const OVERVIEW: CameraView = {
  longitude: 36.78,
  latitude: -1.274,
  zoom: 12.9,
  pitch: 40,
  bearing: 0,
};

export const CORRIDOR_VIEWS: Record<Corridor, CameraView> = {
  Westlands: { longitude: 36.7972, latitude: -1.2643, zoom: 14.4, pitch: 55, bearing: -15 },
  Kilimani: { longitude: 36.7896, latitude: -1.296, zoom: 15, pitch: 55, bearing: 15 },
  Loresho: { longitude: 36.759, latitude: -1.2515, zoom: 15, pitch: 50, bearing: -10 },
};
