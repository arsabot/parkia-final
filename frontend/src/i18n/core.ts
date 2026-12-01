// Idioma de la interfaz (español / inglés), sin librerías externas.
// - Los textos están en ./es.ts (fuente) y ./en.ts (misma forma: si falta una clave, el build falla).
// - t('nav.home') devuelve el texto; t('x', { n: 3 }) reemplaza {n}.
// - El proveedor (LanguageContext.tsx) guarda la elección en localStorage (parkia_lang) y actualiza <html lang>.
import { createContext, useContext } from 'react';
import { es, type Dict } from './es';
import { en } from './en';

export type Lang = 'es' | 'en';

type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type TKey = Leaves<Dict>;
export type TVars = Record<string, string | number>;
export type TFn = (key: TKey, vars?: TVars) => string;

const DICTS: Record<Lang, Dict> = { es, en };

function lookup(dict: Dict, key: string): string {
  let node: unknown = dict;
  for (const part of key.split('.')) {
    if (node && typeof node === 'object') node = (node as Record<string, unknown>)[part];
    else return key;
  }
  return typeof node === 'string' ? node : key;
}

export function translate(lang: Lang, key: TKey, vars?: TVars): string {
  let text = lookup(DICTS[lang], key);
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(String(v));
  return text;
}

/** Locale para fechas y números en las pantallas traducidas (los precios siguen en pesos). */
export const localeOf = (lang: Lang) => (lang === 'en' ? 'en-US' : 'es-AR');

export interface I18nValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: TFn;
  locale: string;
}

export const I18nContext = createContext<I18nValue | null>(null);

const FALLBACK: I18nValue = { lang: 'es', setLang: () => undefined, t: (key, vars) => translate('es', key, vars), locale: 'es-AR' };

export const useI18n = (): I18nValue => useContext(I18nContext) ?? FALLBACK;
