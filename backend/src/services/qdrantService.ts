import { QdrantClient } from "@qdrant/js-client-rest";

export const COLLECTION_NAME = "document_chunks";

export const qdrant = new QdrantClient({
    url: "http://localhost:6333"
});

export async function initializeCollection() {
    const collections = await qdrant.getCollections();

    const exists = collections.collections.some(
        (collection) => collection.name === COLLECTION_NAME
    );

    if (exists) {
        return;
    }

    await qdrant.createCollection(COLLECTION_NAME, {
        vectors: {
            size: 3072,
            distance: "Cosine"
        }
    });

    console.log(
        `Created Qdrant collection: ${COLLECTION_NAME}`
    );
}