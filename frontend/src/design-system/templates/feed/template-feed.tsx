import {
  type ReactElement,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from "react";
import { stickyTopProperty } from "../../organisms/sticky-aside/org-sticky-aside.css.ts";
import { page, stickyHeader } from "./template-feed.css.ts";
import {
  OrgPageHeader,
  type PageHeaderProps,
} from "../../organisms/page-header/org-page-header.tsx";

/**
 * A page that reads as a feed: a header, then content that scrolls on,
 * such as an endless timeline. Parts of the content may stick to the top
 * of the screen while it scrolls. With isHeaderSticky the header stays
 * at the top, and sticky asides in the content stick below it.
 */
export function TemplateFeed(props: {
  header: PageHeaderProps;
  content: ReactNode;
  isHeaderSticky?: boolean;
}): ReactElement {
  const pageRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const isHeaderSticky = props.isHeaderSticky === true;
  useLayoutEffect(() => {
    const pageElement = pageRef.current;
    const headerElement = headerRef.current;
    if (!isHeaderSticky || !pageElement || !headerElement) {
      return;
    }
    // The header wraps onto more lines on narrow screens.
    const measure = () =>
      pageElement.style.setProperty(
        stickyTopProperty,
        `${headerElement.offsetHeight}px`,
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(headerElement);
    return () => observer.disconnect();
  }, [isHeaderSticky]);
  return (
    <div ref={pageRef} className={page}>
      {isHeaderSticky ? (
        <div ref={headerRef} className={stickyHeader}>
          <OrgPageHeader {...props.header} />
        </div>
      ) : (
        <OrgPageHeader {...props.header} />
      )}
      {props.content}
    </div>
  );
}
