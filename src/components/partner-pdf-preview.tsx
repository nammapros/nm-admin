"use client";

import { useEffect, useRef, useState } from "react";
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from "pdfjs-dist";

GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

export default function PartnerPdfPreview({ url }: { url: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const task = getDocument({ url });
    void task.promise.then((document) => {
      if (active) setPdf(document);
    }).catch(() => {
      if (active) setError("Could not display this PDF. Download it to view the file.");
    });
    return () => {
      active = false;
      void task.destroy();
    };
  }, [url]);

  useEffect(() => {
    if (!pdf) return;
    let active = true;
    let renderTask: ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]> | null = null;
    void (async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (!active) return;
        const canvas = canvasRef.current;
        const container = containerRef.current;
        const context = canvas?.getContext("2d");
        if (!canvas || !container || !context) return;
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.min(1.8, Math.max(0.4, (container.clientWidth - 32) / baseViewport.width));
        const viewport = page.getViewport({ scale });
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.ceil(viewport.width * pixelRatio);
        canvas.height = Math.ceil(viewport.height * pixelRatio);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        renderTask = page.render({
          canvas,
          canvasContext: context,
          viewport,
          transform: [pixelRatio, 0, 0, pixelRatio, 0, 0],
        });
        await renderTask.promise;
      } catch (caught) {
        if (active && !(caught instanceof Error && caught.name === "RenderingCancelledException")) {
          setError("Could not render this PDF page. Download it to view the file.");
        }
      }
    })();
    return () => {
      active = false;
      renderTask?.cancel();
    };
  }, [pdf, pageNumber]);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-slate-100">
      {pdf && pdf.numPages > 1 && (
        <div className="flex items-center justify-center gap-3 border-b border-slate-200 bg-white p-2 text-xs text-slate-700">
          <button type="button" disabled={pageNumber === 1} onClick={() => setPageNumber((page) => page - 1)} className="rounded border border-slate-300 px-3 py-1 disabled:opacity-40">Previous</button>
          <span>Page {pageNumber} of {pdf.numPages}</span>
          <button type="button" disabled={pageNumber === pdf.numPages} onClick={() => setPageNumber((page) => page + 1)} className="rounded border border-slate-300 px-3 py-1 disabled:opacity-40">Next</button>
        </div>
      )}
      {error ? <p className="p-5 text-center text-sm text-red-700">{error}</p> : !pdf ? <p className="p-5 text-center text-sm text-slate-600">Loading PDF preview…</p> : null}
      <div ref={containerRef} className="min-h-0 flex-1 overflow-auto p-3 text-center">
        <canvas ref={canvasRef} className="mx-auto max-w-full bg-white shadow-sm" aria-label={`PDF page ${pageNumber}`} role="img" />
      </div>
    </div>
  );
}
