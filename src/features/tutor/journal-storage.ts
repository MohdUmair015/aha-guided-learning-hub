import { z } from "zod";
import {
  tutorActions,
  understandingLabels,
  type RunAnalysis,
  type RunState,
  type TutorAction,
  type WorkedSolution,
} from "./types";

export const journalStorageKey = "aha-learning-journal-v1";
const maxConversations = 25;
const maxReports = 25;
const maxMessagesPerConversation = 40;

const savedMessageSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["learner", "tutor"]),
  content: z.string(),
});

const savedConversationSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(100),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  messages: z.array(savedMessageSchema).max(maxMessagesPerConversation),
  translations: z.record(z.string(), z.string()).default({}),
});

const savedSubmissionSchema = z.object({
  attemptNumber: z.number().int().positive(),
  learnerContent: z.string(),
  tutorFeedback: z.string(),
  action: z.enum(tutorActions).optional(),
});

const savedReportSchema = z.object({
  id: z.string().min(1),
  completedAt: z.string().min(1),
  label: z.enum(understandingLabels),
  explanation: z.string().min(1),
  nextStep: z.string().min(1),
  turnsUsed: z.number().int().min(0).max(3),
  hintsUsed: z.number().int().min(0).max(2),
  solutionAuthorized: z.boolean(),
  solution: z
    .object({
      iterations: z.array(
        z.object({
          low: z.number().int().min(0).max(8),
          high: z.number().int().min(0).max(8),
          mid: z.number().int().min(0).max(8),
          value: z.number(),
          decision: z.string(),
        }),
      ),
      finalIndex: z.number().int().min(0).max(8),
      inspectedCount: z.number().int().positive(),
    })
    .optional(),
  submissions: z.array(savedSubmissionSchema),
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
});

const journalSchema = z.object({
  version: z.literal(1),
  enabled: z.boolean(),
  conversations: z.array(savedConversationSchema).max(maxConversations),
  reports: z.array(savedReportSchema).max(maxReports),
});

export type SavedConversation = z.infer<typeof savedConversationSchema>;
export type SavedReport = z.infer<typeof savedReportSchema>;
export type JournalState = z.infer<typeof journalSchema>;

export function emptyJournal(enabled = false): JournalState {
  return { version: 1, enabled, conversations: [], reports: [] };
}

export function deriveConversationTitle(
  messages: { role: "learner" | "tutor"; content: string }[],
): string {
  const greetingOnly =
    /^(?:hi+|hello+|hey+|heya|hiya|howdy|yo|sup|good\s+(?:morning|afternoon|evening)|namaste|thanks?(?:\s+you)?|ok|okay)[!.,?\s]*$/i;
  const meaningful =
    messages.find(
      (m) => m.role === "learner" && m.content.trim() && !greetingOnly.test(m.content),
    ) ?? messages.find((m) => m.role === "learner" && m.content.trim());
  if (!meaningful) return "Binary Search chat";
  const cleaned = meaningful.content.trim().replace(/\s+/g, " ");
  return cleaned.length > 52 ? `${cleaned.slice(0, 49)}…` : cleaned;
}

export function loadJournal(): JournalState {
  try {
    const raw = localStorage.getItem(journalStorageKey);
    if (!raw) return emptyJournal(false);
    const parsed = journalSchema.safeParse(JSON.parse(raw));
    if (!parsed.success || !parsed.data.enabled) return emptyJournal(false);
    return parsed.data;
  } catch {
    return emptyJournal(false);
  }
}

export function persistJournal(state: JournalState): { ok: boolean; error?: string } {
  try {
    if (!state.enabled) {
      localStorage.removeItem(journalStorageKey);
      return { ok: true };
    }
    const bounded: JournalState = {
      version: 1,
      enabled: true,
      conversations: state.conversations.slice(0, maxConversations).map((c) => ({
        ...c,
        messages: c.messages.slice(-maxMessagesPerConversation),
      })),
      reports: state.reports.slice(0, maxReports),
    };
    localStorage.setItem(journalStorageKey, JSON.stringify(bounded));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Could not save history locally (storage unavailable or full).",
    };
  }
}

export function eraseJournal(): { ok: boolean; error?: string } {
  try {
    localStorage.removeItem(journalStorageKey);
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not clear local storage." };
  }
}

export function reportFromCompletedRun(run: RunState): SavedReport | null {
  if (run.status !== "completed" || !run.summary) return null;
  const submissions: SavedReport["submissions"] = [];
  let attemptNumber = 0;
  for (let i = 0; i < run.messages.length; i++) {
    const msg = run.messages[i];
    if (!msg || msg.role !== "learner") continue;
    attemptNumber++;
    const reply = run.messages[i + 1];
    submissions.push({
      attemptNumber,
      learnerContent: msg.content,
      tutorFeedback: reply?.role === "tutor" ? reply.content : "",
      ...(reply?.role === "tutor" && reply.action ? { action: reply.action as TutorAction } : {}),
    });
  }
  const report: SavedReport = {
    id: crypto.randomUUID(),
    completedAt: new Date().toISOString(),
    label: run.summary.label,
    explanation: run.summary.explanation,
    nextStep: run.summary.nextStep,
    turnsUsed: run.turnsUsed,
    hintsUsed: run.hintsUsed,
    solutionAuthorized: run.solutionAuthorized,
    submissions,
    ...(run.solutionAuthorized && run.solution ? { solution: run.solution as WorkedSolution } : {}),
    ...(run.analysis ? { analysis: run.analysis as RunAnalysis } : {}),
  };
  return report;
}
