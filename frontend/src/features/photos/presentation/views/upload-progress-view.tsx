import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ProgressCardState } from "../../../../design-system/atoms/progress-card/state/progress-card-state.ts";
import type { UploadListEntry } from "../../../../design-system/molecules/upload-list/mol-upload-list.tsx";
import { OrgBackgroundProgress } from "../../../../design-system/organisms/background-progress/org-background-progress.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { photosMessages } from "../messages/photos-messages";

/** Why a photo was not uploaded. */
export type UploadProblem =
  | "unreadable"
  | "unsupported"
  | "tooLarge"
  | "unavailable"
  | "unknownEvent"
  | "failed";

/** A photo on its way into the album of an event. */
export type PhotoUpload = {
  readonly id: string;
  readonly name: string;
  readonly eventId: string;
  readonly eventTitle: string;
  readonly status:
    | { readonly kind: "waiting" }
    | { readonly kind: "sending"; readonly fraction: number }
    | { readonly kind: "done" }
    | { readonly kind: "failed"; readonly problem: UploadProblem };
};

/**
 * What the progress of the uploads shows on every page: nothing without
 * uploads, else whether all still wait, they run, are done, or done with
 * failures;
 * how many are done, failed, and in all; the share sent; the event, or
 * how many events, with the album's address once one event is done; and
 * whether the panel with each photo is open.
 */
export type UploadProgressState =
  | { readonly kind: "none" }
  | {
      readonly kind: "shown";
      readonly phase: "waiting" | "running" | "done" | "failed";
      readonly done: number;
      readonly failed: number;
      readonly total: number;
      readonly fraction: number;
      readonly events:
        | {
            readonly kind: "one";
            readonly title: string;
            readonly albumHref: string;
          }
        | { readonly kind: "several"; readonly count: number };
      readonly uploads: readonly PhotoUpload[];
      readonly isOpen: boolean;
    };

type Messages = (typeof photosMessages)["de-DE"];

type Shown = Extract<UploadProgressState, { kind: "shown" }>;

/**
 * The uploads of photos as background work on every page: a card in the
 * corner, and a press on it opens the panel with each photo (PRD 013).
 * A finished upload without failures closes after 5 seconds.
 */
export function UploadProgressView(props: {
  state: UploadProgressState;
  onOpenChange: (isOpen: boolean) => void;
  onClose: () => void;
}): ReactElement {
  const messages = useMessages(photosMessages);
  const state = props.state;
  switch (state.kind) {
    case "none":
      return <TemplateEmbedded content={null} overlay={null} toast={null} />;
    case "shown":
      return (
        <TemplateEmbedded
          content={null}
          overlay={shown(state, props, messages)}
          toast={null}
        />
      );
  }
}

function shown(
  state: Shown,
  props: {
    onOpenChange: (isOpen: boolean) => void;
    onClose: () => void;
  },
  messages: Messages,
): ReactElement {
  const texts = messages.progress;
  return (
    <OrgBackgroundProgress
      state={cardState(state)}
      title={title(state, messages)}
      detail={detail(state, messages)}
      fraction={state.fraction}
      openLabel={texts.open}
      closeLabel={texts.close}
      isOpen={state.isOpen}
      onOpenChange={props.onOpenChange}
      onClose={props.onClose}
      closesAfterSeconds={5}
      panel={{
        title: panelTitle(state, messages),
        description: messages.progress.panelDescription(
          eventsText(state, messages),
          title(state, messages),
        ),
        listLabel: messages.uploads.list,
        entries: state.uploads.map((upload) => entry(upload, messages)),
        note: note(state, messages),
        link: albumLink(state, messages),
      }}
    />
  );
}

// Before the first photo is sent, the title says that all wait.
function cardState(state: Shown): ProgressCardState {
  switch (state.phase) {
    case "waiting":
      return "running";
    case "running":
    case "done":
    case "failed":
      return state.phase;
  }
}

function title(state: Shown, messages: Messages): string {
  const texts = messages.progress;
  switch (state.phase) {
    case "waiting":
      return texts.waiting(state.total);
    case "running":
      return texts.running(state.done, state.total);
    case "done":
      return texts.done(state.total);
    case "failed":
      return texts.doneOf(state.done, state.total);
  }
}

function detail(state: Shown, messages: Messages): string {
  switch (state.phase) {
    case "waiting":
    case "running":
    case "done":
      return messages.progress.inEvents(eventsText(state, messages));
    case "failed":
      return messages.progress.failed(state.failed);
  }
}

function eventsText(state: Shown, messages: Messages): string {
  const events = state.events;
  switch (events.kind) {
    case "one":
      return `„${events.title}“`;
    case "several":
      return messages.progress.events(events.count);
  }
}

function panelTitle(state: Shown, messages: Messages): string {
  const texts = messages.progress;
  switch (state.phase) {
    case "waiting":
    case "running":
      return texts.panelRunning;
    case "done":
      return texts.panelDone;
    case "failed":
      return texts.panelFailed;
  }
}

function note(state: Shown, messages: Messages): string {
  const texts = messages.progress;
  switch (state.phase) {
    case "waiting":
    case "running":
      return texts.noteRunning;
    case "done":
      return texts.noteDone;
    case "failed":
      return texts.noteFailed;
  }
}

// Once the photos of one event are done, the panel leads to its album.
function albumLink(
  state: Shown,
  messages: Messages,
): { label: string; href: string } | undefined {
  const events = state.events;
  switch (state.phase) {
    case "waiting":
    case "running":
      return undefined;
    case "done":
    case "failed":
      switch (events.kind) {
        case "one":
          return { label: messages.progress.album, href: events.albumHref };
        case "several":
          return undefined;
      }
  }
}

function entry(upload: PhotoUpload, messages: Messages): UploadListEntry {
  const status = upload.status;
  switch (status.kind) {
    case "waiting":
      return {
        id: upload.id,
        name: upload.name,
        status: { kind: "waiting", text: messages.uploads.waiting },
      };
    case "sending":
      return {
        id: upload.id,
        name: upload.name,
        status: { kind: "sending", fraction: status.fraction },
      };
    case "done":
      return {
        id: upload.id,
        name: upload.name,
        status: { kind: "done", text: messages.uploads.done },
      };
    case "failed":
      return {
        id: upload.id,
        name: upload.name,
        status: { kind: "failed", text: messages.uploads[status.problem] },
      };
  }
}
