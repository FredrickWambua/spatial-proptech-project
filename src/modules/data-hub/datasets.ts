import { CONTEXT_VERSION } from "@/data/nairobiContext";

/**
 * Verified source: unchanged from an authoritative body, or confirmed by a named licensed
 * professional. Derived: calculated by us. Unverified: everything else.
 */
export type QualityState = "Verified source" | "Derived" | "Unverified";

export interface Dataset {
  name: string;
  source: string;
  dataset_version: string;
  quality_state: Exclude<QualityState, "Derived">;
  limitations: string;
}

const OSM = "OpenStreetMap contributors (ODbL)";
const OSM_EXTRACT = `Extracted ${CONTEXT_VERSION}`;
const EDGE_NOTE = "Near the edge of the mapped area, closer features may be missing.";

export const DATASETS = {
  roads: {
    name: "Major roads",
    source: OSM,
    dataset_version: OSM_EXTRACT,
    quality_state: "Unverified",
    limitations: `Only selected named major roads are included, so a smaller road may be closer. ${EDGE_NOTE}`,
  },
  watercourses: {
    name: "Mapped watercourses",
    source: OSM,
    dataset_version: OSM_EXTRACT,
    quality_state: "Unverified",
    limitations: `Ponds, drains, piped channels and many small streams are missing. ${EDGE_NOTE}`,
  },
  transitStops: {
    name: "Transit stops",
    source: OSM,
    dataset_version: OSM_EXTRACT,
    quality_state: "Unverified",
    limitations: `Many stops are not mapped, especially outside central Nairobi. ${EDGE_NOTE}`,
  },
  landmarks: {
    name: "Landmarks",
    source: OSM,
    dataset_version: "27 landmarks selected in December 2026",
    quality_state: "Unverified",
    limitations: "A hand-picked list, so a closer shop, hospital or school may exist.",
  },
  baseFeatures: {
    name: "Buildings and vegetation",
    source: "OpenFreeMap, from OpenStreetMap contributors (ODbL)",
    dataset_version: "OpenFreeMap's current release when viewed; not fixed to a date",
    quality_state: "Unverified",
    limitations: "Coverage varies by area, and recent changes may be missing.",
  },
  demoParcels: {
    name: "Demo parcels",
    source: "Made up for this demo",
    dataset_version: "Demo set, December 2026",
    quality_state: "Unverified",
    limitations: "The demo parcel is fictional and does not describe a real plot, owner or approval.",
  },
} satisfies Record<string, Dataset>;
