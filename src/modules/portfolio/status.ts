import type { SalesStatus } from "./types";

/** Always shown with the label, never as colour alone. */
export const SALES_STATUS: Record<SalesStatus, { label: string; color: string }> = {
  available: { label: "Available", color: "#15803d" },
  reserved: { label: "Reserved", color: "#d97706" },
  sold: { label: "Sold", color: "#b91c1c" },
};

export const SALES_STATUSES = Object.keys(SALES_STATUS) as SalesStatus[];
