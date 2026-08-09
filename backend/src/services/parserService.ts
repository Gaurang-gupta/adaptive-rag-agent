import fs from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

async function extractPdfText(filePath: string): Promise<string> {
    const data = await fs.readFile(filePath);

    const pdf = await getDocument({
        data: new Uint8Array(data)
    }).promise;

    const pages: string[] = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const page = await pdf.getPage(pageNumber);

        const content = await page.getTextContent();

        const text = content.items
            .map((item) => ("str" in item ? item.str : ""))
            .join(" ");

        pages.push(text);
    }

    return pages.join("\n\n");
}

export async function extractText(
    filePath: string,
    mimeType: string
): Promise<string> {
    switch (mimeType) {
        case "application/pdf":
            return extractPdfText(filePath);

        case "text/plain":
        case "text/markdown":
            return fs.readFile(filePath, "utf8");

        default:
            throw new Error(
                `Unsupported mime type: ${mimeType}`
            );
    }
}