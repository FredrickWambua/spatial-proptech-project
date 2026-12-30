"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";

import { CORRIDOR_VIEWS, DEFAULT_LAYERS, OVERVIEW } from "@/components/map/constants";
import { LayerControls } from "@/components/map/LayerControls";
import { ParcelDrawer } from "@/components/map/ParcelDrawer";
import { mockNairobiParcels } from "@/data/mockNairobiParcels";
import type { BasemapMode, Corridor, LayerKey } from "@/types/spatial";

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
  const [corridor, setCorridor] = useState<Corridor | null>(null);
  const [view, setView] = useState(OVERVIEW);
  // The last parcel is kept while the drawer closes, so its content does not vanish mid-animation.
  const [parcelId, setParcelId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const parcel =
    mockNairobiParcels.features.find((f) => f.properties.id === parcelId) ?? null;

  const handleSelect = useCallback((id: string | null) => {
    if (id) setParcelId(id);
    setDrawerOpen(id !== null);
  }, []);

  function handleLayerChange(key: LayerKey, visible: boolean) {
    setLayers((current) => ({ ...current, [key]: visible }));
  }

  function handleCorridorChange(next: Corridor | null) {
    setCorridor(next);
    setDrawerOpen(false);
    // A fresh object, so pressing the same preset again re-centres the map.
    setView({ ...(next ? CORRIDOR_VIEWS[next] : OVERVIEW) });
  }

  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <MapCanvas
        parcels={mockNairobiParcels}
        basemap={basemap}
        layers={layers}
        selectedId={drawerOpen ? parcelId : null}
        view={view}
        onSelect={handleSelect}
      />
      <LayerControls
        basemap={basemap}
        layers={layers}
        corridor={corridor}
        onBasemapChange={setBasemap}
        onLayerChange={handleLayerChange}
        onCorridorChange={handleCorridorChange}
      />
      <ParcelDrawer parcel={parcel} open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </main>
  );
}
