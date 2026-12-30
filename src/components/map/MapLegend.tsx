import type { BasemapMode, LayerKey, LayerVisibility } from "@/types/spatial";
import {
  CANOPY_RAMP,
  COLORS,
  FLOOD_BANDS_M,
  OVERLAY_THEME,
  WALK_BANDS_M,
} from "./constants";

type Fill = [background: string, opacity: number];

interface LegendItem {
  label: string;
  /** Painted bottom to top, stacked the same way as on the map. */
  fills: Fill[];
  outline?: { color: string; dashed?: boolean };
}

interface LegendGroup {
  key: LayerKey;
  title: string;
  items: LegendItem[];
}

interface MapLegendProps {
  basemap: BasemapMode;
  layers: LayerVisibility;
}

export function MapLegend({ basemap, layers }: MapLegendProps) {
  const theme = OVERLAY_THEME[basemap];

  const ramp = CANOPY_RAMP.map(([, color]) => color).join(", ");
  const parcels: LegendItem = {
    label: layers.canopy ? "Parcels, low to high canopy" : "Parcels",
    fills: [
      [layers.canopy ? `linear-gradient(to right, ${ramp})` : COLORS.parcel, theme.parcelOpacity],
    ],
    outline: { color: theme.parcelLine },
  };

  // The wide buffers also cover the narrow ones, so the inner swatches carry both fills.
  const floodOuter: Fill = [COLORS.floodModerate, theme.floodOpacity];
  const walkBand: Fill = [COLORS.transit, theme.transitFillOpacity];
  const walkOutline = { color: theme.transitLine, dashed: true };

  const groups: LegendGroup[] = [
    {
      key: "flood",
      title: "Flood and drainage",
      items: [
        {
          label: `${FLOOD_BANDS_M.high} m, high proximity`,
          fills: [floodOuter, [COLORS.floodHigh, theme.floodOpacity]],
        },
        { label: `${FLOOD_BANDS_M.moderate} m, buffer zone`, fills: [floodOuter] },
      ],
    },
    {
      key: "canopy",
      title: "Green canopy",
      items: [
        { label: "Tree cover", fills: [[theme.canopy, theme.canopyWoodOpacity]] },
        { label: "Grass", fills: [[theme.canopy, theme.canopyGrassOpacity]] },
      ],
    },
    {
      key: "transit",
      title: "Transit walksheds",
      items: [
        {
          label: `${WALK_BANDS_M.near} m, 5 min walk`,
          fills: [walkBand, walkBand],
          outline: walkOutline,
        },
        { label: `${WALK_BANDS_M.far} m, 10 min walk`, fills: [walkBand], outline: walkOutline },
      ],
    },
  ];

  return (
    <section
      aria-label="Map legend"
      className="pointer-events-auto shrink-0 rounded-lg border border-white/60 bg-background/90 px-3 py-2 text-xs shadow-lg backdrop-blur-md"
    >
      <LegendRow item={parcels} base={theme.swatchBase} />
      {groups
        .filter(({ key }) => layers[key])
        .map(({ key, title, items }) => (
          <div key={key} className="mt-2 space-y-1">
            <h2 className="font-medium">{title}</h2>
            {items.map((item) => (
              <LegendRow key={item.label} item={item} base={theme.swatchBase} />
            ))}
          </div>
        ))}
    </section>
  );
}

function LegendRow({ item, base }: { item: LegendItem; base: string }) {
  const { label, fills, outline } = item;
  return (
    <div className="flex items-center gap-2">
      <span
        aria-hidden
        className="relative h-3.5 w-5 shrink-0 overflow-hidden rounded-[3px] ring-1 ring-foreground/20"
        style={{ background: base }}
      >
        {fills.map(([background, opacity], index) => (
          <span key={index} className="absolute inset-0" style={{ background, opacity }} />
        ))}
        {outline && (
          <span
            className="absolute inset-0 rounded-[3px] border-[1.5px]"
            style={{
              borderColor: outline.color,
              borderStyle: outline.dashed ? "dashed" : "solid",
            }}
          />
        )}
      </span>
      <span>{label}</span>
    </div>
  );
}
