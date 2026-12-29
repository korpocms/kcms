import { useEffect, useRef, useState } from "react";
import { defineRead, latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type { PhotosFacade } from "../../domain/public-api/photos-facade";
import type {
  UploadPanelProps,
  UploadPanelState,
} from "../views/upload-panel-view";
import { eventsFor, todayOf } from "./event-search";
import type { UploadTarget } from "./photo-uploads";
import { PHOTOS_QUERY_KEY } from "./photos-query-key";

const choicesRead = (facade: PhotosFacade) =>
  defineRead({
    key: [...PHOTOS_QUERY_KEY, "choices"],
    run: (signal) => facade.eventChoices(signal),
  });

/**
 * The semesters the photos filter by, newest first, each with the day it
 * starts, YYYY-MM-DD, and the ID of the semester a day belongs to.
 */
export type PhotosSemesters = {
  readonly list: readonly {
    readonly id: string;
    readonly name: string;
    readonly startsOn: string;
  }[];
  readonly semesterOf: (day: string) => string | undefined;
};

/**
 * What the upload panel opens with, from where it was opened: the search,
 * the chosen semesters, null for all, whether events with photos, yes,
 * or without, no, are chosen, null for both, and the event to choose,
 * such as the album's own.
 */
export type UploadPanelPrefill = {
  readonly query: string;
  readonly semesterIds: readonly string[] | null;
  readonly photos?: readonly PhotosAnswer[] | null;
  readonly eventId: string | null;
};

/** Events with photos, yes, or without, no. */
export type PhotosAnswer = "yes" | "no";

const ANSWERS: readonly PhotosAnswer[] = ["yes", "no"];

/** The image types the upload takes, as the picker offers them. */
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * A photo chosen in the panel, with the address of its preview in the
 * browser, which is released once the photo leaves the panel.
 */
type PickedFile = {
  readonly id: string;
  readonly file: File;
  readonly url: string;
};

function isAnswer(id: string): id is PhotosAnswer {
  return id === "yes" || id === "no";
}

function release(files: readonly PickedFile[]): void {
  for (const picked of files) {
    URL.revokeObjectURL(picked.url);
  }
}

type Panel = Omit<UploadPanelPrefill, "photos"> & {
  readonly photos: readonly PhotosAnswer[] | null;
  readonly files: readonly PickedFile[];
  readonly isChoosing: boolean;
  readonly choosesOnOpen: boolean;
};

/**
 * The upload panel, the same from every page that opens it (PRD 013):
 * open fills it from where it was opened, and without an event the
 * choice of the event opens on top of it; "Hochladen" calls onUpload with
 * the event, with its title, and the photos and closes it.
 */
export function useUploadPanel(
  facade: PhotosFacade,
  semesters: PhotosSemesters | undefined,
  onUpload: (target: UploadTarget, files: readonly File[]) => void,
): {
  readonly props: UploadPanelProps;
  readonly open: (prefill: UploadPanelPrefill) => void;
} {
  const [panel, setPanel] = useState<Panel | null>(null);
  const picked = useRef(0);
  // The previews of a panel still open when the page goes away.
  const shown = useRef<readonly PickedFile[]>([]);
  shown.current = panel?.files ?? [];
  useEffect(() => () => release(shown.current), []);
  // Without an event the choice opens too, but one render after the
  // panel: opened together, the panel would lie on top of it and the two
  // would take the focus from each other.
  const choosesOnOpen = panel?.choosesOnOpen === true;
  useEffect(() => {
    if (choosesOnOpen) {
      setPanel((current) =>
        current === null
          ? null
          : { ...current, choosesOnOpen: false, isChoosing: true },
      );
    }
  }, [choosesOnOpen]);
  const close = () => {
    release(panel?.files ?? []);
    setPanel(null);
  };
  const choices = useRead(panel === null ? null : choicesRead(facade));
  const update = (change: Partial<Panel>) =>
    setPanel((current) =>
      current === null ? null : { ...current, ...change },
    );

  const state = ((): UploadPanelState => {
    if (panel === null) {
      return { kind: "closed" };
    }
    const open = {
      kind: "open" as const,
      query: panel.query,
      semester:
        semesters === undefined
          ? { kind: "unknown" as const }
          : {
              kind: "known" as const,
              selectedIds:
                panel.semesterIds ?? semesters.list.map((entry) => entry.id),
              isSet: panel.semesterIds !== null,
              semesters: semesters.list,
            },
      photos: {
        selectedIds: panel.photos ?? ANSWERS,
        isSet: panel.photos !== null,
      },
      selectedId: panel.eventId ?? undefined,
      isChoosing: panel.isChoosing,
      fileCount: panel.files.length,
      previews: panel.files.map(({ id, file, url }) => ({
        id,
        src: url,
        name: file.name,
      })),
      isReady: false,
    };
    if (choices.kind === "idle" || choices.kind === "loading") {
      return {
        ...open,
        selected:
          panel.eventId === null ? { kind: "none" } : { kind: "loading" },
        choices: { kind: "loading" },
      };
    }
    if (choices.kind === "failed") {
      return {
        ...open,
        selected: { kind: "none" },
        choices: { kind: "failed" },
      };
    }
    const chosenEvent = choices.data.find(
      (event) => event.eventId === panel.eventId,
    );
    const chosen = panel.semesterIds;
    const photos = panel.photos;
    const today = todayOf(new Date());
    const inSemester = (day: string) =>
      semesters === undefined ||
      chosen === null ||
      chosen.includes(semesters.semesterOf(day) ?? "");
    // An event that has not begun takes no photos yet.
    const photosPass = (event: { firstDay: string; photoCount: number }) =>
      photos === null ||
      (event.photoCount > 0
        ? photos.includes("yes")
        : photos.includes("no") && event.firstDay <= today);
    const offered = eventsFor(
      choices.data,
      panel.query,
      today,
      (semesters === undefined || chosen === null) && photos === null
        ? undefined
        : (event) => inSemester(event.firstDay) && photosPass(event),
    );
    // The chosen event stays in the list, also where the filters would
    // leave it out, such as an album's event from long ago.
    const selected = choices.data.find(
      (event) =>
        event.eventId === panel.eventId &&
        !offered.events.some((shown) => shown.eventId === event.eventId),
    );
    return {
      ...open,
      selected:
        chosenEvent === undefined
          ? { kind: "none" }
          : { kind: "chosen", event: chosenEvent },
      // Only an event the user may upload to can be chosen.
      isReady: panel.files.length > 0 && chosenEvent !== undefined,
      choices: {
        kind: "loaded",
        isSuggestion: offered.isSuggestion,
        events:
          selected === undefined
            ? offered.events
            : [selected, ...offered.events],
      },
    };
  })();

  return {
    open: (prefill) =>
      setPanel({
        ...prefill,
        photos: prefill.photos ?? null,
        files: [],
        isChoosing: false,
        choosesOnOpen: prefill.eventId === null,
      }),
    props: {
      state,
      onQueryChange: (query) => update({ query }),
      // Every semester chosen on purpose stays a choice, shown as Alle.
      onSemesterChange: (semesterIds) => update({ semesterIds }),
      onSemesterUnset: () => update({ semesterIds: null }),
      onPhotosChange: (ids) => update({ photos: ids.filter(isAnswer) }),
      onPhotosUnset: () => update({ photos: null }),
      onFilterReset: () => update({ semesterIds: null, photos: null }),
      onSelect: (eventId) => update({ eventId, isChoosing: false }),
      onChoose: () => update({ isChoosing: true }),
      onChooseCancel: () => update({ isChoosing: false }),
      onFiles: (files) => {
        // Dropped files skip the picker's filter.
        const images = files
          .filter((file) => IMAGE_TYPES.includes(file.type))
          .map((file): PickedFile => {
            picked.current += 1;
            return {
              id: `picked-${picked.current}`,
              file,
              url: URL.createObjectURL(file),
            };
          });
        setPanel((current) =>
          current === null
            ? null
            : { ...current, files: [...current.files, ...images] },
        );
      },
      onRemoveFile: (id) => {
        release(panel?.files.filter((entry) => entry.id === id) ?? []);
        setPanel((current) =>
          current === null
            ? null
            : {
                ...current,
                files: current.files.filter((entry) => entry.id !== id),
              },
        );
      },
      onClearFiles: () => {
        release(panel?.files ?? []);
        update({ files: [] });
      },
      onSubmit: () => {
        if (
          panel === null ||
          panel.eventId === null ||
          panel.files.length === 0
        ) {
          return;
        }
        const eventId = panel.eventId;
        onUpload(
          {
            id: eventId,
            title:
              latestData(choices)?.find((event) => event.eventId === eventId)
                ?.title ?? "",
          },
          panel.files.map((entry) => entry.file),
        );
        close();
      },
      onClose: close,
    },
  };
}
