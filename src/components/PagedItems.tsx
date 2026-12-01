import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "../i18n/format";

/** Keep growing lists usable without making the desktop overview taller. */
export function PagedItems({
  items,
  label,
  empty,
  pageSize = 3,
}: {
  items: ReactNode[];
  label: string;
  empty: ReactNode;
  pageSize?: number;
}) {
  const { t } = useTranslation("common");
  const [page, setPage] = useState(0);
  const pages = Math.ceil(items.length / pageSize);
  const current = Math.min(page, Math.max(0, pages - 1));
  return (
    <div className="paged-items">
      <div className="paged-items-body">
        {items.length
          ? items.slice(current * pageSize, (current + 1) * pageSize)
          : empty}
      </div>
      {items.length > pageSize && (
        <nav
          className="compact-pagination"
          aria-label={t("{{label}} pagination", { label })}
        >
          <span aria-live="polite">
            {t("{{start}}–{{end}} of {{total}}", {
              start: formatNumber(current * pageSize + 1),
              end: formatNumber(
                Math.min((current + 1) * pageSize, items.length),
              ),
              total: formatNumber(items.length),
            })}
          </span>
          <div>
            <button
              className="icon-button"
              aria-label={t("Previous {{label}}", { label })}
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeft size={15} />
            </button>
            <button
              className="icon-button"
              aria-label={t("Next {{label}}", { label })}
              disabled={current >= pages - 1}
              onClick={() => setPage(current + 1)}
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
