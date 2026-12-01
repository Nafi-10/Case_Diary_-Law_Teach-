import i18next from "i18next";
import type { BackendModule } from "i18next";
import { initReactI18next } from "react-i18next";
import {
  readLanguagePreference,
  saveLanguagePreference,
  setActiveLanguage,
} from "./language";
import type { Language } from "./language";

const catalogs = import.meta.glob<Record<string, string>>(
  "./locales/bn/*.json",
  { import: "default" },
);
const backend: BackendModule = {
  type: "backend",
  init() {},
  read(language, namespace, callback) {
    if (language === "en") {
      // A new route can request this namespace during render. Notify subscribers afterward.
      queueMicrotask(() => callback(null, {}));
      return;
    }
    const load = catalogs[`./locales/bn/${namespace}.json`];
    if (!load) {
      callback(new Error(`Missing translation catalog: ${namespace}`), false);
      return;
    }
    load().then(
      (messages) => callback(null, messages),
      (error) => callback(error, false),
    );
  },
};

export const i18n = i18next.createInstance();
i18n.use(backend).use(initReactI18next);
const failedBanglaNamespaces = new Set<string>();
const failureListeners = new Set<() => void>();
let failureSnapshot: readonly string[] = [];

function publishFailures() {
  failureSnapshot = [...failedBanglaNamespaces];
  failureListeners.forEach((listener) => listener());
}

function clearAvailableNamespaces() {
  let changed = false;
  for (const namespace of failedBanglaNamespaces) {
    if (i18n.hasResourceBundle("bn", namespace)) {
      failedBanglaNamespaces.delete(namespace);
      changed = true;
    }
  }
  if (changed) publishFailures();
}

export function getFailedBanglaNamespaces() {
  return failureSnapshot;
}

export function subscribeToCatalogFailures(listener: () => void) {
  failureListeners.add(listener);
  return () => {
    failureListeners.delete(listener);
  };
}

// Register before init so a failed initial common catalog is also observable.
i18n.on("failedLoading", (language, namespace) => {
  if (
    language === "bn" &&
    !i18n.hasResourceBundle("bn", namespace) &&
    !failedBanglaNamespaces.has(namespace)
  ) {
    failedBanglaNamespaces.add(namespace);
    publishFailures();
  }
});
// i18next also emits loaded after failures; only a real resource bundle clears one.
i18n.on("loaded", clearAvailableNamespaces);
i18n.on("languageChanged", (language) => {
  setActiveLanguage(language);
  if (typeof document !== "undefined") {
    document.documentElement.lang = language === "bn" ? "bn" : "en";
    document.documentElement.dir = "ltr";
    document.title =
      language === "bn"
        ? "কেস ডায়েরি — আপনার মামলার তথ্য, এক জায়গায়"
        : "Case Diary — Your practice, in perspective";
  }
});
export const i18nReady = i18n.init({
  lng: readLanguagePreference(),
  supportedLngs: ["en", "bn"],
  fallbackLng: "en",
  load: "languageOnly",
  ns: ["common"],
  defaultNS: "common",
  fallbackNS: "common",
  keySeparator: false,
  nsSeparator: false,
  resources: { en: { common: {} } },
  partialBundledLanguages: true,
  interpolation: { escapeValue: false },
  react: { useSuspense: true, bindI18n: "languageChanged loaded" },
  returnNull: false,
});

function reloadLanguageResources(language: Language, namespaces?: string[]) {
  const retrying =
    language === "bn"
      ? [...failedBanglaNamespaces].filter(
          (namespace) => !namespaces || namespaces.includes(namespace),
        )
      : [];
  // i18next retains failed connector entries at -1, which even reloadResources
  // skips. Reset only explicitly retried failures so the backend is called again.
  const states = i18n.services.backendConnector.state as Record<string, number>;
  for (const namespace of retrying) {
    if (states[`bn|${namespace}`] < 0) states[`bn|${namespace}`] = 0;
  }
  return new Promise<void>((resolve, reject) => {
    i18n.reloadResources([language], namespaces, (error?: unknown) => {
      clearAvailableNamespaces();
      if (error) reject(error);
      else if (
        retrying.some((namespace) => !i18n.hasResourceBundle("bn", namespace))
      )
        reject(
          new Error("Bangla translation resources are still unavailable."),
        );
      else resolve();
    });
  });
}

export function retryBanglaTranslations() {
  const namespaces = [...failedBanglaNamespaces];
  return namespaces.length
    ? reloadLanguageResources("bn", namespaces)
    : Promise.resolve();
}

export async function changeLanguage(language: Language): Promise<boolean> {
  const previous = i18n.language === "bn" ? "bn" : "en";
  try {
    // Reload also permits an explicit retry after a temporary chunk/network failure.
    await reloadLanguageResources(language);
    await i18n.changeLanguage(language);
    return saveLanguagePreference(language);
  } catch (error) {
    await i18n.changeLanguage(previous);
    throw error;
  }
}
