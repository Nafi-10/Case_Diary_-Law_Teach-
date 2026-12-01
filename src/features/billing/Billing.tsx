import { useTranslation } from "react-i18next";
import { formatCurrency, formatNumber } from "../../i18n/format";
import { useState } from "react";
import { Check, CreditCard, Crown, Info } from "lucide-react";
import { Badge, Button, Modal, PageHeader, Panel } from "../../components/ui";
import { useWorkspace, useWorkspaceActions, useAppActions } from "../../store";
import { activeLimit, countOwnedActiveCases, PLANS } from "../../domain";
import type { Plan } from "../../types";
import { PlanAccessSummary, PlanCards, PlanSeats } from "./PlanCards";

export function Billing() {
  const { t } = useTranslation("billing");
  const data = useWorkspace("plan", "cases", "profile", "members", "documents");
  const { update } = useWorkspaceActions();
  const { notify } = useAppActions();
  const [selected, setSelected] = useState<Plan | null>(null);
  const [cancel, setCancel] = useState(false);
  const [history, setHistory] = useState(false);
  const plan = PLANS.advocate.find((p) => p.name === data.plan)!;
  const active = countOwnedActiveCases(data.cases);
  const limit = activeLimit(plan, data.profile);
  const overLimit = active > limit || data.members.length > plan.users;
  return (
    <div className="billing-page viewport-page">
      <PageHeader
        eyebrow={t("ROOM TO GROW")}
        title={t("Subscription & billing")}
        description={t("Compare plans, check your usage and manage billing.")}
        actions={
          <Button variant="secondary" onClick={() => setHistory(true)}>
            <CreditCard size={15} />
            {t("Billing details")}
          </Button>
        }
      />
      <div className={`notice billing-notice ${overLimit ? "warning" : ""}`}>
        <CreditCard size={17} />
        <span>
          {overLimit
            ? t(
                "Demo limit exceeded. Existing records stay available; choose a larger plan to add more. No charges.",
              )
            : t(
                "Demo billing · Try any plan below. No payment is taken; plan choices save on this device when storage is available.",
              )}
        </span>
      </div>
      <div className="billing-overview">
        <Panel
          title={t("Your current plan")}
          action={
            <div className="current-plan-actions">
              <Badge>{t("Demo")}</Badge>
              <Button
                variant="ghost"
                className="small"
                onClick={() => setCancel(true)}
              >
                {t("Cancellation options")}
              </Button>
            </div>
          }
          className="current-plan-panel"
        >
          <div className="panel-body">
            <div className="current-plan-summary">
              <span
                className="stat-icon gold"
                style={{ width: 48, height: 48 }}
              >
                <Crown size={23} />
              </span>
              <div>
                <h2 style={{ fontSize: 24 }}>{plan.name}</h2>
                <p style={{ fontSize: 11 }}>
                  {formatCurrency(plan.price)} {t("/ month ·")}{" "}
                  {t("Advocate / Law Chamber")}
                </p>
              </div>
            </div>
          </div>
        </Panel>
        <Panel title={t("Workspace usage")} className="workspace-usage-panel">
          <div className="panel-body usage-columns">
            {[
              { label: "Active cases", used: active, max: limit },
              {
                label: "Team seats & invite drafts",
                used: data.members.length,
                max: plan.users,
              },
            ].map((u) => (
              <div className="usage-row" key={u.label}>
                <div>
                  <span>{t(u.label)}</span>
                  <small>
                    {formatNumber(u.used)} / {formatNumber(u.max)}
                  </small>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.min(100, (u.used / u.max) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
            <div className="usage-row">
              <div>
                <span>{t("Documents")}</span>
                <small>
                  {t("{{documents}} demo documents", {
                    documents: formatNumber(data.documents.length),
                  })}
                </small>
              </div>
              <p style={{ fontSize: 10, marginTop: 10 }}>
                {t(
                  "Uploads use on-device browser storage. No server backup or sync.",
                )}
              </p>
            </div>
          </div>
        </Panel>
      </div>
      <section id="plans" className="billing-plans">
        <div className="plans-heading">
          <h2>{t("Compare plans")}</h2>
          <span>{t("Monthly prices · Bangladeshi Taka (৳)")}</span>
        </div>
        <PlanAccessSummary />
        <PlanCards current={data.plan} onChoose={setSelected} compact />
      </section>
      <div className="billing-footnotes">
        <p>
          <Check size={14} />
          {t(
            "Every plan includes a hearing calendar, reminders, documents and case history.",
          )}
        </p>
        <small>
          {t(
            "* Profile bonuses require qualifying validation; completing a profile does not verify professional status.",
          )}
        </small>
      </div>
      {history && (
        <Modal
          title={t("Billing details & payment history")}
          description={t("This workspace uses a demo subscription.")}
          onClose={() => setHistory(false)}
        >
          <dl className="billing-details">
            <div>
              <dt>{t("Payment method")}</dt>
              <dd>{t("Not connected")}</dd>
            </div>
            <div>
              <dt>{t("Next renewal")}</dt>
              <dd>{t("Not scheduled")}</dd>
            </div>
            <div>
              <dt>{t("Billing status")}</dt>
              <dd>{t("Demo only · No charges")}</dd>
            </div>
          </dl>
          <div className="compact-empty">
            <CreditCard size={24} />
            <strong>{t("No transactions yet")}</strong>
            <p>{t("Payment history will appear when billing is connected.")}</p>
          </div>
          <div className="form-actions">
            <Button onClick={() => setHistory(false)}>{t("Done")}</Button>
          </div>
        </Modal>
      )}
      {selected && (
        <Modal
          title={t("Preview the {{plan}} plan", { plan: selected.name })}
          description={t("{{price}} per month · {{cases}} active cases", {
            price: formatCurrency(selected.price),
            cases: formatNumber(selected.cases),
          })}
          onClose={() => setSelected(null)}
        >
          <div className="selected-plan-access">
            <PlanSeats users={selected.users} />
            <p>{t("Clients do not count toward the team limit.")}</p>
          </div>
          <div className="notice">
            <Info size={17} />
            {t(
              "This only changes the plan used by the demo. No payment or subscription transaction takes place. Cases and documents are always preserved.",
            )}
          </div>
          {(active > selected.cases ||
            data.members.length > selected.users) && (
            <div className="notice warning">
              {t(
                "Your current usage exceeds this plan. New cases or invitations will be restricted, while your existing records remain available.",
              )}
            </div>
          )}
          <div className="form-actions">
            <Button variant="secondary" onClick={() => setSelected(null)}>
              {t("Keep current plan")}
            </Button>
            <Button
              onClick={() => {
                update((d) => ({ ...d, plan: selected.name }));
                notify(
                  t(
                    "{{plan}} demo plan applied. No charge or real subscription change.",
                    { plan: selected.name },
                  ),
                );
                setSelected(null);
              }}
            >
              {t("Apply to demo")}
            </Button>
          </div>
        </Modal>
      )}
      {cancel && (
        <Modal
          title={t("Your records come first")}
          description={t("No paid subscription exists in this demo.")}
          onClose={() => setCancel(false)}
        >
          <p style={{ fontSize: 12, lineHeight: 1.9 }}>
            {t(
              "In a connected product, cancellation takes effect according to the billing period. Legal records must remain available in a disclosed restricted or read-only mode. They are never deleted to enforce a plan limit.",
            )}
          </p>
          <div className="form-actions">
            <Button onClick={() => setCancel(false)}>{t("Understood")}</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
