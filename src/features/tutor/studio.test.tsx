import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConceptDiagram } from "./concept-diagram";
import { TutorWorkspaceView } from "./tutor-workspace";
import { emptyTrace, serializeTrace } from "./trace-draft";
import type { RunState } from "./types";

const priorAnswer = "I would check every value.";
const initialRun: RunState = {
  runId: "studio-run",
  status: "active",
  turnsUsed: 1,
  hintsUsed: 1,
  hintsRemaining: 1,
  clarificationUsed: false,
  messages: [
    { id: "one", role: "learner", content: priorAnswer },
    { id: "two", role: "tutor", action: "hint", content: "Think about the search range." },
  ],
  permittedActions: { submitAttempt: true, showSolution: true },
  solutionAuthorized: false,
};

function setup() {
  const submit = vi.fn((_action: string, _text: string, onSuccess: () => void) => onSuccess());
  const tutor = {
    run: initialRun,
    pending: false,
    error: null,
    connected: true,
    submit,
    retry: vi.fn(),
    startNewRun: vi.fn(),
  };
  return { tutor, submit, ...render(<TutorWorkspaceView tutor={tutor} />) };
}

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("structured trace studio", () => {
  it("keeps both mode drafts and never submits from a mode or row control", () => {
    const { submit } = setup();
    type("Your thinking", "A saved free-form draft");
    click("Trace builder");
    for (const input of screen.getAllByRole("textbox")) expect(input).toHaveValue("");
    type("Low", "2");
    click("Add comparison");
    expect(screen.getByRole("group", { name: "Comparison 2" })).toBeVisible();
    click("Remove comparison 2");
    expect(screen.queryByRole("group", { name: "Comparison 2" })).toBeNull();
    click("Free-form answer");
    expect(screen.getByLabelText("Your thinking")).toHaveValue("A saved free-form draft");
    click("Trace builder");
    expect(screen.getByLabelText("Low")).toHaveValue("2");
    expect(screen.getByText("Attempt 2 of 3")).toBeVisible();
    expect(submit).not.toHaveBeenCalled();
    expect(screen.queryByText("The worked solution")).toBeNull();
    expect(screen.queryByText("Animated dry run")).toBeNull();
  });

  it("serializes only values supplied by the learner and submits via the ordinary attempt flow", () => {
    const { submit } = setup();
    click("Trace builder");
    type("Low", "1");
    type("High", "7");
    type("Mid", "3");
    type("Middle value", "18");
    type("Boundary decision", "Keep the higher indices");
    type("Final index", "6");
    type("Inspection count", "4");
    click("Add comparison");
    click("Submit Attempt");
    expect(submit).toHaveBeenCalledExactlyOnceWith(
      "attempt",
      "Comparison 1: low = 1, high = 7, mid = 3, middle value = 18, boundary decision = Keep the higher indices\nFinal index = 6\n4 middle elements inspected",
      expect.any(Function),
    );
    expect(serializeTrace(emptyTrace())).toBe("");
  });

  it("illustrates the concept without showing any solved practice indices", () => {
    render(<ConceptDiagram />);
    expect(screen.getByText("mid = floor((low + high) / 2)")).toBeVisible();
    click("Target is smaller");
    expect(screen.getByText("high = mid − 1")).toBeVisible();
    click("Target is larger");
    expect(screen.getByText("low = mid + 1")).toBeVisible();
    click("Target matches");
    expect(screen.getByText("return mid")).toBeVisible();
    expect(screen.queryByText("3 middle elements inspected")).toBeNull();
  });
});

describe("attempt revision", () => {
  it("populates the selected answer and cancels without losing either mode draft", () => {
    const { submit } = setup();
    type("Your thinking", "Free draft");
    click("Trace builder");
    type("High", "6");
    click("Edit submitted attempt 1");
    expect(screen.getByLabelText("Revise your answer")).toHaveValue(priorAnswer);
    type("Revise your answer", "Unsaved revision");
    click("Edit submitted attempt 1");
    expect(screen.getByLabelText("Revise your answer")).toHaveValue("Unsaved revision");
    click("Cancel revision");
    expect(screen.getByLabelText("High")).toHaveValue("6");
    click("Free-form answer");
    expect(screen.getByLabelText("Your thinking")).toHaveValue("Free draft");
    expect(submit).not.toHaveBeenCalled();
    expect(within(screen.getByRole("log")).getByText(priorAnswer)).toBeVisible();
  });

  it("resubmits as a normal attempt and blocks editing pending or completed runs", () => {
    const { tutor, submit, rerender } = setup();
    type("Your thinking", "Keep this draft");
    click("Edit submitted attempt 1");
    expect(screen.getByText("Submitting this revision uses your next attempt.")).toBeVisible();
    type("Revise your answer", "A different reasoning trace");
    click("Submit revision");
    expect(submit).toHaveBeenCalledExactlyOnceWith(
      "attempt",
      "A different reasoning trace",
      expect.any(Function),
    );
    expect(screen.getByText(priorAnswer)).toBeVisible();
    expect(screen.getByLabelText("Your thinking")).toHaveValue("Keep this draft");
    rerender(<TutorWorkspaceView tutor={{ ...tutor, pending: true }} />);
    expect(screen.getByRole("button", { name: "Edit submitted attempt 1" })).toBeDisabled();
    rerender(
      <TutorWorkspaceView
        tutor={{
          ...tutor,
          run: {
            ...initialRun,
            turnsUsed: 3,
            status: "completed",
            permittedActions: { submitAttempt: false, showSolution: false },
            summary: {
              label: "Getting Started",
              explanation: "Evidence",
              nextStep: "One next step",
            },
          },
        }}
      />,
    );
    expect(screen.queryByRole("button", { name: "Edit submitted attempt 1" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Submit revision" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Getting Started" })).toBeVisible();
    expect(screen.getByText("Hint received")).toBeVisible();
    expect(submit).toHaveBeenCalledTimes(1);
  });
});

describe("Ask Aha! and Hindi translation", () => {
  it("retains independent Ask Aha! draft and submits through the normal turn flow", () => {
    const { submit } = setup();
    type("Your thinking", "My written trace");
    click("Ask Aha!");
    expect(screen.getByLabelText("Ask Aha! about Binary Search")).toHaveValue("");
    type("Ask Aha! about Binary Search", "Why do we need low and high?");
    click("Free-form answer");
    expect(screen.getByLabelText("Your thinking")).toHaveValue("My written trace");
    click("Ask Aha!");
    expect(screen.getByLabelText("Ask Aha! about Binary Search")).toHaveValue(
      "Why do we need low and high?",
    );
    click("Submit Attempt");
    expect(submit).toHaveBeenCalledExactlyOnceWith(
      "attempt",
      "Why do we need low and high?",
      expect.any(Function),
    );
  });

  it("toggles Hindi translation beneath tutor messages and preserves English on error", () => {
    const toggleHindi = vi.fn();
    const tutor = {
      run: initialRun,
      pending: false,
      error: null,
      connected: true,
      submit: vi.fn(),
      retry: vi.fn(),
      startNewRun: vi.fn(),
      translations: { two: "खोज सीमा के बारे में सोचें।" },
      showingHindi: { two: true },
      translatingId: null,
      translateErrors: {},
      toggleHindi,
    };
    const { rerender } = render(<TutorWorkspaceView tutor={tutor} />);
    expect(screen.getByText("खोज सीमा के बारे में सोचें।")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Show English" }));
    expect(toggleHindi).toHaveBeenCalledWith("two");

    rerender(
      <TutorWorkspaceView
        tutor={{
          ...tutor,
          showingHindi: { two: false },
          translateErrors: { two: "Hindi translation is unavailable right now." },
        }}
      />,
    );
    expect(screen.getByText("Think about the search range.")).toBeVisible();
    expect(screen.getByText("Hindi translation is unavailable right now.")).toBeVisible();
  });
});
