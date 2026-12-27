import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { searchLabels } from "../../../../core/i18n/public-api/search-labels";
import { useFormat } from "../../../../core/i18n/public-api/format";
import { MolSearchTrigger } from "../../../../design-system/molecules/search-trigger/mol-search-trigger.tsx";
import { OrgOmnibox } from "../../../../design-system/organisms/omnibox/org-omnibox.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { omnisearchMessages } from "../messages/omnisearch-messages";
import { omniboxShown } from "./omnibox-content";
import type { OmniboxViewState } from "./omnibox-state";

/**
 * The global search (PRD 011): a field-like button with its shortcut,
 * ⌘K or Strg+K, that opens the omnibox over the page. The omnibox shows
 * help while empty, the problem of a query it cannot understand with its
 * fix, and otherwise the best result and the best results of every kind.
 */
export function OmniboxView(props: {
  state: OmniboxViewState;
  onOpen: () => void;
  onOpenChange: (isOpen: boolean) => void;
  onQueryChange: (query: string) => void;
  onInsert: (piece: string) => void;
}): ReactElement {
  const messages = useMessages(omnisearchMessages);
  const search = useMessages(searchLabels);
  const format = useFormat();
  const day = (value: string): string =>
    format.date(new Date(`${value}T00:00`), "short");
  return (
    <TemplateEmbedded
      content={
        <MolSearchTrigger
          label={messages.trigger}
          shortcutLabel={messages.shortcut}
          onPress={props.onOpen}
        />
      }
      overlay={
        <OrgOmnibox
          label={messages.label}
          placeholder={messages.placeholder}
          isOpen={props.state.isOpen}
          onOpenChange={props.onOpenChange}
          query={props.state.query}
          onQueryChange={props.onQueryChange}
          onInsert={props.onInsert}
          marks={props.state.marks}
          tags={props.state.tags}
          tagLabels={search.filter.tagLabels}
          messages={{
            loading: messages.loading,
            failed: messages.failed,
            nothing: messages.nothing(props.state.query),
            cancel: messages.cancel,
          }}
          footer={messages.footer}
          {...omniboxShown(
            props.state.content,
            messages,
            day,
            format.number,
            props.onQueryChange,
          )}
        />
      }
      toast={null}
    />
  );
}
