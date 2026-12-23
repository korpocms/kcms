/**
 * A device of the caller that syncs contacts with a password of its own
 * (ADR 046). lastUsedAt is null while it never logged in.
 */
export type Device = {
  readonly id: string;
  readonly name: string;
  readonly createdAt: Date;
  readonly lastUsedAt: Date | null;
};

/**
 * How adding a device ended: created, with the login its app needs, whose
 * password is never available again, or refused because of its name or
 * because the account has too many devices.
 */
export type DeviceCreationOutcome =
  | {
      readonly kind: "created";
      readonly device: Device;
      readonly username: string;
      readonly password: string;
    }
  | { readonly kind: "invalid-name" }
  | { readonly kind: "too-many-devices" };

/**
 * How revoking a device ended: revoked, with the devices left, or it was
 * revoked before.
 */
export type DeviceRevocationOutcome =
  | { readonly kind: "revoked"; readonly devices: readonly Device[] }
  | { readonly kind: "unknown-device" };
