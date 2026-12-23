import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { useFormat } from "../../../../core/i18n/public-api/format";
import type {
  KeywordSuggestion,
  ProblemCode,
} from "../../../../core/search-query/public-api/search-query";
import type { QueryMarkData } from "../../../../core/search-query/public-api/view-query";
import { MolSearchTrigger } from "../../../../design-system/molecules/search-trigger/mol-search-trigger.tsx";
import { OrgOmnibox } from "../../../../design-system/organisms/omnibox/org-omnibox.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import type {
  OmnisearchAnswer,
  OmnisearchKind,
} from "../../domain/public-api/omnisearch-facade";
import { omnisearchMessages } from "../messages/omnisearch-messages";
import { type OmniboxLinks, omniboxShown } from "./omnibox-content";

/**
 * A part of a query that cannot be understood (PRD 011, "Invalid
 * queries say how to fix them"): the part as typed, its keyword with
 * the colon, the value after it, the kinds the problem concerns, and
 * with a fix the replacement of the part and the whole query fixed.
 */
export type QueryProblem = {
  readonly code: ProblemCode;
  readonly part: string;
  readonly keyword: string;
  readonly value: string;
  readonly kinds: readonly OmnisearchKind[];
  readonly replacement?: string;
  readonly fixed?: string;
};

/**
 * What the omnibox shows: help for writing a query, a problem of the
 * query, a filter the server does not know for a kind, results on their
 * way, a failed search, or the results of text, which may still be those
 * of the previous query while new ones load.
 */
export type OmniboxContent =
  | { readonly kind: "hints" }
  | { readonly kind: "problem"; readonly problem: QueryProblem }
  | { readonly kind: "unknown-filter" }
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "results";
      readonly text: string;
      readonly answer: Extract<OmnisearchAnswer, { readonly kind: "found" }>;
      readonly isRefreshing: boolean;
    };

/**
 * The state of the global search: whether it is open, the query as
 * typed with its marks, what it shows, and the keywords its help offers.
 */
export type OmniboxViewState = {
  readonly isOpen: boolean;
  readonly query: string;
  readonly marks: readonly QueryMarkData[];
  readonly content: OmniboxContent;
  readonly keywords: readonly KeywordSuggestion[];
};

/**
 * The global search (PRD 011): a field-like button with its shortcut,
 * ⌘K or Strg+K, that opens the omnibox over the page. The omnibox shows
 * help while empty, the problem of a query it cannot understand with its
 * fix, and otherwise the best result and the best results of every kind,
 * each a link that links builds.
 */
export function OmniboxView(props: {
  state: OmniboxViewState;
  links: OmniboxLinks;
  onOpen: () => void;
  onOpenChange: (isOpen: boolean) => void;
  onQueryChange: (query: string) => void;
  onInsert: (piece: string) => void;
}): ReactElement {
  const messages = useMessages(omnisearchMessages);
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
          messages={{
            loading: messages.loading,
            failed: messages.failed,
            nothing: messages.nothing(props.state.query),
            cancel: messages.cancel,
          }}
          footer={messages.footer}
          {...omniboxShown(
            props.state.content,
            props.state.keywords,
            messages,
            day,
            props.links,
            props.onQueryChange,
          )}
        />
      }
      toast={null}
    />
  );
}
