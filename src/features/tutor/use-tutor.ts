import { useCallback, useEffect, useRef, useState } from "react";
import { isApiConfigured, tutorApi } from "./api";
import { canShowSolution, canSubmit, type RunState, type TurnInput } from "./types";
import { useHindiTranslation } from "./use-hindi-translation";

export function useTutor() {
  const [run, setRun] = useState<RunState | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const translateByMessageId = useCallback(async (messageId: string) => {
    const active = currentRun.current;
    if (!active) throw new Error("No active run");
    const res = await tutorApi.translateMessage(active.runId, messageId, "hi");
    return res.translation;
  }, []);
  const {
    translations,
    showingHindi,
    translatingKey: translatingId,
    translateErrors,
    toggleHindi: toggleKey,
    reset: resetTranslations,
  } = useHindiTranslation(translateByMessageId);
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
    resetTranslations();
    failedOperation.current = null;
    createId.current = null;
    void execute(async () => {
      await ensureRun();
    });
  };
  const toggleHindi = useCallback(
    async (messageId: string) => {
      if (!currentRun.current) return;
      await toggleKey(messageId, "");
    },
    [toggleKey],
  );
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
