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
import { submitSitePackRequest } from "@/lib/supabase";
import { IndicatorGroups, parcelIndicators } from "@/modules/assess";
import type { CustomSite, ParcelFeature } from "@/types/spatial";
import { CORRIDORS, WATERCOURSE_BANDS_M } from "./constants";
import { LeadForm } from "./LeadForm";
import { SiteDetails } from "./SiteDetails";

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
  const { id, name, corridor, address } = parcel.properties;
  const indicators = useMemo(
    () =>
      parcelIndicators(
        parcel.properties,
        analyseParcel(parcel, {
          roads: majorRoads,
          watercourses,
          transitStops,
          amenities,
          watercourseBandsM: WATERCOURSE_BANDS_M,
        }),
      ),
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
          <Badge>Demo</Badge>
          <Badge variant="secondary">{corridor}</Badge>
          <Badge variant="secondary">{CORRIDORS[corridor].county}</Badge>
          <Badge variant="outline">{id}</Badge>
        </div>
      </SheetHeader>

      <div className="space-y-5 px-4 pb-6">
        <p className="rounded-lg bg-muted px-3 py-2 text-xs">
          This parcel is fictional, including its outline, zoning and canopy figures. Select any row
          to see its source, method and limitations.
        </p>

        <IndicatorGroups groups={indicators} />

        <Separator />
        <LeadForm
          subject={name}
          title="Request site pack"
          submitLabel="Request site pack"
          onSend={(contact) => submitSitePackRequest({ parcel_id: id, ...contact })}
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
