import { formatNumber } from "../../i18n/format";
import { Trans, useTranslation } from "react-i18next";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Info,
  Plus,
} from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  PageHeader,
  Panel,
} from "../../components/ui";
import { dateKey, monthDates } from "../../components/Calendar";
import { useWorkspace } from "../../store";
import { formatDate, formatTime, offsetDate, todayISO } from "../../data/demo";
import { PagedItems } from "../../components/PagedItems";
import { ReminderModal } from "../reminders/ReminderModal";

export function CalendarPage() {
  const { t } = useTranslation("calendar");
  const data = useWorkspace("cases", "reminders", "tasks");
  const [params] = useSearchParams();
  const [selected, setSelected] = useState(params.get("date") || todayISO());
  const month = new Date(`${selected}T12:00:00`);
  const [view, setView] = useState("Month");
  const [reminder, setReminder] = useState(false);
  const [sidebarTab, setSidebarTab] = useState("Schedule");
  const cases = data.cases.filter(
    (c) => ["Active", "Pending"].includes(c.status) && c.hearing,
  );
  const reminders = data.reminders.filter((r) => !r.done);
  const selectedCases = cases
    .filter((c) => c.hearing === selected)
    .sort((a, b) => a.time.localeCompare(b.time));
  const selectedReminders = reminders.filter((r) => r.date === selected);
  const hearingCount = (count: number) =>
    t(count === 1 ? "{{total}} hearing" : "{{total}} hearings", {
      total: formatNumber(count),
    });
  const reminderCount = (count: number) =>
    t(count === 1 ? "{{total}} reminder" : "{{total}} reminders", {
      total: formatNumber(count),
    });
  const weekStart = offsetDate(
    -(new Date(`${selected}T12:00:00`).getDay() + 6) % 7,
    selected,
  );
  const agendaCases = cases
    .filter((c) =>
      view === "Day"
        ? c.hearing === selected
        : c.hearing >= weekStart && c.hearing <= offsetDate(6, weekStart),
    )
    .sort(
      (a, b) =>
        a.hearing.localeCompare(b.hearing) || a.time.localeCompare(b.time),
    );
  const move = (dir: number) => {
    if (view === "Month") {
      const next = new Date(month.getFullYear(), month.getMonth() + dir, 1);
      setSelected(dateKey(next));
    } else {
      setSelected(offsetDate(dir * (view === "Week" ? 7 : 1), selected));
    }
  };
  const agenda = (rows: typeof cases) => (
    <div className="agenda-list">
      {rows.map((c) => (
        <Link className="agenda-item" key={c.id} to={`/cases/${c.id}`}>
          <div className="date-block">
            {formatDate(c.hearing, { month: "short" })}
            <strong>{formatDate(c.hearing, { day: "numeric" })}</strong>
          </div>
          <div>
            <h3>
              {t("{{party}} vs. {{opposite}}", {
                party: c.party,
                opposite: c.opposite,
              })}
            </h3>
            <p>
              {c.number} · {c.proceeding}
            </p>
            <p>
              {formatTime(c.time)} · {c.court}
            </p>
          </div>
        </Link>
      ))}
      {!rows.length && (
        <EmptyState
          title={t("Room to breathe")}
          description={t("No hearings scheduled for this period.")}
        />
      )}
    </div>
  );
  return (
    <div className="calendar-page viewport-page">
      <PageHeader
        eyebrow={t("STAY ONE STEP AHEAD")}
        title={t("Hearing calendar")}
        description={t("Select a date to see its hearings and reminders.")}
        actions={
          <Button onClick={() => setReminder(true)}>
            <Plus size={14} />
            {t("Create reminder")}
          </Button>
        }
      />
      <div className="calendar-layout">
        <Panel className="calendar-main">
          <div className="panel-header">
            <div className="calendar-nav">
              <span style={{ fontSize: 18 }}>
                {formatDate(selected, { month: "long", year: "numeric" })}
              </span>
              <div style={{ marginLeft: 20 }}>
                <button
                  className="icon-button"
                  aria-label={t("Previous calendar period")}
                  onClick={() => move(-1)}
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  className="icon-button"
                  aria-label={t("Next calendar period")}
                  onClick={() => move(1)}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
            <div className="header-actions">
              <Button
                variant="secondary"
                className="small"
                onClick={() => setSelected(todayISO())}
              >
                {t("Today")}
              </Button>
              <div className="segmented">
                {["Month", "Week", "Day"].map((v) => (
                  <button
                    key={v}
                    aria-pressed={v === view}
                    className={v === view ? "active" : ""}
                    onClick={() => setView(v)}
                  >
                    {t(v)}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {view === "Month" ? (
            <>
              <div className="full-calendar">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <div className="weekday" key={d}>
                    {t(d)}
                  </div>
                ))}
                {monthDates(month).map((d) => {
                  const key = dateKey(d);
                  const dayCases = cases.filter((c) => c.hearing === key);
                  const dayReminders = reminders.filter((r) => r.date === key);
                  return (
                    <div
                      key={key}
                      className={`calendar-cell ${key === selected ? "selected-day" : ""} ${key === todayISO() ? "today" : ""} ${d.getMonth() !== month.getMonth() ? "outside" : ""}`}
                    >
                      <button
                        aria-label={t("Select {{date}}", {
                          date: formatDate(key),
                        })}
                        className="calendar-date"
                        aria-pressed={selected === key}
                        onClick={() => {
                          setSelected(key);
                          setSidebarTab("Schedule");
                        }}
                      >
                        {formatNumber(d.getDate())}
                      </button>
                      {(dayCases.length > 0 || dayReminders.length > 0) && (
                        <button
                          className="calendar-day-summary"
                          aria-label={t(
                            "{{date}}: {{hearings}}, {{reminders}}. Show schedule",
                            {
                              date: formatDate(key),
                              hearings: hearingCount(dayCases.length),
                              reminders: reminderCount(dayReminders.length),
                            },
                          )}
                          onClick={() => {
                            setSelected(key);
                            setSidebarTab("Schedule");
                          }}
                        >
                          {dayCases.length > 0 && (
                            <span>
                              <i className="legend-dot" />
                              {hearingCount(dayCases.length)}
                            </span>
                          )}
                          {dayReminders.length > 0 && (
                            <span
                              className="day-reminder-count"
                              title={reminderCount(dayReminders.length)}
                            >
                              <i className="legend-dot gold" />
                              <Trans
                                t={t}
                                i18nKey={
                                  dayReminders.length === 1
                                    ? "{{total}} <word>reminder</word>"
                                    : "{{total}} <word>reminders</word>"
                                }
                                values={{
                                  total: formatNumber(dayReminders.length),
                                }}
                                components={{
                                  word: <span className="reminder-word" />,
                                }}
                              />
                            </span>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="mobile-agenda">
                <Field label={t("Select a day")}>
                  <input
                    type="date"
                    value={selected}
                    onChange={(e) =>
                      e.target.value && setSelected(e.target.value)
                    }
                  />
                </Field>
                <div style={{ marginTop: 20 }}>{agenda(selectedCases)}</div>
              </div>
            </>
          ) : (
            <div className="panel-body">
              <Field
                label={
                  view === "Day" ? t("Choose a day") : t("Week containing")
                }
              >
                <input
                  type="date"
                  value={selected}
                  onChange={(e) =>
                    e.target.value && setSelected(e.target.value)
                  }
                />
              </Field>
              <div style={{ marginTop: 22 }}>{agenda(agendaCases)}</div>
              {reminders
                .filter((r) =>
                  view === "Day"
                    ? r.date === selected
                    : r.date >= weekStart && r.date <= offsetDate(6, weekStart),
                )
                .map((r) => (
                  <div className="notice" key={r.id} style={{ marginTop: 15 }}>
                    <Bell size={16} />
                    <Link to="/reminders">
                      {r.title} · {formatDate(r.date)} {formatTime(r.time)}
                    </Link>
                  </div>
                ))}
            </div>
          )}
          <div className="calendar-legend">
            <span>
              <i className="legend-dot" />
              {t("Hearings")}
            </span>
            <span>
              <i className="legend-dot gold" />
              {t("Reminders")}
            </span>
            <span>{t("Bangladesh Standard Time")}</span>
          </div>
        </Panel>
        <div className="calendar-side">
          <div
            className="segmented schedule-tabs"
            aria-label={t("Calendar details")}
          >
            {["Schedule", "Deadlines"].map((tab) => (
              <button
                key={tab}
                className={sidebarTab === tab ? "active" : ""}
                aria-pressed={sidebarTab === tab}
                onClick={() => setSidebarTab(tab)}
              >
                {t(tab)}
              </button>
            ))}
          </div>
          {sidebarTab === "Schedule" ? (
            <Panel
              title={
                selected === todayISO()
                  ? t("Today’s schedule")
                  : formatDate(selected)
              }
              className="calendar-schedule"
            >
              <div className="panel-body">
                <p className="schedule-caption">
                  {t("{{hearings}} · {{reminders}}", {
                    hearings: hearingCount(selectedCases.length),
                    reminders: reminderCount(selectedReminders.length),
                  })}
                </p>
                <PagedItems
                  key={selected}
                  label={t("schedule items")}
                  pageSize={4}
                  empty={
                    <div className="compact-empty">
                      <CalendarDays size={24} />
                      <strong>{t("No events on this date")}</strong>
                      <p>{t("Choose another day or add a reminder.")}</p>
                    </div>
                  }
                  items={[
                    ...selectedCases.map((c) => (
                      <Link
                        to={`/cases/${c.id}`}
                        key={c.id}
                        className="hearing-row"
                      >
                        <div className="hearing-info">
                          <div className="case-number">
                            {formatTime(c.time)} · {c.number}
                          </div>
                          <h3>{c.party}</h3>
                          <p>{c.proceeding}</p>
                        </div>
                        <ChevronRight size={13} />
                      </Link>
                    )),
                    ...selectedReminders.map((r) => (
                      <Link
                        to="/reminders"
                        className="schedule-reminder"
                        key={r.id}
                      >
                        <Bell size={14} />
                        <span>
                          {r.title}
                          <br />
                          {formatTime(r.time)}
                        </span>
                      </Link>
                    )),
                  ]}
                />
              </div>
            </Panel>
          ) : (
            <Panel
              title={t("Upcoming deadlines")}
              className="calendar-schedule"
            >
              <div className="panel-body">
                <PagedItems
                  label={t("deadlines")}
                  pageSize={4}
                  empty={
                    <p className="compact-empty">
                      {t("No outstanding deadlines.")}
                    </p>
                  }
                  items={data.tasks
                    .filter((t) => !t.done)
                    .sort((a, b) => a.due.localeCompare(b.due))
                    .map((t) => (
                      <Link to="/tasks" className="hearing-row" key={t.id}>
                        <div className="hearing-info">
                          <h3>{t.title}</h3>
                          <p>{formatDate(t.due)}</p>
                        </div>
                        <Badge>{t.priority}</Badge>
                      </Link>
                    ))}
                />
              </div>
            </Panel>
          )}
          <div className="calendar-help">
            <Info size={16} />
            {t("Demo reminders stay in this app. Email and SMS are not sent.")}
          </div>
        </div>
      </div>
      {reminder && (
        <ReminderModal
          initialDate={selected}
          onClose={() => setReminder(false)}
        />
      )}
    </div>
  );
}
