import { ArrowRight, PencilLine, Leaf } from "lucide-react";
import { ConceptCard } from "./concept-card";
export const practiceArray = [3, 8, 12, 17, 23, 31, 38, 42, 56] as const;
export function PracticeArray() {
  return (
    <div className="array-grid" role="group" aria-label="Sorted array with zero-based indices">
      {practiceArray.map((value, index) => (
        <div key={index}>
          <div className="array-cell" aria-label={`Index ${index}, value ${value}`}>
            {value}
          </div>
          <div className="array-index" aria-hidden="true">
            {index}
          </div>
        </div>
      ))}
    </div>
  );
}
const requirements = [
  <>
    The initial values of <code>low</code> and <code>high</code>
  </>,
  <>
    The <code>mid</code> index and its element in every iteration
  </>,
  <>
    How <code>low</code> or <code>high</code> changes after each comparison
  </>,
  <>The final index where the target is found</>,
  <>The number of middle elements inspected</>,
];
export function Practice() {
  return (
    <section aria-labelledby="practice-title" className="practice">
      <div className="flex items-center justify-between mb-6">
        <h2 id="practice-title" className="eyebrow text-muted-foreground">
          Your practice problem
        </h2>
        <span className="text-[11px] text-muted-foreground border border-border rounded-full px-3 py-1">
          Beginner · Algorithms
        </span>
      </div>
      <div className="flex justify-between items-center mb-6">
        <h3 className="section-title">A small array. A big idea.</h3>
      </div>
      <div className="flex items-center gap-2 text-xs mb-4 text-muted-foreground">
        <span>Sorted array</span>
        <ArrowRight className="size-3" />
        <span>Ascending order</span>
      </div>
      <PracticeArray />
      <div className="flex justify-between items-center mt-6 pb-7 border-b">
        <span className="text-xs text-muted-foreground">Find the target</span>
        <span className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">target =</span>
          <span className="bg-sage text-primary rounded-md py-1.5 px-4 font-semibold text-lg">
            31
          </span>
        </span>
      </div>
      <div className="mt-7">
        <div className="flex gap-2.5 items-start">
          <PencilLine className="size-4 text-primary mt-1 shrink-0" />
          <h3 className="font-semibold text-[15px] leading-6">
            Explain how Binary Search locates the target.
          </h3>
        </div>
        <p className="text-xs text-muted-foreground mt-4 mb-5">
          Walk through your thinking. Include:
        </p>
        <ol className="space-y-3.5">
          {requirements.map((item, index) => (
            <li key={index} className="flex gap-3 text-[13px] leading-6">
              <span className="w-5 h-5 mt-0.5 flex shrink-0 items-center justify-center rounded-full bg-warm text-muted-foreground text-[10px] font-medium">
                {index + 1}
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-7">
        <ConceptCard compact />
      </div>
      <div className="mt-7 pt-6 border-t flex gap-3 text-muted-foreground">
        <Leaf className="size-4 shrink-0 mt-1" />
        <p className="font-display italic text-[13px] leading-6">
          You don’t have to get it right the first time.
          <br />
          You just have to start thinking.
        </p>
      </div>
    </section>
  );
}
