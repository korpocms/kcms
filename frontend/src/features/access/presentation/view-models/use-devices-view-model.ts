import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type {
  AccessDevice,
  AccessFacade,
} from "../../domain/public-api/access-facade";
import type {
  DeviceEntry,
  DevicesDialog,
  DevicesState,
} from "../views/devices-view";
import { davx5Link } from "./davx5-link";

/** The most devices of an account; the server enforces it (ADR 046). */
const MAX_DEVICES = 10;
const MAX_NAME_LENGTH = 100;

const queryKey = ["access", "devices"] as const;

type NameProblem = Extract<DevicesDialog, { kind: "naming" }>["problem"];

/**
 * The dialog the user is in. The login of a created device lives only
 * here, and is gone once the dialog closes.
 */
type OpenDialog =
  | { readonly kind: "closed" }
  | {
      readonly kind: "naming";
      readonly name: string;
      readonly problem: NameProblem;
    }
  | {
      readonly kind: "created";
      readonly name: string;
      readonly username: string;
      readonly password: string;
    }
  | {
      readonly kind: "revoking";
      readonly device: AccessDevice;
      readonly notice: "none" | "failed";
    };

/**
 * The state and actions of the devices that sync contacts: the list,
 * adding a device, which shows its login once, and revoking one.
 */
export function useDevicesViewModel(facade: AccessFacade) {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<OpenDialog>({ kind: "closed" });
  const [toast, setToast] = useState<DevicesState["toast"]>({ kind: "none" });
  const devices = useQuery({ queryKey, queryFn: () => facade.devices() });
  const reload = (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey });
  const refuse = (problem: NameProblem): void =>
    setDialog((last) => (last.kind === "naming" ? { ...last, problem } : last));

  const creation = useMutation({
    // Resolves without the login: TanStack Query keeps the result of a
    // mutation in its cache, and the password must not outlive the dialog.
    mutationFn: async (name: string): Promise<void> => {
      const result = await facade.createDevice(name);
      switch (result.kind) {
        case "created":
          setDialog({
            kind: "created",
            name: result.device.name,
            username: result.username,
            password: result.password,
          });
          return;
        case "invalid-name":
          refuse("invalid");
          return;
        case "too-many-devices":
          refuse("too-many-devices");
          return;
      }
    },
    onSuccess: () => {
      void reload();
    },
    onError: () => refuse("failed"),
  });

  const revocation = useMutation({
    mutationFn: (device: AccessDevice) => facade.revokeDevice(device.id),
    onSuccess: (result, device) => {
      switch (result.kind) {
        case "revoked":
          queryClient.setQueryData(queryKey, result.devices);
          break;
        // Revoked elsewhere, which is what the user wanted.
        case "unknown-device":
          void reload();
          break;
      }
      setToast((last) => ({
        kind: "removed",
        key: last.kind === "removed" ? last.key + 1 : 1,
        name: device.name,
      }));
      setDialog({ kind: "closed" });
    },
    onError: () =>
      setDialog((last) =>
        last.kind === "revoking" ? { ...last, notice: "failed" } : last,
      ),
  });

  const isBusy = creation.isPending || revocation.isPending;
  const state: DevicesState = {
    list: devices.isPending
      ? { kind: "loading" }
      : devices.isError
        ? { kind: "failed" }
        : {
            kind: "loaded",
            devices: devices.data.map(entry),
            isLimitReached: devices.data.length >= MAX_DEVICES,
          },
    dialog: shown(dialog),
    busy: isBusy ? "pending" : "enabled",
    toast,
  };

  return {
    state,
    onAdd: () => setDialog({ kind: "naming", name: "", problem: "none" }),
    onNameChange: (name: string) =>
      setDialog((last) =>
        last.kind === "naming" ? { ...last, name, problem: "none" } : last,
      ),
    onCreate: () => {
      if (dialog.kind !== "naming" || isBusy) {
        return;
      }
      const name = dialog.name.trim();
      // Counted in characters as the server does, not in UTF-16 units.
      if (name === "" || [...name].length > MAX_NAME_LENGTH) {
        refuse(name === "" ? "missing" : "invalid");
        return;
      }
      creation.mutate(name);
    },
    onRevoke: (id: string) => {
      const device = devices.data?.find((other) => other.id === id);
      if (device !== undefined) {
        setDialog({ kind: "revoking", device, notice: "none" });
      }
    },
    onRevokeConfirm: () => {
      if (dialog.kind === "revoking" && !isBusy) {
        revocation.mutate(dialog.device);
      }
    },
    onClose: () => {
      if (!isBusy) {
        setDialog({ kind: "closed" });
      }
    },
  };
}

function entry(device: AccessDevice): DeviceEntry {
  return {
    id: device.id,
    name: device.name,
    createdAt: device.createdAt,
    lastUse:
      device.lastUsedAt === null
        ? { kind: "never" }
        : { kind: "used", at: device.lastUsedAt },
  };
}

function shown(dialog: OpenDialog): DevicesDialog {
  switch (dialog.kind) {
    case "closed":
    case "naming":
      return dialog;
    case "created": {
      const { name, username, password } = dialog;
      const host = globalThis.location.host;
      return {
        kind: "created",
        name,
        host,
        username,
        password,
        davx5Link: davx5Link({ username, password, host }),
      };
    }
    case "revoking":
      return {
        kind: "revoking",
        name: dialog.device.name,
        notice: dialog.notice,
      };
  }
}
