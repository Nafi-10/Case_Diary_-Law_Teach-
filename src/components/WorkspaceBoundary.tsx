import { useTranslation } from "react-i18next";
import { Fragment } from "react";
import type { ReactNode } from "react";
import { useStoreSelector } from "../state/hooks";
import type { WorkspaceStoreState } from "../state/types";
const selectReady = (state: WorkspaceStoreState) => state.hydrated;
const selectEpoch = (state: WorkspaceStoreState) => state.resetEpoch;
export function WorkspaceBoundary({ children }: { children: ReactNode }) {
  const { t } = useTranslation("common");
  const ready = useStoreSelector(selectReady);
  const epoch = useStoreSelector(selectEpoch);
  if (!ready)
    return (
      <div className="workspace-loading" role="status">
        {t("Opening your saved workspace\u2026")}
      </div>
    );
  return <Fragment key={epoch}>{children}</Fragment>;
}
