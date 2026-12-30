/**
 * Demo parcels. The outlines sit on real blocks but are not cadastral
 * boundaries, and the zoning, flood and canopy figures are illustrative.
 * Replace with a PostGIS query once parcel data is in Supabase.
 */
import { areaSqm } from "@/lib/spatial";
import type { ParcelCollection, ParcelProperties } from "@/types/spatial";

type ParcelSeed = Omit<ParcelProperties, "areaSqm"> & {
  /** Closed exterior ring, [longitude, latitude]. */
  ring: [number, number][];
};

const SEEDS: ParcelSeed[] = [
  {
    id: "WL-01",
    name: "Mpaka Road Corner",
    corridor: "Westlands & Riverside",
    address: "Off Mpaka Road, Westlands",
    zoning: { code: "C2", use: "Commercial / mixed use", plotRatio: 5, groundCoveragePct: 60, maxFloors: 20 },
    floodRisk: { level: "moderate", score: 46, note: "Storm drain within 100 m; surface ponding possible in the long rains." },
    greenCanopy: { coverPct: 9, ndvi: 0.18 },
    ring: [[36.807381, -1.2619], [36.807566, -1.261561], [36.807127, -1.261296], [36.806926, -1.261627], [36.807381, -1.2619]],
  },
  {
    id: "WL-02",
    name: "Riverside Edge",
    corridor: "Westlands & Riverside",
    address: "Off Riverside Drive, Westlands",
    zoning: { code: "R3", use: "Medium-density residential", plotRatio: 1.5, groundCoveragePct: 35, maxFloors: 6 },
    floodRisk: { level: "high", score: 81, note: "Part of the plot falls inside the 30 m river buffer; expect a riparian setback." },
    greenCanopy: { coverPct: 52, ndvi: 0.61 },
    ring: [[36.786821, -1.267625], [36.786917, -1.267334], [36.786506, -1.267175], [36.786393, -1.267459], [36.786821, -1.267625]],
  },
  {
    id: "KL-01",
    name: "Menelik Road Acre",
    corridor: "Kilimani & Lavington",
    address: "Near Menelik Road, Kilimani",
    zoning: { code: "R4", use: "High-density residential", plotRatio: 3, groundCoveragePct: 45, maxFloors: 14 },
    floodRisk: { level: "low", score: 18, note: "No mapped watercourse nearby; standard stormwater design applies." },
    greenCanopy: { coverPct: 34, ndvi: 0.44 },
    ring: [[36.784585, -1.293727], [36.784576, -1.293341], [36.783793, -1.293332], [36.783784, -1.293718], [36.784585, -1.293727]],
  },
  {
    id: "KL-02",
    name: "Ngong Road Infill",
    corridor: "Kilimani & Lavington",
    address: "North of Ngong Road, Kilimani",
    zoning: { code: "MU1", use: "Mixed use, transit corridor", plotRatio: 3.5, groundCoveragePct: 50, maxFloors: 16 },
    floodRisk: { level: "low", score: 27, note: "Kirimiri stream is about 300 m away; low direct exposure." },
    greenCanopy: { coverPct: 16, ndvi: 0.26 },
    ring: [[36.795208, -1.298662], [36.795199, -1.29832], [36.794767, -1.298311], [36.794758, -1.298653], [36.795208, -1.298662]],
  },
  {
    id: "LR-01",
    name: "Makupa Lane Garden Plot",
    corridor: "Westlands & Riverside",
    address: "Makupa Lane, Loresho",
    zoning: { code: "R1", use: "Low-density residential", plotRatio: 0.5, groundCoveragePct: 25, maxFloors: 2 },
    floodRisk: { level: "low", score: 12, note: "Ridge-top position with good natural drainage." },
    greenCanopy: { coverPct: 63, ndvi: 0.68 },
    ring: [[36.755249, -1.249045], [36.75524, -1.248613], [36.754539, -1.248604], [36.75453, -1.249036], [36.755249, -1.249045]],
  },
  {
    id: "LR-02",
    name: "Kibagare Way Homestead",
    corridor: "Westlands & Riverside",
    address: "Kibagare Way, Loresho",
    zoning: { code: "R2", use: "Low-density residential, townhouses", plotRatio: 0.75, groundCoveragePct: 35, maxFloors: 4 },
    floodRisk: { level: "low", score: 21, note: "No mapped watercourse nearby; standard stormwater design applies." },
    greenCanopy: { coverPct: 47, ndvi: 0.55 },
    ring: [[36.763172, -1.254464], [36.763072, -1.253952], [36.762495, -1.254045], [36.762577, -1.25456], [36.763172, -1.254464]],
  },
  {
    id: "KR-01",
    name: "Karen Acre",
    corridor: "Karen",
    address: "Off Langata Road, Karen",
    zoning: { code: "R1", use: "Low-density residential, gated villas", plotRatio: 0.4, groundCoveragePct: 25, maxFloors: 2 },
    floodRisk: { level: "low", score: 14, note: "No mapped watercourse nearby; standard stormwater design applies." },
    greenCanopy: { coverPct: 58, ndvi: 0.64 },
    ring: [[36.710559, -1.327095], [36.71055, -1.326574], [36.709966, -1.326556], [36.709948, -1.327086], [36.710559, -1.327095]],
  },
  {
    id: "RG-01",
    name: "Runda River Plot",
    corridor: "Runda & Gigiri",
    address: "Ruaka Road, Runda",
    zoning: { code: "R1", use: "Low-density residential, diplomatic quarter", plotRatio: 0.5, groundCoveragePct: 30, maxFloors: 2 },
    floodRisk: { level: "moderate", score: 38, note: "Ruiruaka River is about 120 m away, just outside the 100 m buffer." },
    greenCanopy: { coverPct: 49, ndvi: 0.57 },
    ring: [[36.815906, -1.22132], [36.816266, -1.221311], [36.816284, -1.220888], [36.815915, -1.22087], [36.815906, -1.22132]],
  },
  {
    id: "RK-01",
    name: "Kasarini Mixed-Use Site",
    corridor: "Ruaka & Kiambu Rd",
    address: "Kasarini Road, off Kiambu Road",
    zoning: { code: "MU2", use: "High-density mixed use", plotRatio: 4, groundCoveragePct: 55, maxFloors: 15 },
    floodRisk: { level: "moderate", score: 47, note: "Satellite imagery shows ponds beside the plot; check drainage and ground levels." },
    greenCanopy: { coverPct: 21, ndvi: 0.33 },
    ring: [[36.826177, -1.201258], [36.826385, -1.200879], [36.82595, -1.200608], [36.825714, -1.20098], [36.826177, -1.201258]],
  },
  {
    id: "TG-01",
    name: "Tigoni Ridge Estate",
    corridor: "Tigoni & Red Hill",
    address: "Off Saint George's Road, Tigoni",
    zoning: { code: "R1", use: "Low-density residential, gated villas", plotRatio: 0.3, groundCoveragePct: 20, maxFloors: 2 },
    floodRisk: { level: "low", score: 11, note: "Ridge position, more than 500 m from the nearest mapped watercourse." },
    greenCanopy: { coverPct: 71, ndvi: 0.74 },
    ring: [[36.682214, -1.132618], [36.682848, -1.132242], [36.682446, -1.131509], [36.68179, -1.131866], [36.682214, -1.132618]],
  },
];

export const mockNairobiParcels: ParcelCollection = {
  type: "FeatureCollection",
  features: SEEDS.map(({ ring, ...properties }) => {
    const geometry = { type: "Polygon" as const, coordinates: [ring] };
    return {
      type: "Feature",
      id: properties.id,
      geometry,
      properties: { ...properties, areaSqm: Math.round(areaSqm(geometry)) },
    };
  }),
};
