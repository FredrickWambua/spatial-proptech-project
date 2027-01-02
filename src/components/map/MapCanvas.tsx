"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { Layer, Marker, Source, type MapLayerMouseEvent, type MapRef } from "react-map-gl/maplibre";
import type { FeatureCollection, Polygon } from "geojson";

import { parcelCenter } from "@/lib/spatial";
import type {
  BasemapMode,
  CustomSite,
  LayerVisibility,
  ParcelCollection,
  ParcelMapProperties,
  ParcelSelection,
} from "@/types/spatial";
import { BaseMap } from "./BaseMap";
import {
  CANOPY_RAMP,
  COLORS,
  LAYER_IDS,
  OVERLAY_THEME,
  OVERVIEW,
  SOURCE_IDS,
  type CameraTarget,
  type CameraView,
} from "./constants";

const PARCEL_ZOOM = 16.5;
const LABEL_NAME_ZOOM = 12.8;
const DRAWER_WIDTH_PX = 440;
const CONTROLS_WIDTH_PX = 300;
/** Phones: the collapsed controls above, the legend and attribution below. */
const PHONE_TOP_PX = 140;
const PHONE_BOTTOM_PX = 110;

/** Keeps the camera target clear of the floating panels. */
function panelPadding(drawerOpen: boolean) {
  const wide = window.innerWidth >= 768;
  return {
    top: wide ? 0 : PHONE_TOP_PX,
    bottom: wide ? 0 : PHONE_BOTTOM_PX,
    left: wide ? CONTROLS_WIDTH_PX : 0,
    right: drawerOpen && window.innerWidth >= 1024 ? DRAWER_WIDTH_PX : 0,
  };
}

/** Presets are framed for desktop; phones need one level more context. */
const framedZoom = ({ zoom }: CameraView) => (window.innerWidth >= 768 ? zoom : zoom - 1);

interface MapCanvasProps {
  parcels: ParcelCollection;
  basemap: BasemapMode;
  layers: LayerVisibility;
  /** The custom site pin, if one is dropped. */
  site: CustomSite | null;
  siteOpen: boolean;
  /** The camera flies to the parcel whenever this object changes. */
  selection: ParcelSelection | null;
  /** The camera flies whenever this object changes. */
  target: CameraTarget;
  /** Called once, when the camera can be moved. */
  onReady: () => void;
  onSelect: (parcelId: string) => void;
  onInspect: (center: [lng: number, lat: number]) => void;
  onSiteOpen: () => void;
}

export default function MapCanvas({
  parcels,
  basemap,
  layers,
  site,
  siteOpen,
  selection,
  target,
  onReady,
  onSelect,
  onInspect,
  onSiteOpen,
}: MapCanvasProps) {
  const selectedId = selection?.id ?? null;
  const mapRef = useRef<MapRef>(null);
  const theme = OVERLAY_THEME[basemap];
  const [initialView] = useState(() => ({
    ...OVERVIEW,
    zoom: framedZoom(OVERVIEW),
    padding: panelPadding(false),
  }));
  // Zoomed out, full names would cover each other, so the labels show parcel codes.
  const [zoomedOut, setZoomedOut] = useState(initialView.zoom < LABEL_NAME_ZOOM);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const parcelData = useMemo<FeatureCollection<Polygon, ParcelMapProperties>>(
    () => ({
      type: "FeatureCollection",
      features: parcels.features.map(({ geometry, properties }) => ({
        type: "Feature",
        geometry,
        properties: {
          id: properties.id,
          canopyPct: properties.greenCanopy.coverPct,
        },
      })),
    }),
    [parcels],
  );

  useEffect(() => {
    if (target.kind === "site") {
      const { center, zoom, besideDrawer } = target;
      mapRef.current?.flyTo({
        center,
        ...(zoom !== undefined && { zoom }),
        padding: panelPadding(besideDrawer),
        duration: 1800,
      });
      return;
    }
    const { view } = target;
    mapRef.current?.flyTo({
      center: [view.longitude, view.latitude],
      zoom: framedZoom(view),
      pitch: view.pitch,
      bearing: view.bearing,
      padding: panelPadding(false),
      duration: 1800,
    });
  }, [target]);

  useEffect(() => {
    const parcel = parcels.features.find((f) => f.properties.id === selection?.id);
    const map = mapRef.current;
    if (!parcel || !map) return;
    map.flyTo({
      center: parcelCenter(parcel),
      zoom: Math.max(map.getZoom(), PARCEL_ZOOM),
      padding: panelPadding(true),
      duration: 1800,
    });
  }, [selection, parcels]);

  const handleClick = useCallback(
    (event: MapLayerMouseEvent) => {
      // Labels and pins sit inside the map, so it hears their clicks too.
      if (event.originalEvent.target !== event.target.getCanvas()) return;
      const id: unknown = event.features?.[0]?.properties.id;
      if (typeof id === "string") onSelect(id);
      else onInspect([event.lngLat.lng, event.lngLat.lat]);
    },
    [onSelect, onInspect],
  );

  return (
    <BaseMap
      mapRef={mapRef}
      basemap={basemap}
      layers={layers}
      initialViewState={initialView}
      cursor={hoveredId ? "pointer" : "crosshair"}
      onClick={handleClick}
      onParcelHover={setHoveredId}
      onZoom={(zoom) => setZoomedOut(zoom < LABEL_NAME_ZOOM)}
      onReady={onReady}
    >
      <Source id={SOURCE_IDS.parcels} type="geojson" data={parcelData}>
        <Layer
          id={LAYER_IDS.parcelFill}
          type="fill"
          paint={{
            "fill-color": layers.canopy
              ? ["interpolate", ["linear"], ["get", "canopyPct"], ...CANOPY_RAMP.flat()]
              : COLORS.parcel,
            "fill-opacity": [
              "case",
              ["in", ["get", "id"], ["literal", [hoveredId ?? "", selectedId ?? ""]]],
              0.75,
              theme.parcelOpacity,
            ],
          }}
        />
        <Layer
          id={LAYER_IDS.parcelLine}
          type="line"
          paint={{
            "line-color": theme.parcelLine,
            "line-width": ["case", ["==", ["get", "id"], selectedId ?? ""], 4, 2],
          }}
        />
      </Source>

      {parcels.features.map((parcel) => {
        const { id, name } = parcel.properties;
        const [longitude, latitude] = parcelCenter(parcel);
        return (
          <Marker key={id} longitude={longitude} latitude={latitude} anchor="bottom">
            <button
              type="button"
              aria-label={name}
              aria-pressed={id === selectedId}
              onClick={() => onSelect(id)}
              className="mb-1 cursor-pointer rounded-full border border-white/70 bg-neutral-900/85 px-2.5 py-1 text-xs font-medium text-white shadow-md outline-none hover:bg-orange-700 focus-visible:ring-3 focus-visible:ring-orange-400 aria-pressed:bg-orange-700"
            >
              {zoomedOut ? id : name}
            </button>
          </Marker>
        );
      })}

      {site && (
        <Marker longitude={site.center[0]} latitude={site.center[1]} anchor="bottom">
          <button
            type="button"
            aria-label={`Assess ${site.name ?? "custom site"}`}
            aria-pressed={siteOpen}
            onClick={onSiteOpen}
            className="group flex cursor-pointer flex-col items-center outline-none"
          >
            <span className="rounded-md bg-sky-700 px-2 py-0.5 text-xs font-medium text-white shadow-md group-hover:bg-sky-800 group-focus-visible:ring-3 group-focus-visible:ring-sky-300">
              {siteOpen ? (site.name ?? "Custom site") : `Assess ${site.name ?? "this site"}`}
            </span>
            <MapPin aria-hidden className="size-8 fill-sky-700 text-white" />
          </button>
        </Marker>
      )}
    </BaseMap>
  );
}
