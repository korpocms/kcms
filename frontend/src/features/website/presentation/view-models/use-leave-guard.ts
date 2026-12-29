import { useBlocker } from "@tanstack/react-router";
import type { LeaveDialog } from "../views/site-parts";

/**
 * Asks before someone leaves a screen with unsaved changes, and lets the
 * browser ask before it closes the tab.
 */
export function useLeaveGuard(isDirty: boolean): {
  readonly leaveDialog: LeaveDialog;
  readonly onLeave: () => void;
  readonly onStay: () => void;
} {
  const blocker = useBlocker({
    // Opening the global search only changes the search of the address.
    shouldBlockFn: ({ current, next }) =>
      isDirty && current.pathname !== next.pathname,
    enableBeforeUnload: isDirty,
    withResolver: true,
  });
  return {
    leaveDialog: blocker.status === "blocked" ? "open" : "closed",
    onLeave: () => blocker.proceed?.(),
    onStay: () => blocker.reset?.(),
  };
}
