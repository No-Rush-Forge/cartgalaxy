
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useState } from "react";
import { useLocation } from "react-router-dom";

const STORAGE_KEY = "ownsite-theme";
const ACCENT_STORAGE_KEY = "ownsite-accent";

const ThemeContext = createContext(null);

// Accent color palettes.
// Values are RGB channels so Tailwind can also apply opacity.
const ACCENT_PALETTES = {
  Pink: {
    50: "253 242 248",
    100: "252 231 243",
    400: "244 114 182",
    500: "236 72 153",
    600: "219 39 119",
    700: "190 24 93",
    main: "#EC4899",
    hover: "#DB2777",
    soft: "rgba(236, 72, 153, 0.14)",
  },
  Green: {
    50: "236 253 245",
    100: "209 250 229",
    400: "52 211 153",
    500: "5 150 105",
    600: "4 120 87",
    700: "6 95 70",
    main: "#059669",
    hover: "#047857",
    soft: "rgba(5, 150, 105, 0.14)",
  },
  Violet: {
    50: "245 243 255",
    100: "237 233 254",
    400: "167 139 250",
    500: "124 58 237",
    600: "109 40 217",
    700: "91 33 182",
    main: "#7C3AED",
    hover: "#6D28D9",
    soft: "rgba(124, 58, 237, 0.14)",
  },
  Slate: {
    50: "248 250 252",
    100: "241 245 249",
    400: "148 163 184",
    500: "100 116 139",
    600: "71 85 105",
    700: "51 65 85",
    main: "#64748B",
    hover: "#475569",
    soft: "rgba(100, 116, 139, 0.16)",
  },
};

const LEGACY_ACCENT_MAP = {
  Blue: "Violet",
  Purple: "Violet",
  Orange: "Pink",
};

function resolveAccentName(name) {
  if (ACCENT_PALETTES[name]) return name;
  if (LEGACY_ACCENT_MAP[name]) return LEGACY_ACCENT_MAP[name];
  return "Violet";
}

function getInitialThemeMode() {
  if (typeof window === "undefined") return "system";

  const stored = localStorage.getItem(STORAGE_KEY);

  return ["light", "dark", "system"].includes(stored)
    ? stored
    : "system";
}

function getInitialAccentColor() {
  if (typeof window === "undefined") return "Violet";

  const stored = localStorage.getItem(ACCENT_STORAGE_KEY);

  return resolveAccentName(stored);
}

export function ThemeProvider({ children }) {
  const { pathname } = useLocation();

  const [themeMode, setThemeModeState] = useState(getInitialThemeMode);
  const [temporaryTheme, setTemporaryTheme] = useState(null);

  const [accentColor, setAccentColor] = useState(
    getInitialAccentColor
  );

  const [systemTheme, setSystemTheme] = useState(() => {
    if (typeof window === "undefined") return "light";

    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  });

  // Listen for changes in the device's system theme.
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const handleSystemThemeChange = (event) => {
      setSystemTheme(event.matches ? "dark" : "light");
    };

    mediaQuery.addEventListener("change", handleSystemThemeChange);

    return () => {
      mediaQuery.removeEventListener("change", handleSystemThemeChange);
    };
  }, []);

  // Clear temporary theme override when leaving the landing page or public storefront.
  useEffect(() => {
    const isTemporaryToggleRoute =
      pathname === "/" || pathname.startsWith("/store/");

    if (!isTemporaryToggleRoute) {
      setTemporaryTheme(null);
    }
  }, [pathname]);

  const savedTheme = themeMode === "system" ? systemTheme : themeMode;
  const theme = temporaryTheme ?? savedTheme;

  // Apply the selected Light/Dark theme synchronously before paint.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add("no-theme-transitions");
    root.classList.toggle("dark", theme === "dark");
    // Flush styles so the theme change paints immediately without 300ms transition lag.
    void root.offsetHeight;

    const rafId = requestAnimationFrame(() => {
      root.classList.remove("no-theme-transitions");
    });

    return () => cancelAnimationFrame(rafId);
  }, [theme]);

  // Persist only the saved themeMode preference (never temporary overrides).
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, themeMode);
  }, [themeMode]);

  // Apply the selected accent color throughout the application.
  useEffect(() => {
    const palette = ACCENT_PALETTES[accentColor];

    if (!palette) return;

    const root = document.documentElement;

    root.style.setProperty("--accent-50", palette[50]);
    root.style.setProperty("--accent-100", palette[100]);
    root.style.setProperty("--accent-400", palette[400]);
    root.style.setProperty("--accent-500", palette[500]);
    root.style.setProperty("--accent-600", palette[600]);
    root.style.setProperty("--accent-700", palette[700]);

    root.style.setProperty("--accent", palette.main);
    root.style.setProperty("--accent-hover", palette.hover);
    root.style.setProperty("--accent-soft", palette.soft);

    let themeMeta = document.querySelector('meta[name="theme-color"]');
    if (!themeMeta) {
      themeMeta = document.createElement("meta");
      themeMeta.name = "theme-color";
      document.head.appendChild(themeMeta);
    }
    themeMeta.setAttribute("content", palette.main);

    localStorage.setItem(ACCENT_STORAGE_KEY, accentColor);
  }, [accentColor]);

  const setThemeMode = useCallback((nextMode) => {
    setTemporaryTheme(null);
    setThemeModeState(
      ["light", "dark", "system"].includes(nextMode) ? nextMode : "system"
    );
  }, []);

  // Hydrate saved preferences from backend (without triggering temporary overrides).
  const applySavedPreferences = useCallback((preferences) => {
    if (!preferences) return;

    setTemporaryTheme(null);

    if (["light", "dark", "system"].includes(preferences.theme_mode)) {
      setThemeModeState(preferences.theme_mode);
    }

    if (preferences.accent_color) {
      setAccentColor(resolveAccentName(preferences.accent_color));
    }
  }, []);

  // Temporary in-memory toggle for landing page and storefront topbar buttons.
  const toggleTheme = useCallback(() => {
    setTemporaryTheme((prev) => {
      const current = prev ?? savedTheme;
      return current === "dark" ? "light" : "dark";
    });
  }, [savedTheme]);

  const clearTemporaryTheme = useCallback(() => {
    setTemporaryTheme(null);
  }, []);

  const value = {
    theme,
    themeMode,
    setThemeMode,
    toggleTheme,
    clearTemporaryTheme,
    applySavedPreferences,
    accentColor,
    setAccentColor,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }

  return context;
}
