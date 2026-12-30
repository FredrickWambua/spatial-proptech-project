# Project: Spatial PropTech & Built-Environment Intelligence Platform

## Overview
An interactive web mapping and spatial intelligence application for real estate development and built-environment analysis (starting with Nairobi corridors such as Kilimani, Westlands, and Loresho/Kiambu Road). Built with Next.js (App Router), TypeScript, MapLibre GL JS, Turf.js, shadcn/ui, and Supabase (PostGIS).

## Tech Stack & Libraries
- **Framework:** Next.js (App Router, `src/` directory), React, TypeScript (strict mode)
- **Mapping:** `maplibre-gl` + `react-map-gl/maplibre`
- **Spatial Analysis:** `@turf/turf` (client-side buffers, area calculations, distance measurements)
- **Styling & UI:** Tailwind CSS + `shadcn/ui` + `lucide-react`
- **Database:** Supabase (`@supabase/supabase-js`) with PostGIS (`EPSG:4326`)

## Critical Architecture Rules
1. **Client-Only Map Rendering:** MapLibre GL JS relies on browser WebGL and `window`. Always mark map components with `'use client'` and load the main map canvas via `next/dynamic` with `{ ssr: false }`.
2. **Map CSS:** Always import `maplibre-gl/dist/maplibre-gl.css` inside the map wrapper component so controls and popups render properly.
3. **Coordinate Order:** GeoJSON and MapLibre use `[longitude, latitude]` (e.g., Nairobi center: `[36.8219, -1.2921]`). Never reverse to `[lat, lng]`.
4. **Type Safety:** Strictly type all spatial data using `@types/geojson` (`FeatureCollection`, `Feature`, `Polygon`, `Point`). Define domain interfaces in `src/types/spatial.ts`.
5. **UI Layout Pattern:** Full-viewport map (`h-screen w-screen overflow-hidden`) with floating glassmorphic `shadcn/ui` control panels:
   - **Left Floating Panel:** Layer toggles (3D Buildings, Flood/Drainage Risk Zones, Green Canopy/NDVI, Transit Isochrones) & corridor presets.
   - **Right Slide-Over Sheet (`Sheet`):** Opens when a user clicks a parcel, displaying zoning metrics, environmental scores, Turf.js proximity calculations, and a lead-capture form ("Request Site Pack").

## Folder Structure
- `src/app/page.tsx` — Main full-screen map entry point (dynamically imports MapCanvas)
- `src/components/map/MapCanvas.tsx` — Core MapLibre GL JS instance, sources, and interactive layers
- `src/components/map/LayerControls.tsx` — Floating UI for toggling spatial & ESG layers
- `src/components/map/ParcelDrawer.tsx` — Slide-over drawer with parcel metrics & lead capture form
- `src/data/mockNairobiParcels.ts` — Typed GeoJSON fallback dataset for immediate local testing before Supabase connection
- `src/lib/spatial.ts` — Turf.js helper functions (area in sqm/acres, distance to major roads/amenities)
- `src/lib/supabase.ts` — Supabase client initialization
- `src/types/spatial.ts` — GeoJSON property types and database models

## Coding Conventions
- Keep map layer IDs and source IDs centralized as constants.
- Ensure cursor changes to `pointer` on `onMouseEnter` over interactive parcel layers and resets on `onMouseLeave`.
- Prefer clean, minimal cartographic styling with high-contrast data overlays.
