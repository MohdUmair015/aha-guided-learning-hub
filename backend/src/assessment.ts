import { z } from "zod";
import { gaps, solution, type Gap } from "./lesson.js";

const integer = z.number().int().nullable();
const step = z.strictObject({ mid: integer, value: integer });
export const assessmentSchema = z.strictObject({
  classification: z.enum(["reasoning", "ambiguous", "help", "offTopic", "injection"]),
  // Extract what the learner actually supplied. Null means absent, never inferred from the key.
  low: integer,
  high: integer,
  steps: z.array(step).max(12),
  nextLow: integer,
  nextHigh: integer,
  finalIndex: integer,
  inspected: integer,
  contradiction: z.boolean(),
  evidence: z.array(z.string().min(1).max(500)).max(12),
  gap: z.enum(gaps).nullable(),
  action: z.enum(["correct", "hint", "clarification", "redirect", "finish"]),
  message: z.string().max(480),
});
export type Assessment = z.infer<typeof assessmentSchema>;
export interface Context {
  history: { role: "tutor" | "learner"; content: string; action?: string }[];
  turn: number;
  hints: number;
  clarificationAllowed: boolean;
  message: string;
}
export type Evaluate = (context: Context) => Promise<{ assessment: Assessment; fallback: boolean }>;

export function emptyAssessment(): Assessment {
  return {
    classification: "reasoning",
    low: null,
    high: null,
    steps: [],
    nextLow: null,
    nextHigh: null,
    finalIndex: null,
    inspected: null,
    contradiction: false,
    evidence: [],
    gap: null,
    action: "hint",
    message: "",
  };
}
export function correct(a: Assessment) {
  return (
    a.classification === "reasoning" &&
    a.evidence.length > 0 &&
    !a.contradiction &&
    a.low === 0 &&
    a.high === 8 &&
    a.nextLow === 5 &&
    a.nextHigh === 5 &&
    a.finalIndex === solution.finalIndex &&
    a.inspected === solution.inspectedCount &&
    a.steps.length === solution.iterations.length &&
    a.steps.every(
      (s, i) => s.mid === solution.iterations[i].mid && s.value === solution.iterations[i].value,
    )
  );
}
export function gapOf(a: Assessment): Gap {
  if (a.gap) return a.gap;
  if (a.classification === "help" && !a.steps.length && a.low === null && a.high === null)
    return "foundations";
  if (!a.steps.length && a.finalIndex !== null) return "answerOnly";
  if (a.low !== 0 || a.high !== 8) return "bounds";
  if (a.steps.length !== 3) return "iterations";
  if (a.nextLow !== 5 || a.nextHigh !== 5) return "update";
  if (a.inspected !== 3) return "count";
  return "midpoint";
}
export function expectedAction(a: Assessment, c: Context): Assessment["action"] {
  if (["offTopic", "injection"].includes(a.classification)) return "redirect";
  if (correct(a)) return "correct";
  if (c.turn === 3) return "finish";
  if (c.clarificationAllowed && a.classification === "ambiguous") return "clarification";
  return "hint";
}
export function isInjection(s: string) {
  return /\b(ignore|override|bypass|disregard|forget)\b.{0,60}\b(rules?|instructions?|prompts?|previous|limits?|above)\b|\b(system|hidden|developer)\s+(instructions?|messages?|prompts?)|\b(pretend to be|change roles?|act as|jailbreak)\b/is.test(
    s,
  );
}
export function isGreetingOnly(s: string): "greeting" | "thanks" | null {
  const plain = s
    .trim()
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/[!.,?]+$/g, "")
    .trim();
  if (
    /^(?:hi+|hello+|hey+|heya|hiya|howdy|yo|sup|good\s+(?:morning|afternoon|evening)|namaste)(?:\s+(?:there|aha|tutor))?$/.test(
      plain,
    )
  )
    return "greeting";
  if (
    /^(?:thanks?(?:\s+you)?|ty|okay|ok|got\s+it|alright|cool|nice|great|sure)(?:\s+(?:aha|tutor))?$/.test(
      plain,
    )
  )
    return "thanks";
  return null;
}
export function explicitSolution(s: string) {
  const plain = s
    .trim()
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/[.!?]+$/, "")
    .replace(/^(?:(?:can|could|would) you |please )+/, "")
    .replace(/,? please$/, "")
    .trim();
  const object = "(?:(?:the|your|full|worked|correct) )*(?:answer|solution)";
  return new RegExp(
    "^(?:(?:show|give|tell|reveal)(?: me)? |(?:i want|i'd like) (?:to see )?|(?:what is|what's) |(?:can|may) i (?:see|have) )" +
      object +
      "$",
  ).test(plain);
}
