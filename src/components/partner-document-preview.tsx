"use client";

import dynamic from "next/dynamic";
import { X } from "lucide-react";
import type { PartnerDocumentFile } from "../lib/partner-documents";

const PartnerPdfPreview = dynamic(() => import("./partner-pdf-preview"), { ssr: false });

export function PartnerDocumentPreview({ file, onClose }: { file: PartnerDocumentFile; onClose: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={`${file.name} preview`} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="flex h-[min(90vh,800px)] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <strong className="text-sm text-slate-950">{file.name}</strong>
          <div className="flex items-center gap-2">
            <a href={file.url} download={file.name} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700">Download</a>
            <button type="button" onClick={onClose} aria-label="Close preview" autoFocus className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"><X className="h-5 w-5" /></button>
          </div>
        </div>
        {file.type.startsWith("image/") ? (
          <img src={file.url} alt={file.name} className="min-h-0 flex-1 object-contain p-3" />
        ) : (
          <PartnerPdfPreview url={file.url} />
        )}
      </div>
    </div>
  );
}
