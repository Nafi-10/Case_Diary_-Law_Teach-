export type Language = "en" | "bn";
export const LANGUAGE_STORAGE_KEY = "case-diary-language";
let activeLanguage: Language = "en";

export function getLanguage(): Language {
  return activeLanguage;
}
export function setActiveLanguage(language: string) {
  activeLanguage = language.split("-")[0] === "bn" ? "bn" : "en";
}
export function resolveLanguage(
  saved: string | null,
  preferred: readonly string[],
): Language {
  if (saved === "bn" || saved === "en") return saved;
  for (const candidate of preferred) {
    const language = candidate.toLowerCase().split("-")[0];
    if (language === "bn" || language === "en") return language;
  }
  return "en";
}
function browserStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
export function readLanguagePreference(
  storage: Pick<Storage, "getItem"> | undefined = browserStorage(),
  preferred: readonly string[] = typeof navigator === "undefined"
    ? []
    : navigator.languages,
): Language {
  let saved: string | null = null;
  try {
    saved = storage?.getItem(LANGUAGE_STORAGE_KEY) ?? null;
  } catch {
    /* Browser preference still works when storage is denied. */
  }
  return resolveLanguage(saved, preferred);
}
export function saveLanguagePreference(
  language: Language,
  storage: Pick<Storage, "setItem"> | undefined = browserStorage(),
) {
  try {
    if (!storage) return false;
    storage.setItem(LANGUAGE_STORAGE_KEY, language);
    return true;
  } catch {
    return false;
  }
}
