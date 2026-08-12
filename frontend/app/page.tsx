"use client";

import { useEffect, useState } from "react";
import { askQuestion, fetchDocuments, uploadDocument } from "@/lib/api";
import { ChatTurn, DocumentInfo } from "@/lib/types";
import AnswerPanel from "@/components/AnswerPanel";
import AuditTrail from "@/components/AuditTrail";
import DocumentList from "@/components/DocumentList";

export default function Home() {
    const [workspaceId, setWorkspaceId] = useState("");
    const [question, setQuestion] = useState("");
    const [turns, setTurns] = useState<ChatTurn[]>([]);
    const [selectedTurn, setSelectedTurn] = useState<string | null>(null);
    const [uploadStatus, setUploadStatus] = useState<string | null>(null);
    const [documents, setDocuments] = useState<DocumentInfo[]>([]);

    const activeTurn = turns.find((t) => t.id === selectedTurn) ?? turns[turns.length - 1];

    useEffect(() => {
        if (!workspaceId.trim()) {
            setDocuments([]);
            return;
        }
        const id = workspaceId.trim();
        fetchDocuments(id)
            .then(setDocuments)
            .catch(() => setDocuments([]));
    }, [workspaceId]);

    async function handleAsk(e: React.FormEvent) {
        e.preventDefault();
        if (!workspaceId.trim() || !question.trim()) return;

        const id = crypto.randomUUID();
        const q = question.trim();
        setTurns((prev) => [...prev, { id, question: q, loading: true }]);
        setSelectedTurn(id);
        setQuestion("");

        try {
            const response = await askQuestion(workspaceId.trim(), q);
            setTurns((prev) => prev.map((t) => (t.id === id ? { ...t, response, loading: false } : t)));
        } catch (err) {
            setTurns((prev) =>
                prev.map((t) =>
                    t.id === id ? { ...t, loading: false, error: err instanceof Error ? err.message : "Request failed" } : t
                )
            );
        }
    }

    async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        const id = workspaceId.trim();
        if (!file || !id) return;

        const alreadyIndexed = documents.some((d) => d.originalName === file.name);
        if (alreadyIndexed) {
            const proceed = window.confirm(
                `"${file.name}" is already indexed in this workspace. Upload again anyway?`
            );
            if (!proceed) {
                e.target.value = "";
                return;
            }
        }

        setUploadStatus("Indexing…");
        try {
            const result = await uploadDocument(id, file);
            setUploadStatus(`Indexed ${result.document.originalName} (${result.chunkCount} chunks)`);
            fetchDocuments(id).then(setDocuments).catch(() => {});
        } catch (err) {
            setUploadStatus(err instanceof Error ? err.message : "Upload failed");
        }
        e.target.value = "";
    }

    return (
        <div className="h-screen flex flex-col" style={{ background: "var(--ink)" }}>
            {/* header */}
            <header
                className="flex items-center justify-between px-6 py-3 border-b shrink-0"
                style={{ borderColor: "var(--ink-line)" }}
            >
                <div className="flex items-baseline gap-3">
                    <h1 className="text-[17px]" style={{ fontFamily: "'Source Serif 4', serif" }}>
                        Adaptive RAG &mdash; Case File
                    </h1>
                    <span className="font-mono-ui text-[10px] tracking-wider" style={{ color: "var(--paper-dim)" }}>
            v1
          </span>
                </div>

                <div className="flex items-center gap-3">
                    <input
                        value={workspaceId}
                        onChange={(e) => setWorkspaceId(e.target.value)}
                        placeholder="workspace id"
                        className="font-mono-ui text-[12px] px-3 py-1.5 rounded-sm w-56 bg-transparent border outline-none"
                        style={{ borderColor: "var(--ink-line)", color: "var(--paper)" }}
                    />
                    <label
                        className="font-mono-ui text-[11px] px-3 py-1.5 rounded-sm border cursor-pointer"
                        style={{ borderColor: "var(--ink-line)", color: "var(--paper-dim)" }}
                    >
                        upload doc
                        <input type="file" accept=".pdf,.txt,.md" onChange={handleUpload} className="hidden" />
                    </label>
                    <DocumentList documents={documents} />
                </div>
            </header>

            {uploadStatus && (
                <div className="px-6 py-1.5 font-mono-ui text-[11px]" style={{ color: "var(--paper-dim)", borderBottom: "1px solid var(--ink-line)" }}>
                    {uploadStatus}
                </div>
            )}

            {/* body */}
            <div className="flex-1 flex overflow-hidden">
                {/* left: chat */}
                <div className="flex-1 flex flex-col min-w-0">
                    <div className="flex-1 overflow-y-auto px-8 py-6 space-y-10">
                        {turns.length === 0 && (
                            <p className="text-[15px] mt-10 max-w-md" style={{ color: "var(--paper-dim)" }}>
                                Enter a workspace id, optionally upload a document, then ask a question. Every answer opens its
                                audit trail on the right — the retrieval attempts, rewrite decisions, and verification pass behind it.
                            </p>
                        )}
                        {turns.map((t) => (
                            <div
                                key={t.id}
                                onClick={() => setSelectedTurn(t.id)}
                                className="cursor-pointer"
                                style={{ opacity: t.id === selectedTurn ? 1 : 0.55 }}
                            >
                                {t.loading && (
                                    <p className="font-mono-ui text-[13px]" style={{ color: "var(--paper-dim)" }}>
                                        thinking…
                                    </p>
                                )}
                                {t.error && (
                                    <p className="font-mono-ui text-[13px]" style={{ color: "var(--rust)" }}>
                                        {t.error}
                                    </p>
                                )}
                                {t.response && <AnswerPanel question={t.question} response={t.response} />}
                            </div>
                        ))}
                    </div>

                    <form onSubmit={handleAsk} className="px-8 py-4 border-t shrink-0" style={{ borderColor: "var(--ink-line)" }}>
                        <div className="flex gap-3">
                            <input
                                value={question}
                                onChange={(e) => setQuestion(e.target.value)}
                                placeholder="Ask about the indexed documents…"
                                className="flex-1 text-[15px] px-4 py-3 rounded-sm bg-transparent border outline-none"
                                style={{ borderColor: "var(--ink-line)", color: "var(--paper)" }}
                            />
                            <button
                                type="submit"
                                className="font-mono-ui text-[12px] px-5 rounded-sm border"
                                style={{ borderColor: "var(--sage-dim)", color: "var(--sage)" }}
                            >
                                Ask
                            </button>
                        </div>
                    </form>
                </div>

                {/* right: audit trail */}
                <aside
                    className="w-[380px] shrink-0 border-l hidden md:block"
                    style={{ borderColor: "var(--ink-line)", background: "var(--ink-raised)" }}
                >
                    {activeTurn?.response ? (
                        <AuditTrail trail={activeTurn.response.auditTrail} />
                    ) : (
                        <div className="px-5 py-4">
                            <p className="font-mono-ui text-[11px] tracking-wider uppercase" style={{ color: "var(--paper-dim)" }}>
                                Case log
                            </p>
                            <p className="text-[13px] mt-3" style={{ color: "var(--paper-dim)" }}>
                                Ask a question to see the retrieval attempts, verdicts, and rewrite reasoning here.
                            </p>
                        </div>
                    )}
                </aside>
            </div>
        </div>
    );
}
