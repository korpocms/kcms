import { type ReactElement, useEffect, useState } from "react";
import { region, toast } from "./atom-toast.css.ts";
import type { ToastState } from "./state/toast-state.ts";

/** How long a toast stays, long enough to read a short sentence. */
const VISIBLE_MS = 5000;

/**
 * A short success message at the bottom end of the screen, such as
 * "Saved". It shows each new key of the state for a few seconds and then
 * hides itself, so the caller keeps the state as it is. Assistive
 * technology announces it when the reader is idle. Render it on the screen
 * before it shows a message: a live region announces only changes.
 */
export function AtomToast(props: { state: ToastState }): ReactElement {
  const shown = props.state.status === "shown" ? props.state : undefined;
  const [expiredKey, setExpiredKey] = useState<string>();
  const key = shown?.key;
  useEffect(() => {
    if (key === undefined) {
      return;
    }
    const timer = setTimeout(() => setExpiredKey(key), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [key]);
  return (
    <div className={region} role="status">
      {shown !== undefined && shown.key !== expiredKey && (
        <div key={shown.key} className={toast}>
          {shown.message}
        </div>
      )}
    </div>
  );
}
