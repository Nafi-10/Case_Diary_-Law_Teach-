import { lazy } from "react";
import { Route } from "react-router-dom";
import { RouteBoundary } from "./RouteBoundary";

const Auth = lazy(() =>
  import("../features/auth/Auth").then((module) => ({ default: module.Auth })),
);
const AccountLayout = lazy(() =>
  import("../features/auth/AccountLayout").then((module) => ({
    default: module.AccountLayout,
  })),
);
const Onboarding = lazy(() =>
  import("../features/auth/Onboarding").then((module) => ({
    default: module.Onboarding,
  })),
);

export const authRoutes = (
  <>
    <Route
      path="signin"
      element={
        <RouteBoundary fullPage>
          <Auth key="signin" mode="signin" />
        </RouteBoundary>
      }
    />
    <Route
      path="register"
      element={
        <RouteBoundary fullPage>
          <Auth key="register" mode="register" />
        </RouteBoundary>
      }
    />
    <Route
      element={
        <RouteBoundary fullPage>
          <AccountLayout />
        </RouteBoundary>
      }
    >
      <Route
        path="forgot-password"
        element={
          <RouteBoundary>
            <Auth key="recovery" mode="recovery" />
          </RouteBoundary>
        }
      />
      <Route
        path="onboarding"
        element={
          <RouteBoundary>
            <Onboarding />
          </RouteBoundary>
        }
      />
    </Route>
  </>
);
