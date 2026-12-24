import type { ReactElement, ReactNode } from "react";
import { CheckboxField, CheckboxGroup } from "react-aria-components";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../atoms/badge/roles/badge-tone-role.ts";
import { AtomCheckbox } from "../../atoms/checkbox/atom-checkbox.tsx";
import { AtomImage } from "../../atoms/image/atom-image.tsx";
import { AtomSkeleton } from "../../atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import {
  badge,
  grid,
  group,
  select,
  tile,
  tiles,
} from "./org-image-grid.css.ts";

/**
 * One picture of a grid: its thumbnail, the label of the button that
 * opens it, such as "IMG_2041.jpg groß ansehen", an optional badge on it,
 * such as its Sichtbarkeit, and, where it may be selected, the label of
 * its checkbox.
 */
export type ImageGridImage = {
  readonly id: string;
  readonly src: string;
  readonly openLabel: string;
  readonly badge?: {
    readonly label: string;
    readonly glyph: IconGlyph;
    readonly tone: BadgeToneRole;
  };
  readonly selectLabel?: string;
};

/**
 * The pictures under one heading, with their count. Without a title, the
 * group has none, for a grid that is not grouped.
 */
export type ImageGridGroup = {
  readonly id: string;
  readonly title?: string;
  readonly images: readonly ImageGridImage[];
};

const placeholders = [0, 1, 2, 3, 4, 5] as const;

/**
 * Pictures as square tiles in as many columns as fit, in groups in the
 * order given, or emptyText when no group has any. Pressing a tile calls
 * onOpen. With selection, every picture with a selectLabel has a
 * checkbox; the selected ones are framed. With loadingLabel, placeholder
 * tiles stand in for the pictures and read the label to assistive
 * technology.
 */
export function OrgImageGrid(props: {
  label: string;
  groups: readonly ImageGridGroup[];
  emptyText: string;
  onOpen: (id: string) => void;
  selection?: {
    readonly selectedIds: readonly string[];
    readonly onChange: (ids: readonly string[]) => void;
  };
  loadingLabel?: string;
}): ReactElement {
  if (props.loadingLabel !== undefined) {
    return (
      <ul className={tiles} aria-label={props.label} aria-busy="true">
        {placeholders.map((index) => (
          <li key={index} className={tile}>
            <AtomSkeleton
              shape="block"
              label={index === 0 ? props.loadingLabel : undefined}
            />
          </li>
        ))}
      </ul>
    );
  }
  const shown = props.groups.filter((entry) => entry.images.length > 0);
  if (shown.length === 0) {
    return <AtomText text={props.emptyText} font="body" color="muted" />;
  }
  const content = (
    <div className={grid}>
      {shown.map((entry) => (
        <Group
          key={entry.id}
          group={entry}
          label={props.label}
          onOpen={props.onOpen}
          isSelectable={props.selection !== undefined}
        />
      ))}
    </div>
  );
  const selection = props.selection;
  return selection === undefined ? (
    content
  ) : (
    <CheckboxGroup
      aria-label={props.label}
      value={[...selection.selectedIds]}
      onChange={selection.onChange}
    >
      {content}
    </CheckboxGroup>
  );
}

function Group(props: {
  group: ImageGridGroup;
  label: string;
  onOpen: (id: string) => void;
  isSelectable: boolean;
}): ReactElement {
  const title = props.group.title;
  return (
    <div className={group}>
      {title !== undefined && (
        <AtomText
          text={`${title} (${props.group.images.length})`}
          font="title"
          element="h2"
        />
      )}
      <ul className={tiles} aria-label={title ?? props.label}>
        {props.group.images.map((image) => (
          <li key={image.id} className={tile}>
            <AtomImage
              src={image.src}
              alt={image.openLabel}
              onPress={() => props.onOpen(image.id)}
            />
            {image.badge !== undefined && (
              <div className={badge}>
                <AtomBadge
                  label={image.badge.label}
                  glyph={image.badge.glyph}
                  tone={image.badge.tone}
                />
              </div>
            )}
            {props.isSelectable && image.selectLabel !== undefined && (
              <SelectBox id={image.id} label={image.selectLabel} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SelectBox(props: { id: string; label: string }): ReactNode {
  return (
    <div className={select}>
      <CheckboxField value={props.id}>
        <AtomCheckbox label={props.label} isLabelHidden />
      </CheckboxField>
    </div>
  );
}
