import { useState, useSyncExternalStore } from "react";
import { Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  changeLanguage,
  getFailedBanglaNamespaces,
  retryBanglaTranslations,
  subscribeToCatalogFailures,
} from "./index";
import type { Language } from "./language";

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation("common");
  const [busy, setBusy] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [message, setMessage] = useState("");
  const failedNamespaces = useSyncExternalStore(
    subscribeToCatalogFailures,
    getFailedBanglaNamespaces,
    getFailedBanglaNamespaces,
  );
  const incomplete = i18n.language === "bn" && failedNamespaces.length > 0;
  return (
    <div className="language-control">
      <label className="language-switcher" title={t("Choose your language")}>
        <Languages size={15} aria-hidden="true" />
        <select
          aria-label={t("Language")}
          value={i18n.language === "bn" ? "bn" : "en"}
          disabled={busy || retrying}
          onChange={async (event) => {
            const language = event.target.value as Language;
            setBusy(true);
            setMessage("");
            try {
              const saved = await changeLanguage(language);
              if (!saved)
                setMessage(
                  "Language changed for this tab. Your browser could not save the preference.",
                );
            } catch {
              setMessage(
                "The language could not be loaded. Check your connection and try again.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <option value="en" lang="en">
            English
          </option>
          <option value="bn" lang="bn">
            বাংলা
          </option>
        </select>
      </label>
      {(message || incomplete) && (
        <div className="language-message" role="status">
          {message && <p>{t(message)}</p>}
          {incomplete && (
            <>
              <p>
                {t(
                  "Some Bangla translations could not be loaded. English is shown where needed. Check your connection and retry.",
                )}
              </p>
              <button
                type="button"
                className="button secondary language-retry"
                disabled={busy || retrying}
                onClick={async () => {
                  setRetrying(true);
                  try {
                    await retryBanglaTranslations();
                  } catch {
                    // Keep the fallback notice and allow another attempt.
                  } finally {
                    setRetrying(false);
                  }
                }}
              >
                {retrying
                  ? t("Retrying translations…")
                  : t("Retry translations")}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
