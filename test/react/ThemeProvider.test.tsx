import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeMode } from "../../src";
import { ThemeProvider, useTheme } from "../../src/react";

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.className = "";
});

const setup = (props: Partial<Parameters<typeof ThemeProvider>[0]> = {}) =>
  renderHook(() => useTheme(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <ThemeProvider storageKey="theme_key" {...props}>
        {children}
      </ThemeProvider>
    ),
  });

describe("ThemeProvider", () => {
  it("uses defaultMode when nothing is stored and applies data-theme", () => {
    const { result } = setup({ defaultMode: ThemeMode.Dark });
    expect(result.current.mode).toBe("dark");
    expect(result.current.resolved).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("prefers the stored mode", () => {
    localStorage.setItem("theme_key", "light");
    const { result } = setup({ defaultMode: ThemeMode.Dark });
    expect(result.current.resolved).toBe("light");
  });

  it("setMode stores the choice; toggle leaves system", () => {
    const { result } = setup({ defaultMode: ThemeMode.Dark });
    act(() => result.current.setMode(ThemeMode.Light));
    expect(localStorage.getItem("theme_key")).toBe("light");
    act(() => result.current.toggle());
    expect(result.current.mode).toBe("dark");
    expect(localStorage.getItem("theme_key")).toBe("dark");
  });

  it("can use the class attribute", () => {
    setup({ defaultMode: ThemeMode.Dark, attribute: "class" });
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("throws outside the provider", () => {
    expect(() => renderHook(() => useTheme())).toThrow(/ThemeProvider/);
  });
});
