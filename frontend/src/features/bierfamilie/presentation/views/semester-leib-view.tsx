import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import {
  OrgPersonGrid,
  type PersonGridGroup,
} from "../../../../design-system/organisms/person-grid/org-person-grid.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { bierfamilieMessages } from "../messages/bierfamilie-messages";

/**
 * The Leib relations that began in a semester, oldest first: the
 * Leibfux, the Leibbursch, and the day, YYYY-MM-DD, it began.
 */
export type SemesterLeibState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "loaded";
      readonly links: readonly {
        readonly leibfuxId: string;
        readonly leibfuxName: string;
        readonly leibburschName: string;
        readonly since: string;
      }[];
    };

type Messages = (typeof bierfamilieMessages)["de-DE"];

type Props = {
  state: SemesterLeibState;
  /** The address of a member's profile page, which app owns. */
  profileHref: (memberId: string) => string;
};

/**
 * The new Leibfüchse of a semester with their Leibbursch, on the
 * semester's page.
 */
export function SemesterLeibView(props: Props): ReactElement {
  const messages = useMessages(bierfamilieMessages);
  const format = useFormat();
  return (
    <TemplateEmbedded
      content={content(props, messages, format)}
      overlay={null}
      toast={null}
    />
  );
}

function content(props: Props, messages: Messages, format: Format): ReactNode {
  const state = props.state;
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.semester.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.semester.loadFailed} />;
    case "loaded":
      return (
        <OrgDataSection
          title={messages.semester.title}
          rows={[]}
          content={
            <OrgPersonGrid
              label={messages.semester.title}
              emptyText={messages.semester.empty}
              layout="list"
              groups={[leibGroup(state, props, messages, format)]}
            />
          }
        />
      );
  }
}

type Loaded = Extract<SemesterLeibState, { kind: "loaded" }>;

function leibGroup(
  state: Loaded,
  props: Props,
  messages: Messages,
  format: Format,
): PersonGridGroup {
  return {
    id: "leib",
    people: state.links.map((link) => ({
      id: link.leibfuxId,
      name: link.leibfuxName,
      href: props.profileHref(link.leibfuxId),
      detail: messages.semester.relation(
        link.leibburschName,
        format.date(new Date(`${link.since}T00:00`), "long"),
      ),
    })),
  };
}
