import type { Dataset } from "@/modules/data-hub";

interface EvidenceBase {
  source: string;
  dataset_version: string;
  methodology: string;
  limitations: string;
}

/** The evidence every indicator must carry. Derived values also list their inputs. */
export type Evidence = EvidenceBase &
  (
    | { quality_state: "Verified source" | "Unverified" }
    | { quality_state: "Derived"; inputs: Pick<Dataset, "name" | "quality_state">[] }
  );

export type Indicator = Evidence & {
  label: string;
  value: string;
  /** Uses fictional data, so it must be labelled as a demo. */
  demo: boolean;
};

export interface IndicatorGroup {
  title: string;
  indicators: Indicator[];
}
