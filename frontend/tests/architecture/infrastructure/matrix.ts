import { readFileSync } from "node:fs";

export const AUTOMATED_IN = "Automated in";
export const RUNTIMES = ["PHP", "TypeScript"] as const;
export type Runtime = (typeof RUNTIMES)[number];

const NONE = "—";
const MATRIX_ID = /^ARCH-\d{2}$/;

/**
 * Reads the rule matrix of docs/architecture/architecture-enforcement.md:
 * every matrix ID with the runtimes its "Automated in" column names. A "—"
 * in that column means that no architecture rule enforces the row.
 * Mirrors tools/architecture/src/EnforcementMatrix.php.
 */
export function loadMatrix(file: string): ReadonlyMap<string, Set<Runtime>> {
  const matrix = new Map<string, Set<Runtime>>();
  let header: string[] | null = null;
  const lines = readFileSync(file, "utf8").split("\n");
  for (const [index, line] of lines.entries()) {
    const location = `${file}:${index + 1}`;
    const cells = tableCells(line);
    if (cells?.[0] === "ID") {
      header = cells;
      continue;
    }
    const id = cells?.[0];
    if (cells === null || id === undefined || !MATRIX_ID.test(id)) {
      continue;
    }
    const column = header?.indexOf(AUTOMATED_IN) ?? -1;
    if (header === null || column === -1) {
      throw new Error(
        `${location}: the rule matrix needs a header with an "${AUTOMATED_IN}" column.`,
      );
    }
    if (cells.length !== header.length) {
      throw new Error(
        `${location}: the row has ${cells.length} cells, the header ${header.length}.`,
      );
    }
    if (matrix.has(id)) {
      throw new Error(`${location}: ${id} is listed twice.`);
    }
    matrix.set(id, runtimes(cells[column] ?? "", location));
  }
  if (matrix.size === 0) {
    throw new Error(`${file} contains no rule matrix.`);
  }
  return matrix;
}

function tableCells(line: string): string[] | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("|") || !trimmed.endsWith("|")) {
    return null;
  }
  return trimmed
    .slice(1, -1)
    .split("|")
    .map((cell) => cell.trim());
}

function runtimes(cell: string, location: string): Set<Runtime> {
  if (cell === NONE) {
    return new Set();
  }
  const names = cell.split(",").map((name) => name.trim());
  for (const name of names) {
    if (!(RUNTIMES as readonly string[]).includes(name)) {
      throw new Error(
        `${location}: "${name}" is no runtime; use ${RUNTIMES.join(", ")}, or ${NONE} for none.`,
      );
    }
  }
  return new Set(names as Runtime[]);
}
