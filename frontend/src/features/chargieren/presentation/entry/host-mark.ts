import type { HostMark } from "../views/date-details-view";

export type { HostMark };

/**
 * A hook that gives what the register knows about the host with the ID,
 * or about none while it is null. The app provides it; whoever shows a
 * Chargiertermin calls it on every render.
 */
export type UseHostMark = (hostId: string | null) => HostMark;
