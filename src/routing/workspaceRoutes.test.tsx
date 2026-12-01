// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import {
  Outlet,
  Route,
  useLocation,
  useNavigationType,
} from "react-router-dom";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { i18n, i18nReady } from "../i18n";
import { renderWorkspace } from "../test/workspace";
import { workspaceRoutes } from "./workspaceRoutes";

function RouteState() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  return (
    <>
      <output data-testid="route-state">{`${pathname} ${navigationType}`}</output>
      <Outlet />
    </>
  );
}

beforeAll(async () => {
  // This suite checks redirects and navigation. The E2E suite separately tests
  // lazy loading; warm these chunks so compilation time cannot race findByRole.
  await Promise.all([
    import("../components/Shell"),
    import("../features/cases/Cases"),
  ]);
});

beforeEach(async () => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  await i18nReady;
  await i18n.loadNamespaces(["common", "cases", "guides"]);
});

afterEach(() => vi.restoreAllMocks());

describe("Advocate workspace routes", () => {
  it.each([
    {
      language: "en",
      heading: "My cases",
      navigation: "Main navigation",
      team: "Team & Collaboration",
      profile: "Advocate Profile",
      menu: "Account menu",
    },
    {
      language: "bn",
      heading: "আমার মামলা",
      navigation: "মূল মেনু",
      team: "দল ও সহযোগিতা",
      profile: "আইনজীবীর প্রোফাইল",
      menu: "অ্যাকাউন্টের মেনু",
    },
  ])(
    "replaces the old shared route with the Advocate case list in $language",
    async ({ language, heading, navigation, team, profile, menu }) => {
      await i18n.changeLanguage(language);
      const { user } = await renderWorkspace(
        <Route element={<RouteState />}>{workspaceRoutes}</Route>,
        { path: "/shared" },
      );

      expect(
        await screen.findByRole("heading", { name: heading }),
      ).toBeVisible();
      expect(screen.getByTestId("route-state")).toHaveTextContent(
        "/cases REPLACE",
      );
      const sidebar = screen.getByRole("complementary", { name: navigation });
      expect(within(sidebar).getByRole("link", { name: team })).toHaveAttribute(
        "href",
        "/team",
      );
      expect(
        within(sidebar).getByRole("link", { name: profile }),
      ).toHaveAttribute("href", "/profile");
      expect(sidebar.querySelector('a[href="/shared"]')).toBeNull();
      expect(sidebar.querySelector(".workspace-identity")).not.toHaveRole(
        "button",
      );

      await user.click(screen.getByRole("button", { name: menu }));
      const accountMenu = document.querySelector(".account-popover")!;
      expect(
        within(accountMenu as HTMLElement).getByRole("link", { name: profile }),
      ).toBeVisible();
      expect(
        within(accountMenu as HTMLElement).queryByRole("button"),
      ).not.toBeInTheDocument();
    },
  );
});
