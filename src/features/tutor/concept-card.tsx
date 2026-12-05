import { BookOpen, ArrowUpRight } from "lucide-react";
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
    Initialize <code>low</code> to the first index and <code>high</code> to the last index.
  </>,
  <>
    Calculate <code>mid = floor((low + high) / 2)</code>.
  </>,
  <>
    If <code>array[mid]</code> equals the target, the element is found.
  </>,
  <>
    If <code>array[mid]</code> is smaller than the target, update <code>low = mid + 1</code>.
  </>,
  <>
    If <code>array[mid]</code> is greater than the target, update <code>high = mid - 1</code>.
  </>,
  <>
    Repeat while <code>low &lt;= high</code>.
  </>,
  <>
    If <code>low &gt; high</code>, the target is absent.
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
            Binary Search efficiently finds an element in a sorted collection by repeatedly dividing
            the search range into halves.
          </SheetDescription>
        </SheetHeader>
        <h3 className="font-semibold text-sm mt-8 mb-5">For an ascending sorted array</h3>
        <ol className="space-y-5">
          {steps.map((step, i) => (
            <li key={i} className="flex gap-4 text-sm leading-6">
              <span className="text-primary font-medium shrink-0">{i + 1}.</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <h3 className="font-semibold text-sm mt-8 mb-4 border-t pt-7">Keep in mind</h3>
        <ul className="list-disc pl-5 space-y-3 text-sm leading-6 text-muted-foreground">
          <li>Input must be sorted in ascending order.</li>
          <li>Array indexing starts at zero.</li>
          <li>Each iteration eliminates approximately half of the remaining search range.</li>
          <li>
            Time complexity: <code>O(log n)</code>.
          </li>
          <li>
            Iterative auxiliary space complexity: <code>O(1)</code>.
          </li>
          <li>All array elements are assumed distinct.</li>
        </ul>
      </SheetContent>
    </Sheet>
  );
}
