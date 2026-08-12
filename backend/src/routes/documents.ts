import { FastifyInstance } from "fastify";
import { z } from "zod";

import { prisma } from "../db/prisma.js";

const querySchema = z.object({
    workspaceId: z.string().min(1)
});

export async function documentRoutes(app: FastifyInstance) {
    app.get("/documents", async (request, reply) => {
        const parsed = querySchema.safeParse(request.query);

        if (!parsed.success) {
            return reply.status(400).send({
                error: "Missing or invalid workspaceId query param.",
                details: parsed.error.flatten()
            });
        }

        const documents = await prisma.document.findMany({
            where: { workspaceId: parsed.data.workspaceId },
            orderBy: { uploadedAt: "desc" },
            select: {
                id: true,
                originalName: true,
                mimeType: true,
                uploadedAt: true,
                _count: { select: { chunks: true } }
            }
        });

        return reply.send({
            documents: documents.map((doc: (typeof documents)[number]) => ({
                id: doc.id,
                originalName: doc.originalName,
                mimeType: doc.mimeType,
                uploadedAt: doc.uploadedAt,
                chunkCount: doc._count.chunks
            }))
        });
    });
}
