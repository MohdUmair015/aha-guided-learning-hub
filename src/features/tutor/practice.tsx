import type { SolutionIteration } from "./types";
export const practiceArray = [3, 8, 12, 17, 23, 31, 38, 42, 56] as const;
export function PracticeArray({
  step,
  foundIndex,
}: { step?: SolutionIteration; foundIndex?: number | undefined } = {}) {
  return (
    <div className="array-grid" role="group" aria-label="Sorted array with zero-based indices">
      {practiceArray.map((value, index) => {
        const eliminated = step && (index < step.low || index > step.high);
        const found = foundIndex === index;
        const markers = step
          ? [
              index === step.low && "low",
              index === step.mid && "mid",
              index === step.high && "high",
            ]
              .filter(Boolean)
              .join(" ")
          : "";
        return (
          <div key={index}>
            <div
              className={`array-cell ${found ? "array-found" : eliminated ? "array-excluded" : step?.mid === index ? "array-middle" : step ? "array-active" : ""}`}
              aria-label={`Index ${index}, value ${value} ${found ? "found, " + markers : eliminated ? "eliminated" : markers}`}
            >
              {value}
            </div>
            <div className="array-index" aria-hidden="true">
              {index}
            </div>
            {step && (
              <div aria-hidden="true" className="array-markers">
                <span key={markers}>{markers}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
const requirements = [
  <>
    The initial values of <code>low</code> and <code>high</code>
  </>,
  <>
    The <code>mid</code> index and corresponding array element in every iteration
  </>,
  <>
    How <code>low</code> or <code>high</code> changes after each comparison
  </>,
  <>The final index at which the target is found</>,
  <>The number of middle elements inspected</>,
];
export function Practice() {
  return (
    <aside aria-labelledby="practice-title" className="practice">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h2 id="practice-title" className="section-title text-base">
          Binary Search
        </h2>
        <span className="rounded-md bg-sage text-primary px-2 py-1 text-xs">
          Target <strong>31</strong>
        </span>
      </div>
      <PracticeArray />
      <p className="mt-3 text-sm">Explain how Binary Search locates the target.</p>
      <details className="mt-2">
        <summary className="cursor-pointer text-sm font-medium text-primary">
          What to include
        </summary>
        <ol className="list-decimal pl-5 mt-2 space-y-1 text-sm leading-5 practice-requirements">
          {requirements.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ol>
      </details>
    </aside>
  );
}
