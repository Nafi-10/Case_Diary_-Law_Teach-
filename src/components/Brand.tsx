import { useTranslation } from "react-i18next";
import { Scale } from "lucide-react";
export function Brand() {
  const { t } = useTranslation("common");
  return (
    <span className="brand">
      <span className="brand-mark">
        <Scale size={25} />
      </span>
      <span className="brand-word">
        {t("Case Diary")}
        <small>{t("CLARITY. EVERY DAY.")}</small>
      </span>
    </span>
  );
}
