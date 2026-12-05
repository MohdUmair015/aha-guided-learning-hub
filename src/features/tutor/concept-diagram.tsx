import { useState } from "react";
import { Button } from "@/components/ui/button";

const comparisons = {
  midpoint: {
    label: "Find the midpoint",
    rule: "mid = floor((low + high) / 2)",
    explanation:
      "Average the two boundary indices and round down. Compare the value at that index with the target.",
  },
  left: {
    label: "Target is smaller",
    rule: "high = mid − 1",
    explanation:
      "Keep the lower indices. The midpoint and everything to its right can be discarded.",
  },
  right: {
    label: "Target is larger",
    rule: "low = mid + 1",
    explanation:
      "Keep the higher indices. The midpoint and everything to its left can be discarded.",
  },
  match: {
    label: "Target matches",
    rule: "return mid",
    explanation: "The middle value equals the target. The search is complete.",
  },
} as const;

export function ConceptDiagram() {
  const [view, setView] = useState<keyof typeof comparisons>("midpoint");
  const concept = comparisons[view];
  return (
    <section className="concept-diagram" aria-labelledby="concept-diagram-heading">
      <h3 id="concept-diagram-heading" className="section-title text-lg">
        How the range changes
      </h3>
      <div className="flex flex-wrap gap-2 mt-3" role="group" aria-label="Explore a comparison">
        {Object.entries(comparisons).map(([key, entry]) => (
          <Button
            type="button"
            key={key}
            size="sm"
            variant={view === key ? "secondary" : "outline"}
            aria-pressed={view === key}
            onClick={() => setView(key as keyof typeof comparisons)}
          >
            {entry.label}
          </Button>
        ))}
      </div>
      <div className="concept-range" data-comparison={view} aria-hidden="true">
        <span>low side</span>
        <span>mid</span>
        <span>high side</span>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <p className="font-medium text-primary">
          <code>{concept.rule}</code>
        </p>
        <p className="mt-1 text-sm leading-6">{concept.explanation}</p>
      </div>
    </section>
  );
}
