import { ArrowRight, Check, Sprout, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RunState, WorkedSolution } from "./types";

export function SolutionTable({ solution }: { solution: WorkedSolution }) {
  return (
    <section className="mt-7 border-t pt-6" aria-labelledby="solution-heading">
      <h3 id="solution-heading" className="section-title text-xl mb-4">
        The worked solution
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <caption className="sr-only">Binary Search iterations authorized by your tutor</caption>
          <thead className="bg-warm">
            <tr>
              {["low", "high", "mid", "array[mid]", "Decision"].map((title) => (
                <th key={title} className="p-2 font-medium">
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {solution.iterations.map((step, index) => (
              <tr key={index} className="border-b">
                <td className="p-2">{step.low}</td>
                <td className="p-2">{step.high}</td>
                <td className="p-2">{step.mid}</td>
                <td className="p-2">{step.value}</td>
                <td className="p-2 leading-5">{step.decision}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs mt-4 leading-6">
        Found at index <strong>{solution.finalIndex}</strong> ·{" "}
        <strong>{solution.inspectedCount}</strong> middle elements inspected
      </p>
    </section>
  );
}
export function Understanding({
  run,
  onNewRun,
  pending,
}: {
  run: RunState;
  onNewRun: () => void;
  pending: boolean;
}) {
  if (run.status !== "completed" || !run.summary) return null;
  return (
    <div className="p-6 gentle-enter">
      <div className="size-11 rounded-full bg-sage text-primary flex items-center justify-center mb-5">
        {run.summary.label === "Demonstrated Understanding" ? (
          <Check className="size-5" />
        ) : (
          <Sprout className="size-5" />
        )}
      </div>
      <span className="eyebrow text-muted-foreground">Your understanding, today</span>
      <h3 className="section-title mt-2 mb-4">{run.summary.label}</h3>
      <p className="text-sm leading-7 text-muted-foreground">{run.summary.explanation}</p>
      <div className="mt-6 border-l-2 border-primary pl-4">
        <h4 className="text-xs font-semibold flex gap-2 items-center">
          <ArrowRight className="size-3" />
          One next step
        </h4>
        <p className="text-sm leading-6 mt-2">{run.summary.nextStep}</p>
      </div>
      {run.solutionAuthorized && run.solution && <SolutionTable solution={run.solution} />}
      <Button variant="tutor" className="mt-7 w-full" disabled={pending} onClick={onNewRun}>
        <RotateCcw />
        Start New Run
      </Button>
    </div>
  );
}
