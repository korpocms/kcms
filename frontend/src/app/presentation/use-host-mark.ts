import { getRouteApi } from "@tanstack/react-router";
import type { HostMark } from "../../features/chargieren/presentation/entry/host-mark";
import { useOrganizationMark } from "../../features/organizations/presentation/entry/use-organization-mark";
import { organizationHref } from "./organizations-route";

const shell = getRouteApi("/shell");

/**
 * What the Korporationsverzeichnis adds to the host of a Chargiertermin,
 * its band and the address of its page, for users who may see it. Every
 * place that shows a Chargiertermin passes this hook on.
 */
export function useHostMark(hostId: string | null): HostMark {
  const { user } = shell.useRouteContext();
  const mark = useOrganizationMark(user.seesOrganizations ? hostId : null);
  if (!user.seesOrganizations) {
    return { kind: "plain" };
  }
  if (mark === undefined) {
    return { kind: "unknown" };
  }
  const href = organizationHref(mark.slug);
  return mark.band === null
    ? { kind: "colourless", href }
    : { kind: "band", href, ...mark.band };
}
