import type { UpdatesOverview } from "../../domain/public-api/packages-facade";

/**
 * Whether an update waits for an administrator (PRD 003): in manual mode
 * one that is available or failed, in either mode one KCMS gave up on.
 * One that KCMS starts or tries again by itself needs nobody, and neither
 * does one the server's PHP version does not suit.
 */
export function needsAttention(overview: UpdatesOverview): boolean {
  const { mode, update } = overview;
  if (update === null) {
    return false;
  }
  switch (update.progress.state) {
    case "available":
      return mode === "manual";
    case "failed":
      return mode === "manual" || update.progress.failure.retryAt === null;
    case "waiting":
    case "preparing":
    case "unsuitable":
      return false;
  }
}
