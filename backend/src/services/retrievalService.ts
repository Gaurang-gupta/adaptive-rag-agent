import { generateEmbeddings } from "./embeddingService.js";
import {
    COLLECTION_NAME,
    qdrant
} from "./qdrantService.js";
import {keywordSearch} from "./keywordRetrievalService.js";
import {reciprocalRankFusion} from "./rrfService.js";

import { RetrievedChunk } from "../types/retrieval.js";

export async function searchChunks(
    workspaceId: string,
    query: string,
    limit = 5
): Promise<RetrievedChunk[]> {
    const [embedding] = await generateEmbeddings([query]);

    const vectorResults = await qdrant.query(COLLECTION_NAME, {
        query: embedding,
        limit,
        filter: {
            must: [
                {
                    key: "workspaceId",
                    match: {
                        value: workspaceId
                    }
                }
            ]
        },
        with_payload: true
    });

    const vectorChunks: RetrievedChunk[] = vectorResults.points.map((point) => ({
        score: point.score ?? 0,
        documentId: point.payload?.documentId as string,
        chunkId: point.payload?.chunkId as string,
        chunkIndex: point.payload?.chunkIndex as number,
        content: point.payload?.content as string
    }));

    const keywordChunks = await keywordSearch(
        workspaceId,
        query,
        limit
    );

    const fused = reciprocalRankFusion(
        vectorChunks,
        keywordChunks
    );

    return fused.slice(0, limit);
}