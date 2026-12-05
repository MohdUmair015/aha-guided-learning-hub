import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Sprout,
  Lightbulb,
  ArrowRight,
  LoaderCircle,
  RotateCcw,
  AlertCircle,
  Heart,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useTutor } from "./use-tutor";
import { canShowSolution, canSubmit } from "./types";
import { Understanding } from "./understanding";
import { PracticeArray } from "./practice";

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
  const allowAttempt = !pending && !error && !completed && (run ? canSubmit(run) : true);
  const allowSolution = !pending && !error && canShowSolution(run);
  const sendAttempt = () => {
    submit("attempt", draft, () => {
      setDraft("");
      input.current?.focus();
    });
  };
  return (
    <section aria-labelledby="tutor-heading">
      {!completed && (
        <div className="mobile-practice">
          <div className="flex justify-between mb-2 text-[10px] text-muted-foreground">
            <span>Your practice array</span>
            <span className="text-primary font-semibold">Target: 31</span>
          </div>
          <PracticeArray />
        </div>
      )}
      <div className="tutor-panel">
        <header className="flex justify-between items-center gap-2 p-5 border-b">
          <div className="flex gap-3 items-center">
            <span className="size-10 rounded-full flex items-center justify-center bg-sage text-primary">
              <Sprout className="size-5" />
            </span>
            <div>
              <h2 id="tutor-heading" className="text-sm font-semibold">
                Your thinking partner
              </h2>
              <p className="text-[11px] text-muted-foreground mt-1">
                A little guidance. Your own discovery.
              </p>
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
              {run
                ? completed
                  ? "Run complete"
                  : `Attempt ${run.turnsUsed + 1} of 3`
                : "Up to 3 attempts"}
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
              <div className="flex items-center gap-2 mb-3">
                <Sprout className="size-3.5 text-primary" />
                <span className="text-[10px] font-semibold text-primary">AHA! TUTOR</span>
              </div>
              {!run?.messages.length && (
                <div className="tutor-message">
                  <p className="font-display text-lg mb-2">Hello, curious mind.</p>
                  <p>
                    Take a breath, take your time, and share your thinking. This is a space to
                    explore, not a race to the answer.
                  </p>
                  <p className="mt-2">Whenever you’re ready, I’m here.</p>
                </div>
              )}
              {run?.messages.map((message) => (
                <div
                  key={message.id}
                  className={message.role === "learner" ? "ml-8 mt-5" : "mr-4 mt-5"}
                >
                  <span className="text-[10px] font-semibold text-muted-foreground block mb-2">
                    {message.role === "learner" ? "YOU" : "AHA! TUTOR"}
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
                  {run ? "Your tutor is thinking…" : "Connecting to your tutor…"}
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
                disabled={pending}
                onChange={(event) => setDraft(event.target.value)}
                aria-describedby="response-note"
              />
              <p id="response-note" className="text-[10px] text-muted-foreground mt-2.5">
                Rough thoughts are welcome. Understanding comes one step at a time.
              </p>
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
      <p className="flex items-center justify-center gap-2 mt-4 text-[11px] text-muted-foreground">
        <Heart className="size-3" />
        No scores. No pressure. Just a little more understanding.
      </p>
      {completed && (
        <p className="sr-only">
          <Check />
          Run complete. No additional attempts permitted.
        </p>
      )}
    </section>
  );
}
