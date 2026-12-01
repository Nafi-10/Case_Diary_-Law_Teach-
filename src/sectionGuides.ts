import type { SectionGuideContent } from "./data/sectionGuides/types";
import { dashboardGuide } from "./data/sectionGuides/dashboard";
import { casesGuide } from "./data/sectionGuides/cases";
import { newCaseGuide } from "./data/sectionGuides/newCase";
import { editCaseGuide } from "./data/sectionGuides/editCase";
import { caseDetailsGuide } from "./data/sectionGuides/caseDetails";
import { calendarGuide } from "./data/sectionGuides/calendar";
import { remindersGuide } from "./data/sectionGuides/reminders";
import { documentsGuide } from "./data/sectionGuides/documents";
import { tasksGuide } from "./data/sectionGuides/tasks";
import { reportsGuide } from "./data/sectionGuides/reports";
import { teamGuide } from "./data/sectionGuides/team";
import { billingGuide } from "./data/sectionGuides/billing";
import { profileGuide } from "./data/sectionGuides/profile";
import { settingsGuide } from "./data/sectionGuides/settings";
import { aboutGuide } from "./data/sectionGuides/about";
import { helpGuide } from "./data/sectionGuides/help";
import { pricingGuide } from "./data/sectionGuides/pricing";

export type { SectionGuideContent } from "./data/sectionGuides/types";

const guides: Record<string, SectionGuideContent> = {
  "/": dashboardGuide,
  "/cases": casesGuide,
  "/cases/new": newCaseGuide,
  "case-edit": editCaseGuide,
  "case-detail": caseDetailsGuide,
  "/calendar": calendarGuide,
  "/reminders": remindersGuide,
  "/documents": documentsGuide,
  "/tasks": tasksGuide,
  "/reports": reportsGuide,
  "/team": teamGuide,
  "/billing": billingGuide,
  "/profile": profileGuide,
  "/settings": settingsGuide,
  "/about": aboutGuide,
  "/help": helpGuide,
  "/pricing": pricingGuide,
};

export function getSectionGuide(
  pathname: string,
): SectionGuideContent | undefined {
  const path = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
  if (guides[path]) return guides[path];
  if (/^\/cases\/[^/]+\/edit$/.test(path)) return guides["case-edit"];
  if (/^\/cases\/[^/]+$/.test(path)) return guides["case-detail"];
  return undefined;
}
