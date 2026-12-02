import { ar, type Dict } from "./ar";
import { en } from "./en";

export type Locale = "ar" | "en";
export const dictionaries: Record<Locale, Dict> = { ar, en };

/** Arabic is the default. The header language toggle switches this per request in a later slice. */
export const t: Dict = ar;
