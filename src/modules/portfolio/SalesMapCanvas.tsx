"use client";

import { useEffect, useRef, useState } from "react";
import { bbox } from "@turf/turf";
import { Layer, Marker, Source, type MapRef } from "react-map-gl/maplibre";

import { BaseMap } from "@/components/map/BaseMap";
import { LAYER_IDS, OVERLAY_THEME, SOURCE_IDS } from "@/components/map/constants";
import { parcelCenter } from "@/lib/spatial";
import type { BasemapMode, LayerVisibility } from "@/types/spatial";
import { SALES_STATUS, SALES_STATUSES } from "./status";
import type { SalesMapData, SalesStatus } from "./types";

const PLOT_ZOOM = 18;
const WIDE_PX = 768;
const PANEL_WIDTH_PX = 300;
const DRAWER_WIDTH_PX = 440;
const PHONE_PANEL_HEIGHT_PX = 190;
const MARGIN_PX = 40;

/** Keeps the plots clear of the floating panel and the drawer. */
function panelPadding(drawerOpen: boolean) {
  const wide = window.innerWidth >= WIDE_PX;
  return {
    top: wide ? MARGIN_PX : PHONE_PANEL_HEIGHT_PX,
    bottom: MARGIN_PX,
    left: wide ? PANEL_WIDTH_PX + MARGIN_PX : MARGIN_PX,
    right: drawerOpen && window.innerWidth >= 1024 ? DRAWER_WIDTH_PX : MARGIN_PX,
  };
}

interface SalesMapCanvasProps {
  plots: SalesMapData["plots"];
  basemap: BasemapMode;
  layers: LayerVisibility;
  /** Dims every plot with another status. */
  highlighted: SalesStatus | null;
  selectedCode: string | null;
  onSelect: (code: string | null) => void;
}

export default function SalesMapCanvas({
  plots,
  basemap,
  layers,
  highlighted,
  selectedCode,
  onSelect,
}: SalesMapCanvasProps) {
  const mapRef = useRef<MapRef>(null);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const theme = OVERLAY_THEME[basemap];
  const [initialView] = useState(() => {
    const [west, south, east, north] = bbox(plots);
    return {
      bounds: [west, south, east, north] as [number, number, number, number],
      fitBoundsOptions: { padding: panelPadding(false), maxZoom: PLOT_ZOOM },
    };
  });
  // Inside another page, plain scrolling must move that page, not the map.
  const [embedded] = useState(() => window.self !== window.top);

  useEffect(() => {
    const plot = plots.features.find(({ properties }) => properties.code === selectedCode);
    const map = mapRef.current;
    if (!plot || !map) return;
    map.flyTo({
      center: parcelCenter(plot),
      zoom: Math.max(map.getZoom(), PLOT_ZOOM),
      padding: panelPadding(true),
      duration: 1200,
    });
  }, [selectedCode, plots]);

  return (
    <BaseMap
      mapRef={mapRef}
      basemap={basemap}
      layers={layers}
      initialViewState={initialView}
      cursor={hoveredCode ? "pointer" : "grab"}
      cooperativeGestures={embedded}
      onClick={(event) => {
        // Labels sit inside the map, so it hears their clicks too.
        if (event.originalEvent.target !== event.target.getCanvas()) return;
        const id: unknown = event.features?.[0]?.properties.id;
        onSelect(typeof id === "string" ? id : null);
      }}
      onParcelHover={setHoveredCode}
    >
      <Source id={SOURCE_IDS.parcels} type="geojson" data={plots}>
        <Layer
          id={LAYER_IDS.parcelFill}
          type="fill"
          paint={{
            "fill-color": [
              "match",
              ["get", "status"],
              "available",
              SALES_STATUS.available.color,
              "reserved",
              SALES_STATUS.reserved.color,
              SALES_STATUS.sold.color,
            ],
            "fill-opacity": [
              "case",
              [
                "!",
                [
                  "in",
                  ["get", "status"],
                  ["literal", highlighted ? [highlighted] : SALES_STATUSES],
                ],
              ],
              0.12,
              ["in", ["get", "code"], ["literal", [hoveredCode ?? "", selectedCode ?? ""]]],
              0.85,
              0.6,
            ],
          }}
        />
        <Layer
          id={LAYER_IDS.parcelLine}
          type="line"
          paint={{
            "line-color": basemap === "map" ? "#262626" : theme.parcelLine,
            "line-width": ["case", ["==", ["get", "code"], selectedCode ?? ""], 4, 1.5],
          }}
        />
      </Source>

      {plots.features.map((plot) => {
        const { code, status } = plot.properties;
        const [longitude, latitude] = parcelCenter(plot);
        return (
          <Marker key={code} longitude={longitude} latitude={latitude} anchor="center">
            <button
              type="button"
              aria-label={`Plot ${code}, ${SALES_STATUS[status].label}`}
              aria-pressed={code === selectedCode}
              onClick={() => onSelect(code)}
              className="cursor-pointer rounded border border-white/70 bg-neutral-900/85 px-1.5 py-0.5 text-xs font-medium text-white shadow-sm outline-none hover:bg-black focus-visible:ring-3 focus-visible:ring-sky-400 aria-pressed:bg-white aria-pressed:text-black data-[dim=true]:opacity-40"
              data-dim={highlighted !== null && highlighted !== status}
            >
              {code}
            </button>
          </Marker>
        );
      })}
    </BaseMap>
  );
}
