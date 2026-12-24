import type { ReactElement } from "react";
import { code } from "./atom-qr-code.css.ts";
import { qrDrawing } from "./qr-drawing.ts";

/**
 * A QR code of a text, such as a link to open on a phone: dark on white in
 * every theme, with the quiet zone scanners need around it. It is computed
 * and drawn here in the browser. label says what the code is for; it must
 * not repeat a secret the text contains, as assistive technology reads it
 * aloud. Offer what the code holds in another way as well.
 */
export function AtomQrCode(props: {
  text: string;
  label: string;
}): ReactElement {
  const drawing = qrDrawing(props.text);
  return (
    <svg
      className={code}
      viewBox={`0 0 ${drawing.size} ${drawing.size}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={props.label}
    >
      <path d={drawing.path} />
    </svg>
  );
}
