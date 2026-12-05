import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Languages,
  LoaderCircle,
  MessageCircleQuestion,
  Plus,
  RotateCcw,
  Send,
  Sprout,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { tutorApi } from "./api";
import type { SavedConversation } from "./journal-storage";
import { useHindiTranslation } from "./use-hindi-translation";

export interface AskAhaMessage {
  id: string;
  role: "learner" | "tutor";
  content: string;
}

const starterQuestions = [
  "Why do we need both low and high?",
  "How is the middle index calculated?",
  "What happens when target is smaller than array[mid]?",
];

export function AskAhaPanel({
  runId,
  assessmentInProgress = false,
  askFn = tutorApi.askAha,
  translateFn = tutorApi.translateText,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  journalEnabled,
  onEnableJournal,
  selectedConversation,
  onSaveConversation,
  onNewConversation,
}: {
  runId?: string | undefined;
  assessmentInProgress?: boolean;
  askFn?: typeof tutorApi.askAha;
  translateFn?: typeof tutorApi.translateText;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  journalEnabled?: boolean;
  onEnableJournal?: () => void;
  selectedConversation?: SavedConversation | null;
  onSaveConversation?: (entry: {
    id: string;
    messages: AskAhaMessage[];
    translations: Record<string, string>;
  }) => void;
  onNewConversation?: () => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledOnOpenChange ?? setInternalOpen;
  const [conversationId, setConversationId] = useState<string>(() => crypto.randomUUID());
  const [messages, setMessages] = useState<AskAhaMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedRequest, setFailedRequest] = useState<{
    history: { role: "learner" | "tutor"; content: string }[];
    message: string;
  } | null>(null);
  const translateText = useCallback(
    async (_key: string, text: string) => (await translateFn(text, "hi")).translation,
    [translateFn],
  );
  const {
    translations,
    showingHindi,
    translatingKey: translatingId,
    translateErrors,
    toggleHindi: toggleKey,
    reset: resetTranslations,
    hydrate: hydrateTranslations,
  } = useHindiTranslation(translateText);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selectedConversation) return;
    setConversationId(selectedConversation.id);
    setMessages(selectedConversation.messages);
    hydrateTranslations(selectedConversation.translations);
    setError(null);
    setFailedRequest(null);
  }, [selectedConversation, hydrateTranslations]);

  useEffect(() => {
    if (!journalEnabled || !messages.length) return;
    onSaveConversation?.({ id: conversationId, messages, translations });
  }, [journalEnabled, conversationId, messages, translations, onSaveConversation]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages, pending, error, open]);

  async function executeAsk(
    history: { role: "learner" | "tutor"; content: string }[],
    message: string,
  ) {
    setError(null);
    setPending(true);
    try {
      const res = await askFn({
        ...(runId ? { runId } : {}),
        history,
        message,
      });
      setFailedRequest(null);
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: "tutor", content: res.reply },
      ]);
    } catch (err) {
      setFailedRequest({ history, message });
      setError(
        err instanceof Error ? err.message : "Aha! could not answer right now. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  async function sendQuestion(questionText: string) {
    const text = questionText.trim();
    if (!text || pending || assessmentInProgress) return;
    const learnerMsg: AskAhaMessage = {
      id: crypto.randomUUID(),
      role: "learner",
      content: text,
    };
    const nextHistory = messages.slice(-10).map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, learnerMsg]);
    if (questionText === draft) setDraft("");
    await executeAsk(nextHistory, text);
  }

  async function retryLastQuestion() {
    if (!failedRequest || pending || assessmentInProgress) return;
    await executeAsk(failedRequest.history, failedRequest.message);
  }

  function clearConversation() {
    setMessages([]);
    setError(null);
    setFailedRequest(null);
    resetTranslations();
  }

  function startNewConversation() {
    setConversationId(crypto.randomUUID());
    setMessages([]);
    setDraft("");
    setError(null);
    setFailedRequest(null);
    resetTranslations();
    onNewConversation?.();
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" type="button">
          <MessageCircleQuestion className="size-4" aria-hidden="true" />
          Ask Aha!
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md h-full flex flex-col p-0 gap-0 bg-card text-foreground"
      >
        <SheetHeader className="px-5 py-4 border-b pr-12 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="size-8 rounded-full flex items-center justify-center bg-sage text-primary">
                <Sprout className="size-4" aria-hidden="true" />
              </span>
              <div>
                <SheetTitle className="section-title text-lg leading-tight">Ask Aha!</SheetTitle>
                <SheetDescription className="text-xs mt-0.5">
                  Independent Binary Search conceptual tutor
                </SheetDescription>
              </div>
            </div>
            {messages.length > 0 && (
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="quiet"
                  size="sm"
                  onClick={startNewConversation}
                  disabled={pending}
                  aria-label="New conversation"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  New
                </Button>
                <Button
                  type="button"
                  variant="quiet"
                  size="sm"
                  onClick={clearConversation}
                  disabled={pending}
                  aria-label="Clear conversation"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Clear
                </Button>
              </div>
            )}
          </div>
          {onEnableJournal && (
            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
              {journalEnabled ? (
                <span>Saved locally on this device</span>
              ) : (
                <>
                  <span>History is off by default</span>
                  <Button
                    type="button"
                    variant="quiet"
                    size="sm"
                    className="h-6 px-2 text-[11px]"
                    onClick={onEnableJournal}
                  >
                    Save history locally
                  </Button>
                </>
              )}
            </div>
          )}
        </SheetHeader>

        <div
          ref={logRef}
          role="log"
          aria-label="Ask Aha! conversation"
          aria-live="polite"
          className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4"
        >
          {messages.length === 0 ? (
            <div className="space-y-3">
              <p className="tutor-message">
                Ask any conceptual question about Binary Search—terminology, midpoint calculation,
                or why boundaries move. This chat is separate from your 3-attempt practice run.
              </p>
              <div className="space-y-2" role="group" aria-label="Suggested questions">
                <p className="text-xs font-medium text-muted-foreground">Try asking:</p>
                {starterQuestions.map((q) => (
                  <Button
                    key={q}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full justify-start text-left h-auto py-2 whitespace-normal"
                    disabled={pending || assessmentInProgress}
                    onClick={() => void sendQuestion(q)}
                  >
                    {q}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={msg.role === "learner" ? "ml-6" : "mr-2"}>
                <p className="text-[11px] font-semibold text-muted-foreground mb-1">
                  {msg.role === "learner" ? "YOU" : "AHA! TUTOR"}
                </p>
                <div
                  className={
                    msg.role === "learner"
                      ? "learner-message whitespace-pre-wrap break-words"
                      : "tutor-message whitespace-pre-wrap break-words"
                  }
                >
                  {msg.role === "tutor" && showingHindi[msg.id] && translations[msg.id]
                    ? translations[msg.id]
                    : msg.content}
                </div>
                {msg.role === "tutor" && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="quiet"
                      disabled={translatingId === msg.id}
                      aria-pressed={Boolean(showingHindi[msg.id])}
                      onClick={() => void toggleKey(msg.id, msg.content)}
                    >
                      <Languages className="size-3.5" aria-hidden="true" />
                      {translatingId === msg.id
                        ? "Translating…"
                        : showingHindi[msg.id]
                          ? "Show English"
                          : "Translate to Hindi"}
                    </Button>
                    {translateErrors[msg.id] && (
                      <span className="text-xs text-muted-foreground">
                        {translateErrors[msg.id]}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          {pending && (
            <p className="flex gap-2 items-center text-xs text-muted-foreground">
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
              Aha! is thinking…
            </p>
          )}
          {error && (
            <div role="alert" className="border rounded-md p-3 bg-background space-y-2">
              <div className="flex gap-2 items-start">
                <AlertCircle className="size-4 shrink-0 mt-0.5 text-warning" aria-hidden="true" />
                <p className="text-xs leading-5">{error}</p>
              </div>
              {failedRequest && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={pending || assessmentInProgress}
                  onClick={() => void retryLastQuestion()}
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Retry
                </Button>
              )}
            </div>
          )}
        </div>

        <form
          className="border-t p-4 space-y-3 shrink-0"
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(draft);
          }}
        >
          {assessmentInProgress && (
            <p className="text-xs text-muted-foreground bg-warm rounded-md p-2.5">
              Independent Ask Aha! is paused during an active assessed run. Complete your run or
              submit in Free-form answer / Trace builder.
            </p>
          )}
          <label htmlFor="ask-aha-input" className="sr-only">
            Ask a Binary Search question
          </label>
          <Textarea
            id="ask-aha-input"
            className="composer min-h-[76px]"
            placeholder="Ask a conceptual question about Binary Search…"
            value={draft}
            maxLength={2000}
            disabled={pending || assessmentInProgress}
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              variant="tutor"
              size="sm"
              disabled={pending || assessmentInProgress || !draft.trim()}
            >
              <Send className="size-3.5" aria-hidden="true" />
              Send
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
