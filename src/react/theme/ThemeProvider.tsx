import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { DARK_QUERY, ThemeMode } from "../../theme/constants";
import type { ResolvedTheme } from "../../theme/constants";
import {
  applyTheme,
  readStoredMode,
  resolveTheme,
  systemPrefersDark,
  writeStoredMode,
} from "../../theme/utils";
import type { ThemeAttribute } from "../../theme/utils";

export interface ThemeContextValue {
  /** What the user picked; "system" follows the OS setting */
  mode: ThemeMode;
  /** The theme actually shown */
  resolved: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
  /** Switch between light and dark (leaves "system") */
  toggle: () => void;
}

export interface ThemeProviderProps {
  children: ReactNode;
  /** localStorage key of the chosen mode */
  storageKey: string;
  /** Mode when nothing is stored (default "system") */
  defaultMode?: ThemeMode;
  /** `data-theme` attribute or a `dark` class on `<html>` (default `data-theme`) */
  attribute?: ThemeAttribute;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Light/dark theme: follows the OS until the user picks one; applies it on `<html>` */
export const ThemeProvider = ({
  children,
  storageKey,
  defaultMode = ThemeMode.System,
  attribute = "data-theme",
}: ThemeProviderProps) => {
  const [mode, setModeState] = useState<ThemeMode>(() => readStoredMode(storageKey, defaultMode));
  const [prefersDark, setPrefersDark] = useState(systemPrefersDark);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(DARK_QUERY);
    const onChange = (event: MediaQueryListEvent) => setPrefersDark(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const resolved = resolveTheme(mode, prefersDark);

  useEffect(() => {
    applyTheme(resolved, { attribute });
  }, [resolved, attribute]);

  const setMode = useCallback(
    (next: ThemeMode) => {
      writeStoredMode(storageKey, next);
      setModeState(next);
    },
    [storageKey]
  );

  const toggle = useCallback(() => {
    setMode(resolved === ThemeMode.Dark ? ThemeMode.Light : ThemeMode.Dark);
  }, [resolved, setMode]);

  const value = useMemo(
    () => ({ mode, resolved, setMode, toggle }),
    [mode, resolved, setMode, toggle]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = (): ThemeContextValue => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
};
