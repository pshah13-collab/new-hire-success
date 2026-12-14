// Downloads the local sentiment model into ./.cache so the runtime never
// needs network access (AI_PROVIDER=local). Runs during the Docker build
// and can be run manually: node scripts/preload-local-model.mjs
import { pipeline, env } from "@xenova/transformers";

env.cacheDir = "./.cache";
env.allowLocalModels = false;

await pipeline(
  "sentiment-analysis",
  "Xenova/distilbert-base-uncased-finetuned-sst-2-english",
  { quantized: true }
);
console.log("local sentiment model cached in ./.cache");
