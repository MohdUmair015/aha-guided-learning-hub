import { useCallback, useEffect, useRef, useState } from "react";
import { isApiConfigured, tutorApi } from "./api";
import { canShowSolution, canSubmit, type RunState, type TurnInput } from "./types";

export function useTutor() {
  const [run, setRun] = useState<RunState | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [showingHindi, setShowingHindi] = useState<Record<string, boolean>>({});
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [translateErrors, setTranslateErrors] = useState<Record<string, string>>({});
  const busy = useRef(false);
  const currentRun = useRef<RunState | null>(null);
  const failedOperation = useRef<(() => Promise<void>) | null>(null);
  const createId = useRef<string | null>(null);
  const accept = useCallback((value: RunState) => {
    currentRun.current = value;
    setRun(value);
    setConnected(true);
  }, []);
  const execute = useCallback(async (operation: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      await operation();
      failedOperation.current = null;
    } catch (err) {
      failedOperation.current = operation;
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }, []);
  const ensureRun = useCallback(async () => {
    if (currentRun.current) return currentRun.current;
    createId.current ??= crypto.randomUUID();
    const next = await tutorApi.createRun(createId.current);
    accept(next);
    return next;
  }, [accept]);
  useEffect(() => {
    if (isApiConfigured)
      void execute(async () => {
        await tutorApi.health();
        await ensureRun();
      });
  }, [execute, ensureRun]);
  const submit = (action: "attempt" | "solution", message: string, onSuccess: () => void) => {
    if (busy.current || failedOperation.current || currentRun.current?.status === "completed")
      return;
    const requestId = crypto.randomUUID();
    void execute(async () => {
      const active = await ensureRun();
      if (action === "attempt" ? !canSubmit(active) : !canShowSolution(active)) return;
      const input: TurnInput =
        action === "attempt" ? { action, message, requestId } : { action, requestId };
      accept(await tutorApi.submitTurn(active.runId, input));
      onSuccess();
    });
  };
  const retry = () => {
    const operation = failedOperation.current;
    if (operation) void execute(operation);
  };
  const startNewRun = () => {
    if (busy.current) return;
    currentRun.current = null;
    setRun(null);
    setError(null);
    setConnected(false);
    setTranslations({});
    setShowingHindi({});
    setTranslatingId(null);
    setTranslateErrors({});
    failedOperation.current = null;
    createId.current = null;
    void execute(async () => {
      await ensureRun();
    });
  };
  const toggleHindi = async (messageId: string) => {
    const active = currentRun.current;
    if (!active || translatingId) return;
    if (showingHindi[messageId]) {
      setShowingHindi((prev) => ({ ...prev, [messageId]: false }));
      return;
    }
    if (translations[messageId]) {
      setShowingHindi((prev) => ({ ...prev, [messageId]: true }));
      return;
    }
    setTranslatingId(messageId);
    setTranslateErrors((prev) => {
      const next = { ...prev };
      delete next[messageId];
      return next;
    });
    try {
      const res = await tutorApi.translateMessage(active.runId, messageId, "hi");
      setTranslations((prev) => ({ ...prev, [messageId]: res.translation }));
      setShowingHindi((prev) => ({ ...prev, [messageId]: true }));
    } catch {
      setTranslateErrors((prev) => ({
        ...prev,
        [messageId]: "Hindi translation is unavailable right now.",
      }));
    } finally {
      setTranslatingId(null);
    }
  };
  return {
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
  };
}
