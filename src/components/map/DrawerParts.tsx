import type { ReactNode } from "react";

import { formatDistance } from "@/lib/spatial";
import type { Proximity } from "@/types/spatial";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 font-medium">{title}</h3>
      {children}
    </section>
  );
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/60 py-1.5">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="text-right tabular-nums">{children}</span>
    </div>
  );
}

export function DistanceRow({ label, place }: { label: string; place: Proximity | null }) {
  return (
    <Row label={label}>
      {place ? `${place.name}, ${formatDistance(place.distanceM)}` : "None mapped"}
    </Row>
  );
}

export const RISK_STYLES = {
  low: "bg-emerald-100 text-emerald-900",
  moderate: "bg-amber-100 text-amber-900",
  high: "bg-red-100 text-red-900",
};
