import {
  type NotFoundRouteProps,
  useLocation,
  useNavigate,
} from "@tanstack/react-router";
import type { ReactElement } from "react";
import { ProblemPage } from "./problem-page";
import { notFoundReason } from "./addresses";

/**
 * Shown for an address below /app/ that no route matches, or that the
 * visitor may not see. A visitor who is not logged in can log in and
 * returns to the address (ADR 021).
 */
export function NotFoundRoute(props: NotFoundRouteProps): ReactElement {
  const navigate = useNavigate();
  const here = useLocation({ select: (location) => location.href });
  const reason = notFoundReason(props.data);
  const act = (): void => {
    switch (reason) {
      case "not-found":
        void navigate({ to: "/" });
        return;
      case "not-found-signed-out":
        void navigate({ to: "/login", search: { next: here } });
        return;
    }
  };
  return <ProblemPage problem={reason} onAction={act} />;
}
