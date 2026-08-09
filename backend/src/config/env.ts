import dotenv from "dotenv";

dotenv.config();

export const env = {
    PORT: Number(process.env.PORT ?? 3001),
    HOST: process.env.HOST ?? "0.0.0.0",
    DATABASE_URL: process.env.DATABASE_URL!,
    UPLOAD_DIR: process.env.UPLOAD_DIR ?? "../uploads",
    GEMINI_API_KEY: process.env.GEMINI_API_KEY!
};