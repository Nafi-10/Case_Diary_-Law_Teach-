import { formatNumber } from "../../i18n/format";
import { useTranslation } from "react-i18next";
import { CalendarDays } from "lucide-react";
import { hearingHighlight } from "../../domain";
import { formatDate, formatTime, todayISO } from "../../data/demo";
import type { CaseRecord } from "../../types";

export function HearingDate({ record }: { record: CaseRecord }) {
  const { t } = useTranslation("cases");
  const highlight = hearingHighlight(record, todayISO());
  return (
    <div
      className={`case-hearing ${highlight ? `hearing-${highlight.tone}` : ""}`}
    >
      <span className="cell-date">
        <CalendarDays size={13} />
        {record.hearing
          ? formatDate(record.hearing, {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : t("Not scheduled")}
      </span>
      {record.hearing && (
        <span className="hearing-meta">
          {record.time && <span>{formatTime(record.time)}</span>}
          {highlight && (
            <span className="hearing-timing">
              {highlight.label.startsWith("In ")
                ? t("In {{total}} days", {
                    total: formatNumber(
                      Number(highlight.label.match(/\d+/)?.[0]),
                    ),
                  })
                : t(highlight.label)}
            </span>
          )}
        </span>
      )}
    </div>
  );
}
