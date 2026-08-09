import { describe, it, expect } from "vitest";
import { auditRetrieval } from "../services/retrievalAuditorService.js";
import { RetrievedChunk } from "../types/retrieval.js";

function chunk(chunkId: string, documentId: string, score: number): RetrievedChunk {
    return { chunkId, documentId, chunkIndex: 0, content: "some content here", score };
}

describe("auditRetrieval", () => {
    it("judges empty retrieval as WEAK", () => {
        const result = auditRetrieval([]);
        expect(result.verdict).toBe("WEAK");
        expect(result.chunkCount).toBe(0);
    });

    it("judges strong multi-document retrieval as SUFFICIENT", () => {
        const chunks = [
            chunk("1", "docA", 0.03),
            chunk("2", "docB", 0.025),
            chunk("3", "docA", 0.02)
        ];
        const result = auditRetrieval(chunks);
        expect(result.verdict).toBe("SUFFICIENT");
    });

    it("judges low-score retrieval as WEAK", () => {
        const chunks = [
            chunk("1", "docA", 0.001),
            chunk("2", "docB", 0.0008)
        ];
        const result = auditRetrieval(chunks);
        expect(result.verdict).toBe("WEAK");
        expect(result.reasons.length).toBeGreaterThan(0);
    });

    it("judges single-chunk-from-one-source retrieval as WEAK", () => {
        const chunks = [chunk("1", "docA", 0.05)];
        const result = auditRetrieval(chunks);
        expect(result.verdict).toBe("WEAK");
    });

    it("reports top and average scores correctly", () => {
        const chunks = [chunk("1", "docA", 0.03), chunk("2", "docB", 0.01)];
        const result = auditRetrieval(chunks);
        expect(result.topScore).toBe(0.03);
        expect(result.averageScore).toBeCloseTo(0.02);
    });
});
