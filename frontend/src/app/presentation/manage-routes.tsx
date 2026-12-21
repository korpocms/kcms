import {
  getRouteApi,
  useMatchRoute,
  useNavigate,
  useParams,
} from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { OrgNavigationList } from "../../design-system/organisms/navigation-list/org-navigation-list.tsx";
import {
  GroupPermissionsEditor,
  type GroupPermissionsTarget,
} from "../../features/access/presentation/entry/group-permissions-editor";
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
 * The editor of a group's permissions for the statuses and positions,
 * only for users who may change them.
 */
function usePermissionsEditor():
  | ((target: GroupPermissionsTarget | null, onClose: () => void) => ReactNode)
  | undefined {
  const { user } = shell.useRouteContext();
  switch (user.managesGroupPermissions) {
    case false:
      return undefined;
    case true:
      return (target, onClose) => (
        <GroupPermissionsEditor target={target} onClose={onClose} />
      );
  }
}

/** The membership statuses at /app/manage/statuses. */
export function ManageStatusesRoute(): ReactElement {
  return (
    <StatusesScreen
      navigation={<ManageNavigation />}
      permissionsEditor={usePermissionsEditor()}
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
      permissionsEditor={usePermissionsEditor()}
    />
  );
}

/** The accounts at /app/manage/users. */
export function ManageUsersRoute(): ReactElement {
  return <UsersScreen navigation={<ManageNavigation />} />;
}

/** The registration requests at /app/manage/registrations. */
export function ManageRegistrationsRoute(): ReactElement {
  return <RequestsScreen navigation={<ManageNavigation />} />;
}
