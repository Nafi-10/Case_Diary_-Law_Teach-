import { lazy } from "react";
import { Navigate, Route } from "react-router-dom";
import { RouteBoundary } from "./RouteBoundary";

const Shell = lazy(() =>
  import("../components/Shell").then((module) => ({ default: module.Shell })),
);
const Dashboard = lazy(() =>
  import("../pages/Dashboard").then((module) => ({
    default: module.Dashboard,
  })),
);
const About = lazy(() =>
  import("../pages/About").then((module) => ({ default: module.About })),
);
const Cases = lazy(() =>
  import("../features/cases/Cases").then((module) => ({
    default: module.Cases,
  })),
);
const CaseDetails = lazy(() =>
  import("../features/cases/CaseDetails").then((module) => ({
    default: module.CaseDetails,
  })),
);
const CaseForm = lazy(() =>
  import("../features/cases/CaseForm").then((module) => ({
    default: module.CaseForm,
  })),
);
const CalendarPage = lazy(() =>
  import("../features/calendar/CalendarPage").then((module) => ({
    default: module.CalendarPage,
  })),
);
const Documents = lazy(() =>
  import("../features/documents/Documents").then((module) => ({
    default: module.Documents,
  })),
);
const Reminders = lazy(() =>
  import("../features/reminders/Reminders").then((module) => ({
    default: module.Reminders,
  })),
);
const Reports = lazy(() =>
  import("../features/reports/Reports").then((module) => ({
    default: module.Reports,
  })),
);
const Tasks = lazy(() =>
  import("../features/tasks/Tasks").then((module) => ({
    default: module.Tasks,
  })),
);
const Billing = lazy(() =>
  import("../features/billing/Billing").then((module) => ({
    default: module.Billing,
  })),
);
const Help = lazy(() =>
  import("../features/help/Help").then((module) => ({ default: module.Help })),
);
const Profile = lazy(() =>
  import("../features/profile/Profile").then((module) => ({
    default: module.Profile,
  })),
);
const Settings = lazy(() =>
  import("../features/settings/Settings").then((module) => ({
    default: module.Settings,
  })),
);
const Team = lazy(() =>
  import("../features/team/Team").then((module) => ({ default: module.Team })),
);

// The page boundary keeps navigation available while its chunk is loading.
export const workspaceRoutes = (
  <Route
    element={
      <RouteBoundary fullPage>
        <Shell />
      </RouteBoundary>
    }
  >
    <Route
      index
      element={
        <RouteBoundary>
          <Dashboard />
        </RouteBoundary>
      }
    />
    <Route
      path="cases"
      element={
        <RouteBoundary>
          <Cases />
        </RouteBoundary>
      }
    />
    <Route path="shared" element={<Navigate to="/cases" replace />} />
    <Route
      path="cases/new"
      element={
        <RouteBoundary>
          <CaseForm />
        </RouteBoundary>
      }
    />
    <Route
      path="cases/:id"
      element={
        <RouteBoundary>
          <CaseDetails />
        </RouteBoundary>
      }
    />
    <Route
      path="cases/:id/edit"
      element={
        <RouteBoundary>
          <CaseForm />
        </RouteBoundary>
      }
    />
    <Route
      path="calendar"
      element={
        <RouteBoundary>
          <CalendarPage />
        </RouteBoundary>
      }
    />
    <Route
      path="reminders"
      element={
        <RouteBoundary>
          <Reminders />
        </RouteBoundary>
      }
    />
    <Route
      path="documents"
      element={
        <RouteBoundary>
          <Documents />
        </RouteBoundary>
      }
    />
    <Route
      path="tasks"
      element={
        <RouteBoundary>
          <Tasks />
        </RouteBoundary>
      }
    />
    <Route
      path="reports"
      element={
        <RouteBoundary>
          <Reports />
        </RouteBoundary>
      }
    />
    <Route
      path="team"
      element={
        <RouteBoundary>
          <Team />
        </RouteBoundary>
      }
    />
    <Route
      path="billing"
      element={
        <RouteBoundary>
          <Billing />
        </RouteBoundary>
      }
    />
    <Route
      path="profile"
      element={
        <RouteBoundary>
          <Profile />
        </RouteBoundary>
      }
    />
    <Route
      path="settings"
      element={
        <RouteBoundary>
          <Settings />
        </RouteBoundary>
      }
    />
    <Route
      path="about"
      element={
        <RouteBoundary>
          <About />
        </RouteBoundary>
      }
    />
    <Route
      path="help"
      element={
        <RouteBoundary>
          <Help />
        </RouteBoundary>
      }
    />
    <Route
      path="*"
      element={
        <RouteBoundary>
          <Help />
        </RouteBoundary>
      }
    />
  </Route>
);
