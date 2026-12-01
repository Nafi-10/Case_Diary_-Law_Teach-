import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "../../i18n/LanguageSwitcher";
import { useState } from "react";
import { Link, Outlet } from "react-router-dom";
import { ArrowRight, Menu, X } from "lucide-react";
import { Brand } from "../../components/Brand";
import { ProjectFooter } from "../../components/ProjectFooter";

export function PublicLayout() {
  const { t } = useTranslation("public");
  const [menu, setMenu] = useState(false);
  return (
    <div className="public-site">
      <header className="public-header">
        <Link to="/welcome" onClick={() => setMenu(false)}>
          <Brand />
        </Link>
        <nav
          className={menu ? "visible" : ""}
          aria-label={t("Website navigation")}
        >
          <Link to="/welcome#features" onClick={() => setMenu(false)}>
            {t("Features")}
          </Link>
          <Link to="/welcome#how-it-works" onClick={() => setMenu(false)}>
            {t("How it works")}
          </Link>
          <Link to="/pricing" onClick={() => setMenu(false)}>
            {t("Pricing")}
          </Link>
          <Link to="/help" onClick={() => setMenu(false)}>
            {t("Help")}
          </Link>
        </nav>
        <div className="header-actions">
          <LanguageSwitcher />
          <Link to="/signin" className="public-signin">
            {t("Sign in")}
          </Link>
          <Link to="/register" className="button primary">
            {t("Get started free")}
            <ArrowRight size={14} />
          </Link>
          <button
            className="icon-button public-menu"
            aria-label={t("Toggle website navigation")}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </header>
      <Outlet />
      <ProjectFooter variant="public" />
    </div>
  );
}
