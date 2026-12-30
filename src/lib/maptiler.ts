const MAPTILER_HOST = "api.maptiler.com";

/** Reuses the key in the configured style URL; null if that is not a MapTiler URL. */
function readKey(): string | null {
  const styleUrl = process.env.NEXT_PUBLIC_MAP_STYLE_URL;
  if (!styleUrl || !URL.canParse(styleUrl)) return null;
  const { hostname, searchParams } = new URL(styleUrl);
  return hostname === MAPTILER_HOST ? searchParams.get("key") : null;
}

const key = readKey();
export const hasMaptilerKey = key !== null;

/** Full API URL with the key added, or null when no MapTiler key is configured. */
export function maptilerUrl(path: string, params: Record<string, string> = {}): string | null {
  if (!key) return null;
  return `https://${MAPTILER_HOST}/${path}?${new URLSearchParams({ ...params, key })}`;
}
