import type { Evidence } from "./types";

export function EvidenceList({ evidence }: { evidence: Evidence }) {
  const rows: [term: string, detail: string][] = [
    ["Source", evidence.source],
    ["Dataset version", evidence.dataset_version],
    ["Methodology", evidence.methodology],
    ["Quality state", evidence.quality_state],
  ];
  if (evidence.quality_state === "Derived") {
    rows.push([
      "Inputs",
      evidence.inputs.map(({ name, quality_state }) => `${name} (${quality_state})`).join(", "),
    ]);
  }
  rows.push(["Limitations", evidence.limitations]);

  return (
    <dl className="space-y-1.5 rounded-md bg-muted px-3 py-2 text-xs">
      {rows.map(([term, detail]) => (
        <div key={term}>
          <dt className="font-medium">{term}</dt>
          <dd className="text-muted-foreground">{detail}</dd>
        </div>
      ))}
    </dl>
  );
}
