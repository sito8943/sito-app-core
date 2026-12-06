/** Structural subset of an i18next instance (any of i18next 23 to 28 fits) */
export interface I18nLike {
  use(module: unknown): I18nLike;
  init(options: Record<string, unknown>): unknown;
  on(event: "languageChanged", listener: (language: string) => void): void;
  resolvedLanguage?: string;
}

export interface CreateI18nOptions<I extends I18nLike> {
  /** The i18next instance (core never imports i18next) */
  i18n: I;
  /** Modules to `use`, in order: e.g. `LanguageDetector`, `initReactI18next` */
  use?: readonly unknown[];
  resources: Record<string, Record<string, unknown>>;
  namespaces: readonly string[];
  defaultNS: string;
  fallbackLng: string;
  supportedLngs: readonly string[];
  /** Needs `LanguageDetector` in `use`; omitted: the detector keeps its own defaults */
  detection?: { order?: readonly string[]; storageKey?: string };
  /** Keep `<html lang>` in sync with the language (default true) */
  syncDocumentLang?: boolean;
}

/**
 * Initialises an i18next instance with the shared app defaults
 * (`load: "languageOnly"`, `escapeValue: false` because React escapes).
 * @returns the same instance
 */
export const createI18n = <I extends I18nLike>(options: CreateI18nOptions<I>): I => {
  const { i18n, use = [], detection, syncDocumentLang = true } = options;

  use.forEach((module) => i18n.use(module));

  void i18n.init({
    resources: options.resources,
    ns: [...options.namespaces],
    defaultNS: options.defaultNS,
    fallbackLng: options.fallbackLng,
    supportedLngs: [...options.supportedLngs],
    load: "languageOnly",
    interpolation: { escapeValue: false },
    ...(detection && {
      detection: {
        order: [...(detection.order ?? ["localStorage", "navigator"])],
        ...(detection.storageKey && { lookupLocalStorage: detection.storageKey }),
        caches: ["localStorage"],
      },
    }),
  });

  if (syncDocumentLang && typeof document !== "undefined") {
    // Screen readers and the browser spell checker read the page language
    const setDocumentLanguage = (language: string) => {
      document.documentElement.lang = language;
    };
    i18n.on("languageChanged", setDocumentLanguage);
    if (i18n.resolvedLanguage) setDocumentLanguage(i18n.resolvedLanguage);
  }

  return i18n;
};
