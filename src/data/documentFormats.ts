type DocumentFormat = {
  extensions: string[];
  mime: string;
  preview?: "image" | "frame";
  signature?: number[];
};

export const maxDocumentBytes = 10 * 1024 * 1024;

const formats: DocumentFormat[] = [
  { extensions: ["txt"], mime: "text/plain", preview: "frame" },
  {
    extensions: ["pdf"],
    mime: "application/pdf",
    preview: "frame",
    signature: [0x25, 0x50, 0x44, 0x46, 0x2d],
  },
  {
    extensions: ["jpg", "jpeg"],
    mime: "image/jpeg",
    preview: "image",
    signature: [0xff, 0xd8, 0xff],
  },
  {
    extensions: ["png"],
    mime: "image/png",
    preview: "image",
    signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  },
  { extensions: ["doc"], mime: "application/msword" },
  {
    extensions: ["docx"],
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  },
];

export function documentFormat(filename: string) {
  const extension = /\.([a-z0-9]+)$/i.exec(filename)?.[1].toLowerCase();
  return formats.find(
    (format) => extension && format.extensions.includes(extension),
  );
}

export function mediaType(type: string) {
  return type.split(";", 1)[0].trim().toLowerCase();
}
