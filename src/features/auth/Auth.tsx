import { Trans, useTranslation } from "react-i18next";
import { LanguageSwitcher } from "../../i18n/LanguageSwitcher";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Scale,
  Users,
} from "lucide-react";
import { Brand } from "../../components/Brand";
import { Button, Field } from "../../components/ui";
import { registrationErrors } from "../../domain";
import { useAppActions } from "../../store";

export function Auth({ mode }: { mode: "signin" | "register" | "recovery" }) {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const { switchAccount } = useAppActions();
  const [show, setShow] = useState(false);
  const [touched, setTouched] = useState(false);
  const [message, setMessage] = useState("");
  const [v, setV] = useState({
    name: "",
    email: "",
    password: "",
    confirm: "",
    accepted: false,
  });
  const errors = Object.fromEntries(
    Object.entries(registrationErrors(v)).map(([field, error]) => [
      field,
      t(error),
    ]),
  );
  const register = mode === "register";
  const recovery = mode === "recovery";
  const change = (key: string, value: string | boolean) =>
    setV({ ...v, [key]: value });
  return (
    <div className={`auth-page compact-auth auth-${mode}`}>
      <div className="auth-story">
        <Link to="/welcome">
          <Brand />
        </Link>
        <div>
          <div className="eyebrow">{t("CLARITY. EVERY DAY.")}</div>
          <h2>
            {t("A little more order.")}
            <br />
            {t("A little more")}
            <br />
            <span>{t("peace of mind.")}</span>
          </h2>
          <p>
            {t(
              "One considered space for your cases, your people, and everything that comes next.",
            )}
          </p>
          <div className="auth-benefits">
            <span>
              <CheckCircle2 size={17} />
              {t("Your cases, thoughtfully organized")}
            </span>
            <span>
              <CalendarDays size={17} />
              {t("Important dates, always in view")}
            </span>
            <span>
              <Users size={17} />
              {t("Your people, on the same page")}
            </span>
          </div>
        </div>
        <small>{t("MADE WITH BANGLADESH IN MIND")}</small>
        <Scale className="auth-decoration" size={270} />
      </div>
      <div className="auth-main">
        <div
          className="auth-topbar"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <Link className="text-link" to="/welcome">
            <ArrowLeft size={13} />
            {t("Back to Case Diary")}
          </Link>
          <LanguageSwitcher />
        </div>
        <div className="auth-form-wrap">
          <div className="eyebrow">
            {register
              ? t("MAKE YOURSELF AT HOME")
              : recovery
                ? t("LET’S FIND YOUR WAY BACK")
                : t("GOOD TO SEE YOU AGAIN")}
          </div>
          <h1>
            {register
              ? t("Create your Advocate workspace")
              : recovery
                ? t("Forgot your password?")
                : t("Open your Advocate workspace")}
          </h1>
          <p>
            {register
              ? t("Use sample details to preview account setup.")
              : recovery
                ? t("Enter your email to preview the account recovery flow.")
                : t("Explore with sample cases. No email or password needed.")}
          </p>
          <div className="notice auth-demo-note">
            <LockKeyhole size={16} />
            <span>
              {t(
                "Demo only · Saves on this device when browser storage is available. No real account is created. Use sample information only.",
              )}
            </span>
          </div>
          {mode === "signin" && (
            <div className="demo-signin-options">
              <button
                className="demo-signin-card"
                onClick={() => {
                  switchAccount("advocate");
                  navigate("/");
                }}
                aria-label={t("Sign in to {{role}} demo", {
                  role: t("Advocate").toLowerCase(),
                })}
              >
                <span className="demo-role-icon">
                  <Scale size={23} />
                </span>
                <span className="demo-role-copy">
                  <strong>{t("Advocate")}</strong>
                  <small>{t("For lawyers & law chambers")}</small>
                  <p>{t("Manage cases, your team and daily court work.")}</p>
                </span>
                <span className="demo-enter">
                  {t("Open demo")} <ArrowRight size={15} />
                </span>
              </button>
            </div>
          )}
          {message && (
            <div className="notice warning" role="status">
              {t(message)}
            </div>
          )}
          <details className="auth-email-preview" open={mode !== "signin"}>
            <summary>
              {t("Email sign-in preview")} <span>{t("Not connected")}</span>
            </summary>
            <form
              onBlur={() => setTouched(true)}
              onSubmit={(e) => {
                e.preventDefault();
                if (register) {
                  if (Object.keys(errors).length) {
                    setTouched(true);
                    return;
                  }
                  switchAccount("advocate");
                  navigate("/onboarding", {
                    state: { name: v.name, email: v.email },
                  });
                  setV({ ...v, password: "", confirm: "" });
                } else {
                  setMessage(
                    recovery
                      ? "Recovery delivery is not configured. No email has been sent. Contact the product administrator after authentication is connected."
                      : "Sign-in is not configured. No authentication has taken place. Use the demo button below to explore the product.",
                  );
                  setV({ ...v, password: "", confirm: "" });
                }
              }}
            >
              <div className={register ? "registration-grid" : "stack"}>
                {register && (
                  <Field
                    label={t("Full name *")}
                    error={touched ? errors.name : undefined}
                  >
                    <input
                      autoComplete="name"
                      required
                      value={v.name}
                      onChange={(e) => change("name", e.target.value)}
                      placeholder={t("Your full name")}
                    />
                  </Field>
                )}
                <Field
                  label={t("Email address *")}
                  error={register && touched ? errors.email : undefined}
                >
                  <input
                    autoComplete="email"
                    type="email"
                    required
                    value={v.email}
                    onChange={(e) => change("email", e.target.value)}
                    placeholder="you@example.com"
                  />
                </Field>
                {!recovery && (
                  <Field
                    label={register ? t("New password *") : t("Password *")}
                    error={register && touched ? errors.password : undefined}
                  >
                    <span className="password-input">
                      <input
                        type={show ? "text" : "password"}
                        autoComplete={
                          register ? "new-password" : "current-password"
                        }
                        required
                        value={v.password}
                        onChange={(e) => change("password", e.target.value)}
                        placeholder={
                          register
                            ? t("At least 10 characters")
                            : t("Enter your password")
                        }
                      />
                      <button
                        type="button"
                        aria-label={
                          show ? t("Hide password") : t("Show password")
                        }
                        className="icon-button"
                        onClick={() => setShow(!show)}
                      >
                        {show ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </span>
                  </Field>
                )}
                {register && (
                  <>
                    <Field
                      label={t("Confirm password *")}
                      error={touched ? errors.confirm : undefined}
                    >
                      <input
                        autoComplete="new-password"
                        type={show ? "text" : "password"}
                        required
                        value={v.confirm}
                        onChange={(e) => change("confirm", e.target.value)}
                        placeholder={t("Enter your password again")}
                      />
                    </Field>
                    <small className="registration-full password-hint">
                      {t(
                        "Password: 10+ characters with uppercase, lowercase and a number.",
                      )}
                    </small>
                    <div className="registration-full">
                      <label className="terms-check">
                        <input
                          type="checkbox"
                          checked={v.accepted}
                          onChange={(e) => change("accepted", e.target.checked)}
                        />
                        <span>
                          <Trans
                            t={t}
                            i18nKey="I’ve reviewed the <terms>terms preview</terms> and <privacy>privacy notice</privacy>."
                            components={{
                              terms: <Link to="/terms" />,
                              privacy: <Link to="/privacy" />,
                            }}
                          />
                        </span>
                      </label>
                      {touched && errors.accepted && (
                        <small className="field-error">{errors.accepted}</small>
                      )}
                    </div>
                  </>
                )}
                {mode === "signin" && (
                  <Link
                    to="/forgot-password"
                    className="text-link"
                    style={{ justifyContent: "flex-end" }}
                  >
                    {t("Forgot password?")}
                  </Link>
                )}
                <Button
                  className="registration-full"
                  type="submit"
                  disabled={register && Object.keys(errors).length > 0}
                >
                  {register
                    ? t("Continue to profile setup")
                    : recovery
                      ? t("Preview recovery request")
                      : t("Sign in")}
                  <ArrowRight size={15} />
                </Button>
              </div>
            </form>
          </details>
          <div className="auth-switch">
            {register ? (
              <>
                {t("Want to try it first?")}{" "}
                <Link to="/signin">{t("Open a demo workspace")}</Link>
              </>
            ) : recovery ? (
              <Link to="/signin">{t("Back to sign in")}</Link>
            ) : (
              <>
                {t("Want to personalize your workspace?")}{" "}
                <Link to="/register">{t("Preview account setup")}</Link>
              </>
            )}
          </div>
          <p className="auth-legal">
            <Link to="/terms">{t("Terms preview")}</Link> ·{" "}
            <Link to="/privacy">{t("Privacy notice")}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
