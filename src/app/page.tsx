"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";

import { CORRIDORS, DEFAULT_LAYERS, OVERVIEW } from "@/components/map/constants";
import { LayerControls } from "@/components/map/LayerControls";
import { MapLegend } from "@/components/map/MapLegend";
import { ParcelDrawer } from "@/components/map/ParcelDrawer";
import { mockNairobiParcels } from "@/data/mockNairobiParcels";
import { readParcelParam, writeParcelParam } from "@/lib/parcelUrl";
import type { BasemapMode, Corridor, LayerKey, ParcelSelection, Place } from "@/types/spatial";

// MapLibre needs window and WebGL, so it never renders on the server.
const MapCanvas = dynamic(() => import("@/components/map/MapCanvas"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-muted-foreground">
      Loading map…
    </div>
  ),
});

export default function Home() {
  const [basemap, setBasemap] = useState<BasemapMode>("map");
  const [layers, setLayers] = useState(DEFAULT_LAYERS);
  const [controlsExpanded, setControlsExpanded] = useState(false);
  const [corridor, setCorridor] = useState<Corridor | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [view, setView] = useState(OVERVIEW);
  // The last parcel is kept while the drawer closes, so its content does not vanish mid-animation.
  const [selection, setSelection] = useState<ParcelSelection | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const parcel =
    mockNairobiParcels.features.find((f) => f.properties.id === selection?.id) ?? null;

  const handleSelect = useCallback((id: string | null) => {
    // A fresh object, so picking the open parcel again re-centres the map.
    if (id) {
      setSelection({ id });
      setPlace(null);
    }
    setDrawerOpen(id !== null);
    setControlsExpanded(false);
    // Only a copied or opened link puts the parcel in the URL; after that, keep it true.
    if (id === null || readParcelParam() !== null) writeParcelParam(id);
  }, []);

  function openLinkedParcel() {
    const linkedId = readParcelParam()?.toUpperCase();
    const linked = mockNairobiParcels.features.find((f) => f.properties.id === linkedId);
    if (linked) handleSelect(linked.properties.id);
  }

  function handleLayerChange(key: LayerKey, visible: boolean) {
    setLayers((current) => ({ ...current, [key]: visible }));
  }

  function handleCorridorChange(next: Corridor | null) {
    setCorridor(next);
    setPlace(null);
    handleSelect(null);
    // A fresh object, so pressing the same preset again re-centres the map.
    setView({ ...(next ? CORRIDORS[next].view : OVERVIEW) });
  }

  function handlePlaceSelect(next: Place) {
    const [longitude, latitude] = next.center;
    setCorridor(null);
    handleSelect(null);
    setPlace(next);
    setView({ longitude, latitude, zoom: 15, pitch: 45, bearing: 0 });
  }

  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <MapCanvas
        parcels={mockNairobiParcels}
        basemap={basemap}
        layers={layers}
        place={place}
        selection={drawerOpen ? selection : null}
        view={view}
        onReady={openLinkedParcel}
        onSelect={handleSelect}
      />
      {/* One column, so the controls shrink and scroll instead of meeting the legend.
          The bottom offset clears the attribution, which spans narrow screens. */}
      <div className="pointer-events-none absolute top-3 bottom-20 left-3 z-10 flex max-w-[calc(100vw-1.5rem)] flex-col items-start justify-between gap-3 md:bottom-12 xl:bottom-3">
        <LayerControls
          parcels={mockNairobiParcels}
          expanded={controlsExpanded}
          basemap={basemap}
          layers={layers}
          corridor={corridor}
          onExpandedChange={setControlsExpanded}
          onBasemapChange={setBasemap}
          onLayerChange={handleLayerChange}
          onCorridorChange={handleCorridorChange}
          onParcelSelect={handleSelect}
          onPlaceSelect={handlePlaceSelect}
        />
        {/* Expanded controls need the whole height of a phone. */}
        <div className={controlsExpanded ? "hidden md:contents" : "contents"}>
          <MapLegend basemap={basemap} layers={layers} />
        </div>
      </div>
      <ParcelDrawer parcel={parcel} open={drawerOpen} onClose={() => handleSelect(null)} />
    </main>
  );
}
