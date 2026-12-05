// Development-only visual fixtures. This module is dynamically imported only
// inside an import.meta.env.DEV branch and is not a production tutor.
import { useState } from "react";
import { TutorWorkspaceView } from "./tutor-workspace";
import { understandingLabels, type RunState } from "./types";
import type { useTutor } from "./use-tutor";

const active: RunState = {
  runId: "development-fixture",
  status: "active",
  turnsUsed: 1,
  hintsUsed: 0,
  hintsRemaining: 2,
  clarificationUsed: false,
  solutionAuthorized: false,
  permittedActions: { submitAttempt: true, showSolution: true },
  messages: [
    {
      id: "fixture-learner",
      role: "learner",
      content: "Development fixture: a learner’s draft explanation appears here.",
    },
    {
      id: "fixture-tutor",
      role: "tutor",
      content:
        "Development fixture: the backend’s feedback appears here. No evaluation or reference answer is included.",
    },
  ],
};
const modes = [
  "Conversation",
  "Clarification",
  "Hint",
  "Redirect",
  "Connecting",
  "Thinking",
  "Connection error",
  ...understandingLabels,
  "Authorized solution layout",
] as const;
type Mode = (typeof modes)[number];
function fixture(mode: Mode): ReturnType<typeof useTutor> {
  let run: RunState | null = { ...active };
  if (mode === "Connecting") run = null;
  if (mode === "Clarification")
    run = {
      ...active,
      clarificationUsed: true,
      hintsRemaining: 1,
      messages: [
        active.messages[0] ?? { id: "fixture", role: "learner", content: "" },
        {
          id: "clarification",
          role: "tutor",
          content: "Development fixture: one neutral clarification from the backend.",
          action: "clarification",
        },
      ],
    };
  if (mode === "Hint")
    run = {
      ...active,
      hintsUsed: 1,
      hintsRemaining: 1,
      messages: [
        {
          id: "hint",
          role: "tutor",
          content: "Development fixture: a progressive hint from the backend is displayed here.",
          action: "hint",
        },
      ],
    };
  if (mode === "Redirect")
    run = {
      ...active,
      messages: [
        {
          id: "redirect",
          role: "tutor",
          content: "Development fixture: a brief redirect from the backend appears here.",
          action: "redirect",
        },
      ],
    };
  if (
    understandingLabels.some((label) => label === mode) ||
    mode === "Authorized solution layout"
  ) {
    const label =
      mode === "Authorized solution layout"
        ? "Getting Started"
        : (understandingLabels.find((label) => label === mode) ?? "Getting Started");
    run = {
      ...active,
      hintsUsed: label === "Developing" ? 1 : 0,
      hintsRemaining: label === "Developing" ? 1 : 2,
      status: "completed",
      permittedActions: { submitAttempt: false, showSolution: false },
      summary: {
        label,
        explanation:
          "Development fixture: a concise explanation based on the learner’s responses will appear here.",
        nextStep:
          "Development fixture: one personalized recommendation from the backend will appear here.",
      },
    };
    if (mode === "Authorized solution layout")
      run = {
        ...run,
        solutionAuthorized: true,
        solution: { iterations: [], finalIndex: 0, inspectedCount: 1 },
      };
  }
  return {
    run,
    pending: mode === "Connecting" || mode === "Thinking",
    connected: mode !== "Connecting",
    error:
      mode === "Connection error"
        ? "Development fixture: the connection is unavailable. Your draft is retained."
        : null,
    submit: () => {},
    retry: () => {},
    startNewRun: () => {},
    translations: {},
    showingHindi: {},
    translatingId: null,
    translateErrors: {},
    toggleHindi: async () => {},
  };
}
export function DevelopmentPreview() {
  const [mode, setMode] = useState<Mode>("Conversation");
  return (
    <div>
      <aside className="mb-4 p-4 border border-border rounded-md bg-sage">
        <p className="text-xs font-semibold text-primary">Development preview · not a live tutor</p>
        <p className="text-[11px] text-muted-foreground leading-5 mt-1">
          Synthetic display data only. Controls do not submit turns. Solution layout uses empty rows
          and dummy totals, not the reference answer.
        </p>
        <label htmlFor="preview-state" className="text-xs block mt-3 mb-1">
          Preview state
        </label>
        <select
          id="preview-state"
          className="w-full p-2 text-xs bg-card border border-border rounded-md"
          value={mode}
          onChange={(event) => {
            const next = modes.find((item) => item === event.target.value);
            if (next) setMode(next);
          }}
        >
          {modes.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </aside>
      <TutorWorkspaceView key={mode} tutor={fixture(mode)} />
    </div>
  );
}
