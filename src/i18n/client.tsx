"use client";

import { createContext, useContext, type ReactNode } from "react";
import { dictionaries, DEFAULT_LOCALE, type Dict, type Locale } from "./index";

const Ctx = createContext<Dict>(dictionaries[DEFAULT_LOCALE]);

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <Ctx.Provider value={dictionaries[locale]}>{children}</Ctx.Provider>;
}

/** The current language's copy inside client components. */
export const useT = () => useContext(Ctx);
