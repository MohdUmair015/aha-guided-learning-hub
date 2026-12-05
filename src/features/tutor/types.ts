import { z } from "zod";

export const understandingLabels = [
  "Demonstrated Understanding",
  "Developing",
  "Getting Started",
] as const;
export const tutorActions = [
  "greeting",
  "clarification",
  "hint",
  "redirect",
  "correct",
  "solution",
  "finish",
] as const;
export type TutorAction = (typeof tutorActions)[number];
export interface ConversationMessage {
  id: string;
  role: "tutor" | "learner";
  content: string;
  fallback?: boolean | undefined;
  action?: TutorAction | undefined;
}
export interface SolutionIteration {
  low: number;
  high: number;
  mid: number;
  value: number;
  decision: string;
}
export interface WorkedSolution {
  iterations: SolutionIteration[];
  finalIndex: number;
  inspectedCount: number;
}
export interface UnderstandingSummary {
  label: (typeof understandingLabels)[number];
  explanation: string;
  nextStep: string;
}
export interface AttemptAnalysis {
  attemptNumber: number;
  status: "correct" | "partial" | "misconception" | "help" | "redirect" | "solution";
  evidence: string[];
  understood?: string[] | undefined;
  findings: { issue: string; whyIncorrect: string; howToThink?: string | undefined }[];
}
export interface RunAnalysis {
  understood: string[];
  attempts: AttemptAnalysis[];
  progression: string;
}
export interface RunState {
  runId: string;
  status: "active" | "completed";
  turnsUsed: number;
  hintsUsed: number;
  hintsRemaining: number;
  clarificationUsed: boolean;
  messages: ConversationMessage[];
  permittedActions: { submitAttempt: boolean; showSolution: boolean };
  fallbackUsed?: boolean | undefined;
  solutionAuthorized: boolean;
  summary?: UnderstandingSummary | undefined;
  solution?: WorkedSolution | undefined;
  analysis?: RunAnalysis | undefined;
}
export type TurnInput =
  | { action: "attempt"; message: string; requestId: string }
  | { action: "solution"; requestId: string };
const index = z.number().int().min(0).max(8);
export const runSchema = z
  .object({
    runId: z.string().min(1),
    status: z.enum(["active", "completed"]),
    turnsUsed: z.number().int().min(0).max(3),
    hintsUsed: z.number().int().min(0).max(2),
    hintsRemaining: z.number().int().min(0).max(2),
    clarificationUsed: z.boolean(),
    messages: z.array(
      z.object({
        id: z.string(),
        role: z.enum(["tutor", "learner"]),
        content: z.string(),
        fallback: z.boolean().optional(),
        action: z.enum(tutorActions).optional(),
      }),
    ),
    permittedActions: z.object({ submitAttempt: z.boolean(), showSolution: z.boolean() }),
    fallbackUsed: z.boolean().optional(),
    solutionAuthorized: z.boolean(),
    summary: z
      .object({
        label: z.enum(understandingLabels),
        explanation: z.string().min(1),
        nextStep: z.string().min(1),
      })
      .optional(),
    solution: z
      .object({
        iterations: z.array(
          z.object({
            low: index,
            high: index,
            mid: index,
            value: z.number(),
            decision: z.string(),
          }),
        ),
        finalIndex: index,
        inspectedCount: z.number().int().positive(),
      })
      .optional(),
    analysis: z
      .object({
        understood: z.array(z.string()),
        attempts: z.array(
          z.object({
            attemptNumber: z.number().int().positive(),
            status: z.enum(["correct", "partial", "misconception", "help", "redirect", "solution"]),
            evidence: z.array(z.string()),
            understood: z.array(z.string()).optional(),
            findings: z.array(
              z.object({
                issue: z.string(),
                whyIncorrect: z.string(),
                howToThink: z.string().optional(),
              }),
            ),
          }),
        ),
        progression: z.string(),
      })
      .optional(),
  })
  .superRefine((run, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    const hintLimit = run.clarificationUsed ? 1 : 2;
    if (run.hintsUsed + run.hintsRemaining !== hintLimit) fail("Inconsistent hint allowance");
    if (run.hintsUsed > run.turnsUsed) fail("Hints require a learner turn");
    if (
      run.status === "completed" &&
      (run.permittedActions.submitAttempt || run.permittedActions.showSolution)
    )
      fail("Completed runs cannot accept turns");
    if (run.status === "active" && run.turnsUsed === 3)
      fail("The third turn must complete the run");
    if (run.status === "completed" && !run.summary)
      fail("Completed runs require an understanding summary");
    if (run.status === "active" && run.summary) fail("Active runs cannot have a final summary");
    if (run.solutionAuthorized && (run.status !== "completed" || !run.solution))
      fail("Authorized solutions require a completed run and solution data");
    if (run.solution && !run.solutionAuthorized) fail("Unauthorized solution data");
    let learnerTurns = 0;
    let clarifications = 0;
    for (const [position, message] of run.messages.entries()) {
      if (message.role === "learner") learnerTurns++;
      if (message.action === "clarification") {
        clarifications++;
        if (learnerTurns !== 1) fail("Clarification is allowed only on the first turn");
      }
      if (
        message.action === "finish" &&
        (message.role !== "tutor" ||
          position !== run.messages.length - 1 ||
          learnerTurns !== 3 ||
          run.turnsUsed !== 3 ||
          run.status !== "completed" ||
          !run.solutionAuthorized ||
          !run.solution ||
          run.summary?.label !== "Getting Started")
      )
        fail("Finish requires the final tutor reply of an authorized three-turn completion");
      if (message.action === "solution" && !run.solutionAuthorized)
        fail("Unauthorized solution message");
    }
    if (clarifications > 1 || Boolean(clarifications) !== run.clarificationUsed)
      fail("Inconsistent clarification status");
  });
export function parseRunState(value: unknown): RunState {
  return runSchema.parse(value);
}
export function canSubmit(run: RunState | null): boolean {
  return (
    run !== null &&
    run.status === "active" &&
    run.turnsUsed < 3 &&
    run.permittedActions.submitAttempt
  );
}
export function canShowSolution(run: RunState | null): boolean {
  return (
    run !== null &&
    run.status === "active" &&
    run.turnsUsed < 3 &&
    run.permittedActions.showSolution
  );
}
