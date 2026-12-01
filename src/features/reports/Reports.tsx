import { formatNumber } from "../../i18n/format";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Download } from "lucide-react";
import {
  Badge,
  Button,
  Field,
  PageHeader,
  Panel,
  downloadText,
} from "../../components/ui";
import { useWorkspace } from "../../store";
import { formatDate, todayISO } from "../../data/demo";
import { PagedItems } from "../../components/PagedItems";

export function Reports() {
  const { t } = useTranslation("reports");
  const data = useWorkspace("cases", "tasks");
  const [status, setStatus] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const rows = data.cases.filter(
    (c) =>
      (status === "All" || c.status === status) &&
      (!from || c.hearing >= from) &&
      (!to || (c.hearing !== "" && c.hearing <= to)),
  );
  const overdue = data.tasks.filter(
    (t) => !t.done && t.due < todayISO() && rows.some((c) => c.id === t.caseId),
  );
  const counts = ["Active", "Pending", "Closed", "Archived"].map((s) => ({
    label: s,
    value: rows.filter((c) => c.status === s).length,
  }));
  return (
    <div className="reports-page viewport-page">
      <PageHeader
        eyebrow={t("A CLEARER PICTURE")}
        title={t("Practice reports")}
        description={t(
          "See case progress, workload and what needs your attention.",
        )}
        actions={
          <Button
            variant="secondary"
            onClick={() =>
              downloadText(
                "case-diary-report.json",
                JSON.stringify(
                  {
                    generated: todayISO(),
                    filters: { status, from, to },
                    caseCounts: counts,
                    overdueActions: overdue,
                    hearingHistory: rows.map((c) => ({
                      number: c.number,
                      history: c.history,
                    })),
                  },
                  null,
                  2,
                ),
                "application/json",
              )
            }
          >
            <Download size={14} />
            {t("Export report")}
          </Button>
        }
      />
      <Panel className="report-filters">
        <div className="filters">
          <Field label={t("Case status")}>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {["All", "Active", "Pending", "Closed", "Archived"].map((s) => (
                <option key={s} value={s}>
                  {t(s)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("Hearing date from")}>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </Field>
          <Field label={t("Hearing date to")}>
            <input
              type="date"
              min={from}
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </Field>
          <Button
            variant="ghost"
            onClick={() => {
              setFrom("");
              setTo("");
              setStatus("All");
            }}
          >
            {t("Reset")}
          </Button>
          <span className="report-source">
            <i className="legend-dot" />
            {t("Live from demo records")}
          </span>
        </div>
      </Panel>
      <div className="report-grid">
        <Panel title={t("Cases by status")}>
          <div className="panel-body">
            <div className="report-total">
              <strong>{formatNumber(rows.length)}</strong>
              <span>{t("cases in this view")}</span>
            </div>
            {counts.map((c) => (
              <div className="bar-row" key={c.label}>
                <span>{t(c.label)}</span>
                <div className="bar-track">
                  <span
                    style={{
                      width: `${rows.length ? (c.value / rows.length) * 100 : 0}%`,
                    }}
                  />
                </div>
                <strong>{formatNumber(c.value)}</strong>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title={t("Cases by assigned advocate")}>
          <div className="panel-body">
            <PagedItems
              key={`${status}-${from}-${to}`}
              label={t("advocates")}
              pageSize={3}
              empty={
                <p className="compact-empty">
                  {t("No cases match these filters.")}
                </p>
              }
              items={[...new Set(rows.map((c) => c.advocate))].map((name) => {
                const n = rows.filter((c) => c.advocate === name).length;
                return (
                  <div className="bar-row" key={name}>
                    <span title={name || t("Unassigned")}>
                      {name || t("Unassigned")}
                    </span>
                    <div className="bar-track">
                      <span
                        style={{
                          width: `${(n / Math.max(1, rows.length)) * 100}%`,
                          background: "#bca870",
                        }}
                      />
                    </div>
                    <strong>{formatNumber(n)}</strong>
                  </div>
                );
              })}
            />
          </div>
        </Panel>
        <Panel
          title={t("Overdue actions")}
          meta={<span className="count">{formatNumber(overdue.length)}</span>}
        >
          <div className="panel-body">
            <PagedItems
              key={`${status}-${from}-${to}`}
              label={t("overdue actions")}
              pageSize={2}
              empty={
                <div className="compact-empty">
                  <strong>{t("You’re up to date")}</strong>
                  <p>{t("No overdue tasks for these cases.")}</p>
                </div>
              }
              items={overdue.map((task) => (
                <Link to="/tasks" className="hearing-row" key={task.id}>
                  <div className="hearing-info">
                    <h3>{task.title}</h3>
                    <p>{t("Due {{date}}", { date: formatDate(task.due) })}</p>
                  </div>
                  <Badge tone="warning">{t("Overdue")}</Badge>
                </Link>
              ))}
            />
          </div>
        </Panel>
        <Panel title={t("Upcoming hearings")}>
          <div className="panel-body">
            <PagedItems
              key={`${status}-${from}-${to}`}
              label={t("upcoming hearings")}
              pageSize={2}
              empty={
                <p className="compact-empty">
                  {t("No upcoming hearings in this view.")}
                </p>
              }
              items={rows
                .filter(
                  (c) =>
                    c.hearing >= todayISO() &&
                    ["Active", "Pending"].includes(c.status),
                )
                .sort((a, b) => a.hearing.localeCompare(b.hearing))
                .map((c) => (
                  <Link
                    to={`/cases/${c.id}`}
                    className="hearing-row"
                    key={c.id}
                  >
                    <div className="hearing-info">
                      <h3>
                        {c.number} · {c.party}
                      </h3>
                      <p>
                        {formatDate(c.hearing)} · {c.proceeding}
                      </p>
                    </div>
                    <CalendarDays size={15} />
                  </Link>
                ))}
            />
          </div>
        </Panel>
      </div>
    </div>
  );
}
