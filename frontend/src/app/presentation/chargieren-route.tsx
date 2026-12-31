import { getRouteApi, useNavigate, useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { DatePageScreen } from "../../features/chargieren/presentation/entry/date-page-screen";
import { memberHrefFor } from "./navigation";
import { ProblemPage } from "./problem-page";
import { useHostMark } from "./use-host-mark";

const shell = getRouteApi("/shell");

/**
 * The page of one Chargiertermin at /app/chargieren/<slug>. Its back
 * button leads to the Veranstaltungen, whose menu entry stays current on
 * the page. A missing one and one the user may not see show the same
 * "Seite nicht gefunden" (ADR 039).
 */
export function ChargierenDateRoute(): ReactElement {
  const { slug } = useParams({ from: "/shell/chargieren/$slug" });
  const navigate = useNavigate();
  const { user } = shell.useRouteContext();
  return (
    <DatePageScreen
      key={slug}
      slug={slug}
      useHostMark={useHostMark}
      memberHref={memberHrefFor(user)}
      onBack={() => {
        void navigate({ to: "/events" });
      }}
      missing={
        <ProblemPage
          problem="not-found"
          onAction={() => {
            void navigate({ to: "/" });
          }}
        />
      }
    />
  );
}
