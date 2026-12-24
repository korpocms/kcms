import { useMemo } from "react";
import { useLocale } from "react-aria-components";
import type { PlotUnitRole } from "./roles/plot-unit-role.ts";

const SECONDS_PER_DAY = 86_400;

/**
 * How the values and times of a plot read, in the locale of the UI:
 * value for a readout, such as "1,2 s", tick for the value axis, time for
 * the moment of a point, such as "Mo., 23.12., 14:00", and timeTick for
 * the time axis, where increment is the distance of its ticks in seconds.
 * Times are Unix seconds, shown in timeZone. An absent value is a dash.
 */
export type PlotFormat = {
  readonly value: (value: number | null) => string;
  readonly tick: (value: number) => string;
  readonly time: (seconds: number) => string;
  readonly timeTick: (seconds: number, increment: number) => string;
};

/**
 * The format of the values and times of a plot, so that a table of the
 * same values, such as the table view of a chart, reads like the plot.
 */
export function usePlotFormat(
  unit: PlotUnitRole,
  timeZone: string,
): PlotFormat {
  const { locale } = useLocale();
  return useMemo(
    () => createPlotFormat(unit, timeZone, locale),
    [unit, timeZone, locale],
  );
}

/**
 * The format of a plot for a locale, outside React.
 */
export function createPlotFormat(
  unit: PlotUnitRole,
  timeZone: string,
  locale: string,
): PlotFormat {
  const number = formatNumber(unit, locale);
  const moment = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
  const clock = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
  const day = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    timeZone,
  });
  const date = (seconds: number): Date => new Date(seconds * 1000);
  return {
    value: (value) => (value === null ? "–" : number(value)),
    tick: number,
    time: (seconds) => moment.format(date(seconds)),
    timeTick: (seconds, increment) =>
      increment < SECONDS_PER_DAY && clock.format(date(seconds)) !== "00:00"
        ? clock.format(date(seconds))
        : day.format(date(seconds)),
  };
}

function formatNumber(
  unit: PlotUnitRole,
  locale: string,
): (value: number) => string {
  switch (unit) {
    case "milliseconds": {
      const milliseconds = new Intl.NumberFormat(locale, {
        style: "unit",
        unit: "millisecond",
        maximumFractionDigits: 0,
      });
      // The SI symbol s, which every locale reads, rather than a word
      // such as the German "Sek.".
      const seconds = new Intl.NumberFormat(locale, {
        maximumFractionDigits: 1,
      });
      return (value) =>
        Math.abs(value) < 1000
          ? milliseconds.format(value)
          : `${seconds.format(value / 1000)}\u00a0s`;
    }
    case "count": {
      const count = new Intl.NumberFormat(locale, {
        maximumFractionDigits: 1,
      });
      return (value) => count.format(value);
    }
    case "percent": {
      const percent = new Intl.NumberFormat(locale, {
        style: "percent",
        maximumFractionDigits: 1,
      });
      return (value) => percent.format(value / 100);
    }
  }
}
