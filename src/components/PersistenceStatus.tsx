import { usePersistence } from "../store";
import { useTranslation } from "react-i18next";

export function PersistenceStatus({
  className = "demo-badge",
}: {
  className?: string;
}) {
  const { t } = useTranslation("common");
  const { status, storageName, error, canRetry } = usePersistence();
  const labels = {
    loading: "Opening local data…",
    saving: "Saving on this device…",
    saved: "Saved on this device",
    memory: "This tab only",
    error: "Local save failed",
  };
  const description =
    status === "memory"
      ? t(
          "The memory adapter is selected. Changes stay in this tab and are not saved between visits.",
        )
      : status === "error"
        ? `${t(error || "Browser storage is unavailable.")} ${t("Changes remain usable in this tab but may be lost when it closes or refreshes.")} ${t(canRetry === false ? "Review the saved data issue in Settings > Data & privacy." : "Retry in Settings > Data & privacy.")}`
        : t(
            "{{storage}} stores demo data on this device. No server backup or cross-device sync. Browser data can be cleared. Use sample information only.",
            { storage: storageName },
          );

  return (
    <span
      className={className}
      role="status"
      title={description}
      data-status={status}
    >
      {t(labels[status])}
    </span>
  );
}
