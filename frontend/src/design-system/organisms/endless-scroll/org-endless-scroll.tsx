import {
  type ReactElement,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import {
  divided,
  scroller,
  section,
  sentinel,
} from "./org-endless-scroll.css.ts";

/**
 * A section of an endless scroll, such as a month, with a key that is
 * unique and stable while it is shown.
 */
export type EndlessScrollSection = {
  readonly key: string;
  readonly content: ReactNode;
};

/** How far before the start or end the next sections are asked for. */
const AHEAD = "800px 0px";

/**
 * Sections that continue as the page scrolls in both directions. Near
 * the start it calls onReachStart, near the end onReachEnd, so the
 * caller adds sections; without a callback that side ends. Sections
 * added or grown above the view keep what is in view in its place. Each
 * new count of scrollTo scrolls the section with its key to the top,
 * and keeps it there while sections load, until the user scrolls or
 * presses anything, such as an entry or the scrollbar.
 * onSectionInView receives the key of the section a quarter down the
 * view whenever another one gets there. Divided sets the sections
 * further apart with a rule between them.
 */
export function OrgEndlessScroll(props: {
  sections: readonly EndlessScrollSection[];
  onReachStart?: () => void;
  onReachEnd?: () => void;
  scrollTo?: { key: string; count: number };
  onSectionInView?: (key: string) => void;
  divided?: boolean;
}): ReactElement {
  const container = useRef<HTMLDivElement>(null);
  const start = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  // The section at the top of the view and where it was.
  const anchor = useRef<{ key: string; top: number } | null>(null);
  // The section asked for by scrollTo, until the user scrolls or presses
  // anything: sections that load later may let it reach the top only
  // then, but a re-render after the user moved on must not pull it back.
  const target = useRef<string | null>(null);
  const callbacks = useRef(props);
  callbacks.current = props;
  const reported = useRef<string | null>(null);
  const tracker = useRef({ anchor, container, reported, callbacks });

  // Runs after every render, before paint, so nothing visibly jumps.
  useLayoutEffect(() => {
    const wanted = sectionsOf(container.current).find(
      (candidate) => candidate.dataset.section === target.current,
    );
    if (wanted !== undefined) {
      wanted.scrollIntoView({ block: "start" });
      keepAnchor(tracker.current);
      return;
    }
    const last = anchor.current;
    const element = sectionsOf(container.current).find(
      (candidate) => candidate.dataset.section === last?.key,
    );
    if (last !== null && element !== undefined) {
      scrollerOf(element).scrollBy(
        0,
        element.getBoundingClientRect().top - last.top,
      );
    }
    keepAnchor(tracker.current);
  });

  useEffect(() => {
    const remember = (): void => {
      keepAnchor(tracker.current);
    };
    const release = (): void => {
      target.current = null;
    };
    const userScrolls = [
      "wheel",
      "touchstart",
      "keydown",
      "pointerdown",
    ] as const;
    // Scroll events do not bubble; capturing them on the document hears
    // the window and any box the page scrolls in, such as the page card.
    document.addEventListener("scroll", remember, {
      passive: true,
      capture: true,
    });
    for (const name of userScrolls) {
      window.addEventListener(name, release, { passive: true });
    }
    return () => {
      document.removeEventListener("scroll", remember, { capture: true });
      for (const name of userScrolls) {
        window.removeEventListener(name, release);
      }
    };
  }, []);

  const scrollKey = props.scrollTo?.key;
  const scrollCount = props.scrollTo?.count;
  useEffect(() => {
    if (scrollCount === undefined) {
      return;
    }
    target.current = scrollKey ?? null;
    const element = sectionsOf(container.current).find(
      (candidate) => candidate.dataset.section === scrollKey,
    );
    element?.scrollIntoView({ block: "start" });
    keepAnchor(tracker.current);
  }, [scrollKey, scrollCount]);

  // Observes anew after every change, so a sentinel that stays in view
  // asks for more until the view is filled.
  const firstKey = props.sections[0]?.key;
  const lastKey = props.sections.at(-1)?.key;
  useEffect(() => {
    if (firstKey === undefined || lastKey === undefined) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const item of entries) {
          if (!item.isIntersecting) {
            continue;
          }
          if (item.target === start.current) {
            callbacks.current.onReachStart?.();
          } else {
            callbacks.current.onReachEnd?.();
          }
        }
      },
      { rootMargin: AHEAD },
    );
    for (const element of [start.current, end.current]) {
      if (element !== null) {
        observer.observe(element);
      }
    }
    return () => observer.disconnect();
  }, [firstKey, lastKey]);

  return (
    <div
      ref={container}
      className={props.divided === true ? `${scroller} ${divided}` : scroller}
    >
      <div ref={start} className={sentinel} />
      {props.sections.map((entry) => (
        <div key={entry.key} className={section} data-section={entry.key}>
          {entry.content}
        </div>
      ))}
      <div ref={end} className={sentinel} />
    </div>
  );
}

/**
 * Remembers the section at the top of the view, and reports the one in
 * view when another one got there.
 */
function keepAnchor(tracker: {
  anchor: RefObject<{ key: string; top: number } | null>;
  container: RefObject<HTMLDivElement | null>;
  reported: RefObject<string | null>;
  callbacks: RefObject<{ onSectionInView?: (key: string) => void }>;
}): void {
  tracker.anchor.current = anchorOf(tracker.container.current);
  // A quarter down the screen, below toolbars that stay at the top.
  const key = sectionsOf(tracker.container.current).find(
    (element) =>
      element.getBoundingClientRect().bottom > window.innerHeight / 4,
  )?.dataset.section;
  if (key !== undefined && key !== tracker.reported.current) {
    tracker.reported.current = key;
    tracker.callbacks.current.onSectionInView?.(key);
  }
}

function sectionsOf(container: HTMLElement | null): HTMLElement[] {
  return Array.from(
    container?.querySelectorAll<HTMLElement>("[data-section]") ?? [],
  );
}

/** The first section that reaches into the view, and where it starts. */
function anchorOf(
  container: HTMLElement | null,
): { key: string; top: number } | null {
  const top = sectionsOf(container).find(
    (element) => element.getBoundingClientRect().bottom > 0,
  );
  return top === undefined
    ? null
    : { key: top.dataset.section ?? "", top: top.getBoundingClientRect().top };
}

/**
 * The box that scrolls element: its nearest ancestor that scrolls its
 * content, or the window.
 */
function scrollerOf(element: HTMLElement): HTMLElement | Window {
  for (
    let parent = element.parentElement;
    parent !== null;
    parent = parent.parentElement
  ) {
    const overflow = getComputedStyle(parent).overflowY;
    if (overflow === "auto" || overflow === "scroll") {
      return parent;
    }
  }
  return window;
}
