import { createContext, useContext } from 'react';
import type { NameStyle } from '../types';

/** Anzeige der Spielnamen; App.tsx setzt den Wert aus den gespeicherten Einstellungen. */
export const NameStyleContext = createContext<NameStyle>('de');

export function useNameStyle(): NameStyle {
  return useContext(NameStyleContext);
}