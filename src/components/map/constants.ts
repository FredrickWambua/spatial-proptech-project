import type { BasemapMode, Corridor, County, LayerVisibility } from "@/types/spatial";

/** OpenMapTiles-schema tiles: building heights and vegetation, whatever the basemap. */
export const OVERLAY_TILES_URL = "https://tiles.openfreemap.org/planet";

/** Area covered by nairobiContext.ts: [west, south, east, north]. */
export const CONTEXT_BOUNDS = [36.63, -1.38, 36.96, -1.08] as const;

/** Built from nairobiContext.ts by scripts/build-context.mjs. */
export const WATERCOURSE_BANDS_URL = "/data/watercourse-bands.geojson";
export const TRANSIT_BANDS_URL = "/data/transit-bands.geojson";

export const SOURCE_IDS = {
  overlayTiles: "explorer-tiles",
  parcels: "explorer-parcels",
  watercourse: "explorer-watercourse",
  transit: "explorer-transit",
} as const;

export const LAYER_IDS = {
  canopy: "explorer-canopy",
  transitFill: "explorer-transit-fill",
  transitLine: "explorer-transit-line",
  watercourseFill: "explorer-watercourse-fill",
  parcelFill: "explorer-parcel-fill",
  parcelLine: "explorer-parcel-line",
  buildings: "explorer-buildings",
} as const;

/** Bottom to top. Buildings come last so the extrusions occlude the flat overlays. */
export const LAYER_ORDER: string[] = [
  LAYER_IDS.transitFill,
  LAYER_IDS.transitLine,
  LAYER_IDS.watercourseFill,
  LAYER_IDS.canopy,
  LAYER_IDS.parcelFill,
  LAYER_IDS.parcelLine,
  LAYER_IDS.buildings,
];

/** Our own screening distances, in metres, either side of a mapped watercourse. Run build:context after changing these bands. */
export const WATERCOURSE_BANDS_M = { inner: 30, outer: 100 } as const;
/** Straight-line metres from a mapped stop. */
export const TRANSIT_BANDS_M = { near: 400, far: 800 } as const;

export const COLORS = {
  parcel: "#ea580c",
  parcelSelected: "#9a3412",
  canopy: "#16a34a",
  watercourseInner: "#1d4ed8",
  watercourseOuter: "#60a5fa",
  transit: "#7c3aed",
  building: "#c9c5bd",
} as const;

/** Parcel fill by canopy cover (%), used while the canopy layer is on. */
export const CANOPY_RAMP: [pct: number, color: string][] = [
  [0, "#fef9c3"],
  [35, "#4ade80"],
  [70, "#14532d"],
];

/** Overlay styling per basemap: imagery is dark and busy, so it needs stronger marks. */
export const OVERLAY_THEME: Record<
  BasemapMode,
  {
    parcelLine: string;
    parcelOpacity: number;
    canopy: string;
    canopyWoodOpacity: number;
    canopyGrassOpacity: number;
    watercourseOpacity: number;
    transitFillOpacity: number;
    transitLine: string;
    buildingOpacity: number;
    /** Typical basemap tone, so legend swatches blend like the map does. */
    swatchBase: string;
  }
> = {
  map: {
    parcelLine: COLORS.parcelSelected,
    parcelOpacity: 0.45,
    canopy: COLORS.canopy,
    canopyWoodOpacity: 0.45,
    canopyGrassOpacity: 0.2,
    watercourseOpacity: 0.35,
    transitFillOpacity: 0.12,
    transitLine: COLORS.transit,
    buildingOpacity: 0.85,
    swatchBase: "#f4f4f2",
  },
  satellite: {
    parcelLine: "#ffffff",
    parcelOpacity: 0.6,
    canopy: "#4ade80",
    canopyWoodOpacity: 0.5,
    canopyGrassOpacity: 0.3,
    watercourseOpacity: 0.5,
    transitFillOpacity: 0.25,
    transitLine: "#ddd6fe",
    buildingOpacity: 0.7,
    swatchBase: "#4a5240",
  },
};

export const DEFAULT_LAYERS: LayerVisibility = {
  buildings: true,
  watercourse: false,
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

/** Where the camera should go. */
export type CameraTarget =
  | { kind: "preset"; view: CameraView }
  /** Keeps the current zoom when none is given. */
  | { kind: "site"; center: [lng: number, lat: number]; zoom?: number; besideDrawer: boolean };

export const OVERVIEW: CameraView = {
  longitude: 36.76,
  latitude: -1.235,
  zoom: 11.4,
  pitch: 30,
  bearing: 0,
};

export const CORRIDORS: Record<Corridor, { county: County; view: CameraView }> = {
  "Westlands & Riverside": {
    county: "Nairobi",
    view: { longitude: 36.8035, latitude: -1.2675, zoom: 14.5, pitch: 55, bearing: -35 },
  },
  "Kilimani & Lavington": {
    county: "Nairobi",
    view: { longitude: 36.782, latitude: -1.289, zoom: 14.2, pitch: 50, bearing: 0 },
  },
  Karen: {
    county: "Nairobi",
    view: { longitude: 36.707, latitude: -1.326, zoom: 13.5, pitch: 45, bearing: 0 },
  },
  "Runda & Gigiri": {
    county: "Nairobi",
    view: { longitude: 36.815, latitude: -1.226, zoom: 13.8, pitch: 45, bearing: 0 },
  },
  "Ruaka & Kiambu Rd": {
    county: "Kiambu",
    view: { longitude: 36.818, latitude: -1.198, zoom: 13.8, pitch: 45, bearing: 0 },
  },
  "Tigoni & Red Hill": {
    county: "Kiambu",
    view: { longitude: 36.685, latitude: -1.132, zoom: 13.2, pitch: 45, bearing: 0 },
  },
};
