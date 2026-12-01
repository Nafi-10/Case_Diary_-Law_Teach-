import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  ArrowRight,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CreditCard,
  Crown,
  FolderOpen,
  Globe,
  House,
  LogOut,
  Menu,
  Scale,
  Search,
  Settings,
  UserRound,
  Users,
} from "lucide-react";
import { Avatar } from "./ui";
import { Brand } from "./Brand";
import { SectionGuide } from "./SectionGuide";
import { ProjectFooter } from "./ProjectFooter";
import { PersistenceStatus } from "./PersistenceStatus";
import { ViewErrorBoundary } from "./RouteSupport";
import { useWorkspace } from "../store";
import { activeLimit, countOwnedActiveCases, PLANS } from "../domain";
import { LanguageSwitcher } from "../i18n/LanguageSwitcher";
import { formatNumber } from "../i18n/format";
import { formatDate } from "../data/demo";
export function Shell() {
  const { t } = useTranslation("common");
  const data = useWorkspace(
    "plan",
    "cases",
    "profile",
    "name",
    "tasks",
    "activity",
  );
  const location = useLocation();
  const navigate = useNavigate();
  const [mobile, setMobile] = useState(false);
  const [menu, setMenu] = useState<"account" | "notifications" | null>(null);
  const [query, setQuery] = useState("");
  const sidebarSearchRef = useRef<HTMLInputElement>(null);
  const mobileMenuRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        if (
          window.matchMedia("(max-width: 800px)").matches &&
          !document.querySelector(".sidebar.open")
        ) {
          setMobile(true);
          window.setTimeout(() => sidebarSearchRef.current?.focus(), 0);
        } else sidebarSearchRef.current?.focus();
      }
      if (e.key === "Escape") {
        setMenu(null);
        setMobile(false);
        if (window.matchMedia("(max-width: 800px)").matches)
          mobileMenuRef.current?.focus();
      }
    };
    const click = (e: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(e.target as Node))
        setMenu(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", click);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", click);
    };
  }, []);
  const nav = [
    { label: "Dashboard", path: "/", icon: House },
    { label: "My Cases", path: "/cases", icon: BriefcaseBusiness },
    { label: "Calendar", path: "/calendar", icon: CalendarDays },
    { label: "Reminders", path: "/reminders", icon: Bell },
    { label: "Documents", path: "/documents", icon: FolderOpen },
    { label: "Tasks", path: "/tasks", icon: CheckSquare },
    { label: "Reports", path: "/reports", icon: ChartNoAxesCombined },
  ];
  const workspaceNav = [
    {
      label: "Team & Collaboration",
      path: "/team",
      icon: Users,
    },
    { label: "Subscription & Billing", path: "/billing", icon: CreditCard },
    {
      label: "Advocate Profile",
      path: "/profile",
      icon: UserRound,
    },
  ];
  const plan = PLANS.advocate.find((p) => p.name === data.plan)!;
  const used = countOwnedActiveCases(data.cases);
  const limit = activeLimit(plan, data.profile);
  const page =
    [
      ...nav,
      ...workspaceNav,
      { label: "Settings", path: "/settings" },
      { label: "About Case Diary", path: "/about" },
      { label: "Help & Support", path: "/help" },
    ].find((x) => x.path === location.pathname)?.label ??
    (location.pathname.includes("/cases/new")
      ? "Add New Case"
      : location.pathname.includes("/cases/")
        ? "Case Workspace"
        : "Workspace");
  return (
    <div
      className={`app guided-workspace ${["/calendar", "/reports", "/billing"].includes(location.pathname) ? "compact-workspace" : ""}`}
    >
      <a className="skip-link" href="#main-content">
        {t("Skip to main content")}
      </a>
      <button
        aria-label={t("Close navigation")}
        className={`mobile-backdrop ${mobile ? "show" : ""}`}
        onClick={() => setMobile(false)}
      />
      <aside
        className={`sidebar ${mobile ? "open" : ""}`}
        aria-label={t("Main navigation")}
      >
        <Link to="/" onClick={() => setMobile(false)}>
          <Brand />
        </Link>
        <form
          className="global-search sidebar-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            navigate(`/cases?q=${encodeURIComponent(query)}`);
            setMobile(false);
          }}
        >
          <Search size={14} />
          <input
            ref={sidebarSearchRef}
            aria-label={t("Search all cases")}
            placeholder={t("Search anything\u2026")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <kbd>{t("\u2318 K")}</kbd>
        </form>
        <div className="workspace-identity">
          <span className="workspace-icon">
            <Building2 size={16} />
          </span>
          <span>
            {data.name}
            <small>{t("Advocate workspace")}</small>
          </span>
        </div>
        <div className="nav-section">
          <div className="nav-label">{t("WORKSPACE")}</div>
          {nav.map(({ label, path, icon: Icon }) => (
            <NavLink
              to={path}
              end={path === "/"}
              key={path}
              onClick={() => setMobile(false)}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
            >
              <Icon />
              {t(label)}
              {path === "/cases" && (
                <span className="nav-count">{formatNumber(used)}</span>
              )}
              {path === "/tasks" && (
                <span className="nav-count">
                  {formatNumber(data.tasks.filter((task) => !task.done).length)}
                </span>
              )}
            </NavLink>
          ))}
        </div>
        <div className="nav-section">
          <div className="nav-label">{t("MANAGE")}</div>
          {workspaceNav.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              onClick={() => setMobile(false)}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
            >
              <Icon />
              {t(label)}
            </NavLink>
          ))}
        </div>
        <div className="sidebar-bottom">
          <NavLink
            to="/settings"
            className="nav-link"
            onClick={() => setMobile(false)}
          >
            <Settings />
            {t("Settings")}
          </NavLink>
          <NavLink
            to="/about"
            className="nav-link"
            onClick={() => setMobile(false)}
          >
            <BookOpen />
            {t("About Case Diary")}
          </NavLink>
          <NavLink
            to="/help"
            className="nav-link"
            onClick={() => setMobile(false)}
          >
            <CircleHelp />
            {t("Help & Support")}
          </NavLink>
          <div className="plan-teaser">
            <div className="plan-line">
              <span>
                <Crown size={13} /> &nbsp;
                {t("{{plan}} plan", { plan: plan.name })}
              </span>
              <span className="demo-badge">{t("DEMO")}</span>
            </div>
            <p>
              {t("{{used}} of {{limit}} active cases", {
                used: formatNumber(used),
                limit: formatNumber(limit),
              })}
            </p>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${Math.min(100, (used / limit) * 100)}%` }}
              />
            </div>
            <Link to="/billing" onClick={() => setMobile(false)}>
              {t("Explore your plan")}
              <ArrowRight size={12} />
            </Link>
          </div>
          <Link
            to="/profile"
            className="sidebar-profile"
            onClick={() => setMobile(false)}
          >
            <Avatar name={data.profile.name} />
            <span>
              <strong>{data.profile.name}</strong>
              <small>{t("Advocate · Workspace owner")}</small>
            </span>
            <ChevronRight size={13} />
          </Link>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-context">
            <button
              className="icon-button mobile-menu"
              ref={mobileMenuRef}
              aria-label={t("Open navigation")}
              aria-expanded={mobile}
              onClick={() => setMobile(!mobile)}
            >
              <Menu size={20} />
            </button>
            <Link
              to="/"
              className="mobile-brand"
              aria-label={t("Case Diary home")}
            >
              <span className="mobile-brand-mark">
                <Scale size={18} strokeWidth={1.8} />
              </span>
              <span className="mobile-brand-name">
                {t("Case Diary")}
                <small>{t("CLARITY. EVERY DAY.")}</small>
              </span>
            </Link>
            <House size={14} />
            <span>{t("Workspace")}</span>
            <ChevronRight size={11} />
            <strong>{t(page)}</strong>
          </div>
          <div className="topbar-right" ref={popupRef}>
            <LanguageSwitcher />
            <PersistenceStatus />
            <span className="topbar-divider" />
            <div className="popover-anchor">
              <button
                aria-label={t("Notifications")}
                aria-expanded={menu === "notifications"}
                className="icon-button notification-button"
                onClick={() =>
                  setMenu(menu === "notifications" ? null : "notifications")
                }
              >
                <Bell size={18} />
              </button>
              {menu === "notifications" && (
                <div className="popover">
                  <div className="popover-title">{t("Your activity")}</div>
                  {data.activity.slice(0, 3).map((a) => (
                    <Link to="/cases" key={a.id} onClick={() => setMenu(null)}>
                      <span>
                        <strong>{a.text}</strong>
                        <small>
                          {formatDate(a.date)}
                          {t("\u00B7 Sample activity")}
                        </small>
                      </span>
                    </Link>
                  ))}
                  <div className="separator" />
                  <Link to="/settings" onClick={() => setMenu(null)}>
                    {t("Notification preferences")}
                    <ArrowRight size={14} />
                  </Link>
                </div>
              )}
            </div>
            <div className="popover-anchor">
              <button
                className="account-button"
                aria-label={t("Account menu")}
                aria-expanded={menu === "account"}
                onClick={() => setMenu(menu === "account" ? null : "account")}
              >
                <Avatar name={data.profile.name} />
                <ChevronDown size={12} />
              </button>
              {menu === "account" && (
                <div className="popover account-popover">
                  <div className="popover-title">
                    {data.profile.name}
                    <small>{t("Advocate workspace")}</small>
                  </div>
                  <Link to="/profile" onClick={() => setMenu(null)}>
                    <UserRound size={15} />
                    {t("Advocate Profile")}
                  </Link>
                  <Link to="/welcome" onClick={() => setMenu(null)}>
                    <Globe size={15} />
                    {t("Visit public website")}
                  </Link>
                  <Link to="/signin" onClick={() => setMenu(null)}>
                    <LogOut size={15} />
                    {t("Leave demo")}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="content" id="main-content" key={location.pathname}>
          <SectionGuide />
          <ViewErrorBoundary>
            <Outlet />
          </ViewErrorBoundary>
        </main>
        <div className="content workspace-footer-wrap">
          <ProjectFooter />
        </div>
      </div>
    </div>
  );
}
