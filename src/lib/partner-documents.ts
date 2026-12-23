import { base } from "./api";

export type PartnerDocumentFile = {
  url: string;
  type: "application/pdf" | "image/jpeg" | "image/png" | "image/webp";
  name: string;
};

function documentType(bytes: Uint8Array): PartnerDocumentFile["type"] | null {
  if (bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-") return "application/pdf";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && String.fromCharCode(...bytes.slice(1, 4)) === "PNG") return "image/png";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

export async function fetchPartnerDocument(id: string, name: string): Promise<PartnerDocumentFile> {
  const response = await fetch(`${base}/api/v1/technicians/admin/documents/${encodeURIComponent(id)}/`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Could not open this document. Please sign in again or retry.");

  const blob = await response.blob();
  const type = documentType(new Uint8Array(await blob.slice(0, 12).arrayBuffer()));
  if (!type) throw new Error("This document cannot be previewed. Use Download instead.");

  return {
    url: URL.createObjectURL(blob.type === type ? blob : new Blob([blob], { type })),
    type,
    name,
  };
}
