"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Check, CircleCheck, Link } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { amenities, majorRoads, transitStops, watercourses } from "@/data/nairobiContext";
import { writeParcelParam } from "@/lib/parcelUrl";
import { analyseParcel, formatDistance } from "@/lib/spatial";
import { submitSitePackRequest } from "@/lib/supabase";
import type { ParcelFeature, Proximity, RiskLevel } from "@/types/spatial";
import { CORRIDORS } from "./constants";

const RISK_STYLES: Record<RiskLevel, string> = {
  low: "bg-emerald-100 text-emerald-900",
  moderate: "bg-amber-100 text-amber-900",
  high: "bg-red-100 text-red-900",
};

const number = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });
const sqm = (value: number) => `${number.format(value)} m²`;

interface ParcelDrawerProps {
  parcel: ParcelFeature | null;
  open: boolean;
  onClose: () => void;
}

export function ParcelDrawer({ parcel, open, onClose }: ParcelDrawerProps) {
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
        {parcel && <ParcelDetails key={parcel.properties.id} parcel={parcel} />}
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
        <LeadForm parcelId={id} parcelName={name} />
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

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 font-medium">{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/60 py-1.5">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="text-right tabular-nums">{children}</span>
    </div>
  );
}

function DistanceRow({ label, place }: { label: string; place: Proximity | null }) {
  return (
    <Row label={label}>
      {place ? `${place.name}, ${formatDistance(place.distanceM)}` : "None mapped"}
    </Row>
  );
}

type FormStatus = "idle" | "sending" | "sent" | "failed";

function LeadForm({ parcelId, parcelName }: { parcelId: string; parcelName: string }) {
  const [status, setStatus] = useState<FormStatus>("idle");
  const [nameError, setNameError] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (field: string) => String(form.get(field) ?? "").trim();
    // Native validation counts spaces, so check the trimmed name.
    if (read("name").length < 2) {
      setNameError(true);
      return;
    }
    setNameError(false);
    setStatus("sending");
    try {
      await submitSitePackRequest({
        parcel_id: parcelId,
        full_name: read("name"),
        email: read("email"),
        phone: read("phone") || null,
        message: read("message") || null,
      });
      setStatus("sent");
    } catch (error) {
      console.error("Site pack request failed:", error);
      setStatus("failed");
    }
  }

  if (status === "sent") {
    return (
      <div role="status" className="flex gap-3 rounded-lg bg-emerald-50 p-4 text-emerald-950">
        <CircleCheck aria-hidden className="size-5 shrink-0" />
        <div>
          <p className="font-medium">Request received</p>
          <p className="mt-1">We have your details and your request for {parcelName}.</p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <h3 className="font-medium">Request site pack</h3>
        <p className="text-xs text-muted-foreground">
          Leave your details to ask for more information on {parcelName}.
        </p>
      </div>
      <Field id="lead-name" label="Full name">
        <Input
          id="lead-name"
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={120}
          aria-invalid={nameError}
          aria-describedby={nameError ? "lead-name-error" : undefined}
        />
        {nameError && (
          <p id="lead-name-error" role="alert" className="text-xs text-destructive">
            Enter your full name.
          </p>
        )}
      </Field>
      <Field id="lead-email" label="Email">
        <Input id="lead-email" name="email" type="email" autoComplete="email" required maxLength={254} />
      </Field>
      <Field id="lead-phone" label="Phone (optional)">
        <Input id="lead-phone" name="phone" type="tel" autoComplete="tel" maxLength={32} placeholder="+254" />
      </Field>
      <Field id="lead-message" label="What are you planning? (optional)">
        <Textarea id="lead-message" name="message" maxLength={1000} />
      </Field>
      {status === "failed" && (
        <p role="alert" className="text-destructive">
          Your request was not sent. Your details are still here, so please try again.
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={status === "sending"}>
        {status === "sending" ? "Sending…" : "Request site pack"}
      </Button>
    </form>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
