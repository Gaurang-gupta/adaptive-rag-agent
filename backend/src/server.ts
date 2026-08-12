import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";

import { env } from "./config/env.js";
import { prisma } from "./db/prisma.js";
import { healthRoutes } from "./routes/health.js";
import { uploadRoutes } from "./routes/upload.js";
import { initializeCollection } from "./services/qdrantService.js";
import { searchRoutes } from "./routes/search.js";
import { chatRoutes } from "./routes/chat.js";
import { documentRoutes } from "./routes/documents.js";

const app = Fastify({
    logger: true
});

await app.register(cors);
await app.register(multipart, {
    limits: {
        fileSize: 20 * 1024 * 1024
    }
});
await app.register(healthRoutes);
await app.register(uploadRoutes);
await app.register(searchRoutes);
await app.register(chatRoutes);
await app.register(documentRoutes);

app.addHook("onClose", async () => {
    await prisma.$disconnect();
});

try {
    await initializeCollection();
    await app.listen({
        port: env.PORT,
        host: env.HOST
    });

    app.log.info(
        `Server running at http://${env.HOST}:${env.PORT}`
    );
} catch (error) {
    app.log.error(error);
    process.exit(1);
}