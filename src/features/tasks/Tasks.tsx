import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import {
  Badge,
  Button,
  CheckRow,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  Panel,
  Tabs,
} from "../../components/ui";
import { useWorkspace, useWorkspaceActions, useAppActions } from "../../store";
import { formatDate, todayISO, uid } from "../../data/demo";
import type { Task } from "../../types";
import { actionHighlight } from "../../domain";
import { ActionStatus } from "../../components/ActionStatus";
import { CaseSelect } from "../../components/CaseSelect";

export function Tasks() {
  const { t } = useTranslation("tasks");
  const data = useWorkspace("profile", "tasks", "cases", "members");
  const { update } = useWorkspaceActions();
  const { notify } = useAppActions();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(params.has("new"));
  const [filter, setFilter] = useState("To do");
  const [v, setV] = useState({
    title: "",
    caseId: params.get("case") || "",
    assignee: data.profile.name,
    due: todayISO(),
    priority: "Medium" as Task["priority"],
  });
  const rows = data.tasks.filter(
    (t) =>
      filter === "All tasks" || (filter === "Completed" ? t.done : !t.done),
  );
  const close = () => {
    setOpen(false);
    setParams({});
  };
  return (
    <>
      <PageHeader
        eyebrow={t("MAKE SPACE FOR PROGRESS")}
        title={t("Tasks")}
        description={t("Turn a busy day into a few clear next steps.")}
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus size={14} />
            {t("Create task")}
          </Button>
        }
      />
      <Panel>
        <Tabs
          items={["To do", "Completed", "All tasks"]}
          value={filter}
          onChange={setFilter}
        />
        <div className="panel-body" style={{ paddingTop: 12 }}>
          {rows.map((t) => (
            <div
              className="task-item record-card"
              key={t.id}
              data-tone={actionHighlight(t.done, t.due, todayISO()).tone}
            >
              <CheckRow
                checked={t.done}
                onChange={() =>
                  update((d) => ({
                    ...d,
                    tasks: d.tasks.map((x) =>
                      x.id === t.id ? { ...x, done: !x.done } : x,
                    ),
                  }))
                }
              >
                {t.title}
              </CheckRow>
              <div className="task-meta">
                <span>
                  {t.assignee} · {formatDate(t.due)}
                  {t.caseId && (
                    <>
                      {" "}
                      ·{" "}
                      <Link to={`/cases/${t.caseId}`}>
                        {data.cases.find((c) => c.id === t.caseId)?.number}
                      </Link>
                    </>
                  )}
                </span>
                <span className="record-badges">
                  <ActionStatus done={t.done} due={t.due} />
                  <Badge>{t.priority}</Badge>
                </span>
              </div>
            </div>
          ))}
          {!rows.length && (
            <EmptyState
              title={
                filter === "Completed"
                  ? t("Progress starts with one step")
                  : t("All caught up")
              }
              description={t(
                "Your tasks will appear here as you create or complete them.",
              )}
            />
          )}
        </div>
      </Panel>
      {open && (
        <Modal
          title={t("Create a task")}
          description={t("Make the next step clear for you or your team.")}
          onClose={close}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!v.title.trim()) return;
              update((d) => ({
                ...d,
                tasks: [
                  { ...v, title: v.title.trim(), id: uid(), done: false },
                  ...d.tasks,
                ],
              }));
              notify(t("Task created in this demo workspace."));
              setV({ ...v, title: "" });
              close();
            }}
          >
            <div className="form-grid">
              <Field label={t("Task title *")} className="full">
                <input
                  required
                  value={v.title}
                  onChange={(e) => setV({ ...v, title: e.target.value })}
                  placeholder={t("What needs to get done?")}
                />
              </Field>
              <Field label={t("Related case")} className="full">
                <CaseSelect
                  value={v.caseId}
                  onChange={(caseId) => setV({ ...v, caseId })}
                />
              </Field>
              <Field label={t("Assigned to")}>
                <select
                  value={v.assignee}
                  onChange={(e) => setV({ ...v, assignee: e.target.value })}
                >
                  {data.members.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("Due date *")}>
                <input
                  type="date"
                  required
                  value={v.due}
                  onChange={(e) => setV({ ...v, due: e.target.value })}
                />
              </Field>
              <Field label={t("Priority")}>
                <select
                  value={v.priority}
                  onChange={(e) =>
                    setV({ ...v, priority: e.target.value as Task["priority"] })
                  }
                >
                  {["High", "Medium", "Low"].map((p) => (
                    <option key={p} value={p}>
                      {t(p)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="form-actions">
              <Button variant="secondary" type="button" onClick={close}>
                {t("Cancel")}
              </Button>
              <Button type="submit">{t("Create task")}</Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
