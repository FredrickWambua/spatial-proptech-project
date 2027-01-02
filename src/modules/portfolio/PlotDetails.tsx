"use client";

import { useMemo } from "react";

import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CONTEXT_BOUNDS, WATERCOURSE_BANDS_M } from "@/components/map/constants";
import { Row, Section } from "@/components/map/DrawerParts";
import { LeadForm } from "@/components/map/LeadForm";
import { amenities, majorRoads, transitStops, watercourses } from "@/data/nairobiContext";
import { analysePlot, isWithin, parcelCenter } from "@/lib/spatial";
import { IndicatorGroups, plotIndicators } from "@/modules/assess";
import { SALES_STATUS } from "./status";
import { submitSalesLead } from "./submitSalesLead";
import type { SalesMapData } from "./types";

const price = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });
const longDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

interface PlotDetailsProps {
  map: SalesMapData;
  plot: SalesMapData["plots"]["features"][number];
  /** The team is checking the map, so enquiries are not sent. */
  preview: boolean;
}

/** Mount with a key per plot, so the form never carries over. */
export function PlotDetails({ map, plot, preview }: PlotDetailsProps) {
  const { code, status, statusDate, priceKes, areaSqm } = plot.properties;
  const { label, color } = SALES_STATUS[status];

  const indicators = useMemo(() => {
    const analysis = isWithin(parcelCenter(plot), CONTEXT_BOUNDS)
      ? analysePlot(plot, {
          roads: majorRoads,
          watercourses,
          transitStops,
          amenities,
          watercourseBandsM: WATERCOURSE_BANDS_M,
        })
      : null;
    return plotIndicators(
      {
        areaSqm,
        areaMethod: map.demo
          ? "Geodesic area of the demo outline."
          : "Area of the supplied outline in UTM Zone 37S (EPSG:32737), calculated in PostGIS.",
        outline: {
          name: "Plot outlines",
          source: map.boundarySource,
          dataset_version: map.boundaryDate,
          quality_state: map.boundaryVerifiedBy ? "Verified source" : "Unverified",
          limitations: map.demo
            ? "The plots are fictional and do not describe real land, ownership or approval."
            : map.boundaryVerifiedBy
              ? `Outlines confirmed by ${map.boundaryVerifiedBy}. This does not confirm title or approvals.`
              : "Outlines have not been confirmed by a licensed surveyor.",
        },
        demo: map.demo,
      },
      analysis,
    );
  }, [map, plot, areaSqm]);

  const consentText = `I agree that ${map.organisation} may use these details to contact me about this plot.`;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <SheetHeader className="pr-12">
        <SheetTitle className="text-lg font-semibold">Plot {code}</SheetTitle>
        <SheetDescription>
          {[map.name, map.locationLabel].filter(Boolean).join(", ")}
        </SheetDescription>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge variant="outline">
            <span aria-hidden className="size-2 rounded-full" style={{ background: color }} />
            {label}
          </Badge>
          {map.demo && <Badge>Demo</Badge>}
        </div>
      </SheetHeader>

      <div className="space-y-5 px-4 pb-6">
        {map.demo && (
          <p className="rounded-lg bg-muted px-3 py-2 text-xs">
            This development is fictional, including its plots and their availability.
          </p>
        )}

        <Section title="Sales details">
          <Row label="Status">{label}</Row>
          <Row label="Price">
            {priceKes === null ? "On request" : `KES ${price.format(priceKes)}`}
          </Row>
          <p className="pt-2 text-xs text-muted-foreground">
            Provided by {map.organisation}, last updated {longDate.format(new Date(statusDate))}.
          </p>
        </Section>

        <IndicatorGroups groups={indicators} />
        <p className="text-xs text-muted-foreground">
          Select any figure to see its source, method and limitations. This is preliminary
          information, not a survey, zoning, flood or title check.
        </p>

        <Separator />
        {status === "sold" ? (
          <p>This plot is sold. Choose another plot on the map to enquire.</p>
        ) : (
          <LeadForm
            subject={`plot ${code} at ${map.name}`}
            title="Ask about this plot"
            submitLabel="Send enquiry"
            consentText={consentText}
            sentMessage={
              map.demo
                ? "This is a demo. On a live map this goes to the developer's sales team."
                : preview
                  ? "This is a preview. Enquiries work on the public map."
                  : undefined
            }
            onSend={async (contact) => {
              if (!map.demo && !preview)
                await submitSalesLead(map.slug, code, consentText, contact);
            }}
          />
        )}
      </div>
    </div>
  );
}
