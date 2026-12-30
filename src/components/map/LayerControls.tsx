"use client";

import { Building2, Bus, Droplets, Trees, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import type { Corridor, LayerKey, LayerVisibility } from "@/types/spatial";
import { COLORS, CORRIDOR_VIEWS, FLOOD_BANDS_M, WALK_BANDS_M } from "./constants";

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

const CORRIDORS = Object.keys(CORRIDOR_VIEWS) as Corridor[];

interface LayerControlsProps {
  layers: LayerVisibility;
  corridor: Corridor | null;
  onLayerChange: (key: LayerKey, visible: boolean) => void;
  /** null shows every corridor. */
  onCorridorChange: (corridor: Corridor | null) => void;
}

export function LayerControls({
  layers,
  corridor,
  onLayerChange,
  onCorridorChange,
}: LayerControlsProps) {
  return (
    <section
      aria-label="Map controls"
      className="absolute top-3 left-3 z-10 max-h-[calc(100%-1.5rem)] w-72 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-xl border border-white/60 bg-background/80 p-4 shadow-lg backdrop-blur-md"
    >
      <h1 className="text-base font-semibold">Nairobi Spatial Explorer</h1>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Demo parcels with illustrative metrics
      </p>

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
              checked={layers[key]}
              onCheckedChange={(checked) => onLayerChange(key, checked)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
