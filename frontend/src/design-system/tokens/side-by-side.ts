import { themeIndependentValues } from "./theme-values.ts";

// Container queries accept neither CSS variables nor calc() in
// vanilla-extract, so the width is computed from the values behind the
// tokens: a narrow column of content, a sidebar, and the loose gap
// between them, which share one unit.
const { content } = themeIndependentValues.size;
const widths = [
  content.narrow,
  content.sidebar,
  themeIndependentValues.space.stack.loose,
];
const unit = content.narrow.replace(/^[\d.]+/, "");

/**
 * The narrowest width at which content and an aside still stand side by
 * side, when the content grows from vars.size.content.narrow, the aside
 * from vars.size.content.sidebar, and vars.space.stack.loose lies between
 * them. Below it, the aside wraps onto a line of its own.
 */
export const sideBySideWidth = `${widths.reduce((sum, width) => sum + Number.parseFloat(width), 0)}${unit}`;
