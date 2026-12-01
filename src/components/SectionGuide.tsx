import {
  BookOpen,
  ChevronDown,
  Compass,
  Info,
  ListOrdered,
  Sparkles,
  Target,
} from "lucide-react";
import { useLocation } from "react-router-dom";
import { getSectionGuide } from "../sectionGuides";
import { useTranslation } from "react-i18next";

export function SectionGuide() {
  const { t } = useTranslation("guides");
  const { pathname } = useLocation();
  const guide = getSectionGuide(pathname);
  if (!guide) return null;

  return (
    <details className="section-guide" key={pathname}>
      <summary
        aria-label={t("Guide to {{title}}: purpose, how to use and benefits", {
          title: t(guide.title),
        })}
      >
        <span className="guide-emblem">
          <Compass size={21} aria-hidden="true" />
        </span>
        <span className="guide-summary-copy">
          <span className="guide-kicker">
            {t("YOUR SECTION GUIDE")} <span aria-hidden="true">/</span>{" "}
            <strong>{t(guide.title)}</strong>
          </span>
          <span className="guide-overview">{t(guide.overview)}</span>
        </span>
        <span className="guide-toggle">
          <BookOpen size={14} aria-hidden="true" />
          <span className="guide-read">{t("Read the guide")}</span>
          <span className="guide-close">{t("Close guide")}</span>
          <ChevronDown size={16} aria-hidden="true" />
        </span>
      </summary>
      <div className="guide-details">
        <div className="guide-columns">
          <section className="guide-purpose">
            <div className="guide-panel-label">
              <Target size={16} aria-hidden="true" />
              <span>{t("01 / THE PURPOSE")}</span>
            </div>
            <h2>{t("What this section is for")}</h2>
            <p>{t(guide.purpose)}</p>
          </section>
          <section className="guide-steps">
            <div className="guide-panel-label">
              <ListOrdered size={16} aria-hidden="true" />
              <span>{t("02 / HOW TO USE IT")}</span>
            </div>
            <h2>{t("A few steps to get started")}</h2>
            <ol>
              {guide.steps.map(([title, text]) => (
                <li key={title}>
                  <div>
                    <h3>{t(title)}</h3>
                    <p>{t(text)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
          <section className="guide-benefits">
            <div className="guide-panel-label">
              <Sparkles size={16} aria-hidden="true" />
              <span>{t("03 / THE BENEFITS")}</span>
            </div>
            <h2>{t("How it helps you")}</h2>
            <ul>
              {guide.benefits.map(([title, text]) => (
                <li key={title}>
                  <h3>{t(title)}</h3>
                  <p>{t(text)}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div className="guide-note">
          <Info size={15} aria-hidden="true" />
          <p>
            <strong>{t("Good to know.")}</strong> {t(guide.note)}
          </p>
        </div>
      </div>
    </details>
  );
}
