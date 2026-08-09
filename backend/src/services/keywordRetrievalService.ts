import {prisma} from "../db/prisma.js";
import { RetrievedChunk } from "../types/retrieval.js";
export async function keywordSearch(
    workspaceId: string,
    query: string,
    limit = 10
): Promise<RetrievedChunk[]> {
    return await prisma.$queryRaw<
        RetrievedChunk[]
    >`
    SELECT
        c.id AS "chunkId",
        c."documentId",
        c."chunkIndex",
        c.content
    FROM "Chunk" c
    JOIN "Document" d
        ON d.id = c."documentId"
    WHERE
        d."workspaceId" = ${workspaceId}
    AND
        to_tsvector('english', c.content)
        @@ websearch_to_tsquery('english', ${query})
    ORDER BY
        ts_rank(
            to_tsvector('english', c.content),
            websearch_to_tsquery('english', ${query})
        ) DESC
    LIMIT ${limit};
    `;
}