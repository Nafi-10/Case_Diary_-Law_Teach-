import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { BookOpen, FileText, HelpCircle, Settings2, Users } from "lucide-react";
import { PageHeader, Panel } from "../../components/ui";
import { faqItems } from "./faqItems";

export function Help() {
  const { t } = useTranslation("help");
  return (
    <>
      <PageHeader
        eyebrow={t("A LITTLE GUIDANCE")}
        title={t("Help & support")}
        description={t("Clear answers, so you can get back to what matters.")}
      />
      <div className="help-grid">
        {[
          {
            icon: BookOpen,
            title: "Start with your first case",
            text: "A few essential details are all it takes to bring a matter into focus.",
            link: "/cases/new",
            label: "Add a case",
          },
          {
            icon: Users,
            title: "Work better, together",
            text: "Understand individual roles, workspace seats, and case-specific access.",
            link: "/team",
            label: "Explore collaboration",
          },
          {
            icon: Settings2,
            title: "Make it your own",
            text: "Update your profile, preferences, and workspace details.",
            link: "/settings",
            label: "Open settings",
          },
        ].map(({ icon: Icon, title, text, link, label }) => (
          <Panel key={title} className="help-card">
            <Icon size={26} />
            <h3>{t(title)}</h3>
            <p>{t(text)}</p>
            <Link className="text-link" style={{ marginTop: 18 }} to={link}>
              {t(label)} →
            </Link>
          </Panel>
        ))}
      </div>
      <Panel title={t("Questions, answered")}>
        <div className="panel-body">
          {faqItems.map(([q, a]) => (
            <details className="faq" key={q}>
              <summary>{t(q)}</summary>
              <p>{t(a)}</p>
            </details>
          ))}
        </div>
      </Panel>
      <div className="notice" style={{ marginTop: 24 }}>
        <HelpCircle size={17} />
        {t(
          "Support contact details are not configured. This is a product preview; the help content above is available locally.",
        )}
      </div>
      <div className="header-actions">
        <Link className="button secondary" to="/welcome">
          {t("Visit public website")}
        </Link>
        <Link className="button ghost" to="/privacy">
          <FileText size={14} />
          {t("Privacy notice")}
        </Link>
        <Link className="button ghost" to="/terms">
          {t("Terms preview")}
        </Link>
      </div>
    </>
  );
}
