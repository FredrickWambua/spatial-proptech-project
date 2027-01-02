"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type {
  BasemapMode,
  Corridor,
  County,
  LayerKey,
  LayerVisibility,
  ParcelCollection,
  Place,
} from "@/types/spatial";
import { BasemapToggle } from "./BasemapToggle";
import { CORRIDORS } from "./constants";
import { LayerToggles } from "./LayerToggles";
import { ParcelSearch } from "./ParcelSearch";

const COUNTY_GROUPS = (["Nairobi", "Kiambu"] satisfies County[]).map((county) => ({
  county,
  corridors: (Object.keys(CORRIDORS) as Corridor[]).filter(
    (name) => CORRIDORS[name].county === county,
  ),
}));

interface LayerControlsProps {
  parcels: ParcelCollection;
  /** Phones only: wider screens always show the full panel. */
  expanded: boolean;
  basemap: BasemapMode;
  layers: LayerVisibility;
  corridor: Corridor | null;
  onExpandedChange: (expanded: boolean) => void;
  onBasemapChange: (mode: BasemapMode) => void;
  onLayerChange: (key: LayerKey, visible: boolean) => void;
  /** null shows every corridor. */
  onCorridorChange: (corridor: Corridor | null) => void;
  onParcelSelect: (parcelId: string) => void;
  onPlaceSelect: (place: Place) => void;
}

export function LayerControls({
  parcels,
  expanded,
  basemap,
  layers,
  corridor,
  onExpandedChange,
  onBasemapChange,
  onLayerChange,
  onCorridorChange,
  onParcelSelect,
  onPlaceSelect,
}: LayerControlsProps) {
  return (
    <section
      aria-label="Map controls"
      className="pointer-events-auto min-h-0 w-72 max-w-full overflow-y-auto rounded-xl border border-white/60 bg-background/90 p-3 md:p-4 shadow-lg backdrop-blur-md"
    >
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-base font-semibold">Nairobi Spatial Explorer</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Click the map to assess any site. Demo parcels are fictional.
          </p>
          <Link
            href="/login"
            className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >
            Developer sign in
          </Link>
        </div>
        <Button
          variant="ghost"
          size="icon-lg"
          className="md:hidden"
          aria-label="Map options"
          aria-expanded={expanded}
          aria-controls="map-options"
          onClick={() => onExpandedChange(!expanded)}
        >
          <ChevronDown className={cn("transition-transform", expanded && "rotate-180")} />
        </Button>
      </div>

      <ParcelSearch
        parcels={parcels}
        onParcelSelect={onParcelSelect}
        onPlaceSelect={onPlaceSelect}
      />

      <div id="map-options" className={cn("md:block", !expanded && "hidden")}>
        <BasemapToggle basemap={basemap} onBasemapChange={onBasemapChange} />

        <Button
          size="xs"
          variant={corridor === null ? "default" : "outline"}
          aria-pressed={corridor === null}
          className="mt-3 w-full"
          onClick={() => onCorridorChange(null)}
        >
          All corridors
        </Button>
        {COUNTY_GROUPS.map(({ county, corridors }) => (
          <div key={county} role="group" aria-labelledby={`county-${county}`} className="mt-2">
            <h2 id={`county-${county}`} className="text-xs text-muted-foreground">
              {county}
            </h2>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {corridors.map((name) => (
                <Button
                  key={name}
                  size="xs"
                  variant={name === corridor ? "default" : "outline"}
                  aria-pressed={name === corridor}
                  className="grow"
                  onClick={() => onCorridorChange(name)}
                >
                  {name}
                </Button>
              ))}
            </div>
          </div>
        ))}

        <Separator className="my-3" />

        <LayerToggles layers={layers} onLayerChange={onLayerChange} />
      </div>
    </section>
  );
}
