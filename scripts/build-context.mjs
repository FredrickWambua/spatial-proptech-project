/**
 * Rebuilds the reference geometry from OpenStreetMap: `npm run build:context`
 *
 *   src/data/nairobiContext.ts        roads, watercourses, stops and landmarks
 *   public/data/watercourse-bands.geojson   dissolved watercourse buffers
 *   public/data/transit-bands.geojson    dissolved transit stop buffers
 *
 * The buffers are built here because dissolving them takes seconds, which would
 * freeze the page. Rerun after changing the band sizes in constants.ts.
 */
import { readFile, writeFile } from "node:fs/promises";
import { distance, lineString, simplify, truncate } from "@turf/turf";
import { bufferBands } from "../src/lib/spatial.ts";
import { CONTEXT_BOUNDS, WATERCOURSE_BANDS_M, TRANSIT_BANDS_M } from "../src/components/map/constants.ts";

const [WEST, SOUTH, EAST, NORTH] = CONTEXT_BOUNDS;
// Overpass puts latitude first.
const BBOX = [SOUTH, WEST, NORTH, EAST].join(",");
const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const CONTEXT_FILE = new URL("../src/data/nairobiContext.ts", import.meta.url);
const PUBLIC_DATA = new URL("../public/data/", import.meta.url);

const ROAD_NAMES = [
  "Waiyaki Way", "Ngong Road", "Argwings Kodhek Road", "Lower Kabete Road", "James Gichuru Road",
  "Ring Road Westlands", "Ring Road Kilimani", "Ring Road Kileleshwa", "Ring Road Parklands",
  "Loresho Ridge", "Gitanga Road", "Peponi Road", "Naivasha Road", "Northern Bypass",
  "Southern Bypass", "Eastern Bypass", "Nairobi Western Bypass", "Waiyaki Red Hill Link Road",
  "Red Hill Road", "Limuru Road", "Kiambu Road", "Kiambu-Limuru Road", "Banana-Raini Road",
  "Ruiru-Kiambu Road", "Thogoto-Thigio-Limuru Road", "Ruaka Road", "Runda Road",
  "United Nations Avenue", "Langata Road", "Magadi Road", "Dagoretti Road", "Thika Road",
  "Outer Ring Road", "Mombasa Road",
];
const RENAMED = {
  "Nairobi Western Bypass": "Western Bypass",
  "Waiyaki Red Hill Link Road": "Red Hill Link Road",
};

// Hand-picked; coordinates are the OpenStreetMap feature centres.
const AMENITIES = [
  ["Sarit Centre", "mall", [36.80212, -1.26125]],
  ["Westgate Shopping Mall", "mall", [36.80286, -1.25655]],
  ["Yaya Centre", "mall", [36.78758, -1.29348]],
  ["Prestige Plaza", "mall", [36.78667, -1.30014]],
  ["ABC Place", "mall", [36.77607, -1.25948]],
  ["Lavington Mall", "mall", [36.77013, -1.28004]],
  ["The Junction Mall", "mall", [36.76181, -1.2981]],
  ["Two Rivers Mall", "mall", [36.79489, -1.21086]],
  ["Village Market", "mall", [36.80494, -1.22897]],
  ["Rosslyn Riviera Mall", "mall", [36.79944, -1.21601]],
  ["Ciata City Mall", "mall", [36.83899, -1.2266]],
  ["Ridgeways Mall", "mall", [36.83993, -1.22547]],
  ["The Hub Karen", "mall", [36.70374, -1.32041]],
  ["The Waterfront Karen", "mall", [36.71489, -1.32973]],
  ["Galleria Mall", "mall", [36.76646, -1.34293]],
  ["Kangemi Market", "market", [36.74831, -1.26456]],
  ["MP Shah Hospital", "hospital", [36.81114, -1.26457]],
  ["Nairobi Hospital", "hospital", [36.804, -1.2953]],
  ["Aga Khan University Hospital", "hospital", [36.82385, -1.26171]],
  ["Karen Hospital", "hospital", [36.72611, -1.336]],
  ["Kiambu Level 5 Hospital", "hospital", [36.83021, -1.17142]],
  ["Tigoni Level 4 Hospital", "hospital", [36.66879, -1.1287]],
  ["Loresho Primary School", "school", [36.74837, -1.25109]],
  ["Kilimani Primary School", "school", [36.78357, -1.29248]],
  ["International School of Kenya", "school", [36.76551, -1.23093]],
  ["Brookhouse School Karen", "school", [36.76302, -1.34524]],
  ["Brookhouse School Runda", "school", [36.82272, -1.20525]],
];

async function overpass(statements, output) {
  const query = `[out:json][timeout:90][bbox:${BBOX}];(${statements});${output}`;
  const response = await fetch(OVERPASS_URL, {
    method: "POST",
    headers: { "User-Agent": "spatial-demo/0.1" },
    body: new URLSearchParams({ data: query }),
  });
  if (!response.ok) throw new Error(`Overpass returned ${response.status}`);
  const { elements, remark } = await response.json();
  if (remark) throw new Error(`Overpass: ${remark}`);
  if (elements.length === 0) throw new Error("Overpass returned nothing");
  return elements;
}

const round = (value) => Number(value.toFixed(5));

/** Joins OSM's short segments end to end, per name, then simplifies them. */
function joinLines(ways, nameOf, tolerance) {
  const byName = new Map();
  for (const way of ways) {
    const name = nameOf(way);
    const coords = way.geometry.map((p) => [round(p.lon), round(p.lat)]);
    byName.set(name, [...(byName.get(name) ?? []), coords]);
  }
  return [...byName].flatMap(([name, lines]) => {
    const joined = [];
    while (lines.length > 0) {
      let line = lines.pop();
      for (;;) {
        const [start, end] = [String(line[0]), String(line.at(-1))];
        const index = lines.findIndex((l) => String(l[0]) === end || String(l.at(-1)) === start);
        if (index === -1) break;
        const [next] = lines.splice(index, 1);
        line = String(next[0]) === end ? [...line, ...next.slice(1)] : [...next, ...line.slice(1)];
      }
      joined.push(line);
    }
    return joined
      .filter((line) => new Set(line.map(String)).size > 1)
      .map((line) => [name, simplify(lineString(line), { tolerance }).geometry.coordinates]);
  });
}

function toStops(nodes) {
  const stops = [];
  for (const { tags, lon, lat } of nodes) {
    const full = (tags.name ?? "Stop").replace(/\s+(bus stop|bus stage)$/i, "").trim();
    const name = /^(bus )?(stop|stage)$/i.test(full)
      ? "Unnamed stop"
      : full.length > 28
        ? full.split("/")[0].trim()
        : full;
    const at = [round(lon), round(lat)];
    // Opposite sides of a road are mapped as two stops.
    const seen = stops.some(
      ([other, coords]) => other === name && distance(coords, at, { units: "meters" }) < 250,
    );
    if (!seen) stops.push([name, at]);
  }
  return stops;
}

const roadWays = await overpass(
  `way[highway~"^(motorway|trunk|primary|secondary|tertiary)$"][name~"^(${ROAD_NAMES.join("|")})$",i];`,
  "out tags geom;",
);
const waterWays = await overpass(`way[waterway~"^(river|stream)$"][!tunnel];`, "out tags geom;");
const stopNodes = await overpass("node[highway=bus_stop];node[public_transport=platform][bus=yes];", "out;");

const canonical = new Map(ROAD_NAMES.map((name) => [name.toLowerCase(), RENAMED[name] ?? name]));
const roads = joinLines(roadWays, (way) => canonical.get(way.tags.name.toLowerCase()), 0.0001);
const watercourses = joinLines(
  waterWays,
  (way) => way.tags.name ?? `Unnamed ${way.tags.waterway}`,
  0.00005,
);
const stops = toStops(stopNodes);
const rows = (list) => list.map((row) => `  ${JSON.stringify(row)},`).join("\n");

const extracted = new Date().toISOString().slice(0, 10);

await writeFile(
  CONTEXT_FILE,
  `/**
 * Generated by scripts/build-context.mjs on ${extracted}. Do not edit by hand.
 *
 * Reference geometry for Nairobi and southern Kiambu (36.63, -1.38 to 36.96, -1.08),
 * © OpenStreetMap contributors, ODbL. Coordinates are [longitude, latitude].
 */
import { featureCollection, lineString, point } from "@turf/turf";
import type { FeatureCollection, LineString, Point } from "geojson";
import type { Amenity, AmenityKind, NamedPlace } from "@/types/spatial";

/** Date the OpenStreetMap data was extracted. */
export const CONTEXT_VERSION = "${extracted}";

type NamedLine = [name: string, coordinates: [number, number][]];

const toLines = (lines: NamedLine[]): FeatureCollection<LineString, NamedPlace> =>
  featureCollection(lines.map(([name, coords]) => lineString(coords, { name })));

const ROADS: NamedLine[] = [
${rows(roads)}
];

const WATERCOURSES: NamedLine[] = [
${rows(watercourses)}
];

const TRANSIT_STOPS: [name: string, coordinates: [number, number]][] = [
${rows(stops)}
];

const AMENITIES: [name: string, kind: AmenityKind, coordinates: [number, number]][] = [
${rows(AMENITIES)}
];

export const majorRoads = toLines(ROADS);
export const watercourses = toLines(WATERCOURSES);
export const transitStops: FeatureCollection<Point, NamedPlace> = featureCollection(
  TRANSIT_STOPS.map(([name, coords]) => point(coords, { name })),
);
export const amenities: FeatureCollection<Point, Amenity> = featureCollection(
  AMENITIES.map(([name, kind, coords]) => point(coords, { name, kind })),
);
`,
);

const context = await import(CONTEXT_FILE.href);
// Widest first, so the narrow band is drawn on top.
const bands = {
  "watercourse-bands.geojson": bufferBands(context.watercourses, [
    WATERCOURSE_BANDS_M.outer,
    WATERCOURSE_BANDS_M.inner,
  ]),
  "transit-bands.geojson": bufferBands(context.transitStops, [TRANSIT_BANDS_M.far, TRANSIT_BANDS_M.near]),
};
for (const [file, collection] of Object.entries(bands)) {
  // About 3 m, invisible next to a 30 m band, and it halves the download.
  const light = truncate(simplify(collection, { tolerance: 0.00003 }), { precision: 5 });
  await writeFile(new URL(file, PUBLIC_DATA), JSON.stringify(light));
}

const missing = ROAD_NAMES.filter(
  (name) => !roads.some(([road]) => road === (RENAMED[name] ?? name)),
);
console.log(`${roads.length} road lines, ${watercourses.length} watercourses, ${stops.length} stops`);
if (missing.length > 0) console.warn(`No geometry found for: ${missing.join(", ")}`);
for (const file of [CONTEXT_FILE, ...Object.keys(bands).map((f) => new URL(f, PUBLIC_DATA))]) {
  console.log(file.pathname.split("/").slice(-3).join("/"), `${Math.round((await readFile(file)).length / 1024)} KB`);
}
