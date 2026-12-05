import { createFileRoute } from "@tanstack/react-router";
import { Sprout, Sparkles } from "lucide-react";
import { useEffect, useState, type ComponentType } from "react";
import { ConceptCard } from "@/features/tutor/concept-card";
import { Practice } from "@/features/tutor/practice";
import { TutorWorkspace } from "@/features/tutor/tutor-workspace";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Explore Binary Search · Aha! — Discover why." },
      {
        name: "description",
        content:
          "Explore Binary Search with a patient Socratic tutor. Share your thinking, build understanding, and discover why.",
      },
      { property: "og:title", content: "Explore Binary Search · Aha!" },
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
      <header className="h-24 flex items-center justify-between border-b">
        <a href="/" aria-label="Aha! home" className="flex items-center gap-4">
          <span className="brand">
            Aha<span className="italic">!</span>
          </span>
          <span className="hidden sm:block w-px h-6 bg-border" />
          <span className="hidden sm:block text-xs text-muted-foreground">Discover why.</span>
        </a>
        <ConceptCard />
      </header>
      <main id="learning">
        <section className="py-11 sm:py-12 flex items-center justify-between gap-6 gentle-enter">
          <div>
            <p className="eyebrow text-primary flex items-center gap-2 mb-4">
              <Sparkles className="size-3" />
              Small steps. Real understanding.
            </p>
            <h1 className="editorial-title">
              Let’s explore <span className="text-primary italic">Binary Search.</span>
            </h1>
            <p className="text-sm text-muted-foreground mt-4 leading-7 max-w-xl">
              Not just the right answer. The thinking that gets you there.
              <br className="hidden sm:block" /> Let’s work through one idea, together.
            </p>
          </div>
          <div
            className="hidden md:flex flex-col items-center pr-5 text-primary"
            aria-hidden="true"
          >
            <Sprout strokeWidth={0.9} className="size-20 -rotate-12" />
            <span className="font-display italic text-xs mt-3 text-muted-foreground">
              Room to grow.
            </span>
          </div>
        </section>
        <div className="workspace pb-12 gentle-enter">
          <Practice />
          {Preview ? <Preview /> : <TutorWorkspace />}
        </div>
      </main>
      <footer className="border-t flex flex-wrap justify-between gap-3 py-6 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-2">
          <Sprout className="size-3.5 text-primary" />
          <span>
            Aha! <span className="mx-1">·</span> Discover why.
          </span>
        </span>
        <span>Made for curious minds, one aha at a time.</span>
      </footer>
    </div>
  );
}
