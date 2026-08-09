import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { MultipartFile } from "@fastify/multipart";

export async function saveUploadedFile(
    file: MultipartFile,
    uploadDir: string
) {
    await fs.promises.mkdir(uploadDir, {
        recursive: true
    });
    const extension = path.extname(file.filename);
    const storedFilename = `${randomUUID()}${extension}`;
    const destination = path.join(uploadDir, storedFilename);
    await fs.promises.writeFile(
        destination,
        await file.toBuffer()
    );
    return {
        storedFilename,
        destination
    };
}