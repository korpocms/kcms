import type { Format } from "../../../../core/i18n/public-api/format";
import type { filesMessages } from "../messages/files-messages";
import type { filesSettingsMessages } from "../messages/files-settings-messages";
import { fileSize } from "./file-size";

/**
 * One change of the activity log. person is null for the system;
 * occurredAt is a UTC timestamp. A group change's empty name is a group
 * that no longer exists, a null level no access.
 */
export type ActivityItem = {
  readonly id: string;
  readonly occurredAt: string;
  readonly person: string | null;
  readonly action: "delete" | "replace" | "move" | "grants" | "revoke";
  readonly path: string;
  readonly detail: {
    readonly files: number | null;
    readonly directories: number | null;
    readonly previousSize: number | null;
    readonly size: number | null;
    readonly to: string | null;
    readonly groups: readonly {
      readonly name: string;
      readonly before: string | null;
      readonly after: string | null;
    }[];
  };
};

type Messages = (typeof filesSettingsMessages)["de-DE"];
type SizeMessages = (typeof filesMessages)["de-DE"];

/** Who made a change of the activity log: a person, or the system. */
export function activityPerson(
  entry: ActivityItem,
  messages: Messages,
): string {
  return entry.person ?? messages.activity.system;
}

/**
 * What a change of the activity log did: the counts of a deletion, the
 * sizes of a replacement, the target of a move, or the access of each
 * group before and after.
 */
export function activityDetail(
  entry: ActivityItem,
  messages: Messages,
  sizes: SizeMessages,
  format: Format,
): string {
  const found = entry.detail;
  switch (entry.action) {
    case "delete":
      return [
        found.files === null || found.files === 0
          ? null
          : messages.activity.files(found.files),
        found.directories === null || found.directories === 0
          ? null
          : messages.activity.directories(found.directories),
      ]
        .filter((part) => part !== null)
        .join(", ");
    case "replace":
      return found.previousSize === null || found.size === null
        ? ""
        : messages.activity.sizes(
            fileSize(found.previousSize, sizes, format),
            fileSize(found.size, sizes, format),
          );
    case "move":
      return found.to === null ? "" : messages.activity.to(found.to);
    case "grants":
    case "revoke":
      return found.groups
        .map((group) =>
          messages.activity.group(
            group.name === "" ? messages.activity.deletedGroup : group.name,
            level(group.before, messages),
            level(group.after, messages),
          ),
        )
        .join("; ");
  }
}

function level(value: string | null, messages: Messages): string {
  switch (value) {
    case null:
      return messages.activity.levels.none;
    case "read":
      return messages.activity.levels.read;
    case "write":
      return messages.activity.levels.write;
  }
  return value;
}
