import { type ReactElement, useEffect, useRef, useState } from "react";
import { AtomFieldButton } from "../../atoms/field-button/atom-field-button.tsx";
import { AtomKeyHint } from "../../atoms/key-hint/atom-key-hint.tsx";
import {
  isApplePlatform,
  isCommandKey,
  type ShortcutLabels,
} from "../../atoms/key-hint/platform.ts";
import { glyphs } from "../../icons/glyphs.ts";
import { onPhone, onWide } from "./mol-search-trigger.css.ts";
import type { TriggerAppearanceRole } from "./roles/trigger-appearance-role.ts";

/**
 * A button that opens a search, such as in the sidebar of the app. It
 * looks like a search field with a magnifier, its label, and the hint of
 * its keyboard shortcut, but pressing it calls onPress, which opens the
 * search elsewhere. As a field it turns into an icon button on a phone;
 * as an icon it is the icon button everywhere.
 *
 * It also owns the keyboard shortcut, everywhere on the page: Command+K
 * on Apple systems, Ctrl+K on all others, and "/" while the focus is not
 * in a text field. A shortcut calls onPress and does what the browser
 * would do otherwise no more. A shortcut that another handler already
 * took is left alone, so two triggers on one page open the search once.
 */
export function MolSearchTrigger(props: {
  label: string;
  shortcutLabel: ShortcutLabels;
  onPress: () => void;
  appearance?: TriggerAppearanceRole;
}): ReactElement {
  const [isApple] = useState(isApplePlatform);
  const onPress = useRef(props.onPress);
  useEffect(() => {
    onPress.current = props.onPress;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat) {
        return;
      }
      if (isShortcut(event, isApple)) {
        event.preventDefault();
        onPress.current();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isApple]);

  const icon = (
    <AtomFieldButton
      label={props.label}
      glyph={glyphs.search}
      appearance="icon"
      keyShortcuts={isApple ? "Meta+K /" : "Control+K /"}
      onPress={props.onPress}
    />
  );
  switch (props.appearance ?? "field") {
    case "icon":
      return icon;
    case "field":
      return (
        <>
          <div className={onWide}>
            <AtomFieldButton
              label={props.label}
              glyph={glyphs.search}
              keyShortcuts={isApple ? "Meta+K /" : "Control+K /"}
              end={
                <AtomKeyHint
                  keys={
                    isApple
                      ? props.shortcutLabel.apple
                      : props.shortcutLabel.other
                  }
                  isDecorative
                />
              }
              onPress={props.onPress}
            />
          </div>
          <div className={onPhone}>{icon}</div>
        </>
      );
  }
}

function isShortcut(event: KeyboardEvent, isApple: boolean): boolean {
  if (isCommandKey(event, "k", isApple)) {
    return true;
  }
  // "/" takes Shift on some layouts, such as German ones.
  return (
    !event.altKey &&
    event.key === "/" &&
    !event.ctrlKey &&
    !event.metaKey &&
    !isTextEntry(event.target)
  );
}

function isTextEntry(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest("input, textarea, select, [contenteditable]") !== null)
  );
}
