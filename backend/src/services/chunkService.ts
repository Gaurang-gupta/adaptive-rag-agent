export interface Chunk {
    index: number;
    content: string;
}

const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 200;

export function splitIntoChunks(text: string): Chunk[] {
    const normalized = text
        .replace(/\r\n/g, "\n")
        .replace(/\t/g, " ")
        .replace(/[ ]+/g, " ")
        .trim();

    const chunks: Chunk[] = [];

    let start = 0;
    let index = 0;

    while (start < normalized.length) {
        let end = Math.min(
            start + CHUNK_SIZE,
            normalized.length
        );

        if (end < normalized.length) {
            const lastSpace = normalized.lastIndexOf(
                " ",
                end
            );

            if (lastSpace > start + 200) end = lastSpace;
        }

        chunks.push({
            index,
            content: normalized
                .slice(start, end)
                .trim()
        });

        index++;
        start = end - CHUNK_OVERLAP;

        if (start < 0) start = 0;
        if (end === normalized.length) break;
    }
    return chunks;
}