import { useCallback, useRef, useState } from "react";

export function useHindiTranslation(translate: (key: string, text: string) => Promise<string>) {
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [showingHindi, setShowingHindi] = useState<Record<string, boolean>>({});
  const [translatingKey, setTranslatingKey] = useState<string | null>(null);
  const [translateErrors, setTranslateErrors] = useState<Record<string, string>>({});
  const inFlight = useRef<string | null>(null);

  const reset = useCallback(() => {
    inFlight.current = null;
    setTranslations({});
    setShowingHindi({});
    setTranslatingKey(null);
    setTranslateErrors({});
  }, []);

  const toggleHindi = useCallback(
    async (key: string, text: string) => {
      if (inFlight.current) return;
      if (showingHindi[key]) {
        setShowingHindi((prev) => ({ ...prev, [key]: false }));
        return;
      }
      if (translations[key]) {
        setShowingHindi((prev) => ({ ...prev, [key]: true }));
        return;
      }
      inFlight.current = key;
      setTranslatingKey(key);
      setTranslateErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      try {
        const translation = await translate(key, text);
        setTranslations((prev) => ({ ...prev, [key]: translation }));
        setShowingHindi((prev) => ({ ...prev, [key]: true }));
      } catch {
        setTranslateErrors((prev) => ({
          ...prev,
          [key]: "Hindi translation is unavailable right now.",
        }));
      } finally {
        inFlight.current = null;
        setTranslatingKey(null);
      }
    },
    [showingHindi, translations, translate],
  );

  const hydrate = useCallback((saved: Record<string, string>) => {
    inFlight.current = null;
    setTranslations(saved);
    setShowingHindi({});
    setTranslatingKey(null);
    setTranslateErrors({});
  }, []);

  return {
    translations,
    showingHindi,
    translatingKey,
    translateErrors,
    toggleHindi,
    reset,
    hydrate,
  };
}
