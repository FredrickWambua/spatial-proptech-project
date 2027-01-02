import type { FeatureCollection, Polygon } from "geojson";

export type SalesStatus = "available" | "reserved" | "sold";

export interface Plot {
  /** Same as `code`: the map layers look features up by `id`. */
  id: string;
  code: string;
  status: SalesStatus;
  /** Date the sales details last changed, as YYYY-MM-DD. */
  statusDate: string;
  priceKes: number | null;
  areaSqm: number;
}

/** A published sales map: only what every visitor may see. */
export interface SalesMapData {
  slug: string;
  organisation: string;
  name: string;
  locationLabel: string | null;
  /** #rrggbb */
  brandColor: string;
  logoUrl: string | null;
  boundarySource: string;
  /** YYYY-MM-DD */
  boundaryDate: string;
  /** The licensed professional who confirmed the outlines, if any. */
  boundaryVerifiedBy: string | null;
  /** Fictional: labelled as a demo, and enquiries are not sent. */
  demo: boolean;
  plots: FeatureCollection<Polygon, Plot>;
}
