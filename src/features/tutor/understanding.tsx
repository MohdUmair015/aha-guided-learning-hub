import { useEffect, useRef, useState } from "react";
import { PracticeArray } from "./practice";
import { ArrowRight, Check, Lightbulb, Sprout, RotateCcw } from "lucide-react";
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
      {solution.iterations.length > 0 && <Walkthrough solution={solution} />}
    </section>
  );
}
function Walkthrough({ solution }: { solution: WorkedSolution }) {
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = solution.iterations.length - 1;
  const step = solution.iterations[current];
  useEffect(() => {
    if (!playing || current >= last) return;
    const timer = window.setTimeout(() => {
      setCurrent(current + 1);
      if (current + 1 === last) setPlaying(false);
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [current, last, playing]);
  if (!step) return null;
  const found = current === last && step.mid === solution.finalIndex;
  function seek(index: number) {
    setPlaying(false);
    setCurrent(index);
  }
  function replay() {
    setCurrent(0);
    setPlaying(last > 0);
  }
  return (
    <section
      className="mt-5 bg-background rounded-md p-3 sm:p-4"
      aria-labelledby="walkthrough-heading"
    >
      <h4 id="walkthrough-heading" className="font-semibold text-sm mb-2">
        Animated dry run
      </h4>
      <div aria-live="polite" aria-atomic="true" className="text-sm leading-6 mb-3">
        <p className="font-semibold">
          Iteration {current + 1} of {solution.iterations.length}
        </p>
        <p>
          <code>
            mid = floor(({step.low} + {step.high}) / 2) = {step.mid}
          </code>
        </p>
        <p>
          Middle value {step.value}. {step.decision}
        </p>
        {found && (
          <p className="font-semibold text-primary">
            Target found at index {solution.finalIndex} after {solution.inspectedCount} inspections.
          </p>
        )}
      </div>
      <PracticeArray step={step} foundIndex={found ? solution.finalIndex : undefined} />
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Animation controls">
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-label="Previous iteration"
          disabled={current === 0}
          onClick={() => seek(current - 1)}
        >
          Previous
        </Button>
        <Button
          type="button"
          size="sm"
          variant="tutor"
          aria-disabled={current === last}
          className="aria-disabled:opacity-50"
          onClick={() => {
            if (current < last) setPlaying(!playing);
          }}
        >
          {playing ? "Pause" : "Play animation"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-label="Next iteration"
          disabled={current === last}
          onClick={() => seek(current + 1)}
        >
          Next
        </Button>
        <Button type="button" size="sm" variant="quiet" onClick={replay}>
          Replay
        </Button>
      </div>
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
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (run.status === "completed") heading.current?.focus();
  }, [run.status, run.runId]);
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
      {run.messages.at(-1)?.role === "tutor" && (
        <p className="text-sm leading-6 mb-4">{run.messages.at(-1)?.content}</p>
      )}
      <span className="eyebrow text-muted-foreground">Your understanding, today</span>
      <h2
        id="understanding-heading"
        ref={heading}
        tabIndex={-1}
        className="section-title mt-2 mb-4"
      >
        {run.summary.label}
      </h2>
      <p className="text-sm leading-7 text-muted-foreground">{run.summary.explanation}</p>
      {run.turnsUsed > 0 && (
        <section className="mt-5" aria-labelledby="recap-heading">
          <h3 id="recap-heading" className="text-sm font-semibold">
            Your run at a glance
          </h3>
          <ol className="recap-journey" aria-label="Attempts and hints">
            {run.messages
              .flatMap((message, position) => {
                if (message.role !== "learner") return [];
                const reply = run.messages[position + 1];
                const action = reply?.role === "tutor" ? reply.action : undefined;
                return [{ id: message.id, action, fallback: reply?.fallback }];
              })
              .map(({ id, action, fallback }, index) => (
                <li key={id}>
                  <span className="font-medium">Attempt {index + 1}</span>
                  {action === "hint" && (
                    <span>
                      <Lightbulb className="size-3.5" aria-hidden="true" />{" "}
                      {fallback ? "Fallback hint" : "Hint received"}
                    </span>
                  )}
                  {action === "clarification" && <span>Clarification</span>}
                  {action === "redirect" && <span>Redirected</span>}
                  {action === "correct" && <span>Trace complete</span>}
                  {(action === "finish" || action === "solution") && <span>Solution revealed</span>}
                </li>
              ))}
          </ol>
        </section>
      )}
      {run.analysis && (
        <details className="mt-5 border-t pt-4">
          <summary className="cursor-pointer text-sm font-semibold text-primary">
            Detailed learning analysis
          </summary>
          <div className="mt-4 space-y-4 text-xs leading-6">
            {run.analysis.understood.length > 0 && (
              <section aria-labelledby="analysis-understood-heading">
                <h4 id="analysis-understood-heading" className="font-semibold text-sm mb-1.5">
                  What you understood
                </h4>
                <ul className="list-disc pl-5 space-y-1">
                  {run.analysis.understood.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            )}
            {run.analysis.attempts.length > 0 && (
              <section aria-labelledby="analysis-attempts-heading">
                <h4 id="analysis-attempts-heading" className="font-semibold text-sm mb-2">
                  Attempt-by-attempt diagnosis
                </h4>
                <div className="space-y-3">
                  {run.analysis.attempts.map((entry) => (
                    <div key={entry.attemptNumber} className="rounded-md border p-3 bg-background">
                      <p className="font-semibold">
                        Attempt {entry.attemptNumber} ·{" "}
                        {entry.status === "correct"
                          ? "Complete & accurate"
                          : entry.status === "help"
                            ? "Guidance requested"
                            : entry.status === "misconception"
                              ? "Misconception identified"
                              : entry.status === "redirect"
                                ? "Off-topic / invalid"
                                : entry.status === "solution"
                                  ? "Solution requested"
                                  : "Partial reasoning"}
                      </p>
                      {entry.evidence.length > 0 && (
                        <p className="mt-1 text-muted-foreground">
                          Evidence: {entry.evidence.map((quote) => `“${quote}”`).join(" · ")}
                        </p>
                      )}
                      {entry.findings.length > 0 ? (
                        <ul className="mt-2 space-y-1.5">
                          {entry.findings.map((finding, idx) => (
                            <li key={idx}>
                              <span className="font-medium">{finding.issue}:</span>{" "}
                              {finding.whyIncorrect}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 text-primary">
                          No mistakes or missing reasoning identified.
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
            <section aria-labelledby="analysis-progression-heading">
              <h4 id="analysis-progression-heading" className="font-semibold text-sm mb-1">
                How your reasoning progressed
              </h4>
              <p className="text-muted-foreground">{run.analysis.progression}</p>
            </section>
          </div>
        </details>
      )}
      {run.solutionAuthorized && run.solution && <SolutionTable solution={run.solution} />}
      <div className="mt-6 border-l-2 border-primary pl-4">
        <h4 className="text-xs font-semibold flex gap-2 items-center">
          <ArrowRight className="size-3" />
          One next step
        </h4>
        <p className="text-sm leading-6 mt-2">{run.summary.nextStep}</p>
      </div>
      <Button variant="tutor" className="mt-7 w-full" disabled={pending} onClick={onNewRun}>
        <RotateCcw />
        Start New Run
      </Button>
    </div>
  );
}
