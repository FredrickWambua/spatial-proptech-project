import { CORRIDORS } from "@/components/map/constants";
import { amenities } from "@/data/nairobiContext";
import type { ParcelFeature, Place } from "@/types/spatial";

const MAX_LANDMARKS = 4;

function containsWords(text: string, query: string): boolean {
  const haystack = text.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

/** True when every word of the query appears somewhere in the parcel's details. */
export function matchesParcel(parcel: ParcelFeature, query: string): boolean {
  const { id, name, address, corridor, zoning } = parcel.properties;
  const text = [
    id,
    id.replace("-", ""),
    name,
    address,
    corridor,
    CORRIDORS[corridor].county,
    zoning.code,
    zoning.use,
  ]
    .join(" ");
  return containsWords(text, query);
}

/** Mapped malls, hospitals and schools, which the MapTiler geocoder does not list. */
export function matchLandmarks(query: string): Place[] {
  return amenities.features
    .filter(({ properties: { name, kind } }) => containsWords(`${name} ${kind}`, query))
    .slice(0, MAX_LANDMARKS)
    .map(({ properties: { name, kind }, geometry: { coordinates } }) => ({
      id: `landmark.${name}`,
      name,
      context: kind[0].toUpperCase() + kind.slice(1),
      center: [coordinates[0], coordinates[1]],
    }));
}
