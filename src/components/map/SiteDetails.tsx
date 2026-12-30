"use client";

import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { amenities, majorRoads, transitStops, watercourses } from "@/data/nairobiContext";
import { formatAddress, reverseGeocode } from "@/lib/geocoding";
import { analyseSite, isWithin } from "@/lib/spatial";
import type { CustomSite, RiparianStatus } from "@/types/spatial";
import { CONTEXT_BOUNDS, FLOOD_BANDS_M } from "./constants";
import { DistanceRow, RISK_STYLES, Row, Section } from "./DrawerParts";
import { LeadForm } from "./LeadForm";

const RIPARIAN: Record<RiparianStatus, { label: string; style: string }> = {
  high: { label: `Inside ${FLOOD_BANDS_M.high} m buffer`, style: RISK_STYLES.high },
  moderate: { label: `Inside ${FLOOD_BANDS_M.moderate} m buffer`, style: RISK_STYLES.moderate },
  clear: { label: `Clear of ${FLOOD_BANDS_M.moderate} m buffer`, style: RISK_STYLES.low },
};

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

  const analysis = useMemo(
    () =>
      isWithin(center, CONTEXT_BOUNDS)
        ? analyseSite(center, {
            roads: majorRoads,
            watercourses,
            transitStops,
            amenities,
            riparianBandsM: FLOOD_BANDS_M,
          })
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
          Desktop screening only. Zoning, boundaries and flood levels must be officially verified,
          which requires a full site pack.
        </p>

        <Section title="Location">
          <Row label="GPS (lat, lng)">{coordinates}</Row>
          {analysis && <DistanceRow label="Major road" place={analysis.road} />}
          {analysis && <DistanceRow label="Transit stop" place={analysis.transit} />}
        </Section>

        {analysis ? (
          <>
            <Section title="Water and flood buffer">
              <DistanceRow label="Watercourse" place={analysis.watercourse} />
              <Row label="Riparian check">
                <Badge className={RIPARIAN[analysis.riparian].style}>
                  {RIPARIAN[analysis.riparian].label}
                </Badge>
              </Row>
            </Section>

            <Section title="Shopping and healthcare">
              {analysis.retail.map((place) => (
                <DistanceRow key={place.name} label="Retail" place={place} />
              ))}
              {analysis.medical.map((place) => (
                <DistanceRow key={place.name} label="Hospital" place={place} />
              ))}
              <p className="pt-2 text-xs text-muted-foreground">
                Straight-line distances from the pin to features mapped in OpenStreetMap. Small
                streams, drains and many transit stops are not mapped.
              </p>
            </Section>
          </>
        ) : (
          <p className="text-muted-foreground">
            This point is outside our mapped area of Nairobi and southern Kiambu, so distances and
            the flood buffer check are not available.
          </p>
        )}

        <Separator />
        <LeadForm
          subject={locationLabel || coordinates}
          title="Request a feasibility pack"
          submitLabel="Request Full Zoning & Feasibility Pack"
          target={{
            parcel_id: null,
            // Six decimals is about 10 cm.
            custom_lat: Number(lat.toFixed(6)),
            custom_lng: Number(lng.toFixed(6)),
            location_label: locationLabel.slice(0, 300) || null,
          }}
        />
      </div>
    </div>
  );
}
