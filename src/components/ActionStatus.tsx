import { actionHighlight } from "../domain";
import { todayISO } from "../data/demo";
import { useTranslation } from "react-i18next";

export function ActionStatus({ done, due }: { done: boolean; due: string }) {
  const { t } = useTranslation("common");
  const state = actionHighlight(done, due, todayISO());
  return (
    <span className="record-status" data-tone={state.tone}>
      {t(state.label)}
    </span>
  );
}
