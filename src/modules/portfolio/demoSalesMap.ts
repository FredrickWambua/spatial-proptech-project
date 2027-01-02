import { polygon } from "@turf/turf";

import { areaSqm } from "@/lib/spatial";
import type { SalesMapData, SalesStatus } from "./types";

export const DEMO_SLUG = "demo";

/** Corners of the fictional estate: start, end of the first row, and far side. */
const ORIGIN = [36.682214, -1.132618];
const ALONG = [36.682848 - ORIGIN[0], -1.132242 - ORIGIN[1]];
const ACROSS = [36.68179 - ORIGIN[0], -1.131866 - ORIGIN[1]];

/** Three rows of four plots, with gaps between the rows for access roads. */
const ROWS: { letter: string; from: number; to: number; statuses: SalesStatus[] }[] = [
  { letter: "A", from: 0, to: 0.26, statuses: ["sold", "sold", "available", "reserved"] },
  {
    letter: "B",
    from: 0.36,
    to: 0.62,
    statuses: ["available", "available", "reserved", "available"],
  },
  { letter: "C", from: 0.72, to: 0.98, statuses: ["available", "sold", "available", "available"] },
];

function corner(along: number, across: number): [number, number] {
  return [
    ORIGIN[0] + ALONG[0] * along + ACROSS[0] * across,
    ORIGIN[1] + ALONG[1] * along + ACROSS[1] * across,
  ];
}

export const demoSalesMap: SalesMapData = {
  slug: DEMO_SLUG,
  organisation: "Example Developer",
  name: "Demo Ridge Gardens",
  locationLabel: "Tigoni, Kiambu County",
  brandColor: "#14532d",
  logoUrl: null,
  boundarySource: "Made up for this demo",
  boundaryDate: "2027-01-01",
  boundaryVerifiedBy: null,
  demo: true,
  plots: {
    type: "FeatureCollection",
    features: ROWS.flatMap(({ letter, from, to, statuses }) =>
      statuses.map((status, index) => {
        const start = index / statuses.length;
        const end = (index + 1) / statuses.length;
        const code = `${letter}-${index + 1}`;
        const plot = polygon([
          [
            corner(start, from),
            corner(end, from),
            corner(end, to),
            corner(start, to),
            corner(start, from),
          ],
        ]);
        return {
          ...plot,
          properties: {
            id: code,
            code,
            status,
            statusDate: "2027-01-01",
            priceKes: null,
            areaSqm: areaSqm(plot.geometry),
          },
        };
      }),
    ),
  },
};
