// Comment analysis entry point. Uses the LLM when configured, falls back
// to the built-in heuristic analyzer otherwise (and whenever the LLM
// reply can't be parsed).

import type { CommentAnalysis, SentimentLabel, ThemeTag } from "./types";
import { analyzeCommentHeuristic } from "./sentiment";
import { heuristicThemes, noteFor } from "./sentiment";
import { analyzeCommentLocal } from "./local-sentiment";
import { llmComplete, parseJsonFromLlm, aiProvider, aiEnabled } from "./provider";

function coerce(raw: unknown, fallback: CommentAnalysis): CommentAnalysis | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;

  const sentiment =
    typeof r.sentiment === "number" && r.sentiment >= -1 && r.sentiment <= 1
      ? Math.round(r.sentiment * 100) / 100
      : fallback.sentiment;

  const validLabels: SentimentLabel[] = [
    "positive", "neutral", "warning", "negative",
  ];
  const label =
    typeof r.label === "string" && validLabels.includes(r.label as SentimentLabel)
      ? (r.label as SentimentLabel)
      : fallback.label;

  const validThemes: ThemeTag[] = [
    "manager", "teammates", "environment", "workload", "clarity", "growth", "other",
  ];
  const themes = Array.isArray(r.themes)
    ? (r.themes.filter(
        (t): t is ThemeTag => typeof t === "string" && validThemes.includes(t as ThemeTag)
      ).slice(0, 3) as ThemeTag[])
    : fallback.themes;
  if (themes.length === 0) themes.push("other");

  const note = typeof r.note === "string" && r.note.trim() ? r.note.trim() : fallback.note;

  return {
    sentiment,
    label,
    themes: themes.length > 0 ? themes : ["other"],
    contradictory: Boolean(r.contradictory),
    note,
    source: "llm",
  };
}

// Validates an analysis object read back from the JSON column.
export function parseStoredAnalysis(raw: unknown): CommentAnalysis | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.sentiment !== "number" || typeof r.label !== "string") return null;
  const validLabels: SentimentLabel[] = ["positive", "neutral", "warning", "negative"];
  if (!validLabels.includes(r.label as SentimentLabel)) return null;
  return {
    sentiment: r.sentiment,
    label: r.label as SentimentLabel,
    themes: Array.isArray(r.themes) ? (r.themes as ThemeTag[]) : [],
    contradictory: Boolean(r.contradictory),
    note: typeof r.note === "string" ? r.note : "",
    source:
      r.source === "llm" ? "llm" : r.source === "local-model" ? "local-model" : "heuristic",
  };
}

export async function analyzeComment(
  comment: string,
  scoreAvg: number | null
): Promise<CommentAnalysis | null> {
  const trimmed = comment.trim();
  if (!trimmed) return null;

  const fallback = analyzeCommentHeuristic(trimmed, scoreAvg);

  // Local offline model: tone from a quantized DistilBERT, themes and
  // contradiction checks still keyword-based (auditable). Falls back to
  // the keyword heuristic whenever the model can't load.
  if (aiProvider() === "local") {
    const local = await analyzeCommentLocal(trimmed);
    if (!local) return fallback;
    const themes = heuristicThemes(trimmed);
    const contradictory =
      scoreAvg != null && scoreAvg >= 3.5 && local.sentiment <= -0.15;
    return {
      sentiment: Math.round(local.sentiment * 100) / 100,
      label: local.label,
      themes,
      contradictory,
      note: noteFor(local.label, themes, contradictory, scoreAvg),
      source: "local-model",
    };
  }

  if (!aiEnabled()) return fallback;

  const system = [
    "You are an HR analyst reviewing comments from new-hire check-ins at a company.",
    "Each check-in also has numeric 1-5 scores about the manager, teammates and work environment.",
    "Analyze the comment for: overall sentiment (-1 = very negative, 1 = very positive),",
    "themes touched (from: manager, teammates, environment, workload, clarity, growth, other),",
    "whether the words read clearly worse than the numeric scores would suggest (contradictory),",
    'and a one-sentence "note" explaining the signal for an HR generalist.',
    'Reply with ONLY JSON: {"sentiment": number, "label": "positive"|"neutral"|"warning"|"negative", "themes": string[], "contradictory": boolean, "note": string}',
  ].join(" ");

  const user = `Scores average: ${scoreAvg == null ? "none yet" : `${scoreAvg.toFixed(1)}/5`}\nComment: ${JSON.stringify(trimmed)}`;

  const reply = await llmComplete(system, user);
  const parsed = parseJsonFromLlm<unknown>(reply);
  if (!parsed) return fallback;
  return coerce(parsed, fallback) ?? fallback;
}
