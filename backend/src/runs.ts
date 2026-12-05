import { randomUUID } from "node:crypto";
import {
  correct,
  expectedAction,
  explicitSolution,
  gapOf,
  isInjection,
  type Assessment,
  type Evaluate,
} from "./assessment.js";
import { extension, guidance, neutral, redirect, solution, type Gap } from "./lesson.js";
import { ProviderError, type Translate } from "./provider.js";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
type Turn =
  | { requestId: string; action: "attempt"; message: string }
  | { requestId: string; action: "solution" };
type Message = {
  id: string;
  role: "learner" | "tutor";
  content: string;
  action?: string;
  fallback?: boolean;
};
export interface AttemptAnalysis {
  attemptNumber: number;
  status: "correct" | "partial" | "misconception" | "help" | "redirect" | "solution";
  evidence: string[];
  findings: { issue: string; whyIncorrect: string }[];
}
export interface RunAnalysis {
  understood: string[];
  attempts: AttemptAnalysis[];
  progression: string;
}
interface Snapshot {
  runId: string;
  status: "active" | "completed";
  turnsUsed: number;
  hintsUsed: number;
  hintsRemaining: number;
  clarificationUsed: boolean;
  fallbackUsed: boolean;
  messages: Message[];
  permittedActions: { submitAttempt: boolean; showSolution: boolean };
  solutionAuthorized: boolean;
  solution?: typeof solution;
  summary?: { label: string; explanation: string; nextStep: string };
  analysis?: RunAnalysis;
}
interface Operation {
  fingerprint: string;
  promise: Promise<Snapshot>;
}
interface Run {
  initial: Snapshot;
  state: Snapshot;
  evidence: Assessment[];
  turnAssessments: (Assessment | undefined)[];
  translations: Map<string, string>;
  createdBy: string;
  expires: number;
  operations: Map<string, Operation>;
  busy: boolean;
}
const gapDiagnostics: Record<Gap, { issue: string; whyIncorrect: string }> = {
  foundations: {
    issue: "No trace steps started yet",
    whyIncorrect:
      "Binary search begins by setting low and high to the first and last indices, then checking the middle element.",
  },
  linear: {
    issue: "Sequential (linear) scan instead of binary search",
    whyIncorrect:
      "Checking elements one by one inspects up to every item instead of halving the sorted range from the middle.",
  },
  bounds: {
    issue: "Missing or incorrect initial boundaries",
    whyIncorrect:
      "Binary search must start with low at the first index and high at the last index so no element is skipped.",
  },
  midpoint: {
    issue: "Missing or incorrect midpoint calculation",
    whyIncorrect:
      "The middle index is floor((low + high) / 2); using another position does not split the range in half.",
  },
  indexValue: {
    issue: "Confused array index with element value",
    whyIncorrect:
      "Indices mark positions in the array, whereas array[mid] is the value compared against the target.",
  },
  half: {
    issue: "Kept the wrong half after comparison",
    whyIncorrect:
      "In an ascending sorted array, a middle value smaller than the target eliminates the left half, and a larger value eliminates the right half.",
  },
  update: {
    issue: "Boundary update missing or incorrect",
    whyIncorrect:
      "After checking mid, either low must move to mid + 1 or high must move to mid - 1 to narrow the search range.",
  },
  offByOne: {
    issue: "Checked middle index was not excluded",
    whyIncorrect:
      "Keeping the checked mid inside the next [low, high] range re-checks an already-tested element.",
  },
  iterations: {
    issue: "Incomplete sequence of comparisons",
    whyIncorrect:
      "Binary search continues narrowing [low, high] until the middle value matches the target (or low > high).",
  },
  count: {
    issue: "Missing or inaccurate inspection count",
    whyIncorrect:
      "Every middle-element comparison, including the final match, counts as one inspection.",
  },
  answerOnly: {
    issue: "Final position stated without supporting trace",
    whyIncorrect:
      "Stating an index alone does not demonstrate how the boundaries narrowed across comparisons to reach it.",
  },
};
function buildRunAnalysis(
  messages: Message[],
  turnAssessments: (Assessment | undefined)[],
): RunAnalysis {
  const understoodSet = new Set<string>();
  const attempts: AttemptAnalysis[] = [];
  let attemptIndex = 0;

  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    if (msg.role !== "learner") continue;
    const reply = messages[i + 1];
    const action = reply?.role === "tutor" ? reply.action : undefined;
    const a = turnAssessments[attemptIndex];
    attemptIndex++;

    if (a && !["offTopic", "injection"].includes(a.classification)) {
      if (a.low === 0 && a.high === 8)
        understoodSet.add("Identified the initial search boundaries covering the full array.");
      if (a.steps.some((s) => s.mid === 4 && s.value === 23))
        understoodSet.add("Located the first middle index and its array value.");
      else if (a.steps.some((s) => s.mid === 4))
        understoodSet.add("Calculated the initial middle index from the starting boundaries.");
      if (a.nextLow === 5)
        understoodSet.add("Updated the lower boundary to search the upper half.");
      if (a.steps.some((s) => s.mid === 6 && s.value === 38))
        understoodSet.add("Located the second middle index and its array value.");
      if (a.nextHigh === 5)
        understoodSet.add("Updated the upper boundary to narrow onto the target.");
      if (a.finalIndex === 5 && a.steps.some((s) => s.mid === 5 && s.value === 31))
        understoodSet.add("Verified the matching middle element and final index.");
      if (a.inspected === 3) understoodSet.add("Counted all three middle-element inspections.");
    }

    const evidence =
      a?.evidence.length && !["offTopic", "injection"].includes(a.classification)
        ? a.evidence.slice(0, 2)
        : msg.content.trim()
          ? [msg.content.trim().slice(0, 120)]
          : [];

    if (a && correct(a)) {
      attempts.push({ attemptNumber: attemptIndex, status: "correct", evidence, findings: [] });
      continue;
    }

    if (action === "redirect") {
      attempts.push({
        attemptNumber: attemptIndex,
        status: "redirect",
        evidence,
        findings: [
          {
            issue: "Off-topic, empty, or disallowed input",
            whyIncorrect: "The submission did not address the Binary Search trace problem.",
          },
        ],
      });
      continue;
    }

    if (action === "solution") {
      attempts.push({
        attemptNumber: attemptIndex,
        status: "solution",
        evidence,
        findings: [
          {
            issue: "Requested the worked solution",
            whyIncorrect: "The run ended before a complete trace was submitted.",
          },
        ],
      });
      continue;
    }

    const findings: { issue: string; whyIncorrect: string }[] = [];
    if (a) {
      findings.push(gapDiagnostics[gapOf(a)]);
      if (a.contradiction) {
        findings.push({
          issue: "Contradictory trace values",
          whyIncorrect:
            "One or more boundary updates or index-value pairs conflicted with other steps in the attempt.",
        });
      }
    }
    const status: AttemptAnalysis["status"] =
      a?.classification === "help"
        ? "help"
        : a?.gap === "linear" || a?.contradiction
          ? "misconception"
          : "partial";
    attempts.push({ attemptNumber: attemptIndex, status, evidence, findings });
  }

  let progression = "The run completed without submitted reasoning.";
  if (attempts.length === 1 && attempts[0].status === "correct") {
    progression = "Demonstrated a complete, accurate Binary Search trace on the first attempt.";
  } else if (attempts.length > 0) {
    const first = attempts[0].status;
    const last = attempts[attempts.length - 1].status;
    if (last === "correct") {
      progression = `Started with ${first === "help" ? "a request for guidance" : "an incomplete or incorrect attempt"} and refined the trace to a complete solution by attempt ${attempts.length}.`;
    } else if (understoodSet.size > 0) {
      progression = `Progressed across ${attempts.length} ${attempts.length === 1 ? "attempt" : "attempts"}, establishing ${understoodSet.size === 1 ? "an initial piece" : "parts"} of the trace before the run ended.`;
    } else {
      progression = `Completed ${attempts.length} ${attempts.length === 1 ? "attempt" : "attempts"} without yet establishing a valid Binary Search trace.`;
    }
  }

  return {
    understood: Array.from(understoodSet),
    attempts,
    progression,
  };
}
function explain(a: Assessment | undefined): string {
  if (!a) return "There was no completed search trace to assess before the worked solution.";
  if (
    a.steps.length === 3 &&
    a.steps.every(
      (step, i) =>
        step.mid === solution.iterations[i].mid && step.value === solution.iterations[i].value,
    )
  ) {
    if (a.inspected !== 3)
      return "You traced all the middle positions and values. The inspection count still needed a correction or an explanation.";
    return "You identified the middle positions and values. The boundary changes or final result still needed a complete, consistent trace.";
  }
  const first = a.steps[0];
  if (first?.mid === 4 && first.value === 23)
    return "You identified the first middle index and its value. The full sequence of comparisons was still incomplete or inconsistent.";
  if (a.gap === "linear")
    return "Your attempt checked elements in sequence. The worked trace shows how each comparison narrows the range.";
  if (a.finalIndex === 5)
    return "You identified the target’s position. The comparisons leading there still needed evidence.";
  if (a.low === 0 && a.high === 8)
    return "You identified the initial boundaries. The run ended before you demonstrated a complete trace.";
  return "The run ended before your responses established a complete search trace.";
}
export class Runs {
  private runs = new Map<string, Run>();
  private creates = new Map<string, string>();
  constructor(
    private evaluate: Evaluate,
    private now = Date.now,
    private ttl = 30 * 60_000,
    private capacity = 1000,
    private translate?: Translate,
  ) {}
  sweep() {
    for (const [id, r] of this.runs)
      if (!r.busy && r.expires <= this.now()) {
        this.runs.delete(id);
        this.creates.delete(r.createdBy);
      }
  }
  create(requestId: string) {
    this.sweep();
    const prior = this.creates.get(requestId);
    if (prior) return this.runs.get(prior)!.initial;
    if (this.runs.size >= this.capacity)
      throw new HttpError(503, "The tutor is busy. Please retry shortly.");
    const initial: Snapshot = {
      runId: randomUUID(),
      status: "active",
      turnsUsed: 0,
      hintsUsed: 0,
      hintsRemaining: 2,
      clarificationUsed: false,
      fallbackUsed: false,
      messages: [],
      permittedActions: { submitAttempt: true, showSolution: true },
      solutionAuthorized: false,
    };
    this.runs.set(initial.runId, {
      initial,
      state: initial,
      createdBy: requestId,
      expires: this.now() + this.ttl,
      busy: false,
      operations: new Map(),
      evidence: [],
      turnAssessments: [],
      translations: new Map(),
    });
    this.creates.set(requestId, initial.runId);
    return initial;
  }
  async translateMessage(id: string, messageId: string, language: "hi") {
    this.sweep();
    const r = this.runs.get(id);
    if (!r) throw new HttpError(410, "This temporary run has ended. Start a new run to continue.");
    const msg = r.state.messages.find((m) => m.id === messageId && m.role === "tutor");
    if (!msg) throw new HttpError(404, "Tutor message not found.");
    const cacheKey = `${messageId}:${language}`;
    const cached = r.translations.get(cacheKey);
    if (cached) return { messageId, language, translation: cached };
    if (!this.translate) throw new ProviderError("Translation service is unavailable.");
    const translation = await this.translate(msg.content);
    r.translations.set(cacheKey, translation);
    r.expires = this.now() + this.ttl;
    return { messageId, language, translation };
  }
  async turn(id: string, input: Turn) {
    this.sweep();
    const r = this.runs.get(id);
    if (!r) throw new HttpError(410, "This temporary run has ended. Start a new run to continue.");
    const key = JSON.stringify([input.action, input.action === "attempt" ? input.message : null]);
    const previous = r.operations.get(input.requestId);
    if (previous) {
      if (previous.fingerprint !== key)
        throw new HttpError(409, "This request ID already belongs to another submission.");
      return previous.promise;
    }
    if (r.busy || r.state.status === "completed")
      throw new HttpError(409, "This run is busy or complete.");
    r.busy = true;
    const promise = this.advance(r, input);
    r.operations.set(input.requestId, { fingerprint: key, promise });
    try {
      return await promise;
    } catch (error) {
      r.operations.delete(input.requestId);
      throw error;
    } finally {
      r.busy = false;
      r.expires = this.now() + this.ttl;
    }
  }
  private async advance(r: Run, input: Turn) {
    const old = r.state;
    const turn = old.turnsUsed + 1;
    const text = input.action === "solution" ? "Show Solution" : input.message;
    const requested = input.action === "solution" || explicitSolution(text);
    const c = {
      history: old.messages,
      turn,
      hints: old.hintsUsed,
      clarificationAllowed: turn === 1,
      message: text,
    };
    let a: Assessment | undefined,
      fallback = false;
    if (!requested && text.trim() && !isInjection(text)) {
      const result = await this.evaluate(c);
      a = result.assessment;
      fallback = result.fallback;
    }
    const action = requested ? "solution" : a ? expectedAction(a, c) : "redirect";
    const completed = requested || action === "correct" || turn === 3;
    const authorized = completed && action !== "correct";
    const clarification = old.clarificationUsed || action === "clarification";
    const hints = old.hintsUsed + Number(action === "hint");
    let content = redirect;
    if (action === "clarification") content = neutral;
    if (action === "hint" && a) content = a.message || guidance[gapOf(a)][old.hintsUsed ? 1 : 0];
    if (action === "correct")
      content = "Your trace connects the boundary changes, middle values and inspection count.";
    if (action === "finish" || requested)
      content =
        "Follow the worked trace below to see how each comparison changes the remaining range.";
    const evidence =
      a && !["injection", "offTopic"].includes(a.classification) ? [...r.evidence, a] : r.evidence;
    const next: Snapshot = {
      ...old,
      turnsUsed: turn,
      status: completed ? "completed" : "active",
      hintsUsed: hints,
      hintsRemaining: (clarification ? 1 : 2) - hints,
      clarificationUsed: clarification,
      solutionAuthorized: authorized,
      fallbackUsed: old.fallbackUsed || fallback,
      permittedActions: { submitAttempt: !completed, showSolution: !completed },
      messages: [
        ...old.messages,
        { id: randomUUID(), role: "learner", content: text },
        { id: randomUUID(), role: "tutor", action, content, fallback },
      ],
    };
    const turnAssessments = [...r.turnAssessments, a];
    if (authorized) next.solution = solution;
    if (completed) {
      const gap = evidence.filter((e) => !correct(e) && e.classification === "reasoning").at(-1);
      next.summary = {
        label: authorized ? "Getting Started" : hints ? "Developing" : "Demonstrated Understanding",
        explanation: authorized
          ? explain(gap)
          : "You traced the middle elements, updated both boundaries and accounted for every inspection" +
            (hints ? " after guidance." : " independently."),
        nextStep: gap ? guidance[gapOf(gap)][2] : extension,
      };
      next.analysis = buildRunAnalysis(next.messages, turnAssessments);
    }
    r.evidence = evidence;
    r.turnAssessments = turnAssessments;
    r.state = next;
    return next;
  }
}
