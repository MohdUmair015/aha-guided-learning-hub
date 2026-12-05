export const traceFields = [
  ["low", "Low"],
  ["high", "High"],
  ["mid", "Mid"],
  ["value", "Middle value"],
  ["decision", "Boundary decision"],
] as const;
type Field = (typeof traceFields)[number][0];
type Row = Record<Field, string> & { id: number };
export interface TraceDraft {
  rows: Row[];
  finalIndex: string;
  inspectedCount: string;
}
export const blankTraceRow = (id: number): Row => ({
  id,
  low: "",
  high: "",
  mid: "",
  value: "",
  decision: "",
});
export const emptyTrace = (): TraceDraft => ({
  rows: [blankTraceRow(0)],
  finalIndex: "",
  inspectedCount: "",
});

export function serializeTrace(trace: TraceDraft): string {
  const comparisons = trace.rows.flatMap((row) => {
    const entries = traceFields.flatMap(([key, label]) =>
      row[key].trim() ? [label.toLowerCase() + " = " + row[key].trim()] : [],
    );
    return entries.length ? [entries.join(", ")] : [];
  });
  return [
    ...comparisons.map((line, index) => `Comparison ${index + 1}: ${line}`),
    trace.finalIndex.trim() && `Final index = ${trace.finalIndex.trim()}`,
    trace.inspectedCount.trim() && `${trace.inspectedCount.trim()} middle elements inspected`,
  ]
    .filter(Boolean)
    .join("\n");
}
