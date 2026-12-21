import {
  getRouteApi,
  useMatchRoute,
  useNavigate,
  useParams,
} from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { OrgNavigationList } from "../../design-system/organisms/navigation-list/org-navigation-list.tsx";
import { useAccessFacade } from "../../features/access/presentation/entry/access-facade-context";
import {
  GroupPermissionsSection,
  type GroupPermissionsTarget,
} from "../../features/access/presentation/entry/group-permissions-section";
import { UsersScreen } from "../../features/access/presentation/entry/users-screen";
import { useOpenRequestCount } from "../../features/registration/presentation/entry/open-requests-count";
import { RequestsScreen } from "../../features/registration/presentation/entry/requests-screen";
import { MembersScreen } from "../../features/members/presentation/entry/members-screen";
import { StatusesScreen } from "../../features/members/presentation/entry/statuses-screen";
import { PositionsScreen } from "../../features/semesters/presentation/entry/positions-screen";
import { SemestersScreen } from "../../features/semesters/presentation/entry/semesters-screen";
import { appMessages } from "./messages/app-messages";
import { withBadge } from "./navigation";

const shell = getRouteApi("/shell");

type ManagePath =
  | "/manage/members"
  | "/manage/statuses"
  | "/manage/semesters"
  | "/manage/positions"
  | "/manage/users"
  | "/manage/registrations";

/**
 * The navigation between the management pages, which each page shows
 * above its list. The links load the page anew until design system links
 * can use the router.
 */
function ManageNavigation(): ReactElement {
  const messages = useMessages(appMessages).manage;
  const matchRoute = useMatchRoute();
  const { user } = shell.useRouteContext();
  const openRegistrations = useOpenRequestCount(user.managesRegistrations);
  const entry = (label: string, path: ManagePath) => ({
    label,
    href: `/app${path}`,
    isCurrent: matchRoute({ to: path }) !== false,
  });
  return (
    <OrgNavigationList
      label={messages.navigationLabel}
      items={[
        entry(messages.members, "/manage/members"),
        entry(messages.statuses, "/manage/statuses"),
        entry(messages.semesters, "/manage/semesters"),
        entry(messages.positions, "/manage/positions"),
        entry(messages.users, "/manage/users"),
        withBadge(
          entry(messages.registrations, "/manage/registrations"),
          openRegistrations,
          messages.registrationsOpen,
        ),
      ]}
    />
  );
}

/**
 * The members at /app/manage/members, and the data record of one member
 * at /app/manage/members/<id>.
 */
export function ManageMembersRoute(): ReactElement {
  const { memberId } = useParams({ strict: false });
  const navigate = useNavigate();
  return (
    <MembersScreen
      navigation={<ManageNavigation />}
      selectedId={memberId}
      onSelect={(id) => {
        void navigate({
          to: "/manage/members/$memberId",
          params: { memberId: id },
        });
      }}
      onDeselect={() => {
        void navigate({ to: "/manage/members" });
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
function useCopyPermissions():
  | ((fromGroup: string, toGroup: string) => Promise<void>)
  | undefined {
  const { user } = shell.useRouteContext();
  const access = useAccessFacade();
  switch (user.managesGroupPermissions) {
    case false:
      return undefined;
    case true:
      return async (fromGroup, toGroup) => {
        const source = await access.groupPermissions(fromGroup);
        const result = await access.setGroupPermissions(
          toGroup,
          source.permissions,
        );
        switch (result.kind) {
          case "done":
            return;
          case "unknown-permission":
            throw new Error(`Permissions not copied to ${toGroup}`);
        }
      };
  }
}

/** The membership statuses at /app/manage/statuses. */
export function ManageStatusesRoute(): ReactElement {
  return (
    <StatusesScreen
      navigation={<ManageNavigation />}
      permissionsSection={usePermissionsSection()}
      copyPermissions={useCopyPermissions()}
    />
  );
}

/** The semesters at /app/manage/semesters. */
export function ManageSemestersRoute(): ReactElement {
  return <SemestersScreen navigation={<ManageNavigation />} />;
}

/** The positions at /app/manage/positions. */
export function ManagePositionsRoute(): ReactElement {
  return (
    <PositionsScreen
      navigation={<ManageNavigation />}
      permissionsSection={usePermissionsSection()}
      copyPermissions={useCopyPermissions()}
    />
  );
}

/** The accounts at /app/manage/users. */
export function ManageUsersRoute(): ReactElement {
  const { user } = shell.useRouteContext();
  return (
    <UsersScreen
      navigation={<ManageNavigation />}
      administers={user.administersUsers}
    />
  );
}

/** The registration requests at /app/manage/registrations. */
export function ManageRegistrationsRoute(): ReactElement {
  return <RequestsScreen navigation={<ManageNavigation />} />;
}
