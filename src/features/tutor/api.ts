import { z } from "zod";
import { parseRunState, type RunState, type TurnInput } from "./types";

const baseUrl = (import.meta.env["VITE_API_BASE_URL"] as string | undefined)
  ?.trim()
  .replace(/\/$/, "");
export const isApiConfigured = Boolean(baseUrl);
export class TutorApiError extends Error {
  constructor(
    message: string,
    public readonly kind: "configuration" | "connection" | "response",
  ) {
    super(message);
    this.name = "TutorApiError";
  }
}
async function request(path: string, method: "GET" | "POST", body?: unknown): Promise<unknown> {
  if (!baseUrl)
    throw new TutorApiError(
      "Your tutor isn’t connected yet. Your response is safe here; try again once the tutor is available.",
      "configuration",
    );
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 75000);
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (response.status === 409) {
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new TutorApiError(
        data?.error || "This action is not available while the run is busy or complete.",
        "response",
      );
    }
    if (response.status === 410)
      throw new TutorApiError(
        "This temporary run has expired. Start a new run to continue.",
        "response",
      );
    if (response.status === 429)
      throw new TutorApiError(
        "The tutor is handling several requests. Please retry in a minute.",
        "response",
      );
    if (response.status === 502) {
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new TutorApiError(
        data?.error || "The tutor could not assess this response. Your turn is saved for a retry.",
        "response",
      );
    }
    if (!response.ok)
      throw new TutorApiError(
        "We couldn’t reach your tutor. Your response is still here. Please try again.",
        "response",
      );
    try {
      return await response.json();
    } catch {
      throw new TutorApiError(
        "The tutor returned an unreadable response. Please try again.",
        "response",
      );
    }
  } catch (error) {
    if (error instanceof TutorApiError) throw error;
    if (controller.signal.aborted || (error instanceof DOMException && error.name === "AbortError"))
      throw new TutorApiError(
        "The request timed out while waiting for your tutor. Your response is still here. Please try again.",
        "connection",
      );
    throw new TutorApiError(
      "Could not reach the tutor service. Please check your connection and try again.",
      "connection",
    );
  } finally {
    clearTimeout(timeout);
  }
}
async function readRun(path: string, body: unknown): Promise<RunState> {
  const result = await request(path, "POST", body);
  try {
    return parseRunState(result);
  } catch {
    throw new TutorApiError(
      "Your tutor sent an unexpected update. We’ve paused this run to keep your progress safe. Please retry.",
      "response",
    );
  }
}
const translationResultSchema = z.object({
  messageId: z.string().min(1),
  language: z.literal("hi"),
  translation: z.string().min(1),
});
const textTranslationResultSchema = z.object({
  language: z.literal("hi"),
  translation: z.string().min(1),
});
const askResultSchema = z.object({
  reply: z.string().min(1),
});
export const tutorApi = {
  createRun: (requestId: string) => readRun("/api/runs", { requestId }),
  submitTurn: (runId: string, input: TurnInput) =>
    readRun(`/api/runs/${encodeURIComponent(runId)}/turn`, input),
  translateMessage: async (runId: string, messageId: string, language: "hi" = "hi") => {
    const result = await request(`/api/runs/${encodeURIComponent(runId)}/translate`, "POST", {
      messageId,
      language,
    });
    return translationResultSchema.parse(result);
  },
  translateText: async (text: string, language: "hi" = "hi") => {
    const result = await request("/api/translate", "POST", { text, language });
    return textTranslationResultSchema.parse(result);
  },
  askAha: async (input: {
    runId?: string;
    history: { role: "learner" | "tutor"; content: string }[];
    message: string;
  }) => {
    const result = await request("/api/ask", "POST", input);
    return askResultSchema.parse(result);
  },
  health: async () => {
    await request("/health", "GET");
  },
};
