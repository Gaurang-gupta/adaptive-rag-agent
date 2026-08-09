import { RetrievedChunk } from "../types/retrieval.js";

export function reciprocalRankFusion(
    vectorResults: RetrievedChunk[],
    keywordResults: RetrievedChunk[],
    k = 60
): RetrievedChunk[] {
    const scores = new Map<string, number>();
    const chunks = new Map<string, RetrievedChunk>();

    vectorResults.forEach((chunk, rank) => {
        chunks.set(chunk.chunkId, chunk);

        scores.set(
            chunk.chunkId,
            (scores.get(chunk.chunkId) ?? 0) +
            1 / (k + rank + 1)
        );
    });

    keywordResults.forEach((chunk, rank) => {
        chunks.set(chunk.chunkId, chunk);

        scores.set(
            chunk.chunkId,
            (scores.get(chunk.chunkId) ?? 0) +
            1 / (k + rank + 1)
        );
    });

    return [...chunks.values()].sort(
        (a, b) =>
            (scores.get(b.chunkId) ?? 0) -
            (scores.get(a.chunkId) ?? 0)
    );
}