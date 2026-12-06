import { DARK_QUERY, ThemeMode } from "./constants";
import type { ResolvedTheme } from "./constants";

/** How the resolved theme reaches the element: `data-theme="dark"`, or a `dark` class toggle */
export type ThemeAttribute = "data-theme" | "class";

export interface ApplyThemeOptions {
  /** Default `data-theme` */
  attribute?: ThemeAttribute;
  /** Default `document.documentElement` */
  element?: HTMLElement;
}

/** @returns whether the value is a ThemeMode */
export const isThemeMode = (value: unknown): value is ThemeMode =>
  value === ThemeMode.System || value === ThemeMode.Light || value === ThemeMode.Dark;

/**
 * @param mode - chosen theme
 * @param prefersDark - device prefers dark
 * @returns the theme to show
 */
export const resolveTheme = (mode: ThemeMode, prefersDark: boolean): ResolvedTheme =>
  mode === ThemeMode.System ? (prefersDark ? ThemeMode.Dark : ThemeMode.Light) : mode;

/** @returns whether the device prefers a dark theme */
export const systemPrefersDark = (): boolean =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia(DARK_QUERY).matches;

/**
 * @param key - localStorage key
 * @param fallback - mode when nothing valid is stored or storage is blocked
 */
export const readStoredMode = (key: string, fallback: ThemeMode): ThemeMode => {
  try {
    const stored = window.localStorage.getItem(key);
    return isThemeMode(stored) ? stored : fallback;
  } catch {
    return fallback;
  }
};

/** Stores the choice; silently keeps it in memory only when storage is blocked */
export const writeStoredMode = (key: string, mode: ThemeMode): void => {
  try {
    window.localStorage.setItem(key, mode);
  } catch {
    // Storage can be blocked (private mode); the choice then lasts the session.
  }
};

/** Shows the theme on the element (default `<html>`) */
export const applyTheme = (resolved: ResolvedTheme, options: ApplyThemeOptions = {}): void => {
  const { attribute = "data-theme", element = document.documentElement } = options;
  if (attribute === "class") element.classList.toggle(ThemeMode.Dark, resolved === ThemeMode.Dark);
  else element.setAttribute("data-theme", resolved);
};
