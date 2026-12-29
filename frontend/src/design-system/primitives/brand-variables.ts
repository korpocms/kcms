import { type BrandName, brandRamps } from "./brand.ts";
import { neutralRamp } from "./neutral.ts";

/**
 * The variables with which a document chooses a brand, by name: the ramp
 * of its primary colour and the grey in its hue.
 */
export function brandVariables(name: BrandName): Record<string, string> {
  return {
    ...variables("brand", brandRamps[name]),
    ...variables("neutral", neutralRamp(name)),
  };
}

function variables(
  ramp: string,
  steps: Readonly<Record<string, string>>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(steps).map(([step, color]) => [
      `--kcms-${ramp}-${step}`,
      color,
    ]),
  );
}
