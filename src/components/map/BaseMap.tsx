"use client";

import { useRef, useState, type ReactNode, type Ref } from "react";
import * as maplibregl from "maplibre-gl";
import {
  Layer,
  Map,
  NavigationControl,
  ScaleControl,
  Source,
  type MapLayerMouseEvent,
  type MapProps,
  type MapRef,
} from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";

import type { BasemapMode, LayerVisibility } from "@/types/spatial";
import { pickStyle } from "./basemaps";
import {
  COLORS,
  LAYER_IDS,
  LAYER_ORDER,
  OVERLAY_THEME,
  OVERLAY_TILES_URL,
  SOURCE_IDS,
  TRANSIT_BANDS_URL,
  WATERCOURSE_BANDS_M,
  WATERCOURSE_BANDS_URL,
} from "./constants";

// Bundlers rewrite import.meta.url inside maplibre-gl, so it cannot find its own worker.
maplibregl.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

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

const visibility = (visible: boolean) => ({
  visibility: visible ? ("visible" as const) : ("none" as const),
});

interface BaseMapProps {
  mapRef: Ref<MapRef>;
  basemap: BasemapMode;
  layers: LayerVisibility;
  initialViewState: MapProps["initialViewState"];
  cursor: string;
  /** Lets the page around an embedded map scroll: zooming then needs Ctrl or two fingers. */
  cooperativeGestures?: boolean;
  onClick: (event: MapLayerMouseEvent) => void;
  /** Receives the `id` property of the parcel under the pointer. */
  onParcelHover: (id: string | null) => void;
  onZoom?: (zoom: number) => void;
  /** Called once, when the camera can be moved. */
  onReady?: () => void;
  /** Parcel sources, layers and markers. Parcel layers must use the shared LAYER_IDS. */
  children: ReactNode;
}

/** Basemap with fallbacks, the shared context layers, and the map controls. */
export function BaseMap({
  mapRef,
  basemap,
  layers,
  initialViewState,
  cursor,
  cooperativeGestures = false,
  onClick,
  onParcelHover,
  onZoom,
  onReady,
  children,
}: BaseMapProps) {
  const styleReady = useRef(false);
  const [failedStyles, setFailedStyles] = useState<string[]>([]);
  const mapStyle = pickStyle(basemap, failedStyles);
  const theme = OVERLAY_THEME[basemap];

  function handleHover(event: MapLayerMouseEvent) {
    const id: unknown = event.features?.[0]?.properties.id;
    onParcelHover(typeof id === "string" ? id : null);
  }

  return (
    <Map
      ref={mapRef}
      initialViewState={initialViewState}
      mapStyle={mapStyle}
      maxPitch={70}
      minZoom={10}
      style={{ width: "100%", height: "100%" }}
      interactiveLayerIds={[LAYER_IDS.parcelFill]}
      cursor={cursor}
      cooperativeGestures={cooperativeGestures}
      onClick={onClick}
      onMouseEnter={handleHover}
      onMouseMove={handleHover}
      onMouseLeave={() => onParcelHover(null)}
      onZoom={({ viewState }) => onZoom?.(viewState.zoom)}
      onStyleData={({ target }) => {
        restoreLayerOrder(target);
        if (!styleReady.current) {
          styleReady.current = true;
          onReady?.();
        }
      }}
      onError={({ error }) => {
        // Request errors carry their URL, which tells a dead style from a missed tile.
        const isStyleError = !styleReady.current || ("url" in error && error.url === mapStyle);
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

      <Source id={SOURCE_IDS.transit} type="geojson" data={TRANSIT_BANDS_URL}>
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

      <Source id={SOURCE_IDS.watercourse} type="geojson" data={WATERCOURSE_BANDS_URL}>
        <Layer
          id={LAYER_IDS.watercourseFill}
          type="fill"
          layout={visibility(layers.watercourse)}
          paint={{
            "fill-color": [
              "case",
              ["==", ["get", "radiusM"], WATERCOURSE_BANDS_M.inner],
              COLORS.watercourseInner,
              COLORS.watercourseOuter,
            ],
            "fill-opacity": theme.watercourseOpacity,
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

      {children}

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
    </Map>
  );
}
