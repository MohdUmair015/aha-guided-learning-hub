import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { blankTraceRow, traceFields, type TraceDraft } from "./trace-draft";

export function TraceBuilder({
  trace,
  onChange,
  disabled,
}: {
  trace: TraceDraft;
  onChange: (trace: TraceDraft) => void;
  disabled: boolean;
}) {
  return (
    <fieldset className="space-y-3 min-w-0" disabled={disabled}>
      <legend className="sr-only">Structured trace builder</legend>
      {trace.rows.map((row, index) => (
        <fieldset key={row.id} className="trace-row">
          <legend className="font-semibold text-xs px-1">Comparison {index + 1}</legend>
          {traceFields.map(([key, label]) => (
            <label key={key} className={key === "decision" ? "trace-decision" : undefined}>
              <span className="text-xs font-medium">{label}</span>
              <Input
                className="mt-1 bg-card"
                inputMode={key === "decision" ? "text" : "numeric"}
                maxLength={key === "decision" ? 160 : 16}
                value={row[key]}
                onChange={(event) =>
                  onChange({
                    ...trace,
                    rows: trace.rows.map((current) =>
                      current.id === row.id ? { ...current, [key]: event.target.value } : current,
                    ),
                  })
                }
              />
            </label>
          ))}
          <Button
            type="button"
            size="sm"
            variant="quiet"
            className="justify-self-start"
            aria-label={`Remove comparison ${index + 1}`}
            onClick={() =>
              onChange({ ...trace, rows: trace.rows.filter((current) => current.id !== row.id) })
            }
          >
            <X aria-hidden="true" /> Remove row
          </Button>
        </fieldset>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={trace.rows.length >= 12}
        onClick={() =>
          onChange({
            ...trace,
            rows: [...trace.rows, blankTraceRow((trace.rows.at(-1)?.id ?? -1) + 1)],
          })
        }
      >
        <Plus aria-hidden="true" /> Add comparison
      </Button>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs font-medium">
          Final index
          <Input
            className="mt-1 bg-card"
            inputMode="numeric"
            maxLength={16}
            value={trace.finalIndex}
            onChange={(event) => onChange({ ...trace, finalIndex: event.target.value })}
          />
        </label>
        <label className="text-xs font-medium">
          Inspection count
          <Input
            className="mt-1 bg-card"
            inputMode="numeric"
            maxLength={16}
            value={trace.inspectedCount}
            onChange={(event) => onChange({ ...trace, inspectedCount: event.target.value })}
          />
        </label>
      </div>
    </fieldset>
  );
}
