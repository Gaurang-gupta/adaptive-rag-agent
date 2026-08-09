import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";

import { prisma } from "../db/prisma.js";
import { initializeCollection, qdrant, COLLECTION_NAME } from "../services/qdrantService.js";
import { splitIntoChunks } from "../services/chunkService.js";
import { indexDocument } from "../services/indexingService.js";
import { searchChunks } from "../services/retrievalService.js";
import { runAgent } from "../services/agentService.js";

// Requires: docker compose up -d (Postgres + Qdrant), and a valid GEMINI_API_KEY
// in the environment. Run with: pnpm test:integration
// This is intentionally excluded from the default `pnpm test` run.

describe("live ingestion + retrieval + agent flow", () => {
    const workspaceA = `test-ws-a-${randomUUID()}`;
    const workspaceB = `test-ws-b-${randomUUID()}`;

    beforeAll(async () => {
        await initializeCollection();

        await prisma.workspace.create({ data: { id: workspaceA, name: "Test A" } });
        await prisma.workspace.create({ data: { id: workspaceB, name: "Test B" } });

        await ingest(
            workspaceA,
            "The adaptive agent caps retries at two rewrite attempts before abstaining."
        );
        await ingest(
            workspaceB,
            "Bananas are an excellent source of potassium and dietary fiber."
        );
    }, 60000);

    afterAll(async () => {
        for (const workspaceId of [workspaceA, workspaceB]) {
            await qdrant.delete(COLLECTION_NAME, {
                filter: { must: [{ key: "workspaceId", match: { value: workspaceId } }] }
            });
            await prisma.document.deleteMany({ where: { workspaceId } });
            await prisma.workspace.delete({ where: { id: workspaceId } });
        }
        await prisma.$disconnect();
    });

    async function ingest(workspaceId: string, text: string) {
        const document = await prisma.document.create({
            data: {
                workspaceId,
                filename: "test.txt",
                originalName: "test.txt",
                mimeType: "text/plain"
            }
        });

        const chunks = splitIntoChunks(text);
        await prisma.chunk.createMany({
            data: chunks.map((c) => ({
                documentId: document.id,
                chunkIndex: c.index,
                content: c.content
            }))
        });

        await indexDocument(document.id);
    }

    it("retrieves relevant chunks for a workspace using the real hybrid pipeline", async () => {
        const results = await searchChunks(workspaceA, "How many retries does the agent allow?");
        expect(results.length).toBeGreaterThan(0);
        expect(results[0].content).toContain("retries");
    });

    it("never returns chunks from another workspace (workspace isolation)", async () => {
        const results = await searchChunks(workspaceA, "potassium bananas fiber");
        const fromWrongWorkspace = results.some((r) =>
            r.content.includes("Bananas")
        );
        expect(fromWrongWorkspace).toBe(false);
    });

    it("runs the full agent loop end-to-end and returns a cited answer", async () => {
        const result = await runAgent({
            workspaceId: workspaceA,
            question: "How many rewrite attempts does the adaptive agent allow?"
        });

        expect(result.auditTrail.finalDecision).toBe("ANSWERED");
        expect(result.citations.length).toBeGreaterThan(0);
    }, 30000);

    it("abstains on a question the workspace's corpus cannot answer", async () => {
        const result = await runAgent({
            workspaceId: workspaceA,
            question: "What is the capital city of a fictional planet named Zorbulon-9?"
        });

        expect(result.auditTrail.finalDecision).toBe("ABSTAINED");
    }, 30000);
});
