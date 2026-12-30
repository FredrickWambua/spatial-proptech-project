import { CORRIDORS } from "@/components/map/constants";
import type { ParcelFeature } from "@/types/spatial";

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
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
