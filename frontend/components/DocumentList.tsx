"use client";

import { useState } from "react";
import { DocumentInfo } from "./types";

export default function DocumentList({ documents }: { documents: DocumentInfo[] }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="font-mono-ui text-[11px] px-3 py-1.5 rounded-sm border"
        style={{ borderColor: "var(--ink-line)", color: "var(--paper-dim)" }}
      >
        {documents.length} indexed
      </button>

      {open && (
        <div
          className="absolute right-0 mt-2 w-72 max-h-72 overflow-y-auto rounded-sm border z-10"
          style={{ borderColor: "var(--ink-line)", background: "var(--ink-raised)" }}
        >
          {documents.length === 0 ? (
            <p className="text-[12px] px-3 py-3" style={{ color: "var(--paper-dim)" }}>
              No documents indexed yet.
            </p>
          ) : (
            <ul>
              {documents.map((doc) => (
                <li
                  key={doc.id}
                  className="px-3 py-2 border-b last:border-b-0"
                  style={{ borderColor: "var(--ink-line)" }}
                >
                  <p className="text-[13px] truncate" style={{ color: "var(--paper)" }}>
                    {doc.originalName}
                  </p>
                  <p className="font-mono-ui text-[10px] mt-0.5" style={{ color: "var(--paper-dim)" }}>
                    {doc.chunkCount} chunks &middot; {new Date(doc.uploadedAt).toLocaleDateString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
