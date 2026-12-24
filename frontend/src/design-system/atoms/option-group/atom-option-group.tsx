import { type ReactElement, type ReactNode, useId } from "react";
import { useNumberFormatter } from "react-aria";
import {
  count as countText,
  group,
  header,
  title,
} from "./atom-option-group.css.ts";

/**
 * A titled group of options in a list of results, such as all results of
 * one kind. count, such as the number of all results the group stands
 * for, follows the title muted, formatted for the locale. The group is
 * named by both for assistive technology. children are the options.
 */
export function AtomOptionGroup(props: {
  title: string;
  count?: number;
  children: ReactNode;
}): ReactElement {
  const id = useId();
  const format = useNumberFormatter();
  return (
    // biome-ignore lint/a11y/useSemanticElements: a listbox holds options and groups of them; a fieldset groups form fields and is no group of options.
    <section className={group} role="group" aria-labelledby={id}>
      <div className={header} id={id}>
        <span className={title}>{props.title}</span>
        {props.count !== undefined && (
          <>
            {" "}
            <span className={countText}>{format.format(props.count)}</span>
          </>
        )}
      </div>
      {props.children}
    </section>
  );
}
