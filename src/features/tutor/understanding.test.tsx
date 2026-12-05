import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { TutorWorkspaceView } from "./tutor-workspace";
import { Understanding } from "./understanding";
import { parseRunState } from "./types";

const state = {
  runId: "synthetic",
  status: "completed",
  turnsUsed: 1,
  hintsUsed: 0,
  hintsRemaining: 2,
  clarificationUsed: false,
  messages: [
    { id: "1", role: "learner", content: "" },
    { id: "2", role: "tutor", action: "redirect", content: "Return to the practice question." },
  ],
  permittedActions: { showSolution: false, submitAttempt: false },
  solutionAuthorized: false,
  summary: {
    label: "Demonstrated Understanding",
    explanation: "Test evidence.",
    nextStep: "One test recommendation.",
  },
};
const authorized = parseRunState({
  ...state,
  solutionAuthorized: true,
  solution: {
    iterations: [
      { low: 0, high: 2, mid: 1, value: 8, decision: "Keep the left side." },
      { low: 0, high: 0, mid: 0, value: 3, decision: "Match." },
    ],
    finalIndex: 0,
    inspectedCount: 2,
  },
});

it("keeps the final redirect visible and the walkthrough gated by authorization", () => {
  render(<Understanding run={parseRunState(state)} onNewRun={vi.fn()} pending={false} />);
  expect(screen.getByText("Return to the practice question.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Next iteration" })).toBeNull();
});
it("navigates an authorized trace and marks eliminated positions", () => {
  render(<Understanding run={authorized} onNewRun={vi.fn()} pending={false} />);
  expect(screen.getByRole("button", { name: "Previous iteration" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Next iteration" }));
  expect(screen.getByText("Iteration 2 of 2")).toBeVisible();
  expect(screen.getByLabelText("Index 1, value 8 eliminated")).toBeVisible();
  expect(screen.getByRole("button", { name: "Next iteration" })).toBeDisabled();
});

it("plays only on request, pauses, replays and shows the final result", () => {
  vi.useFakeTimers();
  try {
    render(<Understanding run={authorized} onNewRun={vi.fn()} pending={false} />);
    act(() => vi.advanceTimersByTime(3600));
    expect(screen.getByText("Iteration 1 of 2")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Play animation" }));
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    act(() => vi.advanceTimersByTime(3600));
    expect(screen.getByText("Iteration 1 of 2")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Play animation" }));
    act(() => vi.advanceTimersByTime(1800));
    expect(screen.getByText("Target found at index 0 after 2 inspections.")).toBeVisible();
    expect(screen.getByLabelText("Index 0, value 3 found, low mid high")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    expect(screen.getByText("Iteration 1 of 2")).toBeVisible();
    expect(screen.getByRole("button", { name: "Pause" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Next iteration" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous iteration" }));
    expect(screen.getByText("Iteration 1 of 2")).toBeVisible();
    expect(screen.getByRole("button", { name: "Play animation" })).toBeVisible();
  } finally {
    vi.useRealTimers();
  }
});

it("clears active playback and the authorized solution when Start New Run resets the workspace", () => {
  vi.useFakeTimers();
  try {
    const active = parseRunState({
      ...state,
      status: "active",
      turnsUsed: 0,
      messages: [],
      summary: undefined,
      permittedActions: { submitAttempt: true, showSolution: true },
    });
    const tutor = {
      run: authorized,
      pending: false,
      connected: true,
      error: null,
      submit: vi.fn(),
      retry: vi.fn(),
      startNewRun: vi.fn(),
    };
    const { rerender } = render(<TutorWorkspaceView tutor={tutor} />);
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Play animation" }));
    expect(vi.getTimerCount()).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Start New Run" }));
    expect(tutor.startNewRun).toHaveBeenCalledOnce();
    rerender(<TutorWorkspaceView tutor={{ ...tutor, run: active }} />);
    expect(vi.getTimerCount()).toBe(0);
    expect(screen.getByText("Attempt 1 of 3")).toBeVisible();
    expect(screen.getByRole("log")).toBeVisible();
    expect(screen.queryByText("The worked solution")).toBeNull();
    expect(screen.queryByText("Animated dry run")).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

it("renders expandable evidence-grounded learning analysis when present", () => {
  const withAnalysis = parseRunState({
    ...state,
    analysis: {
      understood: ["Identified the initial search boundaries covering the full array."],
      attempts: [
        {
          attemptNumber: 1,
          status: "partial",
          evidence: ["low = 0, high = 8"],
          findings: [
            {
              issue: "Missing or incorrect midpoint calculation",
              whyIncorrect:
                "The middle index is floor((low + high) / 2); using another position does not split the range in half.",
            },
          ],
        },
      ],
      progression: "Progressed across 1 attempt, establishing an initial piece of the trace.",
    },
  });
  render(<Understanding run={withAnalysis} onNewRun={vi.fn()} pending={false} />);
  const details = screen.getByText("Detailed learning analysis");
  expect(details).toBeVisible();
  fireEvent.click(details);
  expect(
    screen.getByText("Identified the initial search boundaries covering the full array."),
  ).toBeVisible();
  expect(screen.getByText(/“low = 0, high = 8”/)).toBeVisible();
  expect(screen.getByText(/Missing or incorrect midpoint calculation:/)).toBeVisible();
  expect(
    screen.getByText("Progressed across 1 attempt, establishing an initial piece of the trace."),
  ).toBeVisible();
});
