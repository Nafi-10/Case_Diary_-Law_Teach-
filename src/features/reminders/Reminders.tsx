import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bell, Plus } from "lucide-react";
import {
  Button,
  CheckRow,
  EmptyState,
  PageHeader,
  Panel,
  Tabs,
} from "../../components/ui";
import { useWorkspace, useWorkspaceActions } from "../../store";
import { formatDate, formatTime, todayISO } from "../../data/demo";
import { actionHighlight } from "../../domain";
import { ActionStatus } from "../../components/ActionStatus";
import { ReminderModal } from "./ReminderModal";

export function Reminders() {
  const { t } = useTranslation("reminders");
  const data = useWorkspace("reminders", "cases");
  const { update } = useWorkspaceActions();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(params.has("new"));
  const [filter, setFilter] = useState("Upcoming");
  const rows = data.reminders
    .filter(
      (r) => filter === "All" || (filter === "Completed" ? r.done : !r.done),
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const close = () => {
    setOpen(false);
    setParams({});
  };
  return (
    <>
      <PageHeader
        eyebrow={t("SMALL PROMPTS, BIG PEACE OF MIND")}
        title={t("Reminders")}
        description={t(
          "Keep the next step in view, even on your busiest days.",
        )}
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus size={14} />
            {t("Set reminder")}
          </Button>
        }
      />
      <div className="notice">
        <Bell size={16} />
        {t(
          "Reminders appear in this workspace. Email, SMS, and push delivery require provider configuration.",
        )}
      </div>
      <Panel>
        <Tabs
          items={["Upcoming", "Completed", "All"]}
          value={filter}
          onChange={setFilter}
        />
        <div className="panel-body" style={{ paddingTop: 10 }}>
          {rows.map((r) => (
            <div
              className="task-item record-card"
              key={r.id}
              data-tone={actionHighlight(r.done, r.date, todayISO()).tone}
            >
              <CheckRow
                checked={r.done}
                onChange={() =>
                  update((d) => ({
                    ...d,
                    reminders: d.reminders.map((x) =>
                      x.id === r.id ? { ...x, done: !x.done } : x,
                    ),
                  }))
                }
              >
                {r.title}
              </CheckRow>
              <div className="task-meta">
                <span>
                  {formatDate(r.date)} · {formatTime(r.time)}
                  {r.caseId && (
                    <>
                      {" "}
                      ·{" "}
                      <Link to={`/cases/${r.caseId}`}>
                        {data.cases.find((c) => c.id === r.caseId)?.number}
                      </Link>
                    </>
                  )}
                </span>
                <ActionStatus done={r.done} due={r.date} />
              </div>
            </div>
          ))}
          {!rows.length && (
            <EmptyState
              title={t("Nothing to remember here")}
              description={t(
                "Create a reminder for a hearing, a document, or a conversation.",
              )}
              action={
                <Button onClick={() => setOpen(true)}>
                  {t("Set a reminder")}
                </Button>
              }
            />
          )}
        </div>
      </Panel>
      {open && (
        <ReminderModal onClose={close} initialCase={params.get("case") || ""} />
      )}
    </>
  );
}
