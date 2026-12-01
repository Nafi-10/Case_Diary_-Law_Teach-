import { formatNumber } from "../../i18n/format";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Check, ShieldCheck } from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Field,
  PageHeader,
  Panel,
} from "../../components/ui";
import { useWorkspace, useWorkspaceActions, useAppActions } from "../../store";
import { activeLimit, PLANS, profileFields } from "../../domain";

export function Profile() {
  const { t } = useTranslation("profile");
  const data = useWorkspace("profile", "plan");
  const { update } = useWorkspaceActions();
  const { notify } = useAppActions();
  const [v, setV] = useState({ ...data.profile });
  const [error, setError] = useState("");
  const filled = profileFields(v);
  const plan = PLANS.advocate.find((p) => p.name === data.plan)!;
  const fileChange = (file: File | undefined, key: "proof" | "image") => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("Files must be 10 MB or smaller.");
      return;
    }
    setError("");
    setV({ ...v, [key]: file.name });
  };
  return (
    <>
      <PageHeader
        eyebrow={t("A LITTLE ABOUT YOU")}
        title={t("Advocate profile")}
        description={t(
          "The person behind the practice. Keep your details up to date.",
        )}
      />
      <div className="detail-grid">
        <Panel>
          <div className="settings-body">
            <div className="profile-banner">
              <Avatar name={v.name} size="xlarge" />
              <div>
                <h2>{v.name}</h2>
                <p>
                  {t("Advocate / Law Chamber")} {t("· Workspace owner")}
                </p>
                <Badge tone="warning">{v.verification}</Badge>
              </div>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!v.name.trim()) {
                  setError("Enter your name.");
                  return;
                }
                update((d) => ({
                  ...d,
                  profile: { ...v, name: v.name.trim(), bonusEligible: false },
                }));
                notify(
                  t(
                    "Profile updated in this demo workspace. Professional verification has not been requested.",
                  ),
                );
              }}
            >
              {error && (
                <div className="notice warning" role="alert">
                  {t(error)}
                </div>
              )}
              <div className="form-grid">
                <Field label={t("Full name *")}>
                  <input
                    required
                    value={v.name}
                    onChange={(e) => setV({ ...v, name: e.target.value })}
                  />
                </Field>
                <Field label={t("Email address *")}>
                  <input
                    required
                    type="email"
                    value={v.email}
                    onChange={(e) => setV({ ...v, email: e.target.value })}
                  />
                </Field>
                <Field label={t("Phone number")}>
                  <input
                    type="tel"
                    value={v.phone}
                    onChange={(e) => setV({ ...v, phone: e.target.value })}
                    placeholder="+880"
                  />
                </Field>
                <Field label={t("Practice location")}>
                  <input
                    value={v.location}
                    onChange={(e) => setV({ ...v, location: e.target.value })}
                  />
                </Field>
                <Field
                  label={t("Profile image")}
                  hint={
                    v.image
                      ? t("Selected: {{filename}} (metadata only)", {
                          filename: v.image,
                        })
                      : t(
                          "JPG or PNG, up to 10 MB. Only the filename is retained, not the image.",
                        )
                  }
                  className="full"
                >
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png"
                    onChange={(e) => fileChange(e.target.files?.[0], "image")}
                  />
                </Field>
                <Field label={t("Bar Council enrollment number")}>
                  <input
                    value={v.enrollment}
                    onChange={(e) => setV({ ...v, enrollment: e.target.value })}
                  />
                </Field>
                <Field label={t("Bar association")}>
                  <input
                    value={v.association}
                    onChange={(e) =>
                      setV({ ...v, association: e.target.value })
                    }
                  />
                </Field>
                <Field
                  label={t("Proof of enrollment")}
                  className="full"
                  hint={
                    v.proof
                      ? t(
                          "Selected: {{filename}} (filename only; not submitted)",
                          { filename: v.proof },
                        )
                      : t(
                          "PDF, JPG, or PNG, up to 10 MB. Only the filename is retained; no verification request is submitted.",
                        )
                  }
                >
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => fileChange(e.target.files?.[0], "proof")}
                  />
                </Field>
              </div>
              <div className="form-actions">
                <Button type="submit">{t("Save profile in demo")}</Button>
              </div>
            </form>
          </div>
        </Panel>
        <div className="stack">
          <Panel title={t("Profile completion")}>
            <div className="panel-body">
              <span className="report-number">
                {formatNumber(
                  Math.round((filled.filter(Boolean).length / 5) * 100),
                )}
                <small>%</small>
              </span>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${filled.filter(Boolean).length * 20}%`,
                  }}
                />
              </div>
              {[
                "Enrollment number",
                "Bar association",
                "Practice location",
                "Proof of enrollment",
                "Profile image",
              ].map((label, i) => (
                <div
                  key={label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginTop: 15,
                    fontSize: 11,
                    color: filled[i] ? "#547440" : "#9a967e",
                  }}
                >
                  {filled[i] ? (
                    <Check size={14} />
                  ) : (
                    <span style={{ width: 14 }}>○</span>
                  )}
                  {t(label)}
                </div>
              ))}
              {plan.bonus && (
                <div className="notice" style={{ margin: "24px 0 0" }}>
                  {t(
                    "Your {{plan}} allowance can grow from {{cases}} to {{bonus}} active cases after the required profile information is validated. Current limit: {{limit}}.",
                    {
                      plan: plan.name,
                      cases: formatNumber(plan.cases),
                      bonus: formatNumber(plan.bonus),
                      limit: formatNumber(activeLimit(plan, data.profile)),
                    },
                  )}
                </div>
              )}
            </div>
          </Panel>
          <div className="notice warning">
            <ShieldCheck size={18} />
            <span>
              {t(
                "Profile completion is separate from professional verification. This demo does not validate enrollment, award the profile bonus, or certify an advocate.",
              )}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
