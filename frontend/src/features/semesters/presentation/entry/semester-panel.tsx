import type { ReactElement } from "react";
import { useSemesterRecordViewModel } from "../view-models/use-semester-record-view-model";
import { SemesterRecordView } from "../views/semester-record-view";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * The record panel of a semester, the same wherever it opens; closed
 * while semesterId is undefined. Keep it mounted so it closes smoothly.
 * onOpenPage opens the page of the semester, the record at full size.
 */
export function SemesterPanel(props: {
  semesterId: string | undefined;
  onClose: () => void;
  onOpenPage: (semesterId: string) => void;
}): ReactElement {
  const record = useSemesterRecordViewModel(
    useSemestersFacade(),
    props.semesterId,
    props.onClose,
  );
  const semesterId = props.semesterId;
  return (
    <SemesterRecordView
      {...record}
      onOpenPage={() => {
        if (semesterId !== undefined) {
          props.onOpenPage(semesterId);
        }
      }}
    />
  );
}
