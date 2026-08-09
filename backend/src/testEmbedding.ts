import { generateEmbeddings } from "./services/embeddingService.js";

async function main() {
    const embeddings = await generateEmbeddings([
        "Artificial Intelligence",
        "Retrieval Augmented Generation",
        "Vector Databases"
    ]);

    console.log("Embeddings:", embeddings.length);

    console.log(
        "Embedding dimension:",
        embeddings[0].length
    );
}

main().catch(console.error);