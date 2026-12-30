const PARCEL_PARAM = "parcel";

/** Browser only: call from effects and event handlers, never while rendering. */
export function readParcelParam(): string | null {
  return new URLSearchParams(window.location.search).get(PARCEL_PARAM);
}

/**
 * Sets or removes ?parcel= without a reload or a new history entry, keeping any
 * other parameters. Returns the full URL.
 */
export function writeParcelParam(parcelId: string | null): string {
  const url = new URL(window.location.href);
  if (parcelId === null) url.searchParams.delete(PARCEL_PARAM);
  else url.searchParams.set(PARCEL_PARAM, parcelId);
  if (url.href !== window.location.href) window.history.replaceState(null, "", url);
  return url.href;
}
