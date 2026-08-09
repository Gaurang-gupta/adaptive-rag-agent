import { describe, it, expect } from "vitest";
import { classifyQuery } from "../services/queryClassifier.js";

describe("classifyQuery", () => {
    it("classifies a well-formed question as GOOD", () => {
        const result = classifyQuery("What vector database does this project use and why?");
        expect(result.category).toBe("GOOD");
    });

    it("classifies a very short query as TOO_SHORT", () => {
        const result = classifyQuery("db?");
        expect(result.category).toBe("TOO_SHORT");
    });

    it("classifies a low-information filler query as LOW_INFORMATION", () => {
        const result = classifyQuery("tell me");
        expect(result.category).toBe("LOW_INFORMATION");
    });

    it("classifies a short non-question phrase as TOO_BROAD or TOO_SHORT", () => {
        const result = classifyQuery("the retry loop");
        expect(["TOO_BROAD", "TOO_SHORT"]).toContain(result.category);
    });

    it("always returns metrics with correct token count", () => {
        const result = classifyQuery("one two three four five");
        expect(result.metrics.tokenCount).toBe(5);
    });
});
