export const themeStorageKey = "aha-color-theme";

export const initialThemeScript = `(() => {
  const root = document.documentElement;
  let preference;
  try { preference = localStorage.getItem("${themeStorageKey}"); } catch {}
  if (preference === "light" || preference === "dark") {
    root.dataset.themeChoice = preference;
  }
  root.dataset.theme = root.dataset.themeChoice ||
    (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
})()`;
