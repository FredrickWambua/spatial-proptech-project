"use client";

import {
  Building2,
  Bus,
  ChevronDown,
  Droplets,
  Map,
  Satellite,
  Trees,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import type {
  BasemapMode,
  Corridor,
  LayerKey,
  LayerVisibility,
  ParcelCollection,
} from "@/types/spatial";
import { COLORS, CORRIDOR_VIEWS, FLOOD_BANDS_M, WALK_BANDS_M } from "./constants";
import { ParcelSearch } from "./ParcelSearch";

interface LayerOption {
  key: LayerKey;
  label: string;
  hint: string;
  icon: LucideIcon;
  color: string;
}

const LAYER_OPTIONS: LayerOption[] = [
  {
    key: "buildings",
    label: "3D buildings",
    hint: "Heights from OpenStreetMap",
    icon: Building2,
    color: "#78716c",
  },
  {
    key: "flood",
    label: "Flood and drainage",
    hint: `${FLOOD_BANDS_M.high} m and ${FLOOD_BANDS_M.moderate} m from watercourses`,
    icon: Droplets,
    color: COLORS.floodHigh,
  },
  {
    key: "canopy",
    label: "Green canopy",
    hint: "Vegetation, and parcels shaded by cover",
    icon: Trees,
    color: COLORS.canopy,
  },
  {
    key: "transit",
    label: "Transit walksheds",
    hint: `${WALK_BANDS_M.near} m and ${WALK_BANDS_M.far} m from key stops`,
    icon: Bus,
    color: COLORS.transit,
  },
];

const BASEMAP_OPTIONS: { mode: BasemapMode; label: string; icon: LucideIcon }[] = [
  { mode: "map", label: "Map", icon: Map },
  { mode: "satellite", label: "Satellite", icon: Satellite },
];

const CORRIDORS = Object.keys(CORRIDOR_VIEWS) as Corridor[];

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
            Demo parcels with illustrative metrics
          </p>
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

      <ParcelSearch parcels={parcels} onSelect={onParcelSelect} />

      <div id="map-options" className={cn("md:block", !expanded && "hidden")}>
        <div
          role="group"
          aria-label="Basemap"
          className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-foreground/10 p-1"
        >
          {BASEMAP_OPTIONS.map(({ mode, label, icon: Icon }) => (
            <button
              key={mode}
              type="button"
              aria-pressed={mode === basemap}
              onClick={() => onBasemapChange(mode)}
              className="flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-md text-sm font-medium text-foreground/70 outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
            >
              <Icon aria-hidden className="size-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div role="group" aria-label="Corridor" className="mt-3 grid grid-cols-2 gap-1.5">
          {[null, ...CORRIDORS].map((option) => (
            <Button
              key={option ?? "all"}
              size="sm"
              variant={option === corridor ? "default" : "outline"}
              aria-pressed={option === corridor}
              onClick={() => onCorridorChange(option)}
            >
              {option ?? "All corridors"}
            </Button>
          ))}
        </div>

        <Separator className="my-3" />

        <ul className="space-y-3">
          {LAYER_OPTIONS.map(({ key, label, hint, icon: Icon, color }) => (
            <li key={key} className="flex items-center gap-3">
              <Icon aria-hidden className="size-4 shrink-0" style={{ color }} />
              <div className="min-w-0 flex-1">
                <Label htmlFor={`layer-${key}`}>{label}</Label>
                <p id={`layer-${key}-hint`} className="mt-0.5 text-xs text-muted-foreground">
                  {hint}
                </p>
              </div>
              <Switch
                id={`layer-${key}`}
                aria-describedby={`layer-${key}-hint`}
                className="data-unchecked:bg-foreground/25"
                checked={layers[key]}
                onCheckedChange={(checked) => onLayerChange(key, checked)}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
