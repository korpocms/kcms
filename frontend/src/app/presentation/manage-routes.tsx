import {
  getRouteApi,
  useNavigate,
  useParams,
  useSearch,
} from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import {
  TemplateSettings,
  type TemplateSettingsSection,
} from "../../design-system/templates/settings/template-settings.tsx";
import { useAccessFacade } from "../../features/access/presentation/entry/access-facade-context";
import { LogScreen } from "../../features/activity/presentation/entry/log-screen";
import {
  GroupPermissionsSection,
  type GroupPermissionsTarget,
} from "../../features/access/presentation/entry/group-permissions-section";
import { UsersScreen } from "../../features/access/presentation/entry/users-screen";
import { useGeneralSettingsSection } from "../../features/association/presentation/entry/general-settings-section";
import { ManageListsScreen } from "../../features/distribution-lists/presentation/entry/manage-lists-screen";
import { ObligationsScreen } from "../../features/events/presentation/entry/obligations-screen";
import { useFilesSettingsSection } from "../../features/files/presentation/entry/files-settings-section";
import { ColoursScreen } from "../../features/organizations/presentation/entry/colours-screen";
import { ManageOrganizationsScreen } from "../../features/organizations/presentation/entry/manage-organizations-screen";
import { RequestsScreen } from "../../features/registration/presentation/entry/requests-screen";
import { MembersScreen } from "../../features/members/presentation/entry/members-screen";
import { StatusesScreen } from "../../features/members/presentation/entry/statuses-screen";
import { useSemesterSettingsSection } from "../../features/semesters/presentation/entry/semester-settings-section";
import {
  type CopyPermissions,
  PositionsScreen,
} from "../../features/semesters/presentation/entry/positions-screen";
import { SemestersScreen } from "../../features/semesters/presentation/entry/semesters-screen";
import { HealthScreen } from "../../features/system/presentation/entry/health-screen";
import { useMailSettingsSection } from "../../features/system/presentation/entry/mail-settings-section";
import { appMessages } from "./messages/app-messages";
import { profileHref, technicalLogHref } from "./navigation";
import { organizationHref } from "./organizations-route";
import { queryOf, querySearch, replacesHistory } from "./query-search";
import { SEMESTER_ORIGINS } from "./semester-origin";

const shell = getRouteApi("/shell");

const manageLog = getRouteApi("/shell/manage/log");

const manageHealth = getRouteApi("/shell/manage/health");

/**
 * The operation of the global search, whose p95 the Health page shows as
 * a headline figure (ADR 045).
 */
const SEARCH_OPERATION = "v1/omnisearch.query";

/**
 * The members at /app/manage/members, and the data record of one member
 * at /app/manage/members/<id>, each with the list's query as ?q=….
 */
export function ManageMembersRoute(): ReactElement {
  const { memberId } = useParams({ strict: false });
  const query = queryOf(useSearch({ strict: false }));
  const navigate = useNavigate();
  return (
    <MembersScreen
      selectedId={memberId}
      query={query}
      profileHref={profileHref}
      onSelect={(id) => {
        void navigate({
          to: "/manage/members/$memberId",
          params: { memberId: id },
          search: querySearch(query),
        });
      }}
      onDeselect={() => {
        void navigate({ to: "/manage/members", search: querySearch(query) });
      }}
      onQueryChange={(changed, change) => {
        void navigate({
          to: ".",
          search: querySearch(changed),
          replace: replacesHistory(change),
        });
      }}
    />
  );
}

/**
 * The section of a group's permissions for the statuses and positions,
 * only for users who may change them.
 */
function usePermissionsSection():
  | ((target: GroupPermissionsTarget) => ReactNode)
  | undefined {
  const { user } = shell.useRouteContext();
  switch (user.managesGroupPermissions) {
    case false:
      return undefined;
    case true:
      return (target) => <GroupPermissionsSection {...target} />;
  }
}

/**
 * Gives a group the permissions of another, for duplicating a status or a
 * position, only for users who may change them.
 */
function useCopyPermissions(): CopyPermissions | undefined {
  const { user } = shell.useRouteContext();
  const access = useAccessFacade();
  switch (user.managesGroupPermissions) {
    case false:
      return undefined;
    case true:
      return async (fromGroup, toGroup) => {
        // Part of a change, so nothing cancels it.
        const { signal } = new AbortController();
        const source = await access.groupPermissions(fromGroup, signal);
        switch (source.kind) {
          case "serverError":
          case "timeout":
          case "unreachable":
          case "invalidResponse":
          case "cancelled":
            return { kind: "failed" };
          case "success":
            break;
        }
        const copied = await access.setGroupPermissions(
          toGroup,
          source.data.permissions,
        );
        switch (copied.kind) {
          case "done":
            return { kind: "done" };
          case "unknown-permission":
          case "serverError":
          case "timeout":
          case "unreachable":
          case "invalidResponse":
          case "cancelled":
            return { kind: "failed" };
        }
      };
  }
}

/** The membership statuses at /app/configuration/statuses. */
export function ManageStatusesRoute(): ReactElement {
  return (
    <StatusesScreen
      permissionsSection={usePermissionsSection()}
      copyPermissions={useCopyPermissions()}
    />
  );
}

/**
 * The organizations of the register at /app/manage/organizations; the
 * record panel's expand button opens an organization's page, and the
 * menu of the create button the palette.
 */
export function ManageOrganizationsRoute(): ReactElement {
  const navigate = useNavigate();
  return (
    <ManageOrganizationsScreen
      organizationHref={organizationHref}
      onOpenPage={(slug) => {
        void navigate({ to: "/organizations/$slug", params: { slug } });
      }}
      onOpenPalette={() => {
        void navigate({ to: "/manage/organizations/colours" });
      }}
    />
  );
}

/**
 * The palette of the organizations' colours at
 * /app/manage/organizations/colours, below the organizations.
 */
export function ManageOrganizationColoursRoute(): ReactElement {
  const navigate = useNavigate();
  return (
    <ColoursScreen
      onBack={() => {
        void navigate({ to: "/manage/organizations" });
      }}
    />
  );
}

/**
 * The Verteiler at /app/manage/distribution-lists, read-only for users who
 * may not change them.
 */
export function ManageDistributionListsRoute(): ReactElement {
  const { user } = shell.useRouteContext();
  return <ManageListsScreen canManage={user.managesDistributionLists} />;
}

/**
 * The semesters at /app/manage/semesters, with the list's query as
 * ?q=….
 */
export function ManageSemestersRoute(): ReactElement {
  const query = queryOf(useSearch({ strict: false }));
  const navigate = useNavigate();
  return (
    <SemestersScreen
      query={query}
      onOpenPage={(id) => {
        void navigate({
          to: "/semesters/$semesterId",
          params: { semesterId: id },
          search: { von: SEMESTER_ORIGINS.semesters },
        });
      }}
      onQueryChange={(changed, change) => {
        void navigate({
          to: ".",
          search: querySearch(changed),
          replace: replacesHistory(change),
        });
      }}
    />
  );
}

/** The positions at /app/configuration/positions. */
export function ManagePositionsRoute(): ReactElement {
  return (
    <PositionsScreen
      permissionsSection={usePermissionsSection()}
      copyPermissions={useCopyPermissions()}
    />
  );
}

/** The Verbindlichkeiten at /app/configuration/obligations. */
export function ManageObligationsRoute(): ReactElement {
  return <ObligationsScreen />;
}

/** The accounts at /app/configuration/users. */
export function ManageUsersRoute(): ReactElement {
  const { user } = shell.useRouteContext();
  return (
    <UsersScreen
      administers={user.administersUsers}
      issuesLinks={user.issuesPasswordLinks}
    />
  );
}

/** The registration requests at /app/manage/registrations. */
export function ManageRegistrationsRoute(): ReactElement {
  return <RequestsScreen />;
}

/**
 * The technical log at /app/manage/log, with its filter in the address.
 * Each change of the filter is a new history entry.
 */
export function ManageLogRoute(): ReactElement {
  const search = manageLog.useSearch();
  const navigate = useNavigate();
  return (
    <LogScreen
      search={search}
      onSearchChange={(changed) => {
        void navigate({ to: "/manage/log", search: changed });
      }}
    />
  );
}

/**
 * The Health page at /app/manage/health, with its range in the address.
 * A slow request leads to every entry of it in the technical log.
 */
export function ManageHealthRoute(): ReactElement {
  const search = manageHealth.useSearch();
  const navigate = useNavigate();
  const { user } = shell.useRouteContext();
  return (
    <HealthScreen
      search={search}
      onSearchChange={(changed) => {
        void navigate({ to: "/manage/health", search: changed });
      }}
      manages={user.managesHealth}
      searchOperation={SEARCH_OPERATION}
      logHref={technicalLogHref}
    />
  );
}

/**
 * The configuration of the installation at /app/configuration/general,
 * apart from the settings of the user in this browser. Each section
 * shows only for users who may change it.
 */
export function ConfigurationGeneralRoute(): ReactElement {
  const messages = useMessages(appMessages).configuration;
  const { user } = shell.useRouteContext();
  const general = useGeneralSettingsSection();
  const semesters = useSemesterSettingsSection();
  const mail = useMailSettingsSection();
  const files = useFilesSettingsSection();
  return (
    <TemplateSettings
      header={{ title: messages.title }}
      sections={[
        ...permitted(user.configures.association, general),
        ...permitted(user.configures.semesters, semesters),
        ...permitted(user.configures.mail, mail),
        ...permitted(user.configures.files, files),
      ]}
    />
  );
}

function permitted(
  allowed: boolean,
  section: TemplateSettingsSection,
): readonly TemplateSettingsSection[] {
  switch (allowed) {
    case false:
      return [];
    case true:
      return [section];
  }
}
