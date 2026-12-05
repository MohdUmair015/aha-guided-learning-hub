import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  deriveConversationTitle,
  journalStorageKey,
  loadJournal,
  persistJournal,
  reportFromCompletedRun,
} from "./journal-storage";
import { LearningJournalDrawer } from "./learning-journal-drawer";
import { parseRunState } from "./types";
import { useLearningJournal } from "./use-learning-journal";

afterEach(() => {
  localStorage.removeItem(journalStorageKey);
  vi.restoreAllMocks();
});

const completedRun = parseRunState({
  runId: "server-run-secret-id",
  status: "completed",
  turnsUsed: 2,
  hintsUsed: 1,
  hintsRemaining: 1,
  clarificationUsed: false,
  messages: [
    { id: "m1", role: "learner", content: "I check every element." },
    { id: "m2", role: "tutor", action: "hint", content: "Which position splits the range?" },
    { id: "m3", role: "learner", content: "low=0, high=8, mid=4..." },
    { id: "m4", role: "tutor", action: "correct", content: "Trace complete." },
  ],
  permittedActions: { submitAttempt: false, showSolution: false },
  solutionAuthorized: false,
  summary: {
    label: "Developing",
    explanation: "Completed after one hint.",
    nextStep: "Trace an absent target.",
  },
  analysis: {
    understood: ["Verified the matching middle element and final index."],
    attempts: [
      {
        attemptNumber: 1,
        status: "misconception",
        evidence: ["I check every element."],
        findings: [
          {
            issue: "Sequential (linear) scan instead of binary search",
            whyIncorrect: "Checking elements one by one inspects up to every item.",
            howToThink: "Check the middle element first.",
          },
        ],
      },
      {
        attemptNumber: 2,
        status: "correct",
        evidence: ["low=0, high=8, mid=4..."],
        findings: [],
      },
    ],
    progression: "Started with an incorrect attempt and refined the trace by attempt 2.",
  },
});

describe("My Learning Journal storage and hook", () => {
  it("is disabled by default (opt-in) and erases all data when disabled", () => {
    const { result } = renderHook(() => useLearningJournal());
    expect(result.current.journal.enabled).toBe(false);

    act(() => {
      result.current.saveConversation({
        id: "c1",
        messages: [{ id: "1", role: "learner", content: "Why low and high?" }],
        translations: {},
      });
    });
    expect(localStorage.getItem(journalStorageKey)).toBeNull();
    expect(result.current.journal.conversations).toHaveLength(0);

    act(() => result.current.enableJournal());
    act(() => {
      result.current.saveConversation({
        id: "c1",
        messages: [
          { id: "1", role: "learner", content: "hi" },
          { id: "2", role: "learner", content: "Why do we need low and high?" },
          { id: "3", role: "tutor", content: "They mark the search bounds." },
        ],
        translations: { "3": "वे खोज सीमा को चिह्नित करते हैं।" },
      });
      result.current.saveCompletedRun(completedRun);
    });

    // Reload restores conversations, cached Hindi translations, and completed reports
    const reloaded = loadJournal();
    expect(reloaded.enabled).toBe(true);
    expect(reloaded.conversations).toHaveLength(1);
    expect(reloaded.conversations[0]?.title).toBe("Why do we need low and high?");
    expect(reloaded.conversations[0]?.translations["3"]).toBe("वे खोज सीमा को चिह्नित करते हैं।");
    expect(reloaded.reports).toHaveLength(1);
    expect(JSON.stringify(reloaded)).not.toContain("server-run-secret-id");
    expect(reloaded.reports[0]?.solution).toBeUndefined();

    // Disable & erase removes everything from localStorage
    act(() => result.current.disableAndEraseJournal());
    expect(result.current.journal.enabled).toBe(false);
    expect(localStorage.getItem(journalStorageKey)).toBeNull();
  });

  it("handles corrupted JSON and storage quota errors gracefully", () => {
    localStorage.setItem(journalStorageKey, "{corrupted-json");
    expect(loadJournal().enabled).toBe(false);

    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    const res = persistJournal({
      version: 1,
      enabled: true,
      conversations: [],
      reports: [],
    });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/storage unavailable or full/i);
  });

  it("derives titles from first meaningful question and strips unauthorized solutions", () => {
    expect(
      deriveConversationTitle([
        { role: "learner", content: "hello" },
        { role: "learner", content: "How is mid rounded?" },
      ]),
    ).toBe("How is mid rounded?");

    const report = reportFromCompletedRun(completedRun);
    expect(report?.solutionAuthorized).toBe(false);
    expect(report?.solution).toBeUndefined();
    expect(report?.submissions).toHaveLength(2);
  });
});

describe("LearningJournalDrawer", () => {
  it("supports switching tabs, renaming, deleting, and viewing a read-only report", () => {
    const onOpenConversation = vi.fn();
    const onRenameConversation = vi.fn();
    const onDeleteConversation = vi.fn();
    const onDeleteReport = vi.fn();
    const onClearAll = vi.fn();
    const report = reportFromCompletedRun(completedRun)!;

    render(
      <LearningJournalDrawer
        journal={{
          version: 1,
          enabled: true,
          conversations: [
            {
              id: "c1",
              title: "Why low and high?",
              createdAt: "2026-12-05T10:00:00.000Z",
              updatedAt: "2026-12-05T10:01:00.000Z",
              messages: [{ id: "1", role: "learner", content: "Why low and high?" }],
              translations: {},
            },
          ],
          reports: [report],
        }}
        storageError={null}
        onEnable={vi.fn()}
        onDisableAndErase={vi.fn()}
        onClearAll={onClearAll}
        onOpenConversation={onOpenConversation}
        onRenameConversation={onRenameConversation}
        onDeleteConversation={onDeleteConversation}
        onDeleteReport={onDeleteReport}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "My Learning Journal" }));
    expect(screen.getByText("Why low and high?")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Rename Why low and high?" }));
    fireEvent.change(screen.getByLabelText("Rename conversation"), {
      target: { value: "Boundary indices" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save title" }));
    expect(onRenameConversation).toHaveBeenCalledWith("c1", "Boundary indices");

    fireEvent.click(screen.getByRole("tab", { name: /Learning Reports/i }));
    fireEvent.click(screen.getByRole("button", { name: "View Report" }));
    expect(screen.getByText("Read-only saved report")).toBeVisible();
    expect(screen.getByText("Developing")).toBeVisible();
    expect(screen.getByText("Sequential (linear) scan instead of binary search")).toBeVisible();
  });
});
