import { ChevronDown } from "lucide-react";

import { EvidenceList } from "./EvidenceList";
import type { Indicator, IndicatorGroup } from "./types";

export function IndicatorGroups({ groups }: { groups: IndicatorGroup[] }) {
  return groups.map(({ title, indicators }) => (
    <section key={title}>
      <h3 className="mb-1 font-medium">{title}</h3>
      {indicators.map((indicator) => (
        <IndicatorRow key={`${indicator.label} ${indicator.value}`} indicator={indicator} />
      ))}
    </section>
  ));
}

function IndicatorRow({ indicator }: { indicator: Indicator }) {
  const { label, value, demo, quality_state } = indicator;
  return (
    <details className="group border-b border-border/60">
      <summary className="cursor-pointer list-none rounded-sm py-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <span className="flex items-baseline justify-between gap-4">
          <span className="shrink-0 text-muted-foreground">{label}</span>
          <span className="text-right tabular-nums">{value}</span>
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
          {demo && <span className="font-medium text-foreground">Demo,</span>}
          {demo ? quality_state.toLowerCase() : quality_state}
          <ChevronDown
            aria-hidden
            className="size-3.5 transition-transform group-open:rotate-180"
          />
        </span>
      </summary>
      <div className="pb-2">
        <EvidenceList evidence={indicator} />
      </div>
    </details>
  );
}
