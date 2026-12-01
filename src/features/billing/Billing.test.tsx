// @vitest-environment jsdom
import { screen, waitFor, within } from "@testing-library/react";
import { Route } from "react-router-dom";
import { expect, it } from "vitest";
import { i18n } from "../../i18n";
import { installDialogSupport } from "../../test/dialog";
import { renderWorkspace } from "../../test/workspace";
import { Billing } from "./Billing";

installDialogSupport();

it.each([
  {
    language: "en",
    members: "5 separate logins",
    owner: "Owner + 4 colleagues",
    clientAlerts: "Client case alerts · demo",
    choose: "Choose Pro",
    preview: "Preview the Pro plan",
    price: "৳1,499",
    apply: "Apply to demo",
    current: "Current plan",
  },
  {
    language: "bn",
    members: "৫টি পৃথক লগইন",
    owner: "মালিক + ৪ জন সহকর্মী",
    clientAlerts: "মক্কেলের মামলার বার্তা · ডেমো",
    choose: "Pro বেছে নিন",
    preview: "Pro প্ল্যানের নমুনা দেখুন",
    price: "১,৪৯৯৳",
    apply: "ডেমোতে প্রয়োগ করুন",
    current: "বর্তমান প্ল্যান",
  },
])(
  "applies the five-login plan with the owner included in $language",
  async ({
    language,
    members,
    owner,
    clientAlerts,
    choose,
    preview,
    price,
    apply,
    current,
  }) => {
    await i18n.loadNamespaces("billing");
    await i18n.changeLanguage(language);
    const { user, storage } = await renderWorkspace(
      <Route path="/billing" element={<Billing />} />,
      { path: "/billing", workspace: { plan: "Starter" } },
    );
    const choice = await screen.findByRole("button", { name: choose });
    const card = within(choice.closest("article")!);
    expect(card.getByText(members)).toBeInTheDocument();
    expect(card.getByText(owner)).toBeInTheDocument();
    expect(card.getByText(clientAlerts)).toBeInTheDocument();
    expect(card.getByText(price)).toBeInTheDocument();

    await user.click(choice);
    const dialog = screen.getByRole("dialog", { name: preview });
    expect(dialog).toHaveTextContent(members);
    expect(dialog).toHaveTextContent(owner);
    await user.click(within(dialog).getByRole("button", { name: apply }));

    await waitFor(async () => {
      expect((await storage.load())?.workspaces.advocate.plan).toBe("Pro");
    });
    expect(card.getByRole("button", { name: current })).toBeDisabled();
  },
);
