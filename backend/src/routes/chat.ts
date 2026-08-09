import { FastifyInstance } from "fastify";
import { z } from "zod";

import { chat } from "../services/chatService.js";

const schema = z.object({
    workspaceId: z.string().min(1),
    question: z.string().min(1),
    limit: z.number().int().positive().max(10).optional()
});

export async function chatRoutes(app: FastifyInstance) {
    app.post("/chat", async (request, reply) => {
        const parsed = schema.safeParse(request.body);

        if (!parsed.success) {
            return reply.status(400).send({
                error: "Invalid request body.",
                details: parsed.error.flatten()
            });
        }

        try {
            return await chat({
                workspaceId: parsed.data.workspaceId,
                question: parsed.data.question,
                limit: parsed.data.limit
            });
        } catch (error) {
            request.log.error(error);
            return reply.status(500).send({
                error: "Failed to process chat request."
            });
        }
    });
}
