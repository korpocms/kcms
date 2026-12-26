import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { PhotosFacade } from "../../domain/public-api/photos-facade";
import type {
  UploadPanelProps,
  UploadPanelState,
} from "../views/upload-panel-view";
import { eventsFor, todayOf } from "./event-search";
import type { UploadTarget } from "./photo-uploads";
import { PHOTOS_QUERY_KEY } from "./photos-query-key";

/**
 * The semesters the photos filter by, newest first, and the ID of the
 * semester a day, YYYY-MM-DD, belongs to.
 */
export type PhotosSemesters = {
  readonly list: readonly { readonly id: string; readonly name: string }[];
  readonly semesterOf: (day: string) => string | undefined;
};

/**
 * What the upload panel opens with, from where it was opened: the search,
 * the chosen semesters, null for all, and the event to choose, such as
 * the album's own.
 */
export type UploadPanelPrefill = {
  readonly query: string;
  readonly semesterIds: readonly string[] | null;
  readonly eventId: string | null;
};

/** The image types the upload takes, as the picker offers them. */
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

type Panel = UploadPanelPrefill & { readonly files: readonly File[] };

/**
 * The upload panel, the same from every page that opens it (PRD 013):
 * open fills it from where it was opened; "Hochladen" calls onUpload with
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
  const choices = useQuery({
    queryKey: [...PHOTOS_QUERY_KEY, "choices"],
    queryFn: () => facade.eventChoices(),
    enabled: panel !== null,
  });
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
              semesters: semesters.list,
            },
      selectedId: panel.eventId,
      fileCount: panel.files.length,
      isReady: false,
    };
    if (choices.isPending) {
      return { ...open, choices: { kind: "loading" } };
    }
    if (choices.isError) {
      return { ...open, choices: { kind: "failed" } };
    }
    const chosen = panel.semesterIds;
    const offered = eventsFor(
      choices.data,
      panel.query,
      todayOf(new Date()),
      semesters === undefined || chosen === null
        ? undefined
        : (day: string) => chosen.includes(semesters.semesterOf(day) ?? ""),
    );
    // The chosen event stays in the list, also where the filters would
    // leave it out, such as an album's event from long ago.
    const selected = choices.data.find(
      (event) =>
        event.eventId === panel.eventId &&
        !offered.events.some((shown) => shown.eventId === event.eventId),
    );
    const events =
      selected === undefined ? offered.events : [selected, ...offered.events];
    return {
      ...open,
      // Only an event the panel shows can be uploaded to.
      isReady:
        panel.files.length > 0 &&
        events.some((event) => event.eventId === panel.eventId),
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
    open: (prefill) => setPanel({ ...prefill, files: [] }),
    props: {
      state,
      onQueryChange: (query) => update({ query }),
      onSemesterChange: (semesterIds) =>
        update({
          semesterIds:
            semesterIds.length === (semesters?.list.length ?? 0)
              ? null
              : semesterIds,
        }),
      onSelect: (eventId) => update({ eventId }),
      onFiles: (files) => {
        // Dropped files skip the picker's filter.
        const images = files.filter((file) => IMAGE_TYPES.includes(file.type));
        setPanel((current) =>
          current === null
            ? null
            : { ...current, files: [...current.files, ...images] },
        );
      },
      onClearFiles: () => update({ files: [] }),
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
              choices.data?.find((event) => event.eventId === eventId)?.title ??
              "",
          },
          panel.files,
        );
        setPanel(null);
      },
      onClose: () => setPanel(null),
    },
  };
}
