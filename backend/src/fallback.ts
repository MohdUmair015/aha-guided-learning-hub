import {
  emptyAssessment,
  expectedAction,
  gapOf,
  isGreetingOnly,
  type Context,
} from "./assessment.js";
import { guidance, neutral } from "./lesson.js";

const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
export function normalizeNumbers(s: string) {
  const tens: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50 };
  return s
    .toLowerCase()
    .replace(
      /\b(twenty|thirty|forty|fifty)[ -](one|two|three|four|five|six|seven|eight|nine)\b/g,
      (_, ten: string, digit: string) => String(tens[ten] + words.indexOf(digit)),
    )
    .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine)\b/g, (w) =>
      String(words.indexOf(w)),
    );
}

// A deliberately conservative outage reader for labelled traces and headed numeric tables.
export function emergencyAssessment(c: Context) {
  const a = emptyAssessment();
  const s = normalizeNumbers(c.message);
  const read = (re: RegExp) => {
    const m = re.exec(s);
    return m ? Number(m[1]) : null;
  };
  const assigned = (name: string) =>
    Array.from(s.matchAll(new RegExp("\\b" + name + "\\s*(?:=|:|is|to)\\s*(-?\\d+)", "g")), (m) =>
      Number(m[1]),
    );
  const lows = assigned("low"),
    highs = assigned("high");
  a.low = lows[0] ?? null;
  a.high = highs[0] ?? null;
  a.nextHigh = highs.find((value) => value !== a.high) ?? null;
  a.nextLow = lows.find((value) => value !== a.low) ?? null;
  if (
    lows.some((value) => value !== a.low && value !== a.nextLow) ||
    highs.some((value) => value !== a.high && value !== a.nextHigh)
  )
    a.contradiction = true;
  for (const m of s.matchAll(
    /\bmid\s*(?:=|:|is)\s*(-?\d+)\s*[,;:.\s]+(?:array\[(-?\d+)\]|(?:the )?(?:middle )?value)\s*(?:=|:|is)\s*(-?\d+)/g,
  )) {
    a.steps.push({ mid: Number(m[1]), value: Number(m[3]) });
    if (m[2] !== undefined && m[1] !== m[2]) a.contradiction = true;
  }
  const lines = s.split("\n").map((line) =>
    line
      .trim()
      .replace(/^\||\|$/g, "")
      .split(/\s*\|\s*|\s*,\s*|\t+/)
      .map((v) => v.trim()),
  );
  const header = lines.findIndex(
    (row) => row.includes("low") && row.includes("high") && row.includes("mid"),
  );
  if (header >= 0) {
    const cols = lines[header];
    const indices = ["low", "high", "mid"].map((k) => cols.indexOf(k));
    indices.push(cols.findIndex((k) => ["array[mid]", "value", "element"].includes(k)));
    const rows = lines
      .slice(header + 1)
      .filter((r) => indices.every((i) => /^-?\d+$/.test(r[i])))
      .map((r) => indices.map((i) => Number(r[i])));
    if (rows.length) {
      a.low = rows[0][0];
      a.high = rows[0][1];
      a.nextLow = rows[1]?.[0] ?? null;
      a.nextHigh = rows[2]?.[1] ?? null;
      a.steps = rows.map(([, , mid, value]) => ({ mid, value }));
      a.contradiction ||= rows.length === 3 && (rows[1][1] !== a.high || rows[2][0] !== a.nextLow);
    }
  }
  a.finalIndex = read(
    /(?:found (?:at )?(?:index|position)|final (?:index|position)|ends at index|at index)\s*(?:is|=|:)?\s*(-?\d+)/,
  );
  a.inspected =
    read(/(\d+)\s+(?:middle )?(?:elements? (?:were )?inspected|inspections?|comparisons?)/) ??
    read(/(?:inspected|checked)\s*(?:=|:)?\s*(\d+)/);
  a.evidence = [c.message.trim().slice(0, 500)].filter(Boolean);
  if (isGreetingOnly(c.message)) {
    a.classification = "offTopic";
  } else if (/one by one|1 by 1|linear|sequential|every element in order/.test(s)) {
    a.gap = "linear";
    a.contradiction = true;
  } else if (
    !a.steps.length &&
    a.low === null &&
    a.high === null &&
    a.finalIndex === null &&
    (/\b(no idea|don't know|dont know|do not know|confused|unsure|stuck|where do i start|how do i start|came here to understand|help me understand)\b/.test(
      s,
    ) ||
      (/\b(help|understand|explain|how does|what is|what does)\b/.test(s) &&
        /\b(binary|search|mid|middle|midpoint|low|high|index|indices|array|target|bound|bounds|boundary|boundaries|range|half|halves|this|it)\b/.test(
          s,
        )))
  ) {
    a.classification = "help";
    a.gap = "foundations";
  } else if (
    !/\b(binary|mid|middle|index|position|boundary|range|low|high|target|array|half|search|help|stuck)\b|^\s*\d+\s*$/.test(
      s,
    )
  )
    a.classification = "offTopic";
  else if (/^\s*\d+\s*$/.test(s) || (!a.steps.length && a.finalIndex !== null))
    a.gap = "answerOnly";
  else if ((a.low !== null && a.low !== 0) || (a.high !== null && a.high !== 8)) a.gap = "bounds";
  else if (a.steps.length < 3) a.gap = "iterations";
  a.action = expectedAction(a, c);
  a.message =
    a.action === "hint"
      ? guidance[gapOf(a)][c.hints ? 1 : 0]
      : a.action === "clarification"
        ? neutral
        : "";
  return a;
}
