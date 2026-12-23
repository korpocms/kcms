import type { ReactElement } from "react";
// Forbidden: icons use no React Aria.
import { Text } from "react-aria-components";
// Forbidden: Lucide is imported only in icons/glyphs.ts.
import { Check } from "lucide-react";
// Forbidden: uPlot is imported only in atoms/plot/plot.ts.
import uPlot from "uplot";

export const plotOfIcon = uPlot;

export function IconCheck(): ReactElement {
  return (
    <Text>
      <Check aria-hidden="true" />
    </Text>
  );
}
