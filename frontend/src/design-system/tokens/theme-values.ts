import { borderWidth } from "../primitives/border.ts";
import type { BrandName } from "../primitives/brand.ts";
import type { ChartColorValues } from "./chart-colors.ts";
import { duration, easing } from "../primitives/motion.ts";
import { radius } from "../primitives/radius.ts";
import { size, viewport } from "../primitives/size.ts";
import { space } from "../primitives/space.ts";
import {
  fontSizes,
  fontStacks,
  fontWeights,
  letterSpacings,
  lineHeights,
} from "../primitives/typography.ts";

/**
 * The values of one theme: what each token of the contract in
 * contract.css.ts means in that theme. Plain data without vanilla-extract,
 * so tests in Node can read it.
 */
export type ThemeValues = {
  readonly color: {
    /**
     * The ground of the window: behind the navigation and around the
     * cards that hold the page and its side card.
     */
    readonly ground: string;
    /** The page behind its content: the main card and the side card. */
    readonly background: string;
    /** Content areas and controls such as inputs and secondary buttons. */
    readonly surface: string;
    /** Areas that stand out from the page: cards, bars, panels. */
    readonly surfaceRaised: string;
    /** Floating layers: dialogs, side panels, menus, popovers, toasts. */
    readonly surfaceOverlay: string;
    /** Quiet areas set back from the content: table heads, placeholders. */
    readonly surfaceMuted: string;
    /** A quiet control or a table row while it is hovered or pressed. */
    readonly surfaceHover: string;
    readonly onSurface: string;
    /** Secondary text: descriptions, hints, meta data. */
    readonly onSurfaceMuted: string;
    /** The edge of a control that must be seen to be found, such as an input. */
    readonly outline: string;
    /** Decorative edges and dividers of cards, bars, tables, and menus. */
    readonly outlineSubtle: string;
    readonly primary: string;
    /** primary while a control in it is hovered or pressed. */
    readonly primaryHover: string;
    readonly onPrimary: string;
    /** The background of the selected item: the current page, a row. */
    readonly selected: string;
    /** selected while it is hovered or pressed. */
    readonly selectedHover: string;
    readonly onSelected: string;
    /** Text and icons of errors and destructive actions. */
    readonly danger: string;
    /** danger while a control in it is hovered or pressed. */
    readonly dangerHover: string;
    readonly onDanger: string;
    /** A quiet background for an error, such as a notice or a badge. */
    readonly dangerContainer: string;
    readonly onDangerContainer: string;
    /** The background of a disabled control. */
    readonly disabled: string;
    /** The text and icons of a disabled control. */
    readonly onDisabled: string;
    readonly success: string;
    readonly onSuccess: string;
    readonly successContainer: string;
    readonly onSuccessContainer: string;
    readonly warning: string;
    readonly onWarning: string;
    readonly warningContainer: string;
    readonly onWarningContainer: string;
    readonly focusRing: string;
    /** The translucent backdrop behind a dialog or side panel. */
    readonly scrim: string;
    /**
     * A line or mark on a photo or the scrim, such as the frame of an
     * image cut: light in every theme, as photos do not follow it.
     */
    readonly onScrim: string;
    /**
     * A dark, translucent surface on a photo for onScrim text, such as the
     * count on an album's cover: the same in every theme, as photos do
     * not follow it.
     */
    readonly overlay: string;
    /**
     * The dark squares of a QR code and the light area behind them. They
     * are the same in every theme: many scanners fail on inverted codes.
     */
    readonly qrModule: string;
    readonly qrBackground: string;
  };
  /** The colours of the marks of charts (chart-colors.ts). */
  readonly chart: ChartColorValues;
  /**
   * The colour that stands for each brand where one is chosen: what
   * primary is with that brand in this theme. It does not follow the
   * brand the document has chosen.
   */
  readonly swatch: Readonly<Record<BrandName, string>>;
  /**
   * Elevations: s for controls and cards, m for menus and popovers, l for
   * dialogs and side panels.
   */
  readonly shadow: {
    readonly s: string;
    readonly m: string;
    readonly l: string;
  };
  readonly font: {
    readonly family: {
      readonly text: string;
      /** For code and identifiers, where every character counts. */
      readonly mono: string;
    };
    readonly size: FontRoleValues;
    readonly weight: FontRoleValues;
    readonly lineHeight: FontRoleValues;
    readonly letterSpacing: FontRoleValues;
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
      /** The inner padding of overlays, such as dialogs and side panels. */
      readonly spacious: string;
    };
    readonly stack: {
      readonly tight: string;
      readonly regular: string;
      readonly loose: string;
    };
    /**
     * Between the sections of a page or a record, wider than the rows
     * within them, so flat sections read as groups, not one long list.
     */
    readonly section: string;
  };
  readonly radius: {
    readonly s: string;
    readonly m: string;
    /** Cards in a grid, such as a person's card or an album's cover. */
    readonly card: string;
    readonly l: string;
    readonly full: string;
  };
  readonly border: {
    readonly width: { readonly regular: string; readonly strong: string };
  };
  /** The focus ring: its width and its gap to the focused element. */
  readonly focus: { readonly width: string; readonly offset: string };
  readonly size: {
    readonly icon: {
      readonly s: string;
      readonly m: string;
      readonly l: string;
    };
    /** The height of a control: compact in toolbars and table rows. */
    readonly interaction: {
      readonly compact: string;
      readonly regular: string;
      /** The least height of a control pressed with a finger, such as on a phone. */
      readonly touch: string;
    };
    readonly content: {
      /** The widest a block of running text should be, to stay readable. */
      readonly narrow: string;
      /** The widest a form or a settings page grows. */
      readonly regular: string;
      /** The widest a list of records grows, such as a table. */
      readonly wide: string;
      /** The least width of a column beside the content, such as an aside. */
      readonly sidebar: string;
      /** The width of the navigation beside the content; its longest entry fits. */
      readonly navigation: string;
      /** The width of the side card beside the page, such as a record. */
      readonly sideCard: string;
    };
    /** The smallest width of a menu, so short menus do not look cramped. */
    readonly menu: { readonly minWidth: string; readonly width: string };
    /** The width and height of a person's picture in a grid of people. */
    readonly avatar: string;
    /** The picture of the person a page is about, such as a profile. */
    readonly avatarLarge: string;
    /** The tinted square behind the icon of a row, such as a folder's. */
    readonly tile: string;
    /** The mark of the association beside its name in the navigation. */
    readonly brandMark: string;
    /** The height of the drawing area of a chart. */
    readonly plot: string;
    /**
     * The height of a row of a chart drawn in rows, such as a state
     * timeline, which grows with its rows.
     */
    readonly plotRow: string;
    /**
     * The width of the value axis of a chart, the same for every chart,
     * so charts stacked above each other put the same time at the same
     * place; labels that do not fit, such as long row names, are cut.
     */
    readonly plotAxis: string;
    /** The width of a QR code, large enough to scan it from a screen. */
    readonly qrCode: string;
    /** The smallest height of a page: the full window. */
    readonly page: { readonly minHeight: string };
  };
  readonly motion: {
    readonly duration: {
      readonly short: string;
      readonly medium: string;
      readonly long: string;
      /** One turn of a repeating animation, such as a spinner. */
      readonly loop: string;
    };
    readonly easing: {
      readonly standard: string;
      readonly enter: string;
      readonly linear: string;
    };
  };
};

/**
 * One value per text style of the design system.
 */
type FontRoleValues = {
  readonly display: string;
  /** The title of a page. */
  readonly heading: string;
  /** The title of a section or a dialog. */
  readonly title: string;
  readonly body: string;
  readonly bodySmall: string;
  readonly label: string;
  readonly eyebrow: string;
};

/**
 * The tokens that do not depend on the theme.
 */
export const themeIndependentValues: Omit<
  ThemeValues,
  "color" | "chart" | "swatch" | "shadow"
> = {
  font: {
    family: { text: fontStacks.inter, mono: fontStacks.mono },
    size: {
      display: fontSizes[30],
      heading: fontSizes[26],
      title: fontSizes[20],
      body: fontSizes[15],
      bodySmall: fontSizes[13],
      label: fontSizes[15],
      eyebrow: fontSizes[12],
    },
    weight: {
      display: fontWeights.bold,
      heading: fontWeights.bold,
      title: fontWeights.semibold,
      body: fontWeights.regular,
      bodySmall: fontWeights.regular,
      label: fontWeights.medium,
      eyebrow: fontWeights.semibold,
    },
    lineHeight: {
      display: lineHeights.tight,
      heading: lineHeights.tight,
      title: lineHeights.snug,
      body: lineHeights.relaxed,
      bodySmall: lineHeights.regular,
      label: lineHeights.relaxed,
      eyebrow: lineHeights.snug,
    },
    letterSpacing: {
      display: letterSpacings.tight,
      heading: letterSpacings.tight,
      title: letterSpacings.snug,
      body: letterSpacings.normal,
      bodySmall: letterSpacings.normal,
      label: letterSpacings.normal,
      eyebrow: letterSpacings.normal,
    },
  },
  space: {
    screen: { compact: space[16], regular: space[24], expanded: space[48] },
    element: {
      compact: space[8],
      regular: space[12],
      relaxed: space[16],
      spacious: space[24],
    },
    stack: { tight: space[4], regular: space[8], loose: space[16] },
    section: space[24],
  },
  // A soft radius for controls and notices (m); s for small inner parts,
  // card for cards in a grid, l for the cards of the page and for overlays.
  radius: {
    s: radius[6],
    m: radius[10],
    card: radius[14],
    l: radius[18],
    full: radius.full,
  },
  border: { width: { regular: borderWidth[1], strong: borderWidth[2] } },
  focus: { width: borderWidth[2], offset: borderWidth[2] },
  size: {
    icon: { s: size[16], m: size[20], l: size[24] },
    interaction: { compact: size[32], regular: size[40], touch: size[44] },
    content: {
      narrow: size[400],
      regular: size[768],
      wide: size[1536],
      sidebar: size[240],
      navigation: size[272],
      sideCard: size[420],
    },
    menu: { minWidth: size[160], width: size[320] },
    avatar: size[64],
    avatarLarge: size[128],
    tile: size[36],
    brandMark: size[32],
    plot: size[240],
    plotRow: size[32],
    plotAxis: size[96],
    qrCode: size[240],
    page: { minHeight: viewport.fullHeight },
  },
  motion: {
    duration: {
      short: duration[100],
      medium: duration[200],
      long: duration[300],
      loop: duration[800],
    },
    easing: {
      standard: easing.standard,
      enter: easing.decelerate,
      linear: easing.linear,
    },
  },
};
