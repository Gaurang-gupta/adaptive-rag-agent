import path from "path";

import { FastifyInstance } from "fastify";

import { prisma } from "../db/prisma.js";
import { env } from "../config/env.js";
import { saveUploadedFile } from "../services/uploadService.js";
import { extractText } from "../services/parserService.js";
import { splitIntoChunks } from "../services/chunkService.js";
import { indexDocument } from "../services/indexingService.js";

const ALLOWED_TYPES = [
    "application/pdf",
    "text/plain",
    "text/markdown"
];

export async function uploadRoutes(app: FastifyInstance) {
    app.post("/upload", async (request, reply) => {
        const data = await request.file();
        if (!data) {
            return reply.status(400).send({
                error: "No file uploaded."
            });
        }
        if (!ALLOWED_TYPES.includes(data.mimetype)) {
            return reply.status(400).send({
                error: "Unsupported file type."
            });
        }
        const workspaceId = request.headers["x-workspace-id"];
        if (typeof workspaceId !== "string") {
            return reply.status(400).send({
                error: "Missing x-workspace-id header."
            });
        }
        const uploadDir = path.resolve(
            process.cwd(),
            env.UPLOAD_DIR
        );

        const result = await saveUploadedFile(
            data,
            uploadDir
        );

        const document =
            await prisma.document.create({
                data: {
                    workspaceId,
                    filename: result.storedFilename,
                    originalName: data.filename,
                    mimeType: data.mimetype
                }
            });

        const text = await extractText(
            result.destination,
            data.mimetype
        );

        const chunks = splitIntoChunks(text);

        await prisma.chunk.createMany({
            data: chunks.map((chunk) => ({
                documentId: document.id,
                chunkIndex: chunk.index,
                content: chunk.content
            }))
        });

        await indexDocument(document.id);
        return {
            document,
            chunkCount: chunks.length,
            "indexed": true,
        };
    });
}