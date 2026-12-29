import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * The permissions a group grants its members, and every permission it
 * could grant, in catalog order.
 */
export type GroupPermissions = {
  readonly group: string;
  /** The names of the granted permissions, ordered by name. */
  readonly permissions: readonly string[];
  readonly catalog: readonly {
    readonly name: string;
    readonly label: string;
    readonly description: string;
    /** The feature that declares it, such as members. */
    readonly source: string;
    /** The names of the permissions that granting it includes. */
    readonly implies: readonly string[];
  }[];
};

/**
 * How a change of a group's permissions ended: done, refused because a
 * permission can no longer be granted, or failed.
 */
export type GroupPermissionsChangeOutcome =
  | { readonly kind: "done"; readonly permissions: GroupPermissions }
  | { readonly kind: "unknown-permission" }
  | RequestFailure;
