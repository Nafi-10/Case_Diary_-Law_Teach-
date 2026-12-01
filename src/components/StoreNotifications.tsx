import { useTranslation } from "react-i18next";
import { CheckCircle2, X } from "lucide-react";
import { useAppActions, useStoreSelector } from "../state/hooks";
import type { WorkspaceStoreState } from "../state/types";
const selectToast = (state: WorkspaceStoreState) => state.toast;
export function StoreNotifications() {
  const { t } = useTranslation("common");
  const message = useStoreSelector(selectToast);
  const { notify } = useAppActions();
  if (!message) return null;
  return (
    <div className="toast" role="status">
      <CheckCircle2 size={17} />
      <span>{t(message)}</span>
      <button
        className="icon-button"
        onClick={() => notify("")}
        aria-label={t("Dismiss notification")}
      >
        <X size={16} />
      </button>
    </div>
  );
}
