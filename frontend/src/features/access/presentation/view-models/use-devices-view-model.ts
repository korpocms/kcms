import { useState } from "react";
import {
  defineRead,
  latestData,
  type ReadState,
} from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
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
import { filesAddress } from "./files-address";

/** The most devices of an account; the server enforces it (ADR 046). */
const MAX_DEVICES = 10;
const MAX_NAME_LENGTH = 100;

const devicesRead = (facade: AccessFacade) =>
  defineRead({
    key: ["access", "devices"],
    run: (signal) => facade.devices(signal),
  });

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
 * The state and actions of the devices that sync with KCMS: the list,
 * adding a device, which shows its login once, and revoking one.
 */
export function useDevicesViewModel(facade: AccessFacade) {
  const cache = useReadCache();
  const [dialog, setDialog] = useState<OpenDialog>({ kind: "closed" });
  const [toast, setToast] = useState<DevicesState["toast"]>({ kind: "none" });
  const devices = useRead(devicesRead(facade));
  const reload = (): Promise<void> => cache.invalidate(devicesRead(facade).key);
  const refuse = (problem: NameProblem): void =>
    setDialog((last) => (last.kind === "naming" ? { ...last, problem } : last));

  const creation = useChange({
    // Resolves without the login: the cache keeps the outcome of a change,
    // and the password must not outlive the dialog.
    run: async (name: string) => {
      const result = await facade.createDevice(name);
      if (result.kind !== "created") {
        return result;
      }
      setDialog({
        kind: "created",
        name: result.device.name,
        username: result.username,
        password: result.password,
      });
      return { kind: "created" } as const;
    },
    onOutcome: (result) => {
      switch (result.kind) {
        case "created":
          void reload();
          return;
        case "invalid-name":
          refuse("invalid");
          void reload();
          return;
        case "too-many-devices":
          refuse("too-many-devices");
          void reload();
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          refuse("failed");
          return;
        default:
          result satisfies never;
      }
    },
  });

  const revocation = useChange({
    run: (device: AccessDevice) => facade.revokeDevice(device.id),
    onOutcome: (result, device) => {
      switch (result.kind) {
        case "revoked":
          cache.set(devicesRead(facade), result.devices);
          break;
        // Revoked elsewhere, which is what the user wanted.
        case "unknown-device":
          void reload();
          break;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setDialog((last) =>
            last.kind === "revoking" ? { ...last, notice: "failed" } : last,
          );
          return;
        default:
          result satisfies never;
      }
      setToast((last) => ({
        kind: "removed",
        key: last.kind === "removed" ? last.key + 1 : 1,
        name: device.name,
      }));
      setDialog({ kind: "closed" });
    },
  });

  const isBusy = creation.isRunning || revocation.isRunning;
  const state: DevicesState = {
    list: listOf(devices),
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
      creation.start(name);
    },
    onRevoke: (id: string) => {
      const device = latestData(devices)?.find((other) => other.id === id);
      if (device !== undefined) {
        setDialog({ kind: "revoking", device, notice: "none" });
      }
    },
    onRevokeConfirm: () => {
      if (dialog.kind === "revoking" && !isBusy) {
        revocation.start(dialog.device);
      }
    },
    onClose: () => {
      if (!isBusy) {
        setDialog({ kind: "closed" });
      }
    },
  };
}

function listOf(
  devices: ReadState<readonly AccessDevice[]>,
): DevicesState["list"] {
  switch (devices.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return {
        kind: "loaded",
        devices: devices.data.map(entry),
        isLimitReached: devices.data.length >= MAX_DEVICES,
      };
  }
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
        filesAddress: filesAddress(host),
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
