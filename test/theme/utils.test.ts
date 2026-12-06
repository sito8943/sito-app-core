import { afterEach, describe, expect, it } from "vitest";
import {
  applyTheme,
  readStoredMode,
  resolveTheme,
  ThemeMode,
  writeStoredMode,
} from "../../src/theme";

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.className = "";
});

describe("resolveTheme", () => {
  it("keeps an explicit theme", () => {
    expect(resolveTheme(ThemeMode.Light, true)).toBe("light");
    expect(resolveTheme(ThemeMode.Dark, false)).toBe("dark");
  });

  it("follows the device for System", () => {
    expect(resolveTheme(ThemeMode.System, true)).toBe("dark");
    expect(resolveTheme(ThemeMode.System, false)).toBe("light");
  });
});

describe("stored mode", () => {
  it("falls back when nothing or garbage is stored", () => {
    expect(readStoredMode("k", ThemeMode.Dark)).toBe("dark");
    localStorage.setItem("k", "purple");
    expect(readStoredMode("k", ThemeMode.System)).toBe("system");
  });

  it("round-trips a mode under the given key", () => {
    writeStoredMode("k", ThemeMode.Light);
    expect(localStorage.getItem("k")).toBe("light");
    expect(readStoredMode("k", ThemeMode.Dark)).toBe("light");
  });
});

describe("applyTheme", () => {
  it("sets data-theme by default", () => {
    applyTheme("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("toggles the dark class with the class attribute", () => {
    applyTheme("dark", { attribute: "class" });
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    applyTheme("light", { attribute: "class" });
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});
