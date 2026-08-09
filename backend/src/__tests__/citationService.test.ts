import { describe, it, expect } from "vitest";
import { buildCitations } from "../services/citationService.js";
import { RetrievedChunk } from "../types/retrieval.js";

const chunks: RetrievedChunk[] = [
    {
        chunkId: "c1",
        documentId: "d1",
        chunkIndex: 0,
        content: "Qdrant was chosen because it supports payload filtering and runs easily in Docker."
    },
    {
        chunkId: "c2",
        documentId: "d1",
        chunkIndex: 1,
        content: "The retry loop is hard capped at two rewrite attempts to avoid unbounded loops."
    }
];

describe("buildCitations", () => {
    it("returns no citations for an abstention answer", () => {
        const { citations, citationCoverage } = buildCitations(
            "I don't have enough information in the provided documents.",
            chunks
        );
        expect(citations).toHaveLength(0);
        expect(citationCoverage).toBe(0);
    });

    it("returns no citations when no chunks were retrieved", () => {
        const { citations, citationCoverage } = buildCitations("Some answer.", []);
        expect(citations).toHaveLength(0);
        expect(citationCoverage).toBe(0);
    });

    it("maps a sentence to the most lexically similar chunk", () => {
        const { citations } = buildCitations(
            "Qdrant was chosen because it supports payload filtering.",
            chunks
        );
        expect(citations).toHaveLength(1);
        expect(citations[0].chunkId).toBe("c1");
    });

    it("every citation references a chunkId/documentId that exists in the retrieved set", () => {
        const answer =
            "Qdrant was chosen because it supports payload filtering and runs in Docker. " +
            "The retry loop is hard capped at two rewrite attempts.";
        const { citations } = buildCitations(answer, chunks);

        const validChunkIds = new Set(chunks.map((c) => c.chunkId));

        for (const citation of citations) {
            expect(validChunkIds.has(citation.chunkId)).toBe(true);
        }
    });

    it("marks a sentence with no lexical overlap as unsupported", () => {
        const { citations } = buildCitations(
            "Bananas are a good source of potassium.",
            chunks
        );
        expect(citations[0].supported).toBe(false);
    });

    it("computes citation coverage as the fraction of supported sentences", () => {
        const answer =
            "Qdrant was chosen because it supports payload filtering and runs in Docker. " +
            "Bananas are a good source of potassium.";
        const { citationCoverage } = buildCitations(answer, chunks);
        expect(citationCoverage).toBeGreaterThan(0);
        expect(citationCoverage).toBeLessThan(1);
    });
});
