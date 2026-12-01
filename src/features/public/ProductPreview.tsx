import { useTranslation } from "react-i18next";
import { formatNumber } from "../../i18n/format";
import {
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  FolderOpen,
  Leaf,
  Scale,
  Users,
} from "lucide-react";
import { Badge } from "../../components/ui";

export function ProductPreview() {
  const { t } = useTranslation("public");
  return (
    <div
      className="product-preview"
      aria-label={t("Sample Case Diary dashboard preview")}
    >
      <div className="preview-sidebar">
        <Scale size={24} />
        <div />
        <span className="active">
          <BriefcaseBusiness size={13} />
          {t("Overview")}
        </span>
        <span>
          <FolderOpen size={13} />
          {t("My cases")}
        </span>
        <span>
          <CalendarDays size={13} />
          {t("Calendar")}
        </span>
        <span>
          <Users size={13} />
          {t("My team")}
        </span>
        <Leaf className="preview-leaf" size={60} />
      </div>
      <div className="preview-main">
        <div className="preview-bar">
          <span>
            {t("Workspace")} <ChevronRight size={9} /> {t("Dashboard")}
          </span>
          <Badge tone="info">{t("Sample preview")}</Badge>
        </div>
        <div className="preview-greeting">
          <div>
            <small>{t("A CLEARER KIND OF WORKDAY")}</small>
            <h3>{t("Good morning, Ahmed.")}</h3>
          </div>
          <span className="preview-add">{t("+ Add new case")}</span>
        </div>
        <div className="preview-stats">
          {[
            ["Active cases", "24"],
            ["Today’s hearings", "03"],
            ["Pending tasks", "04"],
          ].map(([label, n], i) => (
            <div key={label}>
              <span>
                {t(label)}
                {i === 0 ? (
                  <BriefcaseBusiness size={12} />
                ) : i === 1 ? (
                  <CalendarDays size={12} />
                ) : (
                  <CheckCircle2 size={12} />
                )}
              </span>
              <strong>
                {formatNumber(Number(n), { minimumIntegerDigits: 2 })}
              </strong>
              <small>{t("Everything in perspective")}</small>
            </div>
          ))}
        </div>
        <div className="preview-panel">
          <h3>
            {t("Your next hearings")} <span>{t("View all →")}</span>
          </h3>
          {[
            ["10:30", "Rahman & Associates vs. Alam Properties", "Civil"],
            ["11:00", "Md. Karim Uddin vs. The State", "Criminal"],
            ["14:00", "Fatima Begum vs. Rahim Ahmed", "Family"],
          ].map(([time, name, type]) => (
            <div className="preview-hearing" key={time}>
              <span>
                {time
                  .split(":")
                  .map((part) =>
                    formatNumber(Number(part), { minimumIntegerDigits: 2 }),
                  )
                  .join(":")}
                <small>BST</small>
              </span>
              <div>
                <strong>{name}</strong>
                <small>{t("Dhaka · Scheduled hearing")}</small>
              </div>
              <Badge tone={type.toLowerCase()}>{type}</Badge>
            </div>
          ))}
        </div>
      </div>
      <div className="floating-note">
        <span>
          <CheckCircle2 size={19} />
        </span>
        <div>
          <strong>{t("One less thing to worry about.")}</strong>
          <small>{t("Your next hearing is in your diary.")}</small>
        </div>
      </div>
    </div>
  );
}
