import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ThemeToggle } from "./theme-toggle";
import { initialThemeScript, themeStorageKey } from "@/lib/theme";

afterEach(() => {
  localStorage.removeItem(themeStorageKey);
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-theme-choice");
  vi.restoreAllMocks();
});

it("applies the OS theme before hydration and restores a manual choice on reload", () => {
  const original = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    ...original(query),
    matches: true,
  }));
  window.eval(initialThemeScript);
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  const { unmount } = render(<ThemeToggle />);
  const toggle = screen.getByRole("button", { name: "Dark theme" });
  expect(toggle).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(toggle);
  expect(document.documentElement).toHaveAttribute("data-theme", "light");
  expect(localStorage.getItem(themeStorageKey)).toBe("light");
  unmount();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-theme-choice");
  window.eval(initialThemeScript);
  expect(document.documentElement).toHaveAttribute("data-theme", "light");
  render(<ThemeToggle />);
  expect(screen.getByRole("button", { name: "Dark theme" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});
