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

import { rewriteQuery } from "../services/queryRewriteService.js";
import { QueryClassification } from "../services/queryClassifier.js";
import { RetrievalAuditResult } from "../types/agent.js";

const queryAudit: QueryClassification = {
    category: "GOOD",
    reasons: [],
    metrics: {
        tokenCount: 5,
        characterCount: 30,
        averageTokenLength: 5,
        stopwordRatio: 0.2,
        hasQuestionWord: true,
        endsWithQuestionMark: true
    }
};

const retrievalAudit: RetrievalAuditResult = {
    verdict: "WEAK",
    reasons: ["Low relevance"],
    topScore: 0.001,
    averageScore: 0.001,
    chunkCount: 1
};

describe("rewriteQuery", () => {
    beforeEach(() => {
        generateContentMock.mockReset();
    });

    it("parses a valid, well-formed LLM JSON response", async () => {
        generateContentMock.mockResolvedValue({
            text: JSON.stringify({
                strategy: "broaden",
                reason: "Query was too narrow.",
                rewrittenQuery: "What database technologies does this project use?"
            })
        });

        const result = await rewriteQuery(
            "what db",
            "what db",
            queryAudit,
            retrievalAudit
        );

        expect(result.strategy).toBe("broaden");
        expect(result.rewrittenQuery).toBe(
            "What database technologies does this project use?"
        );
    });

    it("strips markdown fences before parsing", async () => {
        generateContentMock.mockResolvedValue({
            text: "```json\n" +
                JSON.stringify({
                    strategy: "clarify",
                    reason: "Ambiguous pronoun.",
                    rewrittenQuery: "What does the retry loop cap at?"
                }) +
                "\n```"
        });

        const result = await rewriteQuery("what about it", "what about it", queryAudit, retrievalAudit);
        expect(result.strategy).toBe("clarify");
    });

    it("falls back to a deterministic rewrite on malformed JSON", async () => {
        generateContentMock.mockResolvedValue({
            text: "this is not json at all"
        });

        const result = await rewriteQuery(
            "why that db and not something else",
            "why that db and not something else",
            queryAudit,
            retrievalAudit
        );

        expect(result.strategy).toBe("broaden");
        expect(result.rewrittenQuery.length).toBeGreaterThan(0);
    });

    it("falls back to a deterministic rewrite when the schema doesn't match", async () => {
        generateContentMock.mockResolvedValue({
            text: JSON.stringify({ strategy: "not-a-real-strategy", rewrittenQuery: 123 })
        });

        const result = await rewriteQuery("vague query", "vague query", queryAudit, retrievalAudit);
        expect(result.strategy).toBe("broaden");
        expect(result.reason).toContain("could not be parsed");
    });
});
