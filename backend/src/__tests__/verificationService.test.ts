import { describe, it, expect, vi, beforeEach } from "vitest";

const generateContentMock = vi.hoisted(() => vi.fn());

vi.mock("@google/genai", () => ({
    GoogleGenAI: class {
        models = { generateContent: generateContentMock };
    }
}));

vi.mock("../config/env.js", () => ({
    env: { GEMINI_API_KEY: "test-key" }
}));

import { verifyAnswer } from "../services/verificationService.js";
import { RetrievedChunk } from "../types/retrieval.js";

const chunks: RetrievedChunk[] = [
    { chunkId: "c1", documentId: "d1", chunkIndex: 0, content: "Qdrant is the chosen vector database." }
];

describe("verifyAnswer", () => {
    beforeEach(() => {
        generateContentMock.mockReset();
    });

    it("passes automatically when there are no retrieved chunks", async () => {
        const result = await verifyAnswer("Some answer.", []);
        expect(result.passed).toBe(true);
        expect(generateContentMock).not.toHaveBeenCalled();
    });

    it("passes automatically on an abstention answer without calling the LLM", async () => {
        const result = await verifyAnswer(
            "I don't have enough information in the provided documents.",
            chunks
        );
        expect(result.passed).toBe(true);
        expect(generateContentMock).not.toHaveBeenCalled();
    });

    it("flags unsupported claims returned by the verifier", async () => {
        generateContentMock.mockResolvedValue({
            text: JSON.stringify({
                flaggedClaims: ["The system uses FAISS, not Qdrant."],
                checkedClaims: 2
            })
        });

        const result = await verifyAnswer("Qdrant is used, and also FAISS.", chunks);
        expect(result.passed).toBe(false);
        expect(result.flaggedClaims).toHaveLength(1);
        expect(result.checkedClaims).toBe(2);
    });

    it("passes when the verifier finds no unsupported claims", async () => {
        generateContentMock.mockResolvedValue({
            text: JSON.stringify({ flaggedClaims: [], checkedClaims: 1 })
        });

        const result = await verifyAnswer("Qdrant is the chosen vector database.", chunks);
        expect(result.passed).toBe(true);
    });

    it("fails safe (passes, flags nothing) on malformed verifier output", async () => {
        generateContentMock.mockResolvedValue({ text: "not json" });

        const result = await verifyAnswer("Some answer.", chunks);
        expect(result.passed).toBe(true);
        expect(result.flaggedClaims).toHaveLength(0);
        expect(result.checkedClaims).toBe(0);
    });
});
