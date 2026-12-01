import { formatNumber } from "../../i18n/format";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Info, Plus, ShieldCheck } from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Field,
  Modal,
  PageHeader,
  Panel,
} from "../../components/ui";
import { useWorkspace, useWorkspaceActions, useAppActions } from "../../store";
import { PLANS } from "../../domain";
import { uid } from "../../data/demo";
import type { Member } from "../../types";
import { roleHelp } from "./roleHelp";

export function Team() {
  const { t } = useTranslation("team");
  const data = useWorkspace("plan", "members", "cases");
  const { update, log } = useWorkspaceActions();
  const { notify } = useAppActions();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({
    name: "",
    email: "",
    role: "Viewer" as Member["role"],
    scope: "",
  });
  const [error, setError] = useState<{
    key: string;
    plan?: string;
    seats?: number;
  } | null>(null);
  const [roleChange, setRoleChange] = useState<{
    id: string;
    role: Member["role"];
  } | null>(null);
  const plan = PLANS.advocate.find((p) => p.name === data.plan)!;
  return (
    <>
      <PageHeader
        eyebrow={t("GOOD WORK, TOGETHER")}
        title={t("Team & collaboration")}
        description={t(
          "The right people. The right access. A shared sense of progress.",
        )}
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus size={14} />
            {t("Prepare invitation")}
          </Button>
        }
      />
      <div className="notice">
        <ShieldCheck size={17} />
        <span>
          {t(
            "Demo access preview. Invitations are local drafts and are not emailed. Each person needs an individual login; a shared case does not grant workspace-wide access.",
          )}
        </span>
      </div>
      <div className="detail-grid">
        <Panel
          title={t("Workspace members")}
          meta={
            <span className="count">
              {t("{{used}} / {{total}} seats", {
                used: formatNumber(data.members.length),
                total: formatNumber(plan.users),
              })}
            </span>
          }
        >
          <div className="member-list">
            {data.members.map((m, i) => (
              <div
                className="member-row record-card"
                key={m.id}
                data-tone={m.status.toLowerCase()}
              >
                <Avatar name={m.name} index={i} />
                <div>
                  <h3>{m.name}</h3>
                  <p>{m.email}</p>
                  <p>
                    {["Workspace", "Assigned cases"].includes(m.scope)
                      ? t(m.scope)
                      : m.scope}{" "}
                    {m.status === "Pending"
                      ? t("· Local invitation draft")
                      : ""}
                  </p>
                </div>
                {m.role === "Owner" ? (
                  <Badge>{t("Owner")}</Badge>
                ) : (
                  <select
                    aria-label={t("Role for {{name}}", { name: m.name })}
                    value={m.role}
                    onChange={(e) =>
                      setRoleChange({
                        id: m.id,
                        role: e.target.value as Member["role"],
                      })
                    }
                  >
                    {(
                      ["Admin", "Advocate", "Assistant", "Viewer"] as const
                    ).map((r) => (
                      <option key={r} value={r}>
                        {t(r)}
                      </option>
                    ))}
                  </select>
                )}
                <Badge tone={m.status === "Pending" ? "warning" : ""}>
                  {m.status === "Pending" ? "Draft" : m.status}
                </Badge>
              </div>
            ))}
          </div>
          <div
            className="panel-body"
            style={{ paddingTop: 20, fontSize: 11, color: "#829275" }}
          >
            {t(
              "Seats include the owner, juniors, staff and pending invitations. Each member uses a separate login with assigned access. Clients receiving case messages do not need staff seats. Client delivery is not connected in this demo.",
            )}
          </div>
        </Panel>
        <Panel title={t("Permission guide")}>
          <div className="panel-body">
            {Object.entries(roleHelp).map(([role, help]) => (
              <div key={role} style={{ marginBottom: 20 }}>
                <h3 style={{ fontSize: 12, marginBottom: 5 }}>{t(role)}</h3>
                <p style={{ fontSize: 10, lineHeight: 1.8 }}>{t(help)}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      {open && (
        <Modal
          title={t("Prepare an invitation")}
          description={t(
            "Choose a specific case or workspace scope. This creates a local draft only.",
          )}
          onClose={() => setOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!v.name.trim()) return;
              if (
                data.members.some(
                  (m) => m.email.toLowerCase() === v.email.toLowerCase().trim(),
                )
              ) {
                setError({
                  key: "This email is already listed in the workspace.",
                });
                return;
              }
              if (data.members.length >= plan.users) {
                setError({
                  key: "Your {{plan}} demo has {{seats}} seats. Select a larger demo plan to preview another member.",
                  plan: plan.name,
                  seats: plan.users,
                });
                return;
              }
              update((d) => ({
                ...d,
                members: [
                  ...d.members,
                  {
                    ...v,
                    name: v.name.trim(),
                    email: v.email.trim(),
                    id: uid(),
                    status: "Pending",
                  },
                ],
              }));
              log(`Invitation draft prepared for ${v.name}`);
              notify(
                t(
                  "Invitation draft added to this demo workspace. No email has been sent.",
                ),
              );
              setOpen(false);
              setV({ name: "", email: "", role: "Viewer", scope: "" });
            }}
          >
            {error && (
              <div className="notice warning" role="alert">
                {t(error.key, {
                  plan: error.plan,
                  seats:
                    error.seats === undefined
                      ? undefined
                      : formatNumber(error.seats),
                })}
              </div>
            )}
            <div className="form-grid">
              <Field label={t("Name *")}>
                <input
                  required
                  value={v.name}
                  onChange={(e) => setV({ ...v, name: e.target.value })}
                />
              </Field>
              <Field label={t("Email *")}>
                <input
                  type="email"
                  required
                  value={v.email}
                  onChange={(e) => setV({ ...v, email: e.target.value })}
                />
              </Field>
              <Field label={t("Role")}>
                <select
                  value={v.role}
                  onChange={(e) =>
                    setV({ ...v, role: e.target.value as Member["role"] })
                  }
                >
                  {["Admin", "Advocate", "Assistant", "Viewer"].map((r) => (
                    <option key={r} value={r}>
                      {t(r)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("Access scope *")}>
                <select
                  value={v.scope}
                  required
                  onChange={(e) => setV({ ...v, scope: e.target.value })}
                >
                  <option value="">{t("Choose a scope")}</option>
                  <option value="Workspace">{t("Entire workspace")}</option>
                  {data.cases.map((c) => (
                    <option key={c.id} value={c.number}>
                      {t("{{caseNumber}} only", { caseNumber: c.number })}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="notice full" style={{ marginBottom: 0 }}>
                <Info size={15} />
                {t(roleHelp[v.role])}
              </div>
            </div>
            <div className="form-actions">
              <Button
                variant="secondary"
                type="button"
                onClick={() => setOpen(false)}
              >
                {t("Cancel")}
              </Button>
              <Button type="submit">{t("Save invitation draft")}</Button>
            </div>
          </form>
        </Modal>
      )}
      {roleChange && (
        <Modal
          title={t("Preview a role change")}
          description={t(
            "This updates the sample member’s role. It does not change access in any real system.",
          )}
          onClose={() => setRoleChange(null)}
        >
          <div className="notice">{t(roleHelp[roleChange.role])}</div>
          <div className="form-actions">
            <Button variant="secondary" onClick={() => setRoleChange(null)}>
              {t("Cancel")}
            </Button>
            <Button
              onClick={() => {
                update((d) => ({
                  ...d,
                  members: d.members.map((m) =>
                    m.id === roleChange.id
                      ? { ...m, role: roleChange.role }
                      : m,
                  ),
                }));
                notify(
                  t(
                    "Demo role updated. Backend permission enforcement is not configured.",
                  ),
                );
                setRoleChange(null);
              }}
            >
              {t("Update demo role")}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
