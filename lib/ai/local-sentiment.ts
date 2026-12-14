// Optional local sentiment model (AI_PROVIDER=local). Runs a quantized
// DistilBERT SST-2 classifier fully offline via transformers.js/ONNX —
// no API key, no Python. The model (~60MB) downloads on first use into
// ./.cache and ships pre-cached inside the Docker image. Only the tone
// score comes from the model; themes and contradiction checks stay
// keyword-based. Any failure returns null so the caller falls back to the
// keyword heuristic.
import type { SentimentLabel } from "./types";
import { labelFor } from "./sentiment";

export const LOCAL_SENTIMENT_MODEL =
  "Xenova/distilbert-base-uncased-finetuned-sst-2-english";

type Classifier = (
  text: string,
  options: { top_k: number }
) => Promise<unknown>;

let pipelinePromise: Promise<Classifier> | null = null;

async function createPipeline(): Promise<Classifier> {
  const { pipeline, env } = await import("@xenova/transformers");
  env.cacheDir = "./.cache";
  env.allowLocalModels = false;
  return (await pipeline("sentiment-analysis", LOCAL_SENTIMENT_MODEL, {
    quantized: true,
  })) as unknown as Classifier;
}

function load(): Promise<Classifier> {
  if (!pipelinePromise) {
    pipelinePromise = createPipeline();
    // Allow a retry after a failed load (e.g. first-use download issue).
    pipelinePromise.catch(() => {
      pipelinePromise = null;
    });
  }
  return pipelinePromise;
}

export async function analyzeCommentLocal(
  comment: string
): Promise<{ sentiment: number; label: SentimentLabel } | null> {
  try {
    const classifier = await load();
    const raw = await classifier(comment, { top_k: 2 });
    // Shape differs across versions: [{label,score}] or [[{...},{...}]].
    const rows = (Array.isArray(raw) && Array.isArray(raw[0])
      ? (raw[0] as unknown)
      : raw) as { label: string; score: number }[];

    const pos =
      rows.find((r) => r.label.toUpperCase() === "POSITIVE")?.score ??
      (rows[0]?.label.toUpperCase() === "POSITIVE"
        ? rows[0].score
        : 1 - (rows[0]?.score ?? 0.5));

    const sentiment = Math.round((2 * pos - 1) * 100) / 100;
    return { sentiment, label: labelFor(sentiment) };
  } catch (err) {
    console.warn(
      "local sentiment model unavailable, falling back to keywords:",
      err instanceof Error ? err.message : err
    );
    return null;
  }
}
