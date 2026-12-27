import {
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  useRef,
  useState,
} from "react";
import { CheckboxField, CheckboxGroup } from "react-aria-components";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../atoms/badge/roles/badge-tone-role.ts";
import { AtomCheckbox } from "../../atoms/checkbox/atom-checkbox.tsx";
import { AtomImage } from "../../atoms/image/atom-image.tsx";
import { AtomSkeleton } from "../../atoms/skeleton/atom-skeleton.tsx";
import { useSectionLevel } from "../../atoms/panel/panel-context.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import {
  badge,
  grid,
  group,
  preview,
  select,
  tile,
  tiles,
} from "./org-image-grid.css.ts";

/**
 * One picture of a grid: its thumbnail, the label of the button that
 * opens it, such as "IMG_2041.jpg groß ansehen", badges on it in the
 * order given, such as its Sichtbarkeit, and, where it may be selected,
 * the label of its checkbox.
 */
export type ImageGridImage = {
  readonly id: string;
  readonly src: string;
  readonly openLabel: string;
  readonly badges?: readonly ImageGridBadge[];
  readonly selectLabel?: string;
};

/** A badge on a picture, such as "intern" with a lock. */
export type ImageGridBadge = {
  readonly label: string;
  readonly glyph: IconGlyph;
  readonly tone: BadgeToneRole;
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
 * onOpen. With selection, the grid is in selection mode: every picture
 * with a selectLabel has a checkbox, pressing it selects or deselects it
 * instead of opening it, and the selected ones are framed. currentId
 * marks the picture open beside the grid, such as in a record panel. With
 * loadingLabel, placeholder tiles stand in for the pictures and read the
 * label to assistive technology.
 *
 * The grid is one stop of the Tab key: the arrow keys, Home, and End move
 * between the pictures, and Enter or Space presses one. keyboardHint says
 * so to assistive technology.
 */
export function OrgImageGrid(props: {
  label: string;
  groups: readonly ImageGridGroup[];
  emptyText: string;
  onOpen: (id: string) => void;
  currentId?: string;
  selection?: {
    readonly selectedIds: readonly string[];
    readonly onChange: (ids: readonly string[]) => void;
  };
  loadingLabel?: string;
  keyboardHint?: string;
}): ReactElement {
  const container = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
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
  const images = shown.flatMap((entry) => entry.images);
  const ids = images.map((image) => image.id);
  const current =
    activeId !== null && ids.includes(activeId) ? activeId : ids[0];
  const selection = props.selection;
  const moveTo = (index: number) => {
    const id = ids[Math.max(0, Math.min(ids.length - 1, index))];
    if (id === undefined) {
      return;
    }
    setActiveId(id);
    container.current
      ?.querySelector<HTMLElement>(`[data-image="${CSS.escape(id)}"] button`)
      ?.focus();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const tile =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>("[data-image]")
        : null;
    const id = tile?.dataset.image;
    if (tile == null || id === undefined) {
      return;
    }
    const index = ids.indexOf(id);
    const moves: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      ArrowDown: index + columnsOf(tile),
      ArrowUp: index - columnsOf(tile),
      Home: 0,
      End: ids.length - 1,
    };
    const target = moves[event.key];
    if (target !== undefined) {
      event.preventDefault();
      moveTo(target);
    }
  };
  const content = (
    // The arrow keys move between the buttons of the tiles below.
    // biome-ignore lint/a11y/noStaticElementInteractions: handles keys of its buttons
    <div
      ref={container}
      className={grid}
      onKeyDownCapture={onKeyDown}
      onFocus={(event) => {
        const id =
          event.target instanceof Element
            ? event.target.closest<HTMLElement>("[data-image]")?.dataset.image
            : undefined;
        if (id !== undefined) {
          setActiveId(id);
        }
      }}
      aria-description={props.keyboardHint}
    >
      {shown.map((entry) => (
        <Group
          key={entry.id}
          group={entry}
          label={props.label}
          onOpen={props.onOpen}
          selection={selection}
          activeId={current}
          currentId={props.currentId}
        />
      ))}
    </div>
  );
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
  selection:
    | {
        readonly selectedIds: readonly string[];
        readonly onChange: (ids: readonly string[]) => void;
      }
    | undefined;
  activeId: string | undefined;
  currentId: string | undefined;
}): ReactElement {
  const level = useSectionLevel();
  const title = props.group.title;
  const selection = props.selection;
  return (
    <div className={group}>
      {title !== undefined && (
        <AtomText
          text={`${title} (${props.group.images.length})`}
          font="title"
          element={`h${level}` as const}
        />
      )}
      <ul className={tiles} aria-label={title ?? props.label}>
        {props.group.images.map((image) => (
          <li
            key={image.id}
            className={tile}
            data-image={image.id}
            aria-current={image.id === props.currentId ? "true" : undefined}
          >
            {selection === undefined || image.selectLabel === undefined ? (
              <AtomImage
                src={image.src}
                alt={image.openLabel}
                onPress={() => props.onOpen(image.id)}
                isTabStop={image.id === props.activeId}
              />
            ) : (
              <AtomImage
                src={image.src}
                alt={image.selectLabel}
                onPress={() =>
                  selection.onChange(toggled(selection.selectedIds, image.id))
                }
                isTabStop={image.id === props.activeId}
                isPressed={selection.selectedIds.includes(image.id)}
              />
            )}
            {image.badges !== undefined && image.badges.length > 0 && (
              <div className={badge}>
                {image.badges.map((item) => (
                  <AtomBadge
                    key={item.label}
                    label={item.label}
                    glyph={item.glyph}
                    tone={item.tone}
                  />
                ))}
              </div>
            )}
            {selection !== undefined && image.selectLabel !== undefined && (
              <SelectBox id={image.id} label={image.selectLabel} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * One picture of a grid on its own, whole and rounded like the tiles, such
 * as the photo open in a record panel; with onPress it is a button that
 * alt names, such as one that opens it large.
 */
export function OrgImagePreview(props: {
  src: string;
  alt: string;
  onPress?: () => void;
}): ReactElement {
  return (
    <div className={preview}>
      <AtomImage
        src={props.src}
        alt={props.alt}
        fit="contain"
        onPress={props.onPress}
      />
    </div>
  );
}

function SelectBox(props: { id: string; label: string }): ReactNode {
  return (
    <div className={select}>
      <CheckboxField value={props.id} excludeFromTabOrder>
        <AtomCheckbox label={props.label} isLabelHidden />
      </CheckboxField>
    </div>
  );
}

function toggled(ids: readonly string[], id: string): readonly string[] {
  return ids.includes(id)
    ? ids.filter((selected) => selected !== id)
    : [...ids, id];
}

/**
 * How many tiles a row of the tile's group holds, so the arrow keys up and
 * down move by a whole row.
 */
function columnsOf(tile: HTMLElement): number {
  const tiles = [...(tile.parentElement?.children ?? [])];
  const top = tiles[0]?.getBoundingClientRect().top;
  return Math.max(
    1,
    tiles.filter((entry) => entry.getBoundingClientRect().top === top).length,
  );
}
