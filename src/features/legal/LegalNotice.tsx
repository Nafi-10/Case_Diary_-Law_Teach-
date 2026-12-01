import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Panel } from "../../components/ui";

export function LegalNotice({ type }: { type: "privacy" | "terms" }) {
  const { t } = useTranslation("legal");
  return (
    <section className="public-section legal-page">
      <div className="eyebrow">{t("PRODUCT PREVIEW")}</div>
      <h1>{type === "privacy" ? t("Privacy notice") : t("Terms preview")}</h1>
      <div className="notice warning" style={{ marginTop: 25 }}>
        {t(
          "This is an informational demo notice. Production legal terms and a reviewed privacy policy have not been published.",
        )}
      </div>
      <Panel>
        <div className="settings-body">
          <h2>
            {type === "privacy"
              ? t("How this preview handles data")
              : t("About this preview")}
          </h2>
          <p>
            {type === "privacy"
              ? t(
                  "Demo records, preferences and uploaded document files are saved in IndexedDB on this device when browser storage is available. The application does not send them to a server or sync them across devices. Browser data can be cleared. If saving fails, changes remain usable in the current tab but may be lost on refresh or close; check the storage status and retry in Settings. Profile image and proof selections retain filenames only. Passwords are not stored or logged.",
                )
              : t(
                  "Case Diary is currently a frontend demonstration. Sign-in, account creation, payments, invitation delivery, verification, and notification delivery are not connected to a backend.",
                )}
          </p>
          <h3>{t("Use sample information")}</h3>
          <p>
            {t(
              "Do not enter confidential legal information or upload sensitive documents. This interface does not provide production security or access enforcement.",
            )}
          </p>
          <h3>{t("Before a production launch")}</h3>
          <p>
            {t(
              "The product owner must configure identity services, secure storage, permissions, retention practices, and appropriate reviewed terms and privacy disclosures.",
            )}
          </p>
          <Link className="button primary" to="/welcome">
            {t("Back to Case Diary")}
          </Link>
        </div>
      </Panel>
    </section>
  );
}
