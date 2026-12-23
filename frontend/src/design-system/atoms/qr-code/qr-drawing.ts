import { encode } from "uqr";

/** The quiet zone the QR code standard asks for, in modules. */
const QUIET_ZONE = 4;

/**
 * A QR code to draw: the width of its square in modules, quiet zone
 * included, and the SVG path of its dark modules.
 */
export type QrDrawing = {
  readonly size: number;
  readonly path: string;
};

/**
 * Computes the QR code of a text with medium error correction. This is
 * the only place that uses uqr (ADR 002). A text longer than a QR code
 * can hold, about 2300 bytes, throws.
 */
export function qrDrawing(text: string): QrDrawing {
  const { size, data } = encode(text, { ecc: "M", border: QUIET_ZONE });
  return {
    size,
    path: data
      .flatMap((row, y) => darkRuns(row).map((run) => rectangle(run, y)))
      .join(""),
  };
}

type Run = { readonly start: number; readonly length: number };

/** The dark modules of a row, neighbours joined, so no gap shows. */
function darkRuns(row: readonly boolean[]): Run[] {
  const runs: Run[] = [];
  let start: number | null = null;
  for (const [x, isDark] of [...row, false].entries()) {
    if (isDark) {
      start ??= x;
    } else if (start !== null) {
      runs.push({ start, length: x - start });
      start = null;
    }
  }
  return runs;
}

function rectangle(run: Run, y: number): string {
  return `M${run.start} ${y}h${run.length}v1h-${run.length}z`;
}
