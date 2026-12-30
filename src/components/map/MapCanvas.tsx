"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

import { transitStops, watercourses } from "@/data/nairobiContext";
import { bufferBands, parcelCenter } from "@/lib/spatial";
import type {
  LayerVisibility,
  ParcelCollection,
  ParcelMapProperties,
} from "@/types/spatial";
import {
  COLORS,
  FALLBACK_STYLE_URL,
  FLOOD_BANDS_M,
  LAYER_IDS,
  OVERLAY_TILES_URL,
  OVERVIEW,
  SOURCE_IDS,
  WALK_BANDS_M,
  type CameraView,
} from "./constants";

// Bundlers rewrite import.meta.url inside maplibre-gl, so it cannot find its own worker.
maplibregl.setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href,
);

const DRAWER_WIDTH_PX = 440;
const CONTROLS_WIDTH_PX = 300;
const CONTROLS_HEIGHT_PX = 400;

/** Keeps the camera target clear of the floating panels. */
function panelPadding(drawerOpen: boolean) {
  const wide = window.innerWidth >= 768;
  // On phones the open drawer covers the whole map, so only the controls matter.
  return {
    top: wide ? 0 : CONTROLS_HEIGHT_PX,
    bottom: 0,
    left: wide ? CONTROLS_WIDTH_PX : 0,
    right: drawerOpen && window.innerWidth >= 1024 ? DRAWER_WIDTH_PX : 0,
  };
}

interface MapCanvasProps {
  parcels: ParcelCollection;
  layers: LayerVisibility;
  selectedId: string | null;
  /** The camera flies whenever this object changes. */
  view: CameraView;
  onSelect: (parcelId: string | null) => void;
}

const visibility = (visible: boolean) => ({
  visibility: visible ? ("visible" as const) : ("none" as const),
});

export default function MapCanvas({
  parcels,
  layers,
  selectedId,
  view,
  onSelect,
}: MapCanvasProps) {
  const mapRef = useRef<MapRef>(null);
  const styleReady = useRef(false);
  const [mapStyle, setMapStyle] = useState(
    process.env.NEXT_PUBLIC_MAP_STYLE_URL || FALLBACK_STYLE_URL,
  );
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
  const floodBands = useMemo(
    () => bufferBands(watercourses, [FLOOD_BANDS_M.moderate, FLOOD_BANDS_M.high]),
    [],
  );
  const walkBands = useMemo(
    () => bufferBands(transitStops, [WALK_BANDS_M.far, WALK_BANDS_M.near]),
    [],
  );

  useEffect(() => {
    mapRef.current?.flyTo({
      center: [view.longitude, view.latitude],
      // Presets are framed for desktop; phones need one level more context.
      zoom: window.innerWidth >= 768 ? view.zoom : view.zoom - 1,
      pitch: view.pitch,
      bearing: view.bearing,
      padding: panelPadding(false),
      duration: 1800,
    });
  }, [view]);

  useEffect(() => {
    const parcel = parcels.features.find((f) => f.properties.id === selectedId);
    const map = mapRef.current;
    if (!parcel || !map) return;
    map.easeTo({
      center: parcelCenter(parcel),
      zoom: Math.max(map.getZoom(), 16.3),
      padding: panelPadding(true),
      duration: 1200,
    });
  }, [selectedId, parcels]);

  const handleClick = useCallback(
    (event: MapLayerMouseEvent) => {
      const id: unknown = event.features?.[0]?.properties.id;
      onSelect(typeof id === "string" ? id : null);
    },
    [onSelect],
  );

  const handleHover = useCallback((event: MapLayerMouseEvent) => {
    const id: unknown = event.features?.[0]?.properties.id;
    setHoveredId(typeof id === "string" ? id : null);
  }, []);

  return (
    <Map
      ref={mapRef}
      initialViewState={OVERVIEW}
      mapStyle={mapStyle}
      maxPitch={70}
      minZoom={11}
      style={{ width: "100%", height: "100%" }}
      interactiveLayerIds={[LAYER_IDS.parcelFill]}
      cursor={hoveredId ? "pointer" : "grab"}
      onClick={handleClick}
      onMouseEnter={handleHover}
      onMouseMove={handleHover}
      onMouseLeave={() => setHoveredId(null)}
      onStyleData={() => {
        styleReady.current = true;
      }}
      onError={({ error }) => {
        if (!styleReady.current && mapStyle !== FALLBACK_STYLE_URL) {
          console.warn("Configured basemap failed to load; using OpenFreeMap instead.");
          setMapStyle(FALLBACK_STYLE_URL);
        } else {
          console.error(error);
        }
      }}
    >
      <NavigationControl position="bottom-right" visualizePitch />
      <ScaleControl position="bottom-right" />

      <Source id={SOURCE_IDS.transit} type="geojson" data={walkBands}>
        <Layer
          id={LAYER_IDS.transitFill}
          type="fill"
          layout={visibility(layers.transit)}
          paint={{ "fill-color": COLORS.transit, "fill-opacity": 0.12 }}
        />
        <Layer
          id={LAYER_IDS.transitLine}
          type="line"
          layout={visibility(layers.transit)}
          paint={{ "line-color": COLORS.transit, "line-width": 1.5, "line-dasharray": [3, 2] }}
        />
      </Source>

      <Source id={SOURCE_IDS.flood} type="geojson" data={floodBands}>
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
            "fill-opacity": 0.35,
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
            "fill-color": COLORS.canopy,
            "fill-opacity": ["match", ["get", "class"], "wood", 0.45, 0.2],
          }}
        />
      </Source>

      {/* Parcels sit below the buildings so the extrusions occlude them correctly. */}
      <Source id={SOURCE_IDS.parcels} type="geojson" data={parcelData}>
        <Layer
          id={LAYER_IDS.parcelFill}
          type="fill"
          paint={{
            "fill-color": layers.canopy
              ? ["interpolate", ["linear"], ["get", "canopyPct"], 0, "#fef9c3", 35, "#4ade80", 70, "#14532d"]
              : COLORS.parcel,
            "fill-opacity": [
              "case",
              ["in", ["get", "id"], ["literal", [hoveredId ?? "", selectedId ?? ""]]],
              0.75,
              0.45,
            ],
          }}
        />
        <Layer
          id={LAYER_IDS.parcelLine}
          type="line"
          paint={{
            "line-color": COLORS.parcelSelected,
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
          "fill-extrusion-opacity": 0.85,
        }}
      />

      {parcels.features.map((parcel) => {
        const { id, name } = parcel.properties;
        const [longitude, latitude] = parcelCenter(parcel);
        return (
          <Marker key={id} longitude={longitude} latitude={latitude} anchor="bottom">
            <button
              type="button"
              aria-pressed={id === selectedId}
              onClick={(event) => {
                event.stopPropagation();
                onSelect(id);
              }}
              className="mb-1 cursor-pointer rounded-full border border-white/70 bg-neutral-900/85 px-2.5 py-1 text-xs font-medium text-white shadow-md outline-none hover:bg-orange-700 focus-visible:ring-3 focus-visible:ring-orange-400 aria-pressed:bg-orange-700"
            >
              {name}
            </button>
          </Marker>
        );
      })}
    </Map>
  );
}
