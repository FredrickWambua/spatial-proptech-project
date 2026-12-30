import { hasMaptilerKey, maptilerUrl } from "@/lib/maptiler";
import type { Place, SiteAddress } from "@/types/spatial";

/** Nairobi and Kiambu counties: [west, south, east, north]. */
const BOUNDS = [36.55, -1.45, 37.1, -0.95] as const;
const [WEST, SOUTH, EAST, NORTH] = BOUNDS;
/** Westlands: nearer results rank higher. */
const PROXIMITY = "36.8035,-1.2675";
const COUNTIES = ["Nairobi", "Kiambu"];
const RESULT_LIMIT = "5";
const NOMINATIM_URL = "https://nominatim.openstreetmap.org";

/** Weaker matches share only a common word such as "Hospital". */
const MIN_RELEVANCE = 0.5;

export const MIN_PLACE_QUERY = 3;

/**
 * Without a MapTiler key, lookups go to OpenStreetMap's Nominatim. Its usage policy
 * bans search-as-you-type, so callers must then wait for an explicit request.
 */
export const canSearchWhileTyping = hasMaptilerKey;

interface MaptilerFeature {
  id: string;
  text: string;
  relevance: number;
  center: [number, number];
  context?: { id: string; text: string }[];
}

interface NominatimResult {
  place_id: number;
  name: string;
  display_name: string;
  lon: string;
  lat: string;
}

interface NominatimAddress {
  road?: string;
  city_block?: string;
  neighbourhood?: string;
  suburb?: string;
  village?: string;
  town?: string;
  state?: string;
}

/** Reads a level of a result, which carries its whole hierarchy up to the country. */
function findLevel({ id, text, context = [] }: MaptilerFeature, ...types: string[]) {
  const levels = [{ id, text }, ...context];
  return (
    types
      .map((type) => levels.find((level) => level.id.startsWith(`${type}.`))?.text)
      .find((found) => found !== undefined) ?? null
  );
}

const findSuburb = (feature: MaptilerFeature) =>
  tidyArea(
    findLevel(feature, "neighbourhood", "place", "municipal_district", "joint_municipality"),
  );

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Geocoding returned ${response.status}`);
  return response.json();
}

export async function searchPlaces(query: string, signal: AbortSignal): Promise<Place[]> {
  const url = maptilerUrl(`geocoding/${encodeURIComponent(query)}.json`, {
    country: "ke",
    bbox: BOUNDS.join(","),
    proximity: PROXIMITY,
    limit: RESULT_LIMIT,
    language: "en",
  });
  if (!url) return searchNominatim(query, signal);

  const { features } = await getJson<{ features: MaptilerFeature[] }>(url, signal);
  return (
    features
      // The bounds also take in parts of neighbouring counties.
      .filter((feature) => COUNTIES.includes(findLevel(feature, "county") ?? ""))
      .filter(({ relevance }) => relevance >= MIN_RELEVANCE)
      // Parcel codes such as WL-01 would otherwise match postcodes.
      .filter(({ id }) => !id.startsWith("postal_code."))
      // Some unnamed streets are mapped with the literal name "road".
      .filter(({ text }) => text.toLowerCase() !== "road")
      .map((feature) => {
        const suburb = findSuburb(feature);
        return {
          id: feature.id,
          name: feature.text,
          context: formatAddress({
            road: null,
            suburb: suburb === feature.text ? null : suburb,
            county: findLevel(feature, "county"),
          }),
          center: feature.center,
        };
      })
  );
}

async function searchNominatim(query: string, signal: AbortSignal): Promise<Place[]> {
  const params = new URLSearchParams({
    format: "jsonv2",
    q: query,
    countrycodes: "ke",
    viewbox: [WEST, NORTH, EAST, SOUTH].join(","),
    bounded: "1",
    limit: RESULT_LIMIT,
    "accept-language": "en",
  });
  const results = await getJson<NominatimResult[]>(`${NOMINATIM_URL}/search?${params}`, signal);
  const inCounties = results.filter(({ display_name }) =>
    COUNTIES.some((county) => display_name.includes(`${county} County`) || display_name.includes(`, ${county},`)),
  );
  return inCounties.map(({ place_id, name, display_name, lon, lat }) => {
    // Some mapped names carry stray commas.
    const [first, ...rest] = display_name.split(/[,\s]*,\s*/);
    return {
      id: `nominatim.${place_id}`,
      name: name || first,
      context: rest.slice(0, 3).join(", "),
      center: [Number(lon), Number(lat)],
    };
  });
}

export async function reverseGeocode(
  [lng, lat]: [number, number],
  signal: AbortSignal,
): Promise<SiteAddress> {
  const url = maptilerUrl(`geocoding/${lng},${lat}.json`, { limit: "1", language: "en" });
  if (!url) return reverseNominatim(lng, lat, signal);

  const { features } = await getJson<{ features: MaptilerFeature[] }>(url, signal);
  const [nearest] = features;
  if (!nearest) return { road: null, suburb: null, county: null };
  const road = findLevel(nearest, "address", "road");
  return {
    // Bare route numbers such as "B32" mean little to a reader.
    road: road && !/^([A-Z]\d+|road)$/.test(road) ? road : null,
    suburb: findSuburb(nearest),
    county: findLevel(nearest, "county"),
  };
}

async function reverseNominatim(
  lng: number,
  lat: number,
  signal: AbortSignal,
): Promise<SiteAddress> {
  const params = new URLSearchParams({
    format: "jsonv2",
    lat: String(lat),
    lon: String(lng),
    zoom: "17",
    "accept-language": "en",
  });
  const { address = {} } = await getJson<{ address?: NominatimAddress }>(
    `${NOMINATIM_URL}/reverse?${params}`,
    signal,
  );
  const { road, city_block, neighbourhood, suburb, village, town, state } = address;
  return {
    road: road ?? null,
    suburb: tidyArea(city_block ?? neighbourhood ?? village ?? suburb ?? town ?? null),
    county: tidyArea(state ?? null),
  };
}

/** "Karura sublocation" reads better as "Karura". */
function tidyArea(name: string | null): string | null {
  return name?.replace(/ (sublocation|location|division|ward|county)$/i, "") ?? null;
}

/** Empty when nothing is known about the point. */
export function formatAddress({ road, suburb, county }: SiteAddress): string {
  return [road, suburb, county && `${county} County`].filter(Boolean).join(", ");
}
