import { useEffect, useState } from "react";
import {
  documentFormat,
  maxDocumentBytes,
  mediaType,
} from "../../data/documentFormats";
import type { DocumentRecord } from "../../types";

type Preview =
  | { kind: "loading" | "download" }
  | { kind: "image" | "frame"; url: string };

async function previewKind(record: DocumentRecord, file: Blob) {
  const format = documentFormat(record.name);
  if (
    !format?.preview ||
    file.size > maxDocumentBytes ||
    mediaType(record.mime) !== format.mime ||
    mediaType(file.type) !== format.mime
  )
    return;
  if (format.signature) {
    const bytes = new Uint8Array(
      await file.slice(0, format.signature.length).arrayBuffer(),
    );
    if (!format.signature.every((byte, index) => bytes[index] === byte)) return;
  }
  return format.preview;
}

export function useDocumentPreview(record: DocumentRecord | null): Preview {
  const [prepared, setPrepared] = useState<{
    record: DocumentRecord;
    preview: Preview;
  }>();
  useEffect(() => {
    const file = record?.file;
    if (!record || !file) {
      setPrepared(undefined);
      return;
    }
    let active = true;
    let url: string | undefined;
    void previewKind(record, file)
      .then((kind) => {
        if (!active) return;
        if (kind) {
          // A text iframe otherwise falls back to a browser-dependent encoding.
          const needsUtf8 =
            mediaType(file.type) === "text/plain" &&
            !/;\s*charset\s*=/i.test(file.type);
          const previewFile = needsUtf8
            ? file.slice(0, file.size, "text/plain;charset=utf-8")
            : file;
          url = URL.createObjectURL(previewFile);
          setPrepared({ record, preview: { kind, url } });
        } else {
          setPrepared({ record, preview: { kind: "download" } });
        }
      })
      .catch(() => {
        // A browser can reject a Blob read or URL creation after storage recovery.
        if (active) setPrepared({ record, preview: { kind: "download" } });
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [record]);
  return prepared && prepared.record === record
    ? prepared.preview
    : { kind: "loading" };
}
