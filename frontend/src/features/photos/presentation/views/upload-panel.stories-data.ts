import type { UploadPanelProps } from "./upload-panel-view";

/**
 * The upload panel, closed, as the pages that open it pass it on, with
 * spy as every handler, such as storybook's fn.
 */
export function closedPanel(spy: () => () => void): UploadPanelProps {
  return {
    state: { kind: "closed" },
    onQueryChange: spy(),
    onSemesterChange: spy(),
    onSemesterUnset: spy(),
    onPhotosChange: spy(),
    onPhotosUnset: spy(),
    onFilterReset: spy(),
    onSelect: spy(),
    onChoose: spy(),
    onChooseCancel: spy(),
    onFiles: spy(),
    onRemoveFile: spy(),
    onClearFiles: spy(),
    onSubmit: spy(),
    onClose: spy(),
  };
}

/** The semesters of the photo stories, newest first. */
export const STORY_SEMESTERS = [
  { id: "ws26", name: "WS 2026/27", startsOn: "2026-10-01" },
  { id: "ss26", name: "SS 2026", startsOn: "2026-04-01" },
  { id: "ws25", name: "WS 2025/26", startsOn: "2025-10-01" },
];
