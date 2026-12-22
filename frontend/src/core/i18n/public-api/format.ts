import { useMemo } from "react";
import { useLocale } from "./locale";

/**
 * Formats values for display in the locale of the UI.
 */
export type Format = {
  /**
   * A date in the short (20.12.26), long (20. Dezember 2026), or weekday
   * (So., 20.12.) style; weekday suits a day of the coming week.
   */
  date(value: Date, style: "short" | "long" | "weekday"): string;
  /** A date with its time in the short (20.12.26, 14:05) or long (20. Dezember 2026 um 14:05) style. */
  dateTime(value: Date, style: "short" | "long"): string;
  /** A number with the locale's separators. */
  number(value: number): string;
};

/**
 * The formats of the locale of the UI. Views format the raw values of
 * their state with it; view models never format.
 */
export function useFormat(): Format {
  const locale = useLocale();
  return useMemo(() => {
    const dates = {
      short: new Intl.DateTimeFormat(locale, { dateStyle: "short" }),
      long: new Intl.DateTimeFormat(locale, { dateStyle: "long" }),
      weekday: new Intl.DateTimeFormat(locale, {
        weekday: "short",
        day: "2-digit",
        month: "2-digit",
      }),
    };
    const dateTimes = {
      short: new Intl.DateTimeFormat(locale, {
        dateStyle: "short",
        timeStyle: "short",
      }),
      long: new Intl.DateTimeFormat(locale, {
        dateStyle: "long",
        timeStyle: "short",
      }),
    };
    const numbers = new Intl.NumberFormat(locale);
    return {
      date: (value, style) => dates[style].format(value),
      dateTime: (value, style) => dateTimes[style].format(value),
      number: (value) => numbers.format(value),
    };
  }, [locale]);
}
