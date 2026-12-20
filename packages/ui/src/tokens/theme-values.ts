import { duration, easing } from "../primitives/motion.ts";
import { radius } from "../primitives/radius.ts";
import { size } from "../primitives/size.ts";
import { space } from "../primitives/space.ts";
import {
  fontSizes,
  fontStacks,
  fontWeights,
  lineHeights,
} from "../primitives/typography.ts";

/**
 * The values of one theme: what each token of the contract in
 * contract.css.ts means in that theme. Plain data without vanilla-extract,
 * so tests in Node can read it.
 */
export type ThemeValues = {
  readonly color: {
    readonly background: string;
    readonly surface: string;
    readonly surfaceRaised: string;
    readonly onSurface: string;
    readonly onSurfaceMuted: string;
    readonly outline: string;
    readonly primary: string;
    readonly onPrimary: string;
    readonly primaryContainer: string;
    readonly onPrimaryContainer: string;
    readonly danger: string;
    readonly onDanger: string;
    readonly success: string;
    readonly warning: string;
    readonly focusRing: string;
  };
  readonly font: {
    readonly family: { readonly text: string };
    readonly size: FontRoleValues;
    readonly weight: FontRoleValues;
    readonly lineHeight: FontRoleValues;
  };
  readonly space: {
    readonly screen: {
      readonly compact: string;
      readonly regular: string;
      readonly expanded: string;
    };
    readonly element: {
      readonly compact: string;
      readonly regular: string;
      readonly relaxed: string;
    };
    readonly stack: {
      readonly tight: string;
      readonly regular: string;
      readonly loose: string;
    };
  };
  readonly radius: {
    readonly s: string;
    readonly m: string;
    readonly l: string;
    readonly full: string;
  };
  readonly size: {
    readonly icon: {
      readonly s: string;
      readonly m: string;
      readonly l: string;
    };
    readonly interaction: { readonly regular: string };
  };
  readonly motion: {
    readonly duration: {
      readonly short: string;
      readonly medium: string;
      readonly long: string;
    };
    readonly easing: { readonly standard: string; readonly enter: string };
  };
};

/**
 * One value per text style of the design system.
 */
type FontRoleValues = {
  readonly display: string;
  readonly title: string;
  readonly body: string;
  readonly bodySmall: string;
  readonly label: string;
  readonly eyebrow: string;
};

/**
 * The tokens that do not depend on the theme.
 */
export const themeIndependentValues: Omit<ThemeValues, "color"> = {
  font: {
    family: { text: fontStacks.inter },
    size: {
      display: fontSizes[40],
      title: fontSizes[24],
      body: fontSizes[16],
      bodySmall: fontSizes[14],
      label: fontSizes[14],
      eyebrow: fontSizes[12],
    },
    weight: {
      display: fontWeights.bold,
      title: fontWeights.semibold,
      body: fontWeights.regular,
      bodySmall: fontWeights.regular,
      label: fontWeights.medium,
      eyebrow: fontWeights.bold,
    },
    lineHeight: {
      display: lineHeights.tight,
      title: lineHeights.snug,
      body: lineHeights.normal,
      bodySmall: lineHeights.normal,
      label: lineHeights.snug,
      eyebrow: lineHeights.snug,
    },
  },
  space: {
    screen: { compact: space[16], regular: space[24], expanded: space[48] },
    element: { compact: space[8], regular: space[12], relaxed: space[16] },
    stack: { tight: space[4], regular: space[8], loose: space[16] },
  },
  radius: { s: radius[4], m: radius[8], l: radius[12], full: radius.full },
  size: {
    icon: { s: size[16], m: size[20], l: size[24] },
    interaction: { regular: size[44] },
  },
  motion: {
    duration: {
      short: duration[100],
      medium: duration[200],
      long: duration[300],
    },
    easing: { standard: easing.standard, enter: easing.decelerate },
  },
};
