import type { Polygon } from "geojson";

import type { Plot, SalesMapData } from "./types";

/** What the database's sales map functions return. */
export type SalesMapRow = Omit<SalesMapData, "demo" | "plots"> & {
  plots: (Omit<Plot, "id"> & { geometry: Polygon })[];
};

export function toSalesMapData({ plots, ...map }: SalesMapRow): SalesMapData {
  return {
    ...map,
    demo: false,
    plots: {
      type: "FeatureCollection",
      features: plots.map(({ geometry, ...plot }) => ({
        type: "Feature",
        geometry,
        properties: { id: plot.code, ...plot },
      })),
    },
  };
}
