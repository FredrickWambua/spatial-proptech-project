import { SALES_STATUS } from "./status";
import type { SalesStatus } from "./types";

export function StatusLabel({ status, count }: { status: SalesStatus; count?: number }) {
  const { label, color } = SALES_STATUS[status];
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className="size-2 rounded-full" style={{ background: color }} />
      {count !== undefined && <span className="tabular-nums">{count}</span>}
      {label}
    </span>
  );
}
