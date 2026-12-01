import { useTranslation } from "react-i18next";
import { formatCurrency, formatNumber } from "../../i18n/format";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronRight,
  FolderOpen,
  Landmark,
  Leaf,
  Users,
} from "lucide-react";
import { faqItems } from "../help/faqItems";
import { ProductPreview } from "./ProductPreview";
import { PLANS } from "../../domain";

export function Landing() {
  const { t } = useTranslation(["public", "help"]);
  const previewPlans = PLANS.advocate.filter((plan) =>
    ["Starter", "Plus"].includes(plan.name),
  );
  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <div className="hero-label">
            <span />
            {t("A LITTLE CLARITY CHANGES EVERYTHING")}
          </div>
          <h1>
            {t("Your legal cases.")}
            <br />
            {t("Organized with")}
            <br />
            <span>{t("confidence.")}</span>
          </h1>
          <p>
            {t(
              "Bring your cases, hearing dates, documents, and people together. A calmer way to manage what matters.",
            )}
          </p>
          <div className="hero-buttons">
            <Link className="button primary" to="/register">
              {t("Get started free")}
              <ArrowRight size={16} />
            </Link>
            <Link className="button secondary" to="/signin">
              {t("Explore the demo")}
              <ChevronRight size={16} />
            </Link>
          </div>
          <div className="hero-footnote">
            <Check size={12} />{" "}
            {t("For advocates and law chambers. A clearer way to work.")}
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-orbit" />
          <ProductPreview />
        </div>
      </section>
      <div className="value-strip">
        <span>
          <BriefcaseBusiness size={19} />
          {t("Every case, in one place")}
        </span>
        <span>
          <CalendarDays size={19} />
          {t("A clearer view of what’s next")}
        </span>
        <span>
          <Users size={19} />
          {t("Thoughtful collaboration")}
        </span>
        <span>
          <Landmark size={19} />
          {t("Built for Bangladesh")}
        </span>
      </div>
      <section id="features" className="public-section">
        <div className="section-intro">
          <div className="eyebrow">{t("LESS SCATTER. MORE CERTAINTY.")}</div>
          <h2>
            {t("The details are many.")}
            <br />
            {t("Your workspace doesn’t have to be.")}
          </h2>
          <p>
            {t(
              "From the first filing to the final hearing, keep the story of every case together.",
            )}
          </p>
        </div>
        <div className="feature-grid">
          {[
            {
              icon: BriefcaseBusiness,
              title: "A proper home for every case",
              text: "Keep parties, courts, notes, and a complete hearing history in a single, organized case workspace.",
            },
            {
              icon: CalendarDays,
              title: "Stay ahead of the next date",
              text: "See hearings and deadlines in a clear calendar. Set in-app reminders for the little things that matter.",
            },
            {
              icon: FolderOpen,
              title: "Find the right document",
              text: "Organize court orders, petitions, and evidence by case. Spend less time searching and more time moving forward.",
            },
            {
              icon: Users,
              title: "Bring your people together",
              text: "Give advocates, juniors and chamber staff separate logins with role-based case access. Logins and live sharing are demo previews.",
            },
          ].map(({ icon: Icon, title, text }) => (
            <article className="feature-card" key={title}>
              <span className="feature-icon">
                <Icon size={24} />
              </span>
              <h3>{t(title)}</h3>
              <p>{t(text)}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="audience-section">
        <div className="audience-card">
          <div>
            <div className="eyebrow">{t("FOR ADVOCATES & LAW CHAMBERS")}</div>
            <h2>
              {t("Your practice.")}
              <br />
              {t("A clearer perspective.")}
            </h2>
            <p>
              {t(
                "From a solo practice to a growing chamber, give your cases and your team a shared place to move forward.",
              )}
            </p>
          </div>
          <div className="practice-details">
            <ul>
              <li>
                <Check size={15} />
                {t("A daily overview of hearings and casework")}
              </li>
              <li>
                <Check size={15} />
                {t("Individual team roles and case assignments")}
              </li>
              <li>
                <Check size={15} />
                {t("Plans that grow with your practice")}
              </li>
            </ul>
            <Link to="/register" className="text-link">
              {t("Build a calmer practice")}
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>
      <section id="how-it-works" className="public-section">
        <div className="section-intro centered">
          <div className="eyebrow">{t("A SIMPLE START")}</div>
          <h2>{t("From scattered to settled.")}</h2>
          <p>{t("A few thoughtful steps. A better way forward.")}</p>
        </div>
        <div className="steps-grid">
          {[
            [
              "01",
              "Make yourself at home",
              "Set up your Advocate profile and choose a plan for your practice.",
            ],
            [
              "02",
              "Bring your cases together",
              "Add the essentials, hearing dates, documents, and notes.",
            ],
            [
              "03",
              "Stay a step ahead",
              "Follow your calendar, complete tasks, and keep everyone in the loop.",
            ],
          ].map(([n, title, text]) => (
            <article key={n}>
              <span>
                {formatNumber(Number(n), { minimumIntegerDigits: 2 })}
              </span>
              <h3>{t(title)}</h3>
              <p>{t(text)}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="pricing-preview">
        <div>
          <div className="eyebrow">{t("START SMALL. GROW THOUGHTFULLY.")}</div>
          <h2>{t("A plan for your next chapter.")}</h2>
          <p>
            {t(
              "Choose separate logins for your practice. Planned case alerts keep each client informed when their advocate or junior updates their case. Clients do not count toward team limits; demo alerts are not sent.",
            )}
          </p>
          <Link to="/pricing" className="button primary">
            {t("Find your fit")}
            <ArrowRight size={15} />
          </Link>
        </div>
        <div className="price-pair">
          {previewPlans.map((plan) => (
            <div key={plan.name}>
              <span>
                {plan.users === 1
                  ? t("For independent advocates")
                  : t("For a growing practice")}
              </span>
              <h3>{plan.name}</h3>
              <strong>
                {formatCurrency(plan.price)}
                <small> {t("/ month")}</small>
              </strong>
              <p>
                <b>
                  {plan.users === 1
                    ? t("1 login · owner included")
                    : t("{{members}} logins · owner included", {
                        members: formatNumber(plan.users),
                      })}
                </b>
                <span>
                  {t("{{cases}} active cases", {
                    cases: formatNumber(plan.cases),
                  })}
                </span>
                <span>{t("Client case alerts · demo")}</span>
              </p>
            </div>
          ))}
        </div>
      </section>
      <section className="public-section faq-section">
        <div className="section-intro">
          <div className="eyebrow">{t("A FEW THINGS YOU MAY WONDER")}</div>
          <h2>{t("Questions, answered.")}</h2>
          <p>{t("A little clarity before you begin.")}</p>
        </div>
        <div>
          {faqItems.slice(0, 5).map(([q, a]) => (
            <details key={q} className="faq">
              <summary>{t(q, { ns: "help" })}</summary>
              <p>{t(a, { ns: "help" })}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="final-cta">
        <Leaf size={37} />
        <h2>{t("A clearer day starts here.")}</h2>
        <p>{t("Your cases. Your people. Your peace of mind.")}</p>
        <Link to="/register" className="button">
          {t("Get started free")}
          <ArrowRight size={15} />
        </Link>
        <Link to="/signin" className="text-link">
          {t("Or take a look around the demo")}
        </Link>
      </section>
    </>
  );
}
