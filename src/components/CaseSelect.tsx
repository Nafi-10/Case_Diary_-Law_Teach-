import { useWorkspace } from "../store";
import { useTranslation } from "react-i18next";

export function CaseSelect({
  value,
  onChange,
  optional = true,
}: {
  value: string;
  onChange: (v: string) => void;
  optional?: boolean;
}) {
  const { t } = useTranslation("common");
  const data = useWorkspace("cases");
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={!optional}
    >
      <option value="">
        {t(optional ? "No related case" : "Select a case")}
      </option>
      {data.cases.map((c) => (
        <option key={c.id} value={c.id}>
          {c.number} · {c.party}
        </option>
      ))}
    </select>
  );
}
