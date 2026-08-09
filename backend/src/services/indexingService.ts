import { randomUUID } from "node:crypto";

import { prisma } from "../db/prisma.js";
import {
    COLLECTION_NAME,
    qdrant
} from "./qdrantService.js";
import { generateEmbeddings } from "./embeddingService.js";

export async function indexDocument(documentId: string) {
    const chunks = await prisma.chunk.findMany({
        where: {
            documentId
        },
        include: {
            document: true
        },
        orderBy: {
            chunkIndex: "asc"
        }
    });

    if (chunks.length === 0) {
        return;
    }

    const embeddings = await generateEmbeddings(
        chunks.map((chunk) => chunk.content)
    );

    const points = chunks.map((chunk, index) => {
        const vectorId = randomUUID();

        return {
            id: vectorId,
            vector: embeddings[index],
            payload: {
                workspaceId: chunk.document.workspaceId,
                documentId: chunk.documentId,
                chunkId: chunk.id,
                chunkIndex: chunk.chunkIndex,
                content: chunk.content
            }
        };
    });

    await qdrant.upsert(COLLECTION_NAME, {
        wait: true,
        points
    });

    await Promise.all(
        chunks.map((chunk, index) =>
            prisma.chunk.update({
                where: {
                    id: chunk.id
                },
                data: {
                    vectorId: points[index].id as string
                }
            })
        )
    );
}