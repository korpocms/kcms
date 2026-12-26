/**
 * The labels of a keyboard shortcut, by platform: apple for macOS and
 * iOS, such as "⌘K", other for every other system, such as "Strg+K".
 */
export type ShortcutLabels = {
  readonly apple: string;
  readonly other: string;
};

/**
 * Whether the browser runs on macOS or iOS, where Command takes the role
 * of Ctrl in shortcuts.
 */
export function isApplePlatform(): boolean {
  const browser = navigator as Navigator & {
    readonly userAgentData?: { readonly platform: string };
  };
  const platform = browser.userAgentData?.platform ?? browser.platform;
  return /mac|iphone|ipad|ipod/i.test(platform);
}

/**
 * Whether the event is Command plus the key on Apple systems, or Ctrl
 * plus the key on all others, without Shift or Alt.
 */
export function isCommandKey(
  event: KeyboardEvent,
  key: string,
  isApple: boolean,
): boolean {
  if (event.altKey || event.shiftKey || event.key.toLowerCase() !== key) {
    return false;
  }
  return isApple
    ? event.metaKey && !event.ctrlKey
    : event.ctrlKey && !event.metaKey;
}
