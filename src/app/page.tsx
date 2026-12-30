"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import {
  CORRIDORS,
  DEFAULT_LAYERS,
  OVERVIEW,
  type CameraTarget,
} from "@/components/map/constants";
import { LayerControls } from "@/components/map/LayerControls";
import { MapLegend } from "@/components/map/MapLegend";
import { ParcelDrawer } from "@/components/map/ParcelDrawer";
import { mockNairobiParcels } from "@/data/mockNairobiParcels";
import { readParcelParam, writeParcelParam } from "@/lib/parcelUrl";
import type {
  BasemapMode,
  Corridor,
  CustomSite,
  LayerKey,
  ParcelSelection,
  Place,
} from "@/types/spatial";

// MapLibre needs window and WebGL, so it never renders on the server.
const MapCanvas = dynamic(() => import("@/components/map/MapCanvas"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-muted-foreground">
      Loading map…
    </div>
  ),
});

const PLACE_ZOOM = 16;

export default function Home() {
  const [basemap, setBasemap] = useState<BasemapMode>("map");
  const [layers, setLayers] = useState(DEFAULT_LAYERS);
  const [controlsExpanded, setControlsExpanded] = useState(false);
  const [corridor, setCorridor] = useState<Corridor | null>(null);
  const [target, setTarget] = useState<CameraTarget>({ kind: "preset", view: OVERVIEW });
  // The last parcel and site are kept while the drawer closes, so its content does not
  // vanish mid-animation.
  const [selection, setSelection] = useState<ParcelSelection | null>(null);
  const [site, setSite] = useState<CustomSite | null>(null);
  const [pinShown, setPinShown] = useState(false);
  const [drawerKind, setDrawerKind] = useState<"parcel" | "site">("parcel");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const parcel = mockNairobiParcels.features.find((f) => f.properties.id === selection?.id);
  const siteOpen = drawerOpen && drawerKind === "site";

  function drawerContent() {
    if (drawerKind === "site") return site && { kind: "site" as const, site };
    return parcel ? { kind: "parcel" as const, parcel } : null;
  }

  function handleParcelSelect(id: string) {
    // A fresh object, so picking the open parcel again re-centres the map.
    setSelection({ id });
    setPinShown(false);
    setDrawerKind("parcel");
    setDrawerOpen(true);
    setControlsExpanded(false);
    // Only a copied or opened link puts the parcel in the URL; after that, keep it true.
    if (readParcelParam() !== null) writeParcelParam(id);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    setControlsExpanded(false);
    writeParcelParam(null);
  }

  function openSite(next: CustomSite) {
    setSite(next);
    setPinShown(true);
    setDrawerKind("site");
    setDrawerOpen(true);
    setControlsExpanded(false);
    writeParcelParam(null);
    setTarget({ kind: "site", center: next.center, besideDrawer: true });
  }

  function openLinkedParcel() {
    const linkedId = readParcelParam()?.toUpperCase();
    const linked = mockNairobiParcels.features.find((f) => f.properties.id === linkedId);
    if (linked) handleParcelSelect(linked.properties.id);
  }

  function handleLayerChange(key: LayerKey, visible: boolean) {
    setLayers((current) => ({ ...current, [key]: visible }));
  }

  function handleCorridorChange(next: Corridor | null) {
    setCorridor(next);
    setPinShown(false);
    closeDrawer();
    // A fresh object, so pressing the same preset again re-centres the map.
    setTarget({ kind: "preset", view: next ? CORRIDORS[next].view : OVERVIEW });
  }

  /** Shows the place and drops a pin; the pin opens the assessment. */
  function handlePlaceSelect({ name, center }: Place) {
    setCorridor(null);
    closeDrawer();
    setSite({ name, center });
    setPinShown(true);
    setTarget({ kind: "site", center, zoom: PLACE_ZOOM, besideDrawer: false });
  }

  return (
    <main className="relative h-screen w-screen overflow-hidden">
      <MapCanvas
        parcels={mockNairobiParcels}
        basemap={basemap}
        layers={layers}
        site={pinShown ? site : null}
        siteOpen={siteOpen}
        selection={drawerOpen && drawerKind === "parcel" ? selection : null}
        target={target}
        onReady={openLinkedParcel}
        onSelect={handleParcelSelect}
        onInspect={(center) => openSite({ center, name: null })}
        onSiteOpen={() => {
          if (site) openSite(site);
        }}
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
          onParcelSelect={handleParcelSelect}
          onPlaceSelect={handlePlaceSelect}
        />
        {/* Expanded controls need the whole height of a phone. */}
        <div className={controlsExpanded ? "hidden md:contents" : "contents"}>
          <MapLegend basemap={basemap} layers={layers} />
        </div>
      </div>
      <ParcelDrawer content={drawerContent()} open={drawerOpen} onClose={closeDrawer} />
    </main>
  );
}
