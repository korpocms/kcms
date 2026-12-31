import { getRouteApi, useNavigate } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { LogScreen } from "../../features/activity/presentation/entry/log-screen";
import { UpdatesScreen } from "../../features/packages/presentation/entry/updates-screen";
import { HealthScreen } from "../../features/system/presentation/entry/health-screen";
import { useSystemFacade } from "../../features/system/presentation/entry/system-facade-context";
import { technicalLogHref, updatesLogHref } from "./navigation";

const shell = getRouteApi("/shell");

const systemLog = getRouteApi("/shell/system/log");

const systemHealth = getRouteApi("/shell/system/health");

/**
 * The operation of the global search, whose p95 the Health page shows as
 * a headline figure (ADR 045).
 */
const SEARCH_OPERATION = "v1/omnisearch.query";

/**
 * The technical log at /app/system/log, with its filter in the address.
 * Each change of the filter is a new history entry.
 */
export function SystemLogRoute(): ReactElement {
  const search = systemLog.useSearch();
  const navigate = useNavigate();
  return (
    <LogScreen
      search={search}
      onSearchChange={(changed) => {
        void navigate({ to: "/system/log", search: changed });
      }}
    />
  );
}

/**
 * The Health page at /app/system/health, with its range in the address.
 * A slow request leads to every entry of it in the technical log.
 */
export function SystemHealthRoute(): ReactElement {
  const search = systemHealth.useSearch();
  const navigate = useNavigate();
  const { user } = shell.useRouteContext();
  return (
    <HealthScreen
      search={search}
      onSearchChange={(changed) => {
        void navigate({ to: "/system/health", search: changed });
      }}
      manages={user.managesHealth}
      searchOperation={SEARCH_OPERATION}
      logHref={technicalLogHref}
    />
  );
}

/**
 * The Updates page at /app/system/updates. The steps of an update are
 * background work, which the System feature triggers.
 */
export function SystemUpdatesRoute(): ReactElement {
  const { tick } = useSystemFacade();
  return <UpdatesScreen logHref={updatesLogHref} advance={tick} />;
}
