"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";

import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { BasemapToggle } from "@/components/map/BasemapToggle";
import { DEFAULT_LAYERS } from "@/components/map/constants";
import { LayerToggles } from "@/components/map/LayerToggles";
import { MapLegend } from "@/components/map/MapLegend";
import type { BasemapMode, LayerKey } from "@/types/spatial";
import { PlotDetails } from "./PlotDetails";
import { SALES_STATUS, SALES_STATUSES } from "./status";
import type { SalesMapData, SalesStatus } from "./types";

// MapLibre needs window and WebGL, so it never renders on the server.
const SalesMapCanvas = dynamic(() => import("./SalesMapCanvas"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-muted-foreground">Loading map…</div>
  ),
});

const LAYER_KEYS: LayerKey[] = ["buildings", "watercourse", "transit"];

/** Black or white, whichever reads better on the brand colour (WCAG luminance). */
function textOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#ffffff";
}

interface SalesMapProps {
  map: SalesMapData;
  /** Set when the team is checking the map: where to go back to. Enquiries are not sent. */
  previewOf?: string;
}

export function SalesMap({ map, previewOf }: SalesMapProps) {
  const [basemap, setBasemap] = useState<BasemapMode>("map");
  const [layers, setLayers] = useState(DEFAULT_LAYERS);
  const [highlighted, setHighlighted] = useState<SalesStatus | null>(null);
  // The last plot is kept while the drawer closes, so its content does not vanish mid-animation.
  const [code, setCode] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  const plot = map.plots.features.find(({ properties }) => properties.code === code);
  const brand = {
    "--primary": map.brandColor,
    "--primary-foreground": textOn(map.brandColor),
  } as CSSProperties;

  function handleSelect(next: string | null) {
    if (next) setCode(next);
    setDrawerOpen(next !== null);
  }

  return (
    <main className="relative h-screen w-screen overflow-hidden" style={brand}>
      <SalesMapCanvas
        plots={map.plots}
        basemap={basemap}
        layers={layers}
        highlighted={highlighted}
        selectedCode={drawerOpen ? code : null}
        onSelect={handleSelect}
      />

      <div className="pointer-events-none absolute top-3 bottom-20 left-3 z-10 flex max-w-[calc(100vw-1.5rem)] flex-col items-start justify-between gap-3 md:bottom-12 xl:bottom-3">
        <section
          aria-label="Development"
          className="pointer-events-auto min-h-0 w-72 max-w-full overflow-y-auto rounded-xl border border-white/60 bg-background/90 shadow-lg backdrop-blur-md"
        >
          <div className="flex items-center gap-3 bg-primary px-3 py-2.5 text-primary-foreground">
            {map.logoUrl && (
              // Logos live on each client's own website, so they skip the image optimiser.
              <Image
                unoptimized
                src={map.logoUrl}
                alt=""
                width={40}
                height={40}
                className="size-10 shrink-0 rounded bg-white object-contain p-0.5"
              />
            )}
            <div className="min-w-0 flex-1">
              <h1 className="text-base font-semibold">{map.name}</h1>
              <p className="text-xs">
                {[map.organisation, map.locationLabel].filter(Boolean).join(", ")}
              </p>
            </div>
            {map.demo && <Badge variant="secondary">Demo</Badge>}
          </div>

          <div className="space-y-3 p-3">
            {previewOf && (
              <p className="text-xs">
                Preview for your team.{" "}
                <Link href={previewOf} className="underline underline-offset-4">
                  Back to the project
                </Link>
              </p>
            )}
            <div
              role="group"
              aria-label="Highlight plots by status"
              className="grid grid-cols-3 gap-1.5"
            >
              {SALES_STATUSES.map((status) => {
                const { label, color } = SALES_STATUS[status];
                const count = map.plots.features.filter(
                  ({ properties }) => properties.status === status,
                ).length;
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={highlighted === status}
                    onClick={() => setHighlighted(highlighted === status ? null : status)}
                    className="cursor-pointer rounded-lg border px-2 py-1.5 text-left text-xs outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-foreground aria-pressed:bg-muted"
                  >
                    <span className="flex items-center gap-1">
                      <span
                        aria-hidden
                        className="size-2 rounded-full"
                        style={{ background: color }}
                      />
                      {label}
                    </span>
                    <span className="block text-base font-semibold tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>

            <details className="text-sm">
              <summary className="cursor-pointer font-medium">Map options</summary>
              <BasemapToggle basemap={basemap} onBasemapChange={setBasemap} />
              <div className="mt-3">
                <LayerToggles
                  layers={layers}
                  keys={LAYER_KEYS}
                  onLayerChange={(key, visible) =>
                    setLayers((current) => ({ ...current, [key]: visible }))
                  }
                />
              </div>
            </details>
          </div>
        </section>

        {(layers.watercourse || layers.transit) && (
          <MapLegend hideParcels basemap={basemap} layers={layers} />
        )}
      </div>

      {/* Non-modal, so another plot can be picked directly. */}
      <Sheet
        open={drawerOpen}
        modal={false}
        disablePointerDismissal
        onOpenChange={(open) => {
          if (!open) setDrawerOpen(false);
        }}
      >
        <SheetContent
          ref={contentRef}
          initialFocus={contentRef}
          showOverlay={false}
          // The drawer renders outside <main>, so it needs the brand colours again.
          style={brand}
          className="gap-0 outline-none bg-popover/95 backdrop-blur-md data-[side=right]:w-full data-[side=right]:sm:max-w-[440px]"
        >
          {plot && (
            <PlotDetails
              key={plot.properties.code}
              map={map}
              plot={plot}
              preview={previewOf !== undefined}
            />
          )}
        </SheetContent>
      </Sheet>
    </main>
  );
}
