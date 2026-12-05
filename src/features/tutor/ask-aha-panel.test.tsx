import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AskAhaPanel } from "./ask-aha-panel";

describe("AskAhaPanel", () => {
  it("supports starter & follow-up questions, preserves history across close/reopen, translates, and clears", async () => {
    const askFn = vi.fn(async ({ message, history }) => ({
      reply: `Reply ${history.length}: ${message}`,
    }));
    const translateFn = vi.fn(async (text: string) => ({
      language: "hi" as const,
      translation: `HI:${text}`,
    }));

    render(<AskAhaPanel askFn={askFn} translateFn={translateFn} />);
    fireEvent.click(screen.getByRole("button", { name: "Ask Aha!" }));
    expect(screen.getByText("Why do we need both low and high?")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Why do we need both low and high?" }));
    expect(await screen.findByText("Reply 0: Why do we need both low and high?")).toBeVisible();

    fireEvent.change(screen.getByLabelText("Ask a Binary Search question"), {
      target: { value: "How is mid rounded?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Reply 2: How is mid rounded?")).toBeVisible();

    // Hindi translation toggle
    const translateButtons = screen.getAllByRole("button", { name: "Translate to Hindi" });
    fireEvent.click(translateButtons[0]!);
    expect(await screen.findByText("HI:Reply 0: Why do we need both low and high?")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Show English" }));
    expect(screen.getByText("Reply 0: Why do we need both low and high?")).toBeVisible();

    // Close and reopen preserves history
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "Ask Aha!" }));
    expect(screen.getByText("Reply 2: How is mid rounded?")).toBeVisible();

    // Clear resets to starter questions
    fireEvent.click(screen.getByRole("button", { name: "Clear conversation" }));
    expect(screen.getByText("Why do we need both low and high?")).toBeVisible();
  });

  it("disables independent questioning during an active assessed run", () => {
    render(<AskAhaPanel assessmentInProgress />);
    fireEvent.click(screen.getByRole("button", { name: "Ask Aha!" }));
    expect(
      screen.getByText(/Independent Ask Aha! is paused during an active assessed run/i),
    ).toBeVisible();
    expect(screen.getByLabelText("Ask a Binary Search question")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("retries a failed question without duplicating the learner message and passes runId", async () => {
    let calls = 0;
    const askFn = vi.fn(async ({ runId, message }) => {
      calls++;
      if (calls === 1) throw new Error("Could not reach the tutor service.");
      return { reply: `Run ${runId}: ${message}` };
    });

    render(<AskAhaPanel runId="run-123" askFn={askFn} />);
    fireEvent.click(screen.getByRole("button", { name: "Ask Aha!" }));
    fireEvent.change(screen.getByLabelText("Ask a Binary Search question"), {
      target: { value: "hii" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("Could not reach the tutor service.")).toBeVisible();
    expect(screen.getAllByText("hii")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Run run-123: hii")).toBeVisible();
    expect(screen.getAllByText("hii")).toHaveLength(1);
    expect(askFn).toHaveBeenCalledTimes(2);
  });
});
