"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import * as maplibregl from "maplibre-gl";
import {
  Layer,
  Map,
  Marker,
  NavigationControl,
  ScaleControl,
  Source,
  type MapLayerMouseEvent,
  type MapRef,
} from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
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
import { pickStyle } from "./basemaps";
import {
  CANOPY_RAMP,
  COLORS,
  FLOOD_BANDS_M,
  FLOOD_BANDS_URL,
  LAYER_IDS,
  LAYER_ORDER,
  OVERLAY_THEME,
  OVERLAY_TILES_URL,
  OVERVIEW,
  SOURCE_IDS,
  WALK_BANDS_URL,
  type CameraTarget,
  type CameraView,
} from "./constants";

// Bundlers rewrite import.meta.url inside maplibre-gl, so it cannot find its own worker.
maplibregl.setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href,
);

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

/**
 * react-map-gl re-adds our layers after each style load, in no guaranteed order.
 * Moving a layer fires another styledata event, so this only acts on a mismatch.
 */
function restoreLayerOrder(map: maplibregl.Map) {
  const current = map.getLayersOrder().filter((id) => LAYER_ORDER.includes(id));
  const expected = LAYER_ORDER.filter((id) => current.includes(id));
  if (expected.some((id, index) => id !== current[index])) {
    expected.forEach((id) => map.moveLayer(id));
  }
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

const visibility = (visible: boolean) => ({
  visibility: visible ? ("visible" as const) : ("none" as const),
});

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
  const styleReady = useRef(false);
  const [failedStyles, setFailedStyles] = useState<string[]>([]);
  const mapStyle = pickStyle(basemap, failedStyles);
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
          floodLevel: properties.floodRisk.level,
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

  const handleHover = useCallback((event: MapLayerMouseEvent) => {
    const id: unknown = event.features?.[0]?.properties.id;
    setHoveredId(typeof id === "string" ? id : null);
  }, []);

  return (
    <Map
      ref={mapRef}
      initialViewState={initialView}
      mapStyle={mapStyle}
      maxPitch={70}
      minZoom={10}
      style={{ width: "100%", height: "100%" }}
      interactiveLayerIds={[LAYER_IDS.parcelFill]}
      cursor={hoveredId ? "pointer" : "crosshair"}
      onClick={handleClick}
      onMouseEnter={handleHover}
      onMouseMove={handleHover}
      onMouseLeave={() => setHoveredId(null)}
      onZoom={({ viewState }) => setZoomedOut(viewState.zoom < LABEL_NAME_ZOOM)}
      onStyleData={({ target }) => {
        restoreLayerOrder(target);
        if (!styleReady.current) {
          styleReady.current = true;
          onReady();
        }
      }}
      onError={({ error }) => {
        // Request errors carry their URL, which tells a dead style from a missed tile.
        const isStyleError =
          !styleReady.current || ("url" in error && error.url === mapStyle);
        if (
          isStyleError &&
          typeof mapStyle === "string" &&
          pickStyle(basemap, [...failedStyles, mapStyle]) !== mapStyle
        ) {
          console.warn(`The ${basemap} basemap failed to load; using the fallback instead.`);
          setFailedStyles([...failedStyles, mapStyle]);
        } else {
          console.error(error);
        }
      }}
    >
      <NavigationControl position="bottom-right" visualizePitch />
      <ScaleControl position="bottom-right" unit="metric" />

      <Source id={SOURCE_IDS.transit} type="geojson" data={WALK_BANDS_URL}>
        <Layer
          id={LAYER_IDS.transitFill}
          type="fill"
          layout={visibility(layers.transit)}
          paint={{ "fill-color": COLORS.transit, "fill-opacity": theme.transitFillOpacity }}
        />
        <Layer
          id={LAYER_IDS.transitLine}
          type="line"
          layout={visibility(layers.transit)}
          paint={{ "line-color": theme.transitLine, "line-width": 1.5, "line-dasharray": [3, 2] }}
        />
      </Source>

      <Source id={SOURCE_IDS.flood} type="geojson" data={FLOOD_BANDS_URL}>
        <Layer
          id={LAYER_IDS.floodFill}
          type="fill"
          layout={visibility(layers.flood)}
          paint={{
            "fill-color": [
              "case",
              ["==", ["get", "radiusM"], FLOOD_BANDS_M.high],
              COLORS.floodHigh,
              COLORS.floodModerate,
            ],
            "fill-opacity": theme.floodOpacity,
          }}
        />
      </Source>

      <Source id={SOURCE_IDS.overlayTiles} type="vector" url={OVERLAY_TILES_URL}>
        <Layer
          id={LAYER_IDS.canopy}
          type="fill"
          source-layer="landcover"
          filter={["in", ["get", "class"], ["literal", ["wood", "grass"]]]}
          layout={visibility(layers.canopy)}
          paint={{
            "fill-color": theme.canopy,
            "fill-opacity": [
              "match",
              ["get", "class"],
              "wood",
              theme.canopyWoodOpacity,
              theme.canopyGrassOpacity,
            ],
          }}
        />
      </Source>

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

      <Layer
        id={LAYER_IDS.buildings}
        type="fill-extrusion"
        source={SOURCE_IDS.overlayTiles}
        source-layer="building"
        minzoom={13}
        filter={["!=", ["get", "hide_3d"], true]}
        layout={visibility(layers.buildings)}
        paint={{
          "fill-extrusion-color": COLORS.building,
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], 5],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-opacity": theme.buildingOpacity,
        }}
      />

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
    </Map>
  );
}
