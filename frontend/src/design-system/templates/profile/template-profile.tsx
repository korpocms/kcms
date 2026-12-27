import type { ReactElement, ReactNode } from "react";
import { back, page, sections } from "./template-profile.css.ts";
import { AtomBackButton } from "../../atoms/back-button/atom-back-button.tsx";

/**
 * A page about one person or one thing, such as a semester: the back
 * button to the page it was opened from, a header with the name, then the
 * sections about it, one below the other, each placed by the feature it
 * belongs to with its own edit button.
 */
export function TemplateProfile(props: {
  back?: { readonly label: string; readonly onPress: () => void };
  header: ReactNode;
  sections: ReactNode;
}): ReactElement {
  return (
    <div className={page}>
      {props.back !== undefined && (
        <div className={back}>
          <AtomBackButton
            label={props.back.label}
            onPress={props.back.onPress}
          />
        </div>
      )}
      {props.header}
      <div className={sections}>{props.sections}</div>
    </div>
  );
}
