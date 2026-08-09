import { describe, it, expect } from "vitest";
import { splitIntoChunks } from "../services/chunkService.js";

describe("splitIntoChunks", () => {
    it("returns a single chunk for short text", () => {
        const chunks = splitIntoChunks("This is a short piece of text.");
        expect(chunks).toHaveLength(1);
        expect(chunks[0].index).toBe(0);
        expect(chunks[0].content).toBe("This is a short piece of text.");
    });

    it("splits long text into multiple overlapping chunks", () => {
        const paragraph = "word ".repeat(500); // ~2500 chars
        const chunks = splitIntoChunks(paragraph);

        expect(chunks.length).toBeGreaterThan(1);
        chunks.forEach((chunk, i) => {
            expect(chunk.index).toBe(i);
            expect(chunk.content.length).toBeGreaterThan(0);
        });
    });

    it("normalizes whitespace and line endings", () => {
        const messy = "Hello\r\n\r\nworld\t\tthere   friend";
        const chunks = splitIntoChunks(messy);
        expect(chunks[0].content).not.toMatch(/\r/);
        expect(chunks[0].content).not.toMatch(/\t/);
    });

    it("returns no chunks for empty text", () => {
        const chunks = splitIntoChunks("   ");
        expect(chunks).toHaveLength(0);
    });

    it("produces consecutive chunks that overlap in content for long text", () => {
        const text = Array.from({ length: 300 }, (_, i) => `sentence-${i}.`).join(" ");
        const chunks = splitIntoChunks(text);

        expect(chunks.length).toBeGreaterThan(1);

        // Overlap: the tail of chunk N should share some content with the head of chunk N+1
        const tailOfFirst = chunks[0].content.slice(-50);
        const headOfSecond = chunks[1].content.slice(0, 200);
        const tailWords = tailOfFirst.split(" ").filter((w) => w.length > 3);
        const anyOverlap = tailWords.some((w) => headOfSecond.includes(w));
        expect(anyOverlap).toBe(true);
    });
});
