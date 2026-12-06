/** Theme chosen by the user; System follows the device setting */
export const ThemeMode = {
  System: "system",
  Light: "light",
  Dark: "dark",
} as const;

export type ThemeMode = (typeof ThemeMode)[keyof typeof ThemeMode];

/** Theme actually shown (System resolved) */
export type ResolvedTheme = Exclude<ThemeMode, typeof ThemeMode.System>;

/** Media query of the device dark setting */
export const DARK_QUERY = "(prefers-color-scheme: dark)";
