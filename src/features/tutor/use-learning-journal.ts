import { useCallback, useEffect, useRef, useState } from "react";
import {
  deriveConversationTitle,
  emptyJournal,
  eraseJournal,
  loadJournal,
  persistJournal,
  reportFromCompletedRun,
  type JournalState,
  type SavedConversation,
} from "./journal-storage";
import type { RunState } from "./types";

export function useLearningJournal() {
  const [journal, setJournal] = useState<JournalState>(() => emptyJournal(false));
  const [storageError, setStorageError] = useState<string | null>(null);
  const savedRunIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    setJournal(loadJournal());
  }, []);

  const commit = useCallback((updater: (prev: JournalState) => JournalState) => {
    setJournal((prev) => {
      const next = updater(prev);
      const res = persistJournal(next);
      setStorageError(res.ok ? null : (res.error ?? "Storage error."));
      return next;
    });
  }, []);

  const enableJournal = useCallback(() => {
    commit((prev) => ({ ...prev, enabled: true }));
  }, [commit]);

  const disableAndEraseJournal = useCallback(() => {
    const res = eraseJournal();
    setStorageError(res.ok ? null : (res.error ?? "Storage error."));
    setJournal(emptyJournal(false));
  }, []);

  const clearAllHistory = useCallback(() => {
    commit((prev) => ({ ...prev, conversations: [], reports: [] }));
  }, [commit]);

  const saveConversation = useCallback(
    (entry: {
      id: string;
      messages: { id: string; role: "learner" | "tutor"; content: string }[];
      translations: Record<string, string>;
    }) => {
      if (!entry.messages.length) return;
      commit((prev) => {
        if (!prev.enabled) return prev;
        const now = new Date().toISOString();
        const existing = prev.conversations.find((c) => c.id === entry.id);
        const updated: SavedConversation = {
          id: entry.id,
          title: existing?.title ?? deriveConversationTitle(entry.messages),
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
          messages: entry.messages,
          translations: entry.translations,
        };
        const others = prev.conversations.filter((c) => c.id !== entry.id);
        return { ...prev, conversations: [updated, ...others] };
      });
    },
    [commit],
  );

  const renameConversation = useCallback(
    (id: string, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      commit((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === id
            ? { ...c, title: trimmed.slice(0, 100), updatedAt: new Date().toISOString() }
            : c,
        ),
      }));
    },
    [commit],
  );

  const deleteConversation = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        conversations: prev.conversations.filter((c) => c.id !== id),
      }));
    },
    [commit],
  );

  const saveCompletedRun = useCallback(
    (run: RunState) => {
      if (run.status !== "completed" || savedRunIds.current.has(run.runId)) return;
      const report = reportFromCompletedRun(run);
      if (!report) return;
      savedRunIds.current.add(run.runId);
      commit((prev) => {
        if (!prev.enabled) return prev;
        return { ...prev, reports: [report, ...prev.reports] };
      });
    },
    [commit],
  );

  const deleteReport = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        reports: prev.reports.filter((r) => r.id !== id),
      }));
    },
    [commit],
  );

  return {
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
  };
}
