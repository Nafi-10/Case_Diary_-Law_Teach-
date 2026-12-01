import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { SectionGuide } from "../../components/SectionGuide";
import { PlanAccessSummary, PlanCards } from "./PlanCards";
import { faqItems } from "../help/faqItems";

export function Pricing() {
  const { t } = useTranslation(["billing", "help"]);
  const navigate = useNavigate();
  return (
    <section className="public-section public-pricing">
      <div className="section-intro centered">
        <div className="eyebrow">
          {t("THOUGHTFUL PLANS. CLEAR POSSIBILITIES.")}
        </div>
        <h1>{t("Room for what’s next.")}</h1>
        <p>
          {t(
            "One advocate or a chamber team. Choose 1, 3, 5 or 10 logins, with client case alerts included in every demo plan.",
          )}
        </p>
      </div>
      <SectionGuide />
      <PlanAccessSummary />
      <PlanCards
        onChoose={(p) =>
          navigate(`/register?plan=${encodeURIComponent(p.name)}`)
        }
      />
      <div className="notice" style={{ marginTop: 28 }}>
        <ShieldCheck size={18} />
        <span>
          {t(
            "Prices are monthly in Bangladeshi Taka. This is a pricing preview; checkout is not connected. Profile bonuses require validation and do not imply professional verification.",
          )}
        </span>
      </div>
      <div className="section-intro centered" style={{ marginTop: 70 }}>
        <h2>{t("A few helpful details.")}</h2>
      </div>
      {faqItems.slice(1, 5).map(([q, a]) => (
        <details className="faq" key={q}>
          <summary>{t(q, { ns: "help" })}</summary>
          <p>{t(a, { ns: "help" })}</p>
        </details>
      ))}
    </section>
  );
}
