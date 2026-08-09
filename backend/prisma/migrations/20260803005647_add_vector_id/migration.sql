/*
  Warnings:

  - A unique constraint covering the columns `[vectorId]` on the table `Chunk` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "public"."Chunk" ADD COLUMN     "vectorId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Chunk_vectorId_key" ON "public"."Chunk"("vectorId");
