import { cookies } from "next/headers";
import { cache } from "react";
import { dictionaries, DEFAULT_LOCALE, LOCALE_COOKIE, type Locale } from "./index";

/** The visitor's language from the cookie; English unless they switched. Cached per request. */
export const getLocale = cache(async (): Promise<Locale> => {
  const v = (await cookies()).get(LOCALE_COOKIE)?.value;
  return v === "ar" || v === "en" ? v : DEFAULT_LOCALE;
});

export const getT = cache(async () => dictionaries[await getLocale()]);
