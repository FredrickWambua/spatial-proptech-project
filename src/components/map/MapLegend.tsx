import type { BasemapMode, LayerKey, LayerVisibility } from "@/types/spatial";
import {
  CANOPY_RAMP,
  COLORS,
  WATERCOURSE_BANDS_M,
  OVERLAY_THEME,
  TRANSIT_BANDS_M,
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
  /** Leave out the demo parcel entry on maps that explain their own plots. */
  hideParcels?: boolean;
  basemap: BasemapMode;
  layers: LayerVisibility;
}

export function MapLegend({ basemap, layers, hideParcels = false }: MapLegendProps) {
  const theme = OVERLAY_THEME[basemap];

  const ramp = CANOPY_RAMP.map(([, color]) => color).join(", ");
  const parcels: LegendItem = {
    label: layers.canopy ? "Demo canopy, low to high" : "Demo parcels",
    fills: [
      [layers.canopy ? `linear-gradient(to right, ${ramp})` : COLORS.parcel, theme.parcelOpacity],
    ],
    outline: { color: theme.parcelLine },
  };

  // The wide buffers also cover the narrow ones, so the inner swatches carry both fills.
  const outerFill: Fill = [COLORS.watercourseOuter, theme.watercourseOpacity];
  const transitFill: Fill = [COLORS.transit, theme.transitFillOpacity];
  const transitOutline = { color: theme.transitLine, dashed: true };

  const groups: LegendGroup[] = [
    {
      key: "watercourse",
      title: "Watercourse proximity",
      items: [
        {
          label: `Within ${WATERCOURSE_BANDS_M.inner} m`,
          fills: [outerFill, [COLORS.watercourseInner, theme.watercourseOpacity]],
        },
        { label: `Within ${WATERCOURSE_BANDS_M.outer} m`, fills: [outerFill] },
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
      title: "Transit, straight line",
      items: [
        {
          label: `Within ${TRANSIT_BANDS_M.near} m`,
          fills: [transitFill, transitFill],
          outline: transitOutline,
        },
        { label: `Within ${TRANSIT_BANDS_M.far} m`, fills: [transitFill], outline: transitOutline },
      ],
    },
  ];

  return (
    <section
      aria-label="Map legend"
      className="pointer-events-auto shrink-0 rounded-lg border border-white/60 bg-background/90 px-3 py-2 text-xs shadow-lg backdrop-blur-md"
    >
      {!hideParcels && <LegendRow item={parcels} base={theme.swatchBase} />}
      {groups
        .filter(({ key }) => layers[key])
        .map(({ key, title, items }) => (
          <div key={key} className="mt-2 space-y-1 first:mt-0">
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
