import { useTranslation } from "react-i18next";
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Archive,
  ArrowLeft,
  Bell,
  CalendarDays,
  FileText,
  Info,
  Landmark,
  Pencil,
  Plus,
  ShieldCheck,
  Upload,
  Users,
} from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  CheckRow,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  Panel,
  Tabs,
  TextLink,
} from "../../components/ui";
import { actionHighlight, appendHearing } from "../../domain";
import { formatDate, formatTime, todayISO, uid } from "../../data/demo";
import { useWorkspace, useWorkspaceActions, useAppActions } from "../../store";
import { ActionStatus } from "../../components/ActionStatus";
import type { Hearing } from "../../types";

export function CaseDetails() {
  const { t } = useTranslation("cases");
  const { id } = useParams();
  const data = useWorkspace(
    "cases",
    "documents",
    "tasks",
    "profile",
    "members",
  );
  const { update, log } = useWorkspaceActions();
  const { notify } = useAppActions();
  const c = data.cases.find((x) => x.id === id);
  const [tab, setTab] = useState("Overview");
  const [hearingModal, setHearingModal] = useState(false);
  const [archive, setArchive] = useState(false);
  const [entry, setEntry] = useState({
    date: todayISO(),
    proceeding: "",
    notes: "",
    next: "",
  });
  if (!c)
    return (
      <EmptyState
        title={t("This case isn’t available")}
        description={t(
          "It may belong to another demo workspace, or its local data may have been cleared.",
        )}
        action={
          <Link to="/cases" className="button primary">
            {t("Back to my cases")}
          </Link>
        }
      />
    );
  const documents = data.documents.filter((d) => d.caseId === c.id);
  const tasks = data.tasks.filter((t) => t.caseId === c.id);
  const addHearing = (e: FormEvent) => {
    e.preventDefault();
    const hearing: Hearing = {
      ...entry,
      id: uid(),
      author: data.profile.name,
      created: new Date().toISOString(),
    };
    update((d) => ({
      ...d,
      cases: d.cases.map((x) => (x.id === id ? appendHearing(x, hearing) : x)),
    }));
    log(`Hearing update added to ${c.number}`);
    notify(t("Hearing added. Previous records have been preserved."));
    setHearingModal(false);
    setTab("Hearing history");
  };
  return (
    <>
      <Link className="text-link" to="/cases" style={{ marginBottom: 20 }}>
        <ArrowLeft size={13} />
        {t("My cases")}
      </Link>
      <PageHeader
        eyebrow={t("{{type}} CASE · {{number}}", {
          type: t(c.type).toLocaleUpperCase(),
          number: c.number,
        })}
        title={t("{{party}} vs. {{opposite}}", {
          party: c.party,
          opposite: c.opposite,
        })}
        description={c.court}
        actions={
          <>
            <Link className="button secondary" to={`/cases/${c.id}/edit`}>
              <Pencil size={14} />
              {t("Edit case")}
            </Link>
            <Button onClick={() => setHearingModal(true)}>
              <Plus size={14} />
              {t("Add hearing update")}
            </Button>
          </>
        }
      />
      <dl className="panel detail-summary">
        <div>
          <dt>{t("CASE STATUS")}</dt>
          <dd>
            <Badge>{c.status}</Badge>
          </dd>
        </div>
        <div>
          <dt>{t("NEXT HEARING")}</dt>
          <dd>
            <CalendarDays size={13} /> {formatDate(c.hearing)}
            {c.hearing && c.time && (
              <small
                className="muted"
                style={{ display: "block", marginTop: 5 }}
              >
                {t("{{time}} · Bangladesh time", { time: formatTime(c.time) })}
              </small>
            )}
          </dd>
        </div>
        <div>
          <dt>{t("RESPONSIBLE ADVOCATE")}</dt>
          <dd style={{ display: "flex", gap: 7, alignItems: "center" }}>
            <Avatar name={c.advocate || t("Unassigned")} size="small" />
            {c.advocate || t("Unassigned")}
          </dd>
        </div>
        <div>
          <dt>{t("FILED ON")}</dt>
          <dd>{formatDate(c.filed)}</dd>
        </div>
      </dl>
      <Panel>
        <Tabs
          items={[
            "Overview",
            "Hearing history",
            "Documents",
            "Tasks",
            "Access & collaboration",
          ]}
          value={tab}
          onChange={setTab}
        />
        <div className="detail-content">
          {tab === "Overview" && (
            <div className="detail-grid">
              <div>
                <h2>{t("Case overview")}</h2>
                <p style={{ margin: "15px 0 24px" }}>
                  {c.notes ||
                    t("No case notes yet. Add context using Edit case.")}
                </p>
                <h3 style={{ marginBottom: 15 }}>{t("Latest proceeding")}</h3>
                <div className="notice">
                  <Landmark size={18} />
                  <span>
                    <strong>{c.proceeding || t("Not recorded")}</strong>
                    <br />
                    {t("Next hearing: {{date}}", {
                      date: formatDate(c.hearing),
                    })}
                  </span>
                </div>
                <TextLink to={`/cases/${c.id}/edit`}>
                  {t("Update case details")}
                </TextLink>
              </div>
              <div className="stack">
                <h3>{t("Keep things moving")}</h3>
                <Link
                  className="button secondary"
                  to={`/reminders?new=1&case=${c.id}`}
                >
                  <Bell size={14} />
                  {t("Set a reminder")}
                </Link>
                <Link
                  className="button secondary"
                  to={`/documents?upload=1&case=${c.id}`}
                >
                  <Upload size={14} />
                  {t("Upload a document")}
                </Link>
                <Link
                  className="button secondary"
                  to={`/tasks?new=1&case=${c.id}`}
                >
                  <Plus size={14} />
                  {t("Create a task")}
                </Link>
                {!["Closed", "Archived"].includes(c.status) && (
                  <Button variant="ghost" onClick={() => setArchive(true)}>
                    <Archive size={14} />
                    {t("Close or archive case")}
                  </Button>
                )}
              </div>
            </div>
          )}
          {tab === "Hearing history" && (
            <>
              <div className="notice">
                <Info size={16} />
                {t(
                  "A chronological record of every update. New entries never overwrite previous hearings.",
                )}
              </div>
              <div className="timeline">
                {[...c.history]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((h) => (
                    <article className="timeline-entry" key={h.id}>
                      <div className="eyebrow" style={{ fontSize: 9 }}>
                        {formatDate(h.date)}
                      </div>
                      <h3>{h.proceeding}</h3>
                      <p>{h.notes || t("No additional notes.")}</p>
                      <Badge tone="info">
                        {t("Next: {{date}}", { date: formatDate(h.next) })}
                      </Badge>
                      <small>
                        {t("Added by {{author}} · {{date}}", {
                          author: h.author,
                          date: formatDate(h.created),
                        })}
                      </small>
                    </article>
                  ))}
              </div>
              {!c.history.length && (
                <EmptyState
                  title={t("A fresh start")}
                  description={t(
                    "Add the first hearing update to begin a chronological record.",
                  )}
                />
              )}
              <Button variant="secondary" onClick={() => setHearingModal(true)}>
                <Plus size={14} />
                {t("Add hearing update")}
              </Button>
            </>
          )}
          {tab === "Documents" && (
            <>
              <div className="header-actions" style={{ marginBottom: 20 }}>
                <Link
                  to={`/documents?upload=1&case=${c.id}`}
                  className="button primary"
                >
                  <Upload size={14} />
                  {t("Upload document")}
                </Link>
                <TextLink to={`/documents?case=${c.id}`}>
                  {t("Open document library")}
                </TextLink>
              </div>
              {documents.map((d) => (
                <div
                  key={d.id}
                  className="member-row record-card"
                  data-tone={d.sample ? "pending" : "closed"}
                >
                  <FileText size={24} />
                  <div>
                    <h3>{d.name}</h3>
                    <p>
                      {t(d.category)} · {formatDate(d.date)} ·{" "}
                      {d.sample ? t("Sample document") : t("Local file")}
                    </p>
                  </div>
                  <Link
                    className="button secondary"
                    to={`/documents?case=${c.id}`}
                  >
                    {t("View")}
                  </Link>
                </div>
              ))}
              {!documents.length && (
                <EmptyState
                  title={t("A place for every document")}
                  description={t(
                    "Upload a court order, petition, or supporting file for this case.",
                  )}
                />
              )}
            </>
          )}
          {tab === "Tasks" && (
            <>
              <div className="header-actions" style={{ marginBottom: 20 }}>
                <Link
                  className="button primary"
                  to={`/tasks?new=1&case=${c.id}`}
                >
                  <Plus size={14} />
                  {t("Add task")}
                </Link>
              </div>
              {tasks.map((task) => (
                <div
                  className="task-item record-card"
                  key={task.id}
                  data-tone={
                    actionHighlight(task.done, task.due, todayISO()).tone
                  }
                >
                  <CheckRow
                    checked={task.done}
                    onChange={() =>
                      update((d) => ({
                        ...d,
                        tasks: d.tasks.map((x) =>
                          x.id === task.id ? { ...x, done: !x.done } : x,
                        ),
                      }))
                    }
                  >
                    {task.title}
                  </CheckRow>
                  <div className="task-meta">
                    <span>
                      {task.assignee} · {formatDate(task.due)}
                    </span>
                    <span className="record-badges">
                      <ActionStatus done={task.done} due={task.due} />
                      <Badge>{task.priority}</Badge>
                    </span>
                  </div>
                </div>
              ))}
              {!tasks.length && (
                <EmptyState
                  title={t("Nothing left on the list")}
                  description={t(
                    "Create a task to track the next step for this case.",
                  )}
                />
              )}
            </>
          )}
          {tab === "Access & collaboration" && (
            <>
              <div className="notice">
                <ShieldCheck size={16} />
                {t(
                  "This preview shows sample access. A case invitation never grants access to unrelated cases. Real invitations and permission enforcement require a connected backend.",
                )}
              </div>
              <h3 style={{ marginBottom: 15 }}>{t("People on this case")}</h3>
              {data.members
                .filter((m) => m.role === "Owner" || m.name === c.advocate)
                .map((m, i) => (
                  <div
                    className="member-row record-card"
                    key={m.id}
                    data-tone={m.status.toLowerCase()}
                  >
                    <Avatar name={m.name} index={i} />
                    <div>
                      <h3>{m.name}</h3>
                      <p>{m.email}</p>
                    </div>
                    <Badge>{m.role}</Badge>
                  </div>
                ))}
              <div style={{ marginTop: 22 }}>
                <Link to="/team" className="button secondary">
                  <Users size={14} />
                  {t("Manage collaboration")}
                </Link>
              </div>
            </>
          )}
        </div>
      </Panel>
      {hearingModal && (
        <Modal
          title={t("Add a hearing update")}
          description={t(
            "{{number}} · Keep a clear record of today’s progress.",
            { number: c.number },
          )}
          onClose={() => setHearingModal(false)}
        >
          <form onSubmit={addHearing}>
            <div className="form-grid">
              <Field label={t("Hearing date *")}>
                <input
                  type="date"
                  required
                  value={entry.date}
                  onChange={(e) => setEntry({ ...entry, date: e.target.value })}
                />
              </Field>
              <Field label={t("Next hearing date")}>
                <input
                  type="date"
                  min={entry.date}
                  value={entry.next}
                  onChange={(e) => setEntry({ ...entry, next: e.target.value })}
                />
              </Field>
              <Field label={t("Step / proceeding *")} className="full">
                <input
                  required
                  value={entry.proceeding}
                  onChange={(e) =>
                    setEntry({ ...entry, proceeding: e.target.value })
                  }
                  placeholder={t("e.g. Witness examination")}
                />
              </Field>
              <Field label={t("Notes / outcome")} className="full">
                <textarea
                  value={entry.notes}
                  onChange={(e) =>
                    setEntry({ ...entry, notes: e.target.value })
                  }
                  placeholder={t("What happened at this hearing?")}
                />
              </Field>
            </div>
            <div className="form-actions">
              <Button
                variant="secondary"
                type="button"
                onClick={() => setHearingModal(false)}
              >
                {t("Cancel")}
              </Button>
              <Button type="submit">{t("Add to history")}</Button>
            </div>
          </form>
        </Modal>
      )}
      {archive && (
        <Modal
          title={t("Keep the record. Close the chapter.")}
          description={t(
            "Closing or archiving removes this case from the active allowance. All documents and hearing history stay available.",
          )}
          onClose={() => setArchive(false)}
        >
          <div className="form-actions">
            {(["Closed", "Archived"] as const).map((status) => (
              <Button
                key={status}
                variant={status === "Closed" ? "primary" : "secondary"}
                onClick={() => {
                  update((d) => ({
                    ...d,
                    cases: d.cases.map((x) =>
                      x.id === id ? { ...x, status, updated: todayISO() } : x,
                    ),
                  }));
                  log(`${c.number} marked ${status.toLowerCase()}`);
                  notify(
                    t(
                      status === "Closed"
                        ? "Case closed. All records preserved."
                        : "Case archived. All records preserved.",
                    ),
                  );
                  setArchive(false);
                }}
              >
                {status === "Closed" ? t("Close case") : t("Archive case")}
              </Button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
