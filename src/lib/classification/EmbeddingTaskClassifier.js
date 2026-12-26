/**
 * Embedding-based task classifier: MiniLM sentence embeddings (~23 MB) and a
 * similarity-weighted vote of the closest reference examples.
 * Leave-one-out accuracy on those examples: 95.3% category, 74.7% subcategory
 * (a floor is enforced by tests/classification.test.js).
 *
 * Import this module dynamically: it pulls in transformers.js and ONNX Runtime.
 */

import { pipeline, env } from '@huggingface/transformers';
import { EMBEDDING_MODEL, EMBEDDING_MODEL_REVISION } from './embeddingModel.js';
import referenceData from '../data/reference-embeddings.json';
// Bundled ONNX Runtime files so the strict CSP does not need to allow a CDN.
import ortWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url';
import ortMjsUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url';

if (typeof window !== 'undefined') {
  env.allowLocalModels = false;
  env.useBrowserCache = true;
  // Serve ORT from our own origin instead of cdn.jsdelivr.net. Skip the blob-URL
  // wasm cache, which would need `blob:` in script-src.
  env.backends.onnx.wasm.wasmPaths = { mjs: ortMjsUrl, wasm: ortWasmUrl };
  env.useWasmCache = false;
}

// Embeddings are normalized, so the dot product is the cosine similarity
const similarityOf = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);

export class EmbeddingTaskClassifier {
  /**
   * @param {{onProgress?: (event: {status: string, progress?: number}) => void}} options
   */
  constructor({ onProgress = () => {} } = {}) {
    this.onProgress = onProgress;
    this.embedder = null;
    this.references = referenceData.embeddings;
  }

  /** Download and start the embedding model. Never throws. */
  async initialize() {
    try {
      this.onProgress({ status: 'loading' });
      this.embedder = await pipeline('feature-extraction', EMBEDDING_MODEL, {
        revision: EMBEDDING_MODEL_REVISION,
        quantized: true,
        progress_callback: ({ status, progress }) => {
          // transformers.js reports the combined progress of all files as 'progress_total'
          if (status === 'progress_total') {
            this.onProgress({ status: 'downloading', progress: Math.round(progress) });
          }
        }
      });
      this.onProgress({ status: 'ready' });
      return { success: true };
    } catch (error) {
      console.error('Failed to initialize embedding classifier:', error);
      this.onProgress({ status: 'error' });
      return { success: false, error: error.message };
    }
  }

  /**
   * Same result shape as BrowserTaskClassifier.classify
   * @param {string} taskDescription
   * @param {{topK?: number}} options - How many of the closest examples vote
   */
  async classify(taskDescription, { topK = 5 } = {}) {
    if (!this.embedder) throw new Error('Classifier is not initialized');

    const output = await this.embedder(taskDescription, { pooling: 'mean', normalize: true });
    const input = Array.from(output.data);

    const closest = this.references
      .map(reference => ({ ...reference, similarity: similarityOf(input, reference.embedding) }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, topK);

    const total = closest.reduce((sum, match) => sum + match.similarity, 0);
    const predictions = this.vote(closest, m => m.category, m => ({ category: m.category, label: m.label }))
      .map(p => ({ ...p, score: total > 0 ? p.score / total : 0 }))
      .slice(0, 3);

    const winner = predictions[0]?.category;
    return {
      predictions,
      subcategoryPredictions: this.vote(
        closest.filter(m => m.category === winner),
        m => m.subcategory,
        m => ({ category: m.category, subcategory: m.subcategory })
      ).slice(0, 2),
      method: 'embedding_similarity',
      confidence: predictions[0]?.score ?? 0
    };
  }

  /** Sum the similarity of the matches sharing a key, highest first */
  vote(matches, keyOf, describe) {
    const votes = new Map();
    for (const match of matches) {
      const entry = votes.get(keyOf(match)) ?? { ...describe(match), score: 0 };
      entry.score += match.similarity;
      votes.set(keyOf(match), entry);
    }
    return [...votes.values()].sort((a, b) => b.score - a.score);
  }
}
