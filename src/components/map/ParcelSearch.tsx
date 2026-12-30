"use client";

import { useState } from "react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { matchesParcel } from "@/lib/parcelSearch";
import type { ParcelCollection, ParcelFeature } from "@/types/spatial";

interface ParcelSearchProps {
  parcels: ParcelCollection;
  onSelect: (parcelId: string) => void;
}

export function ParcelSearch({ parcels, onSelect }: ParcelSearchProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  return (
    <Autocomplete.Root
      items={parcels.features}
      filter={matchesParcel}
      itemToStringValue={(parcel: ParcelFeature) => parcel.properties.name}
      autoHighlight
      open={open && query.trim() !== ""}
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
          aria-label="Search parcels"
          placeholder="Search name, street or zone"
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
                No parcels match “{query.trim()}”
              </p>
            </Autocomplete.Empty>
            <Autocomplete.List>
              {(parcel: ParcelFeature) => {
                const { id, name, address, zoning } = parcel.properties;
                return (
                  <Autocomplete.Item
                    key={id}
                    value={parcel}
                    onClick={() => onSelect(id)}
                    className="cursor-pointer rounded-md px-2 py-1.5 outline-none select-none data-highlighted:bg-accent"
                  >
                    <span className="flex items-baseline justify-between gap-2 text-sm font-medium">
                      {name}
                      <span className="shrink-0 text-xs font-normal text-muted-foreground">
                        {id}
                      </span>
                    </span>
                    <span className="block text-xs text-muted-foreground">{address}</span>
                    <span className="block text-xs text-muted-foreground">
                      {zoning.code}, {zoning.use}
                    </span>
                  </Autocomplete.Item>
                );
              }}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
