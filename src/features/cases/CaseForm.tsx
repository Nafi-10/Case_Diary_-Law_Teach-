import { formatNumber } from "../../i18n/format";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Info, Plus, ShieldCheck } from "lucide-react";
import {
  Button,
  CheckRow,
  EmptyState,
  Field,
  PageHeader,
} from "../../components/ui";
import {
  activeLimit,
  wouldExceedCaseLimit,
  PLANS,
  validateDocuments,
} from "../../domain";
import { todayISO, uid } from "../../data/demo";
import { useWorkspace, useWorkspaceActions, useAppActions } from "../../store";
import type { CaseRecord } from "../../types";
import { statuses } from "./statuses";
import { emptyCase } from "./emptyCase";
import { BriefcaseIcon } from "./BriefcaseIcon";

export function CaseForm() {
  const { t } = useTranslation("cases");
  const { id } = useParams();
  const data = useWorkspace("cases", "profile", "plan", "members");
  const { update, log } = useWorkspaceActions();
  const { notify } = useAppActions();
  const navigate = useNavigate();
  const existing = data.cases.find((c) => c.id === id);
  const [values, setValues] = useState<CaseRecord>(() =>
    existing
      ? { ...existing }
      : {
          ...emptyCase(),
          advocate: data.profile.name,
        },
  );
  const [error, setError] = useState("");
  const [remind, setRemind] = useState(true);
  const [previousDate, setPreviousDate] = useState(
    existing?.history.at(-1)?.date || "",
  );
  const [previousNotes, setPreviousNotes] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const change = (key: keyof CaseRecord, value: string) =>
    setValues((v) => ({ ...v, [key]: value }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const plan = PLANS.advocate.find((p) => p.name === data.plan)!;
    if (
      wouldExceedCaseLimit(data.cases, values, activeLimit(plan, data.profile))
    ) {
      setError(
        "Your active-case allowance is full. Choose another plan or close a completed case. Existing records are preserved.",
      );
      return;
    }
    if (
      !values.number.trim() ||
      !values.party.trim() ||
      !values.opposite.trim() ||
      !values.court.trim()
    ) {
      setError("Enter the case number, court, and both party names.");
      return;
    }
    if (
      data.cases.some(
        (c) =>
          c.id !== id &&
          c.number.trim().toLowerCase() === values.number.trim().toLowerCase(),
      )
    ) {
      setError("This case number already exists in your workspace.");
      return;
    }
    const fileError = validateDocuments(files);
    if (fileError) {
      setError(fileError);
      return;
    }
    const record = {
      ...values,
      time: values.hearing ? values.time : "",
      number: values.number.trim(),
      party: values.party.trim(),
      opposite: values.opposite.trim(),
      updated: todayISO(),
      history:
        !existing && previousDate
          ? [
              {
                id: uid(),
                date: previousDate,
                proceeding: t("Previous hearing"),
                notes: previousNotes,
                next: values.hearing,
                author: data.profile.name,
                created: new Date().toISOString(),
              },
            ]
          : values.history,
    };
    update((d) => ({
      ...d,
      cases: existing
        ? d.cases.map((c) => (c.id === id ? record : c))
        : [record, ...d.cases],
      reminders:
        remind && values.hearing && !existing
          ? [
              {
                id: uid(),
                title: t("Prepare for {{number}}", { number: record.number }),
                caseId: record.id,
                date: record.hearing,
                time: "09:00",
                done: false,
              },
              ...d.reminders,
            ]
          : d.reminders,
      documents: [
        ...files.map((file) => ({
          id: uid(),
          name: file.name,
          caseId: record.id,
          category: "Other",
          size: file.size,
          date: todayISO(),
          uploader: data.profile.name,
          file,
          mime: file.type,
        })),
        ...d.documents,
      ],
    }));
    log(`${existing ? "Updated" : "Added"} case ${record.number}`);
    notify(
      t(
        existing
          ? "{{number}} updated in this demo workspace."
          : "{{number}} created in this demo workspace.",
        { number: record.number },
      ),
    );
    navigate(`/cases/${record.id}`);
  };
  if (id && !existing)
    return (
      <EmptyState
        title={t("Case not found")}
        description={t(
          "This case is not available in the current demo workspace.",
        )}
        action={
          <Link className="button secondary" to="/cases">
            {t("Back to cases")}
          </Link>
        }
      />
    );
  return (
    <>
      <Link
        to={existing ? `/cases/${id}` : "/cases"}
        className="text-link"
        style={{ marginBottom: 20 }}
      >
        <ArrowLeft size={13} />
        {existing ? t("Back to case") : t("Back to my cases")}
      </Link>
      <PageHeader
        eyebrow={t("MAKE ROOM FOR WHAT MATTERS")}
        title={existing ? t("Edit case") : t("Add a new case")}
        description={t(
          "Start with the essentials. You can add more details as your case progresses.",
        )}
      />
      <div className="form-layout">
        <form onSubmit={submit}>
          <div className="notice">
            <Info size={16} />
            <span>
              {t(
                "This demo saves on this device when browser storage is available. Check the storage status before leaving. Use sample information only.",
              )}
            </span>
          </div>
          {error && (
            <div className="notice warning" role="alert">
              {t(error)}
            </div>
          )}
          <section className="panel form-section">
            <div className="section-heading">
              <span className="section-number">
                {formatNumber(1, { minimumIntegerDigits: 2 })}
              </span>
              <div>
                <h2>{t("Basic case information")}</h2>
                <p>{t("The details that identify this matter.")}</p>
              </div>
            </div>
            <div className="form-grid">
              <Field label={t("Case number *")}>
                <input
                  required
                  value={values.number}
                  onChange={(e) => change("number", e.target.value)}
                  placeholder={t("e.g. TS 145/2026")}
                />
              </Field>
              <Field label={t("Court *")}>
                <input
                  required
                  list="courts"
                  value={values.court}
                  onChange={(e) => change("court", e.target.value)}
                  placeholder={t("Select or enter a court")}
                />
                <datalist id="courts">
                  {[...new Set(data.cases.map((c) => c.court))].map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </Field>
              <Field label={t("Case type")}>
                <select
                  value={values.type}
                  onChange={(e) => change("type", e.target.value)}
                >
                  {[
                    "Civil",
                    "Criminal",
                    "Family",
                    "Labour",
                    "Commercial",
                    "Other",
                  ].map((type) => (
                    <option key={type} value={type}>
                      {t(type)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("Status")}>
                <select
                  value={values.status}
                  onChange={(e) => change("status", e.target.value)}
                >
                  {statuses.map((s) => (
                    <option key={s} value={s}>
                      {t(s)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("Filing date")}>
                <input
                  type="date"
                  value={values.filed}
                  onChange={(e) => change("filed", e.target.value)}
                />
              </Field>
            </div>
          </section>
          <section className="panel form-section">
            <div className="section-heading">
              <span className="section-number">
                {formatNumber(2, { minimumIntegerDigits: 2 })}
              </span>
              <div>
                <h2>{t("The people involved")}</h2>
                <p>
                  {t(
                    "Party and opposite party, just as they appear on the record.",
                  )}
                </p>
              </div>
            </div>
            <div className="form-grid">
              <Field label={t("Party name *")} hint={t("Party Name (P.M.)")}>
                <input
                  required
                  value={values.party}
                  onChange={(e) => change("party", e.target.value)}
                  placeholder={t("Full name or organization")}
                />
              </Field>
              <Field
                label={t("Opposite party name *")}
                hint={t("Opposite Party Name (Opposite P.M.)")}
              >
                <input
                  required
                  value={values.opposite}
                  onChange={(e) => change("opposite", e.target.value)}
                  placeholder={t("Full name or organization")}
                />
              </Field>
              <Field
                label={t("Responsible advocate / team member")}
                className="full"
              >
                <input
                  list="advocates"
                  value={values.advocate}
                  onChange={(e) => change("advocate", e.target.value)}
                  placeholder={t("Name of the person handling this case")}
                />
                <datalist id="advocates">
                  {data.members.map((m) => (
                    <option key={m.id} value={m.name} />
                  ))}
                </datalist>
              </Field>
            </div>
          </section>
          <section className="panel form-section">
            <div className="section-heading">
              <span className="section-number">
                {formatNumber(3, { minimumIntegerDigits: 2 })}
              </span>
              <div>
                <h2>{t("The next hearing")}</h2>
                <p>{t("A clear view of what comes next.")}</p>
              </div>
            </div>
            <div className="form-grid">
              <Field
                label={t("Previous hearing date")}
                hint={
                  existing
                    ? t(
                        "Recorded hearing history is preserved. Add new entries from the case workspace.",
                      )
                    : t(
                        "Optional. Adds the previous date to the hearing history.",
                      )
                }
              >
                <input
                  type="date"
                  value={previousDate}
                  readOnly={Boolean(existing)}
                  max={values.hearing || undefined}
                  onChange={(e) => setPreviousDate(e.target.value)}
                />
              </Field>
              <Field label={t("Next hearing date")}>
                <input
                  type="date"
                  value={values.hearing}
                  min={!existing ? previousDate || undefined : undefined}
                  onChange={(e) => change("hearing", e.target.value)}
                />
              </Field>
              <Field label={t("Hearing time (Bangladesh)")}>
                <input
                  type="time"
                  disabled={!values.hearing}
                  value={values.hearing ? values.time : ""}
                  onChange={(e) => change("time", e.target.value)}
                />
              </Field>
              <Field label={t("Step / proceeding")} className="full">
                <input
                  value={values.proceeding}
                  onChange={(e) => change("proceeding", e.target.value)}
                  placeholder={t("e.g. Argument hearing, witness examination")}
                />
              </Field>
              {!existing && (
                <div className="full">
                  <CheckRow
                    checked={remind}
                    onChange={() => setRemind(!remind)}
                  >
                    {t(
                      "Add an in-app preparation reminder at 9:00 AM on the hearing date",
                    )}
                  </CheckRow>
                </div>
              )}
              {!existing && previousDate && (
                <Field label={t("Previous hearing notes")} className="full">
                  <textarea
                    value={previousNotes}
                    onChange={(e) => setPreviousNotes(e.target.value)}
                    placeholder={t(
                      "Record the proceeding or outcome from the previous date…",
                    )}
                  />
                </Field>
              )}
              {existing && (
                <div className="notice full" style={{ marginBottom: 0 }}>
                  {t(
                    "Previous hearing records are preserved. Add a dated hearing update from the case workspace to record a proceeding or outcome.",
                  )}
                </div>
              )}
            </div>
          </section>
          <section className="panel form-section">
            <div className="section-heading">
              <span className="section-number">
                {formatNumber(4, { minimumIntegerDigits: 2 })}
              </span>
              <div>
                <h2>{t("Documents & notes")}</h2>
                <p>{t("Keep the supporting details close.")}</p>
              </div>
            </div>
            <div className="form-grid">
              <Field
                label={t("Supporting documents")}
                hint={t(
                  "Up to 10 MB per file. Saves on this device when browser storage is available.",
                )}
                className="full"
              >
                <input
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.txt"
                  onChange={(e) => setFiles(Array.from(e.target.files || []))}
                />
              </Field>
              <Field label={t("Private case notes")} className="full">
                <textarea
                  value={values.notes}
                  onChange={(e) => change("notes", e.target.value)}
                  placeholder={t(
                    "Add helpful context, client instructions, or points to remember…",
                  )}
                />
              </Field>
            </div>
          </section>
          <div className="form-actions">
            <Link
              to={existing ? `/cases/${id}` : "/cases"}
              className="button secondary"
            >
              {t("Cancel")}
            </Link>
            <Button type="submit">
              <Plus size={14} />
              {existing ? t("Save changes") : t("Create case")}
            </Button>
          </div>
        </form>
        <aside className="panel sticky-panel">
          <span className="stat-icon gold">
            <BriefcaseIcon />
          </span>
          <h3 style={{ marginTop: 17 }}>
            {t("A well-kept diary starts here.")}
          </h3>
          <p>
            {t(
              "Add the essentials now. Documents, hearing updates, and collaborators can be added at any time.",
            )}
          </p>
          <div className="notice" style={{ margin: 0 }}>
            <ShieldCheck size={17} />
            <span>
              {t(
                "Only this workspace’s sample members appear in this demo. Real access control requires a backend.",
              )}
            </span>
          </div>
          <div style={{ fontSize: 10, color: "#8a967e", marginTop: 20 }}>
            {t("Fields marked * are required.")}
          </div>
        </aside>
      </div>
    </>
  );
}
