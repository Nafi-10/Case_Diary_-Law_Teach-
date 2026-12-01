import { useTranslation } from "react-i18next";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  CreditCard,
  Download,
  Info,
  LockKeyhole,
  Mail,
  Users,
} from "lucide-react";
import {
  Badge,
  Button,
  Field,
  Modal,
  PageHeader,
  Panel,
  downloadText,
} from "../../components/ui";
import {
  useWorkspace,
  useWorkspaceActions,
  useAppActions,
  usePersistence,
} from "../../store";
import { PersistenceStatus } from "../../components/PersistenceStatus";

export function Settings() {
  const { t } = useTranslation("settings");
  const data = useWorkspace(
    "cases",
    "tasks",
    "reminders",
    "documents",
    "members",
    "profile",
    "name",
    "plan",
    "notificationPreferences",
    "activity",
  );
  const { update } = useWorkspaceActions();
  const { notify, reset, retrySave } = useAppActions();
  const persistence = usePersistence();
  const [section, setSection] = useState("Account details");
  const [workspace, setWorkspace] = useState(data.name);
  const [resetOpen, setResetOpen] = useState(false);
  const [email, setEmail] = useState(data.profile.email);
  const [resetting, setResetting] = useState(false);
  const resetPending = useRef(false);
  const [retrying, setRetrying] = useState(false);
  return (
    <>
      <PageHeader
        eyebrow={t("MAKE YOURSELF AT HOME")}
        title={t("Settings")}
        description={t("A workspace that feels right for the way you work.")}
      />
      <div className="settings-layout">
        <nav className="settings-nav" aria-label={t("Settings sections")}>
          {[
            "Account details",
            "Security",
            "Notifications",
            "Workspace",
            "Data & privacy",
          ].map((s) => (
            <button
              key={s}
              className={section === s ? "active" : ""}
              onClick={() => setSection(s)}
            >
              {t(s)}
            </button>
          ))}
        </nav>
        <Panel>
          <div className="settings-body">
            {section === "Account details" && (
              <>
                <h2>{t("Account details")}</h2>
                <p>
                  {t(
                    "Your individual identity, separate from the workspaces you belong to.",
                  )}
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    update((d) => ({ ...d, profile: { ...d.profile, email } }));
                    notify(
                      t(
                        "Demo contact email updated. Email ownership has not been verified.",
                      ),
                    );
                  }}
                >
                  <Field label={t("Contact email")}>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </Field>
                  <div className="notice" style={{ marginTop: 20 }}>
                    {t(
                      "This is a local contact-field preview, not a login-email change. Real account changes require email ownership verification.",
                    )}
                  </div>
                  <div className="header-actions">
                    <Button type="submit">{t("Save in demo")}</Button>
                    <Link className="button secondary" to="/profile">
                      {t("Edit full profile")}
                    </Link>
                  </div>
                </form>
              </>
            )}
            {section === "Security" && (
              <>
                <h2>{t("Security & sign-in")}</h2>
                <p>
                  {t(
                    "Authentication must be connected before these settings can be enabled.",
                  )}
                </p>
                {[
                  ["Password", "No password account is created in this demo."],
                  ["Google account", "OAuth provider is not configured."],
                  [
                    "Multi-factor authentication",
                    "Requires an identity provider.",
                  ],
                  ["Active sessions", "Session management is not configured."],
                  ["Account recovery", "Recovery emails are not configured."],
                ].map(([title, desc]) => (
                  <div className="toggle-row" key={title}>
                    <div>
                      <h3>{t(title)}</h3>
                      <p>{t(desc)}</p>
                    </div>
                    <Badge tone="warning">{t("Not connected")}</Badge>
                  </div>
                ))}
                <div className="notice" style={{ marginTop: 25 }}>
                  <LockKeyhole size={18} />
                  {t(
                    "Passwords are never stored or logged by this frontend. Production authentication and session enforcement belong on the server.",
                  )}
                </div>
              </>
            )}
            {section === "Notifications" && (
              <>
                <h2>{t("A thoughtful amount of notice")}</h2>
                <p>
                  {t(
                    "Choose what you want to see in your workspace. Preferences save on this device when browser storage is available.",
                  )}
                </p>
                {(
                  [
                    [
                      "hearings",
                      "Hearing reminders",
                      "Keep upcoming court dates in view.",
                    ],
                    ["tasks", "Task reminders", "A prompt for the next step."],
                    [
                      "updates",
                      "Case updates & invitations",
                      "Follow activity from your collaborators.",
                    ],
                  ] as const
                ).map(([key, title, desc]) => (
                  <div className="toggle-row" key={key}>
                    <div>
                      <h3>{t(title)}</h3>
                      <p>{t(desc)}</p>
                    </div>
                    <button
                      role="switch"
                      aria-checked={data.notificationPreferences[key]}
                      aria-label={t(title)}
                      className={`toggle ${data.notificationPreferences[key] ? "on" : ""}`}
                      onClick={() => {
                        update((d) => ({
                          ...d,
                          notificationPreferences: {
                            ...d.notificationPreferences,
                            [key]: !d.notificationPreferences[key],
                          },
                        }));
                        notify(
                          t(
                            "Demo preference updated. Notification delivery is not configured.",
                          ),
                        );
                      }}
                    />
                  </div>
                ))}
                <div className="notice warning" style={{ marginTop: 24 }}>
                  <Mail size={16} />
                  {t(
                    "Email, push, and SMS delivery are not connected. These controls update local preferences only.",
                  )}
                </div>
              </>
            )}
            {section === "Workspace" && (
              <>
                <h2>{t("Your shared working space")}</h2>
                <p>
                  {t(
                    "Cases, members, and subscriptions belong to the workspace.",
                  )}
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!workspace.trim()) return;
                    update((d) => ({ ...d, name: workspace.trim() }));
                    notify(t("Workspace name updated in this demo workspace."));
                  }}
                >
                  <Field label={t("Workspace name *")}>
                    <input
                      required
                      value={workspace}
                      onChange={(e) => setWorkspace(e.target.value)}
                    />
                  </Field>
                  <div className="form-actions">
                    <Button type="submit">{t("Save workspace")}</Button>
                  </div>
                </form>
                <div className="header-actions" style={{ marginTop: 23 }}>
                  <Link className="button secondary" to="/team">
                    <Users size={14} />
                    {t("Manage members")}
                  </Link>
                  <Link className="button secondary" to="/billing">
                    <CreditCard size={14} />
                    {t("Subscription")}
                  </Link>
                </div>
              </>
            )}
            {section === "Data & privacy" && (
              <>
                <h2>{t("Your records stay yours")}</h2>
                <p>
                  {persistence.status === "memory"
                    ? t(
                        "The memory adapter is selected. Records, preferences and files stay in this tab and are not saved between visits.",
                      )
                    : t(
                        "Records, preferences and document files use {{storage}} on this device. There is no server backup or cross-device sync. Your browser can clear this data; keep your own copies of files.",
                        { storage: persistence.storageName },
                      )}
                </p>
                <div className="toggle-row">
                  <div>
                    <h3>{t("On-device storage")}</h3>
                    <p>
                      <PersistenceStatus className="" /> ·{" "}
                      {persistence.storageName}
                    </p>
                    {persistence.status === "error" && (
                      <p role="alert">
                        {t(
                          persistence.error ||
                            "Browser storage is unavailable.",
                        )}{" "}
                        {t(
                          "Changes remain usable in this tab but may be lost on refresh or close.",
                        )}
                      </p>
                    )}
                    {persistence.canRetry === false && (
                      <p>
                        {t(
                          "The saved copy could not be opened and has been preserved. Reset the Advocate demo workspace to replace that unreadable copy with fresh sample data. Export any current metadata and download files you want to keep first.",
                        )}
                      </p>
                    )}
                  </div>
                  {persistence.canRetry !== false &&
                    persistence.status === "error" && (
                      <Button
                        variant="secondary"
                        disabled={retrying || resetting}
                        onClick={async () => {
                          setRetrying(true);
                          try {
                            const saved = await retrySave();
                            notify(
                              saved
                                ? t("Demo data saved on this device.")
                                : t(
                                    "Local saving is still unavailable. Keep this tab open to retain your changes.",
                                  ),
                            );
                          } finally {
                            setRetrying(false);
                          }
                        }}
                      >
                        {retrying ? t("Retrying…") : t("Retry saving")}
                      </Button>
                    )}
                </div>
                <div className="notice">
                  <Info size={16} />
                  {t(
                    "Use sample information only. Authentication and production access controls are not configured. Profile image and proof selections retain filenames only, not file contents.",
                  )}
                </div>
                <p>
                  {t(
                    "JSON exports contain record metadata only. Uploaded document contents are excluded; download each file from Documents to keep it.",
                  )}
                </p>
                <div className="header-actions">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      const safe = {
                        ...data,
                        exportNotice:
                          "Metadata only. Uploaded file contents are not included. Download files separately from Documents.",
                        documents: data.documents.map(({ file, ...doc }) => ({
                          ...doc,
                          fileAvailableInExport: false,
                          hadFileAttached: Boolean(file),
                        })),
                      };
                      downloadText(
                        "case-diary-demo-export.json",
                        JSON.stringify(safe, null, 2),
                        "application/json",
                      );
                    }}
                  >
                    <Download size={14} />
                    {t("Export metadata")}
                  </Button>
                  <Button variant="ghost" onClick={() => setResetOpen(true)}>
                    {t("Reset demo workspace")}
                  </Button>
                </div>
                <div className="toggle-row">
                  <div>
                    <h3>{t("Workspace closure")}</h3>
                    <p>
                      {t(
                        "Not available until a backend and record-retention policy are configured.",
                      )}
                    </p>
                  </div>
                  <Badge tone="warning">{t("Not connected")}</Badge>
                </div>
              </>
            )}
          </div>
        </Panel>
      </div>
      {resetOpen && (
        <Modal
          title={t("Reset the demo?")}
          description={t(
            "This clears the locally stored records, preferences and uploaded files for the Advocate demo workspace, then restores its sample data. Export metadata and download any files you want to keep first.",
          )}
          onClose={() => {
            if (!resetPending.current) setResetOpen(false);
          }}
        >
          <div className="form-actions">
            <Button
              variant="secondary"
              disabled={resetting}
              onClick={() => setResetOpen(false)}
            >
              {t("Keep my changes")}
            </Button>
            <Button
              variant="danger"
              disabled={resetting}
              onClick={async () => {
                if (resetPending.current) return;
                resetPending.current = true;
                setResetting(true);
                try {
                  const restored = await reset();
                  if (restored) setResetOpen(false);
                  notify(
                    restored
                      ? t(
                          "Advocate demo workspace restored {{location}}. Previous uploads and edits were cleared.",
                          {
                            location:
                              persistence.status === "memory"
                                ? t("in this tab")
                                : t("on this device"),
                          },
                        )
                      : t(
                          "Reset could not be saved. Your current demo data has been kept; retry when browser storage is available.",
                        ),
                  );
                } finally {
                  resetPending.current = false;
                  setResetting(false);
                }
              }}
            >
              {resetting ? t("Resetting…") : t("Reset workspace")}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
