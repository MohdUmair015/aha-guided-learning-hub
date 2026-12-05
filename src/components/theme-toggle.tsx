import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { themeStorageKey } from "@/lib/theme";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    function syncTheme() {
      const theme = root.dataset["themeChoice"] || (preference.matches ? "dark" : "light");
      root.dataset["theme"] = theme;
      setDark(theme === "dark");
    }
    syncTheme();
    preference.addEventListener("change", syncTheme);
    return () => preference.removeEventListener("change", syncTheme);
  }, []);
  function toggleTheme() {
    const root = document.documentElement;
    const theme = root.dataset["theme"] === "dark" ? "light" : "dark";
    root.dataset["theme"] = theme;
    root.dataset["themeChoice"] = theme;
    setDark(theme === "dark");
    try {
      localStorage.setItem(themeStorageKey, theme);
    } catch {
      // The selected theme remains applied in this document when storage is unavailable.
    }
  }
  return (
    <Button
      type="button"
      variant="quiet"
      size="icon"
      aria-label="Dark theme"
      aria-pressed={dark}
      onClick={toggleTheme}
      className="theme-toggle"
    >
      <Sun className="theme-sun" aria-hidden="true" />
      <Moon className="theme-moon" aria-hidden="true" />
    </Button>
  );
}
