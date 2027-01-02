import { ActionForm } from "@/components/ActionForm";
import { SELECT_CLASS } from "@/components/Field";
import { Input } from "@/components/ui/input";
import { deletePlot, savePlot } from "./actions";
import { SALES_STATUS, SALES_STATUSES } from "./status";
import { StatusLabel } from "./StatusLabel";
import type { Plot } from "./types";

const number = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });

interface PlotTableProps {
  slug: string;
  plots: Plot[];
  manage: boolean;
}

export function PlotTable({ slug, plots, manage }: PlotTableProps) {
  if (plots.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        No plots yet.
      </p>
    );
  }
  return (
    <ul className="divide-y rounded-xl border text-sm">
      {plots.map(({ code, status, priceKes, areaSqm }) => (
        <li key={code} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
          <span className="min-w-24 flex-1">
            <span className="font-medium">{code}</span>
            <span className="block text-xs text-muted-foreground">
              About {number.format(areaSqm)} m²
            </span>
          </span>
          {manage ? (
            <>
              <ActionForm
                action={savePlot}
                submitLabel="Save"
                variant="outline"
                className="flex flex-wrap items-center gap-2"
              >
                <input type="hidden" name="slug" value={slug} />
                <input type="hidden" name="code" value={code} />
                <select
                  name="status"
                  aria-label={`Status of plot ${code}`}
                  defaultValue={status}
                  className={SELECT_CLASS}
                >
                  {SALES_STATUSES.map((option) => (
                    <option key={option} value={option}>
                      {SALES_STATUS[option].label}
                    </option>
                  ))}
                </select>
                <Input
                  name="price"
                  inputMode="numeric"
                  aria-label={`Price of plot ${code} in KES`}
                  placeholder="Price in KES"
                  defaultValue={priceKes === null ? undefined : number.format(priceKes)}
                  className="w-36"
                />
              </ActionForm>
              <ActionForm
                action={deletePlot}
                submitLabel="Delete"
                variant="ghost"
                confirm={`Delete plot ${code}? This cannot be undone.`}
              >
                <input type="hidden" name="slug" value={slug} />
                <input type="hidden" name="code" value={code} />
              </ActionForm>
            </>
          ) : (
            <>
              <StatusLabel status={status} />
              <span className="tabular-nums">
                {priceKes === null ? "No price" : `KES ${number.format(priceKes)}`}
              </span>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
