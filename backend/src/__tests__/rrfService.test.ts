import { describe, it, expect } from "vitest";
import { reciprocalRankFusion } from "../services/rrfService.js";
import { RetrievedChunk } from "../types/retrieval.js";

function chunk(chunkId: string, documentId = "doc1"): RetrievedChunk {
    return { chunkId, documentId, chunkIndex: 0, content: `content-${chunkId}` };
}

describe("reciprocalRankFusion", () => {
    it("ranks a chunk appearing at rank 1 in both lists highest", () => {
        const vector = [chunk("a"), chunk("b"), chunk("c")];
        const keyword = [chunk("a"), chunk("c"), chunk("b")];

        const fused = reciprocalRankFusion(vector, keyword);

        expect(fused[0].chunkId).toBe("a");
    });

    it("rewards a chunk that appears in both lists over one that appears in only one", () => {
        const vector = [chunk("x"), chunk("y")];
        const keyword = [chunk("z"), chunk("x")];

        const fused = reciprocalRankFusion(vector, keyword);
        const fusedIds = fused.map((c) => c.chunkId);

        // "x" appears in both lists, "y" and "z" appear in only one each
        expect(fusedIds.indexOf("x")).toBeLessThan(fusedIds.indexOf("y"));
        expect(fusedIds.indexOf("x")).toBeLessThan(fusedIds.indexOf("z"));
    });

    it("deduplicates chunks that appear in both input lists", () => {
        const vector = [chunk("a"), chunk("b")];
        const keyword = [chunk("a"), chunk("c")];

        const fused = reciprocalRankFusion(vector, keyword);
        const ids = fused.map((c) => c.chunkId);

        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).toContain("a");
        expect(ids).toContain("b");
        expect(ids).toContain("c");
    });

    it("handles empty lists gracefully", () => {
        expect(reciprocalRankFusion([], [])).toEqual([]);
        expect(reciprocalRankFusion([chunk("a")], [])).toHaveLength(1);
    });
});
