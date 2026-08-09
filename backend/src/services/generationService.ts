import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";
import { RetrievedChunk } from "../types/retrieval.js";

const ai = new GoogleGenAI({
    apiKey: env.GEMINI_API_KEY
});

const MODEL = "gemini-2.5-flash";

function buildContext(chunks: RetrievedChunk[]): string {
    return chunks
        .map(
            (chunk, index) =>
                `[Chunk ${index + 1}]\n${chunk.content}`
        )
        .join("\n\n");
}

export async function generateAnswer(
    question: string,
    chunks: RetrievedChunk[]
): Promise<string> {
    const context = buildContext(chunks);

    const prompt = `
        You are a helpful RAG assistant.
        Answer ONLY using the provided context.
        If the answer cannot be found in the context, reply exactly:
        "I don't have enough information in the provided documents."
        Context:
        ${context}
        Question:
        ${question}
        Answer:
    `;

    const response = await ai.models.generateContent({
        model: MODEL,
        contents: prompt
    });

    return response.text ?? "";
}