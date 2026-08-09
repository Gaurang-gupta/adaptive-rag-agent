CREATE INDEX chunk_content_search_idx
    ON "Chunk"
    USING GIN (
    to_tsvector('english', content)
    );