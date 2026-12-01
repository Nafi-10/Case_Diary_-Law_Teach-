import { Component, Suspense } from "react";
import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { ScrollToTop } from "../components/RouteSupport";
import "./route-loading.css";
import { useTranslation } from "react-i18next";

type BoundaryProps = { children: ReactNode; fullPage?: boolean };
type ErrorBoundaryProps = BoundaryProps & {
  pathname: string;
  messages: { title: string; description: string; reload: string };
};
type ErrorBoundaryState = { failed: boolean; pathname: string };

class RouteErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state = { failed: false, pathname: this.props.pathname };

  static getDerivedStateFromProps(
    { pathname }: ErrorBoundaryProps,
    state: ErrorBoundaryState,
  ) {
    return pathname === state.pathname ? null : { failed: false, pathname };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <div
        className={`route-status${this.props.fullPage ? " route-status-full" : ""}`}
        role="alert"
      >
        <h2>{this.props.messages.title}</h2>
        <p>{this.props.messages.description}</p>
        <button
          className="button primary"
          onClick={() => window.location.reload()}
        >
          {this.props.messages.reload}
        </button>
      </div>
    );
  }
}

export function RouteBoundary({ children, fullPage = false }: BoundaryProps) {
  const { t } = useTranslation("common");
  const { pathname } = useLocation();

  return (
    <RouteErrorBoundary
      pathname={pathname}
      fullPage={fullPage}
      messages={{
        title: t("This page could not be loaded"),
        description: t(
          "Check your connection, then reload the page to try again.",
        ),
        reload: t("Reload page"),
      }}
    >
      <Suspense
        fallback={
          <div
            className={`route-status${fullPage ? " route-status-full" : ""}`}
            role="status"
            aria-live="polite"
            aria-busy="true"
          >
            <span className="route-loading-mark" aria-hidden="true" />
            <h2>{t("Loading your page")}</h2>
            <p>{t("Case Diary will be ready in a moment.")}</p>
          </div>
        }
      >
        {children}
        <ScrollToTop />
      </Suspense>
    </RouteErrorBoundary>
  );
}
