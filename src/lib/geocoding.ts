import { maptilerUrl } from "@/lib/maptiler";
import type { Place } from "@/types/spatial";

/** Nairobi and Kiambu counties: [west, south, east, north]. */
const BOUNDS = [36.55, -1.45, 37.1, -0.95] as const;
const [WEST, SOUTH, EAST, NORTH] = BOUNDS;
/** Ranks results near the corridors above those at the edges. */
const PROXIMITY = "36.79,-1.23";

export const MIN_PLACE_QUERY = 3;

interface GeocodingResponse {
  features: { id: string; text: string; place_name: string; center: [number, number] }[];
}

/** Returns nothing when no MapTiler key is configured. */
export async function searchPlaces(query: string, signal: AbortSignal): Promise<Place[]> {
  const url = maptilerUrl(`geocoding/${encodeURIComponent(query)}.json`, {
    bbox: BOUNDS.join(","),
    proximity: PROXIMITY,
    country: "ke",
    language: "en",
    limit: "5",
  });
  if (!url) return [];
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Geocoding returned ${response.status}`);
  const { features }: GeocodingResponse = await response.json();
  return (
    features
      // The API keeps large areas that only touch the bounds, such as Nakuru county.
      .filter(({ center: [lng, lat] }) => lng >= WEST && lng <= EAST && lat >= SOUTH && lat <= NORTH)
      // Parcel codes such as WL-01 would otherwise match postcodes.
      .filter(({ id }) => !id.startsWith("postal_code."))
      .map(({ id, text, place_name, center }) => ({
        id,
        name: text,
        context: place_name.replace(`${text}, `, ""),
        center,
      }))
  );
}
