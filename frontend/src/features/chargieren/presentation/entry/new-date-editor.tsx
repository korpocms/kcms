import type { ReactElement } from "react";
import { useDateEditor } from "../view-models/use-date-editor";
import { DateEditorView } from "../views/date-editor-view";
import { useChargierenFacade } from "./chargieren-facade-context";

/**
 * The side panel that enters a new Chargiertermin, open while it is
 * rendered, for a page that offers it to those who manage Chargiertermine.
 * Day and time are entered in timeZone, that of the installation.
 * day, YYYY-MM-DD, is filled in from the start, such as one chosen in a
 * calendar. onCreated receives the slug of the new page.
 */
export function NewDateEditor(props: {
  timeZone: string;
  day?: string;
  onCreated: (slug: string) => void;
  onClose: () => void;
}): ReactElement {
  const editor = useDateEditor(useChargierenFacade(), {
    initial: "create",
    day: props.day,
    timeZone: props.timeZone,
    onSaved: (date) => props.onCreated(date.slug),
    onClose: props.onClose,
  });
  return (
    <DateEditorView
      state={editor.state}
      onFormChange={editor.onFormChange}
      onSubmit={editor.onSubmit}
      onClose={editor.onClose}
    />
  );
}
