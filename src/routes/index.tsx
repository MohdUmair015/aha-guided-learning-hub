import { createFileRoute } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { ConceptCard } from "@/features/tutor/concept-card";
import { AskAhaPanel } from "@/features/tutor/ask-aha-panel";
import type { SavedConversation } from "@/features/tutor/journal-storage";
import { LearningJournalDrawer } from "@/features/tutor/learning-journal-drawer";
import { LearningJourney } from "@/features/tutor/learning-journey";
import { TutorWorkspace } from "@/features/tutor/tutor-workspace";
import { useLearningJournal } from "@/features/tutor/use-learning-journal";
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
  const [runInfo, setRunInfo] = useState<{ runId?: string | undefined; inProgress: boolean }>({
    inProgress: false,
  });
  const [askOpen, setAskOpen] = useState(false);
  const [selectedConversation, setSelectedConversation] = useState<SavedConversation | null>(null);
  const {
    journal,
    storageError,
    enableJournal,
    disableAndEraseJournal,
    clearAllHistory,
    saveConversation,
    renameConversation,
    deleteConversation,
    saveCompletedRun,
    deleteReport,
  } = useLearningJournal();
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
          <AskAhaPanel
            runId={runInfo.runId}
            assessmentInProgress={runInfo.inProgress}
            open={askOpen}
            onOpenChange={setAskOpen}
            journalEnabled={journal.enabled}
            onEnableJournal={enableJournal}
            selectedConversation={selectedConversation}
            onSaveConversation={saveConversation}
            onNewConversation={() => setSelectedConversation(null)}
          />
          <LearningJournalDrawer
            journal={journal}
            storageError={storageError}
            onEnable={enableJournal}
            onDisableAndErase={disableAndEraseJournal}
            onClearAll={clearAllHistory}
            onOpenConversation={(conv) => {
              setSelectedConversation(conv);
              setAskOpen(true);
            }}
            onRenameConversation={renameConversation}
            onDeleteConversation={deleteConversation}
            onDeleteReport={deleteReport}
          />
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
              <TutorWorkspace onRunChange={setRunInfo} onCompletedRun={saveCompletedRun} />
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
