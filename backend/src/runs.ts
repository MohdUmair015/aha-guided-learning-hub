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
import { extension, guidance, neutral, redirect, solution } from "./lesson.js";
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
}
interface Operation {
  fingerprint: string;
  promise: Promise<Snapshot>;
}
interface Run {
  initial: Snapshot;
  state: Snapshot;
  evidence: Assessment[];
  createdBy: string;
  expires: number;
  operations: Map<string, Operation>;
  busy: boolean;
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
    });
    this.creates.set(requestId, initial.runId);
    return initial;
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
    }
    r.evidence = evidence;
    r.state = next;
    return next;
  }
}
