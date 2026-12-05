import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Sprout,
  Lightbulb,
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

export function TutorWorkspace() {
  const tutor = useTutor();
  return <TutorWorkspaceView tutor={tutor} />;
}
export function TutorWorkspaceView({ tutor }: { tutor: ReturnType<typeof useTutor> }) {
  const { run, pending, error, connected, submit, retry, startNewRun } = tutor;
  const [draft, setDraft] = useState("");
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
  const sendAttempt = () => {
    submit("attempt", draft, () => {
      setDraft("");
      input.current?.focus();
    });
  };
  return (
    <section
      className={completed ? "completed-workspace" : "workspace"}
      aria-labelledby={completed ? "understanding-heading" : "tutor-heading"}
    >
      {!completed && <Practice />}
      <div className="tutor-panel">
        {!completed && (
          <>
            <header className="flex justify-between items-center gap-2 p-5 border-b">
              <div className="flex gap-3 items-center">
                <span className="size-10 rounded-full flex items-center justify-center bg-sage text-primary">
                  <Sprout className="size-5" />
                </span>
                <div>
                  <h2
                    id="tutor-heading"
                    ref={tutorHeading}
                    tabIndex={-1}
                    className="text-sm font-semibold"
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
            <div className="flex items-center justify-between gap-2 px-6 py-4 border-b bg-background/60">
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-muted-foreground">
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
              <span className="text-[11px] text-muted-foreground flex items-center gap-1.5">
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
          <Understanding
            run={run}
            pending={pending}
            onNewRun={() => {
              setDraft("");
              setConfirmSolution(false);
              startNewRun();
            }}
          />
        ) : (
          <>
            <div
              ref={log}
              role="log"
              aria-label="Conversation with your tutor"
              aria-live="polite"
              className="message-space px-6 pt-6 pb-3"
            >
              {!run?.messages.length && (
                <p className="tutor-message">
                  How would you trace the search? Share your first attempt or ask for a hint.
                </p>
              )}
              {run?.messages.map((message) => (
                <div
                  key={message.id}
                  className={message.role === "learner" ? "ml-8 mt-5" : "mr-4 mt-5"}
                >
                  <span className="text-[10px] font-semibold text-muted-foreground block mb-2">
                    {message.role === "learner"
                      ? "YOU"
                      : message.fallback
                        ? "FALLBACK TUTOR"
                        : "AHA! TUTOR"}
                  </span>
                  <div
                    className={
                      message.role === "learner"
                        ? "learner-message whitespace-pre-wrap break-words"
                        : "tutor-message whitespace-pre-wrap break-words"
                    }
                  >
                    {message.content || (
                      <span className="italic text-muted-foreground">Empty attempt</span>
                    )}
                  </div>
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
              className="p-6 pt-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (allowAttempt) sendAttempt();
              }}
            >
              <label htmlFor="learner-response" className="text-xs font-medium block mb-3">
                Your thinking
              </label>
              <Textarea
                ref={input}
                id="learner-response"
                className="composer"
                placeholder="I would start by…"
                value={draft}
                maxLength={4000}
                disabled={pending || Boolean(error)}
                onChange={(event) => setDraft(event.target.value)}
              />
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
                    <Button
                      type="button"
                      variant="quiet"
                      size="sm"
                      onClick={() => {
                        setConfirmSolution(false);
                        setDraft("");
                        startNewRun();
                      }}
                    >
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
                  {pending ? <LoaderCircle className="animate-spin" /> : null}Submit Attempt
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
  );
}
