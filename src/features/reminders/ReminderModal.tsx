import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Bell } from "lucide-react";
import { Button, Field, Modal } from "../../components/ui";
import { useWorkspaceActions, useAppActions } from "../../store";
import { todayISO, uid } from "../../data/demo";
import { CaseSelect } from "../../components/CaseSelect";

export function ReminderModal({
  onClose,
  initialCase = "",
  initialDate = todayISO(),
}: {
  onClose: () => void;
  initialCase?: string;
  initialDate?: string;
}) {
  const { t } = useTranslation("reminders");
  const { update } = useWorkspaceActions();
  const { notify } = useAppActions();
  const [v, setV] = useState({
    title: "",
    caseId: initialCase,
    date: initialDate,
    time: "09:00",
  });
  return (
    <Modal
      title={t("A little reminder")}
      description={t("Give your future self one less thing to remember.")}
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!v.title.trim()) return;
          update((d) => ({
            ...d,
            reminders: [
              { ...v, title: v.title.trim(), id: uid(), done: false },
              ...d.reminders,
            ],
          }));
          notify(
            t(
              "Reminder added to this demo workspace. No notification will be sent.",
            ),
          );
          onClose();
        }}
      >
        <div className="form-grid">
          <Field
            label={t("What would you like to remember? *")}
            className="full"
          >
            <input
              required
              value={v.title}
              onChange={(e) => setV({ ...v, title: e.target.value })}
              placeholder={t("e.g. Bring original documents")}
            />
          </Field>
          <Field label={t("Related case")} className="full">
            <CaseSelect
              value={v.caseId}
              onChange={(caseId) => setV({ ...v, caseId })}
            />
          </Field>
          <Field label={t("Date *")}>
            <input
              type="date"
              required
              value={v.date}
              onChange={(e) => setV({ ...v, date: e.target.value })}
            />
          </Field>
          <Field label={t("Time (Bangladesh) *")}>
            <input
              type="time"
              required
              value={v.time}
              onChange={(e) => setV({ ...v, time: e.target.value })}
            />
          </Field>
          <Field label={t("Notification preference")} className="full">
            <select value="in-app" onChange={() => {}}>
              <option value="in-app">{t("In-app only")}</option>
              <option value="email" disabled>
                {t("Email — not configured")}
              </option>
              <option value="sms" disabled>
                {t("SMS — not configured")}
              </option>
              <option value="push" disabled>
                {t("Push — not configured")}
              </option>
            </select>
          </Field>
        </div>
        <div className="form-actions">
          <Button variant="secondary" type="button" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button type="submit">
            <Bell size={14} />
            {t("Create reminder")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
