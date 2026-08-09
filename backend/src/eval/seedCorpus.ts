import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { prisma } from "../db/prisma.js";
import { splitIntoChunks } from "../services/chunkService.js";
import { indexDocument } from "../services/indexingService.js";
import { qdrant, COLLECTION_NAME, initializeCollection } from "../services/qdrantService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Deterministic workspace id so the eval corpus is stable and reproducible
// across runs, instead of a fresh cuid every time.
export const EVAL_WORKSPACE_ID = "eval-corpus-workspace";

const CORPUS_DIR = path.resolve(
    __dirname,
    "../../../test-data/documents"
);

export async function seedEvalCorpus(): Promise<void> {
    await initializeCollection();

    await prisma.workspace.upsert({
        where: { id: EVAL_WORKSPACE_ID },
        update: {},
        create: { id: EVAL_WORKSPACE_ID, name: "Evaluation Corpus" }
    });

    // Reseed from scratch every run so evaluation results are reproducible
    // regardless of prior runs or manual edits.
    const existingDocuments = await prisma.document.findMany({
        where: { workspaceId: EVAL_WORKSPACE_ID }
    });

    if (existingDocuments.length > 0) {
        await qdrant.delete(COLLECTION_NAME, {
            filter: {
                must: [{ key: "workspaceId", match: { value: EVAL_WORKSPACE_ID } }]
            }
        });

        await prisma.document.deleteMany({
            where: { workspaceId: EVAL_WORKSPACE_ID }
        });
    }

    const filenames = (await fs.readdir(CORPUS_DIR)).filter((name) =>
        name.endsWith(".md")
    );

    for (const filename of filenames) {
        const filePath = path.join(CORPUS_DIR, filename);
        const text = await fs.readFile(filePath, "utf8");

        const document = await prisma.document.create({
            data: {
                workspaceId: EVAL_WORKSPACE_ID,
                filename,
                originalName: filename,
                mimeType: "text/markdown"
            }
        });

        const chunks = splitIntoChunks(text);

        await prisma.chunk.createMany({
            data: chunks.map((chunk) => ({
                documentId: document.id,
                chunkIndex: chunk.index,
                content: chunk.content
            }))
        });

        await indexDocument(document.id);
    }

    console.log(
        `Seeded eval corpus: ${filenames.length} document(s) into workspace "${EVAL_WORKSPACE_ID}".`
    );
}

if (import.meta.url === `file://${process.argv[1]}`) {
    seedEvalCorpus()
        .then(() => process.exit(0))
        .catch((error) => {
            console.error(error);
            process.exit(1);
        });
}
