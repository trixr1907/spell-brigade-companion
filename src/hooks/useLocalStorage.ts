import { useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';

/**
 * State, der automatisch in localStorage gespiegelt wird.
 * `sanitize` prüft gespeicherte Daten, damit alte oder beschädigte Einträge die App nicht brechen.
 */
export function useLocalStorage<T>(
  key: string,
  fallback: () => T,
  sanitize: (raw: unknown) => T,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) {
        return fallback();
      }
      return sanitize(JSON.parse(raw));
    } catch {
      return fallback();
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Speicher voll oder deaktiviert: Die App läuft ohne Persistenz weiter.
    }
  }, [key, value]);

  return [value, setValue];
}