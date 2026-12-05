export const themeStorageKey = "aha-color-theme";

export const initialThemeScript = `(() => {
  const root = document.documentElement;
  let preference;
  try { preference = localStorage.getItem("${themeStorageKey}"); } catch {}
  if (preference === "light" || preference === "dark") {
    root.dataset.themeChoice = preference;
    root.dataset.theme = preference;
  } else {
    delete root.dataset.themeChoice;
    root.dataset.theme = "light";
  }
})()`;
