import type { ReactElement } from "react";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";

/** What is wrong with a group of controls as a whole. */
export function FieldNotices(props: {
  texts: readonly string[];
}): ReactElement {
  return (
    <>
      {props.texts.map((text) => (
        <MolNotice key={text} tone="danger" text={text} />
      ))}
    </>
  );
}
