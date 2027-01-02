import {
  area,
  booleanIntersects,
  buffer,
  centroid,
  convertArea,
  distance,
  featureCollection,
  lineString,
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
  SiteAnalysis,
  WatercourseBand,
} from "@/types/spatial";

export function areaSqm(geometry: Polygon): number {
  return area(geometry);
}

export function sqmToAcres(sqm: number): number {
  return convertArea(sqm, "meters", "acres");
}

export function parcelCenter(parcel: Feature<Polygon>): [number, number] {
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

/** Shortest distance between a plot and a line, 0 if they touch. */
function plotToLineDistance(plot: Polygon, line: Feature<LineString>): number {
  if (booleanIntersects(plot, line)) return 0;
  const ring = plot.coordinates[0];
  const edge = lineString(ring);
  // Two lines that do not cross are closest at a corner of one of them.
  return Math.min(
    ...ring.map((corner) => pointToLineDistance(corner, line, { units: "meters" })),
    ...line.geometry.coordinates.map((corner) =>
      pointToLineDistance(corner, edge, { units: "meters" }),
    ),
  );
}

/** Nearest line to the edge of a plot. */
export function nearestLineToPlot(
  parcel: Feature<Polygon>,
  lines: FeatureCollection<LineString, NamedPlace>,
): Proximity | null {
  const center = parcelCenter(parcel);
  const nearest = nearestLine(center, lines);
  if (!nearest) return null;
  const reachM = Math.max(
    ...parcel.geometry.coordinates[0].map((corner) =>
      distance(center, corner, { units: "meters" }),
    ),
  );
  // Only lines this close to the centre can be nearest to the edge. The extra metre covers rounding.
  const candidates = lines.features.filter(
    (line) =>
      pointToLineDistance(center, line, { units: "meters" }) <= nearest.distanceM + reachM + 1,
  );
  const ranked = candidates
    .map((line) => ({
      name: line.properties.name,
      distanceM: plotToLineDistance(parcel.geometry, line),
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
  watercourseBandsM: { inner: number; outer: number };
}

/** Distances are straight-line, from the plot centre except where noted. */
export function analyseParcel(
  parcel: ParcelFeature,
  context: AnalysisContext,
): ParcelAnalysis {
  const center = parcelCenter(parcel);
  const { areaSqm: plotSqm, zoning } = parcel.properties;
  const watercourse = nearestLineToPlot(parcel, context.watercourses);
  return {
    areaAcres: sqmToAcres(plotSqm),
    buildableGfaSqm: plotSqm * zoning.plotRatio,
    maxFootprintSqm: plotSqm * (zoning.groundCoveragePct / 100),
    road: nearestLine(center, context.roads),
    transit: rankPoints(center, context.transitStops)[0] ?? null,
    watercourse,
    watercourseBand: watercourseBand(watercourse, context.watercourseBandsM),
    amenities: rankPoints(center, context.amenities).slice(0, 3),
  };
}

function watercourseBand(
  watercourse: Proximity | null,
  { inner, outer }: AnalysisContext["watercourseBandsM"],
): WatercourseBand | null {
  if (!watercourse) return null;
  if (watercourse.distanceM <= inner) return "inner";
  return watercourse.distanceM <= outer ? "outer" : "outside";
}

export function analyseSite(
  center: [number, number],
  context: AnalysisContext,
): SiteAnalysis {
  const watercourse = nearestLine(center, context.watercourses);
  const landmarks = rankPoints(center, context.amenities);
  return {
    road: nearestLine(center, context.roads),
    transit: rankPoints(center, context.transitStops)[0] ?? null,
    watercourse,
    watercourseBand: watercourseBand(watercourse, context.watercourseBandsM),
    retail: landmarks.filter(({ kind }) => kind === "mall" || kind === "market").slice(0, 2),
    medical: landmarks.filter(({ kind }) => kind === "hospital").slice(0, 2),
  };
}

/** As analyseSite from the centre of a plot, but measuring watercourses from its edge. */
export function analysePlot(plot: Feature<Polygon>, context: AnalysisContext): SiteAnalysis {
  const watercourse = nearestLineToPlot(plot, context.watercourses);
  return {
    ...analyseSite(parcelCenter(plot), context),
    watercourse,
    watercourseBand: watercourseBand(watercourse, context.watercourseBandsM),
  };
}

export function isWithin(
  [lng, lat]: [number, number],
  [west, south, east, north]: readonly [number, number, number, number],
): boolean {
  return lng >= west && lng <= east && lat >= south && lat <= north;
}

export function formatDistance(meters: number): string {
  // Exact when close, so the figure never contradicts the 30 m screening distance.
  if (meters < 100) return `${Math.round(meters)} m`;
  return meters < 1000
    ? `${Math.round(meters / 10) * 10} m`
    : `${(meters / 1000).toFixed(1)} km`;
}
