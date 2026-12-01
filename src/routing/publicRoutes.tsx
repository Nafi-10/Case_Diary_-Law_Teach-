import { lazy } from "react";
import { Route } from "react-router-dom";
import { RouteBoundary } from "./RouteBoundary";

const PublicLayout = lazy(() =>
  import("../features/public/PublicLayout").then((module) => ({
    default: module.PublicLayout,
  })),
);
const Landing = lazy(() =>
  import("../features/public/Landing").then((module) => ({
    default: module.Landing,
  })),
);
const Pricing = lazy(() =>
  import("../features/billing/Pricing").then((module) => ({
    default: module.Pricing,
  })),
);
const LegalNotice = lazy(() =>
  import("../features/legal/LegalNotice").then((module) => ({
    default: module.LegalNotice,
  })),
);

export const publicRoutes = (
  <Route
    element={
      <RouteBoundary fullPage>
        <PublicLayout />
      </RouteBoundary>
    }
  >
    <Route
      path="welcome"
      element={
        <RouteBoundary>
          <Landing />
        </RouteBoundary>
      }
    />
    <Route
      path="pricing"
      element={
        <RouteBoundary>
          <Pricing />
        </RouteBoundary>
      }
    />
    <Route
      path="privacy"
      element={
        <RouteBoundary>
          <LegalNotice type="privacy" />
        </RouteBoundary>
      }
    />
    <Route
      path="terms"
      element={
        <RouteBoundary>
          <LegalNotice type="terms" />
        </RouteBoundary>
      }
    />
  </Route>
);
