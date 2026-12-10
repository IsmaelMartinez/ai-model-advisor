/**
 * The embedding model used for task classification, pinned to an exact commit.
 *
 * The weights are downloaded from the Hugging Face Hub at runtime (in the
 * browser) and at build time (scripts/precompute-embeddings.js). Without a
 * revision the Hub serves whatever is on the repo's main branch, so anyone who
 * can push to that third-party repo could change what every visitor loads.
 *
 * To update: pick the new commit from
 * https://huggingface.co/Xenova/all-MiniLM-L6-v2/commits/main, change the
 * revision here, and run `npm run precompute-embeddings` so the reference
 * embeddings match the new weights.
 */
export const EMBEDDING_MODEL = 'Xenova/all-MiniLM-L6-v2';
export const EMBEDDING_MODEL_REVISION = '751bff37182d3f1213fa05d7196b954e230abad9';
