/**
 * An account as the user administration shows it.
 */
export type Account = {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly administrator: boolean;
  readonly blocked: boolean;
  readonly hasPassword: boolean;
  /** The groups it belongs to, ordered by display name. */
  readonly groups: readonly {
    readonly reference: string;
    readonly displayName: string;
    /** What the group stands for, such as a status, as display text. */
    readonly kind: string;
  }[];
  /** The names of every permission it holds, ordered by name. */
  readonly permissions: readonly string[];
  /** Whether the caller may grant or revoke its administration: never their own. */
  readonly canChangeAdministrator: boolean;
};

/**
 * How a change of an account ended: done, refused because it is the last
 * active administrator, or refused for another reason.
 */
export type AccountChangeOutcome = "done" | "last-administrator" | "refused";
