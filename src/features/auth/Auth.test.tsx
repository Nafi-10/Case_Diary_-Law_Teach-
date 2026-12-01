// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import { Route } from "react-router-dom";
import { expect, it } from "vitest";
import { i18n } from "../../i18n";
import { useAccount } from "../../store";
import { renderWorkspace } from "../../test/workspace";
import { Auth } from "./Auth";
import { Onboarding } from "./Onboarding";

function OpenedWorkspace() {
  const account = useAccount();
  return <output aria-label="Opened account">{account}</output>;
}

it.each([
  {
    language: "en",
    demo: "Sign in to advocate demo",
    retiredDemo: "Sign in to common person demo",
  },
  {
    language: "bn",
    demo: "আইনজীবী ডেমোতে প্রবেশ করুন",
    retiredDemo: "সাধারণ ব্যবহারকারী ডেমোতে প্রবেশ করুন",
  },
])(
  "opens only the Advocate demo from a legacy sign-in link in $language",
  async ({ language, demo, retiredDemo }) => {
    await i18n.loadNamespaces("auth");
    await i18n.changeLanguage(language);
    const { user } = await renderWorkspace(
      <>
        <Route path="/signin" element={<Auth mode="signin" />} />
        <Route path="/" element={<OpenedWorkspace />} />
      </>,
      { path: "/signin?type=personal" },
    );

    const entry = await screen.findByRole("button", { name: demo });
    expect(
      screen.queryByRole("button", { name: retiredDemo }),
    ).not.toBeInTheDocument();
    await user.click(entry);
    expect(await screen.findByLabelText("Opened account")).toHaveTextContent(
      "advocate",
    );
  },
);

it("registers the Advocate profile from a legacy link without a workspace selector", async () => {
  const { user } = await renderWorkspace(
    <>
      <Route path="/register" element={<Auth mode="register" />} />
      <Route path="/onboarding" element={<Onboarding />} />
    </>,
    { path: "/register?type=personal" },
  );

  await screen.findByLabelText("Full name *");
  expect(
    screen.queryByRole("combobox", { name: "Workspace type" }),
  ).not.toBeInTheDocument();
  await user.type(screen.getByLabelText("Full name *"), "Sample Advocate");
  await user.type(
    screen.getByLabelText("Email address *"),
    "advocate@example.com",
  );
  await user.type(screen.getByLabelText(/^New password \*/), "DemoPassword1");
  await user.type(
    screen.getByLabelText(/^Confirm password \*/),
    "DemoPassword1",
  );
  await user.click(screen.getByRole("checkbox"));
  await user.click(
    screen.getByRole("button", { name: "Continue to profile setup" }),
  );

  expect(
    await screen.findByLabelText("Bar Council enrollment number"),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Full name *")).toHaveValue("Sample Advocate");
});
