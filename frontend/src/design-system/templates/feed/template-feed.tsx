import type { ReactElement, ReactNode } from "react";
import { page } from "./template-feed.css.ts";

/**
 * A page that reads as a feed: a header, then content that scrolls on,
 * such as an endless timeline. Parts of the content may stick to the top
 * of the screen while it scrolls.
 */
export function TemplateFeed(props: {
  header: ReactNode;
  content: ReactNode;
}): ReactElement {
  return (
    <div className={page}>
      {props.header}
      {props.content}
    </div>
  );
}
