import { glyphs } from "../../design-system/icons/glyphs.ts";
import type { TaskListItem } from "../../design-system/organisms/task-list/org-task-list.tsx";
import type { BierfamilieTaskView } from "../../features/bierfamilie/presentation/entry/use-bierfamilie-tasks";
import type {
  ConfirmTask,
  MemberProfileTask,
} from "../../features/members/presentation/entry/use-profile-tasks";
import type { UpdatesAttention } from "../../features/packages/presentation/entry/use-updates-attention";
import type { SemesterTasks } from "../../features/semesters/presentation/entry/use-semester-tasks";
import type { appMessages } from "./messages/app-messages";

const OWN_PROFILE = "/app/profile";

const UPDATE_GLYPHS = {
  available: glyphs.download,
  failed: glyphs.alertCircle,
} as const satisfies Record<UpdatesAttention["kind"], TaskListItem["glyph"]>;

type Messages = (typeof appMessages)["de-DE"]["home"];

/**
 * What the start page knows is left to do, each source with only what
 * the user may act on: the server counts or refuses the rest. requests
 * and missingPhotos are 0 for users who may not act on them, and update
 * is undefined for them and while none needs an administrator.
 */
export type TaskSources = {
  readonly requests: number;
  readonly semesters: SemesterTasks;
  readonly missingPhotos: number;
  readonly update: UpdatesAttention | undefined;
  readonly profile: readonly MemberProfileTask[];
  readonly bierfamilie: readonly BierfamilieTaskView[];
};

/**
 * The rows of "Zu erledigen": only what is still to do, never a row
 * with nothing left, such as 0 open requests. Each row's name for
 * assistive technology includes its count or detail, so rows with the
 * same label stay apart.
 */
export function taskItemsOf(
  sources: TaskSources,
  actions: {
    readonly openUploadForMissing: () => void;
    readonly confirm: (task: ConfirmTask) => void;
    /** The address that opens the record of a semester. */
    readonly semesterHref: (semesterId: string) => string;
  },
  messages: Messages,
  formatNumber: (value: number) => string,
): readonly TaskListItem[] {
  const { undischarged } = sources.semesters;
  const groups: readonly (readonly TaskListItem[])[] = [
    sources.requests > 0
      ? [
          {
            id: "requests",
            glyph: glyphs.userPlus,
            label: messages.requests,
            accessibleLabel: messages.requestCount(
              formatNumber(sources.requests),
            ),
            count: sources.requests,
            action: { href: "/app/manage/registrations" },
          },
        ]
      : [],
    sources.semesters.withoutChargen.map((semester) => ({
      id: `chargen-${semester.id}`,
      glyph: glyphs.briefcase,
      label: messages.enterChargen,
      accessibleLabel: messages.taskWithDetail(
        messages.enterChargen,
        semester.displayName,
      ),
      detail: semester.displayName,
      action: { href: actions.semesterHref(semester.id) },
    })),
    undischarged === undefined || undischarged.count === 0
      ? []
      : [
          {
            id: "discharge",
            glyph: glyphs.shieldCheck,
            label: messages.discharge,
            accessibleLabel: messages.dischargeCount(
              formatNumber(undischarged.count),
            ),
            count: undischarged.count,
            detail: undischarged.semester.displayName,
            action: { href: actions.semesterHref(undischarged.semester.id) },
          },
        ],
    sources.missingPhotos > 0
      ? [
          {
            id: "photos",
            glyph: glyphs.images,
            label: messages.eventsWithoutPhotos,
            accessibleLabel: messages.photosCount(
              formatNumber(sources.missingPhotos),
            ),
            count: sources.missingPhotos,
            action: { onPress: actions.openUploadForMissing },
          },
        ]
      : [],
    sources.update === undefined ? [] : [updateTask(sources.update, messages)],
    sources.profile.map((task) => profileTask(task, actions.confirm, messages)),
    sources.bierfamilie.map((task) =>
      missing(task.kind, glyphs.people, messages.leibburschMissing),
    ),
  ];
  return groups.flat();
}

/** An update to install, or one that failed; the page says what to do. */
function updateTask(
  update: UpdatesAttention,
  messages: Messages,
): TaskListItem {
  const label = messages.updateTask[update.kind];
  return {
    id: "update",
    glyph: UPDATE_GLYPHS[update.kind],
    label,
    accessibleLabel: messages.taskWithDetail(label, update.version),
    detail: update.version,
    action: { href: "/app/system/updates" },
  };
}

/**
 * A task of the own profile: what it lacks leads to the profile, an
 * address or the e-mail address to confirm is confirmed right here.
 */
function profileTask(
  task: MemberProfileTask,
  confirm: (task: ConfirmTask) => void,
  messages: Messages,
): TaskListItem {
  switch (task.kind) {
    case "address-missing":
      return missing(task.kind, glyphs.mapPin, messages.addressMissing);
    case "photo-missing":
      return missing(task.kind, glyphs.camera, messages.photoMissing);
    case "contact-missing":
      return missing(task.kind, glyphs.phone, messages.contactMissing);
    case "confirm-address": {
      // The address itself shows, so nobody confirms one they have not seen.
      const detail =
        task.addressLabel === ""
          ? task.addressText
          : messages.addressWithLabel(task.addressText, task.addressLabel);
      return {
        id: `${task.kind}-${task.addressIndex}`,
        glyph: glyphs.mapPinHouse,
        label: messages.confirmAddress,
        accessibleLabel: messages.taskWithDetail(
          messages.confirmAddress,
          detail,
        ),
        detail,
        action: confirmOrChange(task, confirm, messages),
      };
    }
    case "confirm-email":
      return {
        id: task.kind,
        glyph: glyphs.mailCheck,
        label: messages.confirmEmail,
        accessibleLabel: messages.taskWithDetail(
          messages.confirmEmail,
          task.email,
        ),
        detail: task.email,
        action: confirmOrChange(task, confirm, messages),
      };
  }
}

// Wrong data is changed in the profile, where it counts as confirmed.
function confirmOrChange(
  task: ConfirmTask,
  confirm: (task: ConfirmTask) => void,
  messages: Messages,
): TaskListItem["action"] {
  return {
    label: messages.confirm,
    onPress: () => confirm(task),
    alternative: { label: messages.change, href: OWN_PROFILE },
  };
}

// ponytail: leads to the own profile, not into the section's editing;
// a deep link needs the profile page to open a section from its address.
function missing(
  id: string,
  glyph: TaskListItem["glyph"],
  label: string,
): TaskListItem {
  return {
    id,
    glyph,
    label,
    accessibleLabel: label,
    action: { href: OWN_PROFILE },
  };
}
