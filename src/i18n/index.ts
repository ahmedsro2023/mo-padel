import { ar, type Dict } from "./ar";
import { en } from "./en";

export type Locale = "ar" | "en";
export type { Dict };
export const dictionaries: Record<Locale, Dict> = { ar, en };
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "mp_lang";

/** "Welcome {name}" + { name: "Ahmed" } → "Welcome Ahmed" */
export const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
