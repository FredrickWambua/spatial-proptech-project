import { Map, Satellite, type LucideIcon } from "lucide-react";

import type { BasemapMode } from "@/types/spatial";

const BASEMAP_OPTIONS: { mode: BasemapMode; label: string; icon: LucideIcon }[] = [
  { mode: "map", label: "Map", icon: Map },
  { mode: "satellite", label: "Satellite", icon: Satellite },
];

interface BasemapToggleProps {
  basemap: BasemapMode;
  onBasemapChange: (mode: BasemapMode) => void;
}

export function BasemapToggle({ basemap, onBasemapChange }: BasemapToggleProps) {
  return (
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
  );
}
