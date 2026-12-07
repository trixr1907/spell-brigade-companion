import { useCallback } from 'react';
import { useNameStyle } from '../lib/nameStyle';
import { translations } from './translations';
import type { TKey } from './translations';

/**
 * Liefert eine Übersetzungsfunktion, die den aktuellen NameStyle (de/en) als UI-Sprache nutzt.
 * Platzhalter {0}, {1}, … werden durch die übergebenen Argumente ersetzt.
 */
export function useT(): (key: TKey, ...args: (string | number)[]) => string {
  const locale = useNameStyle();
  return useCallback(
    (key: TKey, ...args: (string | number)[]): string => {
      let text: string = translations[locale]?.[key] ?? translations.de[key] ?? key;
      for (let i = 0; i < args.length; i++) {
        text = text.replace(`{${i}}`, String(args[i]));
      }
      return text;
    },
    [locale],
  );
}

/**
 * Nicht-Hook-Variante für Utility-Funktionen außerhalb von React-Komponenten.
 */
export function t(locale: 'de' | 'en', key: TKey, ...args: (string | number)[]): string {
  let text: string = translations[locale]?.[key] ?? translations.de[key] ?? key;
  for (let i = 0; i < args.length; i++) {
    text = text.replace(`{${i}}`, String(args[i]));
  }
  return text;
}