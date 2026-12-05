import { useEffect, useRef, useState } from "react";
import {
  Languages,
  ArrowUpRight,
  Sprout,
  Lightbulb,
  Pencil,
  ArrowRight,
  LoaderCircle,
  RotateCcw,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useTutor } from "./use-tutor";
import { canShowSolution, canSubmit } from "./types";
import { Understanding } from "./understanding";
import { Practice } from "./practice";
import { LearningJourney } from "./learning-journey";
import { TraceBuilder } from "./trace-builder";
import { emptyTrace, serializeTrace } from "./trace-draft";

export function TutorWorkspace() {
  const tutor = useTutor();
  return <TutorWorkspaceView tutor={tutor} />;
}
export function TutorWorkspaceView({
  tutor,
}: {
  tutor: Pick<
    ReturnType<typeof useTutor>,
    "run" | "pending" | "error" | "connected" | "submit" | "retry" | "startNewRun"
  > &
    Partial<
      Pick<
        ReturnType<typeof useTutor>,
        "translations" | "showingHindi" | "translatingId" | "translateErrors" | "toggleHindi"
      >
    >;
}) {
  const {
    run,
    pending,
    error,
    connected,
    submit,
    retry,
    startNewRun,
    translations,
    showingHindi,
    translatingId,
    translateErrors,
    toggleHindi,
  } = tutor;
  const [draft, setDraft] = useState("");
  const [askDraft, setAskDraft] = useState("");
  const [trace, setTrace] = useState(emptyTrace);
  const [mode, setMode] = useState<"written" | "trace" | "ask">("written");
  const [revision, setRevision] = useState<{ messageId: string; text: string } | null>(null);
  const [confirmSolution, setConfirmSolution] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [run?.messages, pending]);
  const completed = run?.status === "completed";
  const wasCompleted = useRef(false);
  const tutorHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (wasCompleted.current && !completed) tutorHeading.current?.focus();
    wasCompleted.current = completed;
  }, [completed]);
  const allowAttempt = !pending && !error && !completed && (run ? canSubmit(run) : true);
  const allowSolution = !pending && !error && canShowSolution(run);
  useEffect(() => {
    if (revision?.messageId) input.current?.focus();
  }, [revision?.messageId]);
  function resetRun() {
    setDraft("");
    setAskDraft("");
    setTrace(emptyTrace());
    setRevision(null);
    setMode("written");
    setConfirmSolution(false);
    startNewRun();
  }

  const sendAttempt = () => {
    const answer = revision
      ? revision.text
      : mode === "trace"
        ? serializeTrace(trace)
        : mode === "ask"
          ? askDraft
          : draft;
    submit("attempt", answer, () => {
      if (revision) setRevision(null);
      else if (mode === "trace") setTrace(emptyTrace());
      else if (mode === "ask") setAskDraft("");
      else setDraft("");
      input.current?.focus();
    });
  };
  return (
    <div className="learning-studio">
      <LearningJourney current={completed ? "Reflect" : "Reason"} />
      <section
        className={completed ? "completed-workspace" : "workspace"}
        aria-labelledby={completed ? "understanding-heading" : "tutor-heading"}
      >
        {!completed && <Practice />}
        <div className="tutor-panel">
          {!completed && (
            <>
              <header className="studio-tutor-header">
                <div className="flex gap-3 items-center">
                  <span className="size-10 rounded-full flex items-center justify-center bg-sage text-primary">
                    <Sprout className="size-5" />
                  </span>
                  <div>
                    <h2
                      id="tutor-heading"
                      ref={tutorHeading}
                      tabIndex={-1}
                      className="section-title"
                    >
                      Your Aha! tutor
                    </h2>
                  </div>
                </div>
                <span className="flex gap-1.5 items-center text-[10px] text-muted-foreground">
                  {connected ? (
                    <>
                      <span className="size-1.5 rounded-full bg-primary" />
                      Connected
                    </>
                  ) : pending ? (
                    "Connecting…"
                  ) : (
                    "Ready when you are"
                  )}
                </span>
              </header>
              <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b bg-background/60">
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground">
                    {run ? `Attempt ${run.turnsUsed + 1} of 3` : "Up to 3 attempts"}
                  </span>
                  <div className="flex gap-1.5" aria-hidden="true">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className={`attempt-dot ${run && i < run.turnsUsed ? "used" : run && i === run.turnsUsed && !completed ? "current" : ""}`}
                      />
                    ))}
                  </div>
                </div>
                <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Lightbulb className="size-3.5" />
                  {run
                    ? `${run.hintsRemaining} ${run.hintsRemaining === 1 ? "hint" : "hints"} left`
                    : "Hints —"}
                </span>
              </div>
            </>
          )}
          {run?.fallbackUsed && (
            <p role="status" className="px-6 py-3 bg-warm text-xs">
              AI service interruption · This run used rule-based fallback guidance.
            </p>
          )}
          {completed && run ? (
            <Understanding run={run} pending={pending} onNewRun={resetRun} />
          ) : (
            <>
              <div
                ref={log}
                role="log"
                aria-label="Conversation with your tutor"
                aria-live="polite"
                className={`message-space px-4 sm:px-6 pt-5 pb-3 ${run?.messages.length ? "" : "message-space-empty"}`}
              >
                {!run?.messages.length && (
                  <p className="tutor-message">
                    How would you trace the search? Share your first attempt or ask for a hint.
                  </p>
                )}
                {run?.messages.map((message, index) => (
                  <div
                    key={message.id}
                    className={message.role === "learner" ? "ml-8 mt-5" : "mr-4 mt-5"}
                  >
                    <div className="flex justify-between items-center gap-2 mb-1">
                      <span className="text-[11px] font-semibold text-muted-foreground">
                        {message.role === "learner"
                          ? "YOU"
                          : message.fallback
                            ? "FALLBACK TUTOR"
                            : "AHA! TUTOR"}
                      </span>
                      {message.role === "learner" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="quiet"
                          disabled={!allowAttempt}
                          aria-label={`Edit submitted attempt ${run.messages.slice(0, index + 1).filter((entry) => entry.role === "learner").length}`}
                          aria-pressed={revision?.messageId === message.id}
                          onClick={() => {
                            setConfirmSolution(false);
                            if (revision?.messageId === message.id) input.current?.focus();
                            else setRevision({ messageId: message.id, text: message.content });
                          }}
                        >
                          <Pencil aria-hidden="true" /> Edit
                        </Button>
                      )}
                    </div>
                    <div
                      className={
                        message.role === "learner"
                          ? "learner-message whitespace-pre-wrap break-words"
                          : "tutor-message whitespace-pre-wrap break-words"
                      }
                    >
                      {message.role === "tutor" &&
                      showingHindi?.[message.id] &&
                      translations?.[message.id]
                        ? translations[message.id]
                        : message.content || (
                            <span className="italic text-muted-foreground">Empty attempt</span>
                          )}
                    </div>
                    {message.role === "tutor" && toggleHindi && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="quiet"
                          disabled={translatingId === message.id}
                          onClick={() => toggleHindi(message.id)}
                          aria-pressed={Boolean(showingHindi?.[message.id])}
                        >
                          <Languages className="size-3.5" aria-hidden="true" />
                          {translatingId === message.id
                            ? "Translating…"
                            : showingHindi?.[message.id]
                              ? "Show English"
                              : "Translate to Hindi"}
                        </Button>
                        {translateErrors?.[message.id] && (
                          <span className="text-xs text-muted-foreground">
                            {translateErrors[message.id]}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {pending && (
                  <p className="flex gap-2 items-center mt-5 text-xs text-muted-foreground">
                    <LoaderCircle className="size-3.5 animate-spin" />
                    {run
                      ? "Your tutor is thinking…"
                      : "Connecting to your tutor… The service may take a minute to wake up."}
                  </p>
                )}
              </div>
              <form
                className="px-4 sm:px-6 pb-6 pt-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (allowAttempt) sendAttempt();
                }}
              >
                {revision ? (
                  <div className="revision-notice">
                    <p id="revision-note" className="text-sm">
                      Submitting this revision uses your next attempt.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="quiet"
                      disabled={pending || Boolean(error)}
                      onClick={() => setRevision(null)}
                    >
                      Cancel revision
                    </Button>
                  </div>
                ) : (
                  <div className="composer-modes" role="group" aria-label="Answer mode">
                    <Button
                      type="button"
                      variant="quiet"
                      size="sm"
                      aria-pressed={mode === "written"}
                      disabled={pending}
                      onClick={() => setMode("written")}
                    >
                      Free-form answer
                    </Button>
                    <Button
                      type="button"
                      variant="quiet"
                      size="sm"
                      aria-pressed={mode === "trace"}
                      disabled={pending}
                      onClick={() => setMode("trace")}
                    >
                      Trace builder
                    </Button>
                    <Button
                      type="button"
                      variant="quiet"
                      size="sm"
                      aria-pressed={mode === "ask"}
                      disabled={pending}
                      onClick={() => setMode("ask")}
                    >
                      Ask Aha!
                    </Button>
                  </div>
                )}
                {revision || mode === "written" || mode === "ask" ? (
                  <>
                    <label htmlFor="learner-response" className="text-sm font-medium block mb-2">
                      {revision
                        ? "Revise your answer"
                        : mode === "ask"
                          ? "Ask Aha! about Binary Search"
                          : "Your thinking"}
                    </label>
                    {!revision && mode === "ask" && (
                      <p className="text-xs text-muted-foreground mb-2">
                        Ask about terminology, calculations, or where to start. Questions count
                        toward your 3-attempt allowance.
                      </p>
                    )}
                    <Textarea
                      ref={input}
                      id="learner-response"
                      aria-describedby={revision ? "revision-note" : undefined}
                      className="composer"
                      placeholder={
                        mode === "ask" && !revision
                          ? "Why do we need low and high, or how is mid calculated?"
                          : "I would start by…"
                      }
                      value={revision ? revision.text : mode === "ask" ? askDraft : draft}
                      maxLength={4000}
                      disabled={pending || Boolean(error)}
                      onChange={(event) =>
                        revision
                          ? setRevision({ ...revision, text: event.target.value })
                          : mode === "ask"
                            ? setAskDraft(event.target.value)
                            : setDraft(event.target.value)
                      }
                    />
                  </>
                ) : (
                  <TraceBuilder
                    trace={trace}
                    onChange={setTrace}
                    disabled={pending || Boolean(error)}
                  />
                )}
                {error && (
                  <div
                    role="alert"
                    className="mt-4 border border-border bg-background p-3 rounded-md"
                  >
                    <div className="flex gap-2">
                      <AlertCircle className="size-4 shrink-0 mt-0.5 text-warning" />
                      <p className="text-xs leading-6">{error}</p>
                    </div>
                    <Button
                      type="button"
                      variant="quiet"
                      size="sm"
                      className="mt-1"
                      onClick={retry}
                      disabled={pending}
                    >
                      <RotateCcw className="size-3" />
                      Retry connection
                    </Button>
                    {run && (
                      <Button type="button" variant="quiet" size="sm" onClick={resetRun}>
                        Start New Run
                      </Button>
                    )}
                  </div>
                )}
                <div className="flex justify-between items-center gap-2 mt-5">
                  <Button
                    type="button"
                    variant="quiet"
                    className="text-xs px-0"
                    disabled={!allowSolution}
                    onClick={() => setConfirmSolution(true)}
                  >
                    Show Solution
                    <ArrowUpRight className="size-3.5" />
                  </Button>
                  <Button variant="tutor" type="submit" disabled={!allowAttempt}>
                    {pending ? <LoaderCircle className="animate-spin" /> : null}
                    {revision ? "Submit revision" : "Submit Attempt"}
                    {!pending && <ArrowRight className="size-4" />}
                  </Button>
                </div>
                {confirmSolution && (
                  <div
                    className="mt-5 border-t pt-4"
                    role="group"
                    aria-label="Confirm showing solution"
                  >
                    <p className="text-xs leading-6">
                      Showing the solution uses this turn and finishes your run. Would you like to
                      continue?
                    </p>
                    <div className="flex gap-2 mt-3">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={!allowSolution}
                        onClick={() => {
                          setConfirmSolution(false);
                          submit("solution", "", () => setDraft(""));
                        }}
                      >
                        Show Solution
                      </Button>
                      <Button
                        type="button"
                        variant="quiet"
                        size="sm"
                        onClick={() => setConfirmSolution(false)}
                      >
                        Keep thinking
                      </Button>
                    </div>
                  </div>
                )}
              </form>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
