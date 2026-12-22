import { getRouteApi, useNavigate, useParams } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { useAccessFacade } from "../../features/access/presentation/entry/access-facade-context";
import {
  GroupPermissionsSection,
  type GroupPermissionsTarget,
} from "../../features/access/presentation/entry/group-permissions-section";
import { UsersScreen } from "../../features/access/presentation/entry/users-screen";
import { EventsScreen } from "../../features/events/presentation/entry/events-screen";
import { ObligationsScreen } from "../../features/events/presentation/entry/obligations-screen";
import { RequestsScreen } from "../../features/registration/presentation/entry/requests-screen";
import { MembersScreen } from "../../features/members/presentation/entry/members-screen";
import { StatusesScreen } from "../../features/members/presentation/entry/statuses-screen";
import { PositionsScreen } from "../../features/semesters/presentation/entry/positions-screen";
import { SemestersScreen } from "../../features/semesters/presentation/entry/semesters-screen";

const shell = getRouteApi("/shell");

/**
 * The members at /app/manage/members, and the data record of one member
 * at /app/manage/members/<id>.
 */
export function ManageMembersRoute(): ReactElement {
  const { memberId } = useParams({ strict: false });
  const navigate = useNavigate();
  return (
    <MembersScreen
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
      permissionsSection={usePermissionsSection()}
      copyPermissions={useCopyPermissions()}
    />
  );
}

/** The semesters at /app/manage/semesters. */
export function ManageSemestersRoute(): ReactElement {
  return <SemestersScreen />;
}

/** The positions at /app/manage/positions. */
export function ManagePositionsRoute(): ReactElement {
  return (
    <PositionsScreen
      permissionsSection={usePermissionsSection()}
      copyPermissions={useCopyPermissions()}
    />
  );
}

/** The events at /app/manage/events. */
export function ManageEventsRoute(): ReactElement {
  return <EventsScreen />;
}

/** The Verbindlichkeiten at /app/manage/obligations. */
export function ManageObligationsRoute(): ReactElement {
  return <ObligationsScreen />;
}

/** The accounts at /app/manage/users. */
export function ManageUsersRoute(): ReactElement {
  const { user } = shell.useRouteContext();
  return <UsersScreen administers={user.administersUsers} />;
}

/** The registration requests at /app/manage/registrations. */
export function ManageRegistrationsRoute(): ReactElement {
  return <RequestsScreen />;
}
