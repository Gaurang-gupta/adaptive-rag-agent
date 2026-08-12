import {AgentResponse, DocumentInfo} from "./types";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export async function fetchDocuments(
    workspaceId: string
): Promise<DocumentInfo[]> {
    const res = await fetch(
        `${BASE_URL}/documents?workspaceId=${encodeURIComponent(workspaceId)}`
    );

    if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
    }

    const data = await res.json();
    return data.documents;
}

export async function askQuestion(
  workspaceId: string,
  question: string
): Promise<AgentResponse> {
  const res = await fetch(`${BASE_URL}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workspaceId, question })
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }

  return res.json();
}

export async function uploadDocument(
  workspaceId: string,
  file: File
): Promise<{ document: { originalName: string }; chunkCount: number }> {
  const form = new FormData();
  form.append("file", file);

  const res = await fetch(`${BASE_URL}/upload`, {
    method: "POST",
    headers: { "x-workspace-id": workspaceId },
    body: form
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Upload failed (${res.status})`);
  }

  return res.json();
}
