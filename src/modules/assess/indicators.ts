import { TRANSIT_BANDS_M, WATERCOURSE_BANDS_M } from "@/components/map/constants";
import { formatDistance, sqmToAcres } from "@/lib/spatial";
import { DATASETS, type Dataset } from "@/modules/data-hub";
import type {
  LayerKey,
  ParcelAnalysis,
  ParcelProperties,
  Proximity,
  SiteAnalysis,
  WatercourseBand,
} from "@/types/spatial";
import type { Evidence, Indicator, IndicatorGroup } from "./types";

const PREVIEW_NOTE = "On-screen preview, not a survey measurement.";

const WATERCOURSE_BAND_LABELS: Record<WatercourseBand, string> = {
  inner: `Inside ${WATERCOURSE_BANDS_M.inner} m`,
  outer: `Inside ${WATERCOURSE_BANDS_M.outer} m, outside ${WATERCOURSE_BANDS_M.inner} m`,
  outside: `Outside ${WATERCOURSE_BANDS_M.outer} m`,
};

const number = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });
const sqm = (value: number) => `${number.format(value)} m²`;
const capitalise = (text: string) => text[0].toUpperCase() + text.slice(1);
const unique = (values: string[]) => [...new Set(values)].join("; ");

function derivedFrom(datasets: Dataset[], methodology: string, limitations = ""): Evidence {
  return {
    source: unique(datasets.map(({ source }) => source)),
    dataset_version: unique(datasets.map(({ dataset_version }) => dataset_version)),
    methodology,
    quality_state: "Derived",
    inputs: datasets.map(({ name, quality_state }) => ({ name, quality_state })),
    limitations: [...datasets.map((dataset) => dataset.limitations), limitations]
      .filter(Boolean)
      .join(" "),
  };
}

/** Where distances start: a pin, or a demo plot whose outline is itself an input. */
interface Origin {
  point: string;
  edge: string;
  datasets: Dataset[];
  demo: boolean;
}

const PIN: Origin = { point: "the pin", edge: "the pin", datasets: [], demo: false };
const plotOrigin = (outline: Dataset, demo: boolean): Origin => ({
  point: "the centre of the plot",
  edge: "the nearest edge of the plot",
  datasets: [outline],
  demo,
});
const PLOT = plotOrigin(DATASETS.demoParcels, true);

function distanceIndicator(
  label: string,
  place: Proximity | null,
  dataset: Dataset,
  origin: Origin,
  from = origin.point,
): Indicator {
  return {
    label,
    value: place ? `${place.name}, ${formatDistance(place.distanceM)}` : "None mapped",
    demo: origin.demo,
    ...derivedFrom(
      [dataset, ...origin.datasets],
      `Straight-line distance from ${from} to the nearest feature in the dataset.`,
      PREVIEW_NOTE,
    ),
  };
}

function watercourseGroup(
  { watercourse, watercourseBand }: Pick<SiteAnalysis, "watercourse" | "watercourseBand">,
  origin: Origin,
): IndicatorGroup {
  return {
    title: "Watercourse proximity",
    indicators: [
      distanceIndicator(
        "Nearest mapped watercourse",
        watercourse,
        DATASETS.watercourses,
        origin,
        origin.edge,
      ),
      {
        label: "Screening distance",
        value: watercourseBand ? WATERCOURSE_BAND_LABELS[watercourseBand] : "None mapped",
        demo: origin.demo,
        ...derivedFrom(
          [DATASETS.watercourses, ...origin.datasets],
          `Compares the straight-line distance from ${origin.edge} to the mapped centre line with our own ${WATERCOURSE_BANDS_M.inner} m and ${WATERCOURSE_BANDS_M.outer} m thresholds.`,
          "It does not show whether a site floods, and it is not a legal riparian boundary.",
        ),
      },
    ],
  };
}

export function siteIndicators(
  analysis: SiteAnalysis,
  origin: Origin = PIN,
): IndicatorGroup[] {
  return [
    {
      title: "Access",
      indicators: [
        distanceIndicator("Major road", analysis.road, DATASETS.roads, origin),
        distanceIndicator("Transit stop", analysis.transit, DATASETS.transitStops, origin),
      ],
    },
    watercourseGroup(analysis, origin),
    {
      title: "Shopping and healthcare",
      indicators: [
        ...analysis.retail.map((place) =>
          distanceIndicator("Retail", place, DATASETS.landmarks, origin),
        ),
        ...analysis.medical.map((place) =>
          distanceIndicator("Hospital", place, DATASETS.landmarks, origin),
        ),
      ],
    },
  ];
}

interface PlotFacts {
  areaSqm: number;
  areaMethod: string;
  /** Where the outline came from. */
  outline: Dataset;
  demo: boolean;
}

/** Indicators for a plot on a sales map. `analysis` is null outside the analysis area. */
export function plotIndicators(
  { areaSqm, areaMethod, outline, demo }: PlotFacts,
  analysis: SiteAnalysis | null,
): IndicatorGroup[] {
  return [
    {
      title: "Plot",
      indicators: [
        {
          label: "Plot area",
          value: `${sqm(areaSqm)} (${sqmToAcres(areaSqm).toFixed(2)} acres)`,
          demo,
          ...derivedFrom([outline], areaMethod),
        },
      ],
    },
    ...(analysis ? siteIndicators(analysis, plotOrigin(outline, demo)) : []),
  ];
}

export function parcelIndicators(
  { areaSqm, zoning, greenCanopy }: ParcelProperties,
  analysis: ParcelAnalysis,
): IndicatorGroup[] {
  const { source, dataset_version, quality_state, limitations } = DATASETS.demoParcels;
  const invented = (label: string, value: string): Indicator => ({
    label,
    value,
    demo: true,
    source,
    dataset_version,
    methodology: "Typed in as an example. Nothing was measured or looked up.",
    quality_state,
    limitations,
  });
  const calculated = (label: string, value: string, methodology: string): Indicator => ({
    label,
    value,
    demo: true,
    ...derivedFrom([DATASETS.demoParcels], methodology),
  });

  return [
    {
      title: "Plot and zoning",
      indicators: [
        calculated(
          "Plot area",
          `${sqm(areaSqm)} (${analysis.areaAcres.toFixed(2)} acres)`,
          "Geodesic area of the demo outline.",
        ),
        invented("Zone", `${zoning.code}, ${zoning.use}`),
        invented("Plot ratio", String(zoning.plotRatio)),
        calculated(
          "Buildable floor area",
          sqm(analysis.buildableGfaSqm),
          "Plot area multiplied by the plot ratio.",
        ),
        calculated(
          "Maximum footprint",
          `${sqm(analysis.maxFootprintSqm)} (${zoning.groundCoveragePct}%)`,
          "Plot area multiplied by the ground coverage percentage.",
        ),
        invented("Maximum height", `${zoning.maxFloors} floors`),
      ],
    },
    {
      title: "Vegetation",
      indicators: [
        invented("Canopy cover", `${greenCanopy.coverPct}%`),
        invented("Mean NDVI", greenCanopy.ndvi.toFixed(2)),
      ],
    },
    watercourseGroup(analysis, PLOT),
    {
      title: "Access and landmarks",
      indicators: [
        distanceIndicator("Major road", analysis.road, DATASETS.roads, PLOT),
        distanceIndicator("Transit stop", analysis.transit, DATASETS.transitStops, PLOT),
        ...analysis.amenities.map((place) =>
          distanceIndicator(capitalise(place.kind), place, DATASETS.landmarks, PLOT),
        ),
      ],
    },
  ];
}

const baseFeature = (methodology: string, limitation: string): Evidence => {
  const { source, dataset_version, quality_state, limitations } = DATASETS.baseFeatures;
  return {
    source,
    dataset_version,
    methodology,
    quality_state,
    limitations: `${limitations} ${limitation}`,
  };
};

export const LAYER_EVIDENCE: Record<LayerKey, Evidence> = {
  buildings: baseFeature(
    "Building outlines raised to the height recorded in the map tiles.",
    "Many heights are estimated or missing.",
  ),
  watercourse: derivedFrom(
    [DATASETS.watercourses],
    `Areas within ${WATERCOURSE_BANDS_M.inner} m and ${WATERCOURSE_BANDS_M.outer} m of the mapped centre line, in a straight line. Edges are simplified by about 3 m.`,
    "It does not show where floods occur, and it is not a legal riparian boundary.",
  ),
  canopy: baseFeature(
    "Areas mapped as trees or grass. Demo parcels are shaded by a fictional canopy figure.",
    "It does not measure tree density or health.",
  ),
  transit: derivedFrom(
    [DATASETS.transitStops],
    `Areas within ${TRANSIT_BANDS_M.near} m and ${TRANSIT_BANDS_M.far} m of a mapped stop, in a straight line. Edges are simplified by about 3 m.`,
    "Actual routes on foot are longer, and service levels are not considered.",
  ),
};
