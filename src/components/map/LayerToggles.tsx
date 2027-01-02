import { Building2, Bus, Droplets, Trees, type LucideIcon } from "lucide-react";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { EvidenceList, LAYER_EVIDENCE } from "@/modules/assess";
import type { LayerKey, LayerVisibility } from "@/types/spatial";
import { COLORS, TRANSIT_BANDS_M, WATERCOURSE_BANDS_M } from "./constants";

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
    key: "watercourse",
    label: "Watercourse proximity",
    hint: `${WATERCOURSE_BANDS_M.inner} m and ${WATERCOURSE_BANDS_M.outer} m from mapped watercourses`,
    icon: Droplets,
    color: COLORS.watercourseInner,
  },
  {
    key: "canopy",
    label: "Green canopy",
    hint: "Mapped vegetation; demo parcels shaded by cover",
    icon: Trees,
    color: COLORS.canopy,
  },
  {
    key: "transit",
    label: "Transit proximity",
    hint: `${TRANSIT_BANDS_M.near} m and ${TRANSIT_BANDS_M.far} m from mapped stops, straight line`,
    icon: Bus,
    color: COLORS.transit,
  },
];

interface LayerTogglesProps {
  layers: LayerVisibility;
  /** Layers to offer; all of them by default. */
  keys?: LayerKey[];
  onLayerChange: (key: LayerKey, visible: boolean) => void;
}

export function LayerToggles({ layers, keys, onLayerChange }: LayerTogglesProps) {
  const options = LAYER_OPTIONS.filter(({ key }) => !keys || keys.includes(key));
  return (
    <ul className="space-y-3">
      {options.map(({ key, label, hint, icon: Icon, color }) => (
        <li key={key}>
          <div className="flex items-center gap-3">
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
          </div>
          <details className="mt-0.5 ml-7 text-xs">
            <summary className="cursor-pointer text-muted-foreground underline underline-offset-2 hover:text-foreground">
              {LAYER_EVIDENCE[key].quality_state} data
              <span className="sr-only">: about {label}</span>
            </summary>
            <div className="mt-1.5">
              <EvidenceList evidence={LAYER_EVIDENCE[key]} />
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
