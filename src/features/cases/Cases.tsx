import { formatNumber } from "../../i18n/format";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowDownUp,
  ArrowRight,
  ChevronRight,
  Download,
  Plus,
  Search,
} from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  PageHeader,
  Pagination,
  Panel,
  Tabs,
  downloadText,
} from "../../components/ui";
import { csvCell, filterCases } from "../../domain";
import { formatDate } from "../../data/demo";
import { useWorkspace } from "../../store";
import { statuses } from "./statuses";
import { HearingDate } from "./HearingDate";

export function Cases() {
  const { t } = useTranslation("cases");
  const data = useWorkspace("cases");
  const [params, setParams] = useSearchParams();
  const query = params.get("q") || "";
  const [status, setStatus] = useState("All");
  const [court, setCourt] = useState("All");
  const [date, setDate] = useState("");
  const [sort, setSort] = useState("hearing");
  const [page, setPage] = useState(1);
  const source = data.cases;
  const results = filterCases(source, query, status, court, date).sort(
    (a, b) =>
      sort === "number"
        ? a.number.localeCompare(b.number)
        : sort === "updated"
          ? b.updated.localeCompare(a.updated)
          : a.hearing.localeCompare(b.hearing),
  );
  const safePage = Math.min(page, Math.max(1, Math.ceil(results.length / 8)));
  const visible = results.slice((safePage - 1) * 8, safePage * 8);
  const reset = () => {
    setParams({});
    setStatus("All");
    setCourt("All");
    setDate("");
    setPage(1);
  };
  const csv = () =>
    downloadText(
      "case-diary-cases.csv",
      "\uFEFF" +
        [
          [
            "Case number",
            "Party name",
            "Opposite party",
            "Court",
            "Type",
            "Next hearing",
            "Status",
          ].map((label) => t(label)),
          ...results.map((c) => [
            c.number,
            c.party,
            c.opposite,
            c.court,
            c.type,
            c.hearing,
            c.status,
          ]),
        ]
          .map((row) => row.map(csvCell).join(","))
          .join("\r\n"),
      "text/csv;charset=utf-8",
    );
  return (
    <>
      <PageHeader
        eyebrow={t("YOUR CASEWORK, IN ORDER")}
        title={t("My cases")}
        description={t(
          "Every matter deserves your full attention. Keep the details in one place.",
        )}
        actions={
          <>
            <Button variant="secondary" onClick={csv}>
              <Download size={14} />
              {t("Export CSV")}
            </Button>
            <Link to="/cases/new" className="button primary">
              <Plus size={15} />
              {t("Add new case")}
            </Link>
          </>
        }
      />
      <Panel className="case-list-panel">
        <Tabs
          items={["All cases", "Active", "Pending", "Closed", "Archived"]}
          value={status === "All" ? "All cases" : status}
          onChange={(v) => {
            setStatus(v === "All cases" ? "All" : v);
            setPage(1);
          }}
        />
        <div className="filters">
          <div className="search-field">
            <Search size={15} />
            <input
              aria-label={t("Search cases")}
              placeholder={t("Search case number, party, or court…")}
              value={query}
              onChange={(e) => {
                setParams(e.target.value ? { q: e.target.value } : {});
                setPage(1);
              }}
            />
          </div>
          <select
            aria-label={t("Filter by court")}
            value={court}
            onChange={(e) => {
              setCourt(e.target.value);
              setPage(1);
            }}
          >
            <option value="All">{t("All courts")}</option>
            {[...new Set(source.map((c) => c.court))].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <input
            type="date"
            aria-label={t("Filter by hearing date")}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setPage(1);
            }}
          />
          <select
            aria-label={t("Sort cases")}
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="hearing">{t("Hearing date")}</option>
            <option value="number">{t("Case number")}</option>
            <option value="updated">{t("Last updated")}</option>
          </select>
          {(query || court !== "All" || date || status !== "All") && (
            <Button variant="ghost" onClick={reset}>
              {t("Reset")}
            </Button>
          )}
        </div>
        <div
          className="case-color-key"
          aria-label={t("Case status color guide")}
        >
          <span className="color-key-title">{t("Status guide")}</span>
          {statuses.map((s) => (
            <span
              key={s}
              className={`color-key-item status-${s.toLowerCase()}`}
            >
              <i aria-hidden="true" />
              {t(s)}
            </span>
          ))}
          <span className="case-view-count">
            {t(
              results.length === 1
                ? "{{total}} case in this view"
                : "{{total}} cases in this view",
              { total: formatNumber(results.length) },
            )}
          </span>
        </div>
        {results.length ? (
          <>
            <div className="table-wrap desktop-case-table">
              <table>
                <thead>
                  <tr>
                    <th>
                      {t("CASE NUMBER")} <ArrowDownUp size={10} />
                    </th>
                    <th>{t("PARTIES")}</th>
                    <th>{t("COURT & TYPE")}</th>
                    <th>{t("NEXT HEARING")}</th>
                    <th>{t("STATUS")}</th>
                    <th>{t("UPDATED")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {visible.map((c) => (
                    <tr
                      key={c.id}
                      className={`case-row status-${c.status.toLowerCase()}`}
                    >
                      <td>
                        <Link
                          className="case-title case-number-link"
                          to={`/cases/${c.id}`}
                        >
                          {c.number}
                        </Link>
                      </td>
                      <td>
                        <span className="case-title">{c.party}</span>
                        <span className="subtext">
                          {t("vs. {{party}}", { party: c.opposite })}
                        </span>
                      </td>
                      <td>
                        <div className="case-court-name">{c.court}</div>
                        <span
                          className={`case-type-chip type-${c.type.toLowerCase()}`}
                        >
                          {t(c.type)}
                        </span>
                      </td>
                      <td>
                        <HearingDate record={c} />
                      </td>
                      <td>
                        <Badge>{c.status}</Badge>
                      </td>
                      <td>
                        {formatDate(c.updated, {
                          day: "numeric",
                          month: "short",
                        })}
                      </td>
                      <td>
                        <Link
                          to={`/cases/${c.id}`}
                          aria-label={t("Open {{number}}", {
                            number: c.number,
                          })}
                          className="case-open-button"
                        >
                          <ChevronRight size={15} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mobile-case-list">
              {visible.map((c) => (
                <Link
                  to={`/cases/${c.id}`}
                  className={`mobile-case-card status-${c.status.toLowerCase()}`}
                  key={c.id}
                >
                  <div className="case-card-top">
                    <strong>{c.number}</strong>
                    <Badge>{c.status}</Badge>
                  </div>
                  <h3>
                    {t("{{party}} vs. {{opposite}}", {
                      party: c.party,
                      opposite: c.opposite,
                    })}
                  </h3>
                  <p>{c.court}</p>
                  <span
                    className={`case-type-chip type-${c.type.toLowerCase()}`}
                  >
                    {t(c.type)}
                  </span>
                  <div className="case-card-footer">
                    <HearingDate record={c} />
                    <ArrowRight size={14} />
                  </div>
                </Link>
              ))}
            </div>
            <Pagination
              page={safePage}
              total={results.length}
              perPage={8}
              onChange={setPage}
            />
          </>
        ) : (
          <EmptyState
            title={
              source.length
                ? t("No cases match your search")
                : t("Your next chapter starts here")
            }
            description={
              source.length
                ? t(
                    "Try a different name, court, or hearing date. You can also clear your filters.",
                  )
                : t(
                    "Add your first case and keep every hearing and document within reach.",
                  )
            }
            action={
              source.length ? (
                <Button variant="secondary" onClick={reset}>
                  {t("Clear filters")}
                </Button>
              ) : (
                <Link to="/cases/new" className="button primary">
                  <Plus size={14} />
                  {t("Add a case")}
                </Link>
              )
            }
          />
        )}
      </Panel>
    </>
  );
}
