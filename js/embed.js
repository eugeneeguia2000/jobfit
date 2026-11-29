// Optional semantic embeddings with Transformers.js, running in the browser (WASM).
// Only the library and the public model weights are downloaded; resume and job text
// never leave the page. If anything fails, the app falls back to rule-only matching.

export const CONFIG = {
  libraryUrl: 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1',
  model: 'Xenova/all-MiniLM-L6-v2', // ~23 MB quantized, 384-dim sentence embeddings
  // To self-host the model, copy its files to /jobfit/models/Xenova/all-MiniLM-L6-v2/
  // and set localModelPath: './models/' (see README).
  localModelPath: null,
};

let embedderPromise = null;

export function loadEmbedder(onProgress) {
  if (!embedderPromise) {
    embedderPromise = (async () => {
      const { pipeline, env } = await import(/* webpackIgnore: true */ CONFIG.libraryUrl);
      if (CONFIG.localModelPath) {
        env.allowRemoteModels = false;
        env.allowLocalModels = true;
        env.localModelPath = CONFIG.localModelPath;
      } else {
        env.allowLocalModels = false;
      }
      const extractor = await pipeline('feature-extraction', CONFIG.model, {
        dtype: 'q8',
        progress_callback: onProgress,
      });
      return async function embed(texts) {
        const out = [];
        for (let i = 0; i < texts.length; i += 32) {
          const batch = texts.slice(i, i + 32).map((t) => t.slice(0, 512));
          const tensor = await extractor(batch, { pooling: 'mean', normalize: true });
          out.push(...tensor.tolist());
        }
        return out;
      };
    })();
    embedderPromise.catch(() => { embedderPromise = null; });
  }
  return embedderPromise;
}
