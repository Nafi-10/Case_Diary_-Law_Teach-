import { useTranslation } from "react-i18next";
import { formatCurrency, formatNumber } from "../../i18n/format";
import { Bell, Check, Crown, FileText, Users } from "lucide-react";
import { Button } from "../../components/ui";
import { PLANS } from "../../domain";
import type { Plan } from "../../types";

export function PlanSeats({ users }: { users: number }) {
  const { t } = useTranslation("billing");
  return (
    <div className="plan-seats">
      <strong>
        {users === 1
          ? t("1 login")
          : t("{{members}} separate logins", {
              members: formatNumber(users),
            })}
      </strong>
      <small>
        {users === 1
          ? t("Solo advocate · owner included")
          : t("Owner + {{colleagues}} colleagues", {
              colleagues: formatNumber(users - 1),
            })}
      </small>
    </div>
  );
}

export function PlanAccessSummary() {
  const { t } = useTranslation("billing");
  return (
    <div className="plan-access-summary">
      <div>
        <Users size={18} />
        <div>
          <strong>{t("Team logins, owner included")}</strong>
          <p>
            {t(
              "Separate logins and role-based case access for the advocate, juniors and chamber staff. Clients do not count toward the team limit.",
            )}
          </p>
        </div>
      </div>
      <div>
        <Bell size={18} />
        <div>
          <strong>{t("Client case alerts included · demo")}</strong>
          <p>
            {t(
              "Planned: an advocate or junior updates a case → only its client receives an alert. Real logins and notification delivery are not connected.",
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

export function PlanCards({
  current,
  onChoose,
  compact = false,
}: {
  current?: string;
  onChoose: (p: Plan) => void;
  compact?: boolean;
}) {
  const { t } = useTranslation("billing");
  return (
    <div
      className={`pricing-grid reference-plans ${compact ? "compact-plans" : "public-plan-grid"}`}
    >
      {PLANS.advocate.map((p) => (
        <article
          key={p.name}
          className={`plan-card ${p.recommended ? "recommended" : ""}`}
        >
          {p.recommended && (
            <div className="recommended-label">{t("RECOMMENDED")}</div>
          )}
          {p.recommended && (
            <span className="plan-ribbon" aria-hidden="true">
              {t("Popular")}
            </span>
          )}
          <div className="plan-card-heading">
            <h3>{p.name}</h3>
            {p.recommended ? (
              <Crown size={18} />
            ) : p.users > 1 ? (
              <Users size={18} />
            ) : (
              <FileText size={18} />
            )}
          </div>
          <PlanSeats users={p.users} />
          <ul>
            <li>
              <Check />
              {t("{{cases}} active cases", { cases: formatNumber(p.cases) })}
            </li>
            <li>
              <Bell />
              {t("Client case alerts · demo")}
            </li>
            {!compact && (
              <li>
                <Check />
                {t("Hearing calendar & reminders")}
              </li>
            )}
            {!compact && (
              <li>
                <Check />
                {t("Case documents & history")}
              </li>
            )}
            {p.users > 1 && (
              <li>
                <Check />
                {t("Team roles & case access · demo")}
              </li>
            )}
            {p.bonus && (
              <li>
                <Check />
                {compact
                  ? t("{{cases}} cases with profile bonus*", {
                      cases: formatNumber(p.bonus),
                    })
                  : t("{{cases}} cases after qualifying profile completion", {
                      cases: formatNumber(p.bonus),
                    })}
              </li>
            )}
          </ul>
          <Button
            variant={
              p.name === current
                ? "secondary"
                : p.recommended
                  ? "primary"
                  : "secondary"
            }
            onClick={() => onChoose(p)}
            disabled={p.name === current}
          >
            {p.name === current
              ? compact
                ? t("Current plan")
                : t("Current demo plan")
              : p.price === 0
                ? t("Start free")
                : t("Choose {{plan}}", { plan: p.name })}
          </Button>
          <div className="plan-price">
            <span>{formatCurrency(p.price)}</span>
            <small> {t("/ month")}</small>
            <p>
              {p.price === 0
                ? t("Free to get started")
                : t("Billed monthly · BDT")}
            </p>
          </div>
        </article>
      ))}
    </div>
  );
}
