import type { ReactElement } from "react";
// Forbidden: style sheets, vanilla-extract, React Aria, and parts of
// @kcms/ui that it does not export.
import "./alpha-raw-view.css";
import { style } from "@vanilla-extract/css";
import { Button } from "react-aria-components";
import { colorPrimary } from "@kcms/ui/tokens/color-tokens";
// Allowed: an exported layer of @kcms/ui.
import { TemplatePage } from "@kcms/ui/templates/page/template-page.tsx";

// Forbidden: intrinsic elements, and className and style on any element.
export function AlphaRawView(): ReactElement {
  return (
    <TemplatePage
      className={style({})}
      content={
        <section style={{ color: colorPrimary }}>
          <Button className="raw" />
        </section>
      }
    />
  );
}
