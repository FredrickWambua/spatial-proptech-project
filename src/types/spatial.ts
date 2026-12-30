import type { Feature, FeatureCollection, Polygon } from "geojson";

export type County = "Nairobi" | "Kiambu";

export type Corridor =
  | "Westlands & Riverside"
  | "Kilimani & Lavington"
  | "Karen"
  | "Runda & Gigiri"
  | "Ruaka & Kiambu Rd"
  | "Tigoni & Red Hill";

export type RiskLevel = "low" | "moderate" | "high";

export type BasemapMode = "map" | "satellite";

export type LayerKey = "buildings" | "flood" | "canopy" | "transit";

export type LayerVisibility = Record<LayerKey, boolean>;

export interface Zoning {
  code: string;
  use: string;
  /** Gross floor area allowed per unit of plot area (2 = 200%). */
  plotRatio: number;
  groundCoveragePct: number;
  maxFloors: number;
}

export interface FloodRisk {
  level: RiskLevel;
  /** 0 (negligible) to 100 (severe). */
  score: number;
  note: string;
}

export interface GreenCanopy {
  coverPct: number;
  /** Mean NDVI, -1 to 1. */
  ndvi: number;
}

export interface ParcelProperties {
  id: string;
  name: string;
  corridor: Corridor;
  address: string;
  /** Derived from the polygon geometry, never typed by hand. */
  areaSqm: number;
  zoning: Zoning;
  floodRisk: FloodRisk;
  greenCanopy: GreenCanopy;
}

export type ParcelFeature = Feature<Polygon, ParcelProperties>;
export type ParcelCollection = FeatureCollection<Polygon, ParcelProperties>;

/** Scalar properties for the map: MapLibre does not keep nested objects. */
export interface ParcelMapProperties {
  id: string;
  canopyPct: number;
  floodLevel: RiskLevel;
}

export interface ParcelSelection {
  id: string;
}

/** A geocoding result. */
export interface Place {
  id: string;
  name: string;
  /** Wider area, such as "Limuru, Kenya". */
  context: string;
  center: [lng: number, lat: number];
}

export interface NamedPlace {
  name: string;
}

export type AmenityKind = "mall" | "market" | "hospital" | "school";

export interface Amenity extends NamedPlace {
  kind: AmenityKind;
}

export interface Proximity {
  name: string;
  distanceM: number;
}

export interface ParcelAnalysis {
  areaAcres: number;
  buildableGfaSqm: number;
  maxFootprintSqm: number;
  road: Proximity | null;
  transit: Proximity | null;
  watercourse: Proximity | null;
  amenities: (Proximity & { kind: AmenityKind })[];
}

/** Row inserted into `public.site_pack_requests`. */
export interface SitePackRequest {
  parcel_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  message: string | null;
}
