import { createContext, useContext } from "react";

/**
 * Where the frame of the app shows a record panel beside the page: the
 * element it is drawn into. One panel owns it at a time, the one opened
 * last; claim returns a release, and only the owner may expand, which
 * lets the panel take the page's place. Without a frame, such as in a
 * story, there is none, and a record panel lies over the page.
 */
export type RecordPanelHost = {
  readonly element: HTMLElement | null;
  readonly owner: string | null;
  readonly claim: (id: string) => () => void;
  readonly setExpanded: (id: string, isExpanded: boolean) => void;
};

export const RecordPanelHostContext = createContext<RecordPanelHost | null>(
  null,
);

/**
 * The record panel host of the frame around, or null without one.
 */
export function useRecordPanelHost(): RecordPanelHost | null {
  return useContext(RecordPanelHostContext);
}
