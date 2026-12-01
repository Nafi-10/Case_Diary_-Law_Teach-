import { getLanguage } from "./language";
import type { Language } from "./language";

export function formatNumber(
  value: number,
  options: Intl.NumberFormatOptions = {},
  language: Language = getLanguage(),
) {
  return new Intl.NumberFormat(
    language === "bn" ? "bn-BD" : "en-BD",
    options,
  ).format(value);
}
export function formatCurrency(
  value: number,
  language: Language = getLanguage(),
) {
  return formatNumber(
    value,
    {
      style: "currency",
      currency: "BDT",
      currencyDisplay: "narrowSymbol",
      maximumFractionDigits: 0,
    },
    language,
  );
}
export function formatDisplayDate(
  date: string,
  options?: Intl.DateTimeFormatOptions,
  language: Language = getLanguage(),
) {
  if (!date)
    return language === "bn" ? "তারিখ নির্ধারিত হয়নি" : "Not scheduled";
  return new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-GB", {
    ...(options ?? { day: "numeric", month: "short", year: "numeric" }),
    calendar: "gregory",
    timeZone: "Asia/Dhaka",
  }).format(new Date(`${date}T12:00:00+06:00`));
}
export function formatClock(time: string, language: Language = getLanguage()) {
  if (!time) return "";
  const [hour, minute] = time.split(":").map(Number);
  const period =
    language === "bn"
      ? hour >= 12
        ? "অপরাহ্ণ"
        : "পূর্বাহ্ণ"
      : hour >= 12
        ? "PM"
        : "AM";
  return `${formatNumber(hour % 12 || 12, { useGrouping: false }, language)}:${formatNumber(minute, { minimumIntegerDigits: 2, useGrouping: false }, language)} ${period}`;
}
