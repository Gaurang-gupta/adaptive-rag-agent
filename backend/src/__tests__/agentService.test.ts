import { describe, it, expect, vi, beforeEach } from "vitest";
import { RetrievedChunk } from "../types/retrieval.js";

const searchChunksMock = vi.hoisted(() => vi.fn());
const generateAnswerMock = vi.hoisted(() => vi.fn());
const rewriteQueryMock = vi.hoisted(() => vi.fn());
const verifyAnswerMock = vi.hoisted(() => vi.fn());

vi.mock("../services/retrievalService.js", () => ({
    searchChunks: searchChunksMock
}));
vi.mock("../services/generationService.js", () => ({
    generateAnswer: generateAnswerMock
}));
vi.mock("../services/queryRewriteService.js", () => ({
    rewriteQuery: rewriteQueryMock
}));
vi.mock("../services/verificationService.js", () => ({
    verifyAnswer: verifyAnswerMock
}));

import { runAgent } from "../services/agentService.js";

function strongChunks(workspaceId: string, count = 3): RetrievedChunk[] {
    return Array.from({ length: count }, (_, i) => ({
        chunkId: `chunk-${workspaceId}-${i}`,
        documentId: `doc-${i % 2}`, // spread across 2 documents
        chunkIndex: i,
        content: "Qdrant was chosen because it supports payload filtering and workspace isolation.",
        score: 0.03
    }));
}

const WEAK: RetrievedChunk[] = [];

describe("runAgent", () => {
    beforeEach(() => {
        searchChunksMock.mockReset();
        generateAnswerMock.mockReset();
        rewriteQueryMock.mockReset();
        verifyAnswerMock.mockReset();

        generateAnswerMock.mockResolvedValue(
            "Qdrant was chosen because it supports payload filtering."
        );
        verifyAnswerMock.mockResolvedValue({
            passed: true,
            flaggedClaims: [],
            checkedClaims: 1
        });
    });

    it("answers successfully on the first attempt when retrieval is sufficient", async () => {
        searchChunksMock.mockResolvedValue(strongChunks("ws1"));

        const result = await runAgent({ workspaceId: "ws1", question: "What db is used?" });

        expect(result.auditTrail.finalDecision).toBe("ANSWERED");
        expect(result.auditTrail.attempts).toHaveLength(1);
        expect(result.auditTrail.retryCount).toBe(0);
        expect(rewriteQueryMock).not.toHaveBeenCalled();
        expect(searchChunksMock).toHaveBeenCalledTimes(1);
    });

    it("succeeds after one rewrite when the first attempt is weak and the second is strong", async () => {
        searchChunksMock
            .mockResolvedValueOnce(WEAK)
            .mockResolvedValueOnce(strongChunks("ws1"));

        rewriteQueryMock.mockResolvedValue({
            strategy: "broaden",
            reason: "Too narrow",
            rewrittenQuery: "broader query"
        });

        const result = await runAgent({ workspaceId: "ws1", question: "vague query" });

        expect(result.auditTrail.finalDecision).toBe("ANSWERED");
        expect(result.auditTrail.attempts).toHaveLength(2);
        expect(result.auditTrail.retryCount).toBe(1);
        expect(rewriteQueryMock).toHaveBeenCalledTimes(1);
        expect(searchChunksMock).toHaveBeenCalledTimes(2);
    });

    it("abstains after exhausting retries when retrieval stays weak", async () => {
        searchChunksMock.mockResolvedValue(WEAK);
        rewriteQueryMock.mockResolvedValue({
            strategy: "decompose",
            reason: "still weak",
            rewrittenQuery: "another rephrasing"
        });

        const result = await runAgent({ workspaceId: "ws1", question: "totally unknown topic" });

        expect(result.auditTrail.finalDecision).toBe("ABSTAINED");
        expect(result.answer.toLowerCase()).toContain("don't have enough information");
        expect(generateAnswerMock).not.toHaveBeenCalled();
    });

    it("never exceeds the hard retry cap of 2 rewrite attempts (3 total attempts)", async () => {
        searchChunksMock.mockResolvedValue(WEAK);
        rewriteQueryMock.mockResolvedValue({
            strategy: "clarify",
            reason: "still weak",
            rewrittenQuery: "yet another rephrasing"
        });

        const result = await runAgent({ workspaceId: "ws1", question: "unknown" });

        expect(result.auditTrail.attempts).toHaveLength(3); // initial + 2 retries
        expect(result.auditTrail.retryCount).toBe(2);
        expect(searchChunksMock).toHaveBeenCalledTimes(3);
        expect(rewriteQueryMock).toHaveBeenCalledTimes(2); // no rewrite attempted after final failed attempt
    });

    it("always calls retrieval with the workspaceId it was given (workspace isolation passthrough)", async () => {
        searchChunksMock.mockResolvedValue(strongChunks("ws-alpha"));

        await runAgent({ workspaceId: "ws-alpha", question: "What db is used?" });

        expect(searchChunksMock).toHaveBeenCalledWith(
            "ws-alpha",
            expect.any(String),
            expect.any(Number)
        );
    });

    it("produces citations that reference only chunks that were actually retrieved", async () => {
        const chunks = strongChunks("ws1");
        searchChunksMock.mockResolvedValue(chunks);
        generateAnswerMock.mockResolvedValue(
            "Qdrant was chosen because it supports payload filtering and workspace isolation."
        );

        const result = await runAgent({ workspaceId: "ws1", question: "What db is used?" });

        const validChunkIds = new Set(chunks.map((c) => c.chunkId));
        for (const citation of result.citations) {
            expect(validChunkIds.has(citation.chunkId)).toBe(true);
        }
    });

    it("surfaces verification failures in the response and lowers confidence", async () => {
        searchChunksMock.mockResolvedValue(strongChunks("ws1"));
        verifyAnswerMock.mockResolvedValue({
            passed: false,
            flaggedClaims: ["Unsupported claim about pricing."],
            checkedClaims: 2
        });

        const result = await runAgent({ workspaceId: "ws1", question: "What db is used?" });

        expect(result.verification.passed).toBe(false);
        expect(result.verification.flaggedClaims).toHaveLength(1);
        expect(result.confidence).toBeLessThan(0.9);
    });
});
