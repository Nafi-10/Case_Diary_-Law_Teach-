import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronDown,
  ExternalLink,
  FileText,
  FolderOpen,
  HeartHandshake,
  History,
  MapPin,
  Scale,
  ShieldCheck,
  Users,
} from "lucide-react";
import { PageHeader } from "../components/ui";

const tools = [
  {
    icon: BriefcaseBusiness,
    title: "Case details, together",
    text: "Keep case numbers, parties, courts and important notes in one structured record.",
    to: "/cases",
    action: "Open my cases",
  },
  {
    icon: History,
    title: "A history you can follow",
    text: "Record each hearing as a separate entry, so the next date never replaces the story so far.",
    to: "/cases",
    action: "Explore case records",
  },
  {
    icon: CalendarDays,
    title: "A clearer view of dates",
    text: "Move between month, week and day views to plan around hearings and follow-up work.",
    to: "/calendar",
    action: "Open calendar",
  },
  {
    icon: Bell,
    title: "Your next steps, in view",
    text: "Keep a practical list of reminders and mark each follow-up complete as you go.",
    to: "/reminders",
    action: "View reminders",
  },
  {
    icon: FolderOpen,
    title: "Documents with context",
    text: "Find related files alongside the cases they belong to, with previews and useful categories.",
    to: "/documents",
    action: "Browse documents",
  },
  {
    icon: Users,
    title: "Thoughtful collaboration",
    text: "Explore individual roles and case-specific sharing in the demo’s access and invitation previews.",
    to: "/team",
    action: "Explore collaboration",
  },
];
const principles = [
  {
    icon: BookOpen,
    title: "Clarity",
    text: "Plain language, useful details and timelines that are easy to follow.",
  },
  {
    icon: ShieldCheck,
    title: "Responsible access",
    text: "A product direction built around clear permissions and considered sharing.",
  },
  {
    icon: HeartHandshake,
    title: "Accessibility",
    text: "A calm experience for different levels of digital familiarity, including mobile use.",
  },
  {
    icon: History,
    title: "Accountability",
    text: "Distinct hearing entries and understandable updates help preserve the case story.",
  },
];

export function About() {
  const { t } = useTranslation("about");
  return (
    <div className="about-page">
      <PageHeader
        eyebrow={t("THE STORY BEHIND YOUR WORKSPACE")}
        title={t("About Case Diary")}
        description={t(
          "Made for the details that matter. Built with Bangladesh in mind.",
        )}
      />

      <section className="about-hero" aria-labelledby="about-headline">
        <div className="about-hero-copy">
          <span className="about-brand-note">
            <Scale size={15} /> {t("A product of The Legal Doors")}
          </span>
          <h2 id="about-headline">
            {t("Every case.")}
            <br />
            <em>{t("Clearly organized.")}</em>
          </h2>
          <p>
            {t(
              "Case Diary brings case details, hearing dates, chronological updates and related documents into one considered workspace for advocates and law chambers.",
            )}
          </p>
          <div className="about-actions">
            <Link to="/cases" className="button primary">
              {t("Open my cases")} <ArrowRight size={15} />
            </Link>
            <a href="#about-tools" className="button secondary">
              {t("Explore the tools")}
            </a>
          </div>
          <span className="about-hero-caption">
            <MapPin size={13} />{" "}
            {t("Designed around everyday legal casework in Bangladesh")}
          </span>
        </div>
        <div className="about-story-card">
          <div className="about-story-heading">
            <span className="about-mark">
              <Scale size={27} />
            </span>
            <div>
              <small>{t("A CLEARER CASE JOURNEY")}</small>
              <h3>{t("Keep the whole story in view.")}</h3>
            </div>
          </div>
          <ol className="about-journey">
            <li>
              <span>
                <FileText size={18} />
              </span>
              <div>
                <strong>{t("Bring the details together")}</strong>
                <p>{t("Parties, court, case number and documents.")}</p>
              </div>
            </li>
            <li>
              <span>
                <History size={18} />
              </span>
              <div>
                <strong>{t("Preserve each update")}</strong>
                <p>{t("A chronological record of hearings and notes.")}</p>
              </div>
            </li>
            <li>
              <span>
                <CalendarDays size={18} />
              </span>
              <div>
                <strong>{t("Prepare for what comes next")}</strong>
                <p>{t("The next hearing, reminder and follow-up.")}</p>
              </div>
            </li>
          </ol>
          <div className="about-story-foot">
            <Check size={15} /> {t("Less searching. More clarity.")}
          </div>
        </div>
      </section>

      <nav className="about-section-nav" aria-label={t("About page sections")}>
        <a href="#about-purpose">{t("Our purpose")}</a>
        <a href="#about-people">{t("Who it’s for")}</a>
        <a href="#about-tools">{t("Everyday tools")}</a>
        <a href="#about-principles">{t("Our principles")}</a>
        <a href="#about-parent">The Legal Doors</a>
      </nav>

      <section
        className="about-purpose"
        id="about-purpose"
        aria-labelledby="purpose-heading"
      >
        <div>
          <div className="eyebrow">{t("WHY WE EXIST")}</div>
          <h2 id="purpose-heading">
            {t("A little less scattered.")}
            <br />
            {t("A lot more understandable.")}
          </h2>
          <p>
            {t(
              "Legal matters bring together dates, documents, people and ongoing updates. When those details live across notebooks, messages and separate files, following a case takes more effort than it should.",
            )}
          </p>
          <p>
            {t(
              "Case Diary gives that information a clear home, helping people find what they need and keep a record they can follow.",
            )}
          </p>
        </div>
        <div className="about-purpose-notes">
          <article>
            <span>{t("01 / OUR MISSION")}</span>
            <h3>{t("Make case information easier to manage.")}</h3>
            <p>
              {t(
                "A clear, accessible and responsible digital workspace for organizing, following and managing legal case information.",
              )}
            </p>
          </article>
          <article>
            <span>{t("02 / OUR VISION")}</span>
            <h3>{t("A trusted companion for Bangladesh.")}</h3>
            <p>
              {t(
                "Help advocates and law chambers manage their casework with greater clarity and confidence.",
              )}
            </p>
          </article>
        </div>
      </section>

      <section id="about-people" aria-labelledby="people-heading">
        <div className="about-section-heading">
          <div>
            <div className="eyebrow">
              {t("BUILT FOR ADVOCATES & LAW CHAMBERS")}
            </div>
            <h2 id="people-heading">
              {t("Designed around the way you work.")}
            </h2>
          </div>
          <p>
            {t(
              "A focused workspace for independent practice and the daily work of a law chamber.",
            )}
          </p>
        </div>
        <div className="about-audiences">
          <article className="about-audience">
            <span className="about-audience-icon">
              <Scale size={24} />
            </span>
            <h3>{t("Advocates & law chambers")}</h3>
            <p>
              {t(
                "For independent advocates, junior advocates, chamber owners and the people supporting their daily work.",
              )}
            </p>
            <ul>
              <li>
                <Check />
                {t("Organize case records and hearing history")}
              </li>
              <li>
                <Check />
                {t("Plan follow-ups and keep documents close")}
              </li>
              <li>
                <Check />
                {t("Review team roles and case assignments")}
              </li>
            </ul>
          </article>
        </div>
      </section>

      <section id="about-tools" aria-labelledby="tools-heading">
        <div className="about-section-heading">
          <div>
            <div className="eyebrow">{t("PRACTICAL BY DESIGN")}</div>
            <h2 id="tools-heading">
              {t("The everyday essentials, connected.")}
            </h2>
          </div>
          <span className="about-preview-label">
            {t("Explore the current demo")}
          </span>
        </div>
        <div className="about-tools-grid">
          {tools.map(({ icon: Icon, title, text, to, action }) => (
            <Link
              to={to}
              className="about-tool"
              key={title}
              aria-label={t(action)}
            >
              <Icon size={23} />
              <h3>{t(title)}</h3>
              <p>{t(text)}</p>
              <span>
                {t(action)}
                <ArrowRight size={14} />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section
        className="about-principles"
        id="about-principles"
        aria-labelledby="principles-heading"
      >
        <div className="about-section-heading">
          <div>
            <div className="eyebrow">{t("WHAT GUIDES US")}</div>
            <h2 id="principles-heading">
              {t("Useful technology. Considered choices.")}
            </h2>
          </div>
        </div>
        <div className="about-principles-grid">
          {principles.map(({ icon: Icon, title, text }) => (
            <article key={title}>
              <Icon size={22} />
              <h3>{t(title)}</h3>
              <p>{t(text)}</p>
            </article>
          ))}
        </div>
      </section>

      <section
        className="about-parent"
        id="about-parent"
        aria-labelledby="parent-heading"
      >
        <figure className="about-founder">
          <div className="about-founder-frame">
            <img
              src="/images/advocate-md-masum-billah.png"
              alt={t("Advocate Md. Masum Billah, founder of The Legal Doors")}
              width="450"
              height="676"
              loading="lazy"
            />
          </div>
          <figcaption>
            <span>THE LEGAL DOORS</span>
            <strong>Advocate Md. Masum Billah</strong>
            <small>{t("Founder · Khulna, Bangladesh")}</small>
          </figcaption>
        </figure>
        <div className="about-parent-copy">
          <div className="eyebrow">{t("OUR LEGAL-SERVICES ROOTS")}</div>
          <h2 id="parent-heading">{t("A product of The Legal Doors.")}</h2>
          <p>
            {t(
              "Based in Khulna, Bangladesh, and founded by Advocate Md. Masum Billah, The Legal Doors brings a legal-services perspective to Case Diary’s practical approach to organizing case information.",
            )}
          </p>
          <span>
            <MapPin size={14} /> {t("Khulna, Bangladesh")}
          </span>
          <div className="about-parent-purpose">
            <Scale size={24} />
            <p>
              {t("Legal experience informs the purpose.")}
              <br />
              <strong>{t("Everyday clarity guides the design.")}</strong>
            </p>
          </div>
          <a
            href="https://thelegaldoors.com/about/"
            target="_blank"
            rel="noopener noreferrer"
            className="button"
          >
            {t("Meet The Legal Doors")} <ExternalLink size={14} />
            <span className="sr-only"> {t("(opens in a new tab)")}</span>
          </a>
        </div>
      </section>

      <section className="about-questions" aria-labelledby="questions-heading">
        <div>
          <div className="eyebrow">{t("GOOD TO KNOW")}</div>
          <h2 id="questions-heading">
            {t("A clear understanding,")}
            <br />
            {t("from the start.")}
          </h2>
          <p>
            {t(
              "Case Diary supports organization and preparation. Check important dates and procedural information against official court records and sources.",
            )}
          </p>
          <Link to="/help" className="text-link">
            {t("Visit Help & Support")} <ArrowRight size={14} />
          </Link>
        </div>
        <div className="about-faqs">
          <details>
            <summary>
              {t("Does Case Diary provide legal advice?")}
              <ChevronDown size={16} />
            </summary>
            <p>
              {t(
                "Case Diary is a case-organization tool. Using it does not create an advocate-client relationship with The Legal Doors, provide legal representation or replace professional legal advice or official court records. The product is not presented as court- or government-endorsed.",
              )}
            </p>
          </details>
          <details>
            <summary>
              {t("What is available in this demo?")}
              <ChevronDown size={16} />
            </summary>
            <p>
              {t(
                "You can explore sample cases, hearing history, calendars, reminders, documents, reports and plan selection. Records and uploaded documents save in IndexedDB on this device when browser storage is available. There is no server backup or cross-device sync, and your browser can clear the data. Check the storage status before leaving. Real sign-in, external notifications, shared access and payments are not connected. Use sample information only.",
              )}
            </p>
          </details>
          <details>
            <summary>
              {t("How is collaboration intended to work?")}
              <ChevronDown size={16} />
            </summary>
            <p>
              {t(
                "The product model uses individual accounts and permissions for a workspace or a specific case. Sharing one case should not expose unrelated cases. This demo previews roles and local invitation drafts; live sharing and enforced access controls require the connected service.",
              )}
            </p>
          </details>
          <details>
            <summary>
              {t("Where can I find plans and product information?")}
              <ChevronDown size={16} />
            </summary>
            <p>
              <Trans
                t={t}
                i18nKey="Explore <billing>Subscription & Billing</billing> for the current demo plans, or read the <privacy>privacy notice</privacy> and <terms>terms preview</terms>. Product-support contact details are not yet published; The Legal Doors link is for the parent firm’s information."
                components={{
                  billing: <Link to="/billing" />,
                  privacy: <Link to="/privacy" />,
                  terms: <Link to="/terms" />,
                }}
              />
            </p>
          </details>
        </div>
      </section>
      <footer className="about-closing">
        <span>
          <Scale size={17} />
          <strong>{t("Case Diary")}</strong>
          <span>{t("Clarity. Every day.")}</span>
        </span>
        <Link to="/cases">
          {t("Back to your cases")} <ArrowRight size={15} />
        </Link>
      </footer>
    </div>
  );
}
