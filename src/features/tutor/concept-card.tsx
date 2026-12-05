import { BookOpen, ArrowUpRight } from "lucide-react";
import { ConceptDiagram } from "./concept-diagram";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const steps = [
  <>
    Initialise <code>low</code> to the first index and <code>high</code> to the last index.
  </>,
  <>
    Calculate the middle index: <code>mid = floor((low + high) / 2)</code>.
  </>,
  <>
    Compare the middle element with the target:
    <ul className="list-disc pl-5 mt-2 space-y-2">
      <li>If the middle element equals the target, the element has been found.</li>
      <li>
        If the middle element is smaller than the target, continue searching the right half by
        updating <code>low = mid + 1</code>.
      </li>
      <li>
        If the middle element is greater than the target, continue searching the left half by
        updating <code>high = mid - 1</code>.
      </li>
    </ul>
  </>,
  <>
    Repeat while <code>low &lt;= high</code>.
  </>,
  <>
    If <code>low &gt; high</code>, the target is not present.
  </>,
];
export function ConceptCard({ compact = false }: { compact?: boolean }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          variant={compact ? "quiet" : "outline"}
          className={compact ? "px-0 text-xs" : "gap-2 bg-card text-xs h-10"}
        >
          <BookOpen className="size-4" />
          {compact ? "Revisit the concept" : "Concept Card"}
          {compact && <ArrowUpRight className="size-3" />}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto p-7 sm:p-9">
        <SheetHeader className="text-left mt-7">
          <span className="eyebrow text-primary">A little clarity</span>
          <SheetTitle className="section-title text-3xl">Binary Search</SheetTitle>
          <SheetDescription className="text-sm leading-7 mt-3">
            By the end of the learning interaction, the learner should be able to explain how Binary
            Search works on a sorted array, trace the changes to its search boundaries, and identify
            the position of a target element.
          </SheetDescription>
        </SheetHeader>
        <h3 className="font-semibold text-sm mt-8 mb-3">What is Binary Search?</h3>
        <p className="text-sm leading-6">
          Binary Search is an efficient searching algorithm used to find an element in a sorted
          collection. Instead of checking every element one by one, it repeatedly divides the search
          range into two halves.
        </p>
        <ConceptDiagram />
        <h3 className="font-semibold text-sm mt-8 mb-5">For an array sorted in ascending order</h3>
        <ol className="space-y-5">
          {steps.map((step, i) => (
            <li key={i} className="flex gap-4 text-sm leading-6">
              <span className="text-primary font-medium shrink-0">{i + 1}.</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <h3 className="font-semibold text-sm mt-8 mb-4 border-t pt-7">Important points</h3>
        <ul className="list-disc pl-5 space-y-3 text-sm leading-6 text-muted-foreground">
          <li>The input must be sorted in ascending order.</li>
          <li>Array indexing starts from zero.</li>
          <li>Each iteration eliminates approximately half of the remaining search range.</li>
          <li>
            Time complexity: <code>O(log n)</code>.
          </li>
          <li>
            Auxiliary space for the iterative approach: <code>O(1)</code>.
          </li>
          <li>This card assumes that all array elements are distinct.</li>
        </ul>
      </SheetContent>
    </Sheet>
  );
}
