"use client";

import { useEffect, useMemo, useState } from "react";

import { Separator } from "@/components/ui/separator";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { amenities, majorRoads, transitStops, watercourses } from "@/data/nairobiContext";
import { formatAddress, reverseGeocode } from "@/lib/geocoding";
import { analyseSite, isWithin } from "@/lib/spatial";
import { submitSitePackRequest } from "@/lib/supabase";
import { IndicatorGroups, siteIndicators } from "@/modules/assess";
import type { CustomSite } from "@/types/spatial";
import { CONTEXT_BOUNDS, WATERCOURSE_BANDS_M } from "./constants";
import { Row, Section } from "./DrawerParts";
import { LeadForm } from "./LeadForm";

/** Mount with a key per location: the address is looked up once. */
export function SiteDetails({ site }: { site: CustomSite }) {
  const { center, name } = site;
  const [lng, lat] = center;
  // undefined while loading, empty when the lookup found nothing or failed.
  const [address, setAddress] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();
    reverseGeocode(center, controller.signal)
      .then((found) => setAddress(formatAddress(found)))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Address lookup failed:", error);
        setAddress("");
      });
    return () => controller.abort();
  }, [center]);

  const indicators = useMemo(
    () =>
      isWithin(center, CONTEXT_BOUNDS)
        ? siteIndicators(
            analyseSite(center, {
              roads: majorRoads,
              watercourses,
              transitStops,
              amenities,
              watercourseBandsM: WATERCOURSE_BANDS_M,
            }),
          )
        : null,
    [center],
  );

  const coordinates = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  // A street found by name is also its own nearest road.
  const repeatsName = name && address?.toLowerCase().startsWith(name.toLowerCase());
  const locationLabel = (repeatsName ? [address] : [name, address]).filter(Boolean).join(", ");

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <SheetHeader className="pr-12">
        <SheetTitle className="text-lg font-semibold">Custom Site Assessment</SheetTitle>
        <SheetDescription aria-live="polite">
          {locationLabel || (address === undefined ? "Finding the address…" : "Address not found")}
        </SheetDescription>
      </SheetHeader>

      <div className="space-y-5 px-4 pb-6">
        <p className="rounded-lg bg-muted px-3 py-2 text-xs">
          Desktop screening only, not a zoning, flood or legal assessment. Official zoning and
          survey verification requires a full site pack. Select any row to see its source, method
          and limitations.
        </p>

        <Section title="Location">
          <Row label="GPS (lat, lng)">{coordinates}</Row>
        </Section>

        {indicators ? (
          <IndicatorGroups groups={indicators} />
        ) : (
          <p className="text-muted-foreground">
            This point is outside our mapped area of Nairobi and southern Kiambu, so its indicators
            are not available.
          </p>
        )}

        <Separator />
        <LeadForm
          subject={locationLabel || coordinates}
          title="Request a feasibility pack"
          submitLabel="Request Full Zoning & Feasibility Pack"
          onSend={(contact) =>
            submitSitePackRequest({
              parcel_id: null,
              // Six decimals is about 10 cm.
              custom_lat: Number(lat.toFixed(6)),
              custom_lng: Number(lng.toFixed(6)),
              location_label: locationLabel.slice(0, 300) || null,
              ...contact,
            })
          }
        />
      </div>
    </div>
  );
}
