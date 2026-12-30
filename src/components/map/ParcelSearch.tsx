"use client";

import { useEffect, useState } from "react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { canSearchWhileTyping, MIN_PLACE_QUERY, searchPlaces } from "@/lib/geocoding";
import { matchesParcel, matchLandmarks } from "@/lib/parcelSearch";
import type { ParcelCollection, Place } from "@/types/spatial";

const TYPING_PAUSE_MS = 300;

interface SearchResult {
  id: string;
  title: string;
  code?: string;
  lines: string[];
  select: () => void;
  /** The choice refines this list instead of picking a destination. */
  keepOpen?: boolean;
}

interface ResultGroup {
  label: string;
  items: SearchResult[];
}

interface ParcelSearchProps {
  parcels: ParcelCollection;
  onParcelSelect: (parcelId: string) => void;
  onPlaceSelect: (place: Place) => void;
}

export function ParcelSearch({ parcels, onParcelSelect, onPlaceSelect }: ParcelSearchProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<{ query: string; places: Place[] }>({
    query: "",
    places: [],
  });

  const [requested, setRequested] = useState("");

  const text = query.trim();
  const longEnough = text.length >= MIN_PLACE_QUERY;
  const searchesPlaces = longEnough && (canSearchWhileTyping || requested === text);

  useEffect(() => {
    if (!searchesPlaces) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const places = await searchPlaces(text, controller.signal);
        if (!controller.signal.aborted) setFound({ query: text, places });
      } catch (error) {
        if (controller.signal.aborted) return;
        // Parcel results still work, so a failed place lookup just adds nothing.
        console.error("Place search failed:", error);
        setFound({ query: text, places: [] });
      }
    }, TYPING_PAUSE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, searchesPlaces]);

  // Places from an earlier query are never offered for the current one.
  const placesReady = found.query === text;
  const toResult = (place: Place): SearchResult => ({
    id: place.id,
    title: place.name,
    lines: [place.context],
    select: () => onPlaceSelect(place),
  });
  const lookupResults: SearchResult[] =
    longEnough && !searchesPlaces
      ? [
          {
            id: "request-lookup",
            title: `Search OpenStreetMap for “${text}”`,
            lines: [],
            select: () => setRequested(text),
            keepOpen: true,
          },
        ]
      : (placesReady && searchesPlaces ? found.places : []).map(toResult);
  const groups: ResultGroup[] = [
    {
      label: "Featured Demo Parcels",
      items: parcels.features
        .filter((parcel) => matchesParcel(parcel, text))
        .map(({ properties: { id, name, address, zoning } }) => ({
          id,
          title: name,
          code: id,
          lines: [address, `${zoning.code}, ${zoning.use}`],
          select: () => onParcelSelect(id),
        })),
    },
    {
      label: "Nairobi & Kiambu Locations",
      items: [...(longEnough ? matchLandmarks(text).map(toResult) : []), ...lookupResults],
    },
  ].filter(({ items }) => items.length > 0);

  return (
    <Autocomplete.Root
      items={groups}
      mode="none"
      itemToStringValue={(result: SearchResult) => result.title}
      autoHighlight
      open={open && text !== ""}
      onOpenChange={setOpen}
      value={query}
      onValueChange={(value, { reason }) => {
        // The drawer names the chosen parcel, so the field resets for the next search.
        setQuery(reason === "item-press" ? "" : value);
      }}
    >
      <Autocomplete.InputGroup
        role="search"
        className="relative mt-2.5"
        onKeyDownCapture={(event) => {
          // With text, Escape closes the list and then clears the field. Marking it as
          // handled keeps an open parcel drawer from closing on the same key press.
          if (event.key === "Escape" && query !== "") event.preventDefault();
        }}
      >
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Autocomplete.Input
          aria-label="Search parcels and places"
          placeholder="Search parcels or places"
          render={<Input className="bg-background px-8" />}
        />
        <Autocomplete.Clear
          aria-label="Clear search"
          render={
            <Button
              variant="ghost"
              size="icon-xs"
              className="absolute top-1/2 right-1 -translate-y-1/2 active:not-aria-[haspopup]:-translate-y-1/2"
            />
          }
        >
          <X aria-hidden />
        </Autocomplete.Clear>
      </Autocomplete.InputGroup>

      <Autocomplete.Portal>
        <Autocomplete.Positioner sideOffset={6} align="start" className="z-50 outline-none">
          <Autocomplete.Popup className="max-h-[min(20rem,var(--available-height))] w-(--anchor-width) overflow-y-auto overscroll-contain rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg">
            <Autocomplete.Empty>
              <p className="px-2 py-3 text-center text-sm text-muted-foreground">
                {searchesPlaces && !placesReady ? "Searching…" : `No results for “${text}”`}
              </p>
            </Autocomplete.Empty>
            <Autocomplete.List>
              {({ label, items }: ResultGroup) => (
                <Autocomplete.Group key={label} items={items}>
                  <Autocomplete.GroupLabel className="px-2 pt-1.5 pb-0.5 text-xs text-muted-foreground">
                    {label}
                  </Autocomplete.GroupLabel>
                  <Autocomplete.Collection>
                    {(result: SearchResult) => (
                      <Autocomplete.Item
                        key={result.id}
                        value={result}
                        onClick={(event) => {
                          if (result.keepOpen) event.preventBaseUIHandler();
                          result.select();
                        }}
                        className="cursor-pointer rounded-md px-2 py-1.5 outline-none select-none data-highlighted:bg-accent"
                      >
                        <span className="flex items-baseline justify-between gap-2 text-sm font-medium">
                          {result.title}
                          {result.code && (
                            <span className="shrink-0 text-xs font-normal text-muted-foreground">
                              {result.code}
                            </span>
                          )}
                        </span>
                        {result.lines.map((line) => (
                          <span key={line} className="block text-xs text-muted-foreground">
                            {line}
                          </span>
                        ))}
                      </Autocomplete.Item>
                    )}
                  </Autocomplete.Collection>
                </Autocomplete.Group>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
