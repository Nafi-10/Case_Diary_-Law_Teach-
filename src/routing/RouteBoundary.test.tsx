// @vitest-environment jsdom
import { lazy, useState } from "react";
import type { ComponentType } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { Link, MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteBoundary } from "./RouteBoundary";

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function deferredPage() {
  let resolve!: (module: { default: ComponentType }) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<{ default: ComponentType }>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { Page: lazy(() => promise), resolve, reject };
}

function Layout() {
  const [query, setQuery] = useState("");
  return (
    <>
      <label>
        Workspace search
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <Link to="/next">Next page</Link>
      <Link to="/ready">Ready page</Link>
      <Outlet />
    </>
  );
}

describe("route boundaries", () => {
  it("announces pending content and preserves layout state across page navigation", async () => {
    const user = userEvent.setup();
    const next = deferredPage();
    render(
      <MemoryRouter initialEntries={["/ready"]}>
        <Routes>
          <Route
            element={
              <RouteBoundary fullPage>
                <Layout />
              </RouteBoundary>
            }
          >
            <Route path="ready" element={<h1>Ready page</h1>} />
            <Route
              path="next"
              element={
                <RouteBoundary>
                  <next.Page />
                </RouteBoundary>
              }
            />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    await user.type(
      screen.getByRole("textbox", { name: "Workspace search" }),
      "hearing",
    );
    await user.click(screen.getByRole("link", { name: "Next page" }));

    expect(
      screen.getByRole("textbox", { name: "Workspace search" }),
    ).toHaveValue("hearing");
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    await act(async () =>
      next.resolve({ default: () => <h1>Next case page</h1> }),
    );
    expect(
      await screen.findByRole("heading", { name: "Next case page" }),
    ).toBeVisible();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("offers reload for a rejected page chunk and recovers on another route", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = userEvent.setup();
    const broken = deferredPage();
    render(
      <MemoryRouter initialEntries={["/next"]}>
        <Layout />
        <RouteBoundary>
          <Routes>
            <Route path="next" element={<broken.Page />} />
            <Route path="ready" element={<h1>Available page</h1>} />
          </Routes>
        </RouteBoundary>
      </MemoryRouter>,
    );

    await act(async () => broken.reject(new Error("Failed to fetch module")));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This page could not be loaded",
    );
    expect(screen.getByRole("button", { name: "Reload page" })).toBeVisible();
    await user.click(screen.getByRole("link", { name: "Ready page" }));
    expect(
      await screen.findByRole("heading", { name: "Available page" }),
    ).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("scrolls a hash target into view after the lazy page becomes available", async () => {
    const landing = deferredPage();
    const scrollIntoView = vi.fn();
    render(
      <MemoryRouter initialEntries={["/welcome#features"]}>
        <RouteBoundary>
          <landing.Page />
        </RouteBoundary>
      </MemoryRouter>,
    );

    await act(async () =>
      landing.resolve({
        default: () => (
          <section
            id="features"
            ref={(element) => {
              if (element) element.scrollIntoView = scrollIntoView;
            }}
          >
            Features section
          </section>
        ),
      }),
    );

    expect(await screen.findByText("Features section")).toBeVisible();
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });
});
