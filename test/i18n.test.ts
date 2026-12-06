import { afterEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "../src";

const fakeI18n = (resolvedLanguage?: string) => {
  const listeners: Array<(language: string) => void> = [];
  const instance = {
    resolvedLanguage,
    use: vi.fn(() => instance),
    init: vi.fn(),
    on: vi.fn((_event: "languageChanged", listener: (language: string) => void) => {
      listeners.push(listener);
    }),
  };
  return { instance, emit: (language: string) => listeners.forEach((l) => l(language)) };
};

const base = {
  resources: { en: { common: {} } },
  namespaces: ["common"],
  defaultNS: "common",
  fallbackLng: "en",
  supportedLngs: ["en", "es"],
};

afterEach(() => {
  document.documentElement.lang = "";
});

describe("createI18n", () => {
  it("uses the modules in order, inits with shared defaults and returns the instance", () => {
    const { instance } = fakeI18n();
    const a = { type: "a" };
    const b = { type: "b" };
    expect(createI18n({ ...base, i18n: instance, use: [a, b] })).toBe(instance);
    expect(instance.use.mock.calls).toEqual([[a], [b]]);
    expect(instance.init).toHaveBeenCalledWith(
      expect.objectContaining({
        ns: ["common"],
        defaultNS: "common",
        fallbackLng: "en",
        supportedLngs: ["en", "es"],
        load: "languageOnly",
        interpolation: { escapeValue: false },
      })
    );
    expect(instance.init.mock.calls[0][0]).not.toHaveProperty("detection");
  });

  it("maps detection options", () => {
    const { instance } = fakeI18n();
    createI18n({ ...base, i18n: instance, detection: { storageKey: "my_lang" } });
    expect(instance.init.mock.calls[0][0].detection).toEqual({
      order: ["localStorage", "navigator"],
      lookupLocalStorage: "my_lang",
      caches: ["localStorage"],
    });
  });

  it("keeps <html lang> in sync by default", () => {
    const { instance, emit } = fakeI18n("es");
    createI18n({ ...base, i18n: instance });
    expect(document.documentElement.lang).toBe("es");
    emit("en");
    expect(document.documentElement.lang).toBe("en");
  });

  it("can skip the lang sync", () => {
    const { instance } = fakeI18n("es");
    createI18n({ ...base, i18n: instance, syncDocumentLang: false });
    expect(instance.on).not.toHaveBeenCalled();
    expect(document.documentElement.lang).toBe("");
  });

  it("accepts readonly arrays (as const tuples)", () => {
    const { instance } = fakeI18n("en");
    const namespaces = ["common", "habits"] as const;
    const supportedLngs = ["en", "es"] as const;
    createI18n({
      ...base,
      i18n: instance,
      namespaces,
      supportedLngs,
      use: [] as const,
      detection: { order: ["navigator"] as const },
    });
    expect(instance.init).toHaveBeenCalledWith(
      expect.objectContaining({ ns: ["common", "habits"], supportedLngs: ["en", "es"] })
    );
  });
});
