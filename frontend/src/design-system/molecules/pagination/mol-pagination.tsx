import type { ReactElement } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { pagination } from "./mol-pagination.css.ts";

/**
 * Moves through the pages of a list, one page back or forward, next to a
 * summary such as which page is shown of how many. Pages count from 1. The
 * button that would leave the pages is disabled. The group is named by its
 * label for assistive technology.
 */
export function MolPagination(props: {
  label: string;
  summary: string;
  page: number;
  pageCount: number;
  previousLabel: string;
  nextLabel: string;
  onPageChange: (page: number) => void;
}): ReactElement {
  return (
    // A named group, not a navigation landmark: it pages through one list
    // and does not lead elsewhere, and a screen may page several lists.
    <fieldset className={pagination} aria-label={props.label}>
      <AtomText text={props.summary} font="body-small" color="muted" />
      <AtomButton
        label={props.previousLabel}
        appearance="secondary"
        state={props.page <= 1 ? "disabled" : "enabled"}
        onPress={() => props.onPageChange(props.page - 1)}
      />
      <AtomButton
        label={props.nextLabel}
        appearance="secondary"
        state={props.page >= props.pageCount ? "disabled" : "enabled"}
        onPress={() => props.onPageChange(props.page + 1)}
      />
    </fieldset>
  );
}
