import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownToLine,
  ArrowRight,
  Bell,
  BriefcaseBusiness,
  CalendarCheck2,
  CalendarDays,
  CheckSquare,
  ChevronRight,
  CircleCheck,
  Clock3,
  FileText,
  Landmark,
  Leaf,
  Plus,
} from "lucide-react";
import { useWorkspace, useWorkspaceActions } from "../store";
import { formatDate, formatTime, offsetDate, todayISO } from "../data/demo";
import { dashboardGreeting } from "../data/dates";
import {
  Avatar,
  Badge,
  CheckRow,
  EmptyState,
  PageHeader,
  Panel,
  TextLink,
} from "../components/ui";
import { MiniCalendar } from "../components/Calendar";
import { actionHighlight, activeLimit, PLANS, profileFields } from "../domain";
import { ActionStatus } from "../components/ActionStatus";
import { formatNumber } from "../i18n/format";
export function Dashboard() {
  const { t } = useTranslation("dashboard");
  const data = useWorkspace(
    "cases",
    "tasks",
    "profile",
    "activity",
    "members",
    "plan",
  );
  const { update } = useWorkspaceActions();
  const [period, setPeriod] = useState("Today");
  const today = todayISO();
  const active = data.cases.filter((c) =>
    ["Active", "Pending"].includes(c.status),
  );
  const todays = active.filter((c) => c.hearing === today);
  const upcoming = active.filter(
    (c) => c.hearing > today && c.hearing <= offsetDate(7),
  );
  const hearings = (
    period === "Today"
      ? todays
      : period === "Tomorrow"
        ? active.filter((c) => c.hearing === offsetDate(1))
        : [...todays, ...upcoming]
  ).sort((a, b) =>
    `${a.hearing}${a.time}`.localeCompare(`${b.hearing}${b.time}`),
  );
  const pending = data.tasks.filter((t) => !t.done);
  const stats = [
    {
      label: "Active cases",
      value: active.length,
      icon: BriefcaseBusiness,
      detail: t("Across {{total}} courts", {
        total: formatNumber(new Set(active.map((c) => c.court)).size),
      }),
      highlight: "Your practice, organized",
      path: "/cases",
    },
    {
      label: "Today’s hearings",
      value: todays.length,
      icon: CalendarCheck2,
      detail: "All set for your day",
      highlight: todays.length
        ? t("Next at {{time}}", { time: formatTime(todays[0].time) })
        : "Your calendar is clear",
      path: "/calendar",
    },
    {
      label: "Upcoming hearings",
      value: upcoming.length,
      icon: CalendarDays,
      detail: "In the next 7 days",
      highlight: "Stay one step ahead",
      path: "/calendar",
    },
    {
      label: "Pending tasks",
      value: pending.length,
      icon: CheckSquare,
      detail: t("{{total}} need your attention", {
        total: formatNumber(pending.filter((task) => task.due <= today).length),
      }),
      highlight: "A little focus goes a long way",
      path: "/tasks",
    },
  ];
  return (
    <>
      <PageHeader
        className="dashboard-header"
        eyebrow={t("YOUR DAY, AT A GLANCE")}
        title={t(dashboardGreeting(new Date()), {
          name: data.profile.name.split(" ")[0],
        })}
        description={t("Here’s what’s happening in your practice today.")}
        actions={
          <>
            <div className="greeting-date">
              <CalendarDays size={13} />
              {formatDate(today, {
                weekday: "short",
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </div>
            <div className="greeting-actions">
              <Link className="button secondary" to="/reminders?new=1">
                <Bell size={14} />
                {t("Set reminder")}
              </Link>
              <Link
                className="button primary"
                to="/cases/new"
                aria-label={t("Add new case")}
              >
                <Plus size={15} />
                {t("Add new case")}
              </Link>
            </div>
          </>
        }
      />
      <div className="stats-grid">
        {stats.map(
          ({ label, value, icon: Icon, detail, highlight, path }, i) => (
            <Link key={label} to={path} className="panel stat-card">
              <div className="stat-top">
                <span className="stat-label">{t(label)}</span>
                <span className={`stat-icon ${i % 2 ? "gold" : ""}`}>
                  <Icon size={17} />
                </span>
              </div>
              <div className="stat-number">
                {formatNumber(value, { minimumIntegerDigits: 2 })}
              </div>
              <div
                style={{
                  fontSize: 9,
                  color: "#86917d",
                  marginTop: -8,
                  marginBottom: 12,
                }}
              >
                {t(detail)}
              </div>
              <div className="stat-bottom">
                <span className="highlight">{t(highlight)}</span>
                <ArrowRight size={12} />
              </div>
            </Link>
          ),
        )}
      </div>
      <div className="dashboard-grid">
        <div className="dashboard-left">
          <Panel
            title={t("Upcoming hearings")}
            meta={
              <span className="count">{formatNumber(hearings.length)}</span>
            }
            action={<TextLink to="/calendar">{t("View all")}</TextLink>}
          >
            <div className="hearing-toolbar">
              <div className="segmented">
                {["Today", "Tomorrow", "This week"].map((p) => (
                  <button
                    key={p}
                    onClick={() => setPeriod(p)}
                    className={period === p ? "active" : ""}
                  >
                    {t(p)}
                  </button>
                ))}
              </div>
              <span>
                {formatDate(today, { day: "numeric", month: "short" })}
              </span>
            </div>
            <div className="hearing-list">
              {hearings.length ? (
                hearings.slice(0, 4).map((c) => (
                  <Link
                    to={`/cases/${c.id}`}
                    className="hearing-row"
                    key={c.id}
                  >
                    <div className="hearing-time">
                      <strong>{formatTime(c.time).split(" ")[0]}</strong>
                      <small>
                        {period === "Today"
                          ? formatTime(c.time).split(" ")[1]
                          : formatDate(c.hearing, {
                              day: "numeric",
                              month: "short",
                            })}
                      </small>
                    </div>
                    <div className="hearing-info">
                      <div className="case-number">
                        {c.number}{" "}
                        <span style={{ color: "#adb59e" }}>
                          {" "}
                          · {c.proceeding}
                        </span>
                      </div>
                      <h3>
                        {c.party}{" "}
                        <span className="muted" style={{ fontWeight: 400 }}>
                          {t("vs.")}
                        </span>{" "}
                        {c.opposite}
                      </h3>
                      <p>
                        <Landmark size={10} />
                        {c.court}
                      </p>
                    </div>
                    <Badge tone={c.type.toLowerCase()}>{c.type}</Badge>
                    <ChevronRight size={13} color="#9aa58f" />
                  </Link>
                ))
              ) : (
                <EmptyState
                  title={t("A clear calendar")}
                  description={t(
                    "No hearings in this period. Your next dates will appear here.",
                  )}
                />
              )}
            </div>
            <div className="hearing-footer">
              <span>
                <Clock3 size={10} /> &nbsp;
                {t("All times in Bangladesh Standard Time")}
              </span>
              <TextLink to="/calendar">{t("Open calendar")}</TextLink>
            </div>
          </Panel>
          <Panel
            title={t("Recently updated cases")}
            action={<TextLink to="/cases">{t("All cases")}</TextLink>}
          >
            <div className="table-wrap">
              <table className="compact-table themed-table">
                <thead>
                  <tr>
                    <th>{t("CASE & PARTIES")}</th>
                    <th className="court-cell">{t("CASE TYPE")}</th>
                    <th>{t("NEXT HEARING")}</th>
                    <th>{t("STATUS")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.cases.slice(0, 4).map((c) => (
                    <tr key={c.id} data-tone={c.status.toLowerCase()}>
                      <td>
                        <Link to={`/cases/${c.id}`} className="case-title">
                          {c.number}
                        </Link>
                        <span className="subtext">{c.party}</span>
                      </td>
                      <td className="court-cell">{t(c.type)}</td>
                      <td>
                        <span className="cell-date">
                          <CalendarDays size={11} />
                          {formatDate(c.hearing, {
                            day: "2-digit",
                            month: "short",
                          })}
                        </span>
                        <span className="subtext">{formatTime(c.time)}</span>
                      </td>
                      <td>
                        <Badge>{c.status}</Badge>
                      </td>
                      <td>
                        <Link
                          to={`/cases/${c.id}`}
                          aria-label={t("Open {{number}}", {
                            number: c.number,
                          })}
                        >
                          <ChevronRight size={13} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mobile-recent-cases">
              {data.cases.slice(0, 4).map((c) => (
                <Link
                  to={`/cases/${c.id}`}
                  className="mobile-case-card record-card"
                  data-tone={c.status.toLowerCase()}
                  key={c.id}
                >
                  <div className="case-card-top">
                    <strong>{c.number}</strong>
                    <Badge>{c.status}</Badge>
                  </div>
                  <h3>{c.party}</h3>
                  <div className="case-card-footer">
                    <span>
                      <CalendarDays size={11} />{" "}
                      {formatDate(c.hearing, {
                        day: "numeric",
                        month: "short",
                      })}{" "}
                      · {formatTime(c.time)}
                    </span>
                    <ArrowRight size={14} />
                  </div>
                </Link>
              ))}
            </div>
            {!data.cases.length && (
              <EmptyState
                title={t("Your first case starts here")}
                description={t(
                  "Add a case to keep its dates, documents, and updates together.",
                )}
                action={
                  <Link to="/cases/new" className="button primary">
                    {t("Add your first case")}
                  </Link>
                }
              />
            )}
            <div className="table-footer">
              <span>{t("Every detail, right where you left it.")}</span>
              <span>
                {t("{{total}} total cases", {
                  total: formatNumber(data.cases.length),
                })}
              </span>
            </div>
          </Panel>
          <div className="bottom-grid" style={{ marginTop: 0 }}>
            <Panel
              title={t("Recent activity")}
              action={<span className="badge">{t("Workspace")}</span>}
            >
              <div style={{ paddingBottom: 9 }}>
                {data.activity.slice(0, 3).map((a, i) => (
                  <div className="activity-row" key={a.id}>
                    <span className="activity-dot">
                      {i === 1 ? (
                        <FileText size={12} />
                      ) : (
                        <CircleCheck size={12} />
                      )}
                    </span>
                    <div>
                      <p>{a.text}</p>
                      <small>
                        {formatDate(a.date, { day: "numeric", month: "short" })}{" "}
                        {t("\u00B7 Demo activity")}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
            <Panel
              title={t("Team at a glance")}
              action={
                <Link to="/team" aria-label={t("View team")}>
                  <ArrowRight size={14} />
                </Link>
              }
            >
              <div style={{ paddingBottom: 16 }}>
                {data.members
                  .filter((m) => m.status === "Active")
                  .map((m, i) => (
                    <div className="workload-row" key={m.id}>
                      <Avatar name={m.name} index={i} />
                      <div>
                        <strong>{m.name}</strong>
                        <br />
                        <small>{t(m.role)}</small>
                      </div>
                      <span style={{ fontSize: 9, color: "#7b8d6c" }}>
                        {t("{{total}} cases", {
                          total: formatNumber(
                            data.cases.filter(
                              (c) =>
                                c.advocate === m.name && c.status === "Active",
                            ).length,
                          ),
                        })}
                      </span>
                    </div>
                  ))}
              </div>
            </Panel>
          </div>
        </div>
        <div className="dashboard-right">
          {["Free", "Starter"].includes(data.plan) && (
            <Panel title={t("A little more room to grow")}>
              <div className="panel-body">
                <p style={{ fontSize: 12 }}>
                  {t(
                    "Complete your profile to qualify for {{total}} active cases after validation.",
                    { total: formatNumber(data.plan === "Free" ? 3 : 50) },
                  )}
                </p>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${profileFields(data.profile).filter(Boolean).length * 20}%`,
                    }}
                  />
                </div>
                <p style={{ fontSize: 11, marginBottom: 14 }}>
                  {t(
                    "{{provided}} of 5 fields provided · Current limit: {{limit}}",
                    {
                      provided: formatNumber(
                        profileFields(data.profile).filter(Boolean).length,
                      ),
                      limit: formatNumber(
                        activeLimit(
                          PLANS.advocate.find((p) => p.name === data.plan)!,
                          data.profile,
                        ),
                      ),
                    },
                  )}
                </p>
                <TextLink to="/profile">{t("Review missing fields")}</TextLink>
              </div>
            </Panel>
          )}
          <MiniCalendar />
          <Panel
            title={t("Pending tasks")}
            meta={<span className="count">{formatNumber(pending.length)}</span>}
            action={<TextLink to="/tasks">{t("View all")}</TextLink>}
          >
            <div className="task-list">
              {data.tasks.slice(0, 3).map((task) => (
                <div
                  className="task-item record-card"
                  key={task.id}
                  data-tone={actionHighlight(task.done, task.due, today).tone}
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
                      {task.due === today
                        ? t("Due today")
                        : formatDate(task.due, {
                            day: "numeric",
                            month: "short",
                          })}
                    </span>
                    <span className="record-badges">
                      <ActionStatus done={task.done} due={task.due} />
                      <Badge>{task.priority}</Badge>
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="task-footer">
              <Link to="/tasks?new=1" className="text-link">
                <Plus size={12} />
                {t("Create a task")}
              </Link>
            </div>
          </Panel>
          <div className="chamber-note">
            <div
              className="eyebrow"
              style={{ fontSize: 8, letterSpacing: 1.4 }}
            >
              {t("A MORE CONNECTED PRACTICE")}
            </div>
            <h3>{t("Great work happens together.")}</h3>
            <p>
              {t(
                "Keep your team on the same page. Share a case, assign a task, move forward.",
              )}
            </p>
            <TextLink to="/team">{t("Meet your team")}</TextLink>
            <Leaf size={65} />
          </div>
          <Link className="button secondary" to="/documents?upload=1">
            <ArrowDownToLine size={14} />
            {t("Upload a document")}
          </Link>
        </div>
      </div>
    </>
  );
}
