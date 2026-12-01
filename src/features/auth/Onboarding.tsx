import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "../../i18n/LanguageSwitcher";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Brand } from "../../components/Brand";
import { Button, Field } from "../../components/ui";
import { useWorkspace, useWorkspaceActions, useAppActions } from "../../store";
import { InfoIcon } from "./InfoIcon";

export function Onboarding() {
  const { t } = useTranslation("auth");
  const data = useWorkspace("profile");
  const { update } = useWorkspaceActions();
  const { notify } = useAppActions();
  const navigate = useNavigate();
  const location = useLocation();
  const incoming = location.state as { name?: string; email?: string } | null;
  const [v, setV] = useState({
    ...data.profile,
    name: incoming?.name || data.profile.name,
    email: incoming?.email || data.profile.email,
  });
  return (
    <div className="onboarding-page">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          maxWidth: 680,
          margin: "0 auto 28px",
        }}
      >
        <Link to="/welcome">
          <Brand />
        </Link>
        <LanguageSwitcher />
      </div>
      <div className="onboarding-card panel">
        <div className="eyebrow">{t("A THOUGHTFUL FIRST STEP")}</div>
        <h1>{t("Make this space yours.")}</h1>
        <p style={{ margin: "12px 0 24px", fontSize: 12 }}>
          {t("A few details to personalize your practice workspace.")}
        </p>
        <div className="notice">
          <InfoIcon />
          {t(
            "Demo onboarding only. Email ownership, account creation, and enrollment verification are not configured.",
          )}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            update((d) => ({
              ...d,
              profile: {
                ...v,
                verification: "Incomplete",
                bonusEligible: false,
              },
            }));
            notify(
              t("Demo profile personalized. No real account has been created."),
            );
            navigate("/");
          }}
        >
          <div className="form-grid">
            <Field label={t("Full name *")}>
              <input
                required
                value={v.name}
                onChange={(e) => setV({ ...v, name: e.target.value })}
              />
            </Field>
            <Field label={t("Location")}>
              <input
                value={v.location}
                onChange={(e) => setV({ ...v, location: e.target.value })}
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
                onChange={(e) => setV({ ...v, association: e.target.value })}
              />
            </Field>
            <Field
              label={t("Proof of enrollment")}
              hint={t(
                "PDF or image, up to 10 MB. Only the filename is retained, not the file.",
              )}
              className="full"
            >
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f && f.size <= 10 * 1024 * 1024)
                    setV({ ...v, proof: f.name });
                  else if (f)
                    notify(t("File is too large. Choose a file under 10 MB."));
                }}
              />
            </Field>
            <Field
              label={t("Profile image")}
              hint={t(
                "JPG or PNG, up to 10 MB. Only the filename is retained, not the image.",
              )}
              className="full"
            >
              <input
                type="file"
                accept=".jpg,.jpeg,.png"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f && f.size <= 10 * 1024 * 1024)
                    setV({ ...v, image: f.name });
                  else if (f)
                    notify(t("File is too large. Choose a file under 10 MB."));
                }}
              />
            </Field>
          </div>
          <p style={{ fontSize: 11, lineHeight: 1.8, marginTop: 24 }}>
            {t(
              "Completing your profile does not mean your professional status is verified. Verification stays incomplete until a connected review process validates it.",
            )}
          </p>
          <div className="form-actions">
            <Link className="button secondary" to="/">
              {t("Finish later")}
            </Link>
            <Button type="submit">
              {t("Open my demo workspace")}
              <ArrowRight size={14} />
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
