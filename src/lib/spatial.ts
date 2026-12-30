import {
  area,
  buffer,
  centroid,
  convertArea,
  distance,
  featureCollection,
  pointToLineDistance,
  union,
} from "@turf/turf";
import type {
  Feature,
  FeatureCollection,
  Geometry,
  LineString,
  MultiPolygon,
  Point,
  Polygon,
} from "geojson";
import type {
  Amenity,
  NamedPlace,
  ParcelAnalysis,
  ParcelFeature,
  Proximity,
  RiparianStatus,
  SiteAnalysis,
} from "@/types/spatial";

export function areaSqm(geometry: Polygon): number {
  return area(geometry);
}

export function sqmToAcres(sqm: number): number {
  return convertArea(sqm, "meters", "acres");
}

export function parcelCenter(parcel: ParcelFeature): [number, number] {
  const [lng, lat] = centroid(parcel).geometry.coordinates;
  return [lng, lat];
}

function byDistance(a: Proximity, b: Proximity) {
  return a.distanceM - b.distanceM;
}

export function nearestLine(
  from: [number, number],
  lines: FeatureCollection<LineString, NamedPlace>,
): Proximity | null {
  const ranked = lines.features
    .map((line) => ({
      name: line.properties.name,
      distanceM: pointToLineDistance(from, line, { units: "meters" }),
    }))
    .sort(byDistance);
  return ranked[0] ?? null;
}

export function rankPoints<P extends NamedPlace>(
  from: [number, number],
  points: FeatureCollection<Point, P>,
): (P & Proximity)[] {
  return points.features
    .map((place) => ({
      ...place.properties,
      distanceM: distance(from, place, { units: "meters" }),
    }))
    .sort(byDistance);
}

/** Buffers every feature and dissolves the overlaps into one shape. */
export function dissolvedBuffer(
  features: FeatureCollection<Geometry>,
  radiusM: number,
): Feature<Polygon | MultiPolygon> | null {
  const buffered = buffer(features, radiusM, { units: "meters", steps: 8 });
  if (!buffered || buffered.features.length === 0) return null;
  if (buffered.features.length === 1) return buffered.features[0];
  return union(buffered);
}

/** Dissolved buffers at several radii, each tagged with its `radiusM`. */
export function bufferBands(
  features: FeatureCollection<Geometry>,
  radiiM: number[],
): FeatureCollection<Polygon | MultiPolygon, { radiusM: number }> {
  return featureCollection(
    radiiM.flatMap((radiusM) => {
      const shape = dissolvedBuffer(features, radiusM);
      return shape ? [{ ...shape, properties: { radiusM } }] : [];
    }),
  );
}

interface AnalysisContext {
  roads: FeatureCollection<LineString, NamedPlace>;
  watercourses: FeatureCollection<LineString, NamedPlace>;
  transitStops: FeatureCollection<Point, NamedPlace>;
  amenities: FeatureCollection<Point, Amenity>;
}

/** Distances are straight-line, measured from the parcel centroid. */
export function analyseParcel(
  parcel: ParcelFeature,
  context: AnalysisContext,
): ParcelAnalysis {
  const center = parcelCenter(parcel);
  const { areaSqm: plotSqm, zoning } = parcel.properties;
  return {
    areaAcres: sqmToAcres(plotSqm),
    buildableGfaSqm: plotSqm * zoning.plotRatio,
    maxFootprintSqm: plotSqm * (zoning.groundCoveragePct / 100),
    road: nearestLine(center, context.roads),
    transit: rankPoints(center, context.transitStops)[0] ?? null,
    watercourse: nearestLine(center, context.watercourses),
    amenities: rankPoints(center, context.amenities).slice(0, 3),
  };
}

function riparianStatus(
  distanceM: number,
  bandsM: { high: number; moderate: number },
): RiparianStatus {
  if (distanceM <= bandsM.high) return "high";
  if (distanceM <= bandsM.moderate) return "moderate";
  return "clear";
}

export function analyseSite(
  center: [number, number],
  context: AnalysisContext & { riparianBandsM: { high: number; moderate: number } },
): SiteAnalysis {
  const watercourse = nearestLine(center, context.watercourses);
  const landmarks = rankPoints(center, context.amenities);
  return {
    road: nearestLine(center, context.roads),
    transit: rankPoints(center, context.transitStops)[0] ?? null,
    watercourse,
    riparian: riparianStatus(watercourse?.distanceM ?? Infinity, context.riparianBandsM),
    retail: landmarks.filter(({ kind }) => kind === "mall" || kind === "market").slice(0, 2),
    medical: landmarks.filter(({ kind }) => kind === "hospital").slice(0, 2),
  };
}

export function isWithin(
  [lng, lat]: [number, number],
  [west, south, east, north]: readonly [number, number, number, number],
): boolean {
  return lng >= west && lng <= east && lat >= south && lat <= north;
}

export function formatDistance(meters: number): string {
  // Exact when close, so the figure never contradicts the 30 m buffer check.
  if (meters < 100) return `${Math.round(meters)} m`;
  return meters < 1000
    ? `${Math.round(meters / 10) * 10} m`
    : `${(meters / 1000).toFixed(1)} km`;
}
