import { useTranslation } from "react-i18next";
import { ArrowRight, ArrowUpRight, Leaf, Scale } from "lucide-react";
import { Link } from "react-router-dom";
import { todayISO } from "../data/demo";
import { formatNumber } from "../i18n/format";
import { PersistenceStatus } from "./PersistenceStatus";
function FooterContents() {
  const { t } = useTranslation("common");
  return (
    <div className="footer-contents">
      <div className="footer-editorial">
        <span className="footer-eyebrow">
          <Leaf size={14} aria-hidden="true" />
          {t("THOUGHTFULLY MADE FOR YOUR LEGAL LIFE")}
        </span>
        <h2>
          {t("Every case.")}
          <br />
          {t("A clearer")} <em>{t("next chapter.")}</em>
        </h2>
        <p>
          {t(
            "A little more order for your cases, your people and everything that comes next.",
          )}
        </p>
        <Link to="/about" className="footer-story-link">
          {t("Discover our story")}
          <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </div>
      <nav className="footer-navigation" aria-label={t("Footer navigation")}>
        <div>
          <h3>{t("Explore Case Diary")}</h3>
          <Link to="/welcome">
            {t("The product")}
            <ArrowRight size={12} aria-hidden="true" />
          </Link>
          <Link to="/pricing">{t("Plans & pricing")}</Link>
          <Link to="/signin">{t("Try a demo workspace")}</Link>
        </div>
        <div>
          <h3>{t("A little guidance")}</h3>
          <Link to="/help">{t("Help & support")}</Link>
          <Link to="/about#about-parent">{t("The people behind it")}</Link>
          <Link to="/privacy">{t("Privacy notice")}</Link>
          <Link to="/terms">{t("Terms preview")}</Link>
        </div>
      </nav>
      <div className="footer-signature">
        <Link to="/welcome" className="footer-wordmark">
          <Scale size={24} aria-hidden="true" />
          {t("Case Diary")}
          <span>{t("CLARITY. EVERY DAY.")}</span>
        </Link>
        <p>
          {t("A product of")}{" "}
          <Link to="/about#about-parent">{t("The Legal Doors")}</Link>
          <span>{t("Created with Bangladesh in mind.")}</span>
          <span>
            {t("Designed and developed by")}{" "}
            <a
              href="https://kazi-jawad.netlify.app/"
              target="_blank"
              rel="noreferrer"
            >
              {t("Kazi Jawad")}
            </a>
          </span>
        </p>
      </div>
      <div className="footer-fineprint">
        <span>
          ©{" "}
          {formatNumber(Number(todayISO().slice(0, 4)), { useGrouping: false })}{" "}
          {t("Case Diary")}
        </span>
        <span>
          <i aria-hidden="true" />
          {t("Product preview \u00B7")} <PersistenceStatus className="" />
        </span>
      </div>
    </div>
  );
}
export function ProjectFooter({
  variant = "workspace",
}: {
  variant?: "workspace" | "public";
}) {
  const { t } = useTranslation("common");
  return (
    <footer
      className={`project-footer project-footer--${variant}`}
      aria-label={t("Case Diary footer")}
    >
      <FooterContents />
    </footer>
  );
}
