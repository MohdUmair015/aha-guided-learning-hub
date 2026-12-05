import { createFileRoute } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { ConceptCard } from "@/features/tutor/concept-card";
import { AskAhaPanel } from "@/features/tutor/ask-aha-panel";
import { LearningJourney } from "@/features/tutor/learning-journey";
import { TutorWorkspace } from "@/features/tutor/tutor-workspace";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Aha! · Your AI Learning Companion" },
      {
        name: "description",
        content:
          "Explore Binary Search with a patient Socratic tutor. Share your thinking, build understanding, and discover why.",
      },
      { property: "og:title", content: "Aha! · Your AI Learning Companion" },
      {
        property: "og:description",
        content:
          "A thoughtful learning companion. One concept, a little guidance, and your own discovery.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});
function Index() {
  const [begun, setBegun] = useState(false);
  const [assessmentInProgress, setAssessmentInProgress] = useState(false);
  const workspace = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (begun) workspace.current?.focus();
  }, [begun]);
  const [Preview, setPreview] = useState<ComponentType | null>(null);
  useEffect(() => {
    if (
      import.meta.env.DEV &&
      new URLSearchParams(window.location.search).get("preview") === "states"
    ) {
      void import("@/features/tutor/development-preview").then((module) =>
        setPreview(() => module.DevelopmentPreview),
      );
    }
  }, []);
  return (
    <div className="app-shell">
      <a
        href="#learning"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 bg-card text-primary p-3 z-50"
      >
        Skip to learning
      </a>
      <header className="h-20 flex items-center justify-between border-b">
        <a href="/" aria-label="Aha! home" className="brand">
          Aha<span className="italic">!</span>
        </a>
        <div className="flex items-center gap-2 sm:gap-3">
          <AskAhaPanel assessmentInProgress={assessmentInProgress} />
          {(begun || Preview) && <ConceptCard />}
          <ThemeToggle />
        </div>
      </header>
      <main id="learning">
        {begun || Preview ? (
          <div
            ref={workspace}
            tabIndex={-1}
            aria-label="Binary Search learning workspace"
            className="py-4 sm:py-8"
          >
            {Preview ? (
              <Preview />
            ) : (
              <TutorWorkspace onAssessmentActiveChange={setAssessmentInProgress} />
            )}
          </div>
        ) : (
          <section className="py-16 sm:py-24 max-w-xl mx-auto gentle-enter">
            <LearningJourney current="Explore" />
            <h1 className="editorial-title">
              Your AI <span className="text-primary italic">Learning Companion.</span>
            </h1>
            <p className="text-sm text-muted-foreground mt-4 leading-7 max-w-md">
              Share your reasoning with Aha! and get guidance on the steps you’re still working
              through.
            </p>
            <p className="mt-8 text-sm">
              <span className="text-muted-foreground">Current lesson</span> ·{" "}
              <strong>Binary Search</strong>
            </p>
            <Button variant="tutor" className="mt-5" onClick={() => setBegun(true)}>
              Begin Learning <ArrowRight aria-hidden="true" />
            </Button>
          </section>
        )}
      </main>
    </div>
  );
}
