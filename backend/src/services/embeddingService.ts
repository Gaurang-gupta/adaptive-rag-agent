import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";

const ai = new GoogleGenAI({
    apiKey: env.GEMINI_API_KEY
});

const MODEL = "gemini-embedding-001";
export async function generateEmbeddings(
    texts: string[]
): Promise<number[][]> {
    if (texts.length === 0) {
        return [];
    }

    const response = await ai.models.embedContent({
        model: MODEL,
        contents: texts
    });

    if (!response.embeddings) {
        throw new Error("Failed to generate embeddings.");
    }

    return response.embeddings.map((embedding) => {
        if (!embedding.values) {
            throw new Error("Embedding values missing.");
        }

        return embedding.values;
    });
}