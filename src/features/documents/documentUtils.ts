import type { DocumentRecord } from "../../types";
import type { TFunction } from "i18next";
import { formatNumber } from "../../i18n/format";

export const sampleText = (d: DocumentRecord, t: TFunction<"documents">) =>
  `${t("CASE DIARY — DEMONSTRATION DOCUMENT")}\n\n${d.name}\n${t("Category: {{category}}", { category: t(d.category) })}\n\n${t("This is sample content for the interface preview. It is not an actual court order, petition, evidence, or legal document.")}\n\n${t("Use the upload flow to preview your own sample files locally. Files save in on-device browser storage when available, with no server backup or cross-device sync. Check the storage status before leaving; browser data can be cleared.")}`;

export const sizeLabel = (bytes: number, t: TFunction<"documents">) =>
  bytes < 1024 * 1024
    ? t("{{size}} KB", {
        size: formatNumber(Math.max(1, Math.round(bytes / 1024))),
      })
    : t("{{size}} MB", {
        size: formatNumber(bytes / 1024 / 1024, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }),
      });
