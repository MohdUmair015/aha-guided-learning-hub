import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { themeStorageKey } from "@/lib/theme";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(themeStorageKey);
    } catch {
      // Ignore storage errors and fall back to document dataset or light.
    }
    const theme =
      saved === "light" || saved === "dark"
        ? saved
        : root.dataset["themeChoice"] === "light" || root.dataset["themeChoice"] === "dark"
          ? root.dataset["themeChoice"]
          : "light";
    root.dataset["theme"] = theme;
    setDark(theme === "dark");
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
