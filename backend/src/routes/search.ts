import { FastifyInstance } from "fastify";
import { z } from "zod";
import { searchChunks } from "../services/retrievalService.js";

const schema = z.object({
    workspaceId: z.string().min(1),
    query: z.string().min(1),
    limit: z.number().int().positive().max(20).optional()
});

export async function searchRoutes(app: FastifyInstance) {
    app.post("/search", async (request, reply) => {
        const body = schema.parse(request.body);

        const chunks = await searchChunks(
            body.workspaceId,
            body.query,
            body.limit ?? 5
        );

        return reply.send({
            chunks
        });
    });
}