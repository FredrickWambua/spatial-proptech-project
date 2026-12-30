"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Link } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { amenities, majorRoads, transitStops, watercourses } from "@/data/nairobiContext";
import { writeParcelParam } from "@/lib/parcelUrl";
import { analyseParcel } from "@/lib/spatial";
import type { CustomSite, ParcelFeature } from "@/types/spatial";
import { CORRIDORS } from "./constants";
import { DistanceRow, RISK_STYLES, Row, Section } from "./DrawerParts";
import { LeadForm } from "./LeadForm";
import { SiteDetails } from "./SiteDetails";

const number = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });
const sqm = (value: number) => `${number.format(value)} m²`;

interface ParcelDrawerProps {
  /** A listed parcel, a custom site, or null before the first selection. */
  content:
    | { kind: "parcel"; parcel: ParcelFeature }
    | { kind: "site"; site: CustomSite }
    | null;
  open: boolean;
  onClose: () => void;
}

export function ParcelDrawer({ content, open, onClose }: ParcelDrawerProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  return (
    // Non-modal, so the map stays usable and another parcel can be picked directly.
    <Sheet
      open={open}
      modal={false}
      disablePointerDismissal
      onOpenChange={(next, details) => {
        // The parcel search claims Escape while it has text to clear.
        if (details.reason === "escape-key" && details.event.defaultPrevented) {
          details.cancel();
          return;
        }
        if (!next) onClose();
      }}
    >
      <SheetContent
        ref={contentRef}
        // Focus the panel, not the first form field, which would scroll past the metrics.
        initialFocus={contentRef}
        showOverlay={false}
        className="gap-0 outline-none bg-popover/90 backdrop-blur-md data-[side=right]:w-full data-[side=right]:sm:max-w-[440px]"
      >
        {content?.kind === "parcel" && (
          <ParcelDetails key={content.parcel.properties.id} parcel={content.parcel} />
        )}
        {content?.kind === "site" && (
          <SiteDetails key={content.site.center.join()} site={content.site} />
        )}
      </SheetContent>
    </Sheet>
  );
}

function ParcelDetails({ parcel }: { parcel: ParcelFeature }) {
  const { id, name, corridor, address, areaSqm, zoning, floodRisk, greenCanopy } =
    parcel.properties;
  const analysis = useMemo(
    () =>
      analyseParcel(parcel, { roads: majorRoads, watercourses, transitStops, amenities }),
    [parcel],
  );

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <SheetHeader className="pr-12">
        <div className="flex items-center gap-2">
          <SheetTitle className="text-lg font-semibold">{name}</SheetTitle>
          <CopyLinkButton parcelId={id} />
        </div>
        <SheetDescription>{address}</SheetDescription>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge variant="secondary">{corridor}</Badge>
          <Badge variant="secondary">{CORRIDORS[corridor].county}</Badge>
          <Badge variant="outline">{id}</Badge>
        </div>
      </SheetHeader>

      <div className="space-y-5 px-4 pb-6">
        <Section title="Plot and zoning">
          <Row label="Plot area">
            {sqm(areaSqm)} ({analysis.areaAcres.toFixed(2)} acres)
          </Row>
          <Row label="Zone">
            {zoning.code}, {zoning.use}
          </Row>
          <Row label="Plot ratio">{zoning.plotRatio}</Row>
          <Row label="Buildable floor area">{sqm(analysis.buildableGfaSqm)}</Row>
          <Row label="Maximum footprint">
            {sqm(analysis.maxFootprintSqm)} ({zoning.groundCoveragePct}%)
          </Row>
          <Row label="Maximum height">{zoning.maxFloors} floors</Row>
        </Section>

        <Section title="Environment">
          <Row label="Flood risk">
            <Badge className={RISK_STYLES[floodRisk.level]}>
              {floodRisk.level[0].toUpperCase() + floodRisk.level.slice(1)}, {floodRisk.score}/100
            </Badge>
          </Row>
          <Row label="Canopy cover">{greenCanopy.coverPct}%</Row>
          <Row label="Mean NDVI">{greenCanopy.ndvi.toFixed(2)}</Row>
          <p className="pt-2 text-xs text-muted-foreground">{floodRisk.note}</p>
        </Section>

        <Section title="Proximity">
          <DistanceRow label="Major road" place={analysis.road} />
          <DistanceRow label="Transit stop" place={analysis.transit} />
          <DistanceRow label="Watercourse" place={analysis.watercourse} />
          {analysis.amenities.map((place) => (
            <DistanceRow
              key={place.name}
              label={place.kind[0].toUpperCase() + place.kind.slice(1)}
              place={place}
            />
          ))}
          <p className="pt-2 text-xs text-muted-foreground">
            Straight-line distances from the centre of the plot to features mapped in
            OpenStreetMap, which lists few transit stops outside central Nairobi.
          </p>
        </Section>

        <Separator />
        <LeadForm
          subject={name}
          title="Request site pack"
          submitLabel="Request site pack"
          target={{ parcel_id: id }}
        />
      </div>
    </div>
  );
}

function CopyLinkButton({ parcelId }: { parcelId: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function handleCopy() {
    const url = writeParcelParam(parcelId);
    try {
      // Undefined outside HTTPS and localhost, which also lands in the catch.
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy the link. You can copy it from the address bar.");
    }
  }

  return (
    <Button variant="outline" size="xs" onClick={handleCopy}>
      {copied ? <Check aria-hidden /> : <Link aria-hidden />}
      {copied ? "Copied" : "Copy link"}
    </Button>
  );
}
